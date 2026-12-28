// 0.13.0 (docs/spec/0.13.0.md, CA-1 a CA-7 e CA-17 a CA-20, e o 2º commit: painel que acompanha qualquer escritor, B2, B3, B5 e B6): "saídas iguais" no Chromium de verdade, com o texto que a tela mostra, o CSV baixado, o link wa.me e o PDF salvo pela prévia.
// Relógio fixo do cenário (tests/cenarios/saidas-iguais.json). Também: o pior caso (R$ 999.999,99, nº 1234, nome de 40 letras) em 320 e 390, e o teto do valor no campo.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { createRequire } from "node:module";
import os from "node:os";
import path from "node:path";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { textoDoPdf, itensDoPdf } from "../apoio/pdf-simples.mjs";

const require = createRequire(import.meta.url);
const Rot = require("../../src/rotulos-de-dinheiro.js");
const cenario = JSON.parse(readFileSync(new URL("../cenarios/saidas-iguais.json", import.meta.url), "utf8"));
const [A, M, Dd, H, Mi] = cenario.agora, AGORA = new Date(A, M - 1, Dd, H, Mi).getTime();

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

async function abrir(largura = 390, altura = 844, itens = cenario.itens) {
  const ctx = await navegador.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: 1, acceptDownloads: true });
  await ctx.addInitScript((agora) => { Date.now = () => window.__agora || agora; }, AGORA);
  const p = await ctx.newPage();
  p.problemas = [];
  p.on("pageerror", (e) => p.problemas.push("erro de página: " + e.message));
  p.on("console", (m) => { if (m.type() === "error") p.problemas.push("console: " + m.text()); });
  await p.goto(site.url);
  await p.waitForSelector('html[data-pronto="1"]');
  await p.evaluate(async (l) => { await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l })); }, itens);
  await p.click("#demo-cobrancas");
  await p.waitForSelector("#cobrancas-resumo p");
  return { ctx, p };
}
const limpo = (s) => s.replace(/[\u00a0\u202f]/g, " ").replace(/^\uFEFF/, "");
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
function numeroDe(txt) {
  const m = /^(?:R\$\s*)?(-?\d{1,3}(?:\.\d{3})*|-?\d+)(?:,(\d{2}))?$/.exec(txt.trim());
  if (!m) return NaN;
  return m[2] === undefined ? Number(m[1].replace(/\./g, "")) : Number(m[1].replace(/\./g, "")) * 100 + Number(m[2]);
}
function achados(texto, nome) {
  const re = new RegExp("^\\s*\"?" + esc(nome) + "\"?\\s*[:;]\\s*\"?([^\"\\n]+?)\"?\\s*$", "gm");
  return [...limpo(texto).matchAll(re)].map((m) => numeroDe(m[1]));
}
async function baixar(p, clique, extensao) {
  const [d] = await Promise.all([p.waitForEvent("download"), clique()]);
  const arq = path.join(mkdtempSync(path.join(os.tmpdir(), "saidas-")), "saida." + extensao);
  await d.saveAs(arq);
  return readFileSync(arq);
}

test("CA-3 e CA-17: tela, CSV baixado, link do WhatsApp e PDF salvo pela prévia dão o mesmo número em cada rótulo do cenário fixo", async () => {
  const { ctx, p } = await abrir();
  try {
    const tela = await p.innerText("#cobrancas-resumo");
    const csv = (await baixar(p, () => p.click("#cobrancas-csv"), "csv")).toString("utf8");
    const href = await p.getAttribute("#cobrancas-whatsapp", "href");
    assert.ok(href.startsWith("https://wa.me/?text="));
    const zap = decodeURIComponent(href.slice(href.indexOf("=") + 1));
    await p.click("#cobrancas-pdf"); await p.waitForSelector("#previa-pdf[open]");
    const pdf = await baixar(p, () => p.click("#previa-pdf-salvar"), "pdf");
    const saidas = { tela, csv, whatsapp: zap, pdf: textoDoPdf(pdf) };
    for (const r of Rot.ROTULOS) {
      const esperado = cenario.esperado[r.rotulo];
      for (const s of r.saidas) {
        const nome = Rot.linhas([], AGORA, s).find((x) => x.rotulo === r.rotulo).nome;
        assert.deepEqual(achados(saidas[s], nome), [esperado], r.rotulo + " em " + s + ": " + saidas[s].slice(0, 200));
      }
    }
    assert.deepEqual(p.problemas, []);
  } finally { await ctx.close(); }
});

test("CA-18 (Regra C): pior caso (R$ 999.999,99, nº 1234 e nome de 40 letras) em 320 e 390: sem rolagem lateral, cada elemento dentro da tela, e o PDF cabe na margem", async () => {
  const MAX = 99999999;
  const itens = Array.from({ length: 1234 }, (_, i) => ({ id: "w" + i, texto: i === 1233 ? "W".repeat(40) : "Item " + i, valor: i === 1233 ? 99999999 : 100, situacao: "aberto", vence: "2027-01-10", criadoEm: 1790000000000 + i, atualizadoEm: 1790000000000 + i }));
  for (const [l, a] of [[320, 640], [390, 844]]) {
    const { ctx, p } = await abrir(l, a, itens);
    try {
      const m = await p.evaluate(() => {
        const j = { w: window.innerWidth, sw: document.documentElement.scrollWidth, fora: [] };
        document.querySelectorAll("#cobrancas *").forEach((e) => { const r = e.getBoundingClientRect(); if (r.width && (r.left < -0.5 || r.right > j.w + 0.5)) j.fora.push(e.tagName + "#" + e.id + "." + e.className + " " + r.left + ".." + r.right); });
        return j;
      });
      assert.ok(m.sw <= m.w, l + ": rolagem lateral " + m.sw + " > " + m.w);
      assert.deepEqual(m.fora, [], l + ": elementos fora da tela");
      assert.match(limpo(await p.innerText("#cobrancas-lista li:last-child")), /999\.999,99/);
      assert.match(await p.innerText("#cobrancas-lista li:last-child"), /1234/);
      const pdf = await baixar(p, async () => { await p.click("#cobrancas-pdf"); await p.waitForSelector("#previa-pdf[open]"); await p.click("#previa-pdf-salvar"); }, "pdf");
      for (const pg of itensDoPdf(pdf).paginas) for (const it of pg.itens) assert.ok(it.x >= 40 - 0.01 && it.x < pg.largura - 40, "texto fora da margem: " + it.x + " " + it.texto);
      assert.deepEqual(p.problemas, []);
    } finally { await ctx.close(); }
  }
});

test("CA-19: o campo do valor recusa teto + 1 centavo com mensagem junto do campo, foco, aria-invalid e à vista com o teclado aberto; o teto exato entra", async () => {
  const { ctx, p } = await abrir(390, 420, []);
  try {
    await p.fill("#cobranca-descricao", "Teto");
    await p.fill("#cobranca-valor", "1.000.000,00");
    await p.click("#cobranca-adicionar");
    await p.waitForFunction(() => document.getElementById("cobranca-erro-valor").textContent !== "");
    assert.equal(await p.getAttribute("#cobranca-valor", "aria-invalid"), "true");
    assert.equal(await p.evaluate(() => document.activeElement.id), "cobranca-valor");
    const r = await p.evaluate(() => { const c = document.getElementById("cobranca-valor").getBoundingClientRect(), e = document.getElementById("cobranca-erro-valor").getBoundingClientRect(), b = document.querySelector(".barra-fixa").getBoundingClientRect(), t = document.querySelector(".topo").getBoundingClientRect(); return { c: [c.top, c.bottom], e: [e.top, e.bottom], b: b.top, t: t.bottom }; });
    assert.ok(r.c[0] >= r.t - 0.5 && r.e[1] <= r.b + 0.5, "campo e mensagem entre o topo e a barra: " + JSON.stringify(r));
    await p.fill("#cobranca-valor", "999.999,99");
    await p.click("#cobranca-adicionar");
    await p.waitForFunction(() => document.querySelectorAll("#cobrancas-lista li").length === 1);
    assert.equal((await p.evaluate(() => Armazenamento.listarItens()))[0].valor, 99999999);
  } finally { await ctx.close(); }
});

// ======================= 0.13.0, 2º commit: o painel de cobranças acompanha qualquer escritor =======================
const trocaDeDia = (p, ms) => p.evaluate((m) => { window.__agora = m; window.dispatchEvent(new Event("focus")); }, ms);   // o relógio do app é Date.now (fixado em abrir())
async function saidasAgora(p) {
  const tela = await p.innerText("#cobrancas-resumo");                 // tela e link do WhatsApp lidos ANTES de qualquer clique que releia o banco
  const href = await p.getAttribute("#cobrancas-whatsapp", "href");
  const whatsapp = decodeURIComponent(href.slice(href.indexOf("=") + 1));
  const csv = (await baixar(p, () => p.click("#cobrancas-csv"), "csv")).toString("utf8");
  await p.click("#cobrancas-pdf"); await p.waitForSelector("#previa-pdf[open]");
  const pdf = textoDoPdf(await baixar(p, () => p.click("#previa-pdf-salvar"), "pdf"));
  await p.click("#previa-pdf-fechar"); await p.waitForSelector("#previa-pdf", { state: "detached" });
  return { tela, csv, whatsapp, pdf };
}
// Tela = WhatsApp = CSV = PDF = o que o banco diz agora (conta pelo registro). Devolve as linhas da tela para o teste conferir também números escritos à mão.
async function todasIguais(p, agora, quando) {
  const itens = await p.evaluate(() => Armazenamento.listarItens());
  const s = await saidasAgora(p);
  for (const r of Rot.ROTULOS) for (const saida of r.saidas) {
    const l = Rot.linhas(itens, agora, saida).find((x) => x.rotulo === r.rotulo);
    assert.deepEqual(achados(s[saida], l.nome), [l.valor], quando + ": " + r.rotulo + " em " + saida + ": " + s[saida].slice(0, 160));
  }
  return Object.fromEntries(Rot.linhas(itens, agora, "tela").map((x) => [x.rotulo, x.valor]));
}
const salvou = (p) => p.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
const esperarTela = (p, texto) => p.waitForFunction((x) => document.getElementById("cobrancas-resumo").innerText.includes(x), texto, { timeout: 3000 }).catch(() => {});

test("A1: o painel de cobranças e o link do WhatsApp acompanham apagar item, salvar item, adicionar cobrança, outra aba gravando e Apagar tudo: tela = WhatsApp = CSV = PDF = banco", async () => {
  const { ctx, p } = await abrir();
  try {
    await p.evaluate(() => document.dispatchEvent(new CustomEvent("dados-mudaram"))); await p.waitForSelector("#lista-itens .item");   // a lista de itens da tela principal se refaz com o que foi semeado
    let v = await todasIguais(p, AGORA, "início");
    assert.deepEqual(v, { "rotulo.total": 255050, "rotulo.pago": 80000, "rotulo.a-receber": 175050, "rotulo.vencido": 30000, "rotulo.registros": 4 });
    // apagar um item pela lista de itens
    await p.click('#lista-itens .item:has-text("Conserto do portão") >> text=Apagar'); await p.click("[id^=apagar-de-vez]");
    await esperarTela(p, "2.250,50");
    v = await todasIguais(p, AGORA, "depois de apagar um item");
    assert.deepEqual([v["rotulo.total"], v["rotulo.vencido"], v["rotulo.registros"]], [225050, 0, 3]);
    // salvar item: o texto novo chega à lista de cobranças
    await p.click('#lista-itens .item:has-text("Mensalidade de janeiro") >> text=Editar'); await p.waitForFunction(() => document.getElementById("modo-item").textContent === "Editando um item"); await p.fill("#item-texto", "Mensalidade de janeiro (revisada)"); await p.click("#salvar-item"); await salvou(p);
    await p.waitForFunction(() => document.getElementById("cobrancas-lista").innerText.includes("(revisada)"), null, { timeout: 3000 });
    v = await todasIguais(p, AGORA, "depois de salvar o item");
    assert.equal(v["rotulo.total"], 225050);
    // adicionar cobrança pelo painel
    await p.fill("#cobranca-descricao", "Nova do painel"); await p.fill("#cobranca-valor", "100,00"); await p.click("#cobranca-adicionar");
    await esperarTela(p, "2.350,50");
    v = await todasIguais(p, AGORA, "depois de adicionar");
    assert.deepEqual([v["rotulo.total"], v["rotulo.a-receber"], v["rotulo.registros"]], [235050, 155050, 4]);
    // outra aba grava (o painel desta aba não é tocado): chega pelo canal entre abas
    const B = await ctx.newPage(); await B.goto(site.url); await B.waitForSelector('html[data-pronto="1"]');
    await B.evaluate(async () => { await Armazenamento.salvarItem({ texto: "Da outra aba", valor: 5000, situacao: "aberto" }, { esperado: null }); document.dispatchEvent(new CustomEvent("dados-gravados")); });
    await esperarTela(p, "2.400,50");
    v = await todasIguais(p, AGORA, "depois da outra aba gravar");
    assert.deepEqual([v["rotulo.total"], v["rotulo.a-receber"], v["rotulo.registros"]], [240050, 160050, 5]);
    assert.ok((await p.innerText("#cobrancas-lista")).includes("Da outra aba"));
    // outra aba apaga tudo pelo banco, avisando só pelo canal
    await B.evaluate(async () => { const l = await Armazenamento.listarItens(); await Armazenamento.apagarTudo({ esperado: (await Armazenamento.contarTudo()).assinatura }); document.dispatchEvent(new CustomEvent("dados-gravados")); });
    await esperarTela(p, "Total: R$ 0,00");
    v = await todasIguais(p, AGORA, "depois da outra aba apagar tudo");
    assert.deepEqual(Object.values(v), [0, 0, 0, 0, 0]);
    assert.equal(await p.isVisible("#cobrancas-vazio"), true);
    assert.deepEqual(p.problemas, []);
    // Apagar tudo desta aba, com itens de novo
    await p.fill("#cobranca-descricao", "De novo"); await p.fill("#cobranca-valor", "7,50"); await p.click("#cobranca-adicionar");
    await esperarTela(p, "7,50");
    await p.click("#btn-apagar-tudo"); await p.fill("[id^=apagar-digitar]", "APAGAR"); await p.click("[id^=apagar-de-vez]");
    await esperarTela(p, "Total: R$ 0,00");
    v = await todasIguais(p, AGORA, "depois de Apagar tudo");
    assert.deepEqual(Object.values(v), [0, 0, 0, 0, 0]);
    assert.deepEqual(p.problemas, []);
  } finally { await ctx.close(); }
});

test("A1: na virada do dia (e do ano) o Vencido muda na tela, no link do WhatsApp, no CSV e no PDF ao mesmo tempo, sem recarregar", async () => {
  const { ctx, p } = await abrir();
  try {
    await todasIguais(p, AGORA, "antes");
    for (const [quando, ms, vencido] of [["no dia do vencimento (10/01/2027, 23h59)", new Date(2027, 0, 10, 23, 59).getTime(), 30000], ["no dia seguinte (11/01/2027, 0h01)", new Date(2027, 0, 11, 0, 1).getTime(), 155050]]) {
      await trocaDeDia(p, ms);
      await esperarTela(p, vencido === 30000 ? "Vencido: R$ 300,00" : "Vencido: R$ 1.550,50");
      const v = await todasIguais(p, ms, quando);
      assert.equal(v["rotulo.vencido"], vencido, quando);
    }
    assert.ok(/Vencido: R\$\s*1\.550,50/.test(limpo(await p.innerText("#cobrancas-resumo"))));
    assert.deepEqual(p.problemas, []);
  } finally { await ctx.close(); }
});

test("M3: tela e CSV conferem registro a registro (descrição, valor, situação, vencimento), o cancelado vem marcado e fora da soma, e a nota explica o cancelado", async () => {
  const { ctx, p } = await abrir();
  try {
    const csv = (await baixar(p, () => p.click("#cobrancas-csv"), "csv")).toString("utf8");
    const linhasCsv = limpo(csv).split("\r\n").slice(1).filter(Boolean).map((l) => l.split(";")).filter((c) => c.length === 4).map((c) => [c[0].replace(/^"|"$/g, ""), c[1], c[2].replace(/^"|"$/g, ""), c[3]]);
    assert.deepEqual(linhasCsv, cenario.linhas);
    const cartoes = await p.$$eval("#cobrancas-lista li", (lis) => lis.map((li) => ({ titulo: li.querySelector(".cartao-titulo").textContent, valor: li.querySelector(".cartao-num").textContent, texto: li.innerText })));
    assert.equal(cartoes.length, cenario.linhas.length);
    cenario.linhas.forEach((l, i) => {
      assert.equal(cartoes[i].titulo, l[0]);
      assert.equal(limpo(cartoes[i].valor), "R$ " + l[1]);
      assert.ok(cartoes[i].texto.includes(l[2]), l[0] + ": situação " + l[2] + " na tela");
    });
    assert.equal(await p.isVisible("#cobrancas-nota"), true, "a nota do cancelado está à vista (o innerText de elemento escondido também devolve o texto)");
    assert.equal(limpo(await p.innerText("#cobrancas-nota")), "5 cobranças; 1 cancelada não entra no total.");
    assert.match(limpo(await p.innerText("#cobrancas-resumo")), /Registros: 4/);
    const pdf = limpo(textoDoPdf(await baixar(p, async () => { await p.click("#cobrancas-pdf"); await p.waitForSelector("#previa-pdf[open]"); await p.click("#previa-pdf-salvar"); }, "pdf")));
    for (const l of cenario.linhas) { assert.ok(pdf.includes(l[0]), "PDF sem " + l[0]); assert.ok(pdf.includes("R$ " + l[1]), "PDF sem o valor de " + l[0]); }
    assert.ok(!pdf.includes("removida"));
  } finally { await ctx.close(); }
});

test("B6: ao adicionar a cobrança a confirmação aparece ao lado do botão (visível, entre o topo e a barra) e é falada; B5: \"10 20\" é recusado, junto do campo", async () => {
  const { ctx, p } = await abrir(390, 420, []);
  try {
    await p.fill("#cobranca-descricao", "Taxa de teste"); await p.fill("#cobranca-valor", "10 20"); await p.click("#cobranca-adicionar");
    await p.waitForFunction(() => document.getElementById("cobranca-erro-valor").textContent !== "");
    assert.equal(await p.getAttribute("#cobranca-valor", "aria-invalid"), "true");
    assert.equal(await p.evaluate(() => document.activeElement.id), "cobranca-valor");
    assert.deepEqual(await p.evaluate(() => Armazenamento.listarItens()), [], "nada foi gravado");
    await p.fill("#cobranca-valor", "1 020,00"); await p.click("#cobranca-adicionar");
    await p.waitForFunction(() => document.querySelectorAll("#cobrancas-lista li").length === 1);
    assert.equal((await p.evaluate(() => Armazenamento.listarItens()))[0].valor, 102000);
    const aviso = p.locator("#cobranca-adicionar + .aviso-perto");
    await aviso.waitFor({ state: "visible" });
    assert.match(await aviso.textContent(), /Cobrança adicionada\./);
    const r = await p.evaluate(() => { const a = document.querySelector("#cobranca-adicionar + .aviso-perto").getBoundingClientRect(), b = document.querySelector(".barra-fixa").getBoundingClientRect(), t = document.querySelector(".topo").getBoundingClientRect(); return { a: [a.top, a.bottom, a.right], b: b.top, t: t.bottom, w: innerWidth }; });
    assert.ok(r.a[0] >= r.t - 0.5 && r.a[1] <= r.b + 0.5 && r.a[2] <= r.w + 0.5, "a confirmação está à vista: " + JSON.stringify(r));
    await p.waitForFunction(() => document.getElementById("cobrancas-falado").textContent === "Cobrança adicionada.", null, { timeout: 3000 });   // região própria: o aviso do lembrete de backup ("Chegou 1 aviso novo") não a apaga
  } finally { await ctx.close(); }
});

test("margem: entre o último cartão e o formulário \"Descrição\" há folga (mínimo 12 px), em 320 e 390; e a barra fixa não cobre o fim da página", async () => {
  for (const [l, a] of [[320, 640], [390, 844]]) {
    const { ctx, p } = await abrir(l, a);
    try {
      const m = await p.evaluate(() => { const c = document.querySelector("#cobrancas-lista li:last-child").getBoundingClientRect(), r = document.querySelector('label[for="cobranca-descricao"]').getBoundingClientRect(); return r.top - c.bottom; });
      assert.ok(m >= 12, l + ": folga entre o último cartão e o formulário: " + m);
      // fim da rolagem: nada do conteúdo fica atrás da barra fixa
      await p.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight)); await p.waitForTimeout(100);
      const f = await p.evaluate(() => {
        const barra = document.querySelector(".barra-fixa").getBoundingClientRect();
        let fundo = 0, quem = "";
        document.querySelectorAll("body *").forEach((e) => { if (e.closest(".barra-fixa, dialog, [aria-live], [hidden], script, style")) return; const r = e.getBoundingClientRect(), cs = getComputedStyle(e); if (r.width && r.height && cs.position !== "fixed" && cs.visibility !== "hidden" && r.bottom > fundo) { fundo = r.bottom; quem = e.tagName + "#" + e.id + "." + e.className; } });
        return { fundo, barra: barra.top, quem };
      });
      assert.ok(f.fundo <= f.barra + 0.5, l + ": a barra cobre o fim da página (" + f.quem + " termina em " + f.fundo + ", a barra começa em " + f.barra + ")");
    } finally { await ctx.close(); }
  }
});

test("B2: o Exportar (sem e com senha) recusa de verdade, rodando, o banco com valor acima do teto: nenhum arquivo sai e a mensagem aparece; com o banco bom, sai", async () => {
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true });
  const p = await ctx.newPage(), baixados = [];
  p.on("download", (d) => baixados.push(d.suggestedFilename()));
  try {
    await p.goto(site.url); await p.waitForSelector('html[data-pronto="1"]');
    await p.evaluate(async (item) => {   // um item como o de uma versão antiga: direto no banco, sem passar pela validação de hoje
      const db = await new Promise((ok, nok) => { const r = indexedDB.open(Armazenamento.NOME_BANCO, 1); r.onsuccess = () => ok(r.result); r.onerror = () => nok(r.error); });
      await new Promise((ok, nok) => { const t = db.transaction("itens", "readwrite"); t.objectStore("itens").put(item); t.oncomplete = ok; t.onerror = () => nok(t.error); });
      db.close();
    }, { id: "velho", texto: "valor de uma versão antiga", valor: 100000000, criadoEm: 1700000000000, atualizadoEm: 1700000000000 });
    await p.click("#btn-exportar");
    await p.waitForFunction(() => document.getElementById("status").textContent.includes("Backup recusado"));
    assert.equal(await p.getAttribute("#status", "role"), "alert");
    assert.deepEqual(baixados, [], "sem senha: nenhum arquivo");
    await p.click("#btn-senha"); await p.fill("#senha-1", "uma-senha-boa-123"); await p.fill("#senha-2", "uma-senha-boa-123");
    await p.evaluate(() => { document.getElementById("status").textContent = ""; });
    await p.click("#btn-exportar");
    await p.waitForFunction(() => document.getElementById("status").textContent.includes("Backup recusado"), null, { timeout: 15000 });
    assert.deepEqual(baixados, [], "com senha: nenhum arquivo");
    assert.equal(await p.locator("#btn-exportar").isEnabled(), true, "o botão volta");
    await p.evaluate(async () => { await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: [{ id: "bom", texto: "valor bom", valor: 99999999, criadoEm: 1700000000000, atualizadoEm: 1700000000000 }] })); });
    await p.evaluate(() => { document.getElementById("btn-senha").click(); });   // desliga a senha
    await Promise.all([p.waitForEvent("download"), p.click("#btn-exportar")]);
    assert.equal(baixados.length, 1, "com o banco bom o arquivo sai");
  } finally { await ctx.close(); }
});

test("B3: perto do limite de itens a tela avisa e diz o que fazer; passando dele, o Exportar recusa e diz o que fazer", async () => {
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const p = await ctx.newPage();
  try {
    await p.goto(site.url); await p.waitForSelector('html[data-pronto="1"]');
    const semear = (n) => p.evaluate(async (total) => {
      const db = await new Promise((ok, nok) => { const r = indexedDB.open(Armazenamento.NOME_BANCO, 1); r.onsuccess = () => ok(r.result); r.onerror = () => nok(r.error); });
      await new Promise((ok, nok) => { const t = db.transaction("itens", "readwrite"); const s = t.objectStore("itens"); s.clear(); for (let i = 0; i < total; i++) s.put({ id: "m" + i, texto: "Item " + i, criadoEm: 1700000000000 + i, atualizadoEm: 1700000000000 + i }); t.oncomplete = ok; t.onerror = () => nok(t.error); });
      db.close();
      document.dispatchEvent(new CustomEvent("dados-mudaram"));
    }, n);
    await semear(8000); await p.waitForTimeout(500);
    assert.doesNotMatch(await p.textContent("#status-itens"), /Você tem/, "longe do limite: sem aviso");
    await semear(9100);
    await p.waitForFunction(() => document.getElementById("status-itens").textContent.includes("Você tem 9100 itens"), null, { timeout: 10000 });
    assert.match(await p.textContent("#status-itens"), /o backup aceita até 10000\. Apague os que não precisa mais/);
    await p.fill("#item-texto", "mais um"); await p.click("#salvar-item");   // 3º commit: o aviso não apaga o "Item salvo." da região falada
    await p.waitForFunction(() => document.getElementById("status-itens").textContent.includes("Você tem 9101 itens"), null, { timeout: 10000 });
    assert.match(await p.textContent("#status-itens"), /^Item salvo\. Você tem 9101 itens/);
    await semear(10001);
    await p.waitForFunction(() => document.getElementById("status-itens").textContent.includes("Você tem 10001 itens"), null, { timeout: 10000 });
    assert.doesNotMatch(await p.textContent("#status-itens"), /antes de chegar/, "acima do limite não se diz \"antes de chegar\"");
    await p.click("#btn-exportar");
    await p.waitForFunction(() => document.getElementById("status").textContent.includes("itens demais"), null, { timeout: 15000 });
    assert.match(await p.textContent("#status"), /Backup recusado: .*itens demais no backup \(limite 10000\); apague os que não precisa mais e tente de novo/);
  } finally { await ctx.close(); }
});

test("A1: leitura velha que chega atrasada não desfaz a leitura nova (a tela fica com o banco de agora)", async () => {
  const { ctx, p } = await abrir();
  try {
    await p.evaluate(() => {   // as leituras feitas enquanto `__lento` está ligado demoram 700 ms e trazem o banco de antes
      const orig = Armazenamento.listarItens;
      Armazenamento.listarItens = function () { const lento = window.__lento; return orig.apply(this, arguments).then((r) => (lento ? new Promise((ok) => setTimeout(() => ok(r), 700)) : r)); };
      window.__lento = true; document.dispatchEvent(new CustomEvent("dados-gravados")); window.__lento = false;
    });
    await p.evaluate(async () => { await Armazenamento.salvarItem({ texto: "Chegou", valor: 5000, situacao: "aberto" }, { esperado: null }); document.dispatchEvent(new CustomEvent("dados-gravados")); });
    await esperarTela(p, "2.600,50");
    await p.waitForTimeout(1200);   // a leitura velha já chegou
    assert.match(limpo(await p.innerText("#cobrancas-resumo")), /Total: R\$ 2\.600,50/);
  } finally { await ctx.close(); }
});

test("A1: sem o canal entre abas (navegador sem BroadcastChannel) o painel ainda se refaz com o que esta aba grava (`dados-gravados`)", async () => {
  const ctx = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  await ctx.addInitScript((agora) => { Date.now = () => agora; delete window.BroadcastChannel; }, AGORA);
  const p = await ctx.newPage();
  try {
    await p.goto(site.url); await p.waitForSelector('html[data-pronto="1"]');
    assert.equal(await p.evaluate(() => typeof window.BroadcastChannel), "undefined");
    await p.evaluate(async (l) => { await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l })); }, cenario.itens);
    await p.click("#demo-cobrancas"); await p.waitForSelector("#cobrancas-resumo p");
    await p.evaluate(async () => { await Armazenamento.salvarItem({ texto: "Sem canal", valor: 5000, situacao: "aberto" }, { esperado: null }); document.dispatchEvent(new CustomEvent("dados-gravados")); });
    await esperarTela(p, "2.600,50");
    assert.match(limpo(await p.innerText("#cobrancas-resumo")), /Total: R\$ 2\.600,50/);
    assert.match(limpo(decodeURIComponent(await p.getAttribute("#cobrancas-whatsapp", "href"))), /Total: R\$ 2\.600,50/);
  } finally { await ctx.close(); }
});
