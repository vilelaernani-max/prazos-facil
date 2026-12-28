// Idiomas na tela (spec 0.3.0): o aparelho em en-US com os catálogos reais fica em pt-BR; com um catálogo en completo de teste
// (gerado do pt-BR, 40% mais longo) a tela inteira troca de idioma, sem sobrar texto pt-BR, sem rolagem lateral e sem erro de console.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servirHospedeira as servir, abrirNavegador, TELAS } from "./ajuda.mjs";
import { medirLayout, textosVisiveis } from "./medidas.mjs";
import { gerarCatalogo, comoScript, fragmentosPt } from "../apoio/catalogo-teste.mjs";

const require = createRequire(import.meta.url);
const PT = require("../apoio/hospedeira/src/idiomas/pt-BR.js");
const EN = gerarCatalogo(PT);
const SAIDA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../test-results");
mkdirSync(SAIDA, { recursive: true });

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const EMAIL_LONGO = "nome.sobrenome.muito.comprido@" + "x".repeat(88) + ".com.br"; // 120 caracteres, sem espaço
const itens = (textos) => textos.map((texto, i) => ({ id: "s" + (i + 1), texto, criadoEm: 1700000000000 + i, atualizadoEm: 1700000000000 + i }));
const SEMENTE = itens(["Cabo de reboque", EMAIL_LONGO, "Café com açúcar"]);

async function abrir(tela, { locale, catalogoEn, semear } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, locale, serviceWorkers: "block", acceptDownloads: true });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  if (catalogoEn) await pagina.route("**/src/idiomas/en.js", (rota) => rota.fulfill({ contentType: "text/javascript", body: comoScript("en", catalogoEn) }));
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  if (semear) {
    await pagina.evaluate(async (l) => {
      await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l }));
      document.dispatchEvent(new CustomEvent("dados-mudaram"));
      await new Promise((r) => setTimeout(r, 50));
    }, semear);
  }
  return { contexto, pagina, problemas };
}

const arquivo = (nome, conteudo) => { const c = path.join(SAIDA, nome); writeFileSync(c, conteudo); return c; };
const backup = (its) => JSON.stringify({ app: "prazos-facil", formato: 1, versaoApp: "0.2.1", criadoEm: "2026-11-01T10:05:00-03:00", dados: { itens: its } });

// ---------- critérios 1 e 2: aparelho em en-US ou es-MX, catálogos reais incompletos ----------
for (const locale of ["en-US", "es-MX", "pt-PT", "pt-BR"]) {
  test(`[${locale}] catálogos reais (en e es ainda vazios): tela toda em pt-BR e lang="pt-BR"`, async () => {
    const { contexto, pagina, problemas } = await abrir(TELAS[1], { locale, semear: SEMENTE });
    try {
      assert.equal(await pagina.evaluate(() => document.documentElement.lang), "pt-BR");
      assert.equal(await pagina.evaluate(() => Idioma.atual()), "pt-BR");
      const marcados = await pagina.evaluate(() => [...document.querySelectorAll("[data-t]")].map((e) => [e.getAttribute("data-t"), e.textContent]));
      assert.ok(marcados.length >= 14, "esperava os textos marcados do index.html");
      for (const [chave, texto] of marcados) assert.equal(texto, PT[chave], chave);
      const vistos = (await textosVisiveis(pagina)).join("\n");
      assert.ok(!/\b(undefined|null|NaN)\b|\[object|\b[a-z]+\.[a-z-]+\.[a-z-]+\b/.test(vistos), "chave crua, undefined ou vazio na tela:\n" + vistos);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

// ---------- critérios 3 e 18: catálogo en completo de teste, em todos os estados e tamanhos ----------
const FRAGMENTOS = fragmentosPt(PT);
async function conferirEstado(pagina, nome, tela) {
  const textos = await textosVisiveis(pagina);
  const todo = textos.join("\n");
  for (const f of FRAGMENTOS) assert.ok(!todo.includes(f), `[${tela.nome}] ${nome}: sobrou texto pt-BR "${f}" na tela`);
  assert.ok(!/undefined|\[object|NaN/.test(todo), `[${tela.nome}] ${nome}: undefined na tela`);
  const m = await medirLayout(pagina);
  assert.ok(m.sw <= m.w, `[${tela.nome}] ${nome}: rolagem lateral ${m.sw} > ${m.w}`);
  assert.deepEqual(m.fora, [], `[${tela.nome}] ${nome}: elemento fora da janela`);
  assert.deepEqual(m.estoura, [], `[${tela.nome}] ${nome}: texto estoura a própria caixa`);
  await pagina.screenshot({ path: path.join(SAIDA, `idioma-en-${tela.nome}-${nome.replace(/\W+/g, "-")}.png`), fullPage: true });
}

for (const tela of TELAS) {
  test(`[${tela.nome}] catálogo en completo de teste: lang="en", nenhum texto pt-BR em nenhum estado, sem rolagem lateral nem erro de console`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, { locale: "en-US", catalogoEn: EN });
    try {
      assert.equal(await pagina.evaluate(() => document.documentElement.lang), "en");
      assert.equal(await pagina.evaluate(() => Idioma.atual()), "en");
      const marcados = await pagina.evaluate(() => [...document.querySelectorAll("[data-t]")].map((e) => [e.getAttribute("data-t"), e.textContent]));
      for (const [chave, texto] of marcados) assert.equal(texto, EN[chave], chave);
      assert.equal(await pagina.textContent("#salvar-item"), EN["item.salvar"]);
      assert.equal(await pagina.getAttribute(".barra-fixa", "aria-label"), EN["itens.barra-nome"]);
      assert.equal(await pagina.textContent("#versao"), "v" + (await pagina.evaluate(() => VERSAO)), "a versão é marca e não se traduz");
      assert.equal(await pagina.textContent(".topo .marca"), "Prazos Fácil", "o nome do app é marca e não se traduz");

      // 1. lista vazia
      await conferirEstado(pagina, "lista vazia", tela);

      // 2. com itens (nome longo, e-mail longo, acento)
      await pagina.evaluate(async (l) => {
        await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l }));
        document.dispatchEvent(new CustomEvent("dados-mudaram"));
        await new Promise((r) => setTimeout(r, 50));
      }, SEMENTE);
      await conferirEstado(pagina, "com itens", tela);

      // 3. erro de campo (vazio) com a mensagem junto do campo
      await pagina.click("#salvar-item");
      assert.equal(await pagina.textContent("#erro-texto"), EN["item.erro.vazio"]);
      await conferirEstado(pagina, "erro de campo", tela);

      // 4. salvar: status de sucesso e modo do formulário
      await pagina.fill("#item-texto", "Rede de arrasto");
      await pagina.click("#salvar-item");
      await pagina.waitForFunction((t) => document.getElementById("status-itens").textContent === t, EN["item.salvo"], { polling: 100 });
      await conferirEstado(pagina, "item salvo", tela);

      // 5. aviso de sair (texto digitado e navegação)
      await pagina.fill("#item-texto", "algo digitado");
      await pagina.evaluate(() => { location.hash = "#/outra"; });
      await pagina.waitForSelector("#aviso-sair:not([hidden])");
      assert.equal(await pagina.textContent("#aviso-sair p"), EN["guarda.aviso"]);
      assert.equal(await pagina.textContent("#aviso-sair-continuar"), EN["guarda.continuar"]);
      await conferirEstado(pagina, "aviso de sair", tela);
      assert.equal(await pagina.textContent("#aviso-sair-sair"), EN["guarda.sair"]);
      await pagina.click("#aviso-sair-sair"); // sai sem salvar: o formulário volta a ficar limpo

      // 6. editar: modo "editando"
      await pagina.click("#lista-itens .item .btn:not(.perigo)");
      await pagina.waitForFunction((t) => document.getElementById("modo-item").textContent === t, EN["item.editando"], { polling: 100 });
      await conferirEstado(pagina, "editando", tela);
      await pagina.click("#btn-novo");

      // 7. apagar item (aviso com o texto do item, atalho de backup e botões)
      await pagina.locator("#lista-itens .item", { hasText: "nome.sobrenome" }).locator(".btn.perigo").click();
      await pagina.waitForSelector("[id^=apagar-texto]");
      assert.equal(await pagina.textContent("[id^=apagar-texto]"), EN["item.descricao-apagar"].replace("{texto}", EMAIL_LONGO));
      await conferirEstado(pagina, "apagar item", tela);
      await pagina.click("[id^=apagar-cancelar]");

      // 8. apagar tudo: a palavra vem do catálogo; "APAGAR" não vale mais
      await pagina.click("#btn-apagar-tudo");
      await pagina.waitForSelector("[id^=apagar-digitar]");
      const campo = "[id^=apagar-digitar]", deVez = "[id^=apagar-de-vez]";
      await pagina.fill(campo, "APAGAR");
      assert.equal(await pagina.isDisabled(deVez), true, '"APAGAR" em pt-BR não confirma quando a palavra é a do catálogo en');
      await pagina.fill(campo, EN["apagar.palavra"]);
      assert.equal(await pagina.isDisabled(deVez), false);
      await pagina.fill(campo, "");
      await conferirEstado(pagina, "apagar tudo", tela);
      await pagina.click("[id^=apagar-cancelar]");

      // 9. restaurar (confirmação com contagem e data) e 10. restauração concluída
      await pagina.setInputFiles("#arquivo-backup", arquivo("idioma-ok.json", backup(itens(["a", "b", "c"]))));
      await pagina.waitForSelector("#confirmar-restauro");
      const dica = await pagina.textContent("#confirmar-restauro p");
      assert.ok(dica.includes("3") && !/às|itens/.test(dica), "confirmação sem texto pt-BR: " + dica);
      await conferirEstado(pagina, "restaurar", tela);
      await pagina.click("#btn-substituir");
      await pagina.waitForFunction(() => document.getElementById("status").textContent.length > 0, null, { polling: 100 });
      await conferirEstado(pagina, "restaurado", tela);

      // 11. backup recusado (arquivo de outro app) e arquivo que não é backup
      for (const [nome, conteudo] of [["outro-app", JSON.stringify({ app: "outro", formato: 1, dados: {} })], ["quebrado", "{"], ["campo-estranho", backup([{ ...itens(["x"])[0], admin: true }])]]) {
        await pagina.setInputFiles("#arquivo-backup", arquivo("idioma-" + nome + ".json", conteudo));
        await pagina.waitForFunction((n) => document.getElementById("status").textContent.startsWith(n), EN["backup.recusado"].split("{")[0], { polling: 100 });
        await conferirEstado(pagina, "backup recusado " + nome, tela);
      }

      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

test("item 1: en com uma chave a menos não entra em uso: tela toda em pt-BR e lang=pt-BR", async () => {
  const { "item.salvar": _, ...semUma } = EN;
  const { contexto, pagina, problemas } = await abrir(TELAS[1], { locale: "en-US", catalogoEn: semUma });
  try {
    assert.equal(await pagina.evaluate(() => document.documentElement.lang), "pt-BR");
    const marcados = await pagina.evaluate(() => [...document.querySelectorAll("[data-t]")].map((e) => [e.getAttribute("data-t"), e.textContent]));
    for (const [chave, texto] of marcados) assert.equal(texto, PT[chave], chave);
    assert.equal(await pagina.textContent("#salvar-item"), PT["item.salvar"]);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("item 2: pt-BR.js que não carrega deixa o texto do HTML, nunca uma chave crua nos elementos com data-t", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: "pt-BR", serviceWorkers: "block" });
  const pagina = await contexto.newPage();
  await pagina.route("**/src/idiomas/pt-BR.js", (rota) => rota.fulfill({ status: 404, body: "" }));
  try {
    await pagina.goto(site.url, { waitUntil: "load" });
    await pagina.waitForTimeout(300);
    const marcados = await pagina.evaluate(() => [...document.querySelectorAll("[data-t]")].map((e) => [e.getAttribute("data-t"), e.textContent]));
    assert.ok(marcados.length >= 14);
    for (const [chave, texto] of marcados) {
      assert.ok(!/^[a-z]+(\.[a-z0-9-]+)+$/.test(texto.trim()), "chave crua na tela: " + chave + " -> " + texto);
      assert.equal(texto, PT[chave], chave);
    }
  } finally { await contexto.close(); }
});

test("critério 4 na tela: idiomas preferidos em ordem; es incompleto é pulado e o en completo vale", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, locale: "es-MX", serviceWorkers: "block", extraHTTPHeaders: { "accept-language": "es-MX,en-GB;q=0.9" } });
  const pagina = await contexto.newPage();
  await pagina.route("**/src/idiomas/en.js", (rota) => rota.fulfill({ contentType: "text/javascript", body: comoScript("en", EN) }));
  await pagina.addInitScript(() => Object.defineProperty(navigator, "languages", { get: () => ["es-MX", "en-GB"] }));
  try {
    await pagina.goto(site.url);
    await pagina.waitForSelector('html[data-pronto="1"]');
    assert.equal(await pagina.evaluate(() => document.documentElement.lang), "en");
  } finally { await contexto.close(); }
});

test("critério 19 na tela: backup feito na 0.2.1 restaura na 0.3.0", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], { locale: "pt-BR", semear: itens(["velho"]) });
  try {
    await pagina.setInputFiles("#arquivo-backup", arquivo("idioma-0.2.1.json", backup(itens(["da 0.2.1", "outro"]))));
    await pagina.waitForSelector("#confirmar-restauro");
    assert.equal(await pagina.textContent("#confirmar-restauro p"), "O arquivo traz 2 itens, criado em 01/11/2026 às 10:05. Restaurar substitui tudo o que está neste aparelho (1 item).");
    await pagina.click("#btn-substituir");
    await pagina.waitForFunction(() => document.getElementById("status").textContent === "Backup restaurado: 2 itens.", null, { polling: 100 });
    assert.deepEqual((await pagina.evaluate(() => Armazenamento.listarItens())).map((i) => i.texto).sort(), ["da 0.2.1", "outro"]);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});
