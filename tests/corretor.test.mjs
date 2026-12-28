import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Corretor do aparelho (padrão da fábrica de 27/11/2026): página em pt-BR, texto livre com corretor,
// o campo de confirmar o apagar com tudo desligado. Nada de API externa de correção.
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("página em pt-BR e texto do item com corretor", () => {
  const html = ler("index.html");
  assert.match(html, /<html lang="pt-BR"/);
  const campo = /<input id="item-texto"[^>]*>/.exec(html)[0];
  for (const a of ['spellcheck="true"', 'autocorrect="on"', 'autocapitalize="sentences"']) assert.ok(campo.includes(a), a);
});

test("confirmar apagar: corretor, correção e maiúscula desligados", () => {
  const js = ler("src/apagar.js");
  assert.match(js, /campo\.spellcheck = false/);
  assert.match(js, /setAttribute\("autocorrect", "off"\)/);
  assert.match(js, /setAttribute\("autocapitalize", "off"\)/);
});
