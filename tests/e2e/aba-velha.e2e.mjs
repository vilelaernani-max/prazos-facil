// 0.13.0 (docs/spec/0.13.0.md, CA-8 a CA-16; docs/INVENTARIO-DE-ESCRITORES.md): gravação de aba velha nunca apaga a versão nova. No Prazos Fácil (T-5) os mesmos casos rodam na tela do item (#/item/novo, #/item/<id>/editar), em Meus dados e em Backup.
// Duas páginas do MESMO contexto do Chromium (mesma origem, mesmo armazenamento: IndexedDB e localStorage compartilhados), como o PWA instalado e o navegador, ou duas abas. Cada escritor do inventário tem o teste de
// aba única (nenhum alarme falso) e o de duas abas (nenhuma perda). O teste da aba velha sempre confere: a mensagem, o botão Recarregar, o foco, o aria-invalid, tudo à vista com viewport baixo e o dado da outra aba intacto.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servir, abrirNavegador, ADMITE_SEM_SELO } from "./ajuda.mjs";

const SAIDA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../test-results");
mkdirSync(SAIDA, { recursive: true });

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const BAIXA = { width: 390, height: 420 };   // teclado aberto
async function contexto(viewport = { width: 390, height: 844 }) { const c = await navegador.newContext({ viewport, deviceScaleFactor: 1, serviceWorkers: "block" }); await c.addInitScript(ADMITE_SEM_SELO); return c; }   // os backups de teste são "de antes do selo" (item sem rev): só aqui o app os admite
async function ir(p, hash) {
  await p.evaluate((h) => { location.hash = h; }, hash);
  await p.waitForFunction((h) => location.hash === h && document.documentElement.getAttribute("data-pronto") === "1", hash);
}
async function aba(ctx, itens, { semCanal = false } = {}) {
  const pagina = await ctx.newPage();
  // semCanal: esta aba não recebe o aviso das outras (aba em segundo plano, canal que falhou): é a que fica com a tela velha
  if (semCanal) await pagina.addInitScript(() => { window.BroadcastChannel = undefined; });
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
    const db = await new Promise((ok, nok) => { const r = indexedDB.open(Armazenamento.NOME_BANCO); r.onsuccess = () => ok(r.result); r.onerror = () => nok(r.error); });
    await new Promise((ok, nok) => { const t = db.transaction("itens", "readwrite"); t.objectStore("itens").clear(); l.forEach((i) => t.objectStore("itens").put(i)); t.oncomplete = ok; t.onerror = () => nok(t.error); });
    db.close();
    document.dispatchEvent(new CustomEvent("dados-mudaram"));
    await new Promise((r) => setTimeout(r, 50));
  }, lista);
}
const antigo = (id, texto, extra = {}) => ({ id, tipo: "servico", texto, criadoEm: 1700000000000, atualizadoEm: 1700000000000, ...extra });
const noBanco = (p) => p.evaluate(() => Armazenamento.listarItens());
const idDe = async (p, texto) => { const todos = await noBanco(p); return (todos.find((i) => i.texto === texto) || todos.find((i) => i.texto.startsWith(texto))).id; };
const salvou = (p) => p.waitForFunction(() => /^#\/item\/[^/]+$/.test(location.hash) && /Item (salvo|atualizado)\./.test(document.getElementById("avisos-tela").textContent));
const limparAviso = (p) => p.evaluate(() => { document.getElementById("avisos-tela").textContent = ""; });
async function criar(p, texto) {
  await ir(p, "#/item/novo");
  await p.selectOption("#f-tipo", "servico"); await p.fill("#f-texto", texto); await p.click("#salvar-item"); await salvou(p); await limparAviso(p);
}
async function editar(p, texto) {
  const id = await idDe(p, texto);
  await ir(p, "#/item/" + id + "/editar");
  await p.waitForFunction((t) => (document.getElementById("f-texto") || { value: "" }).value.startsWith(t), texto);
}
async function gravar(p, texto) { await p.fill("#f-texto", texto); await p.click("#salvar-item"); }
const caixa = (p, s) => p.evaluate((q) => { const r = document.querySelector(q).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height, width: r.width }; }, s);
const semAlarme = async (p) => { assert.equal(await p.evaluate(() => (document.getElementById("f-texto-erro") || { textContent: "" }).textContent), ""); assert.equal(await p.locator("#recarregar-item").isVisible(), false); assert.equal(await p.locator("#avisos-tela .banner.bad").count(), 0); assert.deepEqual(p.problemas, []); };
function arquivoBackup(nome, itens) {
  const caminho = path.join(SAIDA, nome);
  writeFileSync(caminho, JSON.stringify({ app: "prazos-facil", formato: 1, versaoApp: "0.0.9", criadoEm: "2026-12-26T10:00:00-03:00", dados: { itens } }));
  return caminho;
}
async function restaurar(p, arquivo) {
  await ir(p, "#/backup");
  await p.setInputFiles("#arquivo-backup", arquivo); await p.click("#btn-substituir");
  await p.waitForFunction(() => document.getElementById("status").textContent.includes("restaurado"));
}

// Tudo que a aba velha tem de mostrar quando é recusada (CA-8 e CA-11): mensagem, Recarregar de 44 px, foco e aria-invalid no campo, tudo à vista entre o cabeçalho e a barra, sem rolagem lateral.
async function conferirRecusa(p, digitado) {
  await p.waitForFunction(() => document.getElementById("f-texto-erro").textContent.includes("Este registro mudou em outra aba"));
  assert.equal(await p.inputValue("#f-texto"), digitado, "o que foi digitado continua na tela");
  assert.equal(await p.getAttribute("#f-texto", "aria-invalid"), "true");
  assert.equal(await p.evaluate(() => document.activeElement.id), "f-texto");
  assert.equal(await p.locator("#recarregar-item").isVisible(), true, "o botão Recarregar está à vista");
  assert.equal(await p.textContent("#recarregar-item"), "Recarregar");
  const campo = await caixa(p, "#f-texto"), erro = await caixa(p, "#f-texto-erro"), botao = await caixa(p, "#recarregar-item"), barra = await caixa(p, ".barra-fixa"), topo = await caixa(p, ".topo");
  assert.ok(botao.height >= 44 - 0.5, "Recarregar com 44 px: " + botao.height);
  for (const [nome, c] of [["campo", campo], ["mensagem", erro], ["Recarregar", botao]]) assert.ok(c.top >= topo.bottom - 0.5 && c.bottom <= barra.top + 0.5, nome + " fora da área livre (topo " + topo.bottom + ", barra " + barra.top + "): " + c.top + " a " + c.bottom);
  const j = await p.evaluate(() => ({ w: window.innerWidth, sw: document.documentElement.scrollWidth }));
  assert.ok(j.sw <= j.w, "rolagem lateral: " + j.sw + " > " + j.w);
  assert.ok(botao.right <= j.w + 0.5 && erro.right <= j.w + 0.5);
}

// ======================= E1: gravar =======================
test("E1a: gravar, aba única: criar, editar e gravar de novo três vezes seguidas, sem alarme falso e com a rev subindo de 1 em 1", async () => {
  const ctx = await contexto(), A = await aba(ctx);
  try {
    await criar(A, "um");
    await editar(A, "um"); await gravar(A, "dois"); await salvou(A); await limparAviso(A);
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
    await editar(A, "original"); await editar(B, "original");
    await gravar(B, "Da aba B"); await salvou(B);
    await gravar(A, "Da aba A");
    await conferirRecusa(A, "Da aba A");
    const [item] = await noBanco(A);
    assert.deepEqual([item.texto, item.rev], ["Da aba B", 2], "a escrita da aba B não pode ser sobrescrita");
    await A.click("#recarregar-item");
    await A.waitForFunction(() => document.getElementById("f-texto") && document.getElementById("f-texto").value === "Da aba B");
    assert.equal(await A.locator("#recarregar-item").isVisible(), false);
    assert.equal(await A.textContent("#f-texto-erro"), "");
    await gravar(A, "Da aba A, depois de recarregar"); await salvou(A);
    const [fim] = await noBanco(A);
    assert.deepEqual([fim.texto, fim.rev], ["Da aba A, depois de recarregar", 3]);
    assert.deepEqual(A.problemas.concat(B.problemas), []);
  } finally { await ctx.close(); }
});

test("E1b: o mesmo em 320 de largura: Recarregar e mensagem cabem, sem rolagem lateral (nome de 120 caracteres sem espaço)", async () => {
  const ctx = await contexto({ width: 320, height: 640 }), A = await aba(ctx), B = await aba(ctx);
  try {
    const longo = "nome.sobrenome.muito.comprido@" + "x".repeat(88) + ".com.br";
    await criar(A, longo);
    await editar(A, longo.slice(0, 20)); await editar(B, longo.slice(0, 20));
    await gravar(B, "B"); await salvou(B);
    await gravar(A, longo + "x".slice(0, 0));
    await conferirRecusa(A, longo);
    assert.equal((await noBanco(A))[0].texto, "B");
  } finally { await ctx.close(); }
});

test("CA-9 (mescla por campo): gravar só o texto de um item que tem anexo, situação e vencimento que a tela não conhece não os apaga", async () => {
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
    await A.click("#apagar-item");
    await A.waitForFunction(() => location.hash === "#/itens" && /Item apagado: y\./.test(document.getElementById("avisos-tela").textContent));
    assert.deepEqual(await noBanco(A), []);
    assert.deepEqual(A.problemas, []);
  } finally { await ctx.close(); }
});

test("E2b: apagar item, duas abas: o Apagar da tela aberta antes de a outra aba editar é recusado e o item (com a edição da outra aba) fica", async () => {
  const ctx = await contexto(), A = await aba(ctx, null, { semCanal: true }), B = await aba(ctx);
  try {
    await criar(A, "x");
    await ir(A, "#/item/" + await idDe(A, "x"));
    await A.waitForSelector("#apagar-item");
    await editar(B, "x"); await gravar(B, "Editado na aba B"); await salvou(B);
    await A.click("#apagar-item");
    await A.waitForFunction(() => /outra aba/.test(document.querySelector("#avisos-tela .banner.bad")?.textContent || ""));
    assert.deepEqual((await noBanco(A)).map((i) => i.texto), ["Editado na aba B"]);
  } finally { await ctx.close(); }
});

// ======================= E3: Apagar tudo =======================
test("E3a: Apagar tudo, aba única: depois de gravar, apagar tudo passa, sem alarme falso", async () => {
  const ctx = await contexto(), A = await aba(ctx);
  try {
    await criar(A, "um"); await criar(A, "dois"); await editar(A, "um"); await gravar(A, "um, editado"); await salvou(A);
    await ir(A, "#/meus-dados");
    await A.click("#btn-apagar-tudo"); await A.fill("[id^=apagar-digitar]", "APAGAR"); await A.click("[id^=apagar-de-vez]");
    await A.waitForFunction(() => document.getElementById("avisos-tela").textContent.includes("apagad"));
    assert.deepEqual(await noBanco(A), []);
    assert.deepEqual(A.problemas, []);
  } finally { await ctx.close(); }
});

test("E3b: Apagar tudo, duas abas: se a outra aba editou depois de aberta a confirmação (mesmo sem mudar a contagem), nada é apagado", async () => {
  const ctx = await contexto(), A = await aba(ctx), B = await aba(ctx);
  try {
    await criar(A, "um"); await criar(A, "dois");
    await ir(A, "#/meus-dados");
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
    await editar(A, "item antigo");
    await restaurar(B, arquivoBackup("aba-restaura-b1.json", [antigo("k1", "do backup da aba B")]));
    await gravar(A, "da aba A, velha");
    await conferirRecusa(A, "da aba A, velha");
    assert.deepEqual((await noBanco(A)).map((i) => i.texto), ["do backup da aba B"]);
    // (ii) a aba A abriu um item de rev 1; a B o edita (rev 2) e depois restaura o backup (a rev que o arquivo teria, 1)
    await Promise.all([A.waitForEvent("load"), A.click("#recarregar-item")]); await A.waitForSelector('html[data-pronto="1"]');   // a pessoa recarrega (sem texto sujo) antes de restaurar
    await restaurar(A, arquivoBackup("aba-restaura-b2.json", []));
    await criar(A, "item da rev 1");
    const id = (await noBanco(A))[0].id;
    await editar(A, "item da rev 1");
    await editar(B, "item da rev 1"); await gravar(B, "editado na B (rev 2)"); await salvou(B);
    await restaurar(B, arquivoBackup("aba-restaura-b3.json", [antigo(id, "do backup, feito na rev 1")]));
    await A.fill("#f-texto", "da aba A, ainda na rev 1"); await A.click("#salvar-item");
    await conferirRecusa(A, "da aba A, ainda na rev 1");
    assert.deepEqual((await noBanco(A)).map((i) => i.texto), ["do backup, feito na rev 1"]);
  } finally { await ctx.close(); }
});

// ======================= E5: rascunho =======================
const rascunhos = (p) => p.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(":rascunho:")).map((k) => JSON.parse(localStorage.getItem(k)).dados));
test("E5a: rascunho, aba única: o que foi digitado e não salvo volta depois de recarregar, sem alarme falso", async () => {
  const ctx = await contexto(), A = await aba(ctx);
  try {
    await ir(A, "#/item/novo");
    await A.fill("#f-texto", "rascunho que volta");
    await A.waitForFunction(() => Object.keys(localStorage).some((k) => k.includes(":rascunho:")));
    await A.reload(); await A.waitForSelector('html[data-pronto="1"]');
    await A.waitForFunction(() => document.getElementById("f-texto") && document.getElementById("f-texto").value === "rascunho que volta");
    await semAlarme(A);
  } finally { await ctx.close(); }
});

test("E5b: rascunho, duas abas: a aba que não escreveu o rascunho não o apaga ao gravar outro item", async () => {
  const ctx = await contexto(), A = await aba(ctx), B = await aba(ctx);
  try {
    await ir(A, "#/item/novo");
    await ir(B, "#/item/novo");
    await B.fill("#f-texto", "rascunho da aba B");
    await B.waitForFunction(() => Object.keys(localStorage).some((k) => k.includes(":rascunho:")));
    // a aba A grava sem disparar digitação (nenhum rascunho dela nasce): o que ela tem de provar é que salvar não apaga o rascunho que outra aba escreveu
    await A.evaluate(() => { document.getElementById("f-tipo").value = "servico"; document.getElementById("f-texto").value = "gravado pela aba A"; });
    await A.click("#salvar-item"); await salvou(A);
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
    const db = await new Promise((ok, nok) => { const r = indexedDB.open(Armazenamento.NOME_BANCO); r.onsuccess = () => ok(r.result); r.onerror = () => nok(r.error); });
    await new Promise((ok, nok) => { const t = db.transaction("itens", "readwrite"); t.objectStore("itens").put(i); t.oncomplete = ok; t.onerror = () => nok(t.error); });
    db.close();
  }, item);
}
test("A2: a aba ainda na 0.12.0 grava sem rev: a aba nova que leu o item (sem rev) é recusada, o texto da aba velha fica e a mensagem diz o que o Recarregar faz", async () => {
  const ctx = await contexto(BAIXA), A = await aba(ctx), V = await aba(ctx);
  try {
    await semearAntigos(A, [antigo("v1", "da 0.12.0")]);
    await editar(A, "da 0.12.0");
    await gravarComoAbaVelha(V, antigo("v1", "Da aba 0.12.0", { atualizadoEm: 1700000000500 }));
    await gravar(A, "Da aba nova");
    await conferirRecusa(A, "Da aba nova");
    assert.match(await A.textContent("#f-texto-erro"), /Ao tocar em Recarregar, o campo mostra a versão da outra aba e o seu texto é descartado\. Copie-o antes, se quiser guardar\./);
    const [item] = await noBanco(A);
    assert.deepEqual([item.texto, item.rev], ["Da aba 0.12.0", undefined], "nada da aba velha se perdeu");
    await A.click("#recarregar-item");
    await A.waitForFunction(() => document.getElementById("f-texto") && document.getElementById("f-texto").value === "Da aba 0.12.0");
    await gravar(A, "Da aba nova, depois de recarregar"); await salvou(A);
    assert.equal((await noBanco(A))[0].rev, 1);
  } finally { await ctx.close(); }
});

test("B4 (3º commit): item apagado em outra aba: o Recarregar sai de \"editar\", MANTÉM o texto digitado como item novo e avisa \"Este registro foi apagado em outra aba. O que você digitou fica aqui como item novo.\"", async () => {
  const ctx = await contexto(BAIXA), A = await aba(ctx), B = await aba(ctx);
  try {
    await criar(A, "vai sumir"); await criar(A, "fica");
    await editar(A, "vai sumir");
    await B.evaluate(async () => { const it = (await Armazenamento.listarItens()).find((i) => i.texto === "vai sumir"); await Armazenamento.apagarItem(it.id, { esperado: it }); });
    await gravar(A, "vai sumir, editado");
    await A.waitForFunction(() => document.getElementById("f-texto-erro").textContent.includes("apagado em outra aba"));
    assert.equal(await A.locator("#recarregar-item").isVisible(), true);
    await A.click("#recarregar-item");
    await A.waitForFunction(() => document.getElementById("t-form-item").textContent === "Novo item");
    assert.equal(await A.textContent("#avisos-tela"), "Este registro foi apagado em outra aba. O que você digitou fica aqui como item novo.");
    assert.equal(await A.inputValue("#f-texto"), "vai sumir, editado", "o texto digitado não some");
    assert.equal(await A.locator("#recarregar-item").isVisible(), false);
    assert.equal(await A.textContent("#f-texto-erro"), "");
    assert.deepEqual((await noBanco(A)).map((i) => i.texto), ["fica"]);
    await gravar(A, "vai sumir, editado");   // salvar cria um item novo (não volta a conferir o apagado)
    await salvou(A);
    assert.deepEqual((await noBanco(A)).map((i) => i.texto).sort(), ["fica", "vai sumir, editado"]);
  } finally { await ctx.close(); }
});

test("chamado apagado em outra aba: o Recarregar mantém o texto digitado como chamado novo, e a aba velha é recusada com a mensagem junto do campo", async () => {
  const ctx = await contexto(BAIXA), A = await aba(ctx), B = await aba(ctx);
  try {
    const id = await A.evaluate(async () => (await Dados.criarChamado({ disse: "vai sumir" })).id);
    await ir(A, "#/chamado/" + id);
    await A.waitForSelector("#form-chamado");
    await B.evaluate(async (i) => { const c = (await Dados.listarChamados()).find((x) => x.id === i); await Dados.apagarChamado(i, { esperado: c }); }, id);
    await A.fill("#f-disse", "vai sumir, editado"); await A.click("#salvar-chamado");
    await A.waitForFunction(() => document.getElementById("f-disse-erro").textContent.includes("apagado em outra aba"));
    assert.equal(await A.getAttribute("#f-disse", "aria-invalid"), "true");
    assert.equal(await A.evaluate(() => document.activeElement.id), "f-disse");
    await A.click("#recarregar-chamado");
    await A.waitForFunction(() => document.getElementById("t-form-chamado").textContent === "Novo chamado");
    assert.equal(await A.inputValue("#f-disse"), "vai sumir, editado");
    assert.match(await A.textContent("#avisos-tela"), /apagado em outra aba\. O que você digitou fica aqui como chamado novo/);
    await A.click("#salvar-chamado");
    await A.waitForFunction(() => location.hash === "#/chamados");
    assert.deepEqual((await A.evaluate(() => Dados.listarChamados())).map((c) => c.disse), ["vai sumir, editado"]);
  } finally { await ctx.close(); }
});

test("A2: Apagar item na aba nova depois que a aba 0.12.0 gravou (sem rev) é recusado e o item da aba velha fica", async () => {
  const ctx = await contexto(), A = await aba(ctx, null, { semCanal: true }), V = await aba(ctx);
  try {
    await semearAntigos(A, [antigo("v1", "da 0.12.0")]);
    await ir(A, "#/item/v1"); await A.waitForSelector("#apagar-item");
    await gravarComoAbaVelha(V, antigo("v1", "Da aba 0.12.0", { atualizadoEm: 1700000000500 }));
    await A.click("#apagar-item");
    await A.waitForFunction(() => /outra aba/.test(document.querySelector("#avisos-tela .banner.bad")?.textContent || ""));
    assert.deepEqual((await noBanco(A)).map((i) => i.texto), ["Da aba 0.12.0"]);
  } finally { await ctx.close(); }
});
