import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
// Todos os .js de src/, subpastas incluídas (idiomas/ e paises/ desde a 0.3.0).
const listarJS = (dir) => readdirSync(new URL("../" + dir, import.meta.url), { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? listarJS(dir + e.name + "/") : e.name.endsWith(".js") ? [dir + e.name] : []);
const FONTES_JS = listarJS("src/");

test("versão igual em versao.js, package.json, sw.js, index.html e CHANGELOG", () => {
  const v = /VERSAO = "([^"]+)"/.exec(ler("src/versao.js"))[1];
  const pkg = JSON.parse(ler("package.json")).version;
  const sw = /VERSAO = "([^"]+)"/.exec(ler("sw.js"))[1];
  const html = /id="versao">v([^<]+)</.exec(ler("index.html"))[1];
  const log = /^## \[?(\d+\.\d+\.\d+)/m.exec(ler("CHANGELOG.md"))[1];
  assert.deepEqual([pkg, sw, html, log], [v, v, v, v]);
});

test("CSP presente e sem script ou estilo inline permitido", () => {
  const csp = /Content-Security-Policy" content="([^"]+)"/.exec(ler("index.html"))[1];
  assert.ok(csp.includes("script-src 'self'"));
  assert.ok(!csp.includes("unsafe-inline"));
  assert.ok(!csp.includes("unsafe-eval"));
});

test("todo arquivo do casco do service worker existe", () => {
  const lista = /CASCO = \[([^\]]+)\]/.exec(ler("sw.js"))[1].match(/"([^"]+)"/g).map((s) => s.slice(1, -1));
  for (const f of lista) {
    if (f === "./") continue;
    assert.doesNotThrow(() => ler(f), f);
  }
});

test("todo script do index.html está no casco do service worker (abre offline)", () => {
  const html = ler("index.html");
  const sw = ler("sw.js");
  for (const m of html.matchAll(/(?:src|href)="([^"#]+)"/g)) {
    if (/^https?:/.test(m[1])) assert.fail("recurso externo no index.html: " + m[1]);
    assert.ok(sw.includes('"' + m[1] + '"'), "fora do casco: " + m[1]);
  }
});

test("nenhuma chave ou segredo no código", () => {
  for (const f of ["index.html", "sw.js", ...FONTES_JS]) {
    assert.ok(!/(api[_-]?key|secret|senha|password)\s*[:=]\s*["'][^"']+/i.test(ler(f)), f);
  }
});

test("ninguém usa toISOString().slice para data (hora local sempre)", () => {
  for (const f of [...FONTES_JS, "sw.js"]) {
    assert.ok(!/toISOString\(\)\s*\.\s*(slice|substring|substr|split)/.test(ler(f)), f);
  }
});

test("manifest: o nome instalado é o mesmo do título da página (não fica o nome de outro app)", () => {
  const m = JSON.parse(ler("manifest.webmanifest"));
  const titulo = /<title>([^<]+)<\/title>/.exec(ler("index.html"))[1];
  assert.equal(m.name, titulo);
  assert.equal(m.short_name, titulo);
  assert.ok(!/RN Fácil|Nivelamento|NORMAM/.test(JSON.stringify(m)), "manifest com texto do RN Fácil");
});

test("manifest: ícones existem, têm o tamanho declarado e há um maskable", () => {
  const m = JSON.parse(ler("manifest.webmanifest"));
  assert.ok(m.icons.some((i) => i.sizes === "192x192" && i.purpose === "any"));
  assert.ok(m.icons.some((i) => i.sizes === "512x512" && i.purpose === "any"));
  assert.ok(m.icons.some((i) => i.purpose === "maskable"));
  for (const i of m.icons) {
    const png = readFileSync(new URL("../" + i.src, import.meta.url));
    assert.equal(png.readUInt32BE(16) + "x" + png.readUInt32BE(20), i.sizes, i.src);
  }
  for (const f of ["icones/apple-touch-icon.png", "icones/icone.svg"]) assert.doesNotThrow(() => ler(f), f);
});

test("nenhum código do app injeta HTML ou executa texto (innerHTML, eval, document.write)", () => {
  const proibidos = /\b(innerHTML|outerHTML|insertAdjacentHTML|document\.write|eval\s*\(|new Function\s*\()/;
  for (const f of [...FONTES_JS, "sw.js"]) {
    assert.ok(!proibidos.test(ler(f)), f + " usa API de injeção de HTML ou execução de texto");
  }
});

test("todo arquivo citado no CSS (fontes) existe e está no casco do service worker", () => {
  const css = ler("estilo.css");
  const sw = ler("sw.js");
  const urls = [...css.matchAll(/url\(([^)]+)\)/g)].map((m) => m[1].replace(/["']/g, ""));
  assert.ok(urls.length >= 3, "esperava as 3 fontes da família");
  for (const u of urls) {
    assert.ok(!/^(https?:|data:)/.test(u), "recurso externo ou embutido no CSS: " + u);
    assert.doesNotThrow(() => readFileSync(new URL("../" + u, import.meta.url)), u);
    assert.ok(sw.includes('"' + u + '"'), "fora do casco: " + u);
  }
});

test("licenças das fontes acompanham o repositório", () => {
  for (const f of ["licencas/OFL-AtkinsonHyperlegible.txt", "licencas/OFL-BricolageGrotesque.txt"]) {
    assert.match(ler(f), /SIL OPEN FONT LICENSE|SIL Open Font License/i, f);
  }
});

test("todo arquivo de src/ está no casco do service worker (arquivo novo entra no CASCO)", () => {
  const sw = ler("sw.js");
  assert.ok(FONTES_JS.length >= 18, "esperava os arquivos de src/ e das subpastas");
  for (const f of FONTES_JS) assert.ok(sw.includes('"' + f + '"'), "fora do casco: " + f);
});

// Peças sob demanda (0.12.0, docs/REGRAS-NO-MOLDE.md): fora do index.html de propósito; o app.js as baixa quando a pessoa pede e cada uma está no CASCO.
const SOB_DEMANDA = ["src/restauro.js", "src/backup-conferir.js", "src/idiomas/sob-demanda/conferir.js", "src/prazos.js", "src/idiomas/sob-demanda/prazos.js", "src/idiomas/sob-demanda/telas.js", "src/valor.js", "src/ics.js", "src/dossie.js", "src/idiomas/sob-demanda/dossie.js", "src/plano-loja.js", "src/plano.js", "src/tela-plano.js", "src/idiomas/sob-demanda/plano.js", "src/ajuda.js", "src/idiomas/sob-demanda/ajuda.js", "src/telas.js", "src/tela-chamados.js", "src/tela-itens.js", "src/drive.js", "src/drive-tela.js", "src/idiomas/sob-demanda/drive.js", "src/arquivo-nativo.js", "src/idiomas/sob-demanda/arquivo-nativo.js"];
test("todo arquivo de src/ é carregado pelo index.html (menos as peças sob demanda, que o app.js baixa e estão no CASCO)", () => {
  const html = ler("index.html") + ler("404.html");   // o 404.html carrega o src/nao-achou.js
  const app = ler("src/app.js") + ler("src/app-exportar.js") + ler("src/app-restaurar.js") + ler("src/telas.js") + ler("src/tela-itens.js");   // quem baixa as peças: o app.js (backup, telas) e as telas (valor, agenda .ics)
  for (const f of FONTES_JS) {
    if (SOB_DEMANDA.includes(f)) {
      assert.ok(!html.includes('src="' + f + '"'), "sob demanda não vai no index.html: " + f);
      assert.ok(app.includes('"' + f + '"'), "o app.js não baixa: " + f);
    } else assert.ok(html.includes('src="' + f + '"'), "não carregado: " + f);
  }
});

test("test:e2e roda um arquivo por vez (--test-concurrency=1)", () => {
  assert.match(JSON.parse(ler("package.json")).scripts["test:e2e"], /--test-concurrency=1/);
});

test("peças do molde 0.2.0 documentadas: DESIGN.md e CHANGELOG com a seção de como levar para um app existente", () => {
  const design = ler("DESIGN.md");
  const log = ler("CHANGELOG.md");
  const bloco = log.slice(log.indexOf("## 0.2.0"), log.indexOf("## 0.1.0", log.indexOf("## 0.2.0")));
  for (const peca of ["Barra fixa", "Guarda de saída", "Duas abas", "Confirmação ao restaurar", "Apagar em dois passos", "@media"]) {
    assert.ok(design.includes(peca), "DESIGN.md sem: " + peca);
    assert.ok(bloco.includes(peca), "CHANGELOG 0.2.0 sem: " + peca);
  }
  assert.ok((bloco.match(/Como levar para um app existente/g) || []).length >= 6, "falta a seção em alguma peça");
});
