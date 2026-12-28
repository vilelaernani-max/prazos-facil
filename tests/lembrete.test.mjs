// 0.12.0, 3º commit (A4): Backup.exportar nunca gera arquivo que Backup.importar recusa. O resto está em tests/e2e/lembrete.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Backup = require("../src/backup.js");
const { t } = require("../src/idioma.js");
const OPCOES = { app: "prazos-facil", versaoApp: "0.12.0", criadoEm: "2026-12-26T10:00:00-03:00" };
const fundo = (n) => { let v = 1; for (let i = 0; i < n; i++) v = { a: v }; return v; };
const fundoLista = (n) => { let v = 1; for (let i = 0; i < n; i++) v = [v]; return v; };
const recusa = (dados) => { try { return !Backup.importar(JSON.stringify({ app: OPCOES.app, formato: 1, dados }), { app: OPCOES.app }).ok; } catch (e) { return true; } };   // JSON.stringify do próprio teste estoura em 20.000 níveis: a fronteira é testada até 150
const lanca = (f) => { try { f(); return null; } catch (e) { return e; } };

test("A4: exportar recusa o que importar recusaria (mesma fronteira de profundidade), com a frase do padrão e sem lançar erro do motor", () => {
  for (const n of [1, 50, 97, 98, 99, 100, 101, 102, 103, 150, 20000]) {
    for (const f of [fundo, fundoLista]) {
      const dados = { itens: [], x: f(n) };
      const e = lanca(() => Backup.exportar(dados, OPCOES));
      assert.equal(!!e, recusa(dados), f.name + " " + n + ": exportar e importar têm de concordar");
      if (e) assert.equal(e.message, t("backup.erro.exportar-fundo"), n + ": " + e.message);
    }
  }
  assert.ok(recusa({ itens: [], x: fundo(150) }) && recusa({ itens: [], x: fundo(101) }), "a fronteira existe nessa faixa");
  assert.ok(!recusa({ itens: [], x: fundo(50) }));
});

test("A4: com senha também (rejeita com a mesma frase, antes de derivar chave)", async () => {
  const dados = { itens: [], x: fundo(150) };
  await assert.rejects(Backup.exportarCifrado(dados, OPCOES, "senha-bem-comprida"), (e) => e.message === t("backup.erro.exportar-fundo"));
  assert.ok(JSON.parse(await Backup.exportarCifrado({ itens: [], x: fundo(50) }, OPCOES, "senha-bem-comprida")).cifrado);
});

test("A4: chave que polui protótipo também não sai (o importar a recusa)", () => {
  const dados = JSON.parse('{"itens":[],"x":{"__proto__":1}}');
  assert.ok(recusa(dados));
  assert.equal(lanca(() => Backup.exportar(dados, OPCOES)).message, t("backup.erro.chaves"));
});

test("A4: dados comuns continuam saindo", () => {
  const r = Backup.importar(Backup.exportar({ itens: [{ id: "s001", texto: "a" }] }, OPCOES), { app: OPCOES.app });
  assert.equal(r.ok, true);
});
