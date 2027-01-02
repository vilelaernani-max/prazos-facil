// 0.1.1: achados dos leitores de código (por ação, A; por regra, R) e da auditoria externa (E) que rodam sem navegador. Os de tela estão em tests/e2e/leitores-011.e2e.mjs.
// Cada teste falhava na 0.1.0 (rode com MOLDE_RAIZ apontando para uma cópia dela) e passa na 0.1.1.
import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import path from "node:path";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

const RAIZ = process.env.MOLDE_RAIZ || path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(path.join(RAIZ, "package.json"));
const ler = (p) => readFileSync(path.join(RAIZ, p), "utf8");
const Prazos = require("./src/prazos.js"), Plano = require("./src/plano.js"), Drive = require("./src/drive.js"), Backup = require("./src/backup.js"), Conferir = require("./src/backup-conferir.js");
const Formatos = require("./src/formatos.js"), Pais = require("./src/pais.js");
const dia = (base, n) => { const d = new Date(base + "T00:00:00Z"); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };

// ---------- valor (E2) ----------
function valorEm(idioma) {
  const raiz = { Formatos: Formatos.criar({ localidade: () => idioma }, Pais) };
  vm.runInNewContext("(function () {" + ler("src/valor.js") + "}).call(raiz)", { raiz });
  return raiz.Valor;
}
test("E2: o que o app escreve no campo de valor passa no leitor do próprio campo, nos três idiomas do catálogo", () => {
  for (const idioma of ["pt-BR", "en", "es"]) {
    const V = valorEm(idioma);
    for (const c of [0, 1, 99, 100, 1050, 125050, 1234567, 99999999]) assert.equal(V.lerValor(V.textoDoValor(c)), c, idioma + " " + V.textoDoValor(c));
  }
  assert.equal(valorEm("en").lerValor("1,250.50"), 125050);
  for (const ruim of ["1.250,50", "1,25.50", "10,5", "1250.505"]) assert.equal(valorEm("en").lerValor(ruim), null, "en recusa o ambíguo: " + ruim);
});

// ---------- prazos ----------
const item = (o = {}) => ({ id: "i1", texto: "Coisa", tipo: "compra", duravel: true, dataRecebimento: "2026-03-10", ...o });
const gar = (id, tipo, inicio, meses) => ({ id, itemId: "i1", tipo, inicio, meses });
test("R18: a estendida que começa no dia seguinte ao fim da contratual conta os meses do fim dela (12 + 12 = 24 meses, sem ganhar um dia); a que começa em outro dia segue contando do início", () => {
  const fins = (gs) => Prazos.garantiasDoItem(Prazos.paraCalculo(item(), gs)).filter((g) => g.tipo === "estendida").map((g) => g.fim);
  assert.deepEqual(fins([gar("a", "contratual", "2026-03-10", 12), gar("b", "estendida", "2027-03-11", 12)]), ["2028-03-10"]);
  assert.deepEqual(fins([gar("b", "estendida", "2027-03-11", 12), gar("a", "contratual", "2026-03-10", 12)]), ["2028-03-10"], "a ordem do cadastro não importa");
  assert.deepEqual(fins([gar("a", "contratual", "2026-03-10", 12), gar("b", "estendida", "2027-05-01", 12)]), ["2028-05-01"]);
});
test("R21: garantia de 30 dias (não durável) não vira decisão no dia do recebimento; entra nos últimos 20 dias. A de 90 dias segue nos últimos 30", () => {
  const em = (it, hoje) => Prazos.decisoesDosRegistros([it], [], [], hoje).length;
  const racao = item({ duravel: false, dataRecebimento: "2026-12-30" });
  assert.deepEqual([0, 9, 10, 30, 31, 32].map((n) => em(racao, dia("2026-12-30", n))), [0, 0, 1, 1, 1, 0]);   // 31 = venceu ontem (ainda aparece, 02/01/2027)
  const tv = item({ dataRecebimento: "2026-10-01" });   // legal até 30/12/2026
  assert.deepEqual([59, 60, 90, 91, 92].map((n) => em(tv, dia("2026-10-01", n))), [0, 1, 1, 1, 0]);
});
test("R22: a decisão da garantia de um serviço fala do serviço, não do produto; a da compra não muda", () => {
  const texto = (tipo) => Prazos.decisoesDosRegistros([item({ tipo, dataRecebimento: "2026-10-01" })], [], [], "2026-12-20")[0].texto;
  assert.match(texto("servico"), /conferir o serviço agora$/); assert.doesNotMatch(texto("servico"), /produto/);
  assert.match(texto("compra"), /testar o produto agora$/);
});
test("R26: garantia legal registrada (só vem de backup) aparece quando faltam dados para calcular a do item, e não aparece duas vezes quando há a calculada", () => {
  const legal = { id: "g", itemId: "i1", tipo: "legal", inicio: "2026-05-01", fim: "2026-07-30" };
  const de = (it) => Prazos.garantiasDoItem(Prazos.paraCalculo(it, [legal])).map((g) => [g.tipo, g.fim]);
  assert.deepEqual(de(item({ dataRecebimento: undefined })), [["legal", "2026-07-30"]]);
  assert.deepEqual(de(item()), [["legal", "2026-06-08"]]);
});
test("R3: uteisEntre é o inverso de diasUteisA; dia que não é útil, igual ou anterior devolve null", () => {
  for (const base of ["2026-12-18", "2026-12-19", "2026-12-24"]) for (const n of [1, 5, 20]) assert.equal(Prazos.uteisEntre(base, Prazos.diasUteisA(base, n)), n, base + " + " + n);
  for (const [a, b] of [["2026-12-18", "2026-12-25"], ["2026-12-18", "2026-12-19"], ["2026-12-18", "2026-12-18"], ["2026-12-18", "2026-12-01"], ["2026-12-18", "lixo"]]) assert.equal(Prazos.uteisEntre(a, b), null, b);
});

// ---------- plano ----------
const reg = (maior, play) => ({ v: 1, maior, ...(play ? { play } : {}) });
test("R12: mais de 400 dias parado: o aviso de relógio errado sai quando a Play responde; no pago, o app pede para conectar", () => {
  const velho = reg("2026-12-30"), HOJE = "2028-03-01";
  assert.equal(Plano.situacao(velho, HOJE, true).relogioSuspeito, true);
  const depois = Plano.aplicarResposta(velho, { estado: "nenhuma" }, HOJE);
  assert.equal(Plano.situacao(depois, HOJE, true).relogioSuspeito, false);
  assert.equal(Plano.situacao(depois, "2030-01-10", true).relogioSuspeito, true, "e volta a valer a defesa para o próximo salto");
  assert.equal(Plano.situacao(Plano.aplicarResposta(null, { estado: "nenhuma" }, HOJE), HOJE, true).relogioSuspeito, false, "instalação nova muito depois desta versão");
  const pago = Plano.situacao(reg("2026-12-30", { estado: "ativo", em: "2026-12-30", ate: "2027-01-30" }), HOJE, true);
  assert.deepEqual([pago.plano, pago.precisaConectar], ["pago", true]);
});
test("R13: anual sem data de fim da Play vale um ano mais a folga (370 dias) sem conferir; o mensal segue em 35", () => {
  const p = (plano, n) => Plano.situacao(reg(dia("2026-12-30", n), { estado: "ativo", em: "2026-12-30", plano }), dia("2026-12-30", n), true).plano;
  assert.deepEqual([p("anual", 36), p("anual", 370), p("anual", 371), p("mensal", 35), p("mensal", 36)], ["pago", "pago", "gratis", "pago", "gratis"]);
});
test("R28: um dia para trás (viagem de fuso) não é relógio errado; dois dias, sim", () => {
  assert.deepEqual(["2026-12-31", "2026-12-30", "2026-12-29"].map((h) => Plano.situacao(reg("2026-12-31"), h, true).relogioSuspeito), [false, false, true]);
});

// ---------- drive ----------
test("R16: dois aparelhos na mesma conta: cada um limpa só as suas cópias; a cópia sem marca segue contada como deste", async () => {
  const arquivos = new Map(); let seq = 0, relogio = Date.UTC(2026, 11, 30, 12);
  const fetch = async (url, o = {}) => {
    const u = new URL(url);
    if (o.method === "POST") {
      const meta = JSON.parse(o.body.split("\r\n\r\n")[1].split("\r\n--")[0]), id = "arq" + String(++seq).padStart(10, "0");
      arquivos.set(id, { id, name: meta.name, appProperties: meta.appProperties, createdTime: new Date(relogio).toISOString() });
      return new Response(JSON.stringify({ id, name: meta.name }));
    }
    if (o.method === "DELETE") { arquivos.delete(u.pathname.split("/").pop()); return new Response(null, { status: 204 }); }
    assert.match(u.searchParams.get("fields"), /appProperties/);
    return new Response(JSON.stringify({ files: [...arquivos.values()] }));
  };
  const aparelho = (id) => {
    const m = new Map();
    return Drive.criar({ fetch, agora: () => relogio, clientId: "123456789012-abcdefghijklmnop.apps.googleusercontent.com", aleatorio: (n) => "a".repeat(n * 2), aparelho: () => id, plano: () => "pago", online: () => true, retorno: "https://x.y/r.html",
      loja: { ler: (k) => m.get(k) ?? null, gravar: (k, v) => m.set(k, v), tirar: (k) => m.delete(k) },
      entrar: (_, s) => Promise.resolve("#access_token=ya29." + "t".repeat(40) + "&token_type=Bearer&expires_in=3599&scope=" + encodeURIComponent(Drive.ESCOPO) + "&state=" + s) });
  };
  const A = aparelho("a".repeat(16)), B = aparelho("b".repeat(16));
  await A.ligar(); await B.ligar();
  const enviar = async (d) => { relogio += 60000; await d.enviar("{}"); };
  await enviar(B); for (let i = 0; i < 5; i++) await enviar(A);
  const conta = () => [...arquivos.values()].map((a) => a.appProperties?.aparelho?.[0]).sort().join("");
  assert.equal(conta(), "aaab", "a cópia de B sobrevive aos envios de A");
  for (let i = 0; i < 4; i++) await enviar(B);
  assert.equal(conta(), "aaabbb");
});

// ---------- conferir ----------
const envelope = (dados) => Backup.importar(Backup.exportar(dados, { app: "prazos-facil", versaoApp: "0.1.1", criadoEm: "2026-12-30T10:00:00-03:00" }), { app: "prazos-facil" });
const it = (id) => ({ id, texto: "Item " + id, tipo: "servico", criadoEm: 1, atualizadoEm: 1 });
const ch = (id) => ({ id, disse: "x", instante: 1, criadoEm: 1, atualizadoEm: 1 });
test("R17: 'a mesma quantidade' olha cada tipo, não a soma (2 itens no aparelho não é igual a 1 item e 1 chamado no arquivo)", () => {
  const a = Conferir.analisar(envelope({ itens: [it("a")], garantias: [], chamados: [ch("b")], comprovantes: [] }));
  const frase = (o) => { const ap = Conferir.ponto.contar(o); return Conferir.linhas(a, ap.reduce((s, x) => s + x.n, 0), ap).slice(-2)[0]; };
  assert.match(frase({ itens: [1, 2], garantias: [], chamados: [], comprovantes: [] }), /É só informação/);
  assert.notEqual(frase({ itens: [1], garantias: [], chamados: [1], comprovantes: [] }), frase({ itens: [1, 2], garantias: [], chamados: [], comprovantes: [] }));
  assert.doesNotMatch(frase({ itens: [1], garantias: [], chamados: [1], comprovantes: [] }), /É só informação/);
});
test("A11: a lista das decisões resolvidas no arquivo não é acusada como dado desconhecido pelo Conferir; outra lista estranha segue acusada", () => {
  const a = (extra) => Conferir.analisar(envelope({ itens: [it("a")], garantias: [], chamados: [], comprovantes: [], ...extra }));
  assert.deepEqual(a({ vistas: ["prazo:b:2026-12-20"] }).extras, []); assert.equal(a({ vistas: ["prazo:b:2026-12-20"] }).erro, "");
  assert.deepEqual(a({ outra: [1] }).extras, ["outra"]);
});

// ---------- service worker (A18) ----------
function sw({ falha = "", rede } = {}) {
  const ouv = {}, guardado = new Map();
  const cache = { addAll: async (l) => { if (falha && l.some((r) => r.url === falha)) throw new TypeError("falhou"); for (const r of l) guardado.set(r.url, 1); }, match: async () => undefined, put: async (req, res) => { guardado.set("put:" + req.url, await res.text()); } };
  vm.runInNewContext(ler("sw.js"), { self: { addEventListener: (n, f) => { ouv[n] = f; }, clients: {}, skipWaiting() {} }, caches: { open: async () => cache, keys: async () => [] }, Request: class { constructor(url) { this.url = url; } }, fetch: rede, URL });
  return { ouv, guardado };
}
test("A18: uma peça tardia que falha não derruba as outras, e a peça buscada depois entra no cache mesmo com a resposta já lida pela página", async () => {
  const a = sw({ falha: "src/ics.js" }); let espera;
  a.ouv.install({ waitUntil: (p) => { espera = p; } }); await espera; await new Promise((ok) => setTimeout(ok, 20));
  assert.ok(a.guardado.has("src/dossie.js") && a.guardado.has("src/ajuda.js"), "as outras peças tardias entram"); assert.ok(!a.guardado.has("src/ics.js"));
  const b = sw({ rede: async () => new Response("CORPO") }), esperas = []; let resposta;
  b.ouv.fetch({ request: { method: "GET", url: "https://x.y/src/ics.js" }, respondWith: (p) => { resposta = p; }, waitUntil: (p) => esperas.push(p) });
  assert.equal(await (await resposta).text(), "CORPO"); await Promise.all(esperas); await new Promise((ok) => setTimeout(ok, 20));
  assert.equal(b.guardado.get("put:https://x.y/src/ics.js"), "CORPO");
});

// ---------- dossiê ----------
test("R25: o dossiê diz se o item é durável, que decide 90 ou 30 dias", () => {
  Object.assign(require("./src/idioma.js").catalogos["pt-BR"], require("./src/idiomas/sob-demanda/telas.js")["pt-BR"]);   // no app, a tela já o carregou
  const Dossie = require("./src/dossie.js"), texto = (duravel) => Dossie.paginar(Dossie.documento({ agora: Date.UTC(2026, 11, 30, 13), item: item({ duravel }), garantias: [], comprovantes: [], chamados: [], itens: [] })).flat().map((o) => o.texto).join(" ");
  assert.match(texto(true), /Durável:? *Sim/); assert.match(texto(false), /Durável:? *Não/); assert.doesNotMatch(texto(undefined), /Durável/);
});

// ---------- textos ----------
test("A22 e R29: novidades.json só traz versões deste app", () => {
  assert.deepEqual(JSON.parse(ler("novidades.json")).map((v) => v.versao).filter((v) => !/^0\.1\.\d+$/.test(v)), []);
});
