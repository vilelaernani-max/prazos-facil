// Leva de correções da revisão de contas (29/12/2026): um teste de navegador por achado. Cada teste falhava em 821a530 e passa depois (saídas em tests/mutacoes.md).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";
import { textoDoPdf } from "../apoio/pdf-simples.mjs";
import { readFileSync } from "node:fs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const sp = (a, m, d, h = 0, mi = 0, s = 0) => new Date(Date.UTC(a, m, d, h + 3, mi, s));
async function abrir({ largura = 390, altura = 844, relogio = null, plano = "pago", hash = "" } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, acceptDownloads: true, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR" });
  if (relogio) await contexto.clock.install({ time: relogio });
  await contexto.addInitScript(() => { Object.defineProperty(navigator, "pdfViewerEnabled", { get: () => false }); });
  const pagina = await contexto.newPage(), problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  await pagina.goto(site.url + hash);
  await pagina.waitForSelector('html[data-pronto="1"]');
  await pagina.evaluate((p) => { AppMolde.plano = p; }, plano);
  return { contexto, pagina, problemas };
}
async function ir(pagina, hash) {
  await pagina.evaluate((h) => { location.hash = h; }, hash);
  await pagina.waitForFunction((h) => location.hash === h && document.documentElement.getAttribute("data-pronto") === "1", hash);
  await pagina.waitForFunction(() => document.querySelector("#tela").children.length > 0 || !document.querySelector("#sec-backup").hidden);
}
const semear = (pagina, fn, arg) => pagina.evaluate(`(async () => { const arg = ${JSON.stringify(arg ?? null)}; ${fn} })()`);
const criarItem = (pagina, c) => semear(pagina, "return (await Dados.criarItem(arg, { plano: 'pago' })).id;", c);
const chamados = (pagina) => semear(pagina, "return await Dados.listarChamados();");
const garantias = (pagina, id) => semear(pagina, "return await Dados.listarGarantias(arg);", id);
async function abrirBloco(pagina, texto) { const d = pagina.locator("details", { has: pagina.locator(`summary:has-text("${texto}")`) }); if (!(await d.evaluate((e) => e.open))) await d.locator("summary").click(); }
const REAL = (p) => p.filter((x) => !/Failed to load resource|net::ERR/.test(x));
const PDF_MINI = `const u = new Uint8Array(40); u.set(new TextEncoder().encode("%PDF-1.4\\n"));`;

// ---------- A3 e M9: quando foi o contato ----------
test("A3: o campo 'Quando foi o contato' vale como instante e como base do prazo em dias úteis (contato 22/12, digitado 23/12, 5 dias úteis = 30/12/2026); em branco vale agora (31/12)", async () => {
  const { contexto, pagina, problemas } = await abrir({ relogio: sp(2026, 11, 23, 16, 10) });
  try {
    await ir(pagina, "#/chamado/novo");
    await pagina.fill("#f-empresa", "Loja Exemplo"); await pagina.fill("#f-disse", "Pedi o reparo.");
    await abrirBloco(pagina, "Mais detalhes");
    await pagina.selectOption("#f-modo", "dias"); await pagina.fill("#f-dias", "5");
    assert.match(await pagina.innerText("#prazo-previa"), /31\/12\/2026/, "em branco: conta de hoje (23/12)");
    await pagina.fill("#f-contato", "2026-12-22T14:30");
    assert.match(await pagina.innerText("#prazo-previa"), /30\/12\/2026/, "a prévia usa o dia do contato");
    await pagina.click("#salvar-chamado");
    await pagina.waitForFunction(() => location.hash === "#/chamados");
    const [c] = await chamados(pagina);
    assert.equal(c.prazo, "2026-12-30");
    assert.equal(new Date(c.instante).toISOString(), "2026-12-22T17:30:00.000Z", "o instante é o do contato (14h30 em Brasília)");
    await ir(pagina, "#/chamado/" + c.id);
    assert.equal(await pagina.inputValue("#f-contato"), "2026-12-22T14:30", "ao editar o campo mostra o contato");
    await pagina.fill("#f-contato", "2027-02-01T10:00");
    await pagina.click("#salvar-chamado");
    await pagina.waitForSelector("#f-contato-erro:not(:empty)");
    assert.match(await pagina.innerText("#f-contato-erro"), /já passaram/);
    assert.equal(await pagina.getAttribute("#f-contato", "aria-invalid"), "true");
    assert.deepEqual(REAL(problemas), []);
  } finally { await contexto.close(); }
});

test("M9: formulário aberto antes da meia-noite e salvo depois: o instante e a base do prazo são do mesmo dia (23/12: 5 dias úteis = 31/12)", async () => {
  const { contexto, pagina, problemas } = await abrir({ relogio: sp(2026, 11, 22, 23, 59, 50) });
  try {
    await ir(pagina, "#/chamado/novo");
    await pagina.fill("#f-disse", "Pedi o reparo.");
    await abrirBloco(pagina, "Mais detalhes");
    await pagina.selectOption("#f-modo", "dias"); await pagina.fill("#f-dias", "5");
    await contexto.clock.setSystemTime(sp(2026, 11, 23, 0, 0, 30));
    await pagina.click("#salvar-chamado");
    await pagina.waitForFunction(() => location.hash === "#/chamados");
    const [c] = await chamados(pagina);
    const diaDoInstante = new Date(c.instante - 3 * 3600e3).toISOString().slice(0, 10);
    assert.equal(diaDoInstante, "2026-12-23");
    assert.equal(c.prazo, "2026-12-31", "a base do prazo é o mesmo 23/12 do instante");
    assert.deepEqual(REAL(problemas), []);
  } finally { await contexto.close(); }
});

// ---------- B2: singular e o texto ao editar chamado antigo ----------
test("B2: 'Em 1 dia útil' no singular e a dica não diz 'amanhã' (o chamado pode ser antigo)", async () => {
  const { contexto, pagina } = await abrir({ relogio: sp(2026, 11, 22, 16, 10) });
  try {
    await ir(pagina, "#/chamado/novo");
    await abrirBloco(pagina, "Mais detalhes");
    await pagina.selectOption("#f-modo", "dias"); await pagina.fill("#f-dias", "1");
    assert.match(await pagina.innerText("#prazo-previa"), /Em 1 dia útil dá 23\/12\/2026/);
    await pagina.fill("#f-dias", "2");
    assert.match(await pagina.innerText("#prazo-previa"), /Em 2 dias úteis/);
    assert.doesNotMatch(await pagina.innerText("#f-dias-dica"), /amanhã/);
    assert.match(await pagina.innerText("#f-dias-dica"), /dia seguinte ao contato/);
  } finally { await contexto.close(); }
});

// ---------- A4: corrigir o recebimento ----------
async function itemComGarantias(pagina) {
  const id = await criarItem(pagina, { tipo: "compra", texto: "Geladeira", duravel: true, dataCompra: "2026-12-01", dataRecebimento: "2026-12-01" });
  await semear(pagina, "await Dados.criarGarantia(arg, { tipo: 'contratual', inicio: '2026-12-01', meses: 12 }); await Dados.criarGarantia(arg, { tipo: 'estendida', inicio: '2027-12-01', meses: 6 });", id);
  return id;
}
test("A4: corrigir o recebimento pergunta se a garantia contratual que contava dele acompanha (sim move o início; não mantém); a estendida de outro início e a legal não entram na pergunta", async () => {
  const { contexto, pagina, problemas } = await abrir({ relogio: sp(2026, 11, 22, 16, 10) });
  try {
    for (const resposta of ["acompanha", "mantem"]) {
      const id = await itemComGarantias(pagina);
      await ir(pagina, "#/item/" + id + "/editar");
      await pagina.fill("#f-dataRecebimento", "2026-12-10");
      await pagina.click("#salvar-item");
      await pagina.waitForSelector("#pergunta-garantia");
      assert.match(await pagina.innerText("#pergunta-garantia"), /01\/12\/2026 para 10\/12\/2026/);
      assert.equal(await pagina.evaluate(() => document.activeElement.id), "garantia-acompanha", "o foco vai ao primeiro botão");
      await pagina.click("#garantia-" + resposta);
      await pagina.waitForFunction((i) => location.hash === "#/item/" + i, id);
      const gs = await garantias(pagina, id);
      assert.equal(gs.find((g) => g.tipo === "contratual").inicio, resposta === "acompanha" ? "2026-12-10" : "2026-12-01");
      assert.equal(gs.find((g) => g.tipo === "estendida").inicio, "2027-12-01", "a estendida que não contava do recebimento fica");
      assert.match(await pagina.innerText("#lista-garantias"), resposta === "acompanha" ? /Garantia contratual[\s\S]*10\/12\/2026/ : /Garantia contratual[\s\S]*01\/12\/2026/);
      assert.match(await pagina.innerText("#lista-garantias"), /Garantia legal[\s\S]*10\/12\/2026/, "a legal sempre acompanha");
    }
    const id = await criarItem(pagina, { tipo: "servico", texto: "Pintura", dataRecebimento: "2026-12-01" });
    await ir(pagina, "#/item/" + id + "/editar");
    await pagina.fill("#f-dataRecebimento", "2026-12-05"); await pagina.click("#salvar-item");
    await pagina.waitForFunction((i) => location.hash === "#/item/" + i, id);   // sem garantia que dependa: não pergunta
    assert.deepEqual(REAL(problemas), []);
  } finally { await contexto.close(); }
});

// ---------- M2: estendida não abre com início = recebimento ----------
test("M2: ao escolher 'estendida' o início sugerido é o dia seguinte ao fim da contratual (ou fica em branco), nunca o recebimento; voltar a 'contratual' devolve o padrão; mexer na data respeita a pessoa", async () => {
  const { contexto, pagina } = await abrir({ relogio: sp(2026, 11, 22, 16, 10) });
  try {
    const id = await criarItem(pagina, { tipo: "compra", texto: "Geladeira", duravel: true, dataRecebimento: "2026-12-01" });
    await ir(pagina, "#/item/" + id);
    await abrirBloco(pagina, "Adicionar garantia");
    assert.equal(await pagina.inputValue("#f-ginicio"), "2026-12-01");
    await pagina.selectOption("#f-gtipo", "estendida");
    assert.equal(await pagina.inputValue("#f-ginicio"), "", "sem contratual: em branco");
    await pagina.selectOption("#f-gtipo", "contratual");
    assert.equal(await pagina.inputValue("#f-ginicio"), "2026-12-01");
    await pagina.fill("#f-gmeses", "12"); await pagina.click("#salvar-garantia");
    await pagina.waitForSelector('[data-garantia="contratual"]');
    await abrirBloco(pagina, "Adicionar garantia");
    await pagina.selectOption("#f-gtipo", "estendida");
    assert.equal(await pagina.inputValue("#f-ginicio"), "2027-12-02", "um dia depois do fim da contratual (01/12/2027)");
    await pagina.fill("#f-ginicio", "2028-01-15"); await pagina.selectOption("#f-gtipo", "contratual"); await pagina.selectOption("#f-gtipo", "estendida");
    assert.equal(await pagina.inputValue("#f-ginicio"), "2028-01-15", "a data que a pessoa digitou não é trocada");
  } finally { await contexto.close(); }
});

// ---------- B6: o campo valor seleciona ao focar ----------
test("B6: tocar no valor já preenchido seleciona tudo; digitar 50 dá R$ 50,00, não 1.250,0050", async () => {
  const { contexto, pagina } = await abrir();
  try {
    const id = await criarItem(pagina, { tipo: "compra", texto: "Geladeira", duravel: true, valor: 125000 });
    await ir(pagina, "#/item/" + id + "/editar");
    assert.equal(await pagina.inputValue("#f-valor"), "1.250,00");
    await pagina.click("#f-valor");
    await pagina.keyboard.type("50");
    assert.equal(await pagina.inputValue("#f-valor"), "50");
  } finally { await contexto.close(); }
});

// ---------- M1: duas garantias no mesmo dia ----------
test("M1: duas garantias do mesmo item que acabam no mesmo dia: cada decisão leva o evento da sua garantia (título e UID certos) e 'Já resolvi' de uma não cala a outra; o evento da garantia traz o lembrete de 30 dias", async () => {
  const { contexto, pagina, problemas } = await abrir({ relogio: sp(2026, 11, 29, 10, 0) });
  try {
    const id = await criarItem(pagina, { tipo: "compra", texto: "Geladeira", duravel: true, dataRecebimento: "2026-01-01" });
    await semear(pagina, "await Dados.criarGarantia(arg, { tipo: 'contratual', inicio: '2026-01-01', fim: '2027-01-05' }); await Dados.criarGarantia(arg, { tipo: 'estendida', inicio: '2026-06-01', fim: '2027-01-05' });", id);
    await ir(pagina, "#/");
    await pagina.waitForSelector('[data-decisao]');
    const cartoes = pagina.locator('[data-decisao*="contratual"], [data-decisao*="estendida"]');
    assert.equal(await cartoes.count(), 2);
    const estendida = pagina.locator('[data-decisao*="estendida"]');
    const [dl] = await Promise.all([pagina.waitForEvent("download"), estendida.locator('[data-acao="agenda"]').click()]);
    const ics = readFileSync(await dl.path(), "utf8").replace(/\r\n /g, "");   // desdobra as linhas longas
    assert.match(ics, /SUMMARY:Garantia estendida/);
    assert.doesNotMatch(ics, /SUMMARY:Garantia contratual/);
    assert.match(ics, /TRIGGER:-P1D/);   // faltam 7 dias: o lembrete de 30 e o de 7 já passaram (0.1.1); o de 30 dias com folga está em leitores-011.e2e.mjs
    const gs = await garantias(pagina, id);
    assert.ok(ics.includes("UID:" + id + "-" + gs.find((g) => g.tipo === "estendida").id + "@prazos-facil"), "UID com o id da garantia");
    await estendida.locator('[data-acao="resolvi"]').click();
    await pagina.waitForFunction(() => document.querySelectorAll('[data-decisao*="estendida"]').length === 0);
    assert.equal(await pagina.locator('[data-decisao*="contratual"]').count(), 1, "a da contratual continua");
    assert.deepEqual(REAL(problemas), []);
  } finally { await contexto.close(); }
});

// ---------- A1: restaurar e conferir dizem os chamados ----------
test("A1: restaurar um backup que só tem chamados diz '1 chamado' na confirmação e no resultado (nunca '0 itens'); o Conferir também", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    await semear(pagina, "await Dados.criarChamado({ disse: 'Pedi o reparo.' });");
    await ir(pagina, "#/backup");
    const texto = await pagina.evaluate(async () => Backup.exportar(await Armazenamento.listarTudo(), { app: "prazos-facil", versaoApp: "0.1.0", criadoEm: "2026-12-28T10:00:00-03:00" }));
    await pagina.setInputFiles("#arquivo-backup", { name: "r.json", mimeType: "application/json", buffer: Buffer.from(texto) });
    await pagina.waitForSelector("#confirmar-restauro");
    const conf = await pagina.innerText("#confirmar-restauro");
    assert.match(conf, /traz 1 chamado/); assert.match(conf, /neste aparelho \(1 chamado\)/); assert.doesNotMatch(conf, /0 itens/);
    await pagina.click("#btn-substituir");
    await pagina.waitForFunction(() => /Backup restaurado/.test(document.getElementById("status").textContent));
    assert.match(await pagina.innerText("#status"), /Backup restaurado: 1 chamado\./);
    await pagina.setInputFiles("#arquivo-conferir", { name: "c.json", mimeType: "application/json", buffer: Buffer.from(texto) });
    await pagina.waitForSelector("#resultado-conferir");
    await pagina.waitForFunction(() => /Neste aparelho agora/.test(document.getElementById("resultado-conferir").innerText));
    const r = await pagina.innerText("#resultado-conferir");
    assert.match(r, /Total no backup: 1 chamado\./); assert.match(r, /Neste aparelho agora há 1 chamado: a mesma quantidade\./); assert.doesNotMatch(r, /0 itens/);
    assert.deepEqual(REAL(problemas), []);
  } finally { await contexto.close(); }
});

// ---------- A5: o dossiê lista o comprovante do chamado ----------
test("A5: o dossiê do item lista o comprovante guardado num chamado do item (e não diz 'Nenhum comprovante'); o dossiê de chamados mostra o comprovante de cada chamado", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    const id = await criarItem(pagina, { tipo: "compra", texto: "Geladeira", duravel: true, dataRecebimento: "2026-12-01" });
    const cid = await semear(pagina, "return (await Dados.criarChamado({ itemId: arg, empresa: 'Loja', disse: 'Pedi o reparo.' })).id;", id);
    await semear(pagina, PDF_MINI + " await Dados.criarComprovante({ chamadoId: arg, tipo: 'application/pdf', nome: 'email-da-loja.pdf', conteudo: u });", cid);
    await ir(pagina, "#/item/" + id);
    await pagina.click('[data-acao="dossie"]');
    await pagina.waitForSelector("#previa-pdf .dossie-pagina");
    let t = await pagina.evaluate(() => [...document.querySelectorAll("#previa-pdf .dossie-linha")].map((l) => l.textContent).join("\n"));
    assert.match(t, /email-da-loja\.pdf/); assert.doesNotMatch(t, /Nenhum comprovante/);
    const [dl] = await Promise.all([pagina.waitForEvent("download"), pagina.click("#previa-pdf-salvar")]);
    assert.match(textoDoPdf(readFileSync(await dl.path())), /email-da-loja\.pdf/, "o PDF baixado também");
    await ir(pagina, "#/chamados");
    await pagina.click('[data-acao="dossie"]');
    await pagina.waitForSelector("#previa-pdf .dossie-pagina");
    t = await pagina.evaluate(() => [...document.querySelectorAll("#previa-pdf .dossie-linha")].map((l) => l.textContent).join("\n"));
    assert.match(t, /Comprovantes guardados: email-da-loja\.pdf/);
    assert.deepEqual(REAL(problemas), []);
  } finally { await contexto.close(); }
});

// ---------- M3: o erro vai para o campo certo ----------
test("M3: o erro de gravação vai para o campo que o motivo cita (loja, nota...), não sempre para o nome", async () => {
  const { contexto, pagina } = await abrir();
  try {
    const r = await pagina.evaluate(() => {
      const f = { texto: "T", loja: "L", nota: "N" };
      return [Telas.campoDoErro(f, { detalhe: "loja fora da faixa válida" }, "P"), Telas.campoDoErro(f, { detalhe: "o texto passa de 200" }, "P"), Telas.campoDoErro(f, { detalhe: "" }, "P"), Telas.campoDoErro(f, null, "P")];
    });
    assert.deepEqual(r, ["L", "T", "P", "P"]);
  } finally { await contexto.close(); }
});

// ---------- item 7 e M5: o peso ao anexar ----------
test("item 7 e M5: o aviso de peso conta o backup com senha (4/3) e anexar o PDF que faria passar do limite do backup é recusado com a conta e o que fazer", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    const id = await criarItem(pagina, { tipo: "compra", texto: "Câmera", duravel: true });
    const semearPdfs = (n) => semear(pagina, `const u = new Uint8Array(2 * 1024 * 1024); u.set(new TextEncoder().encode("%PDF-1.4\\n")); for (let i = 0; i < arg.n; i++) { u[20] = i + 1; await Dados.criarComprovante({ itemId: arg.id, tipo: "application/pdf", nome: "nota-" + i + ".pdf", conteudo: u.slice() }); }`, { n, id });
    await semearPdfs(11);   // 11 x 2 MiB = 29,3 MiB no arquivo; com senha 39,1 MiB (78%): sem aviso
    await ir(pagina, "#/item/" + id);
    await pagina.waitForSelector("#lista-comprovantes li");
    assert.equal(await pagina.locator("#aviso-peso-comprovantes:not([hidden])").count(), 0);
    await semearPdfs(1);   // 12 x 2 MiB = 32 MiB; com senha 42,7 MiB (85%): aviso, que fala do backup com senha
    await ir(pagina, "#/mais"); await ir(pagina, "#/item/" + id);
    await pagina.waitForSelector("#aviso-peso-comprovantes:not([hidden])");
    assert.match(await pagina.innerText("#aviso-peso-comprovantes"), /backup com senha[\s\S]*4\d MB de 50 MB/);
    await ir(pagina, "#/backup");
    await pagina.waitForSelector("#aviso-peso-backup:not([hidden])");
    assert.match(await pagina.innerText("#aviso-peso-backup"), /backup com senha/);
    await semearPdfs(6);   // 18 PDFs = 48 MiB no arquivo: o próximo passaria dos 50 MB do backup
    await ir(pagina, "#/mais"); await ir(pagina, "#/item/" + id);
    await pagina.waitForSelector("#lista-comprovantes li");
    const antes = (await pagina.locator("#lista-comprovantes li").count());
    const pdf = Buffer.concat([Buffer.from("%PDF-1.4\n"), Buffer.alloc(1024 * 1024)]);
    await pagina.setInputFiles("#f-arquivo", { name: "mais-um.pdf", mimeType: "application/pdf", buffer: pdf });
    await pagina.waitForFunction(() => document.getElementById("erro-comprovante").textContent.length > 0);
    assert.match(await pagina.innerText("#erro-comprovante"), /limite do backup \(50 MB\)[\s\S]*apague/i);
    assert.equal(await pagina.locator("#lista-comprovantes li").count(), antes, "nada foi gravado");
    const lay = await medirLayout(pagina);
    assert.equal(lay.sw <= lay.w, true);
    assert.deepEqual(REAL(problemas), []);
  } finally { await contexto.close(); }
});
