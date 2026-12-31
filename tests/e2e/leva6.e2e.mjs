// Leva 6 do molde 0.5.0 (privacidade), no navegador de verdade: abre o app, troca o tema para escuro e recarrega; tudo o que ficou no aparelho (localStorage, sessionStorage, IndexedDB e cache)
// tem de estar em docs/guardado-no-aparelho.json, e a página não pode ter campo de texto livre sem o aviso do que não entra (privacidade 42). Não cria item, não digita rascunho e não abre o convite de instalar:
// o que esses caminhos gravam é conferido só no teste de unidade (tests/privacidade.test.mjs). O segundo teste planta um defeito de cada lugar (e um textarea sem aviso) para provar que a conferência pega.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servirHospedeira as servir, abrirNavegador } from "./ajuda.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const PREFIXO = /PREFIXO_APP = "([^"]+)"/.exec(readFileSync(path.join(RAIZ, "src/versao.js"), "utf8"))[1];
const CATALOGO = JSON.parse(readFileSync(path.join(RAIZ, "docs/guardado-no-aparelho.json"), "utf8")).map((g) => ({ ...g, nome: g.nome.replace("{PREFIXO}", PREFIXO) }));
let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const casa = (chave, lugar) => CATALOGO.some((g) => g.lugar === lugar && (g.nome.endsWith("*") ? chave.startsWith(g.nome.slice(0, -1)) : g.nome === chave));
const foraDoCatalogo = (lido) => [
  ...lido.local.filter((k) => !casa(k, "localstorage")).map((k) => "localStorage " + k),
  ...lido.sessao.filter((k) => !casa(k, "sessionstorage")).map((k) => "sessionStorage " + k),
  ...lido.bancos.filter((k) => !casa(k, "indexeddb")).map((k) => "IndexedDB " + k),
  ...lido.caches.filter((k) => !casa(k, "cache")).map((k) => "cache " + k)
];

async function usar(plantar) {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const pagina = await contexto.newPage();
  const erros = [];
  pagina.on("pageerror", (e) => erros.push(e.message));
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  await pagina.click("#tema-escuro");
  await pagina.reload();
  await pagina.waitForSelector('html[data-pronto="1"]');
  if (plantar) await pagina.evaluate(plantar);
  const lido = await pagina.evaluate(async () => ({
    local: Object.keys(localStorage), sessao: Object.keys(sessionStorage),
    bancos: (await indexedDB.databases()).map((b) => b.name), caches: await caches.keys()
  }));
  const temLivre = await pagina.evaluate(() => [...document.querySelectorAll("textarea, [data-campo-livre]")].filter((c) => !/sa[úu]de/i.test((c.getAttribute("aria-describedby") || "").split(/\s+/).map((i) => document.getElementById(i)?.textContent || "").join(" "))).length);
  await contexto.close();
  return { lido, temLivre, erros };
}

test("privacidade 52: depois de usar o app, tudo o que ficou no aparelho está no catálogo e a página não tem campo livre sem o aviso", async () => {
  const { lido, temLivre, erros } = await usar();
  assert.ok(lido.local.length > 0, "o teste precisa ter exercitado o armazenamento (tema)");
  assert.deepEqual(foraDoCatalogo(lido), []);
  assert.equal(temLivre, 0);
  assert.deepEqual(erros, []);
});

test("privacidade 52: gravação fora do catálogo no navegador (localStorage, sessionStorage, IndexedDB e cache) é acusada, e um textarea sem o aviso também (exemplo com o defeito)", async () => {
  const { lido, temLivre } = await usar(async () => {
    localStorage.setItem("ficha_do_cliente", "x"); sessionStorage.setItem("cpf", "1"); document.body.insertAdjacentHTML("beforeend", "<textarea id='obs'></textarea>");
    await new Promise((ok, erro) => { const r = indexedDB.open("banco-da-ficha"); r.onsuccess = () => { r.result.close(); ok(); }; r.onerror = () => erro(r.error); });
    await caches.open("dados-do-cliente");
  });
  assert.deepEqual(foraDoCatalogo(lido), ["localStorage ficha_do_cliente", "sessionStorage cpf", "IndexedDB banco-da-ficha", "cache dados-do-cliente"]);
  assert.equal(temLivre, 1);
});
