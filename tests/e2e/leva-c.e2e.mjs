// Leva C da auditoria da Muse (30/12/2026): o que só se prova na tela. Cada teste falhava na cabeça ee37436.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servir, abrirNavegador } from "./ajuda.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

async function abrir(rota, largura = 390) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: 844 }, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR" });
  const p = await contexto.newPage();
  p.problemas = [];
  p.on("pageerror", (e) => p.problemas.push("erro de página: " + e.message));
  await p.goto(site.url + rota);
  await p.waitForSelector('html[data-pronto="1"]');
  return { contexto, p };
}

test("C16: Apagar tudo conta itens, garantias, chamados E comprovantes que serão apagados (em 320 e 390, sem rolagem lateral)", async () => {
  for (const largura of [320, 390]) {
    const { contexto, p } = await abrir("#/meus-dados", largura);
    try {
      await p.evaluate(async () => {
        const item = await Dados.criarItem({ tipo: "compra", texto: "Geladeira", duravel: true, dataRecebimento: "2026-12-01" }, { plano: "gratis" });
        await Dados.criarGarantia(item.id, { tipo: "contratual", inicio: "2026-12-01", meses: 12 });
        await Dados.criarGarantia(item.id, { tipo: "estendida", inicio: "2027-12-01", meses: 12 });
        await Dados.criarChamado({ disse: "Não liga", empresa: "Loja", itemId: item.id });
        await Dados.criarComprovante({ itemId: item.id, tipo: "application/pdf", nome: "nota.pdf", conteudo: new Uint8Array([37, 80, 68, 70, 45]) });
        await Dados.criarComprovante({ itemId: item.id, tipo: "application/pdf", nome: "nota2.pdf", conteudo: new Uint8Array([37, 80, 68, 70, 45]) });
      });
      await p.reload(); await p.waitForSelector('html[data-pronto="1"]');
      await p.click("#btn-apagar-tudo");
      const texto = await p.textContent("[id^=apagar-texto]");
      assert.match(texto, /1 item/); assert.match(texto, /2 garantias/); assert.match(texto, /1 chamado/); assert.match(texto, /2 comprovantes/);
      assert.ok((await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth)), "rolagem lateral em " + largura);
      assert.deepEqual(p.problemas, []);
    } finally { await contexto.close(); }
  }
});
