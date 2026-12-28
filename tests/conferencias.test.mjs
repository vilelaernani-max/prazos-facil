// Conferências do repositório que rodam no `npm test` (regras 2, 8, 11 e 96 de testes do Repositório SoluFácil).
// Cada conferência roda no molde inteiro e também contra um exemplo com o defeito, para provar que pega.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import http from "node:http";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { pararRelogio, relogioSolto } from "./apoio/relogio.mjs";
import { onlyNoCodigo, onlyNaConfiguracao, conferirProjeto } from "./apoio/sem-only.mjs";
import { conferirApp, conferirLinks } from "./apoio/links.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const arquivosDeTeste = (pasta) => readdirSync(path.join(RAIZ, pasta), { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (e.name === "node_modules" ? [] : arquivosDeTeste(path.join(pasta, e.name))) : e.name.endsWith(".mjs") ? [path.join(pasta, e.name)] : []);

test("relógio: nenhum teste usa a hora de agora sem parar o relógio", () => {
  const achados = [...arquivosDeTeste("tests")]
    .flatMap((f) => relogioSolto(readFileSync(path.join(RAIZ, f), "utf8"), f));
  assert.deepEqual(achados.map((a) => `${a.arquivo}:${a.linha} ${a.motivo}`), []);
});

test("relógio: a conferência acusa a hora de agora solta e a data só com dia", () => {
  const solto = 'test("x", () => {\n  const d = new Date();\n});\n';
  // Os exemplos com defeito são montados em pedaços, para a conferência do próprio arquivo não acusá-los.
  const soDia = 'test("x", (t) => {\n  pararRelogio(t, "2026-12-01 10:00");\n  new Date' + '("2026-12-01");\n});\n';
  const parado = 'test("x", (t) => {\n  pararRelogio(t, "2026-12-01 10:00");\n  const d = new Date();\n});\n';
  const livre = 'test("x", () => {\n  Date.now(); // relógio-livre: confere a hora real\n});\n';
  assert.equal(relogioSolto(solto).length, 1);
  assert.equal(relogioSolto(soDia).length, 1);
  assert.equal(relogioSolto(parado).length, 0);
  assert.equal(relogioSolto(livre).length, 0);
});

test("relógio parado: 31/12 às 23h50 vira 01/01 depois de 15 minutos, em hora local", (t) => {
  const relogio = pararRelogio(t, "2026-12-31 23:50");
  assert.equal(new Date().getFullYear(), 2026);
  const depois = relogio.avancar(15);
  assert.deepEqual([depois.getFullYear(), depois.getMonth() + 1, depois.getDate(), depois.getHours(), depois.getMinutes()], [2027, 1, 1, 0, 5]);
  assert.throws(() => pararRelogio(t, "2026-02-30 10:00"), /não existe/);
});

test("sem rede: o teste de unidade não sai para a internet", async () => {
  await assert.rejects(fetch("https://exemplo.invalid/"), (e) => e.code === "REDE_BLOQUEADA" && /exemplo\.invalid/.test(e.message));
  assert.throws(() => http.get("http://exemplo.invalid/"), (e) => e.code === "REDE_BLOQUEADA");
});

test("sem rede: a própria máquina continua livre", async () => {
  const servidor = http.createServer((req, res) => res.end("ok"));
  await new Promise((ok) => servidor.listen(0, "127.0.0.1", ok));
  try {
    const r = await fetch("http://127.0.0.1:" + servidor.address().port + "/");
    assert.equal(await r.text(), "ok");
  } finally {
    await new Promise((ok) => servidor.close(ok));
  }
});

test(".only: nenhum esquecido nos testes nem na configuração", () => {
  assert.deepEqual(conferirProjeto(RAIZ), []);
});

test(".only: a conferência acusa a marca no teste e a opção no comando", () => {
  const ONLY = ".on" + "ly";
  assert.equal(onlyNoCodigo("test" + ONLY + '("x", () => {});').length, 1);
  assert.equal(onlyNoCodigo('test("x", { on' + 'ly: true }, () => {});').length, 1);
  assert.equal(onlyNoCodigo('// test.only("comentado") não conta').length, 0);
  assert.equal(onlyNaConfiguracao({ "package.json": '"test": "node --test --test-only"' }).length, 1);
});

test("links: todo caminho interno do app aponta para algo que existe", () => {
  const r = conferirApp(RAIZ);
  const achados = Array.isArray(r) ? r : r.achados;
  assert.deepEqual(achados, []);
});

test("links: a conferência acusa arquivo que falta, grafia errada e caminho com / no começo", () => {
  const html = (corpo) => ({ "index.html": `<!doctype html><html><head><link rel="stylesheet" href="${corpo}"></head><body></body></html>`, "estilo.css": "" });
  const achar = (arquivos) => {
    const r = conferirLinks(arquivos);
    return Array.isArray(r) ? r : r.achados;
  };
  assert.equal(achar(html("estilo.css")).length, 0);
  assert.equal(achar(html("falta.css")).length, 1);
  assert.equal(achar(html("Estilo.css")).length, 1);
  assert.equal(achar(html("/estilo.css")).length, 1);
});

test("relógio: a conferência acusa as outras formas de pedir a hora de agora", () => {
  const caso = (corpo) => 'test("x", () => {\n  ' + corpo + '\n});\n';
  const soltos = ["new Date;", "Date.now( );", "Date();", "new Intl.DateTimeFormat('pt-BR').format();", 'Date.parse("2026-12-01");', 'new Date' + '("2026-12");']; // relógio-livre: exemplo com defeito
  for (const s of soltos) assert.equal(relogioSolto(caso(s)).length, 1, s);
  const falsoParado = 'test("x", (t) => {\n  t.mock.timers.enable({ apis: ["setTimeout"] });\n  new Date();\n});\n'; // relógio-livre: exemplo com defeito
  const comentado = 'test("x", () => {\n  // pararRelogio(t, "2026-12-01 10:00");\n  new Date();\n});\n'; // relógio-livre: exemplo com defeito
  assert.equal(relogioSolto(falsoParado).length, 1);
  assert.equal(relogioSolto(comentado).length, 1);
  assert.equal(relogioSolto(caso("new Date(2026, 11, 1);")).length, 0);
});

test("relógio: a conferência olha também as subpastas de tests/", () => {
  assert.ok(arquivosDeTeste("tests").some((f) => f.includes(path.join("tests", "apoio"))));
  assert.ok(arquivosDeTeste("tests").some((f) => f.includes(path.join("tests", "e2e"))));
});

test("sem rede: consulta de DNS fora do lookup também é bloqueada", async () => {
  const dns = (await import("node:dns")).default;
  assert.throws(() => dns.resolve4("exemplo.invalid", () => {}), (e) => e.code === "REDE_BLOQUEADA");
  assert.throws(() => dns.lookup("exemplo.invalid", () => {}), (e) => e.code === "REDE_BLOQUEADA");
});

test("links: a conferência acusa âncora que falta, caminho para fora, % inválido e formas sem aspas", () => {
  const achar = (arquivos) => { const r = conferirLinks(arquivos); return Array.isArray(r) ? r : r.achados; };
  const pagina = (corpo, extra = {}) => ({ "index.html": `<!doctype html><html><body id="topo">${corpo}</body></html>`, "outra.html": "<p id=\"ok\">", "estilo.css": "", ...extra });
  assert.equal(achar(pagina('<a href="outra.html#ok">a</a>')).length, 0);
  assert.equal(achar(pagina('<a href="outra.html#nada">a</a>')).length, 1);
  assert.equal(achar(pagina('<a href="outra.html?x=1#nada">a</a>')).length, 1);
  assert.equal(achar(pagina('<a href="../fora.html">a</a>')).length, 1);
  assert.equal(achar(pagina('<a href="a%zz.html">a</a>')).length, 1);
  assert.equal(achar(pagina("<a href=falta.html>a</a>")).length, 1);
  assert.equal(achar(pagina('<A HREF="falta.html">a</A>')).length, 1);
  assert.equal(achar(pagina("", { "estilo.css": '@import "falta.css";' })).length, 1);
  assert.equal(achar(pagina("", { "src/a.js": 'import "./falta.js";' })).length, 1);
  assert.equal(achar(pagina("", { "src/a.js": 'import x from "/src/falta.js";' })).length, 1);
  assert.equal(achar(pagina("", { "sub/index.html": "", "manifest.webmanifest": '{"start_url":"./","scope":"./sub/"}' })).length, 1);
  assert.equal(achar(pagina("", { "sw.js": 'const CASCO = ["./", "falta.js"];' })).length, 1);
});
