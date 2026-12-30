// T-9 (CA-18): backup no Drive, a parte que roda sem navegador, contra um Google FALSO (fetch simulado). O que só o Google de verdade prova está em docs/drive-configuracao.md.
// A prova da tela (320, 390x844, 1280, login pela janela, restaurar pelo Restaurar do app) está em tests/e2e/drive.e2e.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const Idioma = require("../src/idioma.js");
const Backup = require("../src/backup.js");
const Drive = require("../src/drive.js");
const CATALOGO_DRIVE = require("../src/idiomas/sob-demanda/drive.js");
const { PREFIXO_APP } = require("../src/versao.js");

const ID_OK = "123456789012-abcdefghijklmnop.apps.googleusercontent.com";
const AGORA = new Date(2026, 11, 28, 10, 30).getTime();
const TOKEN = "ya29.A0ARrdaM" + "x".repeat(40);
const dados = { itens: [{ id: "i1", tipo: "compra", texto: "Geladeira" }], garantias: [], chamados: [], comprovantes: [] };
const BACKUP = Backup.exportar(dados, { app: PREFIXO_APP, versaoApp: "0.1.0", criadoEm: "2026-12-28T10:30:00-03:00" });

// Google falso: pasta privada em memória, com falhas combinadas por `falhas.proxima` (status, corpo) e `falhas.rede`.
function google() {
  const g = { arquivos: new Map(), chamadas: [], falhas: { proxima: null, rede: false }, seq: 0, ultimoTipo: "", ultimoCorpo: "", revogados: [] };
  g.fetch = async (url, o = {}) => {
    g.chamadas.push({ url: String(url), metodo: o.method, auth: o.headers?.Authorization, opcoes: o });
    if (g.falhas.rede) throw new TypeError("Failed to fetch");
    if (g.falhas.proxima) { const f = g.falhas.proxima; g.falhas.proxima = null; return new Response(typeof f.corpo === "string" ? f.corpo : JSON.stringify(f.corpo ?? {}), { status: f.status }); }
    const u = new URL(url);
    if (u.origin === "https://oauth2.googleapis.com") { g.revogados.push(String(o.body)); return new Response("{}", { status: 200 }); }
    assert.equal(u.origin, "https://www.googleapis.com", "só o Drive é chamado");
    assert.equal(o.credentials, "omit"); assert.equal(o.headers.Authorization, "Bearer " + TOKEN);
    if (o.method === "POST") {
      const b = /boundary=(.+)$/.exec(o.headers["Content-Type"])[1], partes = o.body.split("--" + b).slice(1, -1);
      const meta = JSON.parse(partes[0].split("\r\n\r\n")[1].replace(/\r\n$/, "")), texto = partes[1].split("\r\n\r\n").slice(1).join("\r\n\r\n").replace(/\r\n$/, "");
      assert.deepEqual(meta.parents, ["appDataFolder"]);
      const id = "arq" + String(++g.seq).padStart(10, "0"); g.arquivos.set(id, { name: meta.name, texto, ...(g.servidor ? { createdTime: new Date(g.servidor.t += 1000).toISOString() } : {}) });
      return new Response(JSON.stringify({ id, name: meta.name }), { status: 200 });
    }
    if (o.method === "DELETE") { g.arquivos.delete(decodeURIComponent(u.pathname.split("/").pop())); return new Response(null, { status: 204 }); }
    if (u.searchParams.get("alt") === "media") { const a = g.arquivos.get(decodeURIComponent(u.pathname.split("/").pop())); return a ? new Response(a.texto, { status: 200 }) : new Response("{}", { status: 404 }); }
    assert.equal(u.searchParams.get("spaces"), "appDataFolder");
    return new Response(JSON.stringify({ files: [...g.arquivos].map(([id, a]) => ({ id, name: a.name, ...(a.createdTime ? { createdTime: a.createdTime } : {}) })) }), { status: 200 });
  };
  return g;
}
function loja() { const m = new Map(); return { m, ler: (k) => (m.has(k) ? m.get(k) : null), gravar: (k, v) => (m.set(k, String(v)), true), tirar: (k) => m.delete(k) }; }
function montar({ g = google(), plano = "pago", clientId = ID_OK, online = true, entrar, relogio = { t: AGORA } } = {}) {
  const l = loja(), logins = [];
  const d = Drive.criar({
    fetch: g.fetch, agora: () => relogio.t, loja: l, clientId, aleatorio: (n) => "a".repeat(n * 2), plano: () => plano, online: () => online, retorno: "https://app.exemplo/drive-retorno.html",
    entrar: entrar || ((url, estado) => { logins.push(url); return Promise.resolve(`#access_token=${TOKEN}&token_type=Bearer&expires_in=3599&scope=${encodeURIComponent(Drive.ESCOPO)}&state=${estado}`); })
  });
  return { g, l, d, logins, relogio };
}
const nomeEm = (ms, cif) => `${PREFIXO_APP}-backup-${ms}${cif ? "-senha" : ""}.json`;
const rejeita = (p, codigo) => assert.rejects(p, (e) => (assert.equal(e.codigo, codigo, e.message), e.drive === true && !/[{}]|googleapis|status|<|>/.test(e.message)));

test("CA-18: sem ligar nada sai do aparelho, nem com plano pago e tudo configurado (fetch espiado)", async () => {
  const { g, d, logins } = montar();
  await rejeita(d.enviar(BACKUP), "desligado"); await rejeita(d.listar(), "desligado"); await rejeita(d.baixar("arq0000000001"), "desligado");
  assert.equal(g.chamadas.length, 0); assert.equal(logins.length, 0);
  d.desconectar(); assert.equal(g.chamadas.length, 0, "desconectar sem token não chama ninguém");
});

test("CA-18: no plano grátis, ou com o ID de exemplo, nada liga e nenhum login abre", async () => {
  const gratis = montar({ plano: "gratis" }); await rejeita(gratis.d.ligar(), "plano"); assert.equal(gratis.logins.length, 0);
  const exemplo = montar({ clientId: Drive.CLIENT_ID }); assert.equal(exemplo.d.configurado(), false); await rejeita(exemplo.d.ligar(), "sem-config"); assert.equal(exemplo.logins.length, 0);
  assert.equal(Drive.configurado(Drive.CLIENT_ID), false, "o valor de exemplo entregue não é um ID de verdade");
  for (const ruim of ["", null, "abc.apps.googleusercontent.com", "123456789012-abcdefghijk.apps.googleusercontent.com.evil.com", "123456789012-abcdefghijk.apps.googleusercontent.com\n"]) assert.equal(Drive.configurado(ruim), false, String(ruim));
  const gratisLigado = montar({ plano: "pago" }); await gratisLigado.d.ligar(); gratisLigado.l.m.set("x", "1");
  const caiu = montar({ g: gratisLigado.g, plano: "gratis" }); caiu.l.gravar(`${PREFIXO_APP}:drive:ligado`, "1"); await rejeita(caiu.d.enviar(BACKUP), "plano");
});

test("CA-18: ligar abre o login com o escopo mínimo, o state e a janela de volta; só então fica ligado", async () => {
  const { d, l, logins } = montar();
  assert.equal(d.ligado(), false);
  await d.ligar();
  assert.equal(d.ligado(), true); assert.equal(l.ler(`${PREFIXO_APP}:drive:ligado`), "1");
  const u = new URL(logins[0]);
  assert.equal(u.origin + u.pathname, "https://accounts.google.com/o/oauth2/v2/auth");
  assert.equal(u.searchParams.get("scope"), "https://www.googleapis.com/auth/drive.appdata", "só a pasta privada do app");
  assert.equal(u.searchParams.get("client_id"), ID_OK); assert.equal(u.searchParams.get("response_type"), "token");
  assert.equal(u.searchParams.get("redirect_uri"), "https://app.exemplo/drive-retorno.html"); assert.ok(u.searchParams.get("state").length >= 16);
});

test("login cancelado, negado ou com retorno estranho não liga e não grava nada", async () => {
  const casos = [
    ["cancelado", () => Promise.reject(Drive.erro("cancelado")), "cancelado"],
    ["negado pelo Google", (u, s) => Promise.resolve(`#error=access_denied&state=${s}`), "negado"],
    ["state de outra tentativa", () => Promise.resolve(`#access_token=${TOKEN}&token_type=Bearer&expires_in=3599&scope=${Drive.ESCOPO}&state=outro`), "resposta"],
    ["sem state", () => Promise.resolve(`#access_token=${TOKEN}&token_type=Bearer&expires_in=3599&scope=${Drive.ESCOPO}`), "resposta"],
    ["escopo a menos", (u, s) => Promise.resolve(`#access_token=${TOKEN}&token_type=Bearer&expires_in=3599&scope=email&state=${s}`), "resposta"],
    ["tipo que não é Bearer", (u, s) => Promise.resolve(`#access_token=${TOKEN}&token_type=MAC&expires_in=3599&scope=${Drive.ESCOPO}&state=${s}`), "resposta"],
    ["token com HTML", (u, s) => Promise.resolve(`#access_token=${encodeURIComponent("<img src=x onerror=alert(1)>" + "a".repeat(30))}&token_type=Bearer&expires_in=3599&scope=${Drive.ESCOPO}&state=${s}`), "resposta"],
    ["validade absurda", (u, s) => Promise.resolve(`#access_token=${TOKEN}&token_type=Bearer&expires_in=99999999&scope=${Drive.ESCOPO}&state=${s}`), "resposta"],
    ["lixo", () => Promise.resolve(undefined), "resposta"]
  ];
  for (const [nome, entrar, codigo] of casos) {
    const { d, l, g } = montar({ entrar });
    await rejeita(d.ligar(), codigo); assert.equal(d.ligado(), false, nome); assert.equal(l.m.size, 0, nome); assert.equal(g.chamadas.length, 0, nome);
  }
});

test("enviar: o arquivo no Drive é IDÊNTICO ao backup exportado, na pasta do app, e restaura pelo mesmo importar do app", async () => {
  const { d, g, l, relogio } = montar(); await d.ligar();
  const r = await d.enviar(BACKUP);
  const [id, arq] = [...g.arquivos][0];
  assert.equal(arq.texto, BACKUP, "byte a byte o mesmo texto do Exportar"); assert.equal(arq.name, nomeEm(AGORA));
  assert.equal(r.id, id); assert.equal(d.ultimo(), 0, "última cópia: hoje");
  relogio.t = AGORA + 3 * 864e5; assert.equal(d.ultimo(), 3, "há 3 dias"); assert.equal(l.ler(`${PREFIXO_APP}:drive:ultimo`), String(AGORA));
  const volta = await d.baixar(id); assert.equal(volta, BACKUP);
  const lido = Backup.importar(volta, { app: PREFIXO_APP }); assert.equal(lido.ok, true); assert.deepEqual(lido.dados, dados);
});

test("enviar o backup com senha: o texto cifrado vai como está (o Drive nunca vê a senha nem o claro) e o nome diz que tem senha", async () => {
  const { d, g } = montar(); await d.ligar();
  const cif = await Backup.exportarCifrado(dados, { app: PREFIXO_APP, versaoApp: "0.1.0", criadoEm: "2026-12-28T10:30:00-03:00" }, "senha-bem-longa-1");
  await d.enviar(cif, { cifrado: true });
  const [id, a] = [...g.arquivos][0]; assert.equal(a.texto, cif); assert.ok(a.name.endsWith("-senha.json")); assert.ok(!a.texto.includes("Geladeira"));
  assert.equal((await d.listar())[0].cifrado, true);
  const r = await Backup.importarCifrado(await d.baixar(id), "senha-bem-longa-1", { app: PREFIXO_APP }); assert.equal(r.ok, true);
});

test("versões: guarda no máximo 3 e apaga as mais velhas; a nova nunca é apagada, nem com o relógio do aparelho atrasado", async () => {
  const { d, g, relogio } = montar(); await d.ligar();
  for (let i = 0; i < 5; i++) { relogio.t = AGORA + i * 864e5; await d.enviar(BACKUP + " ".repeat(i)); }
  assert.equal(g.arquivos.size, 3);
  assert.deepEqual([...g.arquivos.values()].map((a) => a.name).sort(), [2, 3, 4].map((i) => nomeEm(AGORA + i * 864e5)));
  relogio.t = AGORA - 100 * 864e5; const r = await d.enviar(BACKUP);   // relógio no passado: a cópia nova continua lá
  assert.ok(g.arquivos.has(r.id)); assert.equal(g.arquivos.size, 3);
  const l = await d.listar(); assert.deepEqual(l.map((c) => c.em), [...l.map((c) => c.em)].sort((a, b) => b - a), "da mais nova para a mais velha");
});

test("falha ao apagar a velha não desfaz o envio; arquivos de fora do app na pasta nunca são apagados nem listados", async () => {
  const { d, g } = montar(); await d.ligar();
  g.arquivos.set("estranho0001", { name: "outra-coisa.json", texto: "x" });
  g.arquivos.set("html0000001", { name: `${PREFIXO_APP}-backup-<img src=x onerror=alert(1)>.json`, texto: "x" });
  g.arquivos.set("data0000002x", { name: `${PREFIXO_APP}-backup-9999999999999.json`, texto: "x" });
  for (let i = 0; i < 4; i++) await d.enviar(BACKUP);
  assert.ok(g.arquivos.has("estranho0001") && g.arquivos.has("html0000001"), "o que não é do app fica como está");
  const vistas = await d.listar(); assert.deepEqual(vistas.map((c) => typeof c.em), ["number", "number", "number"]); assert.ok(vistas.every((c) => !["estranho0001", "html0000001", "data0000002x"].includes(c.id)), "nome fora do formato ou com data absurda não é cópia nossa");
  const apagarFalha = montar(); await apagarFalha.d.ligar(); const antes = apagarFalha.g.fetch;
  for (let i = 0; i < 3; i++) await apagarFalha.d.enviar(BACKUP);
  apagarFalha.g.fetch = async (u, o) => (o?.method === "DELETE" ? new Response("{}", { status: 500 }) : antes(u, o));
  const d2 = Drive.criar({ fetch: apagarFalha.g.fetch, agora: () => AGORA + 1e6, loja: apagarFalha.l, clientId: ID_OK, aleatorio: (n) => "b".repeat(n * 2), plano: () => "pago", online: () => true, retorno: "x", entrar: (u, s) => Promise.resolve(`#access_token=${TOKEN}&token_type=Bearer&expires_in=3599&scope=${Drive.ESCOPO}&state=${s}`) });
  const r = await d2.enviar(BACKUP); assert.equal(r.apagadas, 0); assert.ok(apagarFalha.g.arquivos.has(r.id), "o envio valeu");
});

test("listar e baixar só aceitam o que o app escreveu: resposta maliciosa vira frase nossa, nunca JSON nem HTML do Google", async () => {
  const { d, g } = montar(); await d.ligar();
  const hostis = [
    ["lixo que não é JSON", "<html>erro</html>"], ["JSON que não é objeto", "[1,2]"], ["sem files", "{}"], ["files que não é lista", '{"files":"x"}'],
    ["null", "null"], ["JSON gigante", '{"files":[],"x":"' + "a".repeat(1100000) + '"}']
  ];
  for (const [nome, corpo] of hostis) { g.falhas.proxima = { status: 200, corpo }; await rejeita(d.listar(), "resposta"); }
  g.falhas.proxima = { status: 200, corpo: JSON.stringify({ files: [null, 1, "x", {}, { id: 5, name: 7 }, { id: "../../etc", name: nomeEm(AGORA) }, { id: "ok00000000001", name: nomeEm(AGORA) }, { id: "ok00000000001", name: nomeEm(AGORA) }, { id: "ok00000000002", name: "__proto__" }] }) };
  assert.deepEqual(await d.listar(), [{ id: "ok00000000001", em: AGORA, cifrado: false }], "só o item bem formado, sem repetir");
  await rejeita(d.baixar("../../etc/passwd"), "sem-copia"); await rejeita(d.baixar(7), "sem-copia"); await rejeita(d.baixar("a b c d e f g h i j"), "sem-copia");
  g.falhas.proxima = { status: 200, corpo: "" }; await rejeita(d.baixar("ok00000000001"), "resposta");
  g.falhas.proxima = { status: 200, corpo: "x".repeat(Backup.LIMITE_BYTES + 1) }; await rejeita(d.baixar("ok00000000001"), "grande");
  g.falhas.proxima = { status: 200, corpo: JSON.stringify({ id: "ok00000000009", name: "outro.json" }) }; await rejeita(d.enviar(BACKUP), "incerto");   // 2xx com outro nome: o Google criou algo; mudou de "resposta" para "incerto" (B7)
});

test("erros claros: sem rede, token expirado (401), cota cheia, permissão negada, limite, servidor; nenhum despeja JSON do Google", async () => {
  const casos = [
    ["401", { status: 401, corpo: { error: { message: "Invalid Credentials", code: 401 } } }, "expirou"],
    ["403 cota", { status: 403, corpo: { error: { errors: [{ reason: "storageQuotaExceeded" }] } } }, "cheio"],
    ["403 permissão", { status: 403, corpo: { error: { errors: [{ reason: "insufficientPermissions" }] } } }, "negado"],
    ["403 corpo estranho", { status: 403, corpo: "<html>" }, "negado"],
    ["403 limite de uso", { status: 403, corpo: { error: { errors: [{ reason: "userRateLimitExceeded" }] } } }, "limite"],
    ["403 motivo hostil", { status: 403, corpo: { error: { errors: [{ reason: "__proto__" }] } } }, "negado"],
    ["429", { status: 429 }, "limite"], ["500", { status: 500, corpo: "ERRO INTERNO {x}" }, "servidor"], ["503", { status: 503 }, "servidor"], ["418", { status: 418 }, "geral"]
  ];
  for (const [nome, falha, codigo] of casos) {
    const { d, g } = montar(); await d.ligar(); g.falhas.proxima = falha;
    await rejeita(d.enviar(BACKUP), codigo); assert.equal(g.arquivos.size, 0, nome);
  }
  const m = montar(); await m.d.ligar(); m.g.falhas.rede = true; await rejeita(m.d.enviar(BACKUP), "incerto"); await rejeita(m.d.listar(), "sem-rede");   // envio: a queda veio depois de o pedido começar, então o resultado é incerto (leitura continua "sem-rede")
  const off = montar({ online: false }); await rejeita(off.d.ligar(), "sem-rede"); assert.equal(off.d.ligado(), false); assert.equal(off.g.chamadas.length, 0, "offline: nem tenta");
});

test("B7: queda de rede no meio do envio e 2xx ilegível dizem 'incerto' (pode já estar no Drive), nunca 'Nada foi alterado'; 503 e leitura seguem como antes", async () => {
  const { d, g } = montar(); await d.ligar();
  g.falhas.rede = true; await rejeita(d.enviar(BACKUP), "incerto"); await rejeita(d.listar(), "sem-rede"); g.falhas.rede = false;
  for (const corpo of ["{", "<html>", "[1]", "null"]) { g.falhas.proxima = { status: 200, corpo }; await rejeita(d.enviar(BACKUP), "incerto"); }
  g.falhas.proxima = { status: 503 }; await rejeita(d.enviar(BACKUP), "servidor");
  g.falhas.proxima = { status: 200, corpo: "{" }; await rejeita(d.listar(), "resposta");   // leitura: nada foi criado, "resposta" continua certo
  const incerto = await d.enviar(BACKUP, {}).then(() => null, (e) => e); assert.equal(incerto, null, "um envio normal ainda funciona");
  g.falhas.rede = true; const e = await d.enviar(BACKUP).then(() => null, (x) => x); assert.ok(!/Nada foi alterado/.test(e.message) && /Ver c[óo]pias/.test(e.message), e.message);
});

test("token vencido ou recusado (401): é esquecido e a pessoa entra de novo; o token nunca vai para o armazenamento", async () => {
  const { d, g, l, logins, relogio } = montar(); await d.ligar();
  assert.equal(logins.length, 1); assert.equal(d.temToken(), true);
  await d.enviar(BACKUP); assert.equal(logins.length, 1, "token ainda vale: não pede de novo");
  g.falhas.proxima = { status: 401 }; await rejeita(d.enviar(BACKUP), "expirou"); assert.equal(d.temToken(), false);
  await d.enviar(BACKUP); assert.equal(logins.length, 2, "entrou de novo");
  relogio.t += 3600 * 1000; assert.equal(d.temToken(), false, "venceu pelo relógio (com folga)");
  await d.listar(); assert.equal(logins.length, 3);
  for (const [k, v] of l.m) assert.ok(!String(k + v).includes(TOKEN) && !/ya29/.test(k + v), "token fora do armazenamento: " + k);
  assert.deepEqual([...l.m.keys()].sort(), [`${PREFIXO_APP}:drive:ligado`, `${PREFIXO_APP}:drive:ultimo`].sort());
});

test("duas entradas ao mesmo tempo abrem uma janela só", async () => {
  let abertas = 0, soltar;
  const { d } = montar({ entrar: (u, s) => { abertas++; return new Promise((ok) => { soltar = () => ok(`#access_token=${TOKEN}&token_type=Bearer&expires_in=3599&scope=${Drive.ESCOPO}&state=${s}`); }); } });
  const a = d.ligar(), b = d.ligar(); soltar(); await Promise.all([a, b]); assert.equal(abertas, 1);
});

test("desconectar: apaga o token e a escolha, pede ao Google que cancele o token, e depois nada mais sai; falha de rede ao cancelar não importa", async () => {
  const { d, g, l } = montar(); await d.ligar(); await d.enviar(BACKUP);
  d.desconectar();
  assert.equal(d.ligado(), false); assert.equal(d.temToken(), false); assert.equal(l.m.size, 0); assert.equal(g.revogados.length, 1); assert.match(g.revogados[0], /^token=ya29/);
  const n = g.chamadas.length; await rejeita(d.enviar(BACKUP), "desligado"); await rejeita(d.listar(), "desligado"); assert.equal(g.chamadas.length, n, "depois de desconectar nada sai");
  const m = montar(); await m.d.ligar(); m.g.falhas.rede = true; m.d.desconectar(); assert.equal(m.d.ligado(), false);
  const sem = montar({ online: false }); sem.l.gravar(`${PREFIXO_APP}:drive:ligado`, "1"); sem.d.desconectar(); assert.equal(sem.d.ligado(), false);
});

test("listar mostra a última cópia num aparelho novo; lista vazia apaga a marca antiga", async () => {
  const { d, g, l, relogio } = montar(); await d.ligar();
  g.arquivos.set("nova00000001", { name: nomeEm(AGORA - 2 * 864e5), texto: BACKUP });
  await d.listar(); assert.equal(d.ultimo(), 2);
  g.arquivos.clear(); await d.listar(); assert.equal(d.ultimo(), null); assert.equal(l.ler(`${PREFIXO_APP}:drive:ultimo`), null);
  l.gravar(`${PREFIXO_APP}:drive:ultimo`, "lixo"); assert.equal(d.ultimo(), null); l.gravar(`${PREFIXO_APP}:drive:ultimo`, String(relogio.t + 9 * 864e5)); assert.equal(d.ultimo(), null, "data do futuro não vale");
});

test("a janela de volta usa o mesmo canal do app, e o código não guarda token nem segredo", () => {
  const ret = readFileSync(new URL("../drive-retorno.js", import.meta.url), "utf8"), fonte = readFileSync(new URL("../src/drive.js", import.meta.url), "utf8"), tela = readFileSync(new URL("../src/drive-tela.js", import.meta.url), "utf8");
  assert.ok(ret.includes(`new BroadcastChannel("${Drive.CANAL}")`), "canal igual"); assert.equal(Drive.CANAL, PREFIXO_APP + ":drive");
  assert.doesNotMatch((fonte + tela).replace(/\/\/.*$/gm, ""), /sessionStorage|indexedDB|document\.cookie|console\./, "nada de armazenar ou registrar");
  assert.doesNotMatch(fonte.replace(/\/\/.*$/gm, ""), /client_secret|GOCSPX/i);
  assert.doesNotMatch(fonte.replace(/\/\/.*$/gm, ""), /localStorage\.[a-z]+\([^)]*token/i);
  const html = readFileSync(new URL("../drive-retorno.html", import.meta.url), "utf8"); assert.match(html, /script-src 'self'/); assert.doesNotMatch(html, /unsafe-inline|<script>[^<]/);
});

test("CSP: só o Drive e o cancelamento do token entram no connect-src, em index.html e em _headers, e nada mais", () => {
  for (const f of ["../index.html", "../_headers"]) {
    const txt = readFileSync(new URL(f, import.meta.url), "utf8"), c = /connect-src ([^;]+);/.exec(txt)[1];
    assert.equal(c, "'self' https://www.googleapis.com https://oauth2.googleapis.com", f);
  }
});

test("texto do catálogo: cada erro tem frase própria em pt-BR e nenhuma cita JSON ou endereço", () => {
  const pt = Idioma.catalogos["pt-BR"];
  for (const c of ["plano", "desligado", "sem-config", "sem-rede", "expirou", "cheio", "negado", "limite", "servidor", "resposta", "popup", "cancelado", "sem-copia", "grande", "geral"]) {
    const f = pt["drive.erro." + c]; assert.ok(f && f.length > 15, c); assert.doesNotMatch(f, /JSON|http|googleapis|\d{3}\b/, c);
  }
});

test("catálogo do Drive: en e es têm as mesmas chaves do pt-BR (vazias, como o molde), com as formas de plural certas", () => {
  const pt = Object.keys(CATALOGO_DRIVE["pt-BR"]);
  for (const l of ["en", "es"]) { assert.deepEqual(Object.keys(CATALOGO_DRIVE[l]), pt, l); assert.ok(Object.values(CATALOGO_DRIVE[l]).every((v) => (typeof v === "string" ? v === "" : Object.values(v).every((x) => x === "")))); }
  assert.deepEqual(Object.keys(CATALOGO_DRIVE.en["drive.ultimo"]), ["one", "other"]); assert.deepEqual(Object.keys(CATALOGO_DRIVE.es["drive.ultimo"]), ["one", "many", "other"]);
});

test("ataque 2, M4: as cópias se ordenam pelo createdTime do Google, não pelo relógio do aparelho: três envios com o relógio em 2090 e três com a data certa deixam as três certas (e a mais nova é a última enviada)", async () => {
  const g = google(); g.servidor = { t: Date.UTC(2026, 11, 28) };
  const { d, relogio } = montar({ g }); await d.ligar();
  for (let i = 0; i < 3; i++) { relogio.t = new Date(2090 + i, 2, 5).getTime(); await d.enviar(BACKUP + " ".repeat(i)); }
  for (let i = 0; i < 3; i++) { relogio.t = AGORA + i * 864e5; await d.enviar(BACKUP + " ".repeat(10 + i)); }
  assert.deepEqual([...g.arquivos.values()].map((a) => a.name).sort(), [0, 1, 2].map((i) => nomeEm(AGORA + i * 864e5)), "ficam as três de data certa");
  const l = await d.listar();
  assert.deepEqual(l.map((c) => c.em), [...l.map((c) => c.em)].sort((a, b) => b - a));
  assert.equal(l[0].em, Date.parse([...g.arquivos.values()].map((a) => a.createdTime).sort().pop()), "a primeira da lista é a mais nova pelo relógio do Google");
  assert.notEqual(d.ultimo(), null);
  // o relógio do aparelho antes de 2014 não faz a cópia sumir da lista nem escapar da limpeza
  g.arquivos.set("velha0000001", { name: nomeEm(1000000000000), texto: "x", createdTime: new Date(g.servidor.t += 1000).toISOString() });
  assert.ok((await d.listar()).some((c) => c.id === "velha0000001"));
});

// Revisão visual 2 (d): os textos dizem "ainda não está ligado neste app" enquanto o CLIENT_ID é o de exemplo; quem trocar o ID precisa trocar os textos junto (e o contrário falha também).
test("os textos do Drive e o CLIENT_ID andam juntos: com o ID de exemplo dizem 'ainda não está ligado neste app'; com ID de verdade ninguém diz isso", () => {
  const tudo = { ...require("../src/idiomas/sob-demanda/telas.js")["pt-BR"], ...require("../src/idiomas/sob-demanda/ajuda.js")["pt-BR"], ...CATALOGO_DRIVE["pt-BR"] };
  const dizNaoLigado = Object.entries(tudo).filter(([, v]) => /ainda não está ligado neste app/.test(v)).map(([k]) => k);
  const ligado = /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(Drive.CLIENT_ID);
  if (ligado) assert.deepEqual(dizNaoLigado, [], "o ID está configurado: tire 'ainda não está ligado' destes textos");
  else for (const k of ["plano.pago-texto", "plano.drive-futuro", "dados.drive", "drive.sem-config", "ajuda.plano-texto"]) assert.ok(dizNaoLigado.includes(k), k + " diz que o Drive ainda não está ligado");
  assert.ok(!Object.values(tudo).some((v) => /quando disponível neste app/.test(v)), "a frase vaga saiu");
});

// Padrão 8 (30/12/2026): chamada de rede sem prazo deixa a tela esperando para sempre. Toda chamada ao Google leva um sinal de tempo.
test("toda chamada ao Google leva um prazo (signal), inclusive o cancelamento do acesso", async () => {
  const { g, d } = montar();
  await d.ligar(); await d.enviar(BACKUP); await d.listar(); d.desconectar();
  assert.ok(g.chamadas.length >= 3, "o teste chamou o Google");
  for (const c of g.chamadas) assert.ok(c.opcoes.signal instanceof AbortSignal, `${c.metodo || "GET"} ${c.url.slice(0, 60)} sem prazo`);
});
