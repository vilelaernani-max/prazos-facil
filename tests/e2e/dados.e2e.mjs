// T-3 no Chromium de verdade (IndexedDB real): o banco da versão 1 sobe para a 2 sem perder item, os quatro tipos saem no Exportar e voltam no Restaurar pelos botões,
// a fixture da 0.1.0 restaura pela tela e duas abas reais não passam do limite do plano grátis.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servirHospedeira as servir, abrirNavegador, TELAS } from "./ajuda.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const FIXTURE = path.resolve(AQUI, "../fixtures/copia-0.1.0.json");
let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

async function abrir(contexto, url = site.url) {
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  await pagina.goto(url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  return { pagina, problemas };
}
const novoContexto = () => navegador.newContext({ viewport: { width: TELAS[1].largura, height: TELAS[1].altura }, acceptDownloads: true, serviceWorkers: "block" });
const contagem = (pagina) => pagina.evaluate(() => Armazenamento.contar());
const semear = (pagina) => pagina.evaluate(async () => {
  const jpeg = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xFF, 0xD9]);
  const it = await Dados.criarItem({ tipo: "compra", texto: "Geladeira <b>x</b>", duravel: true, dataCompra: "2027-03-08", valor: 1000 }, { plano: "gratis" });
  await Dados.criarGarantia(it.id, { tipo: "legal", inicio: "2027-03-10", meses: 3 });
  const c = await Dados.criarChamado({ disse: "falei <img src=x onerror=alert(1)>", protocolo: "P-1", itemId: it.id });
  await Dados.criarChamado({ disse: "avulso" });
  await Dados.criarComprovante({ itemId: it.id, tipo: "image/jpeg", nome: "n.jpg", conteudo: jpeg });
  await Dados.criarComprovante({ chamadoId: c.id, tipo: "image/jpeg", nome: "m.jpg", conteudo: jpeg });
});

test("E6 (banco real): o banco da versão 1, só com itens, abre na versão 2 com as lojas novas e sem perder o item", async () => {
  const contexto = await novoContexto();
  try {
    const sujo = await contexto.newPage();
    await sujo.goto(site.url + "404.html");   // mesma origem, sem o app abrir o banco
    await sujo.evaluate(() => new Promise((ok, nok) => {
      const rq = indexedDB.open("prazos-facil", 1);
      rq.onupgradeneeded = () => rq.result.createObjectStore("itens", { keyPath: "id" }).put({ id: "velho", texto: "item da versão 1", criadoEm: 1700000000000, atualizadoEm: 1700000000000 });
      rq.onsuccess = () => { rq.result.close(); ok(); }; rq.onerror = () => nok(rq.error);
    }));
    await sujo.close();
    const { pagina, problemas } = await abrir(contexto);
    assert.deepEqual(await contagem(pagina), { itens: 1, garantias: 0, chamados: 0, comprovantes: 0, total: 1 });
    const g = await pagina.evaluate(async () => { const it = await Armazenamento.lerItem("velho"); const c = await Dados.criarChamado({ disse: "x", itemId: "velho" }); return [it.texto, c.itemId]; });
    assert.deepEqual(g, ["item da versão 1", "velho"]);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-12 (pela tela): Exportar leva itens, garantias, chamados e comprovantes; Apagar tudo; Restaurar traz tudo de volta, e o texto hostil continua texto", async () => {
  const contexto = await novoContexto();
  try {
    const { pagina, problemas } = await abrir(contexto);
    await semear(pagina);
    const antes = await pagina.evaluate(() => Armazenamento.listarTudo());
    const [baixou] = await Promise.all([pagina.waitForEvent("download"), pagina.click("#btn-exportar")]);
    const texto = readFileSync(await baixou.path(), "utf8");
    const arq = JSON.parse(texto);
    assert.deepEqual(arq.totais, { itens: 1, garantias: 1, chamados: 2, comprovantes: 2 });
    assert.equal(arq.dados.comprovantes.length, 2);
    // Apagar tudo e restaurar
    await pagina.evaluate(async () => { await Armazenamento.apagarTudo({ esperado: (await Armazenamento.contarTudo()).assinatura }); });
    assert.equal((await contagem(pagina)).total, 0);
    await pagina.setInputFiles("#arquivo-backup", { name: "copia.json", mimeType: "application/json", buffer: Buffer.from(texto) });
    await pagina.waitForSelector("#btn-substituir");
    assert.match(await pagina.innerText("#confirmar-restauro"), /6 itens/, "a confirmação conta tudo que o arquivo traz");
    await pagina.click("#btn-substituir");
    await pagina.waitForFunction(() => /restaurado/i.test(document.getElementById("status").textContent), null, { timeout: 15000 });
    const depois = await pagina.evaluate(() => Armazenamento.listarTudo());
    const sem = (l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.map(({ rev, ...r }) => r).sort((a, b) => (a.id < b.id ? -1 : 1))]));
    assert.deepEqual(sem(depois), sem(antes));
    assert.ok(depois.chamados.some((c) => c.disse === "falei <img src=x onerror=alert(1)>"));
    assert.equal(await pagina.evaluate(() => document.querySelectorAll("img[src='x']").length), 0, "nada do texto virou HTML");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-12 (pela tela): o backup da versão anterior (fixture da 0.1.0) restaura os quatro tipos; a conferência o aceita com o selo", async () => {
  const contexto = await novoContexto();
  try {
    const { pagina, problemas } = await abrir(contexto);
    await pagina.setInputFiles("#arquivo-conferir", FIXTURE);
    await pagina.waitForSelector("#resultado-conferir");
    const conferido = await pagina.innerText("#resultado-conferir");
    assert.match(conferido, /Backup conferido/);
    assert.match(conferido, /Garantias: 2/); assert.match(conferido, /Chamados: 2/); assert.match(conferido, /Comprovantes: 3/);
    await pagina.click("#btn-fechar-conferir");
    await pagina.setInputFiles("#arquivo-backup", FIXTURE);
    await pagina.waitForSelector("#btn-substituir");
    await pagina.click("#btn-substituir");
    await pagina.waitForFunction(() => /restaurado/i.test(document.getElementById("status").textContent), null, { timeout: 15000 });
    assert.deepEqual(await contagem(pagina), { itens: 3, garantias: 2, chamados: 2, comprovantes: 3, total: 10 });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-9 (duas abas reais): com 4 itens no grátis, dois cadastros ao mesmo tempo em abas diferentes: um passa e o outro é recusado pelo limite", async () => {
  const contexto = await novoContexto();
  try {
    const a = await abrir(contexto), b = await abrir(contexto);
    for (let i = 0; i < 4; i++) await a.pagina.evaluate((n) => Dados.criarItem({ tipo: "servico", texto: "i" + n }, { plano: "gratis" }), i);
    const tenta = (p, nome) => p.evaluate((n) => Dados.criarItem({ tipo: "servico", texto: n }, { plano: "gratis" }).then(() => "ok", (e) => (e.limite ? "limite" : "outro: " + e.message)), nome);
    const r = await Promise.all([tenta(a.pagina, "da aba A"), tenta(b.pagina, "da aba B")]);
    assert.deepEqual(r.sort(), ["limite", "ok"]);
    assert.equal((await contagem(a.pagina)).itens, 5);
    assert.deepEqual([...a.problemas, ...b.problemas], []);
  } finally { await contexto.close(); }
});
