// Muse, achado 38 (02/01/2027): o app vigiava a virada do dia sem dizer nada a quem estava no meio de um formulário. Agora, com texto digitado
// e não salvo, a tela não muda sozinha: aparece "Já é 23/12. Ver o dia de hoje" e o texto fica. Sem formulário sujo, nenhum aviso.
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

test("Com texto digitado e não salvo, a virada do dia não mexe na tela: avisa 'Já é 23/12. Ver o dia de hoje' e o texto fica; tocar no aviso o tira", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    await ir(pagina, "#/chamado/novo");
    await pagina.fill("#f-disse", "Disseram que o técnico passa amanhã.");
    assert.equal(await pagina.locator("#aviso-dia").count(), 0, "antes da meia-noite não há aviso");
    await contexto.clock.runFor(4 * 60 * 1000);   // 00h02 de 23/12
    await pagina.waitForSelector("#aviso-dia");
    assert.match((await pagina.innerText("#aviso-dia")).trim(), /^Já é 23\/12\. Ver o dia de hoje$/);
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
