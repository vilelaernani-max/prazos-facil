// 0.10.0 (docs/spec/0.10.0.md, CA-100-1 a CA-100-8): a atualização que chega, com o service worker de verdade.
// O servidor de teste serve a versão ANTIGA (0.0.1-teste, cópia do molde) e, no meio do teste, passa a servir a NOVA (0.0.2-teste), com cache HTTP
// agressivo em tudo (inclusive no sw.js). Nada é recarregado à mão e nenhuma aba é fechada até o fim. Roda sobre MOLDE_RAIZ (teste de mutação) ou o molde.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import http from "node:http";
import { mkdtempSync, cpSync, readFileSync, writeFileSync, rmSync, readdirSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { abrirNavegador } from "./ajuda.mjs";

const RAIZ = process.env.MOLDE_RAIZ ? path.resolve(process.env.MOLDE_RAIZ) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const VERSAO = /VERSAO = "([^"]+)"/.exec(readFileSync(path.join(RAIZ, "src/versao.js"), "utf8"))[1];
const TIPOS = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".webmanifest": "application/manifest+json", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff": "font/woff", ".ico": "image/x-icon" };
const temporarios = [];

// Cópia do molde com outra versão nos lugares onde ela mora (sw.js, src/versao.js e o texto do index.html).
function copiaCom(versao) {
  const d = mkdtempSync(path.join(tmpdir(), "molde-atualizacao-"));
  temporarios.push(d);
  cpSync(RAIZ, d, { recursive: true, filter: (o) => !/[\\/](node_modules|test-results|\.git)([\\/]|$)/.test(o) });
  // as peças sob demanda (src/prazos.js, telas.js...) registram a versão do app e o app.js confere: entram na troca também
  const pecas = readdirSync(path.join(d, "src"), { recursive: true }).filter((f) => f.endsWith(".js")).map((f) => "src/" + f.split(path.sep).join("/"));
  for (const f of ["sw.js", "index.html", ...pecas]) writeFileSync(path.join(d, f), readFileSync(path.join(d, f), "utf8").split(VERSAO).join(versao));
  return d;
}

// Servidor que troca de cópia sem reiniciar. Tudo com cache HTTP de um ano, sem validadores: o pior caso de um servidor mal configurado.
function servidor(inicial) {
  const estado = { raiz: inicial, pedidos: [] };
  const s = http.createServer(async (req, res) => {
    const rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
    estado.pedidos.push(rel);
    if (estado.derrubar) { req.socket.destroy(); return; }   // rede que cai: a conexão morre sem resposta
    try {
      const arq = path.resolve(estado.raiz, "." + (rel.endsWith("/") ? rel + "index.html" : rel));
      if (!arq.startsWith(estado.raiz + path.sep)) { res.writeHead(403).end(); return; }
      const corpo = await readFile(arq);   // lê antes de escrever os cabeçalhos: arquivo que falta dá 404 limpo
      res.writeHead(200, { "content-type": TIPOS[path.extname(arq)] || "application/octet-stream", "cache-control": "public, max-age=31536000, immutable" }).end(corpo);
    } catch { res.writeHead(404).end("não encontrado"); }
  });
  return new Promise((ok) => s.listen(0, "127.0.0.1", () => ok({ estado, url: "http://127.0.0.1:" + s.address().port + "/", fechar: () => new Promise((f) => s.close(f)) })));
}

let navegador, antiga, nova;
before(async () => { antiga = copiaCom("0.0.1-teste"); nova = copiaCom("0.0.2-teste"); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); for (const d of temporarios) rmSync(d, { recursive: true, force: true }); });

async function abrirContexto() {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  // conta quantas vezes a aba carregou (sessionStorage é por aba e sobrevive à recarga)
  await contexto.addInitScript(() => { sessionStorage.setItem("cargas", String((+sessionStorage.getItem("cargas") || 0) + 1)); });
  return contexto;
}
async function abrirAba(contexto, url, problemas) {
  const pagina = await contexto.newPage();
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  await pagina.goto(url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  return pagina;
}
const versaoNaTela = (p) => p.locator("#versao").textContent();
const cargas = (p) => p.evaluate(() => +sessionStorage.getItem("cargas"));
const caches = (p) => p.evaluate(() => globalThis.caches.keys());
const voltouAVer = (p) => p.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));
const esperar = (ms) => new Promise((f) => setTimeout(f, ms));

test("CA-100-1, 100-4, 100-6, 100-7: duas abas na versão antiga, a nova vai ao ar com cache HTTP de um ano: voltar à aba mostra o aviso nas duas; Atualizar recarrega uma vez; a outra aba passa para a nova com um toque; offline e reabrir já são a nova", async () => {
  const s = await servidor(antiga), problemas = [];
  const contexto = await abrirContexto();
  try {
    const a1 = await abrirAba(contexto, s.url, problemas);
    // sem recarregar: o service worker novo já controla a aba (clients.claim)
    await a1.waitForFunction(() => !!navigator.serviceWorker.controller, null, { polling: 100, timeout: 15000 });
    const a2 = await abrirAba(contexto, s.url, problemas);
    for (const p of [a1, a2]) { assert.equal(await versaoNaTela(p), "v0.0.1-teste"); await p.evaluate(() => { window.__marca = "mesma-aba"; }); }
    assert.deepEqual(await caches(a1), ["prazos-facil-0.0.1-teste"]);
    assert.equal(await a1.locator("#aviso-versao").count(), 0, "a versão em uso não avisa");

    // O navegador confere o sw.js cerca de 2 s depois de cada navegação (medido: 1,8 s); espera isso passar para provar o que acontece com o app já aberto, sem navegar.
    await esperar(3500);
    s.estado.raiz = nova;   // a versão nova vai ao ar; ninguém recarrega nada
    await esperar(2000);
    for (const p of [a1, a2]) assert.equal(await p.locator("#aviso-versao").count(), 0, "com o app aberto e quieto o navegador não procura sozinho: é o que prendia a versão antiga");
    await voltouAVer(a1);   // a pessoa volta ao app
    await a1.waitForSelector("#aviso-versao", { timeout: 20000 });
    await a2.waitForSelector("#aviso-versao", { timeout: 20000 });
    for (const p of [a1, a2]) { assert.equal(await p.evaluate(() => window.__marca), "mesma-aba", "nenhuma aba recarrega sozinha"); assert.equal(await versaoNaTela(p), "v0.0.1-teste"); }
    assert.equal(await a1.locator("#aviso-versao p").textContent(), "Versão nova pronta");
    assert.equal(await a1.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => !!r.waiting)), true, "a versão nova espera: nunca assume sozinha");
    assert.deepEqual((await caches(a1)).sort(), ["prazos-facil-0.0.1-teste", "prazos-facil-0.0.2-teste"], "o cache em uso fica até a troca");

    // Atualizar na aba 1: uma recarga só
    const navegou = a1.waitForNavigation({ waitUntil: "load" });
    await a1.click("#aviso-versao button");
    await navegou; await a1.waitForSelector('html[data-pronto="1"]');
    assert.equal(await versaoNaTela(a1), "v0.0.2-teste");
    assert.equal(await a1.evaluate(() => window.__marca), undefined, "recarregou");
    assert.deepEqual(await caches(a1), ["prazos-facil-0.0.2-teste"], "o cache antigo foi apagado");
    await esperar(1500);
    assert.equal(await cargas(a1), 2, "uma recarga só, sem loop");
    assert.equal(await a1.locator("#aviso-versao").count(), 0);
    assert.equal(await a1.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => new URL(r.active.scriptURL).pathname + ":" + !!r.waiting)), "/sw.js:false");

    // a aba 2 não foi tocada: segue como estava, com o aviso, e passa para a nova com um toque (sem fechar nada)
    assert.equal(await a2.evaluate(() => window.__marca), "mesma-aba");
    assert.equal(await cargas(a2), 1);
    const navegou2 = a2.waitForNavigation({ waitUntil: "load" });
    await a2.click("#aviso-versao button");
    await navegou2; await a2.waitForSelector('html[data-pronto="1"]');
    assert.equal(await versaoNaTela(a2), "v0.0.2-teste");
    await esperar(1000);
    assert.equal(await cargas(a2), 2);

    // offline depois de atualizar, inclusive pelo endereço com query que o atalho do aparelho pode abrir
    await contexto.setOffline(true);
    await a1.goto(s.url + "?origem=pwa"); await a1.waitForSelector('html[data-pronto="1"]');
    assert.equal(await versaoNaTela(a1), "v0.0.2-teste", "offline abre o casco da versão nova");
    // fora do casco e sem rede: erro de rede de verdade, nunca o index no lugar do arquivo pedido
    assert.match(await a1.evaluate(() => fetch("/fora-do-casco.json").then((r) => "resolveu:" + r.status + ":" + r.headers.get("content-type"), (e) => "erro:" + e.name)), /^erro:TypeError$/, "rota fora do casco, offline: erro de rede");
    await contexto.setOffline(false);

    // fechar tudo e abrir do zero: já é a nova, sem aviso
    await a1.close(); await a2.close();
    const a3 = await abrirAba(contexto, s.url, problemas);
    assert.equal(await versaoNaTela(a3), "v0.0.2-teste");
    await esperar(800);
    assert.equal(await a3.locator("#aviso-versao").count(), 0);
    assert.deepEqual(await caches(a3), ["prazos-facil-0.0.2-teste"]);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); await s.fechar(); }
});

test("CA-100-1: o registro nunca usa o cache HTTP para o sw.js (updateViaCache none), mesmo com o servidor mandando cache de um ano nele", async () => {
  const s = await servidor(antiga), problemas = [];
  const contexto = await abrirContexto();
  try {
    const a1 = await abrirAba(contexto, s.url, problemas);
    await a1.waitForFunction(() => !!navigator.serviceWorker.controller, null, { polling: 100, timeout: 15000 });
    assert.equal(await a1.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.updateViaCache)), "none");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); await s.fechar(); }
});

test("CA-100-8: abrir o app de novo com a versão nova no ar mostra o aviso na primeira abertura, sem atualizar à mão, e a versão antiga segue inteira até o toque", async () => {
  const s = await servidor(antiga), problemas = [];
  const contexto = await abrirContexto();
  try {
    const a1 = await abrirAba(contexto, s.url, problemas);
    await a1.waitForFunction(() => !!navigator.serviceWorker.controller, null, { polling: 100, timeout: 15000 });
    await a1.close();
    s.estado.raiz = nova;
    const a2 = await abrirAba(contexto, s.url, problemas);
    assert.equal(await versaoNaTela(a2), "v0.0.1-teste", "a página e os scripts são da mesma versão (nunca página nova com script velho)");
    await a2.waitForSelector("#aviso-versao", { timeout: 20000 });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); await s.fechar(); }
});

test("CA-100-5: versão nova com um arquivo do casco que dá 404: não instala, não vira aviso e a versão em uso segue inteira; depois, uma versão boa chega", async () => {
  const quebrada = copiaCom("0.0.3-teste");
  rmSync(path.join(quebrada, "src/limite.js"));
  const s = await servidor(antiga), problemas = [];
  const contexto = await abrirContexto();
  try {
    const a1 = await abrirAba(contexto, s.url, problemas);
    await a1.waitForFunction(() => !!navigator.serviceWorker.controller, null, { polling: 100, timeout: 15000 });
    await esperar(3500);
    s.estado.raiz = quebrada; s.estado.pedidos.length = 0;
    await voltouAVer(a1);
    const ate = Date.now() + 20000; // relógio-livre: prazo real de espera
    while (!s.estado.pedidos.includes("/src/limite.js") && Date.now() < ate) await esperar(100); // relógio-livre: prazo real de espera
    assert.ok(s.estado.pedidos.includes("/src/limite.js"), "o service worker tentou instalar a versão quebrada");
    await esperar(2500);
    assert.equal(await a1.locator("#aviso-versao").count(), 0, "casco incompleto não vira \"Versão nova pronta\"");
    assert.equal(await a1.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => !!r.waiting || !!r.installing)), false, "nada esperando nem instalando");
    assert.equal(await versaoNaTela(a1), "v0.0.1-teste");
    assert.ok((await caches(a1)).includes("prazos-facil-0.0.1-teste"), "a versão em uso segue com o casco");
    s.estado.raiz = nova;   // a correção é publicada: agora chega
    await voltouAVer(a1);
    await a1.waitForSelector("#aviso-versao", { timeout: 20000 });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); await s.fechar(); }
});

test("CA-100-3: cache de outro nome com o mesmo arquivo (velho) não vence o casco da versão em uso (fetch lê só o cache da própria versão)", async () => {
  const s = await servidor(antiga), problemas = [];
  const contexto = await abrirContexto();
  try {
    const a1 = await contexto.newPage();
    a1.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
    await a1.goto(s.url + "vazio.txt");   // 404 da origem: ainda sem o app nem service worker
    // o cache velho nasce ANTES do cache da versão (caches.match solto procura na ordem de criação) e traz a página inicial de outra época
    await a1.evaluate((url) => caches.open("legado-velho").then((c) => c.put(url, new Response("<!doctype html><title>VELHO</title><p id=velho>VELHO</p>", { headers: { "content-type": "text/html" } }))), s.url);
    await a1.goto(s.url); await a1.waitForSelector('html[data-pronto="1"]');
    await a1.waitForFunction(() => !!navigator.serviceWorker.controller, null, { polling: 100, timeout: 15000 });
    await a1.reload(); await a1.waitForSelector('html[data-pronto="1"]', { timeout: 10000 });
    assert.equal(await a1.locator("#velho").count(), 0, "não serviu a página do cache de outro nome");
    assert.equal(await versaoNaTela(a1), "v0.0.1-teste");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); await s.fechar(); }
});

test("CA-100-4: com a rede caída, voltar à aba procura versão nova sem erro solto na página (a falha do reg.update é tratada)", async () => {
  const s = await servidor(antiga), problemas = [];
  const contexto = await abrirContexto();
  try {
    const a1 = await abrirAba(contexto, s.url, problemas);
    await a1.waitForFunction(() => !!navigator.serviceWorker.controller, null, { polling: 100, timeout: 15000 });
    await esperar(3000);
    s.estado.derrubar = true; s.estado.pedidos.length = 0;
    await voltouAVer(a1); await voltouAVer(a1);
    const ate = Date.now() + 10000; // relógio-livre: prazo real de espera
    while (!s.estado.pedidos.includes("/sw.js") && Date.now() < ate) await esperar(100); // relógio-livre: prazo real de espera
    assert.ok(s.estado.pedidos.includes("/sw.js"), "procurou versão nova e a rede caiu");
    await esperar(1500);
    assert.deepEqual(problemas, [], "a promessa recusada do reg.update não pode virar erro da página");
    assert.equal(await a1.locator("#aviso-versao").count(), 0);
  } finally { await contexto.close(); await s.fechar(); }
});
