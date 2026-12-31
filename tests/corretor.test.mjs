import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Corretor do aparelho (padrão da fábrica de 27/11/2026): página em pt-BR, texto livre com corretor,
// o campo de confirmar o apagar com tudo desligado. Nada de API externa de correção.
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

test("página em pt-BR e os campos de cada tela com o corretor certo (texto livre ligado, nome só com maiúscula, código desligado)", () => {
  assert.match(ler("index.html"), /<html lang="pt-BR"/);
  const telas = ler("src/telas.js"), chamados = ler("src/tela-chamados.js"), itens = ler("src/tela-itens.js");
  assert.match(telas, /livre: \{ spellcheck: "true", autocorrect: "on", autocapitalize: "sentences"/);
  assert.match(telas, /nome: \{ spellcheck: "false", autocorrect: "off", autocapitalize: "words"/);
  assert.match(telas, /codigo: \{ spellcheck: "false", autocorrect: "off", autocapitalize: "off"/);
  assert.match(telas, /AUTO\[o\.auto \|\| "livre"\]/, "sem auto, o campo é texto livre com corretor");
  const campo = (fonte, nome) => new RegExp('nome: "' + nome + '"[^\\n]*').exec(fonte)[0];
  for (const [fonte, nome] of [[chamados, "disse"], [chamados, "orientacao"], [itens, "nota"]]) assert.doesNotMatch(campo(fonte, nome), /auto:/, nome + " é texto livre");
  for (const [fonte, nome] of [[chamados, "empresa"], [chamados, "com"], [itens, "texto"], [itens, "loja"], [itens, "gquem"]]) assert.match(campo(fonte, nome), /auto: "nome"/, nome);
  for (const [fonte, nome] of [[chamados, "protocolo"], [chamados, "data"], [chamados, "dias"], [itens, "valor"], [itens, "dataCompra"], [itens, "gmeses"]]) assert.match(campo(fonte, nome), /auto: "codigo"/, nome);
});

test("confirmar apagar: corretor, correção e maiúscula desligados", () => {
  const js = ler("src/apagar.js");
  assert.match(js, /campo\.spellcheck = false/);
  assert.match(js, /setAttribute\("autocorrect", "off"\)/);
  assert.match(js, /setAttribute\("autocapitalize", "off"\)/);
});
