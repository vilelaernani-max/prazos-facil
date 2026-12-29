// Leva de correções do ataque 2 (29/12/2026): o que o Android empacotado (Capacitor, simulado) mostra no lugar do que ainda não funciona lá,
// o "Apagar tudo" que limpa o registro do plano, e a aba velha que não grava o 6º item depois que o plano acabou. Cada teste falhava em 821a530 e passa depois.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

async function contextoNovo({ largura = 390, android = false } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: 844 }, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR", acceptDownloads: true });
  await contexto.addInitScript(() => { Object.defineProperty(navigator, "pdfViewerEnabled", { get: () => false }); });
  if (android) await contexto.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {} }; });
  return contexto;
}
async function pagina(contexto) {
  const p = await contexto.newPage(), problemas = [], pedidos = [];
  p.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problemas.push("console: " + m.text()); });
  p.on("request", (r) => pedidos.push(r.url()));
  await p.goto(site.url);
  await p.waitForSelector('html[data-pronto="1"]');
  return Object.assign(p, { problemas, pedidos });
}
async function ir(p, hash) {
  await p.evaluate((h) => { location.hash = h; }, hash);
  await p.waitForFunction((h) => location.hash === h && document.documentElement.getAttribute("data-pronto") === "1", hash);
  await p.waitForFunction(() => document.querySelector("#tela").children.length > 0 || !document.querySelector("#sec-backup").hidden);
}
const semear = (p, fn, arg) => p.evaluate(`(async () => { const arg = ${JSON.stringify(arg ?? null)}; ${fn} })()`);
const visivel = (p, sel) => p.locator(sel).first().isVisible();
const loja = (p, estado) => p.evaluate((e) => Plano.usarLoja({ consultar: async () => e, comprar: async () => ({ resultado: "erro" }), restaurar: async () => e, gerenciar: async () => {} }), estado);

test("item 1: no Android empacotado Exportar, Proteger com senha, Baixar meus dados, o PDF para salvar e a agenda aparecem (passam pela ponte de arquivos); o Drive segue escondido com o aviso honesto; na web tudo continua", async () => {
  for (const android of [false, true]) {
    const contexto = await contextoNovo({ android });
    try {
      const p = await pagina(contexto);
      if (android) { await p.waitForFunction(() => typeof window.Plano === "object"); await loja(p, { estado: "ativo", ate: "2099-01-01", plano: "mensal" }); await semear(p, "await Plano.conferir();"); }
      else await p.evaluate(() => { AppMolde.plano = "pago"; });
      const id = await semear(p, "const i = await Dados.criarItem({ tipo: 'compra', texto: 'Geladeira', duravel: true, dataRecebimento: '2026-12-01' }, { plano: 'pago' }); await Dados.criarGarantia(i.id, { tipo: 'contratual', inicio: '2026-12-01', meses: 12 }); await Dados.criarChamado({ itemId: i.id, disse: 'Pedi.', prazo: '2027-01-10' }); return i.id;");
      await ir(p, "#/backup");
      await p.waitForTimeout(300);
      const q = android ? "android" : "web";
      assert.equal(await visivel(p, "#btn-exportar"), true, q + ": Exportar backup");
      assert.equal(await visivel(p, "#btn-senha"), true, q + ": Proteger com senha");
      assert.equal(await visivel(p, "#btn-restaurar"), true); assert.equal(await visivel(p, "#btn-conferir"), true);
      assert.equal(await visivel(p, "#aviso-nativo"), android, q + ": aviso do Drive");
      if (android) { const aviso = await p.innerText("#aviso-nativo"); assert.match(aviso, /backup no Google Drive ainda não está disponível/); assert.doesNotMatch(aviso, /versão web|navegador/i); }
      assert.equal(await p.locator("#drive-secao").count(), android ? 0 : 1, q + ": seção do Drive");
      assert.equal(p.pedidos.filter((u) => /drive\.js|drive-tela/.test(u)).length > 0, !android, q + ": peça do Drive");
      await ir(p, "#/meus-dados");
      assert.equal(await visivel(p, "#btn-exportar-dados"), true, q + ": Baixar meus dados");
      await ir(p, "#/item/" + id);
      await p.waitForSelector('[data-acao="dossie"]');
      assert.equal(await p.locator('[data-acao="agenda"]').count() > 0, true, q + ": Pôr na agenda");
      await p.click('[data-acao="dossie"]');
      await p.waitForSelector("#previa-pdf .dossie-pagina");
      assert.equal(await p.locator("#previa-pdf-salvar").count(), 1, q + ": Salvar PDF");
      assert.equal(await p.locator("#previa-pdf-salvar").evaluate((e) => e.tagName), android ? "BUTTON" : "A", q + ": no Android é botão (o link de baixar não funciona na casca)");
      if (android) { const f = await p.innerText("#previa-pdf-nativo"); assert.match(f, /Salvar ou compartilhar/); assert.doesNotMatch(await p.innerText("#previa-pdf"), /disponível na versão web|não dá para salvar/); }
      const m = await medirLayout(p);
      assert.ok(m.sw <= m.w);
      assert.deepEqual(p.problemas, [], q);
    } finally { await contexto.close(); }
  }
});

test("item 8: 'Apagar tudo' também limpa o registro do plano (só cópia: a assinatura vem da Play, que o app volta a perguntar)", async () => {
  const contexto = await contextoNovo({ android: true });
  try {
    const p = await pagina(contexto);
    await p.waitForFunction(() => typeof window.Plano === "object");
    await loja(p, { estado: "ativo", ate: "2099-01-01", plano: "mensal" });
    await semear(p, "await Plano.conferir();");
    assert.ok(await p.evaluate(() => localStorage.getItem("prazos-facil:plano")), "o registro existe");
    await semear(p, "await Dados.criarChamado({ disse: 'x' });");
    await ir(p, "#/meus-dados");
    let confere = 0;
    await p.evaluate(() => { const o = Plano.conferir; window.__confere = 0; Plano.conferir = function () { window.__confere++; return o.apply(this, arguments); }; });
    await p.click("#btn-apagar-tudo"); await p.fill("[id^=apagar-digitar]", "APAGAR"); await p.click("[id^=apagar-de-vez]");
    await p.waitForFunction(() => /apagado|apaguei|Apaguei/i.test(document.body.innerText));
    await p.waitForFunction(() => window.__confere > 0);
    confere = await p.evaluate(() => window.__confere);
    assert.ok(confere > 0, "volta a perguntar à Play");
    const aposApagar = await p.evaluate(() => JSON.parse(localStorage.getItem("prazos-facil:plano") || "null"));
    assert.ok(aposApagar === null || aposApagar.play === undefined || aposApagar.play.estado === "ativo", "o registro velho saiu; só o que a Play acabou de dizer pode estar lá");
    assert.deepEqual(p.problemas, []);
  } finally { await contexto.close(); }
});

test("item 5: aba velha com o plano pago na memória não grava o 6º item depois que a outra aba soube que o plano acabou; a tela mostra o aviso do limite", async () => {
  const contexto = await contextoNovo({ android: true });
  try {
    const A = await pagina(contexto);
    await A.waitForFunction(() => typeof window.Plano === "object");
    await loja(A, { estado: "ativo", ate: "2099-01-01", plano: "mensal" });
    await semear(A, "await Plano.conferir();");
    assert.equal(await A.evaluate(() => AppMolde.plano), "pago");
    for (let i = 0; i < 5; i++) await semear(A, "await Dados.criarItem({ tipo: 'servico', texto: 'Serviço ' + arg }, { plano: 'pago' });", i);
    const B = await contexto.newPage(); await B.goto(site.url); await B.waitForSelector('html[data-pronto="1"]'); await B.waitForFunction(() => typeof window.Plano === "object");
    await loja(B, { estado: "nenhuma" }); await semear(B, "await Plano.conferir();");
    assert.match(await B.evaluate(() => localStorage.getItem("prazos-facil:plano")), /nenhuma/);
    await A.waitForTimeout(300);
    await ir(A, "#/item/novo");
    await A.fill("#f-texto", "Sexto item"); await A.selectOption("#f-tipo", "servico");
    await A.click("#salvar-item");
    await A.waitForSelector("#aviso-limite-plano");
    assert.equal((await semear(A, "return (await Dados.listarItens()).length;")), 5, "o 6º não foi gravado");
    assert.deepEqual(A.problemas, []);
  } finally { await contexto.close(); }
});
