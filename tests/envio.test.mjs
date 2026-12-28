// Regra 5 (interface): botão que não envia duas vezes. Casos do Repositório SoluFácil (tests/envio.test.mjs), sem a fila.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { pararRelogio } from "./apoio/relogio.mjs";
const require = createRequire(import.meta.url);
const E = require("../src/envio.js");
const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

test("travar: o segundo toque durante o envio é ignorado; depois do fim (certo ou errado) volta a valer", async () => {
  let chamadas = 0;
  const f = E.travar(async (falhar) => { chamadas++; await dormir(10); if (falhar) throw new Error("x"); return "ok"; });
  const a = f(), b = f(), c = f();
  assert.equal(b, null); assert.equal(c, null);
  assert.equal(await a, "ok"); assert.equal(chamadas, 1);
  await assert.rejects(f(true), /x/);
  assert.equal(await f(), "ok"); assert.equal(chamadas, 3);
});

test("travar: função que lança na hora também solta a trava", async () => {
  const f = E.travar(() => { throw new Error("na hora"); });
  await assert.rejects(f(), /na hora/);
  await assert.rejects(f(), /na hora/, "a trava soltou: a segunda chamada roda de novo, não devolve null");
});

test("chave: única e em ordem crescente, mesmo no mesmo milissegundo", () => {
  const chaves = Array.from({ length: 2000 }, () => E.chave());
  assert.equal(new Set(chaves).size, 2000);
  assert.deepEqual(chaves.slice().sort(), chaves);
  assert.ok(chaves.every((k) => /^[A-Za-z0-9_.:-]{1,100}$/.test(k)));
});

test("chave: com o relógio parado segue a ordem, e nunca é menor que a maior já guardada nem que o relógio que voltou", (t) => {
  pararRelogio(t, "2026-12-01 10:00");
  const a = E.chave(), b = E.chave(a);
  assert.ok(b > a, "no mesmo instante a segunda é maior");
  const futura = "fzzzzzzzzz0000-aaaaaaaa";
  assert.ok(E.chave(futura) > futura, "a maior chave guardada vale mais que o relógio");
  assert.ok(E.chave() > futura, "e a seguinte continua dali, mesmo com o relógio atrás");
});
