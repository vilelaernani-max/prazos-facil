// 0.12.0, 3º commit: o lembrete acompanha os dados (A1), 'Fazer backup agora' não mexe na rota nem na Guarda (A2), peça que não responde (A3),
// 'Fazer backup agora' é o botão cheio (A5) e registro velho da peça (X2). Tudo pelos botões de verdade, sem disparar evento à mão.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servirHospedeira as servir, abrirNavegador, TELAS } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const PREFIXO = /PREFIXO_APP = "([^"]+)"/.exec(readFileSync(path.resolve(AQUI, "../../src/versao.js"), "utf8"))[1];
const UB = PREFIXO + ":backup:ultimo";
const VALIDO = readFileSync(path.resolve(AQUI, "../fixtures/copia-0.12.0.json"), "utf8");
const LEMBRETE = "section[aria-labelledby=faixa-t-backup]";
const antigo = (dias) => dias;   // o instante é medido no relógio da própria página (relógio-livre: é o que o app usa)
const itens = (textos) => textos.map((texto, i) => ({ id: "s" + String(i + 1).padStart(3, "0"), texto, criadoEm: 1700000000000 + i, atualizadoEm: 1700000000000 + i }));

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

// Semeia (direto no banco, sem evento) e recarrega: o app abre com os dados já lá.
async function abrir(tela, { contexto, lista, init, semSw = true } = {}) {
  contexto = contexto || await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, acceptDownloads: true, serviceWorkers: semSw ? "block" : "allow" });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  if (lista || init) {
    await pagina.evaluate(async ([l, i, k]) => { if (l) await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l })); if (i) localStorage.setItem(k, String(Date.now() - i * 864e5)); }, [lista || null, init || null, UB]);   // relógio-livre: o instante é medido no relógio da própria página
    await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]');
  }
  return { contexto, pagina, problemas };
}
const faixa = (pagina) => pagina.evaluate((sel) => { const s = document.querySelector(sel); return s && !s.hidden && s.checkVisibility() ? s.innerText : null; }, LEMBRETE);
const aparece = (pagina) => pagina.waitForFunction((sel) => { const s = document.querySelector(sel); return s && !s.hidden && s.checkVisibility(); }, LEMBRETE);
const some = (pagina) => pagina.waitForFunction((sel) => { const s = document.querySelector(sel); return !s || s.hidden || !s.checkVisibility(); }, LEMBRETE);
const status = (pagina) => pagina.evaluate(() => document.getElementById("status").textContent);
const esperarStatus = (pagina, re) => pagina.waitForFunction((r) => new RegExp(r).test(document.getElementById("status").textContent), re.source, { timeout: 15000 });
const apagarTudo = async (pagina) => { await pagina.click("#btn-apagar-tudo"); await pagina.fill("[id^=apagar-digitar]", "APAGAR"); await pagina.click("[id^=apagar-de-vez]"); await pagina.waitForFunction(() => document.getElementById("status-itens").textContent.startsWith("Tudo apagado")); };

test("A1: salvar o primeiro item faz a faixa aparecer (com o último backup velho); Apagar tudo a faz sumir; apagar o último item idem", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], { init: antigo(30) });
  try {
    await pagina.waitForTimeout(300);
    assert.equal(await faixa(pagina), null, "aparelho sem item: sem faixa");
    await pagina.fill("#item-texto", "Primeiro item");
    await pagina.click("#salvar-item");
    await aparece(pagina);
    assert.match(await faixa(pagina), /Último backup: há 30 dias\./);
    await apagarTudo(pagina);
    await some(pagina);
    await pagina.fill("#item-texto", "Outro item");
    await pagina.click("#salvar-item");
    await aparece(pagina);
    await pagina.click("#lista-itens .btn.perigo");
    await pagina.click("[id^=apagar-de-vez]");
    await some(pagina);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("A1: o evento 'dados-gravados' não é o 'dados-mudaram': com um item aberto para editar, não fecha a edição nem esvazia o campo", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], { lista: itens(["um", "dois"]) });
  try {
    await pagina.click("#lista-itens .btn:not(.perigo)");
    await pagina.waitForFunction(() => document.getElementById("modo-item").textContent === "Editando um item");
    await pagina.evaluate(() => document.dispatchEvent(new CustomEvent("dados-gravados")));
    await pagina.waitForTimeout(150);
    assert.equal(await pagina.textContent("#modo-item"), "Editando um item");
    assert.equal(await pagina.inputValue("#item-texto"), "dois");   // a lista mostra o mais novo primeiro
  } finally { await contexto.close(); }
});

test("A1: outra aba que apaga os itens (o evento 'storage' não cobre o banco): a faixa desta aba some sozinha; e a que salva faz aparecer", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const A = (await abrir(TELAS[1], { contexto, lista: itens(["um", "dois"]), init: antigo(30) })).pagina;
  const B = (await abrir(TELAS[1], { contexto })).pagina;
  try {
    await aparece(A);
    await apagarTudo(B);
    await some(A);
    await B.fill("#item-texto", "volta");
    await B.click("#salvar-item");
    await aparece(A);
  } finally { await contexto.close(); }
});

test("A2: 'Fazer backup agora' é um botão que só rola e põe o foco na seção: sem aviso da Guarda com texto digitado, sem hashchange, sem mexer na rota", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[0], { lista: itens(["um"]), init: antigo(30) });
  try {
    await aparece(pagina);
    assert.equal(await pagina.$eval(LEMBRETE + " [data-acao=ler]", (e) => [e.tagName, e.type, e.hasAttribute("href")].join()), "BUTTON,button,false");
    await pagina.evaluate(() => { location.hash = "#/agenda"; });
    await pagina.fill("#item-texto", "texto digitado e não salvo");
    await pagina.evaluate(() => { window.__h = 0; addEventListener("hashchange", () => window.__h++); });
    await pagina.click(LEMBRETE + " [data-acao=ler]");
    await pagina.waitForTimeout(300);
    assert.equal(await pagina.evaluate(() => location.hash), "#/agenda", "a rota não mudou");
    assert.equal(await pagina.evaluate(() => window.__h), 0, "nenhum hashchange");
    assert.equal(await pagina.$$eval("#aviso-sair", (l) => l.filter((e) => !e.hidden).length), 0, "a Guarda não apareceu");
    assert.equal(await pagina.inputValue("#item-texto"), "texto digitado e não salvo");
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "t-backup", "o foco foi para o título da seção");
    const r = await pagina.$eval("#t-backup", (e) => { const b = e.getBoundingClientRect(); return [b.top >= -1, b.bottom <= innerHeight + 1]; });
    assert.deepEqual(r, [true, true], "a seção de backup ficou à vista");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("A5: na faixa 'Fazer backup agora' é o botão cheio (único) e 'Dispensar' é o secundário (44 px, sem rolagem lateral em 320)", async () => {
  const { contexto, pagina } = await abrir(TELAS[0], { lista: itens(["um"]), init: antigo(30) });
  try {
    await aparece(pagina);
    const b = await pagina.$$eval(LEMBRETE + " .acoes > *", (l) => l.map((e) => [e.textContent, e.className, getComputedStyle(e).backgroundColor !== "rgba(0, 0, 0, 0)", e.getBoundingClientRect().height]));
    assert.deepEqual(b.map((x) => x.slice(0, 3)), [["Dispensar", "btn sm", false], ["Fazer backup agora", "btn primario sm", true]]);
    for (const x of b) assert.ok(x[3] >= 44, x[0]);
    const m = await medirLayout(pagina);
    assert.deepEqual([m.sw <= m.w, m.fora, m.estoura], [true, [], []]);
  } finally { await contexto.close(); }
});

test("A5: restaurar num aparelho novo não conta como backup: a faixa aparece dizendo que não há backup registrado", async () => {
  const { contexto, pagina } = await abrir(TELAS[1]);
  try {
    await pagina.setInputFiles("#arquivo-backup", { name: "r.json", mimeType: "application/json", buffer: Buffer.from(VALIDO) });
    await pagina.waitForSelector("#confirmar-restauro"); await pagina.click("#btn-substituir");
    await aparece(pagina);
    assert.match(await faixa(pagina), /Nenhum backup registrado neste aparelho\./);
    assert.equal(await pagina.evaluate((k) => localStorage.getItem(k), UB), null);
  } finally { await contexto.close(); }
});

test("A3: peça que nunca responde: 'Carregando…' enquanto baixa; em 10 s, 'Sem resposta. Tente de novo.' e a próxima tentativa baixa de novo e funciona", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], { lista: itens(["um"]) });
  try {
    await pagina.clock.install();
    const presas = []; let preso = true;
    await pagina.route("**/src/restauro.js", (rota) => (preso ? presas.push(rota) : rota.continue()));   // sem resposta, até alguém soltar
    const escolher = () => pagina.setInputFiles("#arquivo-backup", { name: "r.json", mimeType: "application/json", buffer: Buffer.from(VALIDO) });
    await escolher();
    await esperarStatus(pagina, /^Carregando…$/);
    await pagina.clock.fastForward(9000);
    assert.equal(await status(pagina), "Carregando…", "aos 9 s ainda carrega");
    await pagina.clock.fastForward(1500);
    await esperarStatus(pagina, /Sem resposta\. Tente de novo\./);
    assert.equal(await status(pagina), "Sem resposta. Tente de novo.");
    assert.equal(await pagina.getAttribute("#status", "role"), "alert");
    await escolher();   // a promessa foi solta: tocar de novo carrega de novo e tem o seu próprio limite (não fica presa para sempre na antiga)
    await esperarStatus(pagina, /^Carregando…$/);
    await pagina.clock.fastForward(10500);
    await esperarStatus(pagina, /Sem resposta\. Tente de novo\./);
    await escolher();
    await esperarStatus(pagina, /^Carregando…$/);
    preso = false;
    presas.forEach((r) => r.continue());   // o servidor volta
    await pagina.waitForSelector("#confirmar-restauro");
    assert.equal(await status(pagina), "", "nada de 'Carregando…' sobrando");
  } finally { await contexto.close(); }
});

test("A3: peça que responde logo não deixa 'Carregando…' no status", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], { lista: itens(["um"]) });
  try {
    await pagina.setInputFiles("#arquivo-backup", { name: "r.json", mimeType: "application/json", buffer: Buffer.from(VALIDO) });
    await pagina.waitForSelector("#confirmar-restauro");
    assert.equal(await status(pagina), "");
  } finally { await contexto.close(); }
});

test("X2: o registro velho da peça é apagado antes de baixar: peça de versão antiga e depois peça que quebra dizem 'Atualize' e depois 'Tente de novo' (não 'Atualize' de novo)", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], { lista: itens(["um"]) });
  try {
    let vez = 0;
    await pagina.route("**/src/restauro.js", (rota) => rota.fulfill({ contentType: "text/javascript", body: ++vez === 1 ? '(window.PECAS = window.PECAS || {})["src/restauro.js"] = "0.0.1";' : 'throw new Error("peça quebrada");' }));
    await pagina.setInputFiles("#arquivo-backup", { name: "r.json", mimeType: "application/json", buffer: Buffer.from(VALIDO) });
    await esperarStatus(pagina, /Atualize o app/);
    await pagina.setInputFiles("#arquivo-backup", { name: "r.json", mimeType: "application/json", buffer: Buffer.from(VALIDO) });
    await esperarStatus(pagina, /Tente de novo\./);
    assert.equal(await status(pagina), "Não foi possível abrir esta parte do app. Tente de novo.");
  } finally { await contexto.close(); }
});
