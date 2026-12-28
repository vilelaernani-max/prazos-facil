// 0.6.0 (docs/spec/0.6.0.md), o que se prova sem navegador: versão, CASCO, 404.html, CSS só com tokens, teto de peso e catálogo do aparelho. O resto está em tests/e2e/leva7.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";
import { cascoDoSw, pesar, conferirPeso } from "./apoio/peso-do-app.mjs";
import { codigoDaNota, nomesDeTopo } from "./apoio/design/carregar.mjs";

const require = createRequire(import.meta.url);
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const CSS = ler("estilo.css");
const nota = (n) => new Function(codigoDaNota(n) + "\nreturn { " + nomesDeTopo(codigoDaNota(n)).join(", ") + " };")();

test("CA-20: versão 0.1.0 nos cinco lugares e a 0.1.0 na frente do CHANGELOG", () => {
  assert.equal(require("../src/versao.js").VERSAO, "0.1.0");
  assert.equal(JSON.parse(ler("package.json")).version, "0.1.0");
  assert.match(ler("sw.js"), /const VERSAO = "0\.1\.0"/);
  assert.match(ler("index.html"), /id="versao">v0\.1\.0</);
  assert.match(ler("CHANGELOG.md"), /^# Changelog\s+## 0\.1\.0 /);
  assert.equal(JSON.parse(ler("novidades.json"))[0].versao, "0.1.0");
});

test("CA-15 e CA-18: 404.html e os arquivos novos de src/ estão no CASCO e existem", () => {
  const casco = cascoDoSw(ler("sw.js"));
  for (const f of ["404.html", "src/blocos.js", "src/cartao-horario.js", "src/aviso-perto.js", "src/barras-soltas.js", "src/demo-agenda.js", "src/nao-achou.js"]) {
    assert.ok(casco.includes(f), "fora do CASCO: " + f);
    assert.ok(existsSync(new URL("../" + f, import.meta.url)), "não existe: " + f);
  }
});

test("CA-15: o 404.html tem a mesma CSP do index.html, h1 com frase de gente, texto pelo catálogo e dois caminhos relativos que existem", () => {
  const html = ler("404.html"), csp = (h) => /Content-Security-Policy" content="([^"]+)"/.exec(h)[1];
  assert.equal(csp(html), csp(ler("index.html")));
  assert.ok(!/unsafe-inline/.test(html) && !/<script>[^<]/.test(html) && !/\sstyle=/.test(html), "script ou estilo dentro da página");
  assert.match(html, /<h1 data-t="naoachou\.titulo">Esta página não existe ou mudou de lugar\.<\/h1>/);
  const hrefs = [...html.matchAll(/<a [^>]*href="([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(hrefs, ["./", "./#t-backup"]);
  assert.match(ler("index.html"), /id="t-backup"/);
  const D33 = nota(33);
  assert.deepEqual(D33.conferirRedirectsD33("", { tem404: existsSync(new URL("../404.html", import.meta.url)) }), []);
});

test("CA-10 e CA-13: o CSS novo só usa tokens da família (nenhuma cor fixa) e traz os componentes do PR 18", () => {
  const blocos = [/\.item\.v-cartao\{[^}]*\}/, /\.avatar\{[^}]*\}/, /\.destaque\{[^}]*\}/, /\.pilula\{[^}]*\}/, /\.horario[^{]*\{[^}]*\}/g, /\.selo[^{]*\{[^}]*\}/g, /\.bloco[^{]*\{[^}]*\}/g, /\.aviso-perto[^{]*\{[^}]*\}/g, /\.titulo-grupo\{[^}]*\}/, /mark\.achado\{[^}]*\}/];
  for (const re of blocos) { const achados = CSS.match(re); assert.ok(achados, "falta " + re); for (const a of [].concat(achados)) assert.ok(!/#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/.test(a), "cor fixa em " + a.slice(0, 40)); }
  for (const [s, v] of [["ok", "ok"], ["warn", "warn"], ["bad", "bad"], ["accent", "accent"]]) {
    assert.match(CSS, new RegExp("\\.v-cartao\\.sit-" + s + "\\{border-left-color:var\\(--" + v + "\\)\\}"));
    assert.match(CSS, new RegExp("\\.selo\\." + s + "\\{background:var\\(--" + v + "-soft\\);color:var\\(--" + v + "\\)\\}"));
  }
  assert.match(CSS, /\.item\.v-cartao\{[^}]*border-radius:16px[^}]*background:var\(--surface\)/);
  assert.match(CSS, /\.titulo-grupo\{[^}]*position:sticky[^}]*top:0[^}]*background:var\(--bg\)/);
  assert.match(CSS, /mark\.achado\{[^}]*background:var\(--accent-soft\)[^}]*font-weight:700/);
  assert.match(CSS, /\.bloco > summary\{[^}]*min-height:var\(--alvo\)/);
  assert.match(CSS, /\.horario-nome,\.horario-valor,\.horario-servico\{[^}]*overflow-wrap:anywhere/);
  assert.match(CSS, /\.selo\{[^}]*overflow-wrap:anywhere/);
});

test("CA-3: a chave dos blocos está no catálogo do aparelho, sem apagar ao sair, e vem do PREFIXO_APP", () => {
  const g = JSON.parse(ler("docs/guardado-no-aparelho.json")).find((x) => x.nome === "{PREFIXO}:bloco:*");
  assert.deepEqual([g.lugar, g.arquivo, g.apaga_ao_sair], ["localstorage", "src/blocos.js", false]);
  assert.match(ler("src/blocos.js"), /raiz\.PREFIXO_APP \|\| "app"\) \+ ":bloco:"/);
});

test("CA-7: o texto de blocos.js não cita app nenhum", () => {
  assert.ok(!/agenda|matilha|cuida|hora marcada|leva f|translado|prestação/i.test(ler("src/blocos.js")));
});

test("CA-19: teto da página inicial em 168 KB (T-3 do Prazos Fácil: 156 KB até a 0.13.0 do molde, e o CASCO era 202 KB; pede o sim do Ernani; 150 KB na 0.7.0, aprovado pelo Ernani em 25/12/2026; subiu para 156 KB na 0.9.1, decisão delegada em 25/12/2026; era 140 KB na 0.6.0) e o molde cabe nele, com o CASCO abaixo de 216 KB (202 KB; era 200 KB; subiu na 0.7.0 pelo backup com senha, decisão delegada pelo Ernani em 25/12/2026)", () => {
  const medida = pesar(new URL("../", import.meta.url).pathname);
  assert.deepEqual(conferirPeso(medida, { casco: 216 * 1024, paginaInicial: 168 * 1024 }), []);
  assert.match(ler("tests/conferencias2.test.mjs"), /paginaInicial: 168 \* 1024/);
  assert.ok(conferirPeso({ ...medida, paginaInicial: [{ arquivo: "x.js", bytes: 1, transferido: 169 * 1024 }] }, { casco: 216 * 1024, paginaInicial: 168 * 1024 }).length > 0, "169 KB passou do teto");
});

// Herdeiro: o app novo troca "Prazos Fácil" no index.html (title e marca); o 404.html tem que acompanhar, senão a página de erro mostra o nome do molde.
const marcasDe = (index, nao) => ({ titulo: /<title>([^<]+)<\/title>/.exec(index)[1], marca404: /data-marca>([^<]+)<\/p>/.exec(nao)[1] });
const confereMarca = (index, nao) => { const m = marcasDe(index, nao); return m.titulo === m.marca404 ? [] : [`404.html mostra "${m.marca404}" e o index.html se chama "${m.titulo}"`]; };

test("404.html: o nome em data-marca é o do title do index.html, e um app herdeiro que trocou só o index.html é acusado", () => {
  assert.deepEqual(confereMarca(ler("index.html"), ler("404.html")), []);
  assert.deepEqual(confereMarca(ler("index.html").replace("<title>Prazos Fácil</title>", "<title>Meu App Fácil</title>"), ler("404.html")), ['404.html mostra "Prazos Fácil" e o index.html se chama "Meu App Fácil"']);
  assert.deepEqual(confereMarca(ler("index.html").replace("<title>Prazos Fácil</title>", "<title>Meu App Fácil</title>"), ler("404.html").replace("data-marca>Prazos Fácil<", "data-marca>Meu App Fácil<")), []);
});
