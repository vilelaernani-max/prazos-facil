// Regra 22 (interface): convite para instalar. Casos do Repositório SoluFácil (a nota 22 da fábrica), com um navegador de mentira.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import { pararRelogio } from "./apoio/relogio.mjs";

const require = createRequire(import.meta.url);
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const Idioma = require("../src/idioma.js");
const DIA = 864e5;
const relogios = new WeakMap();

function guardaFalsa() { const m = {}; return { m, getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = String(v); } }; }
function criar(t, { iphone = false, standalone = false, ls = guardaFalsa() } = {}) {
  if (!relogios.has(t)) relogios.set(t, pararRelogio(t, "2026-12-10 10:00"));
  const relogio = relogios.get(t);
  const ouv = {};
  const raiz = { PREFIXO_APP: "prazos-facil", Idioma, Dom: { el() { return {}; } }, Date: globalThis.Date, localStorage: ls, addEventListener: (n, f) => { ouv[n] = f; } };
  vm.runInNewContext(ler("src/instalar.js"), raiz);
  const c = raiz.Instalar.criar({ ouvir: false, iphone: () => iphone, standalone: () => standalone });
  const pedido = (resultado = "accepted") => { const p = { prevenido: false, preventDefault() { this.prevenido = true; }, prompt: () => Promise.resolve(), userChoice: Promise.resolve({ outcome: resultado }) }; return p; };
  return { c, ls, relogio, pedido, Instalar: raiz.Instalar, raiz, ouv };
}

test("nunca convida no primeiro uso; no segundo, só se o navegador entregou o pedido de instalação", (t) => {
  const { c, pedido } = criar(t);
  c.receber(pedido()); c.contarUso(); assert.equal(c.deveConvidar(), false, "primeiro uso");
  c.contarUso(); assert.equal(c.deveConvidar(), true, "segundo uso com pedido");
  const sem = criar(t).c; sem.contarUso(); sem.contarUso(); assert.equal(sem.deveConvidar(), false, "sem pedido e sem ser iPhone não há como instalar: não convida");
});

test("no iPhone convida no segundo uso e mostra os dois passos (não há pedido do navegador)", async (t) => {
  const { c } = criar(t, { iphone: true }); c.contarUso(); c.contarUso();
  assert.equal(c.deveConvidar(), true); assert.equal(await c.instalar(), "passos");
});

test("app já instalado (tela cheia) nunca convida; o evento 'appinstalled' esconde o convite", (t) => {
  const a = criar(t, { standalone: true }); a.c.receber(a.pedido()); a.c.contarUso(); a.c.contarUso(); assert.equal(a.c.deveConvidar(), false);
  const b = criar(t); b.c.receber(b.pedido()); b.c.contarUso(); b.c.contarUso(); assert.equal(b.c.deveConvidar(), true); b.c.instalou(); assert.equal(b.c.deveConvidar(), false);
});

test("recusou: o pedido do sistema recusado ou 'Agora não' guarda a recusa por 30 dias, e depois volta a convidar", async (t) => {
  const { c, pedido, relogio } = criar(t); c.receber(pedido("dismissed")); c.contarUso(); c.contarUso();
  assert.equal(await c.instalar(), "dismissed"); assert.equal(c.dispensado(), true);
  c.receber(pedido()); assert.equal(c.deveConvidar(), false, "recusou há pouco");
  relogio.avancar(29 * 24 * 60); assert.equal(c.deveConvidar(), false, "29 dias");
  relogio.avancar(2 * 24 * 60); assert.equal(c.dispensado(), false, "31 dias"); assert.equal(c.deveConvidar(), true);
});

test("aceitou: o evento só vale uma vez e a recusa não é gravada", async (t) => {
  const { c, pedido } = criar(t); const p = pedido("accepted"); c.receber(p); c.contarUso(); c.contarUso();
  assert.ok(p.prevenido, "o convite do navegador foi guardado para depois");
  assert.equal(await c.instalar(), "accepted"); assert.equal(c.dispensado(), false);
  assert.equal(await c.instalar(), "passos", "sem pedido novo, só os passos");
});

test("relógio mexido: uma recusa gravada no futuro vale 30 dias a partir de agora, nem eterna nem some na hora", (t) => {
  const ls = guardaFalsa(); const { c, relogio } = criar(t, { ls });
  ls.m["prazos-facil:instalar.dispensouEm"] = String(relogio.inicio.getTime() + 400 * DIA);
  assert.equal(c.dispensado(), true, "vale agora"); assert.equal(Number(ls.m["prazos-facil:instalar.dispensouEm"]), relogio.inicio.getTime(), "a marca foi trazida para agora");
  relogio.avancar(31 * 24 * 60); assert.equal(c.dispensado(), false, "e vence em 30 dias");
});

test("sem armazenamento (bloqueado) nada quebra", (t) => {
  const ls = { getItem() { throw new Error("bloqueado"); }, setItem() { throw new Error("bloqueado"); } };
  const { c, pedido } = criar(t, { ls }); c.receber(pedido());
  assert.doesNotThrow(() => { c.contarUso(); c.dispensar(); c.deveConvidar(); });
});
