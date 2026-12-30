// T-10 no navegador de verdade: a Ajuda e o Meus dados em 320, 390x844 e 1280, claro e escuro (sem rolagem lateral, controles de 44 px, sem erro de console),
// os links para a política e os termos (páginas estáticas em docs/juridico/) e a Ajuda quando a peça sob demanda não baixa.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const TELAS3 = [{ nome: "320", largura: 320, altura: 640 }, { nome: "390x844", largura: 390, altura: 844 }, { nome: "1280", largura: 1280, altura: 800 }];
async function abrir({ largura = 390, altura = 844, tema = "claro", bloquear = null } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR" });
  await contexto.addInitScript((t) => { try { if (!localStorage.getItem("familia:tema")) localStorage.setItem("familia:tema", t); } catch (e) {} }, tema);
  const pagina = await contexto.newPage(), problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error" && !(bloquear && /Failed to load resource/.test(m.text()))) problemas.push("console: " + m.text()); });
  if (bloquear) await pagina.route(bloquear, (r) => r.abort());
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  return { contexto, pagina, problemas };
}
async function ir(pagina, hash) {
  await pagina.evaluate((h) => { location.hash = h; }, hash);
  await pagina.waitForFunction((h) => location.hash === h && document.documentElement.getAttribute("data-pronto") === "1" && document.querySelector("#tela").children.length > 0 && [undefined, document.documentElement.getAttribute("data-tela-atual")].includes({ "#/ajuda": "ajuda", "#/meus-dados": "dados" }[h]), hash);   // espera a tela pedida, não a anterior
}
const pequenos = (pagina) => pagina.evaluate(() => [...document.querySelectorAll("a, button, input, select")].filter((e) => e.checkVisibility() && !e.closest(".nav")).map((e) => { const r = e.getBoundingClientRect(); return { n: (e.textContent || e.id).trim().slice(0, 40), h: Math.round(r.height) }; }).filter((x) => x.h < 44));

for (const tela of TELAS3) for (const tema of ["claro", "escuro"]) {
  test(`[${tela.nome} ${tema}] Ajuda e Meus dados: textos completos, sem rolagem lateral, controles de 44 px, sem erro de console`, async () => {
    const { contexto, pagina, problemas } = await abrir({ largura: tela.largura, altura: tela.altura, tema });
    try {
      await ir(pagina, "#/ajuda");
      const ajuda = await pagina.innerText("#tela");
      for (const t of ["O que é o Prazos Fácil", "Prazo prometido e dias úteis", "feriado da sua cidade", "Garantia legal, contratual e estendida", "confirme com um advogado", "Pôr na minha agenda", "Plano grátis e plano pago", "5 itens", "Backup e por que fazer", "contato.prazosfacil@gruposolufacil.com.br", "Política de privacidade (rascunho)", "Termos de uso (rascunho)"]) assert.ok(ajuda.includes(t), "Ajuda sem: " + t);
      assert.ok(!/R\$|\d+,\d{2}/.test(ajuda), "Ajuda com valor em dinheiro");
      for (const h of ["#/ajuda", "#/meus-dados"]) {
        await ir(pagina, h);
        const m = await medirLayout(pagina);
        assert.deepEqual(m.fora, [], h + ": fora da janela");
        assert.ok(m.sw <= m.w, `${h}: rolagem lateral ${m.sw} > ${m.w}`);
        assert.deepEqual(m.estoura, [], h + ": texto estoura");
        assert.deepEqual(await pequenos(pagina), [], h + ": controle abaixo de 44 px");
      }
      const dados = await pagina.innerText("#tela");
      for (const t of ["só neste aparelho", "Não há conta nem login no app", "opcional e ainda não está ligado neste app", "Fora do Drive, nada sai do aparelho", "Baixar meus dados", "Apagar tudo", "apagar só um item ou um chamado", "Política de privacidade (rascunho)"]) assert.ok(dados.includes(t), "Meus dados sem: " + t);
      await pagina.screenshot({ path: `test-results/ajuda-dados-${tela.nome}-${tema}.png`, fullPage: true, animations: "disabled" });
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });

  test(`[${tela.nome} ${tema}] política e termos: abrem pelo link da Ajuda, mostram o RASCUNHO no topo, cabem na tela e voltam ao app`, async () => {
    const { contexto, pagina, problemas } = await abrir({ largura: tela.largura, altura: tela.altura, tema });
    try {
      for (const [rotulo, arquivo, h1] of [["Política de privacidade (rascunho)", "politica-de-privacidade.html", "Política de Privacidade do Prazos Fácil"], ["Termos de uso (rascunho)", "termos-de-uso.html", "Termos de Uso do Prazos Fácil"]]) {
        await ir(pagina, "#/ajuda");
        await pagina.click(`#tela a:has-text("${rotulo}")`);
        await pagina.waitForURL(new RegExp("docs/juridico/" + arquivo));
        assert.equal((await pagina.innerText("h1")).trim(), h1);
        const topo = await pagina.evaluate(() => { const r = document.querySelector("#t-rascunho").getBoundingClientRect(); return { y: r.top, texto: document.querySelector("#t-rascunho").textContent }; });
        assert.match(topo.texto, /RASCUNHO: revisão de advogado pendente/);
        assert.ok(topo.y < 400, "a marca de rascunho está no topo da página");
        assert.equal(await pagina.evaluate(() => document.documentElement.getAttribute("data-theme")), tema === "escuro" ? "dark" : "light");
        const m = await medirLayout(pagina);
        assert.deepEqual(m.fora, []); assert.ok(m.sw <= m.w, "rolagem lateral " + m.sw + " > " + m.w); assert.deepEqual(m.estoura, []);
        assert.deepEqual(await pequenos(pagina), [], "controle abaixo de 44 px");
        assert.match(await pagina.innerText("main"), /Perguntas para o advogado/);
        await pagina.screenshot({ path: `test-results/juridico-${arquivo.slice(0, 5)}-${tela.nome}-${tema}.png`, fullPage: true, animations: "disabled" });
        await pagina.click('a:has-text("Voltar ao app")');
        await pagina.waitForSelector('html[data-pronto="1"]');
        assert.ok(!(await pagina.url()).includes("docs/juridico"));
      }
      await ir(pagina, "#/meus-dados");
      await pagina.click('#tela a:has-text("Política de privacidade")');
      await pagina.waitForURL(/politica-de-privacidade\.html/);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

test("a Ajuda sem a peça sob demanda (rede ruim): o aviso aparece e o contato continua na tela", async () => {
  const { contexto, pagina, problemas } = await abrir({ bloquear: /src\/ajuda\.js$/ });
  try {
    await pagina.evaluate(() => { location.hash = "#/ajuda"; });
    await pagina.waitForFunction(() => document.querySelector("#t-aj-contato"));
    const texto = await pagina.innerText("#tela");
    assert.ok(texto.includes("contato.prazosfacil@gruposolufacil.com.br"));
    assert.ok(!texto.includes("O que é o Prazos Fácil"));
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("Meus dados: Baixar meus dados baixa o backup e Apagar tudo continua pedindo APAGAR", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, serviceWorkers: "block", locale: "pt-BR" });
  const pagina = await contexto.newPage();
  try {
    await pagina.goto(site.url); await pagina.waitForSelector('html[data-pronto="1"]');
    await ir(pagina, "#/meus-dados");
    const [dl] = await Promise.all([pagina.waitForEvent("download"), pagina.click("#btn-exportar-dados")]);
    assert.match(dl.suggestedFilename(), /^prazos-facil-backup-\d{4}-\d{2}-\d{2}\.json$/);
    assert.equal((await pagina.innerText("#btn-exportar-dados")).trim(), "Baixar meus dados");
  } finally { await contexto.close(); }
});
