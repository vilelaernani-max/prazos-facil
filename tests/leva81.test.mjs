// 0.8.1 (docs/spec/0.8.1.md), o que se prova sem navegador: Formatos.numero sem -0 (CA-3), CSS do valor (CA-1, CA-2), ferramenta de recompressão (CA-7), números do peso certos nos documentos (CA-8), versão (CA-9).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, existsSync, writeFileSync, mkdtempSync, copyFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";

const require = createRequire(import.meta.url);
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const Formatos = require("../src/formatos.js");
const Pais = require("../src/pais.js");
const com = (loc) => Formatos.criar({ localidade: () => loc }, Pais);

test("CA-3: Formatos.numero não devolve -0: zero, -0 e o que arredonda para zero saem como 0, sem sinal; o resto não muda", () => {
  for (const loc of ["pt-BR", "en", "es"]) {
    const f = com(loc);
    assert.equal(f.numero(-0), f.numero(0), loc + " -0");
    assert.equal(f.numero(-0.0001, { maximumFractionDigits: 2 }), f.numero(0), loc + " arredonda para -0");
    assert.equal(f.numero(0), "0");
  }
  const f = com("pt-BR");
  assert.equal(f.numero(-3), "-3"); assert.equal(f.numero(-0.5), "-0,5"); assert.equal(f.numero(1234.5), "1.234,5"); assert.equal(f.numero(-0.004, { maximumFractionDigits: 3 }), "-0,004");
  assert.equal(f.numero(0.5, { style: "percent" }), "50%"); assert.equal(f.numero(-0, { style: "percent" }), "0%");
  assert.equal(f.numero(NaN), "NaN"); assert.equal(f.numero(Infinity), "∞");
});

test("CA-1 e CA-2: o valor do resumo não quebra no meio (overflow-wrap normal, uma linha), o tamanho é em rem com teto de 2rem e encolhe com a largura do cartão", () => {
  const css = ler("estilo.css");
  const valor = /\n\.resumo-valor\{([^}]*)\}/.exec(css)[1];
  assert.match(valor, /overflow-wrap:normal/); assert.ok(!/anywhere|break-all|break-word/.test(valor), "o valor não quebra em qualquer lugar");
  assert.match(valor, /white-space:normal/); assert.match(css, /\.resumo-valor > span\{white-space:nowrap/);
  assert.match(valor, /2rem/); assert.ok(!/font:700 \d+px|font-size:\d+px/.test(valor), "tamanho em px");
  assert.match(valor, /cqw/, "encolhe pela largura do cartão");
  assert.match(css, /\.resumo\{[^}]*container-type:inline-size/);
  assert.match(css, /\.resumo-detalhe[^{]*\{[^}]*overflow-wrap:anywhere/, "o detalhe segue quebrando em qualquer lugar");
});

test("CA-7: tools/recomprimir-woff.py existe, abre e recusa arquivo que não é woff; o CHANGELOG diz como usar", () => {
  assert.ok(existsSync(new URL("../tools/recomprimir-woff.py", import.meta.url)));
  const py = ler("tools/recomprimir-woff.py");
  assert.match(py, /zopfli/); assert.match(py, /wOFF/);
  const dir = mkdtempSync(tmpdir() + "/woff-"), copia = dir + "/b.woff", torto = dir + "/x.woff";
  copyFileSync(new URL("../fonts/bricolage-grotesque-700.woff", import.meta.url), copia); writeFileSync(torto, "xx");
  // a recompressão em si pede o pacote zopfli (pip install zopfli); onde ele não existe (o CI), só a recusa é provada
  if (spawnSync("python3", ["-I", "-c", "import zopfli"]).status === 0) {
    const ok = spawnSync("python3", ["-I", new URL("../tools/recomprimir-woff.py", import.meta.url).pathname, copia], { encoding: "utf8" });
    assert.equal(ok.status, 0, ok.stderr); assert.match(ok.stdout, /31964 -> 31964/, "idempotente nos arquivos já recomprimidos");
  }
  const ruim = spawnSync("python3", ["-I", new URL("../tools/recomprimir-woff.py", import.meta.url).pathname, torto], { encoding: "utf8" });
  assert.notEqual(ruim.status, 0); assert.match(ruim.stderr, /não é um arquivo woff/);
  const topo = ler("CHANGELOG.md").split(/\n## 0\.8\.0 /)[0];
  assert.match(topo, /tools\/recomprimir-woff\.py/);
});

test("CA-8: os números do peso estão certos nos documentos (PNG 56 611 para 24 538 bytes; fontes 68 692 para 65 748; ganho de 35 017) e o teste não diz 52 611", () => {
  for (const f of ["CHANGELOG.md", "docs/spec/0.8.0.md", "tests/leva8.test.mjs"]) assert.ok(!/52[ .]?611/.test(ler(f)), f + " ainda diz 52 611");
  assert.match(ler("CHANGELOG.md"), /56 611 para 24 538/); assert.match(ler("CHANGELOG.md"), /35 017/);
  assert.match(ler("tests/leva8.test.mjs"), /eram 56 611/);
});

test("CA-9: spec da 0.8.1 existe e o estado a cita (a versão em uso é conferida em leva7)", () => {
  assert.ok(existsSync(new URL("../docs/spec/0.8.1.md", import.meta.url)));
  assert.match(ler("docs/estado.md"), /0\.8\.1/);
});

test("CA-5: o comentário de src/resumo.js diz que id repetido é erro de quem monta", () => {
  assert.match(ler("src/resumo.js"), /id repetido|id duplicado/i);
});
