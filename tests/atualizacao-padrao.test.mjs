// 0.10.0 (docs/spec/0.10.0.md, CA-100-1 a CA-100-6): o padrão de atualização, sem navegador. O fluxo de verdade está em tests/e2e/atualizacao-real.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const Idioma = require("../src/idioma.js");

// ---------- a página: Atualizar e procurar versão nova ----------
function elFalso(tag, atributos, ...filhos) {
  const e = { tag, attrs: {}, filhos, ouv: {}, disabled: false, textContent: "", addEventListener(n, f) { this.ouv[n] = f; }, setAttribute(k, v) { this.attrs[k] = v; } };
  for (const [k, v] of Object.entries(atributos || {})) { if (k === "texto") e.textContent = v; else if (k === "classe") e.classe = v; else e.attrs[k] = v; }
  return e;
}
function cenario({ controller = {}, waiting = null, update = true } = {}) {
  const corpo = { filhos: [], appendChild(f) { this.filhos.push(f); } };
  const swOuv = {}, docOuv = {}, postadas = [], recargas = [], atualizacoes = [];
  const sw = { controller, addEventListener: (n, f) => { swOuv[n] = f; } };
  const reg = { waiting: waiting && { postMessage: (m) => postadas.push(m) }, installing: null, addEventListener() {} };
  if (update) reg.update = () => { atualizacoes.push(1); return update === "recusa" ? Promise.reject(new TypeError("Failed to fetch")) : Promise.resolve(); };
  const doc = { visibilityState: "visible", getElementById: (id) => corpo.filhos.find((f) => f.id === id) || null, body: corpo, addEventListener: (n, f) => { docOuv[n] = f; } };
  const raiz = { Idioma, Dom: { el: elFalso }, document: doc, navigator: { serviceWorker: sw }, location: { reload: () => recargas.push(1) } };
  vm.runInNewContext(ler("src/atualizacao.js"), raiz);
  return { A: raiz.Atualizacao, reg, doc, swOuv, docOuv, postadas, recargas, atualizacoes, tocar: () => corpo.filhos.find((f) => f.id === "aviso-versao").filhos[1].ouv.click() };
}

test("CA-100-6: o clients.claim da primeira instalação (controllerchange antigo) não faz o Atualizar recarregar a versão velha: o toque manda SKIP_WAITING e só recarrega quando a nova assume", () => {
  // a primeira instalação assume a aba (controllerchange sem pedido, sem recarga); depois há versão esperando e a pessoa toca Atualizar
  const f = cenario({ controller: {}, waiting: true }); f.A.iniciar(f.reg); f.swOuv.controllerchange();
  f.tocar();
  assert.deepEqual(f.postadas, ["SKIP_WAITING"], "pediu a ativação em vez de recarregar a velha");
  assert.deepEqual(f.recargas, [], "ainda não recarrega");
  f.swOuv.controllerchange(); f.swOuv.controllerchange();
  assert.equal(f.recargas.length, 1, "recarrega uma vez só, quando a nova assume");
});

test("CA-100-4: procura versão nova ao abrir e toda vez que a aba fica visível; escondida não procura; sem rede não lança", async () => {
  const c = cenario({}); c.A.iniciar(c.reg);
  assert.equal(c.atualizacoes.length, 1, "ao abrir");
  c.doc.visibilityState = "hidden"; c.docOuv.visibilitychange(); assert.equal(c.atualizacoes.length, 1, "escondida não procura");
  c.doc.visibilityState = "visible"; c.docOuv.visibilitychange(); c.docOuv.visibilitychange(); assert.equal(c.atualizacoes.length, 3, "cada volta procura");
  const sem = cenario({ update: "recusa" }); sem.A.iniciar(sem.reg); sem.docOuv.visibilitychange();
  await new Promise((r) => setImmediate(r));   // a promessa recusada já foi tratada; um unhandledRejection derrubaria este teste
  assert.equal(sem.atualizacoes.length, 2);
  assert.doesNotThrow(() => cenario({ update: false }).A.iniciar(cenario({ update: false }).reg), "registro sem update não quebra");
});

// ---------- o sw.js ----------
function carregarSW({ caches: guardados = {}, addAll = () => Promise.resolve(), rede = null } = {}) {
  const ouv = {}, chamadas = { claim: 0, ativacoes: 0, abertos: [], match: [], rede: [] };
  const self = { addEventListener: (n, f) => { ouv[n] = f; }, skipWaiting: () => { chamadas.ativacoes++; return Promise.resolve(); }, clients: { claim: () => { chamadas.claim++; return Promise.resolve(); } } };
  const caches = {
    open: (nome) => { chamadas.abertos.push(nome); const seu = guardados[nome] || {}; return Promise.resolve({ addAll, match: (req, opcoes) => { chamadas.match.push([req.url, opcoes]); return Promise.resolve(seu[opcoes && opcoes.ignoreSearch ? req.url.split("?")[0] : req.url]); } }); },
    match: (req) => Promise.resolve(Object.values(guardados).map((c) => c[req.url]).find(Boolean)),
    keys: () => Promise.resolve(Object.keys(guardados)), delete: () => Promise.resolve(true)
  };
  vm.runInNewContext(ler("sw.js"), { self, caches, Request: class { constructor(u) { this.url = u; } }, fetch: (r) => { chamadas.rede.push(r.url); return rede ? rede(r) : Promise.resolve("rede:" + r.url); } });
  const buscar = async (url) => { let r; ouv.fetch({ request: { method: "GET", url }, respondWith: (p) => { r = p; } }); return r; };
  return { ouv, chamadas, buscar };
}

test("CA-100-3: o fetch lê só o cache da versão em uso (nunca o de uma versão velha ainda não apagada) e ignora a query", async () => {
  const versao = /VERSAO = "([^"]+)"/.exec(ler("sw.js"))[1], prefixo = /PREFIXO = "([^"]+)"/.exec(ler("sw.js"))[1];
  const sw = carregarSW({ caches: { [prefixo + "0.0.1-velha"]: { "/index.html": "VELHO", "/so-na-velha.js": "VELHO" }, [prefixo + versao]: { "/index.html": "NOVO" } } });
  assert.equal(await sw.buscar("/index.html"), "NOVO", "a versão em uso vence a velha");
  assert.equal(await sw.buscar("/so-na-velha.js"), "rede:/so-na-velha.js", "o que só a versão velha tem vai à rede, não ao cache velho");
  assert.equal(await sw.buscar("/index.html?origem=pwa"), "NOVO", "query não esconde o casco (atalho do aparelho, offline)");
  assert.deepEqual([...new Set(sw.chamadas.abertos)], [prefixo + versao]);
});

test("CA-100-5: a versão nova só assume por mensagem (nunca na instalação), assume as abas ao ativar", async () => {
  const sw = carregarSW({ caches: { "prazos-facil-0.0.1": {}, "outro-1.0": {} } });
  const e = { waitUntil(p) { e.p = p; } };
  sw.ouv.install(e); await e.p; assert.equal(sw.chamadas.ativacoes, 0, "instalar não assume");
  const a = { waitUntil(p) { a.p = p; } };
  sw.ouv.activate(a); await a.p; assert.equal(sw.chamadas.claim, 1, "ativar assume as abas abertas (clients.claim)");
  sw.ouv.message({ data: "SKIP_WAITING" }); assert.equal(sw.chamadas.ativacoes, 1);
});

test("CA-100-5: instalação com arquivo do casco que falha não é aceita (a versão nova não ativa nem vira aviso) e fetch sem rede fora do casco dá erro de rede, nunca o index", async () => {
  const sw = carregarSW({ addAll: () => Promise.reject(new TypeError("404 de um arquivo do casco")) });
  const e = { waitUntil(p) { e.p = p; } };
  sw.ouv.install(e);
  await assert.rejects(e.p, /404 de um arquivo do casco/, "o install falha por inteiro: casco incompleto não vira versão");
  const off = carregarSW({ caches: { [/PREFIXO = "([^"]+)"/.exec(ler("sw.js"))[1] + /VERSAO = "([^"]+)"/.exec(ler("sw.js"))[1]]: { "/index.html": "INDEX" } }, rede: () => Promise.reject(new TypeError("Failed to fetch")) });
  await assert.rejects(off.buscar("/rota-fora-do-casco.json"), /Failed to fetch/, "sem rede e fora do casco: erro de rede");
  assert.equal(await off.buscar("/index.html"), "INDEX", "o que está no casco segue respondendo");
});

// ---------- registro, cabeçalhos e documento ----------
test("CA-100-1: o registro usa updateViaCache none", () => {
  assert.match(ler("src/app.js"), /serviceWorker\.register\("sw\.js", \{ updateViaCache: "none" \}\)/);
});

test("CA-100-2: _headers manda no-cache para /, /index.html e /sw.js sem tirar nenhum cabeçalho de segurança", () => {
  const blocos = new Map(); let atual = null;
  for (const l of ler("_headers").split("\n")) { if (/^\S/.test(l)) { atual = l.trim(); blocos.set(atual, []); } else if (atual && l.trim()) blocos.get(atual).push(l.trim()); }
  for (const rota of ["/", "/index.html", "/sw.js"]) assert.deepEqual(blocos.get(rota), ["Cache-Control: no-cache"], rota);
  const todos = blocos.get("/*").join("\n");
  for (const h of ["Content-Security-Policy:", "Strict-Transport-Security:", "X-Content-Type-Options:", "Referrer-Policy:", "Permissions-Policy:"]) assert.ok(todos.includes(h), h);
  assert.ok(![...blocos.values()].flat().some((l) => /max-age=(?!31536000)\d{4,}/.test(l) && /cache-control/i.test(l)), "nenhum cache longo no HTML nem no sw.js");
});

test("CA-100-2: docs/ATUALIZACAO.md existe e explica o padrão, os hospedeiros e o que o app herdeiro copia", () => {
  assert.ok(existsSync(new URL("../docs/ATUALIZACAO.md", import.meta.url)));
  const d = ler("docs/ATUALIZACAO.md");
  for (const t of ["updateViaCache", "_headers", "GitHub Pages", "Cloudflare Pages", "Netlify", "SKIP_WAITING", "visibilitychange", "atualizacao-real.e2e.mjs", "Como o app herdeiro copia"]) assert.ok(d.includes(t), "falta: " + t);
});
