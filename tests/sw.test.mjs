import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

// Roda o sw.js com um "navegador" falso para provar o que ele faz de verdade.
function carregarSW(cachesExistentes) {
  const codigo = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const apagados = [];
  const abertos = [];
  const ouvintes = {};
  const ativacoes = [];
  const buscados = [];
  const self = {
    addEventListener: (nome, fn) => { ouvintes[nome] = fn; },
    skipWaiting: () => { ativacoes.push("skipWaiting"); return Promise.resolve(); },
    clients: { claim: () => Promise.resolve() }
  };
  const caches = {
    open: (nome) => { abertos.push(nome); return Promise.resolve({ addAll: (lista) => { buscados.push(...lista); return Promise.resolve(); } }); },
    keys: () => Promise.resolve(cachesExistentes),
    delete: (nome) => { apagados.push(nome); return Promise.resolve(true); },
    match: () => Promise.resolve(undefined)
  };
  class Request { constructor(url, init) { this.url = url; this.cache = init?.cache; } }
  vm.runInNewContext(codigo, { self, caches, Request, fetch: () => Promise.resolve("rede") });
  const evento = () => { const e = { esperar: null, waitUntil(p) { e.esperar = p; } }; return e; };
  return { ouvintes, apagados, abertos, ativacoes, buscados, evento };
}

test("ao ativar, apaga caches antigos do app e preserva o atual e os de outros apps", async () => {
  const sw = carregarSW(["prazos-facil-0.0.9", "prazos-facil-0.1.1", "prazos-facil-0.0.1", "outro-app-1.0.0"]);
  const e = sw.evento();
  sw.ouvintes.activate(e);
  await e.esperar;
  assert.deepEqual(sw.apagados.sort(), ["prazos-facil-0.0.1", "prazos-facil-0.0.9"]);
});

test("ao instalar, abre o cache da versão atual", async () => {
  const sw = carregarSW([]);
  const e = sw.evento();
  sw.ouvintes.install(e);
  await e.esperar;
  assert.deepEqual(sw.abertos, ["prazos-facil-0.1.1"]);
});

test("regra 13: a versão nova espera (não assume ao instalar) e só assume com a mensagem SKIP_WAITING", async () => {
  const sw = carregarSW([]);
  const e = sw.evento();
  sw.ouvintes.install(e);
  await e.esperar;
  assert.deepEqual(sw.ativacoes, [], "instalar não pode assumir sozinho: o aviso 'Versão nova pronta' nunca apareceria");
  for (const d of ["outra coisa", undefined, { type: "SKIP_WAITING" }]) sw.ouvintes.message({ data: d });
  assert.deepEqual(sw.ativacoes, []);
  sw.ouvintes.message({ data: "SKIP_WAITING" });
  assert.deepEqual(sw.ativacoes, ["skipWaiting"]);
});

test("a versão nova busca o casco na rede, não no cache HTTP (cache \"reload\"): senão guarda o arquivo velho sob a versão nova", async () => {
  const sw = carregarSW([]);
  const e = sw.evento();
  sw.ouvintes.install(e);
  await e.esperar;
  assert.ok(sw.buscados.length > 30, "buscou o casco inteiro");
  assert.deepEqual(sw.buscados.filter((r) => r.cache !== "reload").map((r) => r.url), [], "toda busca com cache reload");
});

test("o prefixo do cache é o do app em src/versao.js (as chaves do aparelho e o cache levam o mesmo nome)", () => {
  const prefixo = /PREFIXO = "([^"]+)"/.exec(readFileSync(new URL("../sw.js", import.meta.url), "utf8"))[1];
  const app = /PREFIXO_APP = "([^"]+)"/.exec(readFileSync(new URL("../src/versao.js", import.meta.url), "utf8"))[1];
  assert.equal(prefixo, app + "-");
});
