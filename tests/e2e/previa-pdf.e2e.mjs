// 0.11.0 (docs/spec/0.11.0.md, CA-110-11): a prévia do PDF no Chromium de verdade.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync } from "node:fs";
import { spawnSync } from "node:child_process";
import os from "node:os";
import path from "node:path";
import { servirHospedeira as servir, abrirNavegador, TELAS } from "./ajuda.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const LONGO = "relatorio-do-mes-" + "x".repeat(103); // 120 caracteres, sem espaço

// viewer: "real" (o que o Chromium diz), true ou false (forçado antes do script da página).
async function abrir({ viewer = "real", tela = TELAS[1], tema = "claro" } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, deviceScaleFactor: 1, acceptDownloads: true });
  if (viewer !== "real") await contexto.addInitScript((v) => Object.defineProperty(Navigator.prototype, "pdfViewerEnabled", { get: () => v, configurable: true }), viewer);
  await contexto.addInitScript(() => { window.__revogadas = []; const r = URL.revokeObjectURL.bind(URL); URL.revokeObjectURL = (u) => { window.__revogadas.push(u); r(u); }; });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  if (tema === "escuro") await pagina.click("#tema-escuro");
  return { contexto, pagina, problemas };
}
const janelaAberta = (p) => p.waitForSelector("#previa-pdf[open]");

test("com pdfViewerEnabled verdadeiro: iframe com o blob, sem 'Ver o PDF'; o Chromium de verdade desenha o PDF", async () => {
  const { contexto, pagina, problemas } = await abrir();
  assert.equal(await pagina.evaluate(() => navigator.pdfViewerEnabled), true, "este Chromium tem o visualizador de PDF");
  await pagina.click("#demo-pdf"); await janelaAberta(pagina);
  const iframe = pagina.locator("#previa-pdf-iframe");
  assert.match(await iframe.getAttribute("src"), /^blob:/);
  assert.equal(await iframe.getAttribute("title"), "PDF de exemplo");
  assert.equal(await pagina.locator("#previa-pdf-ver").count(), 0);
  assert.equal(await pagina.locator("#previa-pdf[open] .previa-pdf-quadro").getAttribute("data-camada"), "iframe");
  await pagina.waitForTimeout(1200);
  assert.ok(pagina.frames().some((f) => f.url().startsWith("chrome-extension://") || f.url().startsWith("blob:")), "o visualizador carregou dentro do iframe");
  assert.equal(await pagina.evaluate(() => document.activeElement.id), "previa-pdf-salvar", "o foco começa no Salvar");
  assert.deepEqual(problemas, []);
  await contexto.close();
});

test("Salvar no aparelho baixa o PDF de exemplo: cabeçalho, xref certo e o texto 'Exemplo'", async () => {
  const { contexto, pagina, problemas } = await abrir();
  await pagina.click("#demo-pdf"); await janelaAberta(pagina);
  const [baixou] = await Promise.all([pagina.waitForEvent("download"), pagina.click("#previa-pdf-salvar")]);
  assert.equal(baixou.suggestedFilename(), "exemplo.pdf");
  const arq = path.join(mkdtempSync(path.join(os.tmpdir(), "previa-pdf-")), "exemplo.pdf");
  await baixou.saveAs(arq);
  const txt = readFileSync(arq, "latin1");
  assert.match(txt, /^%PDF-1\.4\n/); assert.match(txt, /%%EOF\n$/);
  const inicio = Number(/startxref\n(\d+)\n/.exec(txt)[1]);
  assert.match(txt.slice(inicio), /^xref\n0 6\n/);
  const entradas = [...txt.slice(inicio).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => Number(m[1]));
  assert.equal(entradas.length, 5);
  entradas.forEach((pos, i) => assert.match(txt.slice(pos), new RegExp("^" + (i + 1) + " 0 obj\\n")));
  const lido = spawnSync("pdftotext", [arq, "-"], { encoding: "utf8" });
  if (!lido.error) assert.match(lido.stdout, /Exemplo/);
  assert.deepEqual(problemas, []);
  await contexto.close();
});

test("forçado falso e sem renderizador: 'Ver o PDF' e aviso, nada de iframe; o toque abre o PDF em outra aba", async () => {
  const { contexto, pagina, problemas } = await abrir({ viewer: false });
  await pagina.click("#demo-pdf"); await janelaAberta(pagina);
  assert.equal(await pagina.locator("#previa-pdf-iframe").count(), 0);
  const ver = pagina.locator("#previa-pdf-ver");
  assert.equal(await ver.getAttribute("rel"), "noopener"); assert.equal(await ver.getAttribute("target"), "_blank");
  assert.match(await pagina.locator("#previa-pdf-fora").innerText(), /Neste aparelho a prévia abre em outra aba\./);
  const [aba] = await Promise.all([contexto.waitForEvent("page"), ver.click()]);
  await aba.waitForLoadState();
  assert.match(aba.url(), /^blob:/);
  assert.equal(await aba.evaluate(() => window.opener), null, "noopener: a aba nova não alcança o app");
  await contexto.close();
  assert.deepEqual(problemas, []);
});

test("com renderizador registrado: ele recebe o blob e o contêiner; se lançar, cai para 'Ver o PDF'", async () => {
  const { contexto, pagina, problemas } = await abrir({ viewer: false });
  await pagina.evaluate(() => { PreviaPdf.usarRenderizador(async (blob, c) => { window.__recebido = { tipo: blob.type, tamanho: blob.size }; const p = document.createElement("p"); p.textContent = "pagina 1 desenhada"; c.appendChild(p); }); });
  await pagina.click("#demo-pdf"); await janelaAberta(pagina);
  assert.equal(await pagina.locator("#previa-pdf-iframe").count(), 0); assert.equal(await pagina.locator("#previa-pdf-ver").count(), 0);
  assert.match(await pagina.locator(".previa-pdf-paginas").innerText(), /pagina 1 desenhada/);
  assert.equal((await pagina.evaluate(() => window.__recebido)).tipo, "application/pdf");
  await pagina.keyboard.press("Escape");
  await pagina.evaluate(() => { PreviaPdf.usarRenderizador(async () => { throw new Error("pdf.js indisponível"); }); });
  await pagina.click("#demo-pdf"); await pagina.waitForSelector("#previa-pdf-ver");
  assert.equal(await pagina.locator(".previa-pdf-paginas").count(), 0);
  assert.equal(await pagina.locator("#previa-pdf-iframe").count(), 0);
  assert.deepEqual(problemas, []);
  await contexto.close();
});

test("Esc fecha e devolve o foco ao botão; o blob é revogado; Voltar também fecha; segunda chamada deixa uma janela só", async () => {
  const { contexto, pagina, problemas } = await abrir({ viewer: false });
  await pagina.focus("#demo-pdf"); await pagina.keyboard.press("Enter"); await janelaAberta(pagina);
  const url = await pagina.locator("#previa-pdf-ver").getAttribute("href");
  await pagina.keyboard.press("Escape");
  await pagina.waitForSelector("#previa-pdf", { state: "detached" });
  assert.equal(await pagina.evaluate(() => document.activeElement.id), "demo-pdf");
  assert.deepEqual(await pagina.evaluate(() => window.__revogadas), [url]);
  // Voltar do navegador
  await pagina.click("#demo-pdf"); await janelaAberta(pagina);
  await pagina.goBack().catch(() => {});
  await pagina.waitForSelector("#previa-pdf", { state: "detached" });
  assert.equal((await pagina.evaluate(() => window.__revogadas)).length, 2);
  // chamada dupla
  await pagina.evaluate(() => { const b = new Blob(["%PDF-1.4"], { type: "application/pdf" }); PreviaPdf.abrir({ blob: b, nome: "um" }); PreviaPdf.abrir({ blob: b, nome: "dois" }); });
  assert.equal(await pagina.locator("dialog#previa-pdf").count(), 1);
  assert.equal((await pagina.evaluate(() => window.__revogadas)).length, 3);
  assert.equal(await pagina.locator("#previa-pdf-salvar").getAttribute("download"), "dois.pdf");
  await pagina.click("#previa-pdf-fechar");   // o botão Fechar
  await pagina.waitForSelector("#previa-pdf", { state: "detached" });
  assert.equal((await pagina.evaluate(() => window.__revogadas)).length, 4);
  assert.deepEqual(problemas, []);
  await contexto.close();
});

test("foco preso: Tab e Shift+Tab giram dentro da janela", async () => {
  const { contexto, pagina } = await abrir({ viewer: false });
  await pagina.click("#demo-pdf"); await janelaAberta(pagina);
  const dentro = () => pagina.evaluate(() => !!document.activeElement.closest("#previa-pdf"));
  for (let i = 0; i < 7; i++) { await pagina.keyboard.press("Tab"); assert.equal(await dentro(), true, "Tab " + i); }
  for (let i = 0; i < 7; i++) { await pagina.keyboard.press("Shift+Tab"); assert.equal(await dentro(), true, "Shift+Tab " + i); }
  await pagina.focus("#previa-pdf-fechar"); await pagina.keyboard.press("Shift+Tab");
  assert.equal(await pagina.evaluate(() => document.activeElement.id), "previa-pdf-ver", "do primeiro volta ao último (Salvar, Ver o PDF)");
  await pagina.keyboard.press("Tab");
  assert.equal(await pagina.evaluate(() => document.activeElement.id), "previa-pdf-fechar");
  await contexto.close();
});

test("gerarEPrevia: botão desabilitado durante a geração (sem envio duplo); erro de geração mostra a mensagem junto do botão", async () => {
  const { contexto, pagina, problemas } = await abrir({ viewer: false });
  await pagina.evaluate(() => { const b = document.createElement("button"); b.type = "button"; b.id = "meu-pdf"; b.className = "btn"; b.innerHTML = '<svg id="ic" width="16" height="16" aria-hidden="true"></svg><span data-t="padrao.pdf">Baixar relatório</span>'; document.getElementById("demo-pdf").parentNode.appendChild(b); window.__n = 0; b.addEventListener("click", () => { PreviaPdf.gerarEPrevia(b, () => { window.__n++; return new Promise((r) => { window.__soltar = r; }); }, { nome: "rel" }); }); });
  await pagina.click("#meu-pdf");
  assert.equal(await pagina.locator("#meu-pdf").isDisabled(), true);
  assert.equal(await pagina.locator("#meu-pdf").getAttribute("aria-busy"), "true");
  assert.equal(await pagina.evaluate(() => document.activeElement.id), "meu-pdf", "o botão ocupado não perde o foco");
  await pagina.locator("#meu-pdf").dispatchEvent("click");
  assert.equal(await pagina.evaluate(() => window.__n), 1, "o segundo toque não gera de novo");
  await pagina.evaluate(() => window.__soltar(new Blob(["%PDF-1.4"], { type: "application/pdf" })));
  await janelaAberta(pagina);
  assert.equal(await pagina.locator("#meu-pdf").isDisabled(), false); assert.equal(await pagina.locator("#meu-pdf").innerText(), "Baixar relatório");
  assert.equal(await pagina.locator("#meu-pdf svg#ic").count(), 1, "o ícone voltou"); assert.equal(await pagina.locator('#meu-pdf span[data-t="padrao.pdf"]').count(), 1, "o data-t voltou");
  await pagina.keyboard.press("Escape");
  await pagina.waitForSelector("#previa-pdf", { state: "detached" });
  assert.equal(await pagina.evaluate(() => document.activeElement.id), "meu-pdf");
  // falha na geração
  await pagina.evaluate(() => { const b = document.getElementById("meu-pdf"); const novo = b.cloneNode(true); b.replaceWith(novo); novo.id = "meu-pdf"; novo.addEventListener("click", () => { PreviaPdf.gerarEPrevia(novo, async () => { throw new Error("falhou"); }); }); });
  await pagina.click("#meu-pdf");
  const aviso = pagina.locator("#meu-pdf + .aviso-perto");
  await aviso.waitFor();
  assert.equal(await aviso.getAttribute("data-tipo"), "erro");
  assert.match(await aviso.innerText(), /Não foi possível gerar o PDF/);
  assert.equal(await aviso.isVisible(), true);
  await pagina.waitForFunction(() => /Não foi possível gerar o PDF/.test(document.getElementById("alerta-falado").textContent));
  assert.equal(await pagina.locator("#meu-pdf").isDisabled(), false);
  assert.equal(await pagina.evaluate(() => document.activeElement.id), "meu-pdf", "falhou: o foco continua no botão");
  assert.equal(await pagina.locator("#meu-pdf svg#ic").count(), 1, "falhou: o ícone voltou");
  const escondeu = await pagina.evaluate(() => { const b = document.getElementById("meu-pdf"); PreviaPdf.gerarEPrevia(b, () => new Promise(() => {}), { limite: 50 }); return document.querySelector("#meu-pdf + .aviso-perto").hidden; });
  assert.equal(escondeu, true, "o erro antigo some ao recomeçar (M2)");
  await pagina.waitForFunction(() => document.getElementById("meu-pdf").getAttribute("aria-busy") === null);
  assert.equal(await pagina.locator("#previa-pdf").count(), 0);
  assert.deepEqual(problemas, []);
  await contexto.close();
});

// Medidas: sem rolagem horizontal, janela dentro da tela, alvos de 44 px, sem erro de console; título e nome de 120 caracteres sem espaço.
for (const tela of TELAS) for (const tema of ["claro", "escuro"]) for (const viewer of [true, false]) {
  test(`medidas ${tela.nome}, tema ${tema}, ${viewer ? "iframe" : "sem prévia"}`, async () => {
    const { contexto, pagina, problemas } = await abrir({ viewer, tela, tema });
    await pagina.evaluate((longo) => { const b = new Blob(["%PDF-1.4"], { type: "application/pdf" }); PreviaPdf.abrir({ blob: b, nome: longo, titulo: longo, compartilhar: null }); }, LONGO);
    await janelaAberta(pagina);
    if (viewer) await pagina.waitForTimeout(300);
    const m = await pagina.evaluate(() => {
      const d = document.getElementById("previa-pdf"), r = d.getBoundingClientRect();
      const filhos = [...d.querySelectorAll("button, a[href], p, h2, iframe")].map((e) => { const b = e.getBoundingClientRect(); return { id: e.id || e.tagName, esq: b.left, dir: b.right, w: b.width, h: b.height, alvo: e.matches("button, a[href]") }; });
      return { docW: document.documentElement.scrollWidth, innerW: innerWidth, dlgScrollW: d.scrollWidth, dlgClientW: d.clientWidth, esq: r.left, dir: r.right, topo: r.top, base: r.bottom, innerH: innerHeight, filhos };
    });
    assert.ok(m.docW <= m.innerW, "rolagem horizontal da página: " + m.docW + " > " + m.innerW);
    assert.ok(m.dlgScrollW <= m.dlgClientW, "rolagem horizontal da janela");
    assert.ok(m.esq >= -0.5 && m.dir <= m.innerW + 0.5, "janela fora da tela na horizontal");
    assert.ok(m.topo >= -0.5 && m.base <= m.innerH + 0.5, "janela fora da tela na vertical");
    for (const f of m.filhos) {
      assert.ok(f.esq >= m.esq - 0.5 && f.dir <= m.dir + 0.5, f.id + " estoura a janela");
      if (f.alvo) assert.ok(f.h >= 44 && f.w >= 44, `${f.id} menor que 44 px: ${f.w}x${f.h}`);
    }
    // o Salvar e o Fechar ficam ao alcance (a janela rola por dentro em tela baixa)
    await pagina.locator("#previa-pdf-salvar").scrollIntoViewIfNeeded();
    const sv = await pagina.locator("#previa-pdf-salvar").boundingBox();
    assert.ok(sv.y >= 0 && sv.y + sv.height <= tela.altura + 0.5, "Salvar fora da tela");
    assert.deepEqual(problemas, []);
    await contexto.close();
  });
}

// M4: telas baixas (celular deitado, teclado aberto, zoom enorme): título e Fechar sempre à vista (topo fixo) e Salvar dentro da tela, sem rolar a janela.
for (const [largura, altura] of [[844, 390], [640, 400], [160, 320]]) for (const viewer of [true, false]) {
  test(`tela baixa ${largura}x${altura}, ${viewer ? "iframe" : "sem prévia"}: título e Fechar à vista, Salvar dentro da tela, foco inicial sem esconder o topo`, async () => {
    const { contexto, pagina, problemas } = await abrir({ viewer, tela: { nome: "baixa", largura, altura } });
    await pagina.evaluate(() => { const c = URL.createObjectURL.bind(URL); URL.createObjectURL = (b) => { window.__ultimo = b; return c(b); }; });
    await pagina.click("#demo-pdf"); await janelaAberta(pagina); await pagina.keyboard.press("Escape"); await pagina.waitForSelector("#previa-pdf", { state: "detached" });
    await pagina.evaluate((longo) => { PreviaPdf.abrir({ blob: window.__ultimo, nome: longo, titulo: longo }); }, LONGO);   // o PDF de exemplo, com título de 120 caracteres
    await janelaAberta(pagina); await pagina.waitForTimeout(400);
    const dentro = async (sel, rotulo) => { const b = await pagina.locator(sel).boundingBox(); assert.ok(b.y >= 0 && b.y + b.height <= altura + 0.5 && b.x >= -0.5 && b.x + b.width <= largura + 0.5, `${rotulo} fora da tela: ${JSON.stringify(b)}`); return b; };
    await dentro("#previa-pdf-titulo", "título"); await dentro("#previa-pdf-fechar", "Fechar"); await dentro("#previa-pdf-salvar", "Salvar");
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "previa-pdf-salvar");
    // rolando a janela até o fim e voltando ao começo, o topo e as ações continuam à vista
    for (const y of [99999, 0]) { await pagina.evaluate((y) => { document.getElementById("previa-pdf").scrollTop = y; }, y); await dentro("#previa-pdf-titulo", "título"); await dentro("#previa-pdf-fechar", "Fechar"); await dentro("#previa-pdf-salvar", "Salvar"); }
    if (!viewer) await dentro("#previa-pdf-ver", "Ver o PDF");
    assert.equal(await pagina.evaluate(() => { const d = document.getElementById("previa-pdf"); return d.scrollWidth <= d.clientWidth; }), true, "sem rolagem horizontal na janela");
    assert.deepEqual(problemas, []);
    await contexto.close();
  });
}
