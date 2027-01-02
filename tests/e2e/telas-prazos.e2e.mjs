// T-4, T-5 e T-6 do Prazos Fácil, no navegador de verdade: CA-1, 2, 3, 6, 7, 8, 9, 10, 14 e 15, os exemplos 1 a 4 do spec e o desenho nas três larguras (320, 390x844, 1280), claro e escuro.
// Tudo pelos botões e campos que a pessoa usa; o relógio é fixado em cada caso (context.clock) e o fuso é o de São Paulo.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const TELAS3 = [{ nome: "320", largura: 320, altura: 640 }, { nome: "390x844", largura: 390, altura: 844 }, { nome: "1280", largura: 1280, altura: 800 }];
// Instante em hora de São Paulo (UTC-3, sem horário de verão desde 2019), seja qual for o fuso de quem roda o teste.
const sp = (a, m, d, h = 0, mi = 0) => new Date(Date.UTC(a, m, d, h + 3, mi));
const DIA_22 = sp(2026, 11, 22, 16, 10);   // terça 22/12/2026, 16h10 (exemplo 2 do spec)

async function abrir({ largura = 390, altura = 844, tema = "claro", relogio = null } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, acceptDownloads: true, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR" });
  if (relogio) await contexto.clock.install({ time: relogio });
  await contexto.addInitScript((t) => { try { if (!localStorage.getItem("familia:tema")) localStorage.setItem("familia:tema", t); } catch (e) {} }, tema);
  const pagina = await contexto.newPage(), problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  return { contexto, pagina, problemas };
}
async function ir(pagina, hash) {
  await pagina.evaluate((h) => { location.hash = h; }, hash);
  await pagina.waitForFunction((h) => location.hash === h && document.documentElement.getAttribute("data-pronto") === "1", hash);
  await pagina.waitForFunction(() => document.querySelector("#tela").children.length > 0 || !document.querySelector("#sec-backup").hidden || !document.querySelector("#sec-aparencia").hidden);
}
// Semeia pelo próprio Dados do app (mesmas regras do banco), na página aberta.
const semear = (pagina, fn, arg) => pagina.evaluate(`(async () => { const arg = ${JSON.stringify(arg ?? null)}; ${fn} })()`);
async function criarChamado(pagina, c) { return semear(pagina, "return (await Dados.criarChamado(arg)).id;", c); }
async function criarItem(pagina, c, plano = "pago") { return semear(pagina, `return (await Dados.criarItem(arg.c, { plano: arg.plano })).id;`, { c, plano }); }
async function chamados(pagina) { return semear(pagina, "return await Dados.listarChamados();"); }
async function itens(pagina) { return semear(pagina, "return await Dados.listarItens();"); }
async function abrirBloco(pagina, texto) { const d = pagina.locator("details", { has: pagina.locator(`summary:has-text("${texto}")`) }); if (!(await d.evaluate((e) => e.open))) await d.locator("summary").click(); }
const salvarChamado = async (pagina) => { await pagina.click("#salvar-chamado"); };
async function mudarRelogio(contexto, pagina, quando) { await contexto.clock.setSystemTime(quando); await pagina.goto(site.url); await pagina.waitForSelector('html[data-pronto="1"]'); await pagina.waitForFunction(() => location.hash === "" || location.hash === "#/"); }

// ---------- CA-14 ----------
test("CA-14: sem nada guardado, a tela explica o app em uma linha e oferece 'Registrar o primeiro chamado'", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    assert.match(await pagina.innerText("#tela"), /Guarde cada contato com a empresa/);
    const botao = pagina.locator("#registrar-chamado");
    assert.equal((await botao.innerText()).trim(), "Registrar o primeiro chamado");
    await botao.click();
    await pagina.waitForSelector("#form-chamado");
    assert.equal(await pagina.evaluate(() => location.hash), "#/chamado/novo");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

// ---------- CA-1 e CA-10 ----------
test("CA-1: salvar só o texto funciona; o chamado nasce com data e hora automáticas, avulso, na linha do tempo (e o campo é opcional em tudo mais)", async () => {
  const { contexto, pagina, problemas } = await abrir({ relogio: DIA_22 });
  try {
    await ir(pagina, "#/chamado/novo");
    // só 3 campos visíveis; o resto fica em "Mais detalhes"
    const visiveis = await pagina.evaluate(() => [...document.querySelectorAll("#form-chamado :is(input, textarea, select)")].filter((c) => c.checkVisibility()).map((c) => c.name));
    assert.deepEqual(visiveis, ["empresa", "protocolo", "disse"]);
    await pagina.fill("#f-disse", "Disseram que o técnico passa amanhã.");
    await salvarChamado(pagina);
    await pagina.waitForFunction(() => location.hash === "#/chamados");
    const [c] = await chamados(pagina);
    assert.equal(c.disse, "Disseram que o técnico passa amanhã.");
    assert.equal(c.itemId, undefined, "avulso");
    assert.equal(c.empresa, undefined);
    assert.ok(Math.abs(c.instante - DIA_22.getTime()) < 5000, "data e hora automáticas: " + c.instante);
    const cartao = await pagina.innerText("#lista-chamados [data-chamado]");
    assert.match(cartao, /Avulso/);
    assert.match(cartao, /22\/12\/2026,? 16:1\d/);
    assert.match(await pagina.innerText("#avisos-tela"), /Chamado salvo\./);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-1: sem o texto não salva; o campo fica à vista entre o cabeçalho e a barra, com foco, aria-invalid e a mensagem junto dele (inclusive com a tela baixa do teclado aberto)", async () => {
  for (const tela of [{ largura: 390, altura: 844 }, { largura: 320, altura: 300 }]) {
    const { contexto, pagina } = await abrir(tela);
    try {
      await ir(pagina, "#/chamado/novo");
      await pagina.fill("#f-empresa", "Loja X");
      await pagina.click("#salvar-chamado");
      assert.equal(await pagina.getAttribute("#f-disse", "aria-invalid"), "true");
      assert.equal(await pagina.evaluate(() => document.activeElement.id), "f-disse");
      assert.match(await pagina.innerText("#f-disse-erro"), /Escreva o que foi dito/);
      const r = await pagina.evaluate(() => { const c = document.getElementById("f-disse").getBoundingClientRect(), e = document.getElementById("f-disse-erro").getBoundingClientRect(), b = document.querySelector(".barra-fixa").getBoundingClientRect(), t = document.querySelector(".topo").getBoundingClientRect(); return { cima: c.top, baixo: c.bottom, erroBaixo: e.bottom, barra: getComputedStyle(document.querySelector(".barra-fixa")).position === "fixed" ? b.top : innerHeight, topo: t.bottom, alt: innerHeight }; });
      assert.ok(r.cima >= 0 && r.baixo <= r.barra + 1, JSON.stringify(r));
      assert.ok(r.erroBaixo <= r.barra + 1 || r.barra >= r.alt, "a mensagem fica à vista: " + JSON.stringify(r));
      assert.equal((await chamados(pagina)).length, 0);
      await pagina.fill("#f-disse", "ok");
      assert.equal(await pagina.getAttribute("#f-disse", "aria-invalid"), "false");
    } finally { await contexto.close(); }
  }
});

test("CA-10: com o plano grátis cheio (5 itens) e dezenas de chamados, registrar, editar e buscar chamado nunca é bloqueado", async () => {
  const { contexto, pagina } = await abrir();
  try {
    for (let i = 1; i <= 5; i++) await criarItem(pagina, { tipo: "servico", texto: "Item " + i }, "gratis");
    for (let i = 1; i <= 40; i++) await criarChamado(pagina, { disse: "Contato número " + i, empresa: i % 2 ? "Operadora Ñandú" : "Banco Grande", protocolo: "P-" + i });
    await ir(pagina, "#/chamado/novo");
    await pagina.fill("#f-disse", "O 41º contato");
    await salvarChamado(pagina);
    await pagina.waitForFunction(() => location.hash === "#/chamados");
    assert.equal((await chamados(pagina)).length, 41);
    // busca sem acento e sem caixa
    await pagina.fill("#f-busca", "nandu P-3");
    const achados = await pagina.locator("#lista-chamados [data-chamado]").count();
    assert.ok(achados >= 5 && achados <= 12, "achados: " + achados);
    assert.match(await pagina.innerText("#chamados-contagem"), /chamados encontrados/);
    await pagina.fill("#f-busca", "zzzz");
    assert.equal(await pagina.locator("#lista-chamados [data-chamado]").count(), 0);
    assert.match(await pagina.innerText("#chamados-contagem"), /Nenhum chamado encontrado/);
    // editar
    await pagina.fill("#f-busca", "O 41");
    await pagina.click("#lista-chamados [data-chamado] a");
    await pagina.waitForSelector("#form-chamado");
    await pagina.fill("#f-disse", "O 41º contato, editado");
    await salvarChamado(pagina);
    await pagina.waitForFunction(() => location.hash === "#/chamados");
    assert.ok((await chamados(pagina)).some((c) => c.disse === "O 41º contato, editado"));
  } finally { await contexto.close(); }
});

// ---------- CA-3, CA-2 e exemplos 2 e 3 ----------
test("CA-3 e CA-2 (exemplo 2): terça 22/12/2026 16h10, 'em 5 dias úteis' mostra 30/12/2026 antes de salvar, grava a data, e a Decisão só aparece em 30/12 (hoje conta, véspera não); 'Já resolvi' tira e o Desfazer devolve", async () => {
  const { contexto, pagina, problemas } = await abrir({ relogio: DIA_22 });
  try {
    await ir(pagina, "#/chamado/novo");
    await pagina.fill("#f-empresa", "Loja X");
    await pagina.fill("#f-protocolo", "2026-889");
    await pagina.fill("#f-disse", "Retorno em 5 dias úteis.");
    await pagina.click("#form-chamado summary");
    await pagina.selectOption("#f-canal", "telefone");
    await pagina.selectOption("#f-modo", "dias");
    await pagina.fill("#f-dias", "5");
    assert.match(await pagina.innerText("#prazo-previa"), /Em 5 dias úteis dá 30\/12\/2026\. Confira antes de salvar\./);
    await salvarChamado(pagina);
    await pagina.waitForFunction(() => location.hash === "#/chamados");
    assert.match(await pagina.innerText("#avisos-tela"), /Prazo: 30\/12\/2026\./);
    const [c] = await chamados(pagina);
    assert.equal(c.prazo, "2026-12-30");
    assert.equal(c.canal, "telefone");
    // véspera: nada para decidir
    await mudarRelogio(contexto, pagina, sp(2026, 11, 29, 9, 0));
    assert.match(await pagina.innerText("#sem-decisoes"), /Nada para decidir hoje/);
    // o dia: aparece, com o texto do spec
    await mudarRelogio(contexto, pagina, sp(2026, 11, 30, 0, 5));
    assert.equal((await pagina.innerText("#lista-decisoes .cartao-titulo")).trim(), "Prometeram até 30/12/2026: cobrar com o protocolo 2026-889");
    // dia seguinte: atrasado continua
    await mudarRelogio(contexto, pagina, sp(2027, 0, 4, 9, 0));
    assert.match(await pagina.innerText("#lista-decisoes"), /Prometeram até 30\/12\/2026/);
    assert.match(await pagina.innerText("#lista-decisoes"), /Passou do dia/);
    await pagina.click('[data-acao="resolvi"]');
    assert.match(await pagina.innerText("#sem-decisoes"), /Nada para decidir hoje/);
    await pagina.click("#btn-desfazer");
    await pagina.waitForSelector("#lista-decisoes");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-3: dias úteis e data digitada com erro mostram a mensagem junto do campo; data antes do chamado, dia zero, texto e 1001 são recusados; virada de ano e feriado entram na conta", async () => {
  const { contexto, pagina } = await abrir({ relogio: sp(2026, 11, 29, 10, 0) });
  try {
    await ir(pagina, "#/chamado/novo");
    await pagina.fill("#f-disse", "x");
    await pagina.click("#form-chamado summary");
    await pagina.selectOption("#f-modo", "dias");
    for (const ruim of ["0", "abc", "1001", "-3", "2,5"]) {
      await pagina.fill("#f-dias", ruim);
      await pagina.click("#salvar-chamado");
      assert.equal(await pagina.getAttribute("#f-dias", "aria-invalid"), "true", ruim);
      assert.match(await pagina.innerText("#f-dias-erro"), /de 1 a 1000/, ruim);
    }
    assert.equal((await chamados(pagina)).length, 0);
    // 29/12/2026 (terça) + 3 úteis: 30, 31 e 04/01 (01/01 feriado, 02 e 03 fim de semana)
    await pagina.fill("#f-dias", "3");
    assert.match(await pagina.innerText("#prazo-previa"), /dá 04\/01\/2027/);
    await pagina.selectOption("#f-modo", "data");
    await pagina.fill("#f-data", "2026-12-28");
    await pagina.click("#salvar-chamado");
    assert.match(await pagina.innerText("#f-data-erro"), /Use uma data de 29\/12\/2026 em diante/);
    await pagina.fill("#f-data", "2026-12-29");   // o próprio dia vale
    await pagina.click("#salvar-chamado");
    await pagina.waitForFunction(() => location.hash === "#/chamados");
    assert.equal((await chamados(pagina))[0].prazo, "2026-12-29");
  } finally { await contexto.close(); }
});

// ---------- CA-4 a CA-6 e exemplo 1 ----------
test("CA-4, CA-5 e CA-6 (exemplo 1): geladeira durável recebida em 10/03/2027 tem garantia legal até 08/06/2027 e contratual de 12 meses até 10/03/2028, cada uma com o seu tipo; a Decisão da legal só aparece faltando 30 dias", async () => {
  const { contexto, pagina, problemas } = await abrir({ relogio: sp(2027, 2, 12, 10, 0) });
  try {
    await ir(pagina, "#/item/novo");
    await pagina.fill("#f-texto", "Geladeira");
    await pagina.fill("#f-loja", "Casa Modelo");
    await pagina.fill("#f-dataCompra", "2027-03-08");
    await pagina.fill("#f-dataRecebimento", "2027-03-10");
    await pagina.selectOption("#f-duravel", "sim");
    await pagina.fill("#f-valor", "3.250,90");
    await pagina.click("#salvar-item");
    await pagina.waitForFunction(() => /^#\/item\/[^/]+$/.test(location.hash));
    const legal = await pagina.innerText('[data-garantia="legal"]');
    assert.match(legal, /Garantia legal/); assert.match(legal, /10\/03\/2027/); assert.match(legal, /08\/06\/2027/);
    assert.match(await pagina.innerText("#t-item-dados + dl"), /R\$\s*3\.250,90/);
    // contratual de 12 meses
    await abrirBloco(pagina, "Adicionar garantia");
    await pagina.fill("#f-gmeses", "12");
    await pagina.fill("#f-gquem", "Fabricante");
    await pagina.click("#salvar-garantia");
    await pagina.waitForSelector('[data-garantia="contratual"]');
    const contratual = await pagina.innerText('[data-garantia="contratual"]');
    assert.match(contratual, /10\/03\/2027/); assert.match(contratual, /10\/03\/2028/); assert.match(contratual, /Fabricante/);
    // só um dos dois: meses ou data final
    await abrirBloco(pagina, "Adicionar garantia");
    await pagina.fill("#f-gmeses", "6"); await pagina.fill("#f-gfim", "2027-12-31");
    await pagina.click("#salvar-garantia");
    assert.match(await pagina.innerText("#f-gmeses-erro"), /não os dois/);
    // Decisão: 30 dias antes de 08/06/2027 é 09/05/2027
    await mudarRelogio(contexto, pagina, sp(2027, 4, 8, 10, 0));
    assert.match(await pagina.innerText("#tela"), /Nada para decidir hoje/);
    await mudarRelogio(contexto, pagina, sp(2027, 4, 9, 10, 0));
    assert.equal((await pagina.innerText("#lista-decisoes .cartao-titulo")).trim(), "Garantia legal de Geladeira acaba em 08/06/2027: testar o produto agora");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

// ---------- CA-7 ----------
function lerIcs(texto) {
  const bruto = texto.split("\r\n"); bruto.pop();
  const l = []; for (const x of bruto) { if (x.startsWith(" ")) l[l.length - 1] += x.slice(1); else l.push(x); }
  return l;
}
async function baixarTexto(pagina, clique) {
  const [dl] = await Promise.all([pagina.waitForEvent("download"), clique()]);
  return { nome: dl.suggestedFilename(), texto: readFileSync(await dl.path(), "utf8") };
}
test("CA-7 e CA-13: 'Pôr na minha agenda' baixa um .ics com título, data e o protocolo; texto hostil (vírgula, ponto e vírgula, barra, quebra de linha, BEGIN:VEVENT) não vira linha nem evento novo; vale no chamado e na garantia", async () => {
  const { contexto, pagina } = await abrir({ relogio: sp(2026, 11, 30, 9, 0) });
  try {
    await criarChamado(pagina, { disse: "d", empresa: "Loja, Ltda; filial \\ 2", protocolo: "2026-889", prazo: "2026-12-30", orientacao: "Linha 1\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:falso" });
    await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]');
    const r = await baixarTexto(pagina, () => pagina.click("#lista-decisoes [data-acao=agenda]"));
    assert.equal(r.nome, "prazos-facil-chamado-20261230.ics");
    const l = lerIcs(r.texto);
    assert.equal(l.filter((x) => x === "BEGIN:VEVENT").length, 1);
    assert.ok(l.includes("DTSTART;VALUE=DATE:20261230") && l.includes("DTEND;VALUE=DATE:20261231"));
    const resumo = l.find((x) => x.startsWith("SUMMARY:")), desc = l.find((x) => x.startsWith("DESCRIPTION:"));
    assert.equal(resumo, "SUMMARY:Cobrar Loja\\, Ltda\\; filial \\\\ 2: prazo prometido");
    assert.match(desc, /Protocolo 2026-889\./);
    assert.ok(!l.includes("SUMMARY:falso"));
    // garantia
    const id = await criarItem(pagina, { tipo: "compra", texto: "Sofá, de couro; 3 lugares", dataRecebimento: "2026-12-10", duravel: false });
    await ir(pagina, "#/item/" + id);
    const g = await baixarTexto(pagina, () => pagina.click('[data-garantia="legal"] [data-acao=agenda]'));
    assert.equal(g.nome, "prazos-facil-garantia-20270109.ics");
    assert.match(g.texto, /SUMMARY:Garantia legal acaba: Sofá\\, de couro\\; 3 lugares/);
    assert.match(g.texto, /DTSTART;VALUE=DATE:20270109/);
  } finally { await contexto.close(); }
});

// ---------- CA-8 ----------
test("CA-8: chamado avulso ligado a um item entra na linha do tempo do item e some dos avulsos; ligado pelo formulário também", async () => {
  const { contexto, pagina } = await abrir();
  try {
    const a = await criarChamado(pagina, { disse: "primeiro", empresa: "Loja" });
    await criarChamado(pagina, { disse: "segundo", empresa: "Outra" });
    const item = await criarItem(pagina, { tipo: "servico", texto: "Instalação do ar" });
    await ir(pagina, "#/item/" + item);
    assert.match(await pagina.innerText("#linha-vazia"), /Nenhum chamado ligado/);
    await pagina.click("summary:has-text('Chamados avulsos')");
    assert.equal(await pagina.locator("#lista-avulsos [data-avulso]").count(), 2);
    await pagina.click(`[data-avulso="${a}"] [data-acao=ligar]`);
    await pagina.waitForSelector("#linha-do-item [data-chamado]");
    assert.equal(await pagina.locator("#linha-do-item [data-chamado]").count(), 1);
    assert.equal(await pagina.locator("#lista-avulsos [data-avulso]").count(), 1);
    await ir(pagina, "#/chamados");
    assert.match(await pagina.innerText(`[data-chamado="${a}"]`), /Instalação do ar/);
    assert.doesNotMatch(await pagina.innerText(`[data-chamado="${a}"]`), /Avulso/);
    // pelo formulário do chamado, a partir do item
    await ir(pagina, "#/item/" + item);
    await pagina.click("#chamado-do-item");
    await pagina.waitForSelector("#form-chamado");
    assert.equal(await pagina.inputValue("#f-itemId"), item);
    await pagina.fill("#f-disse", "do item");
    await salvarChamado(pagina);
    await pagina.waitForFunction((i) => location.hash === "#/item/" + i, item);
    assert.equal(await pagina.locator("#linha-do-item [data-chamado]").count(), 2);
  } finally { await contexto.close(); }
});

// ---------- CA-9 e exemplo 4 ----------
test("CA-9 (exemplo 4): com 5 itens o 6º é recusado com o aviso do limite e do plano pago, sem perder o que foi digitado; chamados seguem livres; apagar um libera a vaga na hora; a tela do plano não escreve preço", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    for (let i = 1; i <= 5; i++) await criarItem(pagina, { tipo: "compra", texto: "Item " + i, duravel: true }, "gratis");
    await ir(pagina, "#/itens");
    assert.match(await pagina.innerText("#tela .resumo"), /5[\s\S]*de 5 no plano grátis/);
    assert.match(await pagina.innerText("#aviso-limite-plano"), /O plano grátis guarda até 5 itens/);
    await ir(pagina, "#/item/novo");
    await pagina.fill("#f-texto", "Sexto item");
    await pagina.fill("#f-nota", "Isto não pode se perder.");
    await pagina.selectOption("#f-duravel", "sim");
    await pagina.click("#salvar-item");
    await pagina.waitForSelector("#erro-item #aviso-limite-plano");
    assert.match(await pagina.innerText("#erro-item"), /plano grátis guarda até 5 itens/);
    assert.equal(await pagina.inputValue("#f-texto"), "Sexto item");
    assert.equal(await pagina.inputValue("#f-nota"), "Isto não pode se perder.");
    assert.equal((await itens(pagina)).length, 5);
    await pagina.click("#erro-item a");   // o formulário tem texto digitado: a guarda de saída pergunta antes de levar ao plano
    await pagina.click("#aviso-sair-sair");
    await pagina.waitForSelector("#plano-sem-preco");
  } catch (e) { throw e; } finally { await contexto.close(); }
  const b = await abrir();
  try {
    for (let i = 1; i <= 5; i++) await criarItem(b.pagina, { tipo: "compra", texto: "Item " + i, duravel: true }, "gratis");
    await ir(b.pagina, "#/plano");
    const texto = await b.pagina.innerText("#tela");
    assert.doesNotMatch(texto, /R\$\s*\d|\d+,\d{2}|por mês|por ano/i, "o preço vem da Play, nunca escrito no app");
    assert.match(texto, /Itens sem limite/); assert.match(texto, /Dossiê em PDF/); assert.match(texto, /O backup no Drive é opcional e ainda não está ligado neste app/);
    // apagar um libera a vaga: o 6º agora entra
    const [um] = await itens(b.pagina);
    await ir(b.pagina, "#/item/" + um.id);
    await b.pagina.click("#apagar-item");
    await b.pagina.waitForFunction(() => location.hash === "#/itens");
    assert.equal((await itens(b.pagina)).length, 4);
    await ir(b.pagina, "#/item/novo");
    await b.pagina.fill("#f-texto", "Sexto item");
    await b.pagina.selectOption("#f-duravel", "nao");
    await b.pagina.click("#salvar-item");
    await b.pagina.waitForFunction(() => /^#\/item\/[^/]+$/.test(location.hash));
    assert.equal((await itens(b.pagina)).length, 5);
    assert.deepEqual(b.problemas, []);
  } finally { await b.contexto.close(); }
  assert.deepEqual(problemas, []);
});

test("CA-9: quem veio do plano pago com 8 itens vê os 8, edita, mas não cadastra o 9º no grátis (exemplo 5)", async () => {
  const { contexto, pagina } = await abrir();
  try {
    for (let i = 1; i <= 8; i++) await criarItem(pagina, { tipo: "servico", texto: "Antigo " + i }, "pago");
    await ir(pagina, "#/itens");
    assert.match(await pagina.innerText("#tela .resumo"), /8/);
    await pagina.click("summary:has-text('Serviços')");
    assert.equal(await pagina.locator("[data-item]").count(), 8);
    const [um] = await itens(pagina);
    await ir(pagina, "#/item/" + um.id + "/editar");
    await pagina.fill("#f-texto", "Antigo, editado");
    await pagina.click("#salvar-item");
    await pagina.waitForFunction(() => /^#\/item\/[^/]+$/.test(location.hash));
    assert.ok((await itens(pagina)).some((i) => i.texto === "Antigo, editado"));
    await ir(pagina, "#/item/novo");
    await pagina.fill("#f-texto", "Novo");
    await pagina.selectOption("#f-duravel", "sim");
    await pagina.click("#salvar-item");
    await pagina.waitForSelector("#erro-item #aviso-limite-plano");
    assert.equal((await itens(pagina)).length, 8);
  } finally { await contexto.close(); }
});

// ---------- itens: dinheiro, datas e lista recolhida ----------
test("item: a lista vem recolhida por tipo com a contagem no título; valor com ponto decimal é recusado com exemplo; recebimento antes da compra é recusado; teto do dinheiro", async () => {
  const { contexto, pagina } = await abrir();
  try {
    await criarItem(pagina, { tipo: "compra", texto: "A", duravel: true }); await criarItem(pagina, { tipo: "compra", texto: "B", duravel: false }); await criarItem(pagina, { tipo: "servico", texto: "C" });
    await ir(pagina, "#/itens");
    assert.deepEqual(await pagina.locator(".bloco > summary").allInnerTexts(), ["Compras (2)", "Serviços (1)"]);
    assert.equal(await pagina.locator(".bloco[open]").count(), 0);
    await ir(pagina, "#/item/novo");
    await pagina.fill("#f-texto", "Fone");
    await pagina.selectOption("#f-duravel", "sim");
    for (const [v, msg] of [["1250.50", /vírgula nos centavos/], ["1,234", /vírgula nos centavos/], ["abc", /vírgula nos centavos/], ["1.000.000,00", /passa de/]]) {
      await pagina.fill("#f-valor", v); await pagina.click("#salvar-item");
      assert.equal(await pagina.getAttribute("#f-valor", "aria-invalid"), "true", v);
      assert.match(await pagina.innerText("#f-valor-erro"), msg, v);
    }
    await pagina.fill("#f-valor", "");
    await pagina.fill("#f-dataCompra", "2027-03-10"); await pagina.fill("#f-dataRecebimento", "2027-03-09");
    await pagina.click("#salvar-item");
    assert.match(await pagina.innerText("#f-dataRecebimento-erro"), /antes da data da compra/);
    await pagina.fill("#f-dataRecebimento", "2027-03-10");   // mesmo dia vale
    await pagina.click("#salvar-item");
    await pagina.waitForFunction(() => /^#\/item\/[^/]+$/.test(location.hash));
    assert.equal((await itens(pagina)).find((i) => i.texto === "Fone").dataRecebimento, "2027-03-10");
  } finally { await contexto.close(); }
});

test("item: compra sem dizer se é durável não salva (a garantia legal depende disso); serviço salva sem a resposta e mostra o que falta para a garantia legal", async () => {
  const { contexto, pagina } = await abrir();
  try {
    await ir(pagina, "#/item/novo");
    await pagina.fill("#f-texto", "Notebook");
    await pagina.click("#salvar-item");
    assert.match(await pagina.innerText("#f-duravel-erro"), /durável/);
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "f-duravel");
    await pagina.selectOption("#f-tipo", "servico");
    await pagina.click("#salvar-item");
    await pagina.waitForFunction(() => /^#\/item\/[^/]+$/.test(location.hash));
    assert.match(await pagina.innerText("#legal-sem-dados"), /conclusão/);
  } finally { await contexto.close(); }
});

// ---------- CA-15 ----------
test("CA-15: apagar item some na hora com 'Desfazer', que devolve o item, as garantias, os comprovantes e religa os chamados; 'Apagar tudo' exige digitar APAGAR (maiúsculas, sem espaço) e leva tudo", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    const id = await criarItem(pagina, { tipo: "compra", texto: "Micro-ondas", dataRecebimento: "2026-12-01", duravel: true });
    await semear(pagina, "await Dados.criarGarantia(arg, { tipo: 'contratual', inicio: '2026-12-01', meses: 12 });", id);
    await criarChamado(pagina, { disse: "ligado", itemId: id });
    await ir(pagina, "#/item/" + id);
    await pagina.click("#apagar-item");
    await pagina.waitForFunction(() => location.hash === "#/itens");
    assert.equal((await itens(pagina)).length, 0);
    assert.equal((await chamados(pagina)).length, 1, "o chamado fica, avulso");
    assert.equal((await chamados(pagina))[0].itemId, undefined);
    assert.match(await pagina.innerText("#avisos-tela"), /Item apagado: Micro-ondas\./);
    await pagina.click("#btn-desfazer");
    await pagina.waitForFunction(() => document.querySelector("#avisos-tela").innerText.includes("de volta"));
    assert.equal((await itens(pagina)).length, 1);
    assert.equal((await chamados(pagina))[0].itemId, id, "religado");
    assert.equal((await semear(pagina, "return (await Dados.listarGarantias()).length;")), 1);
    // apagar tudo
    await ir(pagina, "#/meus-dados");
    assert.match(await pagina.innerText("#dados-resumo"), /1 item, 1 garantia, 1 chamado e nenhum comprovante/);
    await pagina.click("#btn-apagar-tudo");
    await pagina.waitForSelector("[id^=apagar-digitar-]");
    for (const errado of ["apagar", "APAGAR ", " APAGAR", "APAGA", "APAGAR\u200b"]) {
      await pagina.fill("[id^=apagar-digitar-]", errado);
      assert.equal(await pagina.isDisabled("[id^=apagar-de-vez-]"), true, JSON.stringify(errado));
    }
    await pagina.fill("[id^=apagar-digitar-]", "APAGAR");
    await pagina.click("[id^=apagar-de-vez-]");
    await pagina.waitForFunction(() => document.querySelector("#dados-resumo").innerText.includes("Não há nada guardado"));
    assert.equal((await itens(pagina)).length + (await chamados(pagina)).length, 0);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-15: apagar chamado e garantia também voltam com 'Desfazer'; o aviso de Desfazer vale na tela para onde o app leva e some na troca seguinte (leva T-7)", async () => {
  const { contexto, pagina } = await abrir();
  try {
    const c = await criarChamado(pagina, { disse: "apague-me", empresa: "Loja" });
    await ir(pagina, "#/chamado/" + c);
    await pagina.click("#apagar-chamado");
    await pagina.waitForFunction(() => location.hash === "#/chamados");
    assert.equal((await chamados(pagina)).length, 0);
    assert.equal(await pagina.locator("#btn-desfazer").count(), 1);
    await pagina.click("#btn-desfazer");
    await pagina.waitForFunction(() => document.querySelector("#avisos-tela").innerText.includes("de volta"));
    assert.equal((await chamados(pagina)).length, 1);
    // aviso comum some ao trocar de tela
    await ir(pagina, "#/chamados");
    await ir(pagina, "#/itens");
    assert.equal(await pagina.locator("#btn-desfazer").count(), 0);
    // o de Desfazer também: vale na tela seguinte ao apagar e some na outra
    await ir(pagina, "#/chamado/" + c);
    await pagina.click("#apagar-chamado");
    await pagina.waitForFunction(() => location.hash === "#/chamados");
    assert.equal(await pagina.locator("#btn-desfazer").count(), 1);
    await ir(pagina, "#/itens");
    assert.equal(await pagina.locator("#btn-desfazer").count(), 0, "não fica preso ao navegar");
  } finally { await contexto.close(); }
});

// ---------- comprovantes ----------
test("comprovante: a foto é reduzida a 1600 px e perde a localização (EXIF) antes de ser guardada; PDF entra como está; SVG, texto e PDF de mais de 2 MB são recusados; apagar volta com Desfazer", async () => {
  const { contexto, pagina } = await abrir();
  try {
    const id = await criarItem(pagina, { tipo: "compra", texto: "Fogão", duravel: true });
    await ir(pagina, "#/item/" + id);
    // JPEG de 3000x2000 com um bloco EXIF falso que carrega "GPSLatitude" e o nome do dono
    const jpeg = await pagina.evaluate(async () => {
      const c = document.createElement("canvas"); c.width = 3000; c.height = 2000;
      const g = c.getContext("2d"); g.fillStyle = "#c33"; g.fillRect(0, 0, 3000, 2000); g.fillStyle = "#fff"; g.font = "200px sans-serif"; g.fillText("NOTA 123", 200, 1000);
      const b = new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.9))).arrayBuffer());
      const exif = new TextEncoder().encode("Exif\0\0GPSLatitude=-22.9068;GPSLongitude=-43.1729;Owner=Fulana de Tal");
      const seg = new Uint8Array(4 + exif.length); seg[0] = 0xff; seg[1] = 0xe1; seg[2] = ((exif.length + 2) >> 8) & 255; seg[3] = (exif.length + 2) & 255; seg.set(exif, 4);
      const o = new Uint8Array(b.length + seg.length); o.set(b.slice(0, 2)); o.set(seg, 2); o.set(b.slice(2), 2 + seg.length);
      return Array.from(o);
    });
    assert.ok(Buffer.from(jpeg).includes("GPSLatitude"), "o arquivo de teste leva a localização");
    await pagina.setInputFiles("#f-arquivo", { name: "IMG_20261228 nota.JPG", mimeType: "image/jpeg", buffer: Buffer.from(jpeg) });
    await pagina.waitForSelector("#lista-comprovantes [data-comprovante]");
    const guardado = await semear(pagina, "const [c] = await Dados.listarComprovantes({ itemId: arg }); const u = Dados.bytesDoComprovante(c); const bm = await createImageBitmap(new Blob([u], { type: c.tipo })); return { nome: c.nome, tipo: c.tipo, bytes: c.bytes, texto: Array.from(u).map((x) => String.fromCharCode(x)).join(''), w: bm.width, h: bm.height };", id);
    assert.equal(guardado.tipo, "image/jpeg");
    assert.equal(guardado.nome, "IMG_20261228 nota.jpg");
    assert.equal(guardado.w, 1600); assert.equal(guardado.h, 1067);
    assert.ok(!/GPSLatitude|Fulana|Exif/.test(guardado.texto), "nada do EXIF original sobrevive");
    assert.ok(guardado.bytes < jpeg.length);
    // PDF
    const pdf = Buffer.from("%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n");
    await pagina.setInputFiles("#f-arquivo", { name: "nota.pdf", mimeType: "application/pdf", buffer: pdf });
    await pagina.waitForFunction(() => document.querySelectorAll("#lista-comprovantes [data-comprovante]").length === 2);
    // recusados
    for (const [nome, tipo, buf, msg] of [["a.svg", "image/svg+xml", Buffer.from("<svg onload=alert(1)/>"), /foto|PDF|ler esta foto/], ["a.txt", "text/plain", Buffer.from("oi"), /Anexe uma foto/], ["g.pdf", "application/pdf", Buffer.alloc(2 * 1024 * 1024 + 1, 65), /passa de 2 MB/]]) {
      await pagina.setInputFiles("#f-arquivo", { name: nome, mimeType: tipo, buffer: buf });
      await pagina.waitForFunction((m) => document.querySelector("#erro-comprovante").textContent !== "", null);
      assert.match(await pagina.innerText("#erro-comprovante"), msg, nome);
      assert.equal(await pagina.locator("#lista-comprovantes [data-comprovante]").count(), 2);
    }
    // PDF falso (tipo diz PDF, conteúdo não)
    await pagina.setInputFiles("#f-arquivo", { name: "falso.pdf", mimeType: "application/pdf", buffer: Buffer.from("<html><script>alert(1)</script>") });
    await pagina.waitForFunction(() => document.querySelector("#erro-comprovante").textContent !== "");
    assert.equal(await pagina.locator("#lista-comprovantes [data-comprovante]").count(), 2);
    // apagar e desfazer
    await pagina.click('#lista-comprovantes [data-acao="apagar-comprovante"]');
    await pagina.waitForFunction(() => document.querySelectorAll("#lista-comprovantes [data-comprovante]").length === 1);
    await pagina.click("#btn-desfazer");
    await pagina.waitForFunction(() => document.querySelectorAll("#lista-comprovantes [data-comprovante]").length === 2 || document.querySelector("#avisos-tela").innerText.includes("de volta"));
    assert.equal((await semear(pagina, "return (await Dados.listarComprovantes({ itemId: arg })).length;", id)), 2);
  } finally { await contexto.close(); }
});

// ---------- guarda de saída e texto escapado ----------
test("formulário com texto digitado e não salvo: trocar de tela pergunta antes (Continuar editando não perde nada); o rascunho do chamado novo volta depois de recarregar", async () => {
  const { contexto, pagina } = await abrir();
  try {
    await ir(pagina, "#/chamado/novo");
    await pagina.fill("#f-disse", "Escrevi e não salvei");
    await pagina.click('.nav a[data-nav="itens"]');
    await pagina.waitForSelector("#aviso-sair:not([hidden])");
    assert.equal(await pagina.evaluate(() => location.hash), "#/chamado/novo");
    await pagina.click("#aviso-sair-continuar");
    assert.equal(await pagina.inputValue("#f-disse"), "Escrevi e não salvei");
    await pagina.waitForTimeout(700);
    await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]');
    await pagina.waitForFunction(() => document.querySelector("#f-disse")?.value === "Escrevi e não salvei");
  } finally { await contexto.close(); }
});

test("CA-13: texto digitado com marcação aparece como texto, nunca como HTML, na lista, no item e na decisão", async () => {
  const { contexto, pagina, problemas } = await abrir({ relogio: sp(2026, 11, 30, 9, 0) });
  try {
    const ruim = '<img src=x onerror="window.__x=1"><b>negrito</b>';
    const item = await criarItem(pagina, { tipo: "compra", texto: ruim, duravel: true, dataRecebimento: "2026-12-01", loja: ruim, nota: ruim });
    await criarChamado(pagina, { disse: ruim, empresa: ruim, protocolo: "<i>p</i>", orientacao: ruim, prazo: "2026-12-30", itemId: item });
    for (const h of ["#/", "#/chamados", "#/itens", "#/item/" + item]) {
      await ir(pagina, h);
      if (h === "#/itens") await pagina.click("summary:has-text('Compras')");
      assert.equal(await pagina.locator("#tela img, #tela b, #tela i").count(), 0, h);
      assert.match(await pagina.innerText("#tela"), /<img src=x|<i>p<\/i>|<b>negrito<\/b>/, h);
    }
    assert.equal(await pagina.evaluate(() => window.__x), undefined);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

// ---------- desenho: 320, 390x844 e 1280, claro e escuro ----------
const HOSTIL = { longa: "Palavra".repeat(18), email: "contato.muito.comprido.sem.espaco" + "x".repeat(40) + "@exemplo-de-empresa-com-nome-grande.com.br", semEspaco: "A".repeat(120) };
async function semearDificil(pagina) {
  const item = await criarItem(pagina, { tipo: "compra", texto: HOSTIL.semEspaco + "B".repeat(70), loja: HOSTIL.email, duravel: true, dataCompra: "2026-12-01", dataRecebimento: "2026-12-02", valor: 99999999, nota: HOSTIL.longa });
  await semear(pagina, "await Dados.criarGarantia(arg, { tipo: 'contratual', inicio: '2026-12-02', meses: 12, quem: " + JSON.stringify(HOSTIL.email) + " });", item);
  await semear(pagina, "await Dados.criarGarantia(arg, { tipo: 'estendida', inicio: '2026-12-02', fim: '2027-01-15', quem: " + JSON.stringify(HOSTIL.semEspaco) + " });", item);
  await criarItem(pagina, { tipo: "servico", texto: "Serviço antigo", dataRecebimento: "2020-01-10", duravel: true });
  await criarChamado(pagina, { disse: HOSTIL.longa + " " + HOSTIL.email, empresa: HOSTIL.semEspaco, protocolo: "P".repeat(60), com: HOSTIL.email, orientacao: HOSTIL.longa, prazo: "2026-12-30", itemId: item, canal: "whatsapp" });
  await criarChamado(pagina, { disse: "Avulso antigo", prazo: "2020-05-05", instante: Date.UTC(2020, 4, 1, 12) });
  await semear(pagina, "await Dados.criarComprovante({ itemId: arg, tipo: 'application/pdf', nome: " + JSON.stringify(HOSTIL.semEspaco.slice(0, 100)) + ", conteudo: new TextEncoder().encode('%PDF-1.4\\n%%EOF') });", item);
  return item;
}
for (const tela of TELAS3) for (const tema of ["claro", "escuro"]) {
  test(`[${tela.nome} ${tema}] todas as telas com os casos difíceis (nome de 190 letras sem espaço, e-mail de 110, dado antigo, tudo aberto): sem rolagem lateral, nada fora da janela, controles de 44 px, sem erro de console`, async () => {
    const { contexto, pagina, problemas } = await abrir({ largura: tela.largura, altura: tela.altura, tema, relogio: sp(2026, 11, 30, 9, 0) });
    try {
      const item = await semearDificil(pagina);
      const rotas = ["#/", "#/chamados", "#/chamado/novo", "#/itens", "#/item/novo", "#/item/" + item, "#/mais", "#/plano", "#/ajuda", "#/meus-dados", "#/backup"];
      for (const h of rotas) {
        await ir(pagina, h).catch((e) => { throw new Error(h + ": " + e.message); });
        await pagina.evaluate(() => { document.querySelectorAll("details").forEach((d) => { d.open = true; }); });
        if (h.startsWith("#/chamado/")) await pagina.fill("#f-disse", HOSTIL.email + HOSTIL.longa);
        const m = await medirLayout(pagina);
        assert.deepEqual(m.fora, [], `${h}: fora da janela`);
        assert.ok(m.sw <= m.w, `${h}: rolagem lateral ${m.sw} > ${m.w}`);
        assert.deepEqual(m.estoura, [], `${h}: texto estoura a própria caixa`);
        const pequenos = await pagina.evaluate(() => [...document.querySelectorAll("#app a.btn, #app button, .nav a, #app select, #app input:not([type=hidden]):not([type=file]), .barra-fixa button")].filter((e) => e.checkVisibility()).map((e) => { const r = e.getBoundingClientRect(); return { n: e.tagName + "#" + e.id + "." + e.className, h: Math.round(r.height), w: Math.round(r.width) }; }).filter((x) => x.h < 44));
        assert.deepEqual(pequenos, [], `${h}: controle abaixo de 44 px`);
        if (h === "#/chamado/novo") { await pagina.goto(site.url); await pagina.waitForSelector('html[data-pronto="1"]'); }   // o campo ficou preenchido: sai sem passar pela guarda
      }
      assert.deepEqual(problemas, []);
      await pagina.screenshot({ path: `test-results/prazos-${tela.nome}-${tema}.png`, animations: "disabled" });
    } finally { await contexto.close(); }
  });
}

test("o menu de cima: cada nome numa linha só, sem quebrar no meio da palavra, e cabe em 320, 360, 390 e 1280", async () => {
  for (const largura of [320, 360, 390, 1280]) {
    const { contexto, pagina } = await abrir({ largura, altura: 700 });
    try {
      const nav = await pagina.evaluate(() => [...document.querySelectorAll(".nav a")].map((a) => { const r = a.getBoundingClientRect(), range = document.createRange(); range.selectNodeContents(a); return { texto: a.textContent, linhas: range.getClientRects().length, h: Math.round(r.height), cabe: a.scrollWidth <= a.clientWidth + 1 }; }));
      for (const n of nav) { assert.equal(n.linhas, 1, `${largura}: "${n.texto}" quebrou em ${n.linhas} linhas`); assert.ok(n.cabe && n.h >= 44, `${largura}: ${JSON.stringify(n)}`); }
    } finally { await contexto.close(); }
  }
});

test("o menu de cima marca a tela atual (aria-current), tem 44 px e cabe nos 320 px; a troca de tela leva o foco ao título e muda o título da aba", async () => {
  const { contexto, pagina } = await abrir({ largura: 320, altura: 640 });
  try {
    await pagina.click('.nav a[data-nav="chamados"]');
    await pagina.waitForFunction(() => location.hash === "#/chamados" && document.title.startsWith("Chamados"));
    assert.equal(await pagina.getAttribute('.nav a[data-nav="chamados"]', "aria-current"), "page");
    assert.equal(await pagina.locator(".nav a[aria-current]").count(), 1);
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "t-tela");
    assert.match(await pagina.title(), /^Chamados · Prazos Fácil$/);
    const nav = await pagina.evaluate(() => [...document.querySelectorAll(".nav a")].map((a) => { const r = a.getBoundingClientRect(); return [Math.round(r.height), a.scrollWidth <= a.clientWidth + 1]; }));
    assert.ok(nav.every(([h, cabe]) => h >= 44 && cabe), JSON.stringify(nav));
  } finally { await contexto.close(); }
});

// ---------- corretor, botão cheio, contraste, decisões vistas ----------
test("corretor do aparelho nos campos de verdade: texto livre liga, nome só com maiúscula, código desliga tudo", async () => {
  const { contexto, pagina } = await abrir();
  try {
    await ir(pagina, "#/chamado/novo");
    await abrirBloco(pagina, "Mais detalhes");
    const lido = (id) => pagina.evaluate((i) => { const e = document.getElementById(i); return [e.getAttribute("spellcheck"), e.getAttribute("autocorrect"), e.getAttribute("autocapitalize")]; }, id);
    assert.deepEqual(await lido("f-disse"), ["true", "on", "sentences"]);
    assert.deepEqual(await lido("f-orientacao"), ["true", "on", "sentences"]);
    assert.deepEqual(await lido("f-empresa"), ["false", "off", "words"]);
    assert.deepEqual(await lido("f-protocolo"), ["false", "off", "off"]);
    assert.deepEqual(await lido("f-dias"), ["false", "off", "off"]);
    assert.equal(await pagina.getAttribute("html", "lang"), "pt-BR");
    await ir(pagina, "#/item/novo");
    assert.deepEqual(await lido("f-nota"), ["true", "on", "sentences"]);
    assert.deepEqual(await lido("f-valor"), ["false", "off", "off"]);
    assert.deepEqual(await lido("f-texto"), ["false", "off", "words"]);
  } finally { await contexto.close(); }
});

test("conferência 10: cada tela tem no máximo um botão cheio (primario) visível", async () => {
  const { contexto, pagina } = await abrir();
  try {
    const id = await criarItem(pagina, { texto: "Geladeira", tipo: "compra", dataCompra: "2026-03-10", dataRecebimento: "2026-03-10", duravel: true });
    const c = await criarChamado(pagina, { disse: "Teste" });
    for (const h of ["#/", "#/chamados", "#/itens", "#/mais", "#/plano", "#/ajuda", "#/meus-dados", "#/backup", "#/chamado/novo", "#/item/novo", "#/item/" + id, "#/chamado/" + c]) {
      await ir(pagina, h);
      const n = await pagina.evaluate(() => [...document.querySelectorAll(".btn.primario")].filter((b) => b.checkVisibility() && !b.closest("[hidden]")).length);
      assert.ok(n <= 1, `${h}: ${n} botões cheios`);
    }
  } finally { await contexto.close(); }
});

function luminancia([r, g, b]) { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); }
const razao = (a, b) => { const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
for (const tema of ["claro", "escuro"]) {
  test(`contraste das telas novas no tema ${tema}: texto, dica, menu e selos têm pelo menos 4,5:1 (mira: 5)`, async () => {
    const { contexto, pagina } = await abrir({ tema, relogio: DIA_22 });
    try {
      await criarChamado(pagina, { empresa: "Loja Exemplo", protocolo: "ABC-123", disse: "Prometeram para hoje.", prazo: "2026-12-22", instante: DIA_22.getTime() });
      await criarItem(pagina, { texto: "Notebook", tipo: "compra", dataCompra: "2026-12-01", dataRecebimento: "2026-12-05", duravel: true });
      const pares = [];
      for (const h of ["#/", "#/chamados", "#/itens", "#/ajuda"]) {
        await ir(pagina, h);
        pares.push(...await pagina.evaluate(() => {
          const rgb = (s) => (s.match(/[\d.]+/g) || []).slice(0, 4).map(Number);
          const fundo = (e) => { for (let n = e; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.length === 3 || (c.length === 4 && c[3] > 0.99)) return c.slice(0, 3); } return [255, 255, 255]; };
          return [...document.querySelectorAll("#app h1, #app h2, #app p, #app li, #app .dica, #app .selo, #app .btn, .nav a, #app summary, #app label, #app dt, #app dd")].filter((e) => e.checkVisibility() && e.textContent.trim() && !e.disabled).slice(0, 80)
            .map((e) => ({ t: e.tagName + "." + e.className + " " + e.textContent.trim().slice(0, 24), fg: rgb(getComputedStyle(e).color).slice(0, 3), bg: fundo(e) }));
        }));
      }
      assert.ok(pares.length > 20, "poucos elementos medidos: " + pares.length);
      const ruins = pares.filter((p) => razao(p.fg, p.bg) < 4.5).map((p) => `${p.t} ${razao(p.fg, p.bg).toFixed(2)}`);
      assert.deepEqual(ruins, []);
    } finally { await contexto.close(); }
  });
}

test("'Apagar tudo' também apaga as decisões marcadas como resolvidas neste aparelho", async () => {
  const { contexto, pagina } = await abrir({ relogio: DIA_22 });
  try {
    await criarChamado(pagina, { empresa: "Loja", disse: "x", prazo: "2026-12-22", instante: DIA_22.getTime() });
    await ir(pagina, "#/");
    await pagina.click('[data-acao="resolvi"]');
    await pagina.waitForFunction(() => /decisoes-vistas/.test(Object.keys(localStorage).join()));
    await ir(pagina, "#/meus-dados");
    await pagina.click("#btn-apagar-tudo");
    await pagina.waitForSelector("[id^=apagar-digitar-]");
    await pagina.fill("[id^=apagar-digitar-]", "APAGAR");
    await pagina.click("[id^=apagar-de-vez-]");
    await pagina.waitForFunction(() => !/decisoes-vistas/.test(Object.keys(localStorage).join()));
  } finally { await contexto.close(); }
});

test("rascunho: salvar logo depois de digitar (com a gravação do rascunho ainda na espera) não deixa rascunho para trás, no item e no chamado", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    for (const [hash, campo, valor, aoSalvar, destino] of [["#/item/novo", "f-texto", "Cadeira", "salvar-item", /^#\/item\//], ["#/chamado/novo", "f-disse", "Prometeram ligar", "salvar-chamado", /^#\/chamados$/]]) {
      await ir(pagina, hash);
      await pagina.evaluate(([c, v, s]) => {   // digita e salva no mesmo instante: o rascunho (espera de 0,5 s) ainda não foi escrito
        if (document.getElementById("f-tipo")) document.getElementById("f-tipo").value = "servico";
        const e = document.getElementById(c); e.value = v; e.dispatchEvent(new Event("input", { bubbles: true }));
        document.getElementById(s).click();
      }, [campo, valor, aoSalvar]);
      await pagina.waitForFunction((r) => new RegExp(r).test(location.hash), destino.source);
      await pagina.waitForTimeout(1000);
      assert.deepEqual(await pagina.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(":rascunho:"))), [], hash + ": o rascunho renasceu depois de salvar");
    }
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("rascunho: salvar logo não é o único caso: salvar com o rascunho já escrito também o apaga, no item e no chamado", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    const rascunhos = () => pagina.evaluate(() => Object.keys(localStorage).filter((k) => k.includes(":rascunho:")).length);
    for (const [hash, campo, salvar, destino] of [["#/item/novo", "#f-texto", "#salvar-item", /^#\/item\/(?!novo)/], ["#/chamado/novo", "#f-disse", "#salvar-chamado", /^#\/chamados$/]]) {
      await ir(pagina, hash);
      if (await pagina.locator("#f-duravel").count()) await pagina.selectOption("#f-duravel", "sim");
      await pagina.fill(campo, "Cadeira"); await pagina.waitForTimeout(800);
      assert.equal(await rascunhos(), 1, hash + ": o rascunho foi escrito");
      await pagina.click(salvar);
      await pagina.waitForFunction((r) => new RegExp(r).test(location.hash), destino.source);
      await pagina.waitForTimeout(700);
      assert.equal(await rascunhos(), 0, hash + ": o rascunho sobrou depois de salvar");
    }
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("atalhos do ícone (manifest): 'Novo item' abre o formulário do item e 'Backup' abre o backup; as rotas do manifest existem", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    const manifest = await (await pagina.request.get(site.url + "manifest.webmanifest")).json();
    assert.deepEqual(manifest.shortcuts.map((a) => a.url), ["./#/item/novo", "./#/backup"]);
    for (const [url, seletor] of [[manifest.shortcuts[0].url, "#form-item"], [manifest.shortcuts[1].url, "#sec-backup:not([hidden])"]]) {
      await pagina.goto(new URL(url, site.url).href); await pagina.reload();
      await pagina.waitForSelector(seletor);
    }
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

// Revisão do atacante (02/01/2027), achado médio: o cartão de GRUPO dizia "acabando: testar o produto agora" quando todas as garantias do item tinham vencido ontem.
test("Grupo de garantias: todas venceram ontem (31/12/2026, hoje 01/01/2027) diz 'venceram ontem' e não manda testar (produto e serviço); grupo misto segue 'acabando'", async () => {
  const { contexto, pagina, problemas } = await abrir({ relogio: sp(2027, 0, 1, 10, 0) });
  try {
    await semear(pagina, `
      for (const [texto, tipo, fim2] of [['Geladeira', 'compra', '2026-12-31'], ['Pintura', 'servico', '2026-12-31'], ['Fogão', 'compra', '2027-01-05']]) {
        const i = await Dados.criarItem({ tipo, texto, duravel: false, dataRecebimento: '2025-06-01' }, { plano: 'pago' });
        await Dados.criarGarantia(i.id, { tipo: 'contratual', inicio: '2026-06-01', fim: '2026-12-31' });
        await Dados.criarGarantia(i.id, { tipo: 'estendida', inicio: '2026-06-01', fim: fim2 });
      }`);
    await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]'); await pagina.waitForSelector("#lista-decisoes");
    const titulo = (nome) => pagina.locator("#lista-decisoes > li[data-grupo]", { hasText: nome }).locator(".cartao-titulo").first().innerText();
    assert.equal((await titulo("Geladeira")).trim(), "Garantias de Geladeira venceram ontem");
    assert.equal((await titulo("Pintura")).trim(), "Garantias de Pintura venceram ontem");
    assert.equal((await titulo("Fogão")).trim(), "Garantias de Fogão acabando: testar o produto agora", "misto: uma ainda não venceu");
    for (const nome of ["Geladeira", "Pintura"]) assert.doesNotMatch(await pagina.locator("#lista-decisoes > li[data-grupo]", { hasText: nome }).innerText(), /testar|conferir o serviço|acabando/);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});
