// Auditoria de 30/12/2026 (B01 do portão): o pacote do Android não leva os ganchos de teste do plano (Plano.usarLoja e Plano.usarAmbiente trocam a loja da Play por uma falsa).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { montar, semGanchosDeTeste } from "../tools/montar-web.mjs";

test("o pacote montado não tem usarLoja nem usarAmbiente em nenhum arquivo, e o código-fonte continua tendo (os testes precisam)", () => {
  const dest = mkdtempSync(join(tmpdir(), "pz-"));
  try {
    const arquivos = montar(dest);
    for (const f of arquivos.filter((x) => /\.(m?js|html)$/.test(x))) assert.doesNotMatch(readFileSync(join(dest, f), "utf8"), /usar(Loja|Ambiente)\w*\s*=|\[\s*['"]usar(Loja|Ambiente)/, f);
    const plano = readFileSync(join(dest, "src/plano.js"), "utf8");
    for (const nome of ["pendente", "precos", "assinar", "restaurar", "gerenciar"]) assert.match(plano, new RegExp("X\\." + nome + " = function"), "o resto do plano ficou no pacote: " + nome);
  } finally { rmSync(dest, { recursive: true, force: true }); }
  assert.match(readFileSync("src/plano.js", "utf8"), /X\.usarLoja = function/);
});

test("sem as marcas, ou com o gancho fora delas, a montagem falha em vez de empacotar o gancho", () => {
  assert.throws(() => semGanchosDeTeste("X.usarLoja = function () {};\n"), /marcas/);
  assert.throws(() => semGanchosDeTeste("/* @so-teste-inicio: x */\nX.usarLoja = function () {};\n/* @so-teste-fim */\nX.usarAmbiente = function () {};\n"), /sobrou gancho/);
  assert.equal(semGanchosDeTeste("a;\n  /* @so-teste-inicio: x */\n  X.usarLoja = function () {};\n  /* @so-teste-fim */\nb;\n"), "a;\nb;\n");
  const G = "/* @so-teste-inicio: x */\n  X.usarLoja = function () {};\n  /* @so-teste-fim */\n";
  assert.throws(() => semGanchosDeTeste("/* @so-teste-inicio: x */\n  X.usarLoja = function () {};\n  X.pendente = function () {};\n  /* @so-teste-fim */\n"), /código de produção/, "fim depois de código de produção");
  assert.throws(() => semGanchosDeTeste(G + G), /esperava 1 par/, "marcas duplicadas");
  assert.throws(() => semGanchosDeTeste(G + "Object.assign(X, { usarLoja: f });\n"), /sobrou gancho/, "gancho por Object.assign");
  assert.throws(() => semGanchosDeTeste(G + 'X["usarAmbiente"] = f;\n'), /sobrou gancho/, "gancho por colchetes");
});
