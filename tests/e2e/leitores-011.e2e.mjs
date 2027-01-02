// 0.1.1: achados dos leitores de código (por ação, A; por regra, R) e da auditoria externa (E), um teste de tela por achado, com relógio fixo em 30/12/2026.
// Cada teste falhava na 0.1.0 e passa na 0.1.1, menos os marcados "caminho normal" (guardam o que já funcionava). Os achados sem tela estão em tests/leitores-011.test.mjs.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const sp = (a, m, d, h = 12, mi = 0) => new Date(Date.UTC(a, m - 1, d, h + 3, mi));
const HOJE = sp(2026, 12, 30, 10);
const PNG = "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

async function novoContexto({ largura = 390, altura = 844, toque = false, relogio = HOJE, init = null} = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, hasTouch: toque, isMobile: toque, acceptDownloads: true, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR" });
  contexto.setDefaultTimeout(6000);
  if (relogio) await contexto.clock.install({ time: relogio });
  if (init) await contexto.addInitScript(init);
  return contexto;
}
async function novaPagina(contexto, hash = "") {
  const p = await contexto.newPage(); p.problemas = [];
  p.on("pageerror", (e) => p.problemas.push("erro de página: " + e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource|net::ERR/.test(m.text())) p.problemas.push("console: " + m.text()); });
  await p.goto(site.url + hash);
  await p.waitForSelector('html[data-pronto="1"]');
  return p;
}
// Quando um teste cobre vários achados, `juntos` diz quais falharam, em vez de parar no primeiro.
function juntos() { const falhas = []; return { ver: (id, ok) => { if (!ok) falhas.push(id); }, fim: () => assert.deepEqual(falhas, [], "achados que falharam") }; }
// Um teste: abre, roda, confere que não houve erro de página nem rolagem lateral no fim, fecha.
function caso(nome, opcoes, fn) {
  test(nome, async () => {
    const contexto = await novoContexto(opcoes);
    try {
      const p = await novaPagina(contexto);
      await fn(p, contexto);
      const m = await medirLayout(p);
      assert.ok(m.sw <= m.w, "sem rolagem lateral");
      assert.deepEqual(p.problemas, []);
    } finally { await contexto.close(); }
  });
}
async function ir(p, hash) {
  await p.evaluate((h) => { location.hash = h; }, hash);
  await p.waitForFunction((h) => location.hash === h && document.documentElement.getAttribute("data-pronto") === "1", hash);
  await p.waitForFunction(() => document.querySelector("#tela").children.length > 0 || !document.querySelector("#sec-backup").hidden || !document.querySelector("#sec-aparencia").hidden);
  await p.waitForTimeout(120);
}
const semear = (p, fn, arg) => p.evaluate(`(async () => { const arg = ${JSON.stringify(arg ?? null)}; ${fn} })()`);
const criarItem = (p, c = {}) => semear(p, "return (await Dados.criarItem(arg, { plano: 'pago' })).id;", { tipo: "compra", texto: "Geladeira", duravel: true, dataRecebimento: "2026-12-01", ...c });
const criarGarantia = (p, id, c) => semear(p, "return (await Dados.criarGarantia(arg.id, arg.c)).id;", { id, c });
const criarChamado = (p, c) => semear(p, "return (await Dados.criarChamado(arg)).id;", c);
const lerItem = (p, id) => semear(p, "return await Dados.lerItem(arg);", id);
const chamados = (p) => semear(p, "return await Dados.listarChamados();");
const garantias = (p, id) => semear(p, "return (await Dados.listarGarantias(arg)).sort((a, b) => a.inicio < b.inicio ? -1 : 1);", id);
const contar = (p) => semear(p, "return await Armazenamento.contar();");
const quando = (p, sel) => p.waitForSelector(sel, { state: "attached" });   // os grupos da lista de itens e os blocos podem estar fechados
const avisos = (p) => p.innerText("#avisos-tela");
const esperarAviso = (p, re) => p.waitForFunction((r) => new RegExp(r).test(document.getElementById("avisos-tela").textContent), re.source);
const status = (p) => p.evaluate(() => document.getElementById("status").textContent.trim());
const tem = (p, sel) => p.locator(sel).count();
const visivel = (p, sel) => p.locator(sel).first().isVisible();
const abrirMais = (p) => p.evaluate(() => { document.getElementById("f-contato").closest("details").open = true; });
const naVista = (p, sel) => p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.height > 0; }, sel);
const restaurarArquivo = (p, texto) => p.setInputFiles("#arquivo-backup", { name: "r.json", mimeType: "application/json", buffer: Buffer.from(texto) });
async function exportar(p, sel = "#btn-exportar") { const [d] = await Promise.all([p.waitForEvent("download"), p.click(sel)]); return readFileSync(await d.path(), "utf8"); }
const enviar = (p, form) => p.evaluate((f) => document.querySelector(f).requestSubmit(), form);

// ---------- apagar e desfazer ----------
caso("A1: toque duplo em Apagar não perde o Desfazer (item, chamado, garantia e comprovante)", {}, async (p) => {
  const id = await criarItem(p);
  await criarGarantia(p, id, { tipo: "contratual", inicio: "2026-12-01", meses: 12 });
  for (const n of ["a.png", "b.png"]) await semear(p, "await Dados.criarComprovante({ itemId: arg.id, tipo: 'image/png', nome: arg.n, conteudo: Dados.deBase64(arg.png) });", { id, n, png: PNG });
  const ch = await criarChamado(p, { disse: "oi", empresa: "X" });
  const casos = [["#/item/" + id, '[data-acao="apagar-comprovante"]', "comprovantes", 1], ["#/item/" + id, '[data-acao="apagar-garantia"]', "garantias", 0], ["#/chamado/" + ch, "#apagar-chamado", "chamados", 0], ["#/item/" + id, "#apagar-item", "itens", 0]];
  for (const [hash, sel, loja, resta] of casos) {
    await ir(p, "#/mais"); await ir(p, hash);
    const antes = (await contar(p))[loja];
    await p.locator(sel).first().dblclick();
    await quando(p, "#btn-desfazer"); await p.waitForTimeout(300);
    assert.equal(await tem(p, "#btn-desfazer"), 1, loja); assert.doesNotMatch(await avisos(p), /já tinha sido apagad/);
    assert.equal((await contar(p))[loja], resta, loja + ": apagou um só");
    await p.click("#btn-desfazer"); await p.waitForFunction(() => !document.getElementById("btn-desfazer"));
    assert.equal((await contar(p))[loja], antes, loja + ": voltou");
  }
});
caso("A8: Desfazer do item e do chamado refaz a lista em que a pessoa está", {}, async (p) => {
  const id = await criarItem(p), ch = await criarChamado(p, { disse: "oi", empresa: "X" });
  for (const [hash, sel, lista] of [["#/item/" + id, "#apagar-item", "[data-item]"], ["#/chamado/" + ch, "#apagar-chamado", "[data-chamado]"]]) {
    await ir(p, hash); await p.click(sel); await quando(p, "#btn-desfazer");
    assert.equal(await tem(p, lista), 0);
    await p.click("#btn-desfazer"); await quando(p, lista);
    assert.equal(await tem(p, lista), 1);
  }
});
caso("A9: quem apaga no fim da página vê o Desfazer", {}, async (p) => {
  const id = await criarItem(p);
  for (const n of ["a.png", "b.png", "c.png"]) await semear(p, "await Dados.criarComprovante({ itemId: arg.id, tipo: 'image/png', nome: arg.n, conteudo: Dados.deBase64(arg.png) });", { id, n, png: PNG });
  await ir(p, "#/item/" + id);
  const b = p.locator('[data-acao="apagar-comprovante"]').last(); await b.scrollIntoViewIfNeeded(); await b.click();
  await quando(p, "#btn-desfazer"); await p.waitForTimeout(300);
  assert.equal(await naVista(p, "#btn-desfazer"), true);
});

// ---------- rascunho ----------
caso("A2 e R1: o rascunho do chamado de um item não aparece no de outro; Sair sem salvar apaga de verdade", {}, async (p) => {
  const g = await criarItem(p), c = await criarItem(p, { texto: "Celular" });
  await ir(p, "#/chamado/novo/" + g); await p.fill("#f-disse", "geladeira fazendo barulho"); await p.waitForTimeout(700);
  await p.reload(); await quando(p, "#f-disse"); await quando(p, "#rascunho-recuperado");   // o app fechou no meio: volta, e a tela diz
  assert.equal(await p.inputValue("#f-disse"), "geladeira fazendo barulho");
  await ir(p, "#/mais").catch(() => {}); if (await visivel(p, "#aviso-sair-sair")) await p.click("#aviso-sair-sair");
  await ir(p, "#/chamado/novo/" + c);
  assert.equal(await p.inputValue("#f-disse"), ""); assert.equal(await p.inputValue("#f-itemId"), c);
  await p.fill("#f-disse", "celular não liga"); await p.click("#salvar-chamado"); await esperarAviso(p, /Chamado salvo/);
  assert.deepEqual((await chamados(p)).map((x) => x.itemId), [c]);
  await ir(p, "#/chamado/novo/" + g);
  assert.equal(await p.inputValue("#f-disse"), "", "a pessoa escolheu sair sem salvar"); assert.equal(await p.inputValue("#f-itemId"), g);
});
caso("E1: sair em menos de 500 ms depois de digitar não ressuscita o rascunho descartado", {}, async (p) => {
  await ir(p, "#/chamado/novo"); await p.fill("#f-disse", "descartado"); await p.click('[data-nav="mais"]');
  await p.click("#aviso-sair-sair"); await p.waitForFunction(() => location.hash === "#/mais"); await p.waitForTimeout(900);
  assert.deepEqual(await p.evaluate(() => Object.keys(localStorage).filter((k) => /rascunho/.test(k))), []);
  await ir(p, "#/chamado/novo"); assert.equal(await p.inputValue("#f-disse"), "");
});
caso("A12, R14 e R29: Apagar tudo leva os rascunhos e as datas do backup; o aviso conta em português certo", {}, async (p) => {
  await criarChamado(p, { disse: "x" });
  await p.evaluate(() => { localStorage.setItem("prazos-facil:backup:ultimo", "1798600000000"); localStorage.setItem("prazos-facil:rascunho:item-novo", JSON.stringify({ em: 1798600000000, v: 1, campos: { "f-texto": "segredo" } })); });
  await ir(p, "#/meus-dados"); await p.click("#btn-apagar-tudo"); await p.fill('[id^="apagar-digitar"]', "APAGAR"); await p.click('[id^="apagar-de-vez"]');
  await esperarAviso(p, /apagado/i);
  const j = juntos();
  j.ver("A12 e R14", (await p.evaluate(() => Object.keys(localStorage).filter((k) => /rascunho|backup:/.test(k)))).length === 0);
  j.ver("R29", /1 registro(?!s)/.test(await avisos(p)));
  j.fim();
});

// ---------- restaurar e exportar ----------
caso("A3: registro novo com a confirmação de Restaurar aberta não é apagado: o app avisa e pede outra vez", {}, async (p, contexto) => {
  await criarChamado(p, { disse: "antigo" }); await ir(p, "#/backup");
  const arq = await exportar(p);
  await restaurarArquivo(p, arq); await quando(p, "#btn-substituir");
  const q = await novaPagina(contexto); await criarChamado(q, { disse: "novo, de outra aba" });
  await p.click("#btn-substituir"); await p.waitForTimeout(700);
  assert.deepEqual((await chamados(p)).map((c) => c.disse).sort(), ["antigo", "novo, de outra aba"], "nada foi apagado");
  assert.match(await p.innerText("#confirmar-restauro"), /mud(ou|aram)/); assert.match(await p.innerText("#confirmar-restauro"), /2 chamados/);
  await p.click("#btn-substituir"); await p.waitForFunction(() => /restaurad/i.test(document.getElementById("status").textContent));
  assert.deepEqual((await chamados(p)).map((c) => c.disse), ["antigo"], "confirmado de novo, substitui");
});
caso("A11, A19, A20 e R7: 'Já resolvi' marca o chamado como Resolvido, vai no backup, o foco segue para o próximo e o aviso de 'restaurado' não fica preso nas outras telas", {}, async (p) => {
  for (const e of ["Loja A", "Loja B"]) await criarChamado(p, { disse: "prometeram", empresa: e, prazo: "2026-12-28", instante: sp(2026, 12, 10).getTime() });
  await ir(p, "#/mais"); await ir(p, "#/"); await quando(p, '[data-acao="resolvi"]');
  await p.locator('[data-acao="resolvi"]').first().click(); await p.waitForFunction(() => document.querySelectorAll('[data-acao="resolvi"]').length === 1); await p.waitForTimeout(200);
  const j = juntos(); j.ver("A20", await p.evaluate(() => document.activeElement.getAttribute("data-acao")) === "resolvi");
  await ir(p, "#/chamados");
  const selos = async () => (await p.$$eval("[data-chamado]", (l) => l.map((x) => (/Resolvido/.test(x.textContent) ? "R" : "") + (/Prazo passou/.test(x.textContent) ? "P" : "")))).sort();
  j.ver("R7", (await selos()).join() === "P,R");
  await ir(p, "#/backup"); const arq = await exportar(p); j.ver("A11, arquivo", JSON.parse(arq).dados.vistas?.length === 1);
  await semear(p, "await Dados.apagarTudo(await Dados.assinatura()); localStorage.removeItem('prazos-facil:decisoes-vistas');");
  await restaurarArquivo(p, arq); await p.click("#btn-substituir"); await p.waitForFunction(() => /restaurad/i.test(document.getElementById("status").textContent));
  await ir(p, "#/"); j.ver("A11, a resolvida não volta", await tem(p, '[data-acao="resolvi"]') === 1); j.ver("A19", await status(p) === "");
  await ir(p, "#/chamados"); j.ver("R7 depois de restaurar", (await selos()).join() === "P,R"); j.fim();
});
caso("A11, caminho normal: backup da 0.1.0 (sem as resolvidas) continua sendo restaurado", {}, async (p) => {
  await criarChamado(p, { disse: "antigo" });
  const arq = await p.evaluate(async () => Backup.exportar(await Armazenamento.listarTudo(), { app: "prazos-facil", versaoApp: "0.1.0", criadoEm: "2026-12-28T10:00:00-03:00" }));
  assert.equal(JSON.parse(arq).dados.vistas, undefined);
  await criarChamado(p, { disse: "depois" }); await ir(p, "#/backup"); await restaurarArquivo(p, arq); await p.click("#btn-substituir");
  await p.waitForFunction(() => /restaurad/i.test(document.getElementById("status").textContent));
  assert.deepEqual((await chamados(p)).map((c) => c.disse), ["antigo"]);
});
caso("A13: Baixar meus dados com a senha ligada e vazia no Backup diz o que falta em vez de ficar calado", {}, async (p) => {
  await criarChamado(p, { disse: "x" }); await ir(p, "#/backup"); await p.click("#btn-senha"); await ir(p, "#/meus-dados");
  await p.click("#btn-exportar-dados"); await p.waitForTimeout(700);
  assert.match(await p.innerText("main"), /Proteger com senha/);
  await ir(p, "#/backup"); await p.click("#btn-senha"); await ir(p, "#/meus-dados"); assert.ok(await exportar(p, "#btn-exportar-dados"), "desligada, baixa");
});
caso("A24: toque duplo em Exportar baixa um arquivo só; outro toque depois baixa de novo", {}, async (p) => {
  await criarChamado(p, { disse: "x" }); await ir(p, "#/backup"); let n = 0; p.on("download", () => n++);
  await p.dblclick("#btn-exportar"); await p.waitForTimeout(1200); assert.equal(n, 1);
  await p.click("#btn-exportar"); await p.waitForTimeout(500); assert.equal(n, 2);
});

// ---------- infraestrutura ----------
test("A4: arquivo lento na abertura deixa um botão Tentar de novo, e ele abre as telas", async () => {
  const contexto = await novoContexto({ relogio: null }); let falhar = true;
  try {
    await contexto.route("**/src/prazos.js", (r) => falhar ? r.abort() : r.continue());
    const p = await contexto.newPage(); await p.goto(site.url);
    await quando(p, "#btn-tentar-telas"); assert.equal(await naVista(p, "#btn-tentar-telas"), true);
    falhar = false; await p.click("#btn-tentar-telas"); await quando(p, "#registrar-chamado"); assert.equal(await status(p), "");
    await ir(p, "#/itens"); assert.match(await p.innerText("h1"), /Itens/);
  } finally { await contexto.close(); }
});
caso("A5: o navegador fechou a conexão do banco: a próxima gravação reabre e grava", { init: "const o=IDBFactory.prototype.open;IDBFactory.prototype.open=function(){const r=o.apply(this,arguments);r.addEventListener('success',()=>{window.__db=r.result});return r}" }, async (p) => {
  for (const avisa of [true, false]) {   // com e sem o evento close
    await ir(p, "#/mais"); await ir(p, "#/chamado/novo"); await p.fill("#f-disse", "gravou " + avisa);
    await p.evaluate((a) => { window.__db.close(); if (a) window.__db.dispatchEvent(new Event("close")); }, avisa);
    await p.click("#salvar-chamado"); await esperarAviso(p, /Chamado salvo/);
  }
  assert.equal((await chamados(p)).length, 2);
});
caso("A10 e R10: a primeira gravação pede ao navegador para guardar os dados de vez, uma vez só", { init: "window.__p=0;const o=StorageManager.prototype.persist;StorageManager.prototype.persist=function(){window.__p++;return o.call(this)}" }, async (p) => {
  assert.equal(await p.evaluate(() => window.__p), 0, "não pede ao abrir");
  for (const x of ["a", "b"]) { await ir(p, "#/mais"); await ir(p, "#/chamado/novo"); await p.fill("#f-disse", x); await p.click("#salvar-chamado"); await esperarAviso(p, /Chamado salvo/); await p.waitForTimeout(300); }
  assert.equal(await p.evaluate(() => window.__p), 1);
});
caso("A21: a decisão resolvida mais antiga não volta depois da 301ª", {}, async (p) => {
  assert.equal(await p.evaluate(() => { for (let i = 0; i < 301; i++) Telas.vistas.marcar("prazo:c" + i + ":2026-01-01"); return Telas.vistas.ler().includes("prazo:c0:2026-01-01"); }), true);
});

// ---------- formulário do chamado ----------
caso("A6, R2 e R27: 'Quando foi' pela metade ou no futuro é erro no campo e na prévia; nada é gravado", {}, async (p) => {
  await ir(p, "#/chamado/novo"); await p.fill("#f-disse", "sem hora"); await abrirMais(p);
  await p.selectOption("#f-modo", "dias"); await p.fill("#f-dias", "5");
  await p.focus("#f-contato"); await p.keyboard.type("12152026"); await p.focus("#f-dias"); await p.waitForTimeout(150);
  const j = juntos(); j.ver("A6 e R2, prévia", /Quando foi.*: .*pela metade/i.test(await p.innerText("#prazo-previa")));
  await p.fill("#f-contato", "2027-02-10T10:00"); await p.waitForTimeout(150); j.ver("R27", !/07\/01\/2027/.test(await p.innerText("#prazo-previa")));
  await p.fill("#f-contato", ""); await p.focus("#f-contato"); await p.keyboard.type("12152026"); await p.click("#salvar-chamado"); await p.waitForTimeout(400); j.ver("A6 e R2, gravou", (await chamados(p)).length === 0); j.fim();
  assert.equal((await chamados(p)).length, 0); assert.equal(await p.getAttribute("#f-contato", "aria-invalid"), "true"); assert.equal(await naVista(p, "#f-contato"), true);
  await p.fill("#f-contato", "2026-12-15T10:00"); await p.waitForTimeout(150); assert.match(await p.innerText("#prazo-previa"), /22\/12\/2026/);
  await p.click("#salvar-chamado"); await esperarAviso(p, /Chamado salvo/); assert.equal((await chamados(p))[0].prazo, "2026-12-22");
});
caso("A6, irmãos: datas do item, da garantia e do prazo pela metade também são recusadas", {}, async (p) => {
  await ir(p, "#/item/novo"); await p.fill("#f-texto", "Sofá"); await p.selectOption("#f-duravel", "sim"); await p.focus("#f-dataRecebimento"); await p.keyboard.type("02312026"); await p.click("#salvar-item"); await p.waitForTimeout(400);
  assert.equal((await contar(p)).itens, 0); assert.equal(await p.getAttribute("#f-dataRecebimento", "aria-invalid"), "true");
  await p.fill("#f-dataRecebimento", "2026-12-20"); await p.click("#salvar-item"); await p.waitForFunction(() => /#\/item\/(?!novo)/.test(location.hash));
  await quando(p, "#form-garantia"); await p.evaluate(() => { document.getElementById("form-garantia").closest("details").open = true; });
  await p.fill("#f-gmeses", "12"); await p.focus("#f-gfim"); await p.keyboard.type("1231"); await enviar(p, "#form-garantia"); await p.waitForTimeout(400);
  assert.equal((await contar(p)).garantias, 0); assert.equal(await p.getAttribute("#f-gfim", "aria-invalid"), "true");
  await p.fill("#f-gfim", ""); await enviar(p, "#form-garantia"); await p.waitForTimeout(500); assert.equal((await contar(p)).garantias, 1);
  await p.evaluate(() => { location.hash = "#/chamado/novo"; }); await quando(p, "#f-disse"); await p.fill("#f-disse", "x"); await abrirMais(p); await p.selectOption("#f-modo", "data"); await p.focus("#f-data"); await p.keyboard.type("0110");
  await p.click("#salvar-chamado"); await p.waitForTimeout(400); assert.equal((await contar(p)).chamados, 0); assert.equal(await p.getAttribute("#f-data", "aria-invalid"), "true");
  await p.fill("#f-data", "2027-01-10"); await p.click("#salvar-chamado"); await esperarAviso(p, /Chamado salvo/);
});
caso("R3: corrigir o dia do contato pergunta se o prazo em dias úteis acompanha; sim refaz, não mantém", {}, async (p) => {
  for (const [botao, prazo] of [["#prazo-acompanha", "2026-12-22"], ["#prazo-mantem", "2026-12-28"]]) {
    const ch = await criarChamado(p, { disse: "x " + botao, instante: sp(2026, 12, 18).getTime(), prazo: "2026-12-28" });
    await ir(p, "#/chamado/" + ch); await abrirMais(p); await p.fill("#f-contato", "2026-12-15T10:00"); await p.click("#salvar-chamado");
    await quando(p, "#pergunta-prazo"); assert.match(await p.innerText("#pergunta-prazo"), /5 dias úteis/);
    assert.equal(await p.evaluate(() => document.activeElement.id), "prazo-acompanha");
    await p.click(botao); await esperarAviso(p, /salvo|atualizado/i);
    const c = (await chamados(p)).find((x) => x.id === ch); assert.equal(c.prazo, prazo); assert.equal(c.instante, sp(2026, 12, 15, 10).getTime());
  }
});
caso("A23: na edição a dica não promete 'agora' para o campo em branco, que mantém a data", {}, async (p) => {
  const ch = await criarChamado(p, { disse: "antigo", instante: sp(2026, 6, 1).getTime() });
  await ir(p, "#/chamado/" + ch); await abrirMais(p);
  assert.doesNotMatch(await p.evaluate(() => document.getElementById("f-contato").closest(".campo, div").textContent), /valer agora/);
  await p.fill("#f-contato", ""); await p.click("#salvar-chamado"); await esperarAviso(p, /salvo|atualizado/i);
  assert.equal((await chamados(p))[0].instante, sp(2026, 6, 1).getTime());
});
caso("A16: digitar durante a gravação e salvar de novo edita o mesmo registro, não cria outro (chamado e item)", {}, async (p) => {
  await p.evaluate(() => { for (const n of ["criarChamado", "criarItem"]) { const o = Dados[n]; Dados[n] = function (...a) { return new Promise((r) => setTimeout(r, 400)).then(() => o.apply(Dados, a)); }; } });
  for (const [hash, campo, extra, salvar, loja] of [["#/chamado/novo", "#f-disse", "#f-protocolo", "#salvar-chamado", "chamados"], ["#/item/novo", "#f-texto", "#f-loja", "#salvar-item", "itens"]]) {
    await ir(p, hash); await p.fill(campo, "duplo"); if (loja === "itens") await p.selectOption("#f-duravel", "sim"); await p.click(salvar); await p.type(extra, "1"); await p.waitForTimeout(800);
    if (await visivel(p, "#aviso-sair-continuar")) await p.click("#aviso-sair-continuar");
    await p.click(salvar); await p.waitForTimeout(900);
    assert.equal((await contar(p))[loja], 1, loja);
    const r = await semear(p, "return (await Armazenamento.listarTudo())[arg][0];", loja); assert.equal(r.protocolo || r.loja, "1", "o que foi digitado depois entrou");
  }
});

// ---------- item e garantias ----------
async function editarRecebimento(p, id, data) { await ir(p, "#/item/" + id + "/editar"); await p.fill("#f-dataRecebimento", data); await p.click("#salvar-item"); await quando(p, "#garantia-acompanha"); }
caso("A7: o que se digita com a pergunta da garantia aberta entra na gravação", {}, async (p) => {
  const id = await criarItem(p); await criarGarantia(p, id, { tipo: "contratual", inicio: "2026-12-01", meses: 12 });
  await editarRecebimento(p, id, "2026-12-05"); await p.fill("#f-nota", "nota com a pergunta aberta"); await p.click("#garantia-acompanha"); await esperarAviso(p, /atualizado/i);
  const i = await lerItem(p, id); assert.deepEqual([i.nota, i.dataRecebimento, (await garantias(p, id))[0].inicio], ["nota com a pergunta aberta", "2026-12-05", "2026-12-05"]);
});
caso("A15: garantia apagada em outra aba com a pergunta aberta: nada fica pela metade, e Salvar de novo funciona", {}, async (p, contexto) => {
  const id = await criarItem(p), g = await criarGarantia(p, id, { tipo: "contratual", inicio: "2026-12-01", meses: 12 });
  await editarRecebimento(p, id, "2026-12-07");
  const q = await novaPagina(contexto); await semear(q, "const g = (await Dados.listarGarantias(arg.id)).find((x) => x.id === arg.g); await Dados.apagarGarantia(g.id, { esperado: g });", { id, g });
  await p.click("#garantia-acompanha"); await p.waitForTimeout(500);
  const meio = await lerItem(p, id);
  if (meio.dataRecebimento !== "2026-12-07") { assert.equal(meio.dataRecebimento, "2026-12-01"); await p.click("#salvar-item"); }
  await esperarAviso(p, /atualizado/i); assert.equal((await lerItem(p, id)).dataRecebimento, "2026-12-07");
});
caso("R5: recebimento informado pela primeira vez pergunta pela garantia que contava da compra", {}, async (p) => {
  const id = await criarItem(p, { dataCompra: "2026-12-01", dataRecebimento: undefined }); await criarGarantia(p, id, { tipo: "contratual", inicio: "2026-12-01", meses: 12 });
  await editarRecebimento(p, id, "2026-12-20"); await p.click("#garantia-acompanha"); await esperarAviso(p, /atualizado/i);
  assert.equal((await garantias(p, id))[0].inicio, "2026-12-20");
});
caso("R6: a estendida que emenda na contratual vai junto; 'Não' deixa as duas", {}, async (p) => {
  for (const [botao, quer] of [["#garantia-acompanha", ["2026-03-20", "2027-03-21"]], ["#garantia-mantem", ["2026-03-10", "2027-03-11"]]]) {
    const id = await criarItem(p, { dataRecebimento: "2026-03-10" });
    await criarGarantia(p, id, { tipo: "contratual", inicio: "2026-03-10", meses: 12 }); await criarGarantia(p, id, { tipo: "estendida", inicio: "2027-03-11", meses: 12 });
    await editarRecebimento(p, id, "2026-03-20"); await p.click(botao); await esperarAviso(p, /atualizado/i);
    assert.deepEqual((await garantias(p, id)).map((g) => g.inicio), quer);
    assert.equal((await lerItem(p, id)).dataRecebimento, "2026-03-20");
  }
});
caso("R8, R9, R23, R26 e R29: a lista mostra todas as garantias em vigor, separa a que não começou e a que falta dado, mostra o item sem tipo e põe Água antes de Zebra", {}, async (p) => {
  const tv = await criarItem(p, { texto: "Zebra", dataRecebimento: "2026-12-01" }); await criarGarantia(p, tv, { tipo: "contratual", inicio: "2026-12-01", meses: 24 });
  await criarItem(p, { texto: "Água", dataRecebimento: undefined, dataCompra: "2026-12-01" });
  const fut = await criarItem(p, { texto: "Fogão", dataRecebimento: "2026-06-01" }); await criarGarantia(p, fut, { tipo: "estendida", inicio: "2027-06-02", meses: 12 });
  await semear(p, "const t = await Armazenamento.listarTudo(); t.itens.push({ id: 'semtipo1', texto: 'Sem tipo', criadoEm: 1, atualizadoEm: 1 }); await Armazenamento.substituirTudo(t);");
  await ir(p, "#/itens"); await quando(p, "[data-item]");
  const cartao = async (n) => (await p.$$eval("[data-item]", (l) => l.map((x) => x.textContent))).find((x) => x.includes(n));
  const j = juntos();
  j.ver("R23", /01\/03\/2027[\s\S]*01\/12\/2028/.test(await cartao("Zebra")));
  j.ver("R8", /Faltam dados/.test(await cartao("Água")) && !/Sem garantia/i.test(await cartao("Água")));
  j.ver("R9, lista", /começa em 02\/06\/2027/.test(await cartao("Fogão"))); j.ver("R26", !!await cartao("Sem tipo"));
  const nomes = await p.$$eval("[data-item]", (l) => l.map((x) => x.textContent)); j.ver("R29", nomes.findIndex((x) => x.includes("Água")) < nomes.findIndex((x) => x.includes("Zebra")));
  await ir(p, "#/item/" + fut); const g = await p.innerText("#lista-garantias"); j.ver("R9, item", /Ainda não começou/.test(g) && !/Faltam 5\d\d dias/.test(g)); j.fim();
});
caso("R25: Durável Sim ou Não aparece na tela do item", {}, async (p) => {
  for (const [duravel, texto] of [[true, "Sim"], [false, "Não"]]) { await ir(p, "#/item/" + await criarItem(p, { duravel })); assert.match(await p.innerText(".cartao-campos"), new RegExp("Durável\\s*" + texto)); }
});
caso("R24: o aviso do limite na lista não fala em digitado; ao salvar, fala", {}, async (p) => {
  await ir(p, "#/item/novo"); await p.fill("#f-texto", "Sexto"); await p.selectOption("#f-duravel", "sim");
  for (let i = 0; i < 5; i++) await criarItem(p, { texto: "Item " + i });
  await p.click("#salvar-item"); await quando(p, "#aviso-limite-plano"); assert.match(await p.innerText("#aviso-limite-plano"), /digitou/);
  await p.evaluate(() => { location.hash = "#/itens"; }); await p.click("#aviso-sair-sair"); await quando(p, "[data-item]"); await quando(p, "#aviso-limite-plano");
  assert.doesNotMatch(await p.innerText("#aviso-limite-plano"), /digitou/);
});
caso("A14: garantia em digitação sobrevive à gravação de outra aba, e sair pede confirmação", {}, async (p, contexto) => {
  const id = await criarItem(p); await ir(p, "#/item/" + id);
  await p.evaluate(() => { document.getElementById("form-garantia").closest("details").open = true; }); await p.fill("#f-gmeses", "24"); await p.fill("#f-gquem", "Seguradora");
  const q = await novaPagina(contexto, "#/chamado/novo"); await q.fill("#f-disse", "outra aba"); await q.fill("#f-empresa", "Z"); await q.click("#salvar-chamado"); await p.waitForTimeout(700);
  assert.deepEqual([await p.inputValue("#f-gmeses"), await p.inputValue("#f-gquem")], ["24", "Seguradora"]);
  await p.click('[data-nav="mais"]'); await quando(p, "#aviso-sair"); await p.click("#aviso-sair-continuar");
  await enviar(p, "#form-garantia"); await esperarAviso(p, /Garantia/); assert.equal((await garantias(p, id))[0].quem, "Seguradora");
  await p.click('[data-nav="mais"]'); await p.waitForFunction(() => location.hash === "#/mais");
});
caso("E2: com o app em inglês, o valor que ele preenche na edição (1,250.50) passa ao salvar", {}, async (p) => {
  await p.evaluate(() => { Idioma.localidade = () => "en"; });   // o catálogo en ainda está vazio: aqui só o formato dos números
  const id = await criarItem(p, { valor: 125050 }); await ir(p, "#/item/" + id + "/editar"); assert.equal(await p.inputValue("#f-valor"), "1,250.50");
  await p.fill("#f-nota", "x"); await p.click("#salvar-item"); await p.waitForTimeout(500);
  const i = await lerItem(p, id); assert.deepEqual([i.nota, i.valor], ["x", 125050]);
});

// ---------- agenda ----------
async function agenda(p, sel) { const [d] = await Promise.all([p.waitForEvent("download"), p.locator(sel).first().click()]); return readFileSync(await d.path(), "utf8").replace(/\r\n /g, ""); }
caso("A17, R4 e R20: no Início, o lembrete da garantia na agenda nunca nasce vencido e o texto do dia faz sentido no próprio dia", {}, async (p) => {
  await criarItem(p, { dataRecebimento: "2026-10-21" });   // legal até 19/01/2027: faltam 20 dias
  await ir(p, "#/mais"); await ir(p, "#/"); const ics = await agenda(p, '[data-acao="agenda"]');
  const j = juntos(); j.ver("A17 e R4", /TRIGGER:-P7D/.test(ics) && !/-P30D/.test(ics)); j.ver("R20", !/antes disso/.test(ics)); j.fim();
});
caso("R4, caminho normal: garantia longe do fim segue com o lembrete de 30 dias", {}, async (p) => {
  await ir(p, "#/item/" + await criarItem(p)); assert.match(await agenda(p, '#lista-garantias [data-acao="agenda"]'), /TRIGGER:-P30D/);
});
caso("R19: garantia acabada e prazo passado não oferecem a agenda; prazo de hoje em diante, sim", {}, async (p) => {
  await ir(p, "#/item/" + await criarItem(p, { dataRecebimento: "2026-03-01" })); assert.match(await p.innerText("#lista-garantias"), /Acabou/i); assert.equal(await tem(p, '#lista-garantias [data-acao="agenda"]'), 0);
  await criarChamado(p, { disse: "x", empresa: "P", prazo: "2026-12-20", instante: sp(2026, 12, 10).getTime() });
  await ir(p, "#/chamados"); assert.equal(await tem(p, '[data-acao="agenda"]'), 0);
  await ir(p, "#/"); assert.equal(await tem(p, '[data-decisao] [data-acao="agenda"]'), 0);
  await criarChamado(p, { disse: "x", empresa: "Q", prazo: "2026-12-30" }); await ir(p, "#/mais"); await ir(p, "#/chamados"); assert.equal(await tem(p, '[data-acao="agenda"]'), 1);
});

// ---------- plano e Drive ----------
test("E5: erro da visita anterior não reaparece na tela Plano", async () => {
  const contexto = await novoContexto({ init: "window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {} };" });
  try {
    const p = await novaPagina(contexto); await p.waitForFunction(() => typeof window.Plano === "object");
    await p.evaluate(() => Plano.usarLoja({ consultar: async () => { throw new Error("sem rede"); }, comprar: async () => ({ resultado: "erro" }), restaurar: async () => { throw new Error("sem rede"); }, gerenciar: async () => {} }));
    await ir(p, "#/plano"); const b = p.locator("#tela button", { hasText: /Restaurar|Conferir/ }).first(); const limpo = await p.innerText("#tela"); await b.click(); await p.waitForTimeout(500);
    assert.notEqual(await p.innerText("#tela"), limpo, "o erro aparece na visita em que aconteceu");
    await ir(p, "#/mais"); await ir(p, "#/plano"); await p.waitForTimeout(300); assert.equal(await p.innerText("#tela"), limpo);
  } finally { await contexto.close(); }
});
test("R11: assinatura conferida ontem, com o fim ontem, não diz 'mais de 30 dias'; sem conferir há 32 dias, diz", async () => {
  for (const [em, ate, quer] of [["2026-12-29", "2026-12-29", false], ["2026-11-28", "2099-01-01", true]]) {
    const contexto = await novoContexto({ init: "window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {} };" });
    try {
      await contexto.addInitScript(([e, a]) => localStorage.setItem("prazos-facil:plano", JSON.stringify({ v: 1, maior: e, play: { estado: "ativo", em: e, ate: a, plano: "mensal" } })), [em, ate]);
      const p = await novaPagina(contexto); await ir(p, "#/plano"); await quando(p, "#plano-conectar");
      assert.equal(/mais de 30 dias/.test(await p.innerText("#plano-conectar")), quer, em);
    } finally { await contexto.close(); }
  }
});
test("A25: assinante que faz Apagar tudo sem internet é avisado de que o plano volta quando conectar", async () => {
  const contexto = await novoContexto({ init: "window.Capacitor = { isNativePlatform: () => true, getPlatform: () => 'android', Plugins: {} };" });
  try {
    const p = await novaPagina(contexto); await p.waitForFunction(() => typeof window.Plano === "object");
    await semear(p, "window.__e = { estado: 'ativo', ate: '2099-01-01', plano: 'mensal' }; Plano.usarLoja({ consultar: async () => { if (!window.__e) throw new Error('sem rede'); return window.__e; }, comprar: async () => ({}), restaurar: async () => window.__e, gerenciar: async () => {} }); await Plano.conferir(); window.__e = null;");
    await criarChamado(p, { disse: "x" }); await ir(p, "#/meus-dados"); await p.click("#btn-apagar-tudo"); await p.fill('[id^="apagar-digitar"]', "APAGAR"); await p.click('[id^="apagar-de-vez"]');
    await esperarAviso(p, /apagado/i); await p.waitForTimeout(500); assert.match(await avisos(p), /assinatura não foi cancelada/);
  } finally { await contexto.close(); }
});

const ID = "123456789012-abcdefghijklmnop.apps.googleusercontent.com", TOKEN = "ya29." + "t".repeat(40);
async function comDrive(fn, { plano = "pago", configurado = true, segurarLogin = false } = {}) {
  const contexto = await novoContexto({ relogio: null }), arquivos = new Map(); let seq = 0;
  try {
    if (configurado) await contexto.route("**/src/drive.js", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace("SEU_CLIENT_ID.apps.googleusercontent.com", ID) }); });
    await contexto.route("https://accounts.google.com/**", (r) => {
      if (segurarLogin) return r.fulfill({ status: 200, contentType: "text/html", body: "<title>login</title>" });
      const u = new URL(r.request().url());
      return r.fulfill({ status: 302, headers: { location: `${u.searchParams.get("redirect_uri")}#access_token=${TOKEN}&token_type=Bearer&expires_in=3599&scope=${encodeURIComponent(u.searchParams.get("scope"))}&state=${u.searchParams.get("state")}` } });
    });
    await contexto.route("https://oauth2.googleapis.com/**", (r) => r.fulfill({ status: 200, body: "{}" }));
    await contexto.route("https://www.googleapis.com/**", (r) => {
      const q = r.request();
      if (q.method() === "POST") { const id = "arq" + String(++seq).padStart(10, "0"), nome = /"name":"([^"]+)"/.exec(q.postData())[1]; arquivos.set(id, nome); return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ id, name: nome }) }); }
      return r.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ files: [...arquivos].map(([id, name]) => ({ id, name })) }) });
    });
    const p = await novaPagina(contexto); await p.evaluate((x) => { AppMolde.plano = x; }, plano);
    await ir(p, "#/backup"); await quando(p, "#drive-secao"); await fn(p, contexto, arquivos);
    assert.deepEqual(p.problemas, []);
  } finally { await contexto.close(); }
}
async function ligar(p) { await p.click("#btn-drive-ligar"); await quando(p, "#btn-drive-enviar"); await p.waitForTimeout(300); }
test("R15: sem o Drive configurado, o grátis não recebe convite para pagar por ele", () => comDrive(async (p) => {
  const txt = await p.innerText("#drive-secao"); assert.match(txt, /ainda não está ligado neste app/); assert.equal(await tem(p, '#drive-secao a[href="#/plano"]'), 0);
}, { plano: "gratis", configurado: false }));
test("R16: cópia vazia não vai ao Drive; a cópia enviada conta como último backup", () => comDrive(async (p, _, arquivos) => {
  await ligar(p); await p.click("#btn-drive-enviar"); await p.waitForTimeout(700); assert.equal(arquivos.size, 0); assert.match(await p.innerText("#drive-aviso"), /nada|vazi/i);
  await criarChamado(p, { disse: "x" }); await p.click("#btn-drive-enviar"); await p.waitForFunction(() => /enviad/i.test(document.getElementById("drive-aviso").textContent)); assert.equal(arquivos.size, 1);
  assert.ok(await p.evaluate(() => Number(localStorage.getItem("prazos-facil:backup:ultimo")) > 0));
}));
test("E3 e E6: senha faltando ao enviar ao Drive deixa o foco no campo da senha; com senha certa, 'Protegendo o backup' some no fim", () => comDrive(async (p) => {
  await criarChamado(p, { disse: "x" }); await ligar(p); await p.click("#btn-senha"); await p.click("#btn-drive-enviar"); await p.waitForTimeout(600);
  const j = juntos(); j.ver("E3", await p.evaluate(() => document.activeElement.id) === "senha-1");
  await p.fill("#senha-1", "senha-forte-1"); await p.fill("#senha-2", "senha-forte-1"); await p.click("#btn-drive-enviar");
  await p.waitForFunction(() => /enviad/i.test(document.getElementById("drive-aviso").textContent), null, { timeout: 30000 }); await p.waitForTimeout(300);
  j.ver("E6", !/Protegendo/.test(await p.evaluate(() => document.getElementById("sec-backup").innerText + document.getElementById("status").textContent))); j.fim();
}));
test("E4: desconectar durante o login: a tela diz desconectado, não 'cancelado'", () => comDrive(async (p, contexto) => {
  await ligar(p);
  await contexto.unroute("https://accounts.google.com/**"); await contexto.route("https://accounts.google.com/**", (r) => r.fulfill({ status: 200, contentType: "text/html", body: "login" }));
  await contexto.route("https://www.googleapis.com/**", (r) => r.fulfill({ status: 401, contentType: "application/json", body: "{}" }));
  await criarChamado(p, { disse: "x" });
  await p.click("#btn-drive-enviar"); await p.waitForTimeout(700);   // o token caiu: o próximo envio pede login de novo
  const [janela] = await Promise.all([contexto.waitForEvent("page"), p.click("#btn-drive-enviar")]);
  await p.click("#btn-drive-desconectar"); await p.waitForTimeout(400); await janela.close(); await p.waitForTimeout(1500);
  assert.match(await p.innerText("#drive-aviso"), /desconectad|desligad/i); assert.doesNotMatch(await p.innerText("#drive-aviso"), /cancelad/i);
}));

// ---------- caminho normal, com toque ----------
caso("caminho normal, com toque em 320 px: item, garantia, chamado com prazo, resolvi, apagar e desfazer, exportar com senha, apagar tudo e restaurar devolvem tudo igual", { toque: true, largura: 320, altura: 640 }, async (p) => {
  await ir(p, "#/item/novo"); await p.tap("#f-texto"); await p.fill("#f-texto", "Máquina de lavar"); await p.selectOption("#f-duravel", "sim"); await p.fill("#f-dataRecebimento", "2026-12-10"); await p.fill("#f-valor", "1.250,50"); await p.tap("#salvar-item");
  await p.waitForFunction(() => /#\/item\/(?!novo)/.test(location.hash)); await quando(p, "#form-garantia"); const id = (await p.evaluate(() => location.hash)).split("/")[2];
  await p.locator("details:has(#form-garantia) > summary").tap(); await p.fill("#f-gmeses", "12"); await p.locator("#form-garantia button[type=submit]").tap(); await esperarAviso(p, /Garantia/);
  await ir(p, "#/chamado/novo/" + id); await p.fill("#f-disse", "faz barulho"); await p.fill("#f-empresa", "Loja"); await abrirMais(p); await p.selectOption("#f-modo", "dias"); await p.fill("#f-dias", "5"); await p.waitForTimeout(150);
  assert.match(await p.innerText("#prazo-previa"), /07\/01\/2027/); await p.tap("#salvar-chamado"); await esperarAviso(p, /Chamado salvo/);
  await criarChamado(p, { disse: "venceu", empresa: "Y", prazo: "2026-12-29", instante: sp(2026, 12, 10).getTime() }); await ir(p, "#/mais"); await ir(p, "#/"); await p.locator('[data-acao="resolvi"]').first().tap(); await p.waitForTimeout(300);
  await ir(p, "#/item/" + id); await p.locator('[data-acao="apagar-garantia"]').first().tap(); await p.tap("#btn-desfazer"); await p.waitForFunction(() => !document.getElementById("btn-desfazer")); assert.equal((await contar(p)).garantias, 1);
  const foto = () => p.evaluate(async () => JSON.stringify([await Armazenamento.listarTudo(), Telas.vistas.ler()], (k, v) => k === "rev" ? undefined : v && typeof v === "object" && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a < b ? -1 : 1)) : v)), antes = await foto();
  await ir(p, "#/backup"); await p.tap("#btn-senha"); await p.fill("#senha-1", "senha-forte-1"); await p.fill("#senha-2", "senha-forte-1");
  const [d] = await Promise.all([p.waitForEvent("download", { timeout: 30000 }), p.tap("#btn-exportar")]), arq = readFileSync(await d.path(), "utf8"); assert.doesNotMatch(arq, /Máquina/);
  await ir(p, "#/meus-dados"); await p.tap("#btn-apagar-tudo"); await p.fill('[id^="apagar-digitar"]', "APAGAR"); await p.tap('[id^="apagar-de-vez"]'); await esperarAviso(p, /apagado/i); assert.equal((await contar(p)).itens, 0);
  await ir(p, "#/backup"); await restaurarArquivo(p, arq); await p.waitForSelector("#senha-abrir", { state: "visible" }); await p.fill("#senha-abrir", "senha-forte-1"); await p.tap("#btn-abrir-senha");
  await p.waitForSelector("#btn-substituir", { timeout: 30000 }); await p.tap("#btn-substituir"); await p.waitForFunction(() => /restaurad/i.test(document.getElementById("status").textContent));
  assert.equal(await foto(), antes);
});
