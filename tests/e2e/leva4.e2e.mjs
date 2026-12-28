// Leva 4 do molde 0.5.0 (acessibilidade): as conferências do Repositório SoluFácil (notas da fábrica, tests/apoio/acessibilidade/) rodando no molde de verdade, em 320, 390x844 e 1280, claro e escuro,
// com a tela aberta nos estados difíceis; cada conferência também roda contra um exemplo com o defeito (montado em pedaços numa página em branco) para provar que pega.
// As peças de src/ (anúncio de tela, aviso falado) são provadas aqui no navegador e em tests/acessibilidade-pecas.test.mjs sem ele.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servirHospedeira as servir, abrirNavegador, TELAS } from "./ajuda.mjs";
import { carregar, chamar } from "../apoio/acessibilidade/carregar.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const NOTAS = [11, 20, 21, 23, 36, 43, 60, 63, 65, 79, 81, 82, 88, 89];
// [rótulo, nota, expressão]: o que cada conferência olha na tela do molde. Resultado esperado: lista vazia (82 devolve { erros, conferir }).
const CONFERENCIAS = [
  ["36 regiões da página", 36, "conferirRegioesA36(document)"],
  ["36 nada solto fora de região", 36, "conteudoSoltoA36(document)"],
  ["79 nenhuma letra abaixo de 12 px", 79, "conferirLetraMinimaA79(document.body, { minimo: 12 })"],
  ["11 títulos que servem de índice", 11, "conferirTitulosA11(document)"],
  ["20 espaçamento maior sem cortar", 20, "conferirEspacamentoA20(document)"],
  ["21 campo obrigatório dito em palavras", 21, "conferirObrigatoriosA21(document)"],
  ["23 a ordem do HTML é a ordem da tela", 23, "conferirOrdemA23(document)"],
  ["43 o que está fechado não recebe o Tab", 43, "conferirEscondidosNoTabA43(document)"],
  ["60 todo campo tem rótulo à vista", 60, "conferirRotulosA60(document)"],
  ["63 instrução sem cor, lado ou forma", 63, "conferirInstrucoesA63(document)"],
  ["65 texto fora de imagem", 65, "conferirTextoEmImagemA65(document)"],
  ["81 ícone sozinho se vê nos dois temas", 81, "conferirIconesA81(document.body)"],
  ["82 autocomplete de quem é o dado", 82, "conferirAutocompleteA82(document.body)"],
  ["88 o Enter faz o que o botão principal diz", 88, "conferirEnterDosFormulariosA88(document.body)"],
  ["89 o cursor não pula sozinho", 89, "conferirCamposPartidosA89(document.body)"],
];
const vazio = (r) => (Array.isArray(r) ? r : [...(r.erros || []), ...(r.conferir || []), ...(r.erro ? [r.erro] : [])]);

async function abrir(tela, tema, { url = site.url } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, deviceScaleFactor: 1 });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problemas.push("console: " + m.text()); });
  await pagina.goto(url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  if (tema === "escuro") await pagina.click("#tema-escuro");
  return { contexto, pagina, problemas };
}
// A tela com tudo aberto e os dados difíceis: item de 120 letras sem espaço, janela de confirmar apagar, erro de campo e contador de limite.
async function abrirTudo(pagina) {
  for (const t of ["Maria Exemplo", "x".repeat(120)]) {
    await pagina.fill("#item-texto", t); await pagina.click("#salvar-item");
    await pagina.waitForFunction((v) => document.getElementById("lista-itens").textContent.includes(v.slice(0, 20)), t);
  }
  await pagina.locator("#lista-itens li").first().locator("button.perigo").click();
  await pagina.fill("#item-texto", "   "); await pagina.click("#salvar-item");
  await pagina.waitForFunction(() => document.getElementById("erro-texto").textContent !== "");
  // o aviso falado com texto e o aviso de versão aberto (um bloco com botão, que tem de ser região)
  await pagina.evaluate(() => { AppMolde.avisar("Item salvo, 2 itens na lista"); Atualizacao.mostrar(() => {}); });
  await pagina.waitForFunction(() => document.getElementById("aviso-falado").textContent !== "" && document.getElementById("aviso-versao") !== null);
}

for (const tela of TELAS) for (const tema of ["claro", "escuro"]) {
  const nome = `[${tela.nome}/${tema}]`;
  test(`${nome} as conferências de acessibilidade passam no molde (tela parada e com tudo aberto)`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, tema);
    try {
      await carregar(pagina, ...NOTAS);
      for (const estado of ["parada", "tudo aberto"]) {
        if (estado === "tudo aberto") await abrirTudo(pagina);
        for (const [rotulo, n, expr] of CONFERENCIAS) assert.deepEqual(vazio(await chamar(pagina, n, expr)), [], `${nome} ${estado}: ${rotulo}`);
      }
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

// ---------- o que cada conferência acusa: exemplos com o defeito, montados em pedaços numa página em branco ----------
const IMG = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
const LISTA_ABRE = "<mai" + "n>", LISTA_FECHA = "</mai" + "n>";                  // o `main` do exemplo é escrito em pedaços: o conferidor do molde não lê estes textos como a tela
const DEFEITOS = [
  ["36 div.topo em vez de header", 36, "conferirRegioesA36(document)", `<div class="topo"><p>Marca</p></div>${LISTA_ABRE}<h1>T</h1>${LISTA_FECHA}`, /use <header>/],
  ["36 dois main", 36, "conferirRegioesA36(document)", `${LISTA_ABRE}<h1>A</h1>${LISTA_FECHA}${LISTA_ABRE}<h1>B</h1>${LISTA_FECHA}`, /2 main na página/],
  ["36 dois menus sem nome", 36, "conferirRegioesA36(document)", `<nav><a href="#a">A</a></nav><nav><a href="#b">B</a></nav>${LISTA_ABRE}<h1>T</h1>${LISTA_FECHA}`, /nav sem nome/],
  ["36 nome que repete o tipo da região", 36, "conferirRegioesA36(document)", `<nav aria-label="Navegação principal"><a href="#a">A</a></nav>${LISTA_ABRE}<h1>T</h1>${LISTA_FECHA}`, /o leitor já diz o tipo da região/],
  ["36 botão solto fora de região", 36, "conteudoSoltoA36(document)", `${LISTA_ABRE}<h1>T</h1>${LISTA_FECHA}<button type="button">Salvar item</button>`, /fora de qualquer região: <button> "Salvar item"/],
  ["79 letra de 10 px", 79, "conferirLetraMinimaA79(document.body, { minimo: 12 })", `${LISTA_ABRE}<p style="font-size:10px">Letra pequena</p>${LISTA_FECHA}`, /10 px; o mínimo é 12 px/],
  ["79 placeholder de 9 px", 79, "conferirLetraMinimaA79(document.body, { minimo: 12 })", `<style>input::placeholder{font-size:9px}</style>${LISTA_ABRE}<input aria-label="Nome" placeholder="Maria">${LISTA_FECHA}`, /9 px/],
  ["11 pula de h1 para h4", 11, "conferirTitulosA11(document)", `${LISTA_ABRE}<h1>A</h1><h4>Pulou</h4>${LISTA_FECHA}`, /pula de h1 para h4/],
  ["11 h1 na marca do topo", 11, "conferirTitulosA11(document)", `<header><h1>Marca</h1></header>${LISTA_ABRE}<h2>X</h2>${LISTA_FECHA}`, /h1 fora do main/],
  ["20 caixa de altura fixa corta o texto", 20, "conferirEspacamentoA20(document)", `${LISTA_ABRE}<div style="height:24px;overflow:hidden;width:200px">Um texto que com espaçamento maior não cabe nesta caixa de altura fixa por muitas palavras</div>${LISTA_FECHA}`, /use min-height e deixe a caixa crescer/],
  ["21 asterisco sem legenda", 21, "conferirObrigatoriosA21(document)", `${LISTA_ABRE}<form><label for="n">Nome *</label><input id="n" required></form>${LISTA_FECHA}`, /sem a legenda/],
  ["23 order muda a ordem na tela", 23, "conferirOrdemA23(document)", `${LISTA_ABRE}<div style="display:flex"><button style="order:2">Primeiro no HTML</button><button style="order:1">Segundo no HTML</button></div>${LISTA_FECHA}`, /o Tab passa nele depois/],
  ["43 gaveta fechada fora da tela ainda no Tab", 43, "conferirEscondidosNoTabA43(document)", `${LISTA_ABRE}<div class="gaveta" style="position:fixed;left:-500px;top:0"><button>Configurações</button></div>${LISTA_FECHA}`, /fechado pelo CSS, mas o Tab ainda visita/],
  ["60 rótulo só no placeholder", 60, "conferirRotulosA60(document)", `${LISTA_ABRE}<form><input placeholder="Nome completo"></form>${LISTA_FECHA}`, /o rótulo é só o placeholder/],
  ["63 instrução só pela cor", 63, "conferirInstrucoesA63(document)", `${LISTA_ABRE}<p>Toque no botão verde para salvar.</p><button>Salvar</button>${LISTA_FECHA}`, /aponta só pela cor, pelo lado ou pela forma/],
  ["65 preço só dentro da imagem", 65, "conferirTextoEmImagemA65(document)", `${LISTA_ABRE}<img alt="Pizza por R$ 39,90" src="${IMG}">${LISTA_FECHA}`, /só aparece dentro da imagem/],
  ["81 ícone sem contraste", 81, "conferirIconesA81(document.body)", `<style>.b{background:#fff}.i{color:#ddd}</style>${LISTA_ABRE}<button class="b" aria-label="Apagar"><svg class="i" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>${LISTA_FECHA}`, /1,36:1 contra o fundo/],
  ["82 e-mail sem autocomplete", 82, "conferirAutocompleteA82(document.body)", `${LISTA_ABRE}<form data-dados="da-pessoa"><label for="e">E-mail</label><input id="e" name="email" type="email"></form>${LISTA_FECHA}`, /falta autocomplete="email"/],
  ["88 botão sem type antes do Salvar", 88, "conferirEnterDosFormulariosA88(document.body)", `${LISTA_ABRE}<form><input aria-label="x"><button>Mostrar senha</button><button type="submit">Salvar</button></form>${LISTA_FECHA}`, /não tem type e conta como enviar/],
  ["89 data partida em três caixinhas", 89, "conferirCamposPartidosA89(document.body)", `${LISTA_ABRE}<form><fieldset><legend>Data</legend><input aria-label="Dia" maxlength=2><input aria-label="Mês" maxlength=2><input aria-label="Ano" maxlength=4></fieldset></form>${LISTA_FECHA}`, /partido em 3 caixinhas/],
  // ramos que só um exemplo com defeito prova (ataque da leva 4, M5)
  ["21 campo obrigatório que o rótulo não diz", 21, "conferirObrigatoriosA21(document)", `${LISTA_ABRE}<form aria-label="Ficha"><label for="a">Nome</label><input id="a" required><label for="b">Apelido</label><input id="b"></form>${LISTA_FECHA}`, /"Nome" é obrigatório e o rótulo não diz/],
  ["23 tabindex positivo", 23, "conferirOrdemA23(document)", `${LISTA_ABRE}<button tabindex="3">Um</button><button>Dois</button>${LISTA_FECHA}`, /passa na frente de tudo/],
  ["36 busca fora de role=search", 36, "conferirRegioesA36(document)", `${LISTA_ABRE}<h1>T</h1><label for="b">Buscar</label><input id="b" type="search">${LISTA_FECHA}`, /fora de form role="search"/],
  ["36 campo solto fora de região", 36, "conteudoSoltoA36(document)", `${LISTA_ABRE}<h1>T</h1>${LISTA_FECHA}<input aria-label="Nome">`, /fora de qualquer região: <input>/],
  ["36 botão dentro de role=status, fora de região (a região viva não é região de navegação)", 36, "conteudoSoltoA36(document)", `${LISTA_ABRE}<h1>T</h1>${LISTA_FECHA}<div role="status"><p>Versão nova pronta</p><button type="button">Atualizar</button></div>`, /fora de qualquer região: <button> "Atualizar"/],
  ["43 aria-hidden em volta de controle que recebe o Tab", 43, "conferirEscondidosNoTabA43(document)", `${LISTA_ABRE}<div class="painel" aria-hidden="true"><button>Dentro</button></div>${LISTA_FECHA}`, /está dentro de \.painel com aria-hidden/],
  ["43 hidden que o CSS não esconde", 43, "conferirEscondidosNoTabA43(document)", `${LISTA_ABRE}<div class="aba" hidden style="display:block"><button>Aba</button></div>${LISTA_FECHA}`, /tem hidden mas o CSS põe display: block/],
  ["60 campo só com aria-label, sem rótulo à vista", 60, "conferirRotulosA60(document)", `${LISTA_ABRE}<form><input aria-label="Nome"></form>${LISTA_FECHA}`, /campo sem rótulo à vista/],
  ["60 rótulo solto, sem campo", 60, "conferirRotulosA60(document)", `${LISTA_ABRE}<form><label>Nome</label></form>${LISTA_FECHA}`, /rótulo "Nome" solto/],
  ["60 o leitor diz outra coisa que o rótulo à vista", 60, "conferirRotulosA60(document)", `${LISTA_ABRE}<form><label for="n">Nome</label><input id="n" aria-label="Campo 1"></form>${LISTA_FECHA}`, /o leitor diz "Campo 1"/],
  ["65 nome de banner sem texto em volta", 65, "conferirTextoEmImagemA65(document)", `<header><p>Marca</p></header>${LISTA_ABRE}<h1>Loja</h1><div><img alt="Oferta" src="/img/banner-promo.png"></div>${LISTA_FECHA}<footer><p>Oferta</p></footer>`, /nome de banner ou tabela e nenhum texto no mesmo bloco/],
  ["79 letra de 9 px no ::before", 79, "conferirLetraMinimaA79(document.body, { minimo: 12 })", `<style>p::before{content:"Aviso";font-size:9px}</style>${LISTA_ABRE}<p>Texto</p>${LISTA_FECHA}`, /9 px; o mínimo é 12 px/],
  ["81 ícone que só falha no tema escuro", 81, "conferirIconesA81(document.body)", `<style>:root{--f:#fff;--c:#222}[data-theme="dark"]{--f:#222;--c:#333}.b{background:var(--f)}.i{color:var(--c)}</style>${LISTA_ABRE}<button class="b" aria-label="Apagar"><svg class="i" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/></svg></button>${LISTA_FECHA}`, /no tema escuro/],
  ["82 autocomplete que não é o do campo", 82, "conferirAutocompleteA82(document.body)", `${LISTA_ABRE}<form data-dados="da-pessoa"><label for="e">E-mail</label><input id="e" type="email" autocomplete="name"></form>${LISTA_FECHA}`, /tem autocomplete="name"; use "email"/],
  ["82 dado de outra pessoa que o navegador preencheria", 82, "conferirAutocompleteA82(document.body)", `${LISTA_ABRE}<form data-dados="de-outra-pessoa"><label for="e">E-mail</label><input id="e" type="email" autocomplete="email"></form>${LISTA_FECHA}`, /dado de outra pessoa com autocomplete="email"/],
  ["88 o Enter aperta o Cancelar", 88, "conferirEnterDosFormulariosA88(document.body)", `${LISTA_ABRE}<form><input aria-label="x"><button type="submit">Cancelar</button><button type="button">Salvar</button></form>${LISTA_FECHA}`, /o Enter aperta "Cancelar"/],
  ["88 botão com type que não existe", 88, "conferirEnterDosFormulariosA88(document.body)", `${LISTA_ABRE}<form><input aria-label="x"><button type="enviar">Salvar</button></form>${LISTA_FECHA}`, /tem type="enviar"/],
  ["88 formulário sem botão de enviar", 88, "conferirEnterDosFormulariosA88(document.body)", `${LISTA_ABRE}<form><input aria-label="a"><input aria-label="b"><button type="button">Salvar</button></form>${LISTA_FECHA}`, /sem botão de enviar/],
  ["89 data partida em duas caixinhas", 89, "conferirCamposPartidosA89(document.body)", `${LISTA_ABRE}<form><fieldset><legend>Validade</legend><input aria-label="Mês" maxlength=2><input aria-label="Ano" maxlength=2></fieldset></form>${LISTA_FECHA}`, /partido em 2 caixinhas/],
];
test("cada conferência acusa o seu defeito (e a página em branco bem montada passa)", async () => {
  // Página em branco (sem o CSP do molde, que barraria o `style` dos exemplos).
  const contexto = await navegador.newContext({ viewport: { width: TELAS[0].largura, height: TELAS[0].altura } });
  const pagina = await contexto.newPage();
  try {
    for (const [rotulo, n, expr, html, esperado] of DEFEITOS) {
      await pagina.setContent(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>t</title></head><body>${html}</body></html>`);
      await carregar(pagina, n);
      const achados = vazio(await chamar(pagina, n, expr));
      assert.ok(achados.some((a) => esperado.test(a)), `${rotulo}: a conferência não acusou ${esperado}; veio ${JSON.stringify(achados)}`);
    }
    await pagina.setContent(`<!doctype html><html lang="pt-BR"><head><title>t</title></head><body><header><p>Marca</p></header>${LISTA_ABRE}<h1>Tela</h1><form data-dados="da-pessoa"><label for="n">Nome</label><input id="n" autocomplete="name"><label for="o">Observação sobre a rua</label><input id="o" autocomplete="off"><label for="c">Número do cartão de ponto</label><input id="c" autocomplete="off"><button type="submit">Salvar</button></form><p>A linha verde é o seu saldo.</p>${LISTA_FECHA}<div role="status">Item salvo</div><div role="alert">Sem internet</div><div aria-live="polite">Lista atualizada</div><section role="region" aria-label="Versão nova pronta"><p>Versão nova pronta</p><button type="button">Atualizar</button></section></body></html>`);
    await carregar(pagina, 11, 36, 60, 63, 82, 88);
    for (const [, n, expr] of CONFERENCIAS.filter((c) => [11, 36, 60, 63, 82, 88].includes(c[1]))) assert.deepEqual(vazio(await chamar(pagina, n, expr)), [], expr);
  } finally { await contexto.close(); }
});

test("as notas copiadas são as do Repositório: cada uma tem o número no começo e define a sua conferência", () => {
  for (const [, n, expr] of CONFERENCIAS) {
    const texto = readFileSync(path.join(RAIZ, "tests/apoio/acessibilidade/acessibilidade-" + n + ".js"), "utf8");
    assert.match(texto, new RegExp("function " + /^(\w+)\(/.exec(expr)[1] + "\\("), expr);
    assert.match(texto.split("\n")[0], /\(acessibilidade \d+\)/, "primeira linha: o comentário da nota");
  }
});

// ---------- acessibilidade 36 e 11 na estrutura do molde ----------
for (const tela of TELAS) test(`[${tela.nome}] regra 36 e 11: a página tem topo, um main, um h1 no main e a barra de ação é uma região com nome; as duas regiões faladas estão fora do main`, async () => {
  const { contexto, pagina, problemas } = await abrir(tela, "claro");
  try {
    const e = await pagina.evaluate(() => ({
      mains: document.querySelectorAll("main").length,
      h1: [...document.querySelectorAll("h1")].map((h) => h.closest("main") !== null),
      barra: [document.querySelector(".barra-fixa").getAttribute("role"), !!document.querySelector(".barra-fixa").getAttribute("aria-label")],
      topo: document.querySelector("header.topo") !== null,
      faladas: ["aviso-falado", "alerta-falado"].map((id) => { const r = document.getElementById(id); return [r.getAttribute("role"), r.textContent, !document.querySelector("main").contains(r)]; }),
    }));
    assert.deepEqual(e, { mains: 1, h1: [true], barra: ["region", true], topo: true, faladas: [["status", "", true], ["alert", "", true]] });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

// ---------- acessibilidade 3: o aviso falado, no navegador ----------
test("regra 3: avisar escreve na região certa (a urgente na alert), lê o mesmo aviso duas vezes, deixa só o último de vários e vigiarAvisosNovos acusa a região que nasce com texto", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro");
  try {
    await pagina.evaluate(() => {
      window.FALADO = [];
      // o leitor só fala quando o texto da região muda: o mesmo texto escrito por cima do mesmo texto não é falado
      for (const id of ["aviso-falado", "alerta-falado"]) { let antes = ""; new MutationObserver(() => { const t = document.getElementById(id).textContent; if (t && t !== antes) FALADO.push(id[0] + ":" + t); antes = t; }).observe(document.getElementById(id), { childList: true, characterData: true, subtree: true }); }
    });
    await pagina.evaluate(() => AppMolde.avisar("Item salvo")); await pagina.waitForTimeout(200);
    await pagina.evaluate(() => AppMolde.avisar("Item salvo")); await pagina.waitForTimeout(200);
    await pagina.evaluate(() => { AppMolde.avisar("A"); setTimeout(() => AppMolde.avisar("B"), 20); }); await pagina.waitForTimeout(300);
    await pagina.evaluate(() => AppMolde.avisar("Sem internet", { urgente: true })); await pagina.waitForTimeout(200);
    assert.deepEqual(await pagina.evaluate(() => FALADO), ["a:Item salvo", "a:Item salvo", "a:B", "a:Sem internet"]);   // a segunda letra do último é da região alert
  } finally { await contexto.close(); }
  // a vigia
  const outra = await abrir(TELAS[1], "claro");
  try {
    const avisos = [];
    outra.pagina.on("console", (m) => { if (m.type() === "warning") avisos.push(m.text()); });
    const r = await outra.pagina.evaluate(async () => {
      const desligar = AvisoFalado.vigiarAvisosNovos();
      const nasce = document.createElement("p"); nasce.setAttribute("role", "status"); nasce.textContent = "Nasceu falando"; document.body.appendChild(nasce);
      const vazia = document.createElement("p"); vazia.setAttribute("role", "status"); document.body.appendChild(vazia);
      const desligada = document.createElement("p"); desligada.setAttribute("aria-live", "off"); desligada.textContent = "Não fala"; document.body.appendChild(desligada);
      await new Promise((ok) => setTimeout(ok, 50)); desligar();
      const depois = document.createElement("p"); depois.setAttribute("role", "alert"); depois.textContent = "Depois de desligar"; document.body.appendChild(depois);
      await new Promise((ok) => setTimeout(ok, 50)); return true;
    });
    assert.equal(r, true);
    assert.deepEqual(avisos, ["Aviso que nasce com texto não é lido: Nasceu falando"]);
  } finally { await outra.contexto.close(); }
});

// ---------- acessibilidade 3 na árvore de acessibilidade (a que o leitor de tela lê): a região falada existe, está ligada e tem o texto, também com janela modal aberta ----------
// Região viva escondida (hidden, display:none, aria-hidden) ou com aria-live="off" some da árvore ou perde o `live`: o aviso fica mudo sem erro nenhum.
async function falados(contexto, pagina) {
  const cdp = await contexto.newCDPSession(pagina);
  const { nodes } = await cdp.send("Accessibility.getFullAXTree");
  const por = new Map(nodes.map((n) => [n.nodeId, n]));
  const texto = (n) => (n.childIds || []).map((i) => por.get(i)).filter(Boolean).map((c) => (c.role?.value === "InlineTextBox" ? "" : (c.name?.value ?? "") + texto(c))).join("");
  return nodes.filter((n) => !n.ignored && /^(status|alert)$/.test(n.role?.value)).map((n) => `${n.role.value}/${n.properties?.find((x) => x.name === "live")?.value?.value}/${texto(n)}`);
}
const FALADOS_CERTOS = ["status/polite/Item salvo", "alert/assertive/Sem internet"];
const avisarOsDois = (pagina) => pagina.evaluate(() => { AppMolde.avisar("Item salvo"); AppMolde.avisar("Sem internet", { urgente: true }); });
test("regra 3 na árvore de acessibilidade: o aviso educado é status/polite e o urgente é alert/assertive, com o texto dentro", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro");
  try {
    await avisarOsDois(pagina); await pagina.waitForTimeout(250);
    const f = await falados(contexto, pagina);
    for (const certo of FALADOS_CERTOS) assert.ok(f.includes(certo), certo + " não está em " + JSON.stringify(f));
  } finally { await contexto.close(); }
});
for (const [rotulo, estraga] of [['aria-live="off"', 'r.setAttribute("aria-live", "off")'], ["hidden", "r.hidden = true"], ['aria-hidden="true"', 'r.setAttribute("aria-hidden", "true")'], ["display:none", 'r.style.display = "none"']])
  test(`regra 3: com ${rotulo} na região falada o aviso fica mudo, e a árvore de acessibilidade mostra (é o que o teste acima pega)`, async () => {
    const { contexto, pagina } = await abrir(TELAS[1], "claro");
    try {
      await pagina.evaluate(`for (const id of ["aviso-falado", "alerta-falado"]) { const r = document.getElementById(id); ${estraga}; }`);
      await avisarOsDois(pagina); await pagina.waitForTimeout(250);
      const f = await falados(contexto, pagina);
      for (const certo of FALADOS_CERTOS) assert.ok(!f.includes(certo), `${rotulo}: ${certo} ainda aparece como falado em ${JSON.stringify(f)}`);
    } finally { await contexto.close(); }
  });
test("regra 3 com janela modal aberta: o que está fora da janela fica inerte, e o aviso (educado e urgente) continua na árvore, com o texto; fechada a janela, volta ao corpo", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro");
  try {
    await pagina.evaluate(() => { const d = document.createElement("dialog"); d.className = "folha"; d.setAttribute("aria-label", "Exemplo"); d.innerHTML = '<h2>Janela</h2><button type="button">ok</button>'; document.body.appendChild(d); Janela.ligar(d); Janela.abrir(d); });
    await pagina.evaluate(() => { AppMolde.avisar("Salvo na janela"); AppMolde.avisar("Erro na janela", { urgente: true }); }); await pagina.waitForTimeout(250);
    const f = await falados(contexto, pagina);
    assert.ok(f.includes("status/polite/Salvo na janela"), "aviso educado com janela aberta: " + JSON.stringify(f));
    assert.ok(f.includes("alert/assertive/Erro na janela"), "aviso urgente com janela aberta: " + JSON.stringify(f));
    await pagina.evaluate(() => { document.querySelector("dialog").close(); AppMolde.avisar("Depois de fechar"); }); await pagina.waitForTimeout(250);
    assert.ok((await falados(contexto, pagina)).includes("status/polite/Depois de fechar"));
    assert.equal(await pagina.evaluate(() => document.getElementById("aviso-falado").parentNode === document.body), true);
  } finally { await contexto.close(); }
});
test("regra 3: o aviso de versão é uma região com nome e o botão dentro (não nasce com texto em role=status); a versão nova é falada pela região viva", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro");
  try {
    await pagina.evaluate(() => Atualizacao.mostrar(() => {})); await pagina.waitForTimeout(250);
    const e = await pagina.evaluate(() => { const a = document.getElementById("aviso-versao"); return [a.getAttribute("role"), a.getAttribute("aria-label"), a.querySelector("button") !== null]; });
    assert.deepEqual(e, ["region", "Versão nova pronta", true]);
    assert.ok((await falados(contexto, pagina)).includes("status/polite/Versão nova pronta"));
  } finally { await contexto.close(); }
});

// regra 2, M2: botão que navega pelo código (guardarFoco sem evento): sem id não deixa o foco de uma ida antiga; com id que não recebeu foco ao toque (Safari) vale o botão tocado
test("regra 2: botão sem id que navega pelo código limpa o foco guardado (o Voltar leva ao título), e botão com id sem foco no toque (Safari) volta a ele", async () => {
  const { contexto, pagina } = await montarRotas();
  try {
    await pagina.evaluate(() => {
      TELAS.lista = () => '<h1>Clientes</h1><a id="item-2" href="#/cliente/2">Maria</a> <button type="button" id="novo-com-id">Novo</button> <button type="button" class="novo-sem-id">Outro</button>';
      document.addEventListener("click", (e) => { if (e.target.closest("button")) { TELA.guardarFoco(); history.pushState(null, "", "/cliente/9"); mostrarTela(); } });
      mostrarTela();
    });
    await pagina.click("#item-2"); await esperarRota(pagina, "/cliente/2");
    await pagina.evaluate(() => history.back()); await esperarRota(pagina, "/");
    assert.equal(await foco(pagina), "item-2");
    await pagina.click(".novo-sem-id"); await esperarRota(pagina, "/cliente/9");
    await pagina.evaluate(() => history.back()); await esperarRota(pagina, "/");
    assert.equal(await foco(pagina), "H1:Clientes", "botão sem id: o foco do item antigo não pode voltar");
    await pagina.evaluate(() => { document.activeElement.blur(); document.getElementById("novo-com-id").click(); }); await esperarRota(pagina, "/cliente/9");
    await pagina.evaluate(() => history.back()); await esperarRota(pagina, "/");
    assert.equal(await foco(pagina), "novo-com-id", "Safari: o toque não deu foco ao botão, mas o botão tocado é o que volta");
  } finally { await contexto.close(); }
});

test("regra 2: o link sem id volta pelo href e o histórico guarda o foco sem perder o resto do estado da entrada", async () => {
  const { contexto, pagina } = await montarRotas();
  try {
    await pagina.evaluate(() => { TELAS.lista = () => '<h1>Clientes</h1><a href="#/cliente/2">Maria sem id</a>'; history.replaceState({ outro: 7 }, ""); mostrarTela(); });
    await pagina.click("text=Maria sem id"); await esperarRota(pagina, "/cliente/2");
    await pagina.evaluate(() => history.back()); await esperarRota(pagina, "/");
    assert.equal(await foco(pagina), "A:Maria sem id");
    assert.equal(await pagina.evaluate(() => history.state.outro), 7);
  } finally { await contexto.close(); }
});

// ---------- acessibilidade 2: troca de tela, numa página de duas telas com roteador de caminho ----------
const ROTAS = `window.ESCONDER = false;
window.TELAS = { lista: () => '<h1>Clientes</h1><ul><li><a id="item-1" href="#/cliente/1">Ana</a></li><li' + (ESCONDER ? ' hidden' : '') + '><a id="item-2" href="#/cliente/2">Maria Souza</a></li><li><a id="item-3" href="#/cliente/3">Rui</a></li></ul>', ficha: () => '<h1>Maria Souza</h1><a id="menu-clientes" href="#/">Clientes</a>' };
window.mostrarTela = () => { const m = document.querySelector('main'), ficha = location.pathname.startsWith('/cliente'); m.dataset.titulo = ficha ? 'Ficha do cliente' : 'Clientes'; m.innerHTML = TELAS[ficha ? 'ficha' : 'lista'](); window.TELA.anunciarTela(); };
document.addEventListener('click', (e) => { const a = e.target.closest('a[href^="#/"]'); if (a) { e.preventDefault(); history.pushState(null, '', a.getAttribute('href').slice(1)); mostrarTela(); } });
addEventListener('popstate', () => mostrarTela());`;
async function montarRotas() {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const pagina = await contexto.newPage();
  await pagina.route("**/vazio.html", (r) => r.fulfill({ contentType: "text/html", body: "<!doctype html><html lang=pt-BR><title>x</title><body><header><a id=nome-app href=#/>App</a></header><main></main></body></html>" }));
  await pagina.goto(site.url + "vazio.html");
  await pagina.evaluate(() => history.replaceState(null, "", "/"));   // o caminho (e não o #) muda, e a primeira tela é "/"
  await pagina.evaluate(readFileSync(path.join(RAIZ, "src/anuncio-de-tela.js"), "utf8"));
  await pagina.evaluate(() => { window.TELA = AnuncioDeTela.criarAnuncioDeTela({ nomeDoApp: "NOME-DO-APP" }); });
  await pagina.evaluate(ROTAS); await pagina.evaluate(() => mostrarTela());
  return { contexto, pagina };
}
const foco = (pagina) => pagina.evaluate(() => { const a = document.activeElement; return a === document.body ? "corpo" : a.id || a.tagName + ":" + a.textContent; });
const esperarRota = async (pagina, caminho) => { await pagina.waitForFunction((c) => location.pathname === c, caminho); await pagina.waitForTimeout(80); };

test("regra 2: tela nova leva o foco ao h1 da tela (não ao nome do app no topo) e o título da aba é o da rota", async () => {
  const { contexto, pagina } = await montarRotas();
  try {
    assert.equal(await foco(pagina), "corpo", "na abertura o foco não se mexe");
    assert.equal(await pagina.title(), "Clientes · NOME-DO-APP");
    await pagina.click("#item-2"); await esperarRota(pagina, "/cliente/2");
    assert.equal(await pagina.title(), "Ficha do cliente · NOME-DO-APP");
    assert.equal(await foco(pagina), "H1:Maria Souza");
  } finally { await contexto.close(); }
});
test("regra 2: o Voltar devolve o foco ao item tocado (também quando o toque não dá foco ao link, como no Safari)", async () => {
  const { contexto, pagina } = await montarRotas();
  try {
    await pagina.click("#item-2"); await esperarRota(pagina, "/cliente/2");
    await pagina.evaluate(() => history.back()); await esperarRota(pagina, "/");
    assert.equal(await foco(pagina), "item-2");
    await pagina.evaluate(() => document.getElementById("item-3").click()); await esperarRota(pagina, "/cliente/3");
    await pagina.evaluate(() => history.back()); await esperarRota(pagina, "/");
    assert.equal(await foco(pagina), "item-3", "clique sem foco no link: vale o link tocado");
  } finally { await contexto.close(); }
});
test("regra 2: item guardado que sumiu (filtro) leva o foco ao título; ir pelo menu não restaura o foco de uma ida antiga", async () => {
  const { contexto, pagina } = await montarRotas();
  try {
    await pagina.click("#item-2"); await esperarRota(pagina, "/cliente/2");
    await pagina.evaluate(() => { ESCONDER = true; history.back(); }); await esperarRota(pagina, "/");
    assert.equal(await foco(pagina), "H1:Clientes");
    await pagina.evaluate(() => { ESCONDER = false; }); await pagina.evaluate(() => mostrarTela());
    await pagina.click("#item-2"); await esperarRota(pagina, "/cliente/2");
    await pagina.click("#menu-clientes"); await esperarRota(pagina, "/");
    assert.equal(await foco(pagina), "H1:Clientes");
  } finally { await contexto.close(); }
});
test("regra 2 no molde: o título da aba é o do app, o h1 está no main e AppMolde.tela existe", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro");
  try {
    assert.equal(await pagina.title(), "Prazos Fácil");
    assert.equal(await pagina.evaluate(() => typeof AppMolde.tela.anunciarTela), "function");
    assert.equal(await pagina.evaluate(() => document.querySelector("main h1").id), "t-tela");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

// ---------- acessibilidade 73 no navegador: o campo preenchido pelo navegador usa as cores do tema ----------
for (const tema of ["claro", "escuro"]) test(`[${tema}] regra 73: a regra do autofill existe na folha de estilo carregada e usa as cores do tema`, async () => {
  const { contexto, pagina } = await abrir(TELAS[1], tema);
  try {
    const regra = await pagina.evaluate(() => {
      for (const f of document.styleSheets) for (const r of f.cssRules) if (r.selectorText && r.selectorText.includes(":-webkit-autofill")) return { sombra: r.style.boxShadow, texto: r.style.getPropertyValue("-webkit-text-fill-color") };
      return null;
    });
    assert.ok(regra, "regra :-webkit-autofill na folha");
    assert.match(regra.sombra, /1000px/);
    assert.equal(regra.texto, "var(--ink)");
  } finally { await contexto.close(); }
});
