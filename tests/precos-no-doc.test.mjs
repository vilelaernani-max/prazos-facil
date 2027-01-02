// Fonte única dos preços: docs/precos.json (decisão do Ernani de 30/12/2026). O passo a passo da Play repete os números; cada "R$" de lá é um preço decidido.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const tabela = JSON.parse(readFileSync("docs/precos.json", "utf8")).centavos;
const reais = (c) => (c / 100).toFixed(2).replace(".", ",");
const decididos = new Set(Object.values(tabela).flatMap((p) => Object.values(p)).map(reais));

test("a regra do anual vale: mensal x 12 menos 20%", () => {
  for (const p of Object.values(tabela)) {
    assert.equal(p.anual, Math.round(p.mensal * 12 * 0.8));
    assert.equal(p.lancamento_anual, Math.round(p.lancamento_mensal * 12 * 0.8));
  }
});

test("todo preço escrito em docs/android.md é um preço de docs/precos.json", () => {
  const precos = [...readFileSync("docs/android.md", "utf8").matchAll(/R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/g)];
  assert.ok(precos.length >= 4, "a linha de preço mudou de lugar: confira este teste");
  for (const [, v] of precos) assert.ok(decididos.has(reais(Math.round(Number(v.replace(".", "").replace(",", ".")) * 100))), `R$ ${v} não está em docs/precos.json`);
});
