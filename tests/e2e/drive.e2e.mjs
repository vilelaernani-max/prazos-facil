// T-9 (CA-18): backup no Drive no navegador de verdade, com o Google FALSO (rotas do Playwright). A janela de login é a de verdade (popup), a janela de volta e o canal também;
// só o Google é simulado: o login redireciona para drive-retorno.html com o token, e a pasta do Drive é um Map em memória. O que só o Google real prova está em docs/drive-configuracao.md.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const ID = "123456789012-abcdefghijklmnop.apps.googleusercontent.com", TOKEN = "ya29.e2e" + "t".repeat(40);
const EMAIL120 = "pessoa" + "m".repeat(114) + "@x.com";   // 120 caracteres sem espaço

function google() { return { arquivos: new Map(), seq: 0, chamadas: [], falha: null, logins: 0, estados: [] }; }
async function abrir(g, { largura = 390, altura = 844, plano = "pago", configurado = true, tema = "claro" } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR" });
  await contexto.addInitScript((t) => { try { localStorage.setItem("familia:tema", t); } catch (e) {} }, tema);
  if (configurado) await contexto.route("**/src/drive.js", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace("SEU_CLIENT_ID.apps.googleusercontent.com", ID) }); });
  await contexto.route("https://accounts.google.com/**", (r) => {
    g.logins++;
    const u = new URL(r.request().url()), estado = u.searchParams.get("state"); g.estados.push(u.searchParams.get("scope"));
    r.fulfill({ status: 302, headers: { location: `${u.searchParams.get("redirect_uri")}#access_token=${TOKEN}&token_type=Bearer&expires_in=3599&scope=${encodeURIComponent(u.searchParams.get("scope"))}&state=${estado}` } });
  });
  await contexto.route("https://oauth2.googleapis.com/**", (r) => r.fulfill({ status: 200, body: "{}" }));
  await contexto.route("https://www.googleapis.com/**", async (r) => {
    const req = r.request(), u = new URL(req.url()); g.chamadas.push(req.method() + " " + u.pathname);
    if (g.falha) { const f = g.falha; g.falha = null; return r.fulfill({ status: f.status, contentType: "application/json", body: JSON.stringify(f.corpo || {}) }); }
    if (req.method() === "POST") {
      const corpo = req.postData(), b = /boundary=(.+)$/.exec(req.headers()["content-type"])[1], partes = corpo.split("--" + b).slice(1, -1);
      const meta = JSON.parse(partes[0].split("\r\n\r\n")[1].replace(/\r\n$/, "")), texto = partes[1].split("\r\n\r\n").slice(1).join("\r\n\r\n").replace(/\r\n$/, "");
      const id = "arq" + String(++g.seq).padStart(10, "0"); g.arquivos.set(id, { name: meta.name, texto });
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id, name: meta.name }) });
    }
    if (req.method() === "DELETE") { g.arquivos.delete(u.pathname.split("/").pop()); return r.fulfill({ status: 204 }); }
    if (u.searchParams.get("alt") === "media") { const a = g.arquivos.get(u.pathname.split("/").pop()); return r.fulfill(a ? { status: 200, body: a.texto } : { status: 404, body: "{}" }); }
    return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ files: [...g.arquivos].map(([id, a]) => ({ id, name: a.name })) }) });
  });
  const pagina = await contexto.newPage(), problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problemas.push("console: " + m.text()); });
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  await pagina.evaluate((p) => { AppMolde.plano = p; }, plano);
  await pagina.evaluate(() => { location.hash = "#/backup"; });
  await pagina.waitForSelector("#drive-secao");
  return { contexto, pagina, problemas };
}
const criarItem = (pagina, texto) => pagina.evaluate(async (x) => { await Dados.criarItem({ tipo: "compra", texto: x, dataCompra: "2027-03-08", dataRecebimento: "2027-03-10", duravel: true }, { plano: "pago" }); }, texto);
const textosDosItens = (pagina) => pagina.evaluate(async () => (await Dados.listarItens()).map((i) => i.texto).sort());
async function ligar(pagina) {
  const [popup] = await Promise.all([pagina.context().waitForEvent("page"), pagina.click("#btn-drive-ligar")]);
  await pagina.waitForSelector("#btn-drive-enviar");
  if (!popup.isClosed()) await popup.waitForEvent("close", { timeout: 3000 }).catch(() => {});   // a janela de volta se fecha sozinha
}
const aviso = (pagina) => pagina.innerText("#drive-aviso");

test("plano grátis: só o convite, sem preço, e nada vai ao Google; o botão leva ao Plano", async () => {
  const g = google(); const { contexto, pagina, problemas } = await abrir(g, { plano: "gratis" });
  const txt = await pagina.innerText("#drive-secao");
  assert.match(txt, /Backup no Drive/); assert.match(txt, /plano pago/i); assert.doesNotMatch(txt, /R\$|\d+,\d\d|por mês|\/mês/i); assert.doesNotMatch(txt, /em breve/i);
  assert.equal(await pagina.locator("#btn-drive-ligar").count(), 0);
  await pagina.click("#drive-secao a"); await pagina.waitForFunction(() => location.hash === "#/plano");
  assert.deepEqual([g.logins, g.chamadas], [0, []]); assert.deepEqual(problemas, []);
  await contexto.close();
});

test("plano pago com o ID de exemplo (não configurado): diz que não está disponível e não abre login", async () => {
  const g = google(); const { contexto, pagina } = await abrir(g, { configurado: false });
  assert.match(await pagina.innerText("#drive-secao"), /ainda não está ligado neste app/); assert.equal(await pagina.locator("#btn-drive-ligar").count(), 0);
  await contexto.close();
});

test("CA-18: ligado, envia o backup, lista, restaura em OUTRO aparelho pelo Restaurar do app; sem ligar nada saiu, e o token não vai para o armazenamento", async () => {
  const g = google(); const A = await abrir(g);
  assert.match(await A.pagina.innerText("#drive-secao"), /Enquanto você não ligar, nada sai deste aparelho/);
  await criarItem(A.pagina, "Geladeira " + EMAIL120);
  await A.pagina.waitForTimeout(300);
  assert.deepEqual([g.logins, g.chamadas], [0, []], "antes de ligar: nenhum login e nenhuma chamada ao Google");
  await ligar(A.pagina);
  assert.deepEqual(g.estados, ["https://www.googleapis.com/auth/drive.appdata"], "escopo mínimo");
  assert.match(await A.pagina.innerText("#drive-secao"), /Nenhuma cópia enviada ao Drive/);
  await A.pagina.click("#btn-drive-enviar");
  await A.pagina.waitForFunction(() => /Cópia enviada ao Drive/.test(document.querySelector("#drive-aviso")?.textContent || ""));
  assert.equal(g.arquivos.size, 1); assert.match(await A.pagina.innerText("#drive-ultimo"), /Última cópia no Drive: hoje/);
  // o que foi ao Drive é o backup do app: o mesmo que o Exportar baixa (mesmos dados, totais e selo válido)
  const [dl] = await Promise.all([A.pagina.waitForEvent("download"), A.pagina.click("#btn-exportar")]);
  const baixado = JSON.parse(readFileSync(await dl.path(), "utf8")), noDrive = JSON.parse([...g.arquivos.values()][0].texto);
  assert.deepEqual({ ...noDrive, criadoEm: 0, selo: 0 }, { ...baixado, criadoEm: 0, selo: 0 }); assert.equal(noDrive.app, "prazos-facil");
  assert.equal(await A.pagina.evaluate((s) => Backup.selo(JSON.parse(s)), JSON.stringify({ ...noDrive, selo: undefined })), noDrive.selo, "selo do arquivo do Drive confere");
  // token só na memória
  const guardado = await A.pagina.evaluate(async (tok) => {
    const achados = [];
    for (const [nome, loja] of [["local", localStorage], ["sessao", sessionStorage]]) for (let i = 0; i < loja.length; i++) { const k = loja.key(i); if ((k + loja.getItem(k)).includes(tok)) achados.push(nome + ":" + k); }
    if (document.cookie.includes(tok)) achados.push("cookie");
    return achados;
  }, TOKEN);
  assert.deepEqual(guardado, []);
  // outro aparelho: banco vazio, mesmo Drive
  const B = await abrir(g);
  assert.deepEqual(await textosDosItens(B.pagina), []);
  await ligar(B.pagina);
  await B.pagina.click("#btn-drive-listar");
  await B.pagina.waitForSelector("#drive-lista li");
  assert.equal(await B.pagina.locator("#drive-lista li").count(), 1);
  await B.pagina.click("#drive-lista button");
  await B.pagina.waitForSelector("#btn-substituir");
  assert.deepEqual(await textosDosItens(B.pagina), [], "nada muda antes de confirmar");
  await B.pagina.click("#btn-substituir");
  await B.pagina.waitForFunction(() => /Backup restaurado/.test(document.querySelector("#status")?.textContent || ""));
  assert.deepEqual(await textosDosItens(B.pagina), ["Geladeira " + EMAIL120]);
  assert.deepEqual([...A.problemas, ...B.problemas], []);
  // desconectar: some a escolha, nada mais sai
  await B.pagina.click("#btn-drive-desconectar");
  await B.pagina.waitForSelector("#btn-drive-ligar");
  const n = g.chamadas.length; await B.pagina.waitForTimeout(200); assert.equal(g.chamadas.length, n);
  assert.deepEqual(await B.pagina.evaluate(() => Object.keys(localStorage).filter((k) => /drive/.test(k))), []);
  await A.contexto.close(); await B.contexto.close();
});

test("backup com senha vai cifrado ao Drive e a senha errada não restaura nada", async () => {
  const g = google(); const A = await abrir(g); await criarItem(A.pagina, "Segredo");
  await ligar(A.pagina);
  await A.pagina.click("#btn-senha"); await A.pagina.fill("#senha-1", "senha-bem-longa-1"); await A.pagina.fill("#senha-2", "senha-bem-longa-1");
  await A.pagina.click("#btn-drive-enviar");
  await A.pagina.waitForFunction(() => /Cópia enviada ao Drive/.test(document.querySelector("#drive-aviso")?.textContent || ""));
  const arq = [...g.arquivos.values()][0]; assert.ok(arq.name.endsWith("-senha.json")); assert.ok(!arq.texto.includes("Segredo")); assert.equal(JSON.parse(arq.texto).cifrado, 1);
  await A.pagina.click("#btn-drive-listar"); await A.pagina.waitForSelector("#drive-lista li");
  assert.match(await A.pagina.innerText("#drive-lista"), /com senha/);
  await A.pagina.click("#drive-lista button"); await A.pagina.waitForSelector("#senha-abrir:visible");
  await A.pagina.fill("#senha-abrir", "senha-errada-123"); await A.pagina.click("#btn-abrir-senha");
  await A.pagina.waitForFunction(() => document.querySelector("#senha-abrir").getAttribute("aria-invalid") === "true");
  assert.equal(await A.pagina.locator("#btn-substituir").count(), 0);
  await A.contexto.close();
});

test("erros ficam junto dos botões, visíveis e sem JSON do Google: cota cheia, permissão, 401 (entra de novo), sem rede", async () => {
  const g = google(); const A = await abrir(g, { largura: 320, altura: 568 }); await criarItem(A.pagina, "Geladeira"); await ligar(A.pagina);   // desde a 0.1.1 cópia vazia não é enviada
  const casos = [
    [{ status: 403, corpo: { error: { errors: [{ reason: "storageQuotaExceeded" }], message: "Quota {x}" } } }, /sem espaço/],
    [{ status: 403, corpo: { error: { errors: [{ reason: "insufficientPermissions" }] } } }, /não deu permissão/],
    [{ status: 500, corpo: { error: "INTERNO" } }, /não respondeu direito/]
  ];
  for (const [falha, re] of casos) {
    g.falha = falha; await A.pagina.click("#btn-drive-enviar");
    await A.pagina.waitForSelector("#drive-aviso.bad");
    const t = await aviso(A.pagina); assert.match(t, re); assert.doesNotMatch(t, /[{}]|error|Quota|INTERNO|\b50\d\b/);
    const r = await A.pagina.evaluate(() => { const b = document.querySelector("#drive-aviso").getBoundingClientRect(), topo = document.querySelector(".topo")?.getBoundingClientRect().bottom || 0; return { t: b.top, b: b.bottom, h: innerHeight, topo }; });
    assert.ok(r.t >= r.topo - 1 && r.b <= r.h, "erro visível na janela: " + JSON.stringify(r));
    assert.equal(await A.pagina.getAttribute("#drive-aviso", "role"), "alert");
  }
  g.falha = { status: 401 }; await A.pagina.click("#btn-drive-enviar"); await A.pagina.waitForSelector("#drive-aviso.bad"); assert.match(await aviso(A.pagina), /login do Google venceu/);
  const antes = g.logins; await A.pagina.click("#btn-drive-enviar"); await A.pagina.waitForFunction(() => /Cópia enviada/.test(document.querySelector("#drive-aviso")?.textContent || "")); assert.equal(g.logins, antes + 1, "entrou de novo");
  await A.contexto.setOffline(true); await A.pagina.click("#btn-drive-listar"); await A.pagina.waitForSelector("#drive-aviso.bad"); assert.match(await aviso(A.pagina), /Sem internet/);
  assert.deepEqual(A.problemas, []); await A.contexto.close();
});

for (const [largura, altura] of [[320, 568], [390, 844], [1280, 800]]) for (const tema of ["claro", "escuro"]) {
  test(`layout em ${largura}x${altura}, tema ${tema}: sem rolagem lateral, botões de 44 px, lista com 3 cópias e erro tudo aberto`, async () => {
    const g = google(); const A = await abrir(g, { largura, altura, tema });
    for (let i = 0; i < 3; i++) g.arquivos.set("copia0000" + i + "000", { name: `prazos-facil-backup-${1798000000000 + i * 864e5 * 40}${i === 1 ? "-senha" : ""}.json`, texto: "x" });
    await criarItem(A.pagina, "Geladeira"); await ligar(A.pagina); await A.pagina.click("#btn-drive-listar"); await A.pagina.waitForSelector("#drive-lista li");
    g.falha = { status: 403, corpo: { error: { errors: [{ reason: "storageQuotaExceeded" }] } } }; await A.pagina.click("#btn-drive-enviar"); await A.pagina.waitForSelector("#drive-aviso.bad");
    for (const largo of [false, true]) {
      if (largo) await A.pagina.evaluate((e) => { document.querySelector("#drive-secao").insertAdjacentElement("afterbegin", Object.assign(document.createElement("p"), { className: "dica", textContent: e })); }, EMAIL120);
      const m = await medirLayout(A.pagina); assert.ok(m.sw <= m.w, `rolagem lateral ${m.sw} > ${m.w}`); assert.deepEqual(m.fora, []); assert.deepEqual(m.estoura, []);
    }
    const baixos = await A.pagina.evaluate(() => [...document.querySelectorAll("#drive-secao button, #drive-secao a.btn")].filter((b) => b.getBoundingClientRect().height < 43.5).map((b) => b.id || b.textContent));
    assert.deepEqual(baixos, []);
    assert.deepEqual(A.problemas, []); await A.contexto.close();
  });
}
