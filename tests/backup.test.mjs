import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Backup = require("../src/backup.js");
const APP = "app-teste";
const dados = { trabalhos: [{ id: 1, nome: "Estação A", leituras: [1.2345, 1.1] }], config: { modo: "normal" } };

test("exporta e reimporta igual", () => {
  const texto = Backup.exportar(dados, { app: APP, versaoApp: "1.0.0", criadoEm: "2026-11-01T10:00:00-03:00" });
  const r = Backup.importar(texto, { app: APP });
  assert.equal(r.ok, true);
  assert.deepEqual(r.dados, dados);
  assert.equal(r.versaoApp, "1.0.0");
});

test("importa backup de formato anterior (compatibilidade para trás)", () => {
  const antigo = JSON.stringify({ app: APP, formato: 1, versaoApp: "0.9.0", dados });
  assert.equal(Backup.importar(antigo, { app: APP }).ok, true);
});

test("recusa backup de outro app", () => {
  const texto = Backup.exportar(dados, { app: "outro-app" });
  const r = Backup.importar(texto, { app: APP });
  assert.equal(r.ok, false);
  assert.match(r.erro, /outro app/);
});

test("recusa JSON malformado, vazio, tipo errado e não-objeto", () => {
  for (const ruim of ["{", "", "null", "[]", "123", '"texto"']) {
    assert.equal(Backup.importar(ruim, { app: APP }).ok, false, ruim);
  }
  assert.equal(Backup.importar(undefined, { app: APP }).ok, false);
  assert.equal(Backup.importar({ app: APP }, { app: APP }).ok, false);
});

test("recusa formato desconhecido, futuro, fracionário e negativo", () => {
  for (const formato of [0, -1, 1.5, 99, "1", null]) {
    const texto = JSON.stringify({ app: APP, formato, dados });
    assert.equal(Backup.importar(texto, { app: APP }).ok, false, String(formato));
  }
});

test("recusa dados ausentes ou que não são objeto", () => {
  for (const d of [undefined, null, [], "x", 5]) {
    const texto = JSON.stringify({ app: APP, formato: 1, dados: d });
    assert.equal(Backup.importar(texto, { app: APP }).ok, false);
  }
});

test("recusa poluição de protótipo em qualquer profundidade", () => {
  const raso = '{"app":"app-teste","formato":1,"dados":{"__proto__":{"admin":true}}}';
  const fundo = '{"app":"app-teste","formato":1,"dados":{"a":[{"b":{"constructor":{"x":1}}}]}}';
  assert.equal(Backup.importar(raso, { app: APP }).ok, false);
  assert.equal(Backup.importar(fundo, { app: APP }).ok, false);
  assert.equal({}.admin, undefined);
});

test("recusa arquivo acima do limite", () => {
  const grande = "x".repeat(Backup.LIMITE_BYTES + 1);
  const r = Backup.importar(grande, { app: APP });
  assert.equal(r.ok, false);
  assert.match(r.erro, /grande/);
});

test("exportar exige nome do app e dados em objeto", () => {
  assert.throws(() => Backup.exportar(dados, {}));
  assert.throws(() => Backup.exportar([], { app: APP }));
  assert.throws(() => Backup.exportar(null, { app: APP }));
});

test("texto com HTML nos dados volta como texto, sem ser interpretado", () => {
  const perigoso = { nota: '<img src=x onerror="alert(1)">' };
  const r = Backup.importar(Backup.exportar(perigoso, { app: APP }), { app: APP });
  assert.equal(r.dados.nota, perigoso.nota);
});

test("importar devolve criadoEm do envelope (texto), vazio se faltar ou não for texto", () => {
  const com = Backup.importar(Backup.exportar({}, { app: APP, criadoEm: "2026-11-01T10:00:00-03:00" }), { app: APP });
  assert.equal(com.criadoEm, "2026-11-01T10:00:00-03:00");
  assert.equal(Backup.importar(JSON.stringify({ app: APP, formato: 1, dados: {} }), { app: APP }).criadoEm, "");
  assert.equal(Backup.importar(JSON.stringify({ app: APP, formato: 1, criadoEm: 5, dados: {} }), { app: APP }).criadoEm, "");
});
