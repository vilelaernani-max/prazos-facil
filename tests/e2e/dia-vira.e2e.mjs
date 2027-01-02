// Muse, achado 38 (02/01/2027): o app vigiava a virada do dia sem dizer nada a quem estava no meio de um formulário. Agora, com texto digitado
// e não salvo, a tela não muda sozinha: aparece "Já é 23/12. Toque para fechar este aviso" e o texto fica. Sem formulário sujo, nenhum aviso.
// Relógio fixado no caso (context.clock), em hora de São Paulo.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servir, abrirNavegador } from "./ajuda.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const sp = (a, m, d, h = 0, mi = 0) => new Date(Date.UTC(a, m, d, h + 3, mi));
const DIA_22_23H58 = sp(2026, 11, 22, 23, 58);

async function abrir() {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR" });
  await contexto.clock.install({ time: DIA_22_23H58 });
  const pagina = await contexto.newPage(), problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  return { contexto, pagina, problemas };
}
const ir = async (pagina, hash) => { await pagina.evaluate((h) => { location.hash = h; }, hash); await pagina.waitForSelector("#form-chamado"); };

test("Com texto digitado e não salvo, a virada do dia não mexe na tela: avisa 'Já é 23/12. Toque para fechar este aviso' e o texto fica; tocar no aviso o tira", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    await ir(pagina, "#/chamado/novo");
    await pagina.fill("#f-disse", "Disseram que o técnico passa amanhã.");
    assert.equal(await pagina.locator("#aviso-dia").count(), 0, "antes da meia-noite não há aviso");
    await contexto.clock.runFor(4 * 60 * 1000);   // 00h02 de 23/12
    await pagina.waitForSelector("#aviso-dia");
    assert.match((await pagina.innerText("#aviso-dia")).trim(), /^Já é 23\/12\. Toque para fechar este aviso$/);
    assert.equal(await pagina.inputValue("#f-disse"), "Disseram que o técnico passa amanhã.", "o que a pessoa digitou fica");
    assert.equal(await pagina.locator("#aviso-dia").count(), 1, "um aviso só, mesmo depois de outros minutos");
    await contexto.clock.runFor(3 * 60 * 1000);
    assert.equal(await pagina.locator("#aviso-dia").count(), 1);
    await pagina.click("#aviso-dia");
    assert.equal(await pagina.locator("#aviso-dia").count(), 0, "tocar tira o aviso");
    assert.equal(await pagina.inputValue("#f-disse"), "Disseram que o técnico passa amanhã.", "e o texto continua lá");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("Sem formulário com texto não salvo, a virada do dia não mostra aviso nenhum", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    await ir(pagina, "#/chamado/novo");   // formulário aberto mas sem nada digitado
    await contexto.clock.runFor(4 * 60 * 1000);
    assert.equal(await pagina.locator("#aviso-dia").count(), 0);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

// Revisão do atacante (02/01/2027), X11, X12, X13, X16: o aviso é um botão dentro de uma região de status; tocar nele leva o foco à tela e vira o dia; a segunda virada deixa um aviso só; salvar o formulário tira o aviso na hora.
async function comAviso(pagina, contexto) {
  await ir(pagina, "#/chamado/novo");
  await pagina.fill("#f-disse", "Disseram que o técnico passa amanhã.");
  await contexto.clock.runFor(4 * 60 * 1000);
  await pagina.waitForSelector("#aviso-dia");
}
test("X16: o aviso é um botão (role button) dentro de uma região de status, e o botão não carrega role próprio; Enter no aviso leva o foco à tela (não ao BODY) e vira o dia (X12: 'dia-virou' dispara uma vez)", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    await pagina.evaluate(() => { window.__viradas = 0; document.addEventListener("dia-virou", () => { window.__viradas++; }); });
    await comAviso(pagina, contexto);
    assert.equal(await pagina.getByRole("status").getByRole("button", { name: /^Já é 23\/12/ }).count(), 1, "botão dentro de status");
    assert.equal(await pagina.locator("#aviso-dia").getAttribute("role"), null, "o botão não tem role próprio");
    assert.equal(await pagina.evaluate(() => window.__viradas), 0, "antes do toque o dia não virou para a tela");
    await pagina.focus("#aviso-dia");
    await pagina.keyboard.press("Enter");
    assert.equal(await pagina.locator("#aviso-dia").count(), 0);
    assert.equal(await pagina.evaluate(() => window.__viradas), 1, "tocar no aviso vira o dia (dispara dia-virou)");
    assert.equal(await pagina.evaluate(() => document.activeElement && document.activeElement.id), "app", "o foco vai à tela, não ao BODY");
    assert.equal(await pagina.inputValue("#f-disse"), "Disseram que o técnico passa amanhã.");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("X13: uma segunda virada seguida (24/12) deixa UM aviso só, com o dia novo", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    await comAviso(pagina, contexto);
    await contexto.clock.runFor(24 * 60 * 60 * 1000);   // mais um dia, com o formulário ainda aberto
    await pagina.waitForFunction(() => /24\/12/.test((document.querySelector("#aviso-dia") || {}).textContent || ""));
    assert.equal(await pagina.locator("#aviso-dia").count(), 1, "um aviso só");
    assert.equal(await pagina.getByRole("status").getByRole("button").count(), 1);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("X11: depois de salvar o formulário o aviso some na hora, sem esperar o minuto da próxima conferência", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    await comAviso(pagina, contexto);
    await pagina.click("#salvar-chamado");
    for (let volta = 0; volta < 20 && (await pagina.locator("#aviso-dia").count()) > 0; volta++) await contexto.clock.runFor(100);   // 2 s no máximo, bem abaixo dos 60 s da conferência
    assert.equal(await pagina.locator("#aviso-dia").count(), 0, "o aviso saiu junto com o salvar");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("X11b: sair sem salvar também tira o aviso na hora", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    await comAviso(pagina, contexto);
    await pagina.evaluate(() => { location.hash = "#/itens"; });
    await pagina.waitForSelector("#aviso-sair-sair");
    await pagina.click("#aviso-sair-sair");
    for (let volta = 0; volta < 20 && (await pagina.locator("#aviso-dia").count()) > 0; volta++) await contexto.clock.runFor(100);
    assert.equal(await pagina.locator("#aviso-dia").count(), 0);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});
