// 0.13.0 (docs/spec/0.13.0.md, CA-8 a CA-16; docs/INVENTARIO-DE-ESCRITORES.md): gravação de aba velha nunca apaga a versão nova.
// Duas páginas do MESMO contexto do Chromium (mesma origem, mesmo armazenamento: IndexedDB e localStorage compartilhados), como o PWA instalado e o navegador, ou duas abas. Cada escritor do inventário tem o teste de
// aba única (nenhum alarme falso) e o de duas abas (nenhuma perda). O teste da aba velha sempre confere: a mensagem, o botão Recarregar, o foco, o aria-invalid, tudo à vista com viewport baixo e o dado da outra aba intacto.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servir, abrirNavegador } from "./ajuda.mjs";

const SAIDA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../test-results");
mkdirSync(SAIDA, { recursive: true });

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const BAIXA = { width: 390, height: 420 };   // teclado aberto
async function contexto(viewport = { width: 390, height: 844 }) { return navegador.newContext({ viewport, deviceScaleFactor: 1 }); }
async function aba(ctx, itens) {
  const pagina = await ctx.newPage();
  pagina.problemas = [];
  pagina.on("pageerror", (e) => pagina.problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") pagina.problemas.push("console: " + m.text()); });
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  if (itens) await semear(pagina, itens);
  return pagina;
}
async function semear(pagina, lista) {
  await pagina.evaluate(async (l) => {
    await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l }));
    document.dispatchEvent(new CustomEvent("dados-mudaram"));
    await new Promise((r) => setTimeout(r, 50));
  }, lista);
}
// Item de um banco antigo: sem `rev`. (semear passa pelo restaurar, que dá rev a todos: para o item sem rev, grava direto no banco.)
async function semearAntigos(pagina, lista) {
  await pagina.evaluate(async (l) => {
    const db = await new Promise((ok, nok) => { const r = indexedDB.open(Armazenamento.NOME_BANCO, 1); r.onsuccess = () => ok(r.result); r.onerror = () => nok(r.error); });
    await new Promise((ok, nok) => { const t = db.transaction("itens", "readwrite"); t.objectStore("itens").clear(); l.forEach((i) => t.objectStore("itens").put(i)); t.oncomplete = ok; t.onerror = () => nok(t.error); });
    db.close();
    document.dispatchEvent(new CustomEvent("dados-mudaram"));
    await new Promise((r) => setTimeout(r, 50));
  }, lista);
}
const antigo = (id, texto, extra = {}) => ({ id, texto, criadoEm: 1700000000000, atualizadoEm: 1700000000000, ...extra });
const noBanco = (p) => p.evaluate(() => Armazenamento.listarItens());
const salvou = (p) => p.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
async function criar(p, texto) { await p.fill("#item-texto", texto); await p.click("#salvar-item"); await salvou(p); await p.evaluate(() => { document.getElementById("status-itens").textContent = ""; }); }
async function editar(p, texto) { await p.click(`.item:has-text("${texto}") >> text=Editar`); await p.waitForFunction(() => document.getElementById("modo-item").textContent === "Editando um item"); }
async function gravar(p, texto) { await p.fill("#item-texto", texto); await p.click("#salvar-item"); }
const caixa = (p, s) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height, width: r.width }; }, s);
const semAlarme = async (p) => { assert.equal(await p.textContent("#erro-texto"), ""); assert.equal(await p.locator("#recarregar-item").isVisible(), false); assert.deepEqual(p.problemas, []); };
function arquivoBackup(nome, itens) {
  const caminho = path.join(SAIDA, nome);
  writeFileSync(caminho, JSON.stringify({ app: "prazos-facil", formato: 1, versaoApp: "0.13.0", criadoEm: "2026-12-26T10:00:00-03:00", dados: { itens } }));
  return caminho;
}
async function restaurar(p, arquivo) { await p.setInputFiles("#arquivo-backup", arquivo); await p.click("#btn-substituir"); await p.waitForFunction(() => document.getElementById("status").textContent.includes("restaurado")); }

// Tudo que a aba velha tem de mostrar quando é recusada (CA-8 e CA-11): mensagem, Recarregar de 44 px, foco e aria-invalid no campo, tudo à vista entre o cabeçalho e a barra, sem rolagem lateral.
async function conferirRecusa(p, digitado) {
  await p.waitForFunction(() => document.getElementById("erro-texto").textContent.includes("Este registro mudou em outra aba"));
  assert.equal(await p.inputValue("#item-texto"), digitado, "o que foi digitado continua na tela");
  assert.equal(await p.getAttribute("#item-texto", "aria-invalid"), "true");
  assert.equal(await p.evaluate(() => document.activeElement.id), "item-texto");
  assert.equal(await p.locator("#recarregar-item").isVisible(), true, "o botão Recarregar está à vista");
  assert.equal(await p.textContent("#recarregar-item"), "Recarregar");
  const campo = await caixa(p, "#item-texto"), erro = await caixa(p, "#erro-texto"), botao = await caixa(p, "#recarregar-item"), barra = await caixa(p, ".barra-fixa"), topo = await caixa(p, ".topo");
  assert.ok(botao.height >= 44 - 0.5, "Recarregar com 44 px: " + botao.height);
  for (const [nome, c] of [["campo", campo], ["mensagem", erro], ["Recarregar", botao]]) assert.ok(c.top >= topo.bottom - 0.5 && c.bottom <= barra.top + 0.5, nome + " fora da área livre (topo " + topo.bottom + ", barra " + barra.top + "): " + c.top + ".." + c.bottom);
  const j = await p.evaluate(() => ({ w: window.innerWidth, sw: document.documentElement.scrollWidth }));
  assert.ok(j.sw <= j.w, "rolagem lateral: " + j.sw + " > " + j.w);
  assert.ok(botao.right <= j.w + 0.5 && erro.right <= j.w + 0.5);
}

// ======================= E1: gravar =======================
test("E1a: gravar, aba única: criar, editar e gravar de novo três vezes seguidas, sem alarme falso e com a rev subindo de 1 em 1", async () => {
  const ctx = await contexto(), A = await aba(ctx);
  try {
    await criar(A, "um");
    await editar(A, "um"); await gravar(A, "dois"); await salvou(A); await A.evaluate(() => { document.getElementById("status-itens").textContent = ""; });
    await editar(A, "dois"); await gravar(A, "três"); await salvou(A);
    await semAlarme(A);
    const [item] = await noBanco(A);
    assert.deepEqual([item.texto, item.rev], ["três", 3]);
  } finally { await ctx.close(); }
});

test("E1b: gravar, duas abas: a aba velha é recusada (mensagem, Recarregar, foco, aria-invalid, tudo à vista com o teclado aberto), o dado da outra aba fica, Recarregar traz a versão nova e a gravação seguinte passa", async () => {
  const ctx = await contexto(BAIXA), A = await aba(ctx), B = await aba(ctx);
  try {
    await criar(A, "original");
    await B.reload(); await B.waitForSelector('html[data-pronto="1"]');
    await editar(A, "original"); await editar(B, "original");
    await gravar(B, "Da aba B"); await salvou(B);
    await gravar(A, "Da aba A");
    await conferirRecusa(A, "Da aba A");
    const [item] = await noBanco(A);
    assert.deepEqual([item.texto, item.rev], ["Da aba B", 2], "a escrita da aba B não pode ser sobrescrita");
    await A.click("#recarregar-item");
    await A.waitForFunction(() => document.getElementById("item-texto").value === "Da aba B");
    assert.equal(await A.locator("#recarregar-item").isVisible(), false);
    assert.equal(await A.textContent("#erro-texto"), "");
    await gravar(A, "Da aba A, depois de recarregar"); await salvou(A);
    const [fim] = await noBanco(A);
    assert.deepEqual([fim.texto, fim.rev], ["Da aba A, depois de recarregar", 3]);
    assert.deepEqual(A.problemas.concat(B.problemas), []);
  } finally { await ctx.close(); }
});

test("E1b: o mesmo em 320 de largura: Recarregar e mensagem cabem, sem rolagem lateral (mensagem de 120 caracteres sem espaço no texto)", async () => {
  const ctx = await contexto({ width: 320, height: 640 }), A = await aba(ctx), B = await aba(ctx);
  try {
    const longo = "nome.sobrenome.muito.comprido@" + "x".repeat(88) + ".com.br";
    await criar(A, longo);
    await B.reload(); await B.waitForSelector('html[data-pronto="1"]');
    await editar(A, longo.slice(0, 20)); await editar(B, longo.slice(0, 20));
    await gravar(B, "B"); await salvou(B);
    await gravar(A, longo + "x".slice(0, 0));
    await conferirRecusa(A, longo);
    assert.equal((await noBanco(A))[0].texto, "B");
  } finally { await ctx.close(); }
});

test("CA-9 (mescla por campo): gravar só o texto de um item que tem anexo, valor e vencimento não os apaga", async () => {
  const ctx = await contexto(), A = await aba(ctx);
  try {
    await semearAntigos(A, [antigo("f1", "foto do convés", { anexo: "BASE64DAFOTO", valor: 12345, situacao: "aberto", vence: "2026-12-31" })]);
    await editar(A, "foto do convés"); await gravar(A, "foto do convés, editada"); await salvou(A);
    const [item] = await noBanco(A);
    assert.deepEqual([item.texto, item.anexo, item.valor, item.situacao, item.vence, item.rev], ["foto do convés, editada", "BASE64DAFOTO", 12345, "aberto", "2026-12-31", 1]);
  } finally { await ctx.close(); }
});

// ======================= E2: apagar item =======================
test("E2a: apagar item, aba única: gravar e depois apagar o mesmo item, sem alarme falso", async () => {
  const ctx = await contexto(), A = await aba(ctx);
  try {
    await criar(A, "x"); await editar(A, "x"); await gravar(A, "y"); await salvou(A);
    await A.click(".item >> text=Apagar"); await A.click("[id^=apagar-de-vez]");
    await A.waitForFunction(() => document.getElementById("status-itens").textContent === "Item apagado.");
    assert.deepEqual(await noBanco(A), []);
    assert.deepEqual(A.problemas, []);
  } finally { await ctx.close(); }
});

test("E2b: apagar item, duas abas: o Apagar aberto antes de a outra aba editar é recusado e o item (com a edição da outra aba) fica", async () => {
  const ctx = await contexto(), A = await aba(ctx), B = await aba(ctx);
  try {
    await criar(A, "x");
    await B.reload(); await B.waitForSelector('html[data-pronto="1"]');
    await A.click(".item >> text=Apagar");
    await A.waitForSelector("[id^=apagar-de-vez]");
    await editar(B, "x"); await gravar(B, "Editado na aba B"); await salvou(B);
    await A.click("[id^=apagar-de-vez]");
    await A.waitForFunction(() => document.querySelector(".item .banner .erro")?.textContent.includes("outra aba"));
    assert.deepEqual((await noBanco(A)).map((i) => i.texto), ["Editado na aba B"]);
  } finally { await ctx.close(); }
});

// ======================= E3: Apagar tudo =======================
test("E3a: Apagar tudo, aba única: depois de gravar, apagar tudo passa, sem alarme falso", async () => {
  const ctx = await contexto(), A = await aba(ctx);
  try {
    await criar(A, "um"); await criar(A, "dois"); await editar(A, "um"); await gravar(A, "um, editado"); await salvou(A);
    await A.click("#btn-apagar-tudo"); await A.fill("[id^=apagar-digitar]", "APAGAR"); await A.click("[id^=apagar-de-vez]");
    await A.waitForFunction(() => document.getElementById("status-itens").textContent.includes("apagado"));
    assert.deepEqual(await noBanco(A), []);
    assert.deepEqual(A.problemas, []);
  } finally { await ctx.close(); }
});

test("E3b: Apagar tudo, duas abas: se a outra aba editou depois de aberta a confirmação (mesmo sem mudar a contagem), nada é apagado", async () => {
  const ctx = await contexto(), A = await aba(ctx), B = await aba(ctx);
  try {
    await criar(A, "um"); await criar(A, "dois");
    await B.reload(); await B.waitForSelector('html[data-pronto="1"]');
    await A.click("#btn-apagar-tudo"); await A.fill("[id^=apagar-digitar]", "APAGAR");
    await editar(B, "um"); await gravar(B, "um, da aba B"); await salvou(B);
    await A.click("[id^=apagar-de-vez]");
    await A.waitForFunction(() => document.querySelector("[id^=apagar-erro]").textContent.includes("outra aba"));
    assert.deepEqual((await noBanco(A)).map((i) => i.texto).sort(), ["dois", "um, da aba B"]);
  } finally { await ctx.close(); }
});

// ======================= E4: restaurar =======================
test("E4a: restaurar, aba única: depois de restaurar, editar o item restaurado na mesma aba grava sem alarme falso (e backup antigo, sem rev, restaura)", async () => {
  const ctx = await contexto(), A = await aba(ctx);
  try {
    await criar(A, "antes");
    await restaurar(A, arquivoBackup("aba-restaura-a.json", [antigo("r1", "do backup um"), antigo("r2", "do backup dois")]));
    assert.deepEqual((await noBanco(A)).map((i) => i.texto).sort(), ["do backup dois", "do backup um"]);
    assert.ok((await noBanco(A)).every((i) => Number.isSafeInteger(i.rev) && i.rev >= 1), "o restaurado ganha rev");
    await editar(A, "do backup um"); await gravar(A, "editado depois de restaurar"); await salvou(A);
    await semAlarme(A);
  } finally { await ctx.close(); }
});

test("E4b: restaurar, duas abas: a aba que leu o item antes do restaurar é recusada, e o restaurado fica (com item antigo sem rev e com item de rev 1)", async () => {
  const ctx = await contexto(), A = await aba(ctx), B = await aba(ctx);
  try {
    // (i) a aba A abriu um item de banco antigo (rev 0); a B restaura um backup com o mesmo id
    await semearAntigos(A, [antigo("k1", "item antigo")]);
    await B.reload(); await B.waitForSelector('html[data-pronto="1"]');
    await editar(A, "item antigo");
    await restaurar(B, arquivoBackup("aba-restaura-b1.json", [antigo("k1", "do backup da aba B")]));
    await gravar(A, "da aba A, velha");
    await conferirRecusa(A, "da aba A, velha");
    assert.deepEqual((await noBanco(A)).map((i) => i.texto), ["do backup da aba B"]);
    // (ii) a aba A abriu um item de rev 1; a B o edita (rev 2) e depois restaura o backup (a rev que o arquivo teria, 1)
    await restaurar(A, arquivoBackup("aba-restaura-b2.json", []));
    await B.reload(); await B.waitForSelector('html[data-pronto="1"]');
    await criar(A, "item da rev 1");
    const id = (await noBanco(A))[0].id;
    await B.reload(); await B.waitForSelector('html[data-pronto="1"]');
    await editar(A, "item da rev 1");
    await editar(B, "item da rev 1"); await gravar(B, "editado na B (rev 2)"); await salvou(B);
    await restaurar(B, arquivoBackup("aba-restaura-b3.json", [antigo(id, "do backup, feito na rev 1")]));
    await A.fill("#item-texto", "da aba A, ainda na rev 1"); await A.click("#salvar-item");
    await conferirRecusa(A, "da aba A, ainda na rev 1");
    assert.deepEqual((await noBanco(A)).map((i) => i.texto), ["do backup, feito na rev 1"]);
  } finally { await ctx.close(); }
});

// ======================= E5: rascunho =======================
const rascunhos = (p) => p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(":rascunho:")).map((k) => JSON.parse(localStorage.getItem(k)).dados));
test("E5a: rascunho, aba única: o que foi digitado e não salvo volta depois de recarregar, sem alarme falso", async () => {
  const ctx = await contexto(), A = await aba(ctx);
  try {
    await A.fill("#item-texto", "rascunho que volta");
    await A.waitForFunction(() => Object.keys(localStorage).some((k) => k.includes(":rascunho:")));
    await A.reload(); await A.waitForSelector('html[data-pronto="1"]');
    assert.equal(await A.inputValue("#item-texto"), "rascunho que volta");
    await semAlarme(A);
  } finally { await ctx.close(); }
});

test("E5b: rascunho, duas abas: a aba que não escreveu o rascunho não o apaga ao gravar outro item", async () => {
  const ctx = await contexto(), A = await aba(ctx), B = await aba(ctx);
  try {
    await B.fill("#item-texto", "rascunho da aba B");
    await B.waitForFunction(() => Object.keys(localStorage).some((k) => k.includes(":rascunho:")));
    await criar(A, "gravado pela aba A");
    assert.equal((await rascunhos(A)).length, 1, "o rascunho da aba B continua guardado");
    assert.match(JSON.stringify(await rascunhos(A)), /rascunho da aba B/);
  } finally { await ctx.close(); }
});

// ======================= E6: migração (banco antigo, item sem rev) =======================
test("E6a: migração, aba única: item de um banco antigo (sem rev) abre e grava sem alarme falso; a rev passa a existir (1)", async () => {
  const ctx = await contexto(), A = await aba(ctx);
  try {
    await semearAntigos(A, [antigo("v1", "da 0.12.0")]);
    assert.equal((await noBanco(A))[0].rev, undefined);
    await editar(A, "da 0.12.0"); await gravar(A, "gravado na 0.13.0"); await salvou(A);
    await semAlarme(A);
    assert.deepEqual([(await noBanco(A))[0].texto, (await noBanco(A))[0].rev], ["gravado na 0.13.0", 1]);
  } finally { await ctx.close(); }
});

test("E6b: migração, duas abas: a aba velha de um item antigo (sem rev) é recusada depois que a outra gravou", async () => {
  const ctx = await contexto(), A = await aba(ctx), B = await aba(ctx);
  try {
    await semearAntigos(A, [antigo("v1", "da 0.12.0")]);
    await B.reload(); await B.waitForSelector('html[data-pronto="1"]');
    await editar(A, "da 0.12.0"); await editar(B, "da 0.12.0");
    await gravar(B, "Da aba B"); await salvou(B);
    await gravar(A, "Da aba A");
    await conferirRecusa(A, "Da aba A");
    assert.deepEqual([(await noBanco(A))[0].texto, (await noBanco(A))[0].rev], ["Da aba B", 1]);
  } finally { await ctx.close(); }
});

// ======================= 0.13.0, 2º commit =======================
// A aba ainda na 0.12.0 grava sem `rev` (e muda o `atualizadoEm`): direto no banco, como ela faria.
async function gravarComoAbaVelha(pagina, item) {
  await pagina.evaluate(async (i) => {
    const db = await new Promise((ok, nok) => { const r = indexedDB.open(Armazenamento.NOME_BANCO, 1); r.onsuccess = () => ok(r.result); r.onerror = () => nok(r.error); });
    await new Promise((ok, nok) => { const t = db.transaction("itens", "readwrite"); t.objectStore("itens").put(i); t.oncomplete = ok; t.onerror = () => nok(t.error); });
    db.close();
  }, item);
}
test("A2: a aba ainda na 0.12.0 grava sem rev: a aba nova que leu o item (sem rev) é recusada, o texto da aba velha fica e a mensagem diz o que o Recarregar faz", async () => {
  const ctx = await contexto(BAIXA), A = await aba(ctx), V = await aba(ctx);
  try {
    await semearAntigos(A, [antigo("v1", "da 0.12.0")]);
    await V.reload(); await V.waitForSelector('html[data-pronto="1"]');
    await editar(A, "da 0.12.0");
    await gravarComoAbaVelha(V, antigo("v1", "Da aba 0.12.0", { atualizadoEm: 1700000000500 }));
    await gravar(A, "Da aba nova");
    await conferirRecusa(A, "Da aba nova");
    assert.match(await A.textContent("#erro-texto"), /Ao tocar em Recarregar, o campo mostra a versão da outra aba e o seu texto é descartado\. Copie-o antes, se quiser guardar\./);
    const [item] = await noBanco(A);
    assert.deepEqual([item.texto, item.rev], ["Da aba 0.12.0", undefined], "nada da aba velha se perdeu");
    await A.click("#recarregar-item");
    await A.waitForFunction(() => document.getElementById("item-texto").value === "Da aba 0.12.0");
    await gravar(A, "Da aba nova, depois de recarregar"); await salvou(A);
    assert.equal((await noBanco(A))[0].rev, 1);
  } finally { await ctx.close(); }
});

test("B4 (3º commit): item apagado em outra aba: o Recarregar sai de \"Editando\", MANTÉM o texto digitado como item novo e avisa \"Este registro foi apagado em outra aba. O que você digitou fica aqui como item novo.\"", async () => {
  const ctx = await contexto(BAIXA), A = await aba(ctx), B = await aba(ctx);
  try {
    await criar(A, "vai sumir"); await criar(A, "fica");
    await B.reload(); await B.waitForSelector('html[data-pronto="1"]');
    await editar(A, "vai sumir");
    await B.evaluate(async () => { const it = (await Armazenamento.listarItens()).find((i) => i.texto === "vai sumir"); await Armazenamento.apagarItem(it.id, { esperado: it }); });
    await gravar(A, "vai sumir, editado");
    await A.waitForFunction(() => document.getElementById("erro-texto").textContent.includes("apagado em outra aba"));
    assert.equal(await A.locator("#recarregar-item").isVisible(), true);
    await A.click("#recarregar-item");
    await A.waitForFunction(() => document.getElementById("modo-item").textContent.startsWith("Novo item"));
    assert.equal(await A.textContent("#modo-item"), "Novo item (o texto digitado foi mantido; salve para criar um item novo)");
    assert.equal(await A.textContent("#status-itens"), "Este registro foi apagado em outra aba. O que você digitou fica aqui como item novo.");
    assert.equal(await A.inputValue("#item-texto"), "vai sumir, editado", "o texto digitado não some");
    assert.equal(await A.locator("#recarregar-item").isVisible(), false);
    assert.equal(await A.textContent("#erro-texto"), "");
    assert.deepEqual((await A.$$eval("#lista-itens .item-texto", (l) => l.map((x) => x.textContent))), ["fica"]);
    await gravar(A, "vai sumir, editado");   // salvar cria um item novo (não volta a conferir o apagado)
    await A.waitForFunction(() => document.querySelectorAll("#lista-itens .item-texto").length === 2);
    assert.deepEqual((await noBanco(A)).map((i) => i.texto).sort(), ["fica", "vai sumir, editado"]);
  } finally { await ctx.close(); }
});

test("M1: adicionar cobrança com um item aberto para editar NÃO fecha a edição e salvar o item depois não duplica nada", async () => {
  const ctx = await contexto(), A = await aba(ctx);
  try {
    await criar(A, "item em edição");
    await editar(A, "item em edição");
    await A.fill("#item-texto", "item em edição, com mais texto");
    await A.click("#demo-cobrancas"); await A.waitForSelector("#cobrancas-resumo p");
    await A.fill("#cobranca-descricao", "Cobrança nova"); await A.fill("#cobranca-valor", "10,00"); await A.click("#cobranca-adicionar");
    await A.waitForFunction(() => document.querySelectorAll("#cobrancas-lista li").length === 1);
    assert.equal(await A.textContent("#modo-item"), "Editando um item");
    assert.equal(await A.inputValue("#item-texto"), "item em edição, com mais texto", "o texto digitado fica");
    assert.equal(await A.locator('#lista-itens .item:has-text("Cobrança nova")').count(), 1, "a lista de itens mostra a cobrança nova");
    await A.click("#salvar-item"); await salvou(A);
    const itens = await noBanco(A);
    assert.deepEqual(itens.map((i) => i.texto).sort(), ["Cobrança nova", "item em edição, com mais texto"], "sem item duplicado");
    assert.deepEqual(A.problemas, []);
  } finally { await ctx.close(); }
});

test("A2: Apagar item na aba nova depois que a aba 0.12.0 gravou (sem rev) é recusado e o item da aba velha fica", async () => {
  const ctx = await contexto(), A = await aba(ctx), V = await aba(ctx);
  try {
    await semearAntigos(A, [antigo("v1", "da 0.12.0")]);
    await V.reload(); await V.waitForSelector('html[data-pronto="1"]');
    await A.click(".item >> text=Apagar");
    await A.waitForSelector("[id^=apagar-de-vez]");
    await gravarComoAbaVelha(V, antigo("v1", "Da aba 0.12.0", { atualizadoEm: 1700000000500 }));
    await A.click("[id^=apagar-de-vez]");
    await A.waitForFunction(() => document.querySelector(".item .banner .erro")?.textContent.includes("outra aba"));
    assert.deepEqual((await noBanco(A)).map((i) => i.texto), ["Da aba 0.12.0"]);
  } finally { await ctx.close(); }
});
