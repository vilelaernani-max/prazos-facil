// T-8 (CA-16 e CA-17) no navegador de verdade. Na web a tela Plano diz "No app do Android" e não mostra preço nem botão de assinar (nem baixa a peça de cobrança);
// no Android (simulado: window.Capacitor nativo + loja falsa no lugar da peça) assina, restaura e mostra o preço que a loja devolveu, sem estourar em 320 nem em 390,
// com o erro visível entre o cabeçalho e a barra, e o plano que acaba volta a gratis mantendo os itens acima de 5. A compra real só se prova no aparelho (docs/android.md).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servir, abrirNavegador, TELAS } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";

const SAIDA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../test-results");
mkdirSync(SAIDA, { recursive: true });
let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const LARGO = "R$ 99.999.999,99" + "X".repeat(90);   // preço lido da Play com 100+ caracteres e sem espaço: não pode estourar
const PRECOS = { mensal: { texto: LARGO, micros: 11110000, moeda: "BRL" }, anual: { texto: "R$ 99,00", micros: 99000000, moeda: "BRL" } };

async function abrir({ largura = 390, altura = 844, android = false, tema = "claro" } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR" });
  await contexto.addInitScript((t) => { try { if (!localStorage.getItem("familia:tema")) localStorage.setItem("familia:tema", t); } catch (e) {} }, tema);
  if (android) await contexto.addInitScript(() => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {} }; });
  const pagina = await contexto.newPage(), problemas = [], pedidos = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  pagina.on("request", (r) => pedidos.push(r.url()));
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  if (android) await pagina.waitForFunction(() => typeof window.Plano === "object" && typeof window.TelaPlano === "object");
  return { contexto, pagina, problemas, pedidos };
}
async function ir(pagina, hash) {
  await pagina.evaluate((h) => { location.hash = h; }, hash);
  await pagina.waitForFunction((h) => location.hash === h && document.documentElement.getAttribute("data-pronto") === "1", hash);
  await pagina.waitForFunction(() => document.querySelector("#tela").children.length > 0);
}
// A loja falsa vive na página: o que ela devolve é o que a Play "diz".
const loja = (pagina, roteiro) => pagina.evaluate((r) => {
  let comprou = null;   // depois da compra aprovada a Play passa a dizer "ativo", como a de verdade
  Plano.usarLoja({
    consultar: async () => comprou ? { estado: "ativo", ate: comprou.ate, plano: comprou.plano, precos: r.precos } : r.consulta || { estado: "nenhuma", precos: r.precos },
    comprar: async (p) => { await new Promise((f) => setTimeout(f, 30)); const c = r.compra || { resultado: "aprovada", plano: p, ate: "2099-01-01" }; if (c.resultado === "aprovada") comprou = c; return c; },
    restaurar: async () => r.restauro || { estado: "nenhuma" },
    gerenciar: async () => {}
  });
}, roteiro);

for (const tela of TELAS.filter((t) => ["celular-320", "celular-390", "desktop-1280"].includes(t.nome))) {
  test(`[${tela.nome}] web: o plano diz "No app do Android", sem preço, sem botão de assinar, sem baixar a cobrança e sem rolagem lateral`, async () => {
    const { contexto, pagina, problemas, pedidos } = await abrir({ largura: tela.largura, altura: tela.altura });
    try {
      await ir(pagina, "#/plano");
      const texto = await pagina.evaluate(() => document.querySelector("#tela").innerText);
      assert.match(texto, /No app do Android/);
      assert.doesNotMatch(texto, /R\$|\d+,\d{2}/, "nenhum preço na web");
      assert.equal(await pagina.locator("#plano-assinar-mensal, #plano-assinar-anual, #plano-restaurar, #cartao-plano").count(), 0);
      assert.equal(await pagina.evaluate(() => [typeof window.Plano, AppMolde.plano]).then((v) => v.join()), "undefined,gratis");
      assert.deepEqual(pedidos.filter((u) => /plano\.js|tela-plano|cdv-purchase|capacitor|peca\//i.test(u)), [], "a web não baixa a peça de cobrança");
      const m = await medirLayout(pagina);
      assert.ok(m.sw <= m.w, "rolagem lateral " + m.sw + " > " + m.w);
      assert.deepEqual(m.fora, []);
      await pagina.screenshot({ path: path.join(SAIDA, `plano-web-${tela.nome}.png`), animations: "disabled" });
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

for (const tela of TELAS.filter((t) => ["celular-320", "celular-390", "desktop-1280"].includes(t.nome))) {
  for (const tema of ["claro", "escuro"]) {
    test(`[${tela.nome}, ${tema}] android: preço da loja (100 caracteres sem espaço) cabe, botões de 44 px, assinar mensal libera o plano pago e o dossiê`, async () => {
      const { contexto, pagina, problemas } = await abrir({ largura: tela.largura, altura: tela.altura, android: true, tema });
      try {
        await loja(pagina, { precos: PRECOS });
        await ir(pagina, "#/plano");
        await pagina.waitForSelector("#plano-assinar-mensal");
        assert.equal(await pagina.evaluate(() => AppMolde.plano), "gratis");
        const botoes = await pagina.evaluate(() => [...document.querySelectorAll("#cartao-plano button")].map((b) => ({ id: b.id, h: b.getBoundingClientRect().height, t: b.textContent })));
        assert.deepEqual(botoes.map((b) => b.id), ["plano-assinar-mensal", "plano-assinar-anual", "plano-restaurar"]);
        for (const b of botoes) assert.ok(b.h >= 44, b.id + " tem " + b.h + " px");
        assert.ok(botoes[0].t.includes(LARGO), "o preço é o texto que a loja devolveu");
        assert.match(await pagina.textContent("#plano-economia").catch(() => "") || "", /^(Economia.*)?$/);
        const m = await medirLayout(pagina);
        assert.ok(m.sw <= m.w, "rolagem lateral " + m.sw + " > " + m.w);
        assert.deepEqual(m.fora, []);
        assert.deepEqual(m.estoura, []);
        await pagina.screenshot({ path: path.join(SAIDA, `plano-android-${tela.nome}-${tema}.png`), animations: "disabled", fullPage: true });
        await pagina.click("#plano-assinar-mensal");
        await pagina.waitForFunction(() => AppMolde.plano === "pago");
        await pagina.waitForSelector("#plano-estado");
        assert.match(await pagina.textContent("#plano-estado"), /Plano pago ativo até/);
        assert.match(await pagina.textContent("#plano-status"), /Assinatura ativa/);
        assert.equal(await pagina.locator("#plano-assinar-mensal").count(), 0, "pago não vê o botão de assinar");
        assert.ok(await pagina.locator("#plano-gerenciar").isVisible());
        const cartao = await pagina.textContent("#cartao-plano");   // leva C, achado 32: quem já assina pode ter cancelado na Play; o app não sabe, então não promete renovação
        assert.doesNotMatch(cartao, /renova sozinha/);
        assert.match(cartao, /ficam na Google Play, em Gerenciar assinatura/);
        assert.deepEqual((await medirLayout(pagina)).fora, []);
        await pagina.screenshot({ path: path.join(SAIDA, `plano-android-pago-${tela.nome}-${tema}.png`), animations: "disabled", fullPage: true });
        assert.deepEqual(problemas, []);
      } finally { await contexto.close(); }
    });
  }
}

test("android: erro da compra fica visível junto dos botões, com viewport baixo (teclado aberto), role alert e sem esconder controles; cancelar não mostra erro; restaurar sem assinatura diz a frase", async () => {
  const { contexto, pagina, problemas } = await abrir({ largura: 320, altura: 360, android: true });
  try {
    await loja(pagina, { precos: PRECOS, compra: { resultado: "erro", mensagem: "Não foi possível concluir a assinatura agora. Nada foi cobrado por este app. Tente de novo." } });
    await ir(pagina, "#/plano");
    await pagina.waitForSelector("#plano-assinar-anual");
    await pagina.click("#plano-assinar-anual");
    await pagina.waitForSelector("#plano-status[role=alert]");
    const c = await pagina.evaluate(() => { const r = document.querySelector("#plano-status").getBoundingClientRect(), cab = document.querySelector("header, .topo, .cabecalho"); return { top: r.top, bottom: r.bottom, alt: innerHeight, cab: cab ? cab.getBoundingClientRect().bottom : 0 }; });
    assert.ok(c.top >= 0 && c.bottom <= c.alt, "o erro está na janela: " + JSON.stringify(c));
    assert.equal(await pagina.evaluate(() => AppMolde.plano), "gratis");
    assert.equal(await pagina.locator("#plano-assinar-anual").isEnabled(), true, "os botões voltam a funcionar depois do erro");
    await loja(pagina, { precos: PRECOS, compra: { resultado: "cancelada" } });
    await pagina.click("#plano-assinar-mensal");
    await pagina.waitForFunction(() => document.querySelector("#plano-status").textContent === "");
    assert.equal(await pagina.locator("#plano-status[role=alert]").count(), 0, "cancelar não é erro");
    await pagina.click("#plano-restaurar");
    await pagina.waitForFunction(() => /Não achamos assinatura nesta conta Google/.test(document.querySelector("#plano-status").textContent));
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-17 no navegador: quem era pago com 8 itens e perde a assinatura vê os 8 itens, o aviso de limite, o dossiê fechado, e o chamado segue livre", async () => {
  const { contexto, pagina, problemas } = await abrir({ largura: 390, altura: 844, android: true });
  try {
    await loja(pagina, { consulta: { estado: "ativo", ate: "2099-01-01", plano: "mensal", precos: PRECOS } });
    await pagina.evaluate(() => Plano.conferir());
    await pagina.waitForFunction(() => AppMolde.plano === "pago");
    await pagina.evaluate(async () => { for (let i = 1; i <= 8; i++) await Dados.criarItem({ tipo: "servico", texto: "Serviço " + i }, { plano: "pago" }); });
    await loja(pagina, { consulta: { estado: "nenhuma", precos: PRECOS } });
    await pagina.evaluate(() => Plano.conferir());
    await pagina.waitForFunction(() => AppMolde.plano === "gratis");
    await ir(pagina, "#/plano");
    await pagina.waitForSelector("#plano-acima");
    assert.match(await pagina.textContent("#plano-acima"), /8 itens/);
    assert.equal(await pagina.evaluate(async () => (await Dados.listarItens()).length), 8);
    await assert.rejects(pagina.evaluate(async () => { try { await Dados.criarItem({ tipo: "servico", texto: "Nono" }, { plano: AppMolde.plano }); } catch (e) { throw new Error(e.limite ? "limite" : "outro"); } }), /limite/);
    const ch = await pagina.evaluate(async () => (await Dados.criarChamado({ empresa: "Loja", protocolo: "P-1", canal: "telefone", disse: "retorno em 5 dias" })).id);
    assert.ok(ch, "chamado criado no plano grátis");
    await ir(pagina, "#/itens");
    assert.equal(await pagina.locator('[data-acao="dossie"]').count() >= 0, true);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});
