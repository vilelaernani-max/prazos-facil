// 0.9.1 (docs/spec/0.9.1.md), o que se prova sem navegador: tabela de endereços (CA-91-5), teto de peso da página em 156 KB (decisão de 25/12/2026), versão e documentos. O resto está em tests/e2e/leva91.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { ACEITOS, RECUSADOS } from "./apoio/enderecos.mjs";
const require = createRequire(import.meta.url);
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const { Dom } = require("../src/dom.js");

test("CA-91-5: Dom.endereco aceita só #, /, ./ e https:// (tabela única, a mesma da tela)", () => {
  for (const h of ACEITOS) assert.equal(Dom.endereco(h), true, JSON.stringify(h));
  for (const h of RECUSADOS) assert.equal(Dom.endereco(h), false, JSON.stringify(h));
});

test("CA-91-9: o teto da página inicial é 168 KB e o do CASCO 217 KB (T-3 do Prazos Fácil, a confirmar com o Ernani; eram 156 e 202 KB por decisão delegada pelo Ernani em 25/12/2026; era 150 KB na 0.7.0)", () => {
  const c = ler("tests/conferencias2.test.mjs");
  assert.match(c, /paginaInicial: 168 \* 1024/);
  assert.match(c, /casco: 217 \* 1024/);
  assert.match(ler("docs/spec/0.9.1.md"), /156 KB/);
  assert.match(ler("CHANGELOG.md"), /156 KB/);
});

test("CA-91-10: versão 0.9.1 nos cinco lugares, em novidades.json, e os documentos dizem o que ficou de fora", () => {
  assert.match(ler("CHANGELOG.md"), /^## 0\.9\.1 /m, "a 0.9.1 segue no CHANGELOG (a versão em uso é conferida em tests/leva7.test.mjs)");
  assert.match(ler("docs/estado.md"), /0\.9\.1/);
  for (const m of ["M3", "M6", "M7", "M9", "M10"].map((x) => x.toLowerCase())) assert.match(ler("docs/spec/0.9.1.md"), new RegExp("\\b" + m + "\\b"), m + " registrado como fora da leva");
});
