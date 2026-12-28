// Regra 15 (interface): dado que o iPhone não apaga. Casos do Repositório SoluFácil (tests/regras-do-navegador.test.mjs) com um "navegador" falso.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
function persistencia(nav, ls) { const raiz = { navigator: nav, localStorage: ls, Promise }; vm.runInNewContext(ler("src/persistencia.js"), raiz); return raiz.Persistencia; }
function guardaFalsa() { const m = {}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; }

test("persistencia: pede uma vez só, mesmo chamando de novo (e em outra carga, pelo localStorage)", async () => {
  let n = 0; const ls = guardaFalsa();
  const nav = { storage: { persist: () => { n++; return Promise.resolve(true); } } };
  assert.equal(await persistencia(nav, ls).pedirUmaVez(), true);
  assert.equal(await persistencia(nav, ls).pedirUmaVez(), null);
  assert.equal(await persistencia(nav, ls).pedirUmaVez(), null);
  assert.equal(n, 1);
});

test("persistencia: sem suporte, com erro ou sem localStorage, nada quebra", async () => {
  assert.equal(await persistencia({}, guardaFalsa()).pedirUmaVez(), null);
  assert.equal(await persistencia(undefined, guardaFalsa()).pedirUmaVez(), null);
  assert.equal(await persistencia({ storage: { persist: () => Promise.reject(new Error("x")) } }, guardaFalsa()).pedirUmaVez(), null);
  assert.equal(await persistencia({ storage: { persist: () => { throw new Error("x"); } } }, guardaFalsa()).pedirUmaVez(), null);
  const quebrada = { getItem: () => { throw new Error("bloqueado"); }, setItem: () => {} };
  let n = 0;
  assert.equal(await persistencia({ storage: { persist: () => { n++; return Promise.resolve(true); } } }, quebrada).pedirUmaVez(), null);
  assert.equal(n, 0, "sem poder lembrar que pediu, não pede (evita pedir a cada gravação)");
});

test("persistencia: pedir recusado devolve false; estado e uso", async () => {
  const P = persistencia({ storage: { persist: () => Promise.resolve(false), persisted: () => Promise.resolve(false), estimate: () => Promise.resolve({ usage: 50, quota: 200 }) } }, guardaFalsa());
  assert.equal(await P.pedir(), false);
  assert.equal(await P.estado(), "nao");
  assert.deepEqual({ ...(await P.uso()) }, { usado: 50, total: 200, fracao: 0.25 });
  const sem = persistencia({}, guardaFalsa());
  assert.equal(await sem.estado(), "sem-suporte");
  assert.equal(await sem.uso(), null);
  assert.equal(await persistencia({ storage: { persist: () => {}, persisted: () => Promise.resolve(true), estimate: () => Promise.resolve({ usage: 1, quota: 0 }) } }, guardaFalsa()).estado(), "sim");
  assert.equal(await persistencia({ storage: { estimate: () => Promise.resolve({ usage: 1, quota: 0 }) } }, guardaFalsa()).uso(), null, "quota zero não divide");
});
