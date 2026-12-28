// T-7 (CA-11, CA-13): dossiê em PDF no navegador de verdade. Plano grátis só vê o convite; plano pago vê a prévia (as páginas desenhadas onde o navegador não mostra PDF, como no Android)
// e o PDF baixado tem exatamente as linhas da prévia (lido de volta pelo leitor do molde). Texto difícil semeado: nome de 40 letras largas, protocolo de 60 caracteres, tudo hostil.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";
import { itensDoPdf, textoDoPdf } from "../apoio/pdf-simples.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const W40 = "W".repeat(40), PROTOCOLO60 = "PROTOCOLOWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWWW12".slice(0, 60);
const HOSTIL = "<img src=x onerror=window.__pwn=1> (parênteses) \\ barra =cmd|' /c calc'!A0 \u{1F600} 漢字";

async function abrir({ largura = 390, altura = 844, tema = "claro", plano = "pago", semVisualizador = true } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, acceptDownloads: true, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR" });
  await contexto.addInitScript((t) => { try { if (!localStorage.getItem("familia:tema")) localStorage.setItem("familia:tema", t); } catch (e) {} }, tema);
  if (semVisualizador) await contexto.addInitScript(() => { Object.defineProperty(navigator, "pdfViewerEnabled", { get: () => false }); });   // como o Chrome e a WebView do Android: a prévia desenha as páginas
  const pagina = await contexto.newPage(), problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  await pagina.evaluate((p) => { AppMolde.plano = p; }, plano);
  return { contexto, pagina, problemas };
}
async function ir(pagina, hash) {
  await pagina.evaluate((h) => { location.hash = h; }, hash);
  await pagina.waitForFunction((h) => location.hash === h && document.documentElement.getAttribute("data-pronto") === "1", hash);
  await pagina.waitForFunction(() => document.querySelector("#tela").children.length > 0);
}
const semear = (pagina, fn, arg) => pagina.evaluate(`(async () => { const arg = ${JSON.stringify(arg ?? null)}; ${fn} })()`);
async function dados(pagina, { n = 2 } = {}) {
  const id = await semear(pagina, "return (await Dados.criarItem(arg, { plano: 'pago' })).id;", { tipo: "compra", texto: "Geladeira " + W40, loja: HOSTIL, dataCompra: "2027-03-08", dataRecebimento: "2027-03-10", duravel: true, valor: 349990, nota: "Linha 1\nLinha 2 " + HOSTIL });
  await semear(pagina, "await Dados.criarGarantia(arg.id, { tipo: 'contratual', inicio: '2027-03-10', meses: 12, quem: arg.q });", { id, q: "Fabricante " + HOSTIL });
  await semear(pagina, `const u = new Uint8Array(40); u.set(new TextEncoder().encode("%PDF-1.4\\n")); await Dados.criarComprovante({ itemId: arg, tipo: "application/pdf", nome: "nota-fiscal-" + "W".repeat(30) + ".pdf", conteudo: u });`, id);
  for (let i = 1; i <= n; i++) await semear(pagina, "await Dados.criarChamado(arg);", { itemId: i === 1 ? id : undefined, empresa: W40, protocolo: PROTOCOLO60, canal: "telefone", com: "Maria " + HOSTIL, disse: "Contato " + i + " " + HOSTIL + "\nsegunda linha", orientacao: "Guardar", prazo: "2027-04-01", instante: new Date(2027, 2, 12, 9, i).getTime() });
  return id;
}
// Linhas da prévia desenhada, por página, na ordem.
const linhasDaPrevia = (pagina) => pagina.evaluate(() => [...document.querySelectorAll("#previa-pdf .dossie-pagina")].map((p) => [...p.querySelectorAll(".dossie-linha")].map((l) => l.textContent)));
async function salvar(pagina) {
  const [dl] = await Promise.all([pagina.waitForEvent("download"), pagina.click("#previa-pdf-salvar")]);
  return { bytes: readFileSync(await dl.path()), nome: dl.suggestedFilename() };
}
const igualPrevia = (previa, bytes) => {
  const lido = itensDoPdf(bytes);
  assert.deepEqual(lido.paginas.map((p) => p.itens.map((i) => i.texto)), previa, "o PDF tem exatamente as linhas da prévia, página por página");
};

test("CA-11: no plano grátis o botão do dossiê só mostra o convite, sem preço, e nada do dossiê é baixado nem aberto (item e chamados)", async () => {
  const { contexto, pagina, problemas } = await abrir({ plano: "gratis" });
  try {
    const id = await dados(pagina);
    const baixou = []; pagina.on("request", (r) => { if (/dossie/.test(r.url())) baixou.push(r.url()); });
    for (const [hash, rotulo] of [["#/item/" + id, /Dossiê do item em PDF/], ["#/chamados", /Dossiê dos chamados da lista em PDF/]]) {
      await ir(pagina, hash);
      const b = pagina.locator('[data-acao="dossie"]');
      assert.match(await b.innerText(), rotulo);
      await b.click();
      await pagina.waitForSelector(".aviso-perto");
      const aviso = await pagina.innerText(".aviso-perto");
      assert.match(aviso, /plano pago/); assert.doesNotMatch(aviso, /R\$|\d+,\d{2}|por mês|por ano/i);
      assert.equal(await pagina.locator("#previa-pdf").count(), 0);
    }
    assert.deepEqual(baixou, [], "nada do dossiê baixou no grátis");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-11 e CA-13: plano pago, dossiê do item: a prévia mostra as páginas, o PDF baixado tem exatamente as linhas dela e os dados da tela (valor, datas, garantia, comprovante, chamados); texto hostil vira texto, sem HTML nem fórmula", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    const id = await dados(pagina);
    await ir(pagina, "#/item/" + id);
    const naTela = await pagina.innerText("#tela");
    await pagina.click('[data-acao="dossie"]');
    await pagina.waitForSelector("#previa-pdf .dossie-pagina");
    assert.equal(await pagina.locator("#previa-pdf iframe").count(), 0);
    const previa = await linhasDaPrevia(pagina);
    assert.ok(previa.length >= 1);
    const { bytes, nome } = await salvar(pagina);
    igualPrevia(previa, bytes);
    assert.match(nome, /^dossie-Geladeira W+\.pdf$/);
    const t = textoDoPdf(bytes), junto = previa.flat().join("\n");
    for (const dado of ["R$\u00a03.499,90", "08/03/2027", "10/03/2027", "Garantia legal: de 10/03/2027 até 08/06/2027", "Garantia contratual: de 10/03/2027 até 10/03/2028", PROTOCOLO60, "nota-fiscal-" + "W".repeat(30) + ".pdf", "Rascunho: não é aconselhamento jurídico"]) assert.ok(junto.replace(/\n/g, "").includes(dado.replace(/\n/g, "")), "falta no PDF: " + dado);
    assert.match(junto, /\[emoji\]/); assert.match(junto, /\[\?\]/);
    assert.ok(/R\$\s*3\.499,90/.test(naTela) && /R\$\s*3\.499,90/.test(junto), "o valor é o mesmo na tela e no PDF");
    assert.ok(/08\/06\/2027/.test(naTela) && /08\/06\/2027/.test(t), "a garantia legal é a mesma na tela e no PDF");
    assert.equal(await pagina.evaluate(() => window.__pwn), undefined, "nada executou");
    assert.equal(await pagina.locator("#previa-pdf img").count(), 0);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-11: dossiê dos chamados da lista: a busca escolhe quais entram; os avulsos entram como 'Avulso'; PDF = prévia", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    const id = await dados(pagina, { n: 3 });
    await semear(pagina, "await Dados.criarChamado(arg);", { disse: "Chamado único avulso do vizinho", empresa: "Outra empresa", instante: new Date(2027, 2, 13, 9, 0).getTime() });
    await ir(pagina, "#/chamados");
    await pagina.fill("#f-busca", "vizinho");
    await pagina.waitForFunction(() => document.querySelectorAll("#lista-chamados > li").length === 1);
    await pagina.click('[data-acao="dossie"]');
    await pagina.waitForSelector("#previa-pdf .dossie-pagina");
    const previa = await linhasDaPrevia(pagina), junto = previa.flat().join("\n");
    assert.match(junto, /Dossiê de chamados/); assert.match(junto, /vizinho/); assert.match(junto, /Item: Avulso/); assert.doesNotMatch(junto, /Contato 1/);
    igualPrevia(previa, (await salvar(pagina)).bytes);
    await pagina.click("#previa-pdf-fechar");
    await pagina.fill("#f-busca", "");
    await pagina.waitForFunction(() => document.querySelectorAll("#lista-chamados > li").length === 4);
    await pagina.click('[data-acao="dossie"]');
    await pagina.waitForSelector("#previa-pdf .dossie-pagina");
    const todos = (await linhasDaPrevia(pagina)).flat().join("\n");
    assert.match(todos, /Contato 1/); assert.match(todos, /Contato 3/); assert.match(todos, /vizinho/); assert.match(todos, /Item: Geladeira/);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

for (const largura of [320, 390]) for (const tema of ["claro", "escuro"]) {
  test(`[${largura}/${tema}] a prévia do dossiê com nome de 40 letras largas, protocolo de 60 caracteres e texto hostil cabe: sem rolagem lateral, cada linha dentro da janela, botões de 44 px, sem erro de console`, async () => {
    const { contexto, pagina, problemas } = await abrir({ largura, altura: 640, tema });
    try {
      const id = await dados(pagina, { n: 4 });
      await ir(pagina, "#/item/" + id);
      await pagina.click('[data-acao="dossie"]');
      await pagina.waitForSelector("#previa-pdf .dossie-pagina");
      const r = await pagina.evaluate(() => {
        const d = document.getElementById("previa-pdf").getBoundingClientRect(), fora = [];
        for (const l of document.querySelectorAll("#previa-pdf .dossie-linha")) { const b = l.getBoundingClientRect(); if (b.right > d.right + 0.5 || l.scrollWidth > l.clientWidth + 1) fora.push(l.textContent.slice(0, 30)); }
        return { sw: document.documentElement.scrollWidth, w: innerWidth, fora, alvos: [...document.querySelectorAll("#previa-pdf a.btn, #previa-pdf button")].map((e) => e.getBoundingClientRect().height) };
      });
      assert.ok(r.sw <= r.w, "rolagem lateral " + JSON.stringify(r));
      assert.deepEqual(r.fora, []);
      assert.ok(r.alvos.every((h) => h >= 44), "alvos " + r.alvos);
      const m = await medirLayout(pagina);
      assert.deepEqual([m.sw <= m.w, m.fora], [true, []], JSON.stringify(m));
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

test("com o visualizador de PDF do navegador (computador) a prévia é o próprio PDF no quadro, e o arquivo salvo é o mesmo que a prévia mostrou", async () => {
  const { contexto, pagina, problemas } = await abrir({ semVisualizador: false });
  try {
    await pagina.addInitScript(() => { Object.defineProperty(navigator, "pdfViewerEnabled", { get: () => true }); });
    await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]'); await pagina.evaluate(() => { AppMolde.plano = "pago"; });
    const id = await dados(pagina);
    await ir(pagina, "#/item/" + id);
    await pagina.click('[data-acao="dossie"]');
    await pagina.waitForSelector("#previa-pdf-iframe");
    const urlDoQuadro = await pagina.getAttribute("#previa-pdf-iframe", "src"), urlDoSalvar = await pagina.getAttribute("#previa-pdf-salvar", "href");
    assert.equal(urlDoQuadro, urlDoSalvar, "o quadro e o Salvar usam o mesmo arquivo");
    assert.ok(itensDoPdf((await salvar(pagina)).bytes).paginas.length >= 1);
    assert.deepEqual(problemas.filter((p) => !/Failed to load resource|net::ERR/.test(p)), []);
  } finally { await contexto.close(); }
});
