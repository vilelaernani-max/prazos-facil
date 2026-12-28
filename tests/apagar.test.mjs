import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Apagar = require("../src/apagar.js");

test("textoConfere é literal (===): só APAGAR vale (tabela única)", () => {
  assert.equal(Apagar.textoConfere("APAGAR", "APAGAR"), true);
  const nao = ["apagar", "Apagar", "APAGAR ", " APAGAR", "APAGAR\n", "APAG AR", "APAGAR\u200B", "\u200BAPAGAR", "AP\u00ADAGAR", "APAGAR\u00A0", "\u00A0APAGAR",
    "APAGAR\u2003", "ＡＰＡＧＡＲ", "APAGAR+", "APAGA", "", "АPAGAR" /* A cirílico */, "APAGAŔ", null, undefined, 5, ["APAGAR"]];
  for (const v of nao) assert.equal(Apagar.textoConfere(v, "APAGAR"), false, JSON.stringify(v));
});
