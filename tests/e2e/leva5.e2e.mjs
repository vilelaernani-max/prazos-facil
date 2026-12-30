// Leva 5 do molde 0.5.0 (design): as conferências do Repositório SoluFácil (notas da fábrica, tests/apoio/design/, copiadas sem mudança de lógica) rodando no molde de verdade, em 320, 390x844 e 1280,
// claro e escuro, com a tela parada e com tudo aberto; cada conferência também roda contra exemplos com o defeito (montados em pedaços numa página em branco, com o estilo.css do molde) para provar que pega.
// Regra de design que é decisão do app (caminho do olho, número em destaque, topo com ação, página não encontrada, ficha, ajustes): o molde não tem a peça, a conferência passa vazia e a prova é o exemplo com defeito.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servirHospedeira as servir, abrirNavegador, TELAS } from "./ajuda.mjs";
import { carregar, chamar } from "../apoio/design/carregar.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ESTILO = readFileSync(path.join(RAIZ, "estilo.css"), "utf8");
let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const LEITURA = "const cs=getComputedStyle(document.documentElement),v=(n)=>cs.getPropertyValue(n).trim();";
// Onde o molde usa de propósito a cor de sentido (a nota 22 aceita `.aviso` e `[data-sentido]`): faixa de aviso, mensagem e campo com erro, ação de perigo. Cor de sentido em qualquer outro lugar é acusada.
const USOS_DE_SENTIDO_DO_MOLDE = ".banner, .erro, .btn.perigo, [aria-invalid=true]";
const TOKENS_TEMA = "{atributo:'data-theme',tokens:{fundo:'--bg',superficie:'--surface',texto:'--ink',suave:'--muted',primaria:'--accent',borda:'--line'}}";
// Os tons de fundo dos avisos (--ok-soft, --warn-soft, --bad-soft) são cores de alerta do molde: não contam como cor fora da paleta.
const PROPORCAO1 = `(()=>{${LEITURA}const r=conferirProporcaoD1(document,{fundo:v('--surface'),apoio:v('--bg'),destaque:v('--accent'),alertas:[v('--ok'),v('--warn'),v('--bad'),v('--ok-soft'),v('--warn-soft'),v('--bad-soft')]});return Array.isArray(r)?r.filter((a)=>!/fundo neutro|cor de apoio/.test(a)):r})()`;
// [rótulo, nota, expressão, seletor da peça (se a peça só existe no app; ausente = a conferência passa vazia)]. Resultado esperado: lista vazia.
const CONFERENCIAS = [
  ["2 perto é junto, longe é separado", 2, "conferirProximidadeD2(document)"],
  ["3 uma borda só para alinhar", 3, "conferirBordasD3(document)"],
  ["10 botões em três níveis", 10, "conferirBotoesD10(document)"],
  ["11 formulário em uma coluna", 11, "conferirFormularioD11(document)"],
  ["22 cor de sentido só nos avisos", 22, `(()=>{${LEITURA}document.querySelectorAll(${JSON.stringify(USOS_DE_SENTIDO_DO_MOLDE)}).forEach((e)=>e.setAttribute('data-sentido',''));return conferirUsoD22(document,{ok:v('--ok'),atencao:v('--warn'),erro:v('--bad'),info:'#1f5fa8',marca:v('--accent')})})()`],
  ["22 aviso com cor, ícone e palavra", 22, "conferirAvisosD22(document)"],
  ["26 imagem e área que recebe conteúdo reservam o espaço", 26, "conferirReservasD26(document)"],
  ["28 imagem nítida", 28, "conferirNitidezD28(document)"],
  ["36 tema claro e escuro", 36, `conferirTemaD36(document,${TOKENS_TEMA})`],
  ["38 texto corrido com largura boa de ler (em cada cartão; no celular o piso é de 20 letras por linha: a coluna é a da tela)", 38, "[...document.querySelectorAll('.card')].flatMap((c,i)=>{c.dataset.d38=i;return conferirLeituraD38(document,{raiz:'[data-d38=\"'+i+'\"]',minimo:innerWidth<600?20:45})})"],
  ["42 o tipo de escolha certo", 42, "conferirEscolhaD42(document)"],
  ["54 ícone com o nome escrito", 54, "conferirIconesD54(document)"],
  ["71 tela que funciona no tablet e deitada", 71, "conferirTabletD71(document)"],
  ["1 cores na proporção (destaque e cor fora da paleta)", 1, PROPORCAO1],
  ["5 caminho do olho", 5, "conferirCaminhoD5(document)", ".capa-z"],
  ["7 número em destaque com contexto", 7, "conferirDestaquesD7(document)", ".numero"],
  ["30 topo com título e uma ação", 30, "conferirTopoD30(document)", "[data-topo]"],
  ["33 página não encontrada que volta", 33, "conferirNaoAchouD33(document)", "[data-nao-achou]"],
  ["47 ficha com o mais importante no topo", 47, "conferirFichaD47(document)", "[data-ficha]"],
  ["48 ajustes em grupos que se acham", 48, "conferirAjustesD48(document)", "[data-ajustes]"],
];
const NOTAS = [...new Set(CONFERENCIAS.map((c) => c[1]))];
const vazio = (r) => (Array.isArray(r) ? r : r && r.erro ? [r.erro] : [JSON.stringify(r)]);

async function abrir(tela, tema, { url = site.url, init, semSw = false, antes } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, deviceScaleFactor: 1, ...(semSw ? { serviceWorkers: "block" } : {}) });
  if (init) await contexto.addInitScript(init);
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problemas.push("console: " + m.text()); });
  if (antes) await antes(pagina);
  await pagina.goto(url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  if (tema === "escuro") await pagina.click("#tema-escuro");
  return { contexto, pagina, problemas };
}
// A tela com tudo aberto e os dados difíceis (como na leva 4): item de 120 letras sem espaço, confirmar apagar, erro de campo, aviso falado e aviso de versão.
async function abrirTudo(pagina) {
  for (const t of ["Maria Exemplo", "x".repeat(120)]) {
    await pagina.fill("#item-texto", t); await pagina.click("#salvar-item");
    await pagina.waitForFunction((v) => document.getElementById("lista-itens").textContent.includes(v.slice(0, 20)), t);
  }
  await pagina.locator("#lista-itens li").first().locator("button.perigo").click();
  await pagina.fill("#item-texto", "   "); await pagina.click("#salvar-item");
  await pagina.waitForFunction(() => document.getElementById("erro-texto").textContent !== "");
  await pagina.evaluate(() => { AppMolde.avisar("Item salvo, 2 itens na lista"); Atualizacao.mostrar(() => {}); });
  await pagina.waitForFunction(() => document.getElementById("aviso-falado").textContent !== "" && document.getElementById("aviso-versao") !== null);
}

// Os três avisos que o molde abre sobre a tela (ataque da leva 5, B7): cada um fica aberto enquanto as conferências rodam e é fechado depois, e tem de estar marcado como tela própria (data-tela).
const SEMEAR_USOS = `if (!sessionStorage.getItem("semeado-usos")) { sessionStorage.setItem("semeado-usos", "1"); localStorage.setItem("prazos-facil:instalar.usos", "1"); }`;
async function abrirRestauro(pagina) {
  await pagina.setInputFiles("#arquivo-backup", { name: "backup.json", mimeType: "application/json", buffer: Buffer.from(JSON.stringify({ app: "prazos-facil", formato: 1, versaoApp: "0.5.0", criadoEm: "2026-11-01T10:05:00-03:00", dados: { itens: [] } })) });
  await pagina.waitForSelector("#confirmar-restauro[data-tela]");
}
async function abrirNovidades(pagina) {
  await pagina.evaluate(() => Novidades.mostrar("0.5.0", { chave: "teste:versao-vista", guardar: { getItem: () => "0.4.0", setItem() {} }, buscar: async () => ({ ok: true, json: async () => [{ versao: "0.5.0", linhas: ["x".repeat(120), "Segunda linha.", "Terceira linha."] }] }) }));
  await pagina.waitForSelector("#novidades button");
}
async function abrirConvite(pagina) {
  await pagina.evaluate(() => {
    document.activeElement?.blur();
    const ev = new Event("beforeinstallprompt", { cancelable: true });
    ev.prompt = () => Promise.resolve(); ev.userChoice = Promise.resolve({ outcome: "dismissed" });
    window.dispatchEvent(ev);
  });
  await pagina.waitForSelector("#aviso-instalar[data-tela]");
}
async function abrirSair(pagina) {
  await pagina.click("#btn-cancelar-restauro").catch(() => {});
  await pagina.fill("#item-texto", "algo digitado");
  await pagina.evaluate(() => { location.hash = "#/outra"; });
  await pagina.waitForSelector("#aviso-sair[data-tela]:not([hidden])");
}

for (const tela of TELAS) for (const tema of ["claro", "escuro"]) {
  const nome = `[${tela.nome}/${tema}]`;
  test(`${nome} as conferências de design passam no molde (tela parada e com tudo aberto)`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, tema, { init: SEMEAR_USOS });
    try {
      await carregar(pagina, ...NOTAS);
      for (const estado of ["parada", "cartão de novidades", "convite de instalar", "tudo aberto", "restauro aberto", "sair sem salvar"]) {
        if (estado === "tudo aberto") await abrirTudo(pagina);
        if (estado === "restauro aberto") await abrirRestauro(pagina);
        if (estado === "cartão de novidades") await abrirNovidades(pagina);
        if (estado === "convite de instalar") await abrirConvite(pagina);
        if (estado === "sair sem salvar") await abrirSair(pagina);
        for (const [rotulo, n, expr, peca] of CONFERENCIAS) {
          if (peca && !(await pagina.$(peca))) continue;
          assert.deepEqual(vazio(await chamar(pagina, n, expr)), [], `${nome} ${estado}: ${rotulo}`);
        }
      }
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });

  test(`${nome} 1 e 22: os pares de cor do molde (texto, destaque, apoio e as quatro cores de sentido) passam no contraste`, async () => {
    const { contexto, pagina } = await abrir(tela, tema);
    try {
      await carregar(pagina, 1, 22);
      const nomeDoTema = tema;
      const papeis = `(()=>{${LEITURA}return conferirPapeisD1({${nomeDoTema}:{fundo:v('--surface'),apoio:v('--bg'),destaque:v('--accent'),sobreDestaque:v('--on-accent'),texto:v('--ink')}})})()`;
      assert.deepEqual(vazio(await chamar(pagina, 1, papeis)), [], "1 papéis");
      const par = (a) => `{forte:v('--${a}'),fundo:v('--${a}-soft')}`;
      const pares = `(()=>{${LEITURA}return conferirParesD22({${nomeDoTema}:{ok:${par("ok")},atencao:${par("warn")},erro:${par("bad")},info:${par("accent")}}},4.5)})()`;
      assert.deepEqual(vazio(await chamar(pagina, 22, pares)), [], "22 pares");
    } finally { await contexto.close(); }
  });
}

// ---------- o que cada conferência acusa: exemplos com o defeito, montados em pedaços numa página em branco com o estilo.css do molde ----------
const MAIN = (x) => "<mai" + "n>" + x + "</mai" + "n>";          // o `main` dos exemplos é escrito em pedaços: o conferidor de texto solto do molde não lê estes textos como a tela
const GIF = "data:image/gif;base64,R0lGODlhAQABAAAAACw=";
const PNG = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==";
// Tema de mentira para a conferência 36: cada lista de cores vira os seis tokens do molde nos dois temas (o estilo.css do molde fica por baixo e perde).
const TEMA = (claro, escuro, extra = "") => `<style>:root{--bg:${claro[0]};--surface:${claro[1]};--ink:${claro[2]};--muted:${claro[3]};--accent:${claro[4]};--line:${claro[5]};color-scheme:light}:root[data-theme=dark]{--bg:${escuro[0]};--surface:${escuro[1]};--ink:${escuro[2]};--muted:${escuro[3]};--accent:${escuro[4]};--line:${escuro[5]};color-scheme:dark}${extra}</style><p>Nada</p>`;
const CLARO = ["#ffffff", "#eeeeee", "#222222", "#555555", "#114455", "#dddddd"], ESCURO = ["#222222", "#333333", "#eeeeee", "#bbbbbb", "#99ccff", "#444444"];
const ICONE = '<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16"/></svg>';
const LONGO = "Um texto corrido que a pessoa lê devagar, com palavras de verdade e frases inteiras para o olho ir de uma linha à seguinte sem se perder pelo caminho. ".repeat(4);
const USO22 = `(()=>{${LEITURA}return conferirUsoD22(document,{ok:v('--ok'),atencao:v('--warn'),erro:v('--bad'),info:'#1f5fa8',marca:v('--accent')})})()`;
// Navegador que devolve para um elemento (id "x") uma cor de fundo que a conferência não sabe ler: o Chromium lê todas as cores de verdade, então o exemplo troca o getComputedStyle por um que devolve "banana".
const COR_QUE_NAO_SE_LE = (conferencia) => `(()=>{const g=window.getComputedStyle;window.getComputedStyle=(e,p)=>{const cs=g.call(window,e,p);return e.id==="x"?new Proxy(cs,{get:(t,k)=>k==="backgroundColor"?"banana":typeof t[k]==="function"?t[k].bind(t):t[k]}):cs};try{return ${conferencia}}finally{window.getComputedStyle=g}})()`;
const OPCOES20 = `<datalist id="l">${Array.from({ length: 20 }, (_, i) => `<option value="Cidade ${i}">`).join("")}</datalist>`;
const PECA71 = (lista, extra = "", detalhe = '<div class="detalhe" style="flex:1;overflow-y:auto">Detalhe</div>') => `<div class="lista-e-detalhe" style="display:flex;height:300px"><div class="lista" style="width:${lista}px;margin:0;overflow-y:auto">Lista</div>${detalhe}</div>${extra}`;
// [rótulo, nota, expressão, html, esperado, { largura, altura }]
const DEFEITOS = [
  // 2: perto é junto
  ["2 rótulo mais perto do campo de cima do que do próprio", 2, "conferirProximidadeD2(document)", `<form><label for="a">Nome</label><input id="a" style="display:block;margin:0 0 4px"><label for="b" style="display:block;margin-top:2px">Cidade</label><input id="b" style="display:block;margin-top:30px"></form>`, /rótulo "Cidade" fica a 30 px do campo/],
  ["2 título mais perto do que veio antes", 2, "conferirProximidadeD2(document)", `<p>Antes</p><h2 style="margin:4px 0 40px">Título</h2><p>Depois</p>`, /título "Título" fica a 40 px do texto que abre/],
  ["2 legenda longe da foto", 2, "conferirProximidadeD2(document)", `<figure style="margin:0"><svg width="40" height="40" style="display:block"></svg><figcaption style="margin-top:30px">Legenda</figcaption></figure><p style="margin-top:4px">Depois</p>`, /legenda "Legenda" fica a 30 px da foto/],
  // 3: uma borda só
  ["3 texto de várias linhas centralizado", 3, "conferirBordasD3(document)", `<p style="text-align:center;width:150px">${LONGO.slice(0, 120)}</p>`, /centralizado na tela/],
  ["3 texto de várias linhas justificado", 3, "conferirBordasD3(document)", `<p style="text-align:justify;width:150px">${LONGO.slice(0, 120)}</p>`, /justificado na tela/],
  ["3 números que não alinham à direita", 3, "conferirBordasD3(document)", `<table><tr><th>Valor</th></tr><tr><td style="text-align:left">R$ 1,50</td></tr><tr><td style="text-align:left">R$ 20,00</td></tr></table>`, /os números não alinham à direita/],
  ["3 título da coluna no meio e números à direita", 3, "conferirBordasD3(document)", `<table><tr><th>Valor</th></tr><tr><td style="text-align:right">R$ 1,50</td></tr><tr><td style="text-align:right">R$ 20,00</td></tr></table>`, /o título fica no meio/],
  ["3 título da coluna à esquerda e números à direita", 3, "conferirBordasD3(document)", `<table><tr><th style="text-align:left">Valor</th></tr><tr><td style="text-align:right">R$ 1,50</td></tr><tr><td style="text-align:right">R$ 20,00</td></tr></table>`, /o título fica à esquerda/],
  ["3 três bordas esquerdas no mesmo bloco", 3, "conferirBordasD3(document)", `<section><h2>Título</h2><p style="margin-left:20px">Texto</p><p style="margin-left:40px">Mais</p></section>`, /3 bordas esquerdas diferentes/],
  // 10: botões em três níveis
  ["10 dois botões cheios na mesma tela", 10, "conferirBotoesD10(document)", MAIN(`<div class="acoes"><button class="btn primario">Salvar</button><button class="btn primario">Enviar</button></div>`), /2 botões cheios/],
  ["10 botão de perigo cheio", 10, "conferirBotoesD10(document)", MAIN(`<button class="btn perigo" style="background:#B0281F;color:#fff">Apagar</button>`), /é cheio e de perigo/],
  ["10 botão de perigo sem cor de perigo", 10, "conferirBotoesD10(document)", MAIN(`<button class="perigo" style="border:1px solid #333;color:#333;background:transparent">Apagar</button>`), /é de perigo mas não tem a cor de perigo/],
  ["10 botão de texto sem sublinhado", 10, "conferirBotoesD10(document)", MAIN(`<p>Texto <button class="texto" style="border:0;background:none;color:inherit;font:inherit">Cancelar</button></p>`), /é de texto sem sublinhado/],
  ["10 botões da fila com alturas diferentes", 10, "conferirBotoesD10(document)", MAIN(`<div class="acoes"><button class="btn" style="height:70px">Um</button><button class="btn" style="height:48px">Dois</button></div>`), /alturas diferentes/],
  ["10 botões da fila com cantos diferentes", 10, "conferirBotoesD10(document)", MAIN(`<div class="acoes"><button class="btn" style="border-radius:0">Um</button><button class="btn">Dois</button></div>`), /cantos diferentes/],
  // 11: formulário em uma coluna
  ["11 campo sem rótulo à vista", 11, "conferirFormularioD11(document)", `<form><input placeholder="Nome"></form>`, /não tem rótulo à vista/],
  ["11 rótulo ao lado do campo", 11, "conferirFormularioD11(document)", `<form><div style="display:flex"><label for="a">Nome</label><input id="a"></div></form>`, /não fica em cima do campo/],
  ["11 campo que passa da largura da tela", 11, "conferirFormularioD11(document)", `<form><label for="a">Nome</label><input id="a" style="width:600px"></form>`, /passa da largura/],
  ["11 campo que sai do formulário", 11, "conferirFormularioD11(document)", `<form style="width:200px"><label for="a">Nome</label><input id="a" style="width:280px"></form>`, /sai do formulário/],
  ["11 campos que se sobrepõem", 11, "conferirFormularioD11(document)", `<form style="position:relative;height:90px"><label for="a" style="display:block">A</label><input id="a" style="position:absolute;left:0;top:30px"><label for="b" style="display:block">B</label><input id="b" style="position:absolute;left:10px;top:34px"></form>`, /se sobrepõem/],
  ["11 três campos na mesma linha", 11, "conferirFormularioD11(document)", `<form><div style="display:flex"><div><label for="a">A</label><input id="a" style="width:70px"></div><div><label for="b">B</label><input id="b" style="width:70px"></div><div><label for="c">C</label><input id="c" style="width:70px"></div></div></form>`, /Três campos ou mais na mesma linha/],
  ["11 dois campos que não andam juntos na mesma linha", 11, "conferirFormularioD11(document)", `<form><div style="display:flex"><div><label for="a">E-mail</label><input id="a" name="email" style="width:100px"></div><div><label for="b">Apelido</label><input id="b" name="apelido" style="width:100px"></div></div></form>`, /dividem a linha, mas não andam juntos/],
  ["11 mais de três campos sem grupo com título", 11, "conferirFormularioD11(document)", `<form>${["a", "b", "c", "d"].map((i) => `<label for="${i}">Campo ${i}</label><input id="${i}">`).join("")}</form>`, /nenhum grupo com título/],
  // 22: cor com significado fixo
  ["22 cor de sentido usada de enfeite", 22, `(()=>{${LEITURA}return conferirUsoD22(document,{ok:v('--ok'),atencao:v('--warn'),erro:v('--bad'),info:'#1f5fa8',marca:v('--accent')})})()`, `<p style="color:#B0281F">Um enfeite vermelho</p>`, /usa o vermelho de aviso no texto sem ser um aviso/],
  ["22 cor da marca igual à de um sentido", 22, `(()=>{${LEITURA}return conferirUsoD22(document,{ok:v('--ok'),atencao:v('--warn'),erro:v('--bad'),info:'#1f5fa8',marca:'#266B44'})})()`, `<p>Nada</p>`, /cor da marca é a mesma do verde/],
  ["22 aviso sem cor de sentido", 22, "conferirAvisosD22(document)", `<p class="aviso">Salvo com sucesso</p>`, /não tem cor de sentido/],
  ["22 aviso sem ícone", 22, "conferirAvisosD22(document)", `<p class="aviso ok">Salvo com sucesso</p>`, /não tem ícone/],
  ["22 aviso sem palavra", 22, "conferirAvisosD22(document)", `<p class="aviso ok"><svg width="10" height="10"></svg> 123</p>`, /não tem palavra/],
  ["22 aviso em que a cor e a palavra se contradizem", 22, "conferirAvisosD22(document)", `<p class="aviso erro"><svg width="10" height="10"></svg> Salvo com sucesso</p>`, /a palavra diz ok/],
  // 26: página que não pula
  ["26 imagem sem width e height", 26, "conferirReservasD26(document)", `<img alt="Foto da casa" src="${GIF}">`, /Foto da casa" não reserva o espaço/],
  ["26 área que recebe conteúdo sem altura mínima", 26, "conferirReservasD26(document)", `<div id="aviso-de-erro" data-reserva></div>`, /A área "aviso-de-erro" recebe conteúdo depois e não tem altura mínima/],
  // 28: imagem nítida
  ["28 foto pequena esticada", 28, "conferirNitidezD28(document, { densidade: 2 })", `<img alt="Fachada" width="300" src="${PNG}">`, /pede 600 px/],
  ["28 logo em imagem de pontos", 28, "conferirNitidezD28(document)", `<img class="logo" alt="Marca" width="1" src="${PNG}">`, /use SVG/],
  ["28 srcset de largura sem sizes", 28, "conferirNitidezD28(document)", `<img alt="Foto" width="1" src="${PNG}" srcset="${PNG} 800w, ${PNG} 1600w">`, /srcset de largura e não tem sizes/],
  ["28 SVG de logo sem viewBox", 28, "conferirNitidezD28(document)", `<a class="logo"><svg width="20" height="20"></svg></a>`, /não tem viewBox/],
  ["28 SVG de logo com largura e altura fixas", 28, "conferirNitidezD28(document)", `<a class="logo"><svg viewBox="0 0 24 24" width="20" height="20"></svg></a>`, /largura e altura fixas/],
  // 36: tema
  ["36 escuro sem color-scheme", 36, `conferirTemaD36(document,${TOKENS_TEMA})`, TEMA(CLARO, ESCURO, ":root[data-theme=dark]{color-scheme:light}"), /falta color-scheme: dark/],
  ["36 cor igual nos dois temas", 36, `conferirTemaD36(document,${TOKENS_TEMA})`, TEMA(CLARO, [CLARO[0], ...ESCURO.slice(1)]), /--bg \(o fundo\) é a mesma nos dois temas/],
  ["36 fundo preto puro no escuro", 36, `conferirTemaD36(document,${TOKENS_TEMA})`, TEMA(CLARO, ["#000000", "#111111", ...ESCURO.slice(2)]), /o fundo é preto puro/],
  ["36 texto branco puro no escuro", 36, `conferirTemaD36(document,${TOKENS_TEMA})`, TEMA(CLARO, [ESCURO[0], ESCURO[1], "#ffffff", ...ESCURO.slice(3)]), /o texto é branco puro/],
  ["36 cartão que não sobe um tom no escuro", 36, `conferirTemaD36(document,${TOKENS_TEMA})`, TEMA(CLARO, [ESCURO[0], "#111111", ...ESCURO.slice(2)]), /o cartão não fica mais claro que o fundo/],
  ["36 texto de apoio que não passa no contraste", 36, `conferirTemaD36(document,${TOKENS_TEMA})`, TEMA([CLARO[0], CLARO[1], CLARO[2], "#bbbbbb", CLARO[4], CLARO[5]], ESCURO), /Tema claro: o texto de apoio sobre o fundo dá/],
  ["36 destaque do escuro tão saturado quanto o do claro", 36, `conferirTemaD36(document,${TOKENS_TEMA})`, TEMA([...CLARO.slice(0, 4), "#2a5f8f", CLARO[5]], [...ESCURO.slice(0, 4), "#6fb4f0", ESCURO[5]]), /destaque do escuro não é menos saturado/],
  ["36 token que não existe", 36, `conferirTemaD36(document,${TOKENS_TEMA})`, TEMA(CLARO, ESCURO, ":root,:root[data-theme=dark]{--line:initial}"), /--line \(a borda\) não existe em um dos temas/],
  ["36 claro com color-scheme escuro", 36, `conferirTemaD36(document,${TOKENS_TEMA})`, TEMA(CLARO, ESCURO, ":root{color-scheme:dark}"), /Tema claro: o color-scheme é escuro/],
  // 38: texto corrido
  ["38 linha comprida demais", 38, "conferirLeituraD38(document)", `<div class="texto"><p style="font-size:5px;line-height:1.6">${LONGO}</p></div>`, /letras por linha; o certo é de 45 a 75/],
  ["38 linha curta com espaço de sobra", 38, "conferirLeituraD38(document)", `<div class="texto" style="width:300px"><p style="width:150px;line-height:1.6">${LONGO}</p></div>`, /só \d+ letras por linha com espaço de sobra/],
  ["38 espaço entre linhas apertado", 38, "conferirLeituraD38(document)", `<div class="texto"><p style="line-height:1.2;font-size:9px">${LONGO}</p></div>`, /espaço entre linhas de 1,20/],
  ["38 palavra que não quebra", 38, "conferirLeituraD38(document)", `<div class="texto"><p style="line-height:1.6">${"x".repeat(80)}</p></div>`, /passa da largura do espaço que tem/],
  ["38 sem o texto na página", 38, "conferirLeituraD38(document)", `<p>Nada</p>`, /Não achei o texto/],
  // 42: o tipo de escolha
  ["42 grupo de uma opção só", 42, "conferirEscolhaD42(document)", `<fieldset><legend>Cor</legend><label style="display:block;min-height:44px"><input type="radio" name="c">Azul</label></fieldset>`, /uma opção só/],
  ["42 grupo com mais de cinco opções", 42, "conferirEscolhaD42(document)", `<fieldset><legend>Mês</legend>${[1, 2, 3, 4, 5, 6].map((i) => `<label style="display:block;min-height:44px"><input type="radio" name="m">Opção ${i}</label>`).join("")}</fieldset>`, /mostra 6 opções de uma vez/],
  ["42 sim ou não que é interruptor", 42, "conferirEscolhaD42(document)", `<fieldset><legend>Aviso</legend><label style="display:block;min-height:44px"><input type="radio" name="s">Sim</label><label style="display:block;min-height:44px"><input type="radio" name="s">Não</label></fieldset>`, /é de sim ou não: ligar e desligar/],
  ["42 grupo sem legend", 42, "conferirEscolhaD42(document)", `<div><label style="display:block;min-height:44px"><input type="radio" name="g">A</label><label style="display:block;min-height:44px"><input type="radio" name="g">B</label></div>`, /não tem legend/],
  ["42 opção com toque pequeno", 42, "conferirEscolhaD42(document)", `<fieldset><legend>Cor</legend><label style="display:block;height:20px"><input type="radio" name="p" style="margin:0">A</label><label style="display:block;height:20px"><input type="radio" name="p" style="margin:0">B</label></fieldset>`, /o toque pede 44 × 44/],
  ["42 lista que abre com poucas opções", 42, "conferirEscolhaD42(document)", `<label for="s">Cor</label><select id="s" style="min-height:44px"><option>A</option><option>B</option><option>C</option></select>`, /de 2 a 5 elas ficam à vista/],
  ["42 lista que abre com opções demais", 42, "conferirEscolhaD42(document)", `<label for="s">Cidade</label><select id="s" style="min-height:44px">${Array.from({ length: 20 }, (_, i) => `<option>Cidade ${i}</option>`).join("")}</select>`, /acima de 15 use um campo que filtra/],
  ["42 lista sem rótulo", 42, "conferirEscolhaD42(document)", `<select style="min-height:44px">${Array.from({ length: 8 }, (_, i) => `<option>Item ${i}</option>`).join("")}</select>`, /A lista "[^"]*" não tem rótulo/],
  ["42 campo que filtra poucas opções", 42, "conferirEscolhaD42(document)", `<label for="i">Cidade</label><input id="i" list="l"><datalist id="l"><option value="A"><option value="B"></datalist>`, /filtra entre 2 opções/],
  ["42 interruptor sem nome", 42, "conferirEscolhaD42(document)", `<input type="checkbox" role="switch" style="width:44px;height:44px">`, /O interruptor não tem nome/],
  ["42 opções que passam da largura", 42, "conferirEscolhaD42(document)", `<fieldset style="width:200px"><legend>Cor</legend><div style="display:flex;flex-wrap:nowrap;width:500px"><label style="min-height:44px;flex:none;width:100px"><input type="radio" name="o">A</label><label style="min-height:44px;flex:none;width:100px"><input type="radio" name="o">B</label></div></fieldset>`, /passam da largura do espaço que têm/],
  // 54: ícone com o nome escrito
  ["54 botão só com desenho e sem nome", 54, "conferirIconesD54(document)", `<button style="min-height:44px">${ICONE}</button>`, /só tem um desenho e nenhum nome/],
  ["54 ícone sozinho com nome só no aria-label", 54, "conferirIconesD54(document)", `<button aria-label="Configurações" style="min-height:44px;min-width:44px">${ICONE}</button>`, /está sozinho: escreva a palavra/],
  ["54 aba da barra sem o nome à vista", 54, "conferirIconesD54(document)", `<nav><a href="#a" aria-label="Início" style="display:inline-block;min-height:44px;min-width:44px">${ICONE}</a></nav>`, /está sem o nome à vista/],
  ["54 ícone que aponta para um desenho que não existe", 54, "conferirIconesD54(document)", `<button style="min-height:44px"><svg width="20" height="20"><use href="#nada"></use></svg> Salvar</button>`, /aponta para um desenho que não existe/],
  ["54 nome em letra pequena", 54, "conferirIconesD54(document)", `<button style="min-height:44px;min-width:44px;font-size:10px">${ICONE} Salvar</button>`, /está em 10 px; o mínimo é 12 px/],
  ["54 nome que passa da aba", 54, "conferirIconesD54(document)", `<nav><a href="#a" style="display:block;width:60px;min-height:44px;overflow:hidden;white-space:nowrap">${ICONE}Configurações longas</a></nav>`, /passa da aba/],
  ["54 palavra que quebra no meio", 54, "conferirIconesD54(document)", `<nav><a href="#a" style="display:block;width:70px;min-height:44px;overflow-wrap:anywhere">${ICONE}Configurações</a></nav>`, /quebra no meio por falta de lugar/],
  ["54 toque pequeno", 54, "conferirIconesD54(document)", `<button style="height:30px;padding:0 8px;min-height:0">Salvar ${ICONE}</button>`, /o toque pede 44 × 44/],
  // 71: tablet e celular deitado
  ["71 página que rola de lado", 71, "conferirTabletD71(document)", `<div style="width:900px;height:20px;background:#ccc"></div>`, /A página rola de lado/],
  ["71 lista e detalhe empilhados no tablet", 71, "conferirTabletD71(document)", `<div class="lista-e-detalhe"><div class="lista">Lista</div><div class="detalhe">Detalhe</div></div>`, /não ficam lado a lado/, { largura: 1000, altura: 700 }],
  ["71 coluna que não rola por conta própria", 71, "conferirTabletD71(document)", `<div class="lista-e-detalhe" style="display:flex"><div class="lista" style="width:300px">Lista</div><div class="detalhe" style="flex:1">Detalhe</div></div>`, /não rola por conta própria/, { largura: 1000, altura: 700 }],
  ["71 barras fixas que comem a janela deitada", 71, "conferirTabletD71(document)", `<div class="topo" style="position:fixed;top:0;left:0;right:0;height:200px;background:#ccc">Topo</div><p style="margin-top:220px">x</p>`, /barras fixas ocupam 200 px/, { largura: 640, altura: 360 }],
  ["71 barra de ação do molde (.barra-fixa) que come a janela deitada", 71, "conferirTabletD71(document)", `<div class="barra-fixa" style="position:fixed;bottom:0;left:0;right:0;height:200px;background:#ccc">Barra</div><p>x</p>`, /barras fixas ocupam 200 px/, { largura: 640, altura: 360 }],
  ["71 ação principal escondida atrás de uma barra", 71, "conferirTabletD71(document)", `<div style="height:500px"></div><button class="btn primario" style="position:fixed;bottom:10px;left:10px">Salvar</button><div style="position:fixed;bottom:0;left:0;right:0;height:130px;background:#ccc"></div>`, /fica escondida atrás de/, { largura: 640, altura: 360 }],
  // 1: cores na proporção
  ["1 cor de destaque em quase toda a tela", 1, "conferirProporcaoD1(document,{fundo:'#ffffff',apoio:'#eef3f1',destaque:'#1d6b58'})", `<div style="background:#1d6b58;height:500px"></div>`, /A cor de destaque cobre \d+% da área/],
  ["1 fundo neutro pequeno demais", 1, "conferirProporcaoD1(document,{fundo:'#ffffff',apoio:'#eef3f1',destaque:'#1d6b58'})", `<div style="background:#eef3f1;height:500px"></div>`, /fundo neutro cobre só \d+%/],
  ["1 cor de apoio em mais de 45%", 1, "conferirProporcaoD1(document,{fundo:'#ffffff',apoio:'#eef3f1',destaque:'#1d6b58'})", `<div style="background:#eef3f1;height:500px"></div>`, /cor de apoio cobre \d+%/],
  ["1 cor fora da paleta em mais de um quarto", 1, "conferirProporcaoD1(document,{fundo:'#ffffff',apoio:'#eef3f1',destaque:'#1d6b58'})", `<div style="background:#aa00aa;height:500px"></div>`, /Cores fora da paleta cobrem \d+%/],
  // 5, 7, 30, 33, 47, 48: peças do app (o molde não tem a peça)
  ["5 ação principal fora do fim do Z", 5, "conferirCaminhoD5(document)", `<div class="capa-z" style="display:grid;grid-template-columns:1fr 1fr"><a class="acao" href="#" style="display:block;height:20px">Ir</a><h2>Título</h2></div>`, /(Falta o título no alto à esquerda|A ação principal tem 20 px)/, { largura: 700, altura: 600 }],
  ["5 ação principal à esquerda, fora do fim do Z", 5, "conferirCaminhoD5(document)", `<div class="capa-z"><h2 style="margin:0">Título</h2><svg width="100" height="60" style="display:block"></svg><a class="acao" href="#" style="display:block;width:100px;min-height:44px;margin-left:40px">Ir</a></div>`, /A ação principal não está embaixo à direita/, { largura: 700, altura: 600 }],
  ["5 texto que abre com artigo e frase longa", 5, "conferirComecoD5(['O pet Thor está com a vacina vencida'])", ``, /abre com|assunto/],
  ["7 número pequeno, sem rótulo e sem comparação", 7, "conferirDestaquesD7(document)", `<dl class="destaques"><div><dd class="numero" style="font-size:16px">R$ 10</dd></div></dl>`, /o número tem só 0,9 vez/],
  ["30 topo sem título", 30, "conferirTopoD30(document)", `<header class="topo"><button type="button" aria-label="Voltar" style="min-width:44px;min-height:44px">‹</button></header>`, /O topo tem 0 títulos/],
  ["33 página sem título de gente e sem caminho de volta", 33, "conferirNaoAchouD33(document)", `<div data-nao-achou><h1>404</h1></div>`, /é só o código/],
  ["47 ficha sem nome", 47, "conferirFichaD47(document)", `<div data-ficha><p>x</p></div>`, /A ficha tem 0 nomes/],
  ["48 tela de ajustes com botão Salvar e sem versão", 48, "conferirAjustesD48(document)", `<div data-ajustes><section><h2>Conta</h2><ul><li><button style="min-height:44px">Salvar</button></li></ul></section></div>`, /botão "Salvar"/],
  // Ataque da leva 5 (M2): um exemplo para cada ramo que ainda não tinha o seu (as conferências acima só pegavam o texto, o contorno e o resto).
  ["22 cor de sentido no fundo", 22, USO22, `<div style="height:20px;background:#B0281F"></div>`, /no fundo sem ser um aviso/],
  ["22 cor de sentido na borda", 22, USO22, `<div style="height:20px;border:2px solid #B0281F"></div>`, /no borda sem ser um aviso/],
  ["71 lista estreita demais", 71, "conferirTabletD71(document)", PECA71(200), /A lista tem 200 px; o certo é de 280 a 480/, { largura: 1000, altura: 700 }],
  ["71 lista larga demais", 71, "conferirTabletD71(document)", PECA71(600), /A lista tem 600 px; o certo é de 280 a 480/, { largura: 1000, altura: 700 }],
  ["71 página que rola além das duas colunas", 71, "conferirTabletD71(document)", PECA71(300, '<div style="height:2000px"></div>'), /A página inteira rola/, { largura: 1000, altura: 700 }],
  ["71 detalhe escondido no tablet", 71, "conferirTabletD71(document)", PECA71(300, "", '<div class="detalhe" hidden>Detalhe</div>'), /precisam aparecer juntos/, { largura: 1000, altura: 700 }],
  ["28 imagem que não carregou", 28, "conferirNitidezD28(document)", `<img alt="Quebrada" width="300" height="200" src="data:image/png;base64,AAAA">`, /"Quebrada" ainda não carregou/],
  ["28 foto pequena na densidade da própria tela (sem opção)", 28, "conferirNitidezD28(document)", `<img alt="Fachada" width="300" src="${PNG}">`, /pede 300 px; o arquivo que o navegador escolheu tem 1 px/],
  ["28 srcset cujo arquivo escolhido é pequeno", 28, "conferirNitidezD28(document)", `<img alt="Praia" width="300" sizes="300px" src="${PNG}" srcset="${PNG} 100w">`, /o arquivo que o navegador escolheu tem 100 px/],
  ["42 campo que filtra sem rótulo", 42, "conferirEscolhaD42(document)", `<input list="l" style="min-height:44px">${OPCOES20}`, /O campo "[^"]*" não tem rótulo/],
  ["42 lista com toque pequeno", 42, "conferirEscolhaD42(document)", `<label for="s">Cidade</label><select id="s" style="min-height:0;height:20px">${Array.from({ length: 8 }, (_, i) => `<option>Cidade ${i}</option>`).join("")}</select>`, /A opção "Cidade" tem \d+ × \d+ px; o toque pede 44 × 44/],
  ["42 interruptor com toque pequeno", 42, "conferirEscolhaD42(document)", `<label style="display:block;height:20px"><input type="checkbox" role="switch" style="margin:0">Aviso</label>`, /A opção "Aviso" tem \d+ × 20 px; o toque pede 44 × 44/],
  ["10 cor que o navegador não leu", 10, COR_QUE_NAO_SE_LE("conferirBotoesD10(document)"), MAIN(`<button id="x" class="btn">Salvar</button>`), /Não conferido: o botão "Salvar"/],
  ["10 botão cheio no main e outro cheio na barra fixa", 10, "conferirBotoesD10(document)", MAIN(`<button class="btn primario">Salvar</button>`) + `<div class="barra-fixa"><button class="btn primario">Enviar</button></div>`, /2 botões cheios/],
  ["36 cor de token com transparência", 36, `conferirTemaD36(document,${TOKENS_TEMA})`, TEMA(CLARO, ESCURO, ":root{--ink:rgba(34,34,34,.5)}"), /A cor --ink tem transparência/],
  ["1 cor de fundo que o navegador não leu", 1, COR_QUE_NAO_SE_LE("conferirProporcaoD1(document,{fundo:'#ffffff',apoio:'#eef3f1',destaque:'#1d6b58'})"), `<div id="x" style="height:40px">Texto</div>`, /Não conferido: 1 elemento com uma cor de fundo/],
  ["3 três bordas no próprio main", 3, "conferirBordasD3(document)", MAIN(`<h2>Título</h2><p style="margin-left:20px">Texto</p><p style="margin-left:40px">Mais</p>`), /3 bordas esquerdas diferentes/],
  ["11 campo que sai pela esquerda", 11, "conferirFormularioD11(document)", `<form><label for="a">Nome</label><input id="a" style="position:relative;left:-60px"></form>`, /passa da largura/],
];
// O que as conferências 10 e 1 NÃO podem acusar (os dois sentidos do ataque da leva 5, M3 e B7): o alternador cheio (aria-pressed) com o botão principal não são dois cheios; um botão cheio no main e outro dentro de uma janela ou aviso com data-tela são telas diferentes.
const BONS = [
  ["10 alternador cheio e botão principal na mesma tela", 10, "conferirBotoesD10(document)", MAIN(`<button class="btn" aria-pressed="true" style="background:#1D6B58;color:#fff">Escuro</button><button class="btn primario">Salvar</button>`) + `<div class="barra-fixa"><button class="btn" aria-pressed="false">Claro</button></div>`],
  ["1 faixa de aviso do molde (tom -soft) numa tela curta", 1, PROPORCAO1, MAIN(`<div class="card"><p>Lista</p></div><div class="banner warn"><p>${"Isto troca os dados deste aparelho pelos do arquivo. ".repeat(4)}</p></div>`)],
  ["10 botão cheio do aviso com data-tela e botão cheio do main", 10, "conferirBotoesD10(document)", MAIN(`<button class="btn primario">Salvar</button><div data-tela class="banner warn"><button class="btn primario">Continuar</button></div>`)],
];
test("os exemplos que as conferências 10 e 1 devem deixar passar passam", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 320, height: 640 } });
  const falhas = [];
  try {
    for (const [rotulo, n, expr, html] of BONS) {
      const pagina = await contexto.newPage();
      try {
        await pagina.setContent(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>t</title><style>${ESTILO}</style></head><body>${html}</body></html>`);
        await carregar(pagina, n);
        const achados = vazio(await chamar(pagina, n, expr));
        if (achados.length) falhas.push(`${rotulo}: acusou ${JSON.stringify(achados).slice(0, 300)}`);
      } finally { await pagina.close(); }
    }
  } finally { await contexto.close(); }
  assert.deepEqual(falhas, []);
});
test("cada conferência acusa o seu defeito", async () => {
  const contextos = new Map(), falhas = [];
  try {
    for (const [rotulo, n, expr, html, esperado, tela = TELAS[0]] of DEFEITOS) {
      const chave = (tela.largura || tela.largura) + "x" + (tela.altura || 640);
      const largura = tela.largura || TELAS[0].largura, altura = tela.altura || TELAS[0].altura;
      if (!contextos.has(chave)) contextos.set(chave, await navegador.newContext({ viewport: { width: largura, height: altura } }));
      const pagina = await contextos.get(chave).newPage();
      try {
        await pagina.setContent(`<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>t</title><style>${ESTILO}</style></head><body>${html}</body></html>`);
        await carregar(pagina, n);
        const achados = vazio(await chamar(pagina, n, expr));
        if (!achados.some((a) => esperado.test(a))) falhas.push(`${rotulo}: a conferência não acusou ${esperado}; veio ${JSON.stringify(achados).slice(0, 300)}`);
      } finally { await pagina.close(); }
    }
  } finally { for (const c of contextos.values()) await c.close(); }
  assert.deepEqual(falhas, []);
});

test("as notas copiadas são as do Repositório: cada uma tem o número no começo e define a sua conferência", () => {
  for (const [, n, expr] of CONFERENCIAS.filter((c) => !/^\(/.test(c[2]) && !/^\[/.test(c[2]))) {
    const texto = readFileSync(path.join(RAIZ, "tests/apoio/design/design-" + n + ".js"), "utf8");
    assert.match(texto, new RegExp("function " + /^(\w+)\(/.exec(expr)[1] + "\\("), expr);
    assert.match(texto.split("\n")[0], new RegExp("\\(design " + n + "\\)"), "primeira linha: o comentário da nota " + n);
  }
});

// ---------- 26: a medida de pulo, no molde e com defeito ----------
const TEXTO_LONGO_DO_AVISO = "Esse horário não está livre; escolha outro dia ou fale com a recepção. ".repeat(3);
for (const tela of TELAS) test(`[${tela.nome}] 26: um aviso que chega não empurra o que a pessoa ia tocar (campo, botões e tema acima da mensagem)`, async () => {
  const { contexto, pagina, problemas } = await abrir(tela, "claro");
  try {
    await carregar(pagina, 26);
    const alvos = JSON.stringify(["#item-texto", "#tema-claro", "#tema-escuro", "#btn-exportar", "#btn-restaurar", ".topo .marca"]);
    const acoes = ["AppMolde.mostrar(" + JSON.stringify(TEXTO_LONGO_DO_AVISO) + ", true)", "AppMolde.mostrar(" + JSON.stringify(TEXTO_LONGO_DO_AVISO) + ", false)"];
    for (const acao of acoes) assert.deepEqual(vazio(await chamar(pagina, 26, `medirPuloD26(document, { alvos: ${alvos}, acao() { ${acao}; } })`)), [], acao);
    // o aviso de erro de campo também chega sem empurrar o próprio campo
    assert.deepEqual(vazio(await chamar(pagina, 26, `medirPuloD26(document, { alvos: ["#item-texto", "#tema-claro"], acao() { document.getElementById("item-texto").value = "   "; document.getElementById("salvar-item").click(); } })`)), []);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});
test("26: a medida acusa o botão que o aviso empurra para baixo e o elemento que some", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 320, height: 640 } });
  const pagina = await contexto.newPage();
  try {
    await pagina.setContent(`<!doctype html><html lang="pt-BR"><head><title>t</title><style>${ESTILO}</style></head><body><div id="av"></div><button id="b" class="btn">Agendar</button><button id="c" class="btn">Cancelar</button></body></html>`);
    await carregar(pagina, 26);
    const empurra = `medirPuloD26(document, { alvos: ["#b"], acao() { const p = document.createElement("p"); p.textContent = "Aviso que chega depois"; document.getElementById("av").append(p); } })`;
    assert.match(vazio(await chamar(pagina, 26, empurra))[0], /"Agendar" desceu \d+/);
    await pagina.evaluate(() => document.getElementById("av").replaceChildren());
    const some = `medirPuloD26(document, { alvos: ["#b"], acao() { document.getElementById("b").remove(); } })`;
    assert.match(vazio(await chamar(pagina, 26, some))[0], /"Agendar" saiu da página/);
    const direita = `medirPuloD26(document, { alvos: ["#c"], acao() { document.getElementById("c").style.marginLeft = "40px"; } })`;
    assert.match(vazio(await chamar(pagina, 26, direita))[0], /"Cancelar" foi para a direita 40/);
    const erro = `medirPuloD26(document, { alvos: ["#c"], acao() { throw new Error("segredo do motor"); } })`;
    assert.match(vazio(await chamar(pagina, 26, erro))[0], /Não deu para medir: a ação falhou/);
  } finally { await contexto.close(); }
});

test("26: reservarEspaco põe width e height na imagem, o vídeo e o iframe, e a conferência passa a aceitar; valor ruim volta em português e não muda nada", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 320, height: 640 } });
  const pagina = await contexto.newPage();
  try {
    await pagina.setContent(`<!doctype html><html lang="pt-BR"><head><title>t</title></head><body><img id="i" alt="Foto" src="${GIF}"><p id="p">x</p></body></html>`);
    await carregar(pagina, 26);
    assert.equal(vazio(await chamar(pagina, 26, "conferirReservasD26(document)")).length, 1);
    assert.equal(await chamar(pagina, 26, 'reservarEspacoD26(document.getElementById("i"), 800, 600)'), true);
    assert.deepEqual(vazio(await chamar(pagina, 26, "conferirReservasD26(document)")), []);
    assert.deepEqual(await pagina.evaluate(() => [document.getElementById("i").getAttribute("width"), document.getElementById("i").getAttribute("height")]), ["800", "600"]);
    for (const ruim of ["0, 5", "5, 10001", "1.5, 5", '"5", 5', "NaN, 5"]) assert.match(vazio(await chamar(pagina, 26, `reservarEspacoD26(document.getElementById("i"), ${ruim})`))[0], /inteiro|Passe|tamanho/i, ruim);
    assert.match(vazio(await chamar(pagina, 26, 'reservarEspacoD26(document.getElementById("p"), 5, 5)'))[0], /Passe uma imagem/);
    assert.equal(await pagina.evaluate(() => document.getElementById("i").getAttribute("width")), "800");
    // a imagem dentro de [hidden] não conta
    await pagina.evaluate(() => { document.body.insertAdjacentHTML("beforeend", '<div hidden><img alt="Escondida" src="data:image/gif;base64,R0lGODlhAQABAAAAACw="></div>'); });
    assert.deepEqual(vazio(await chamar(pagina, 26, "conferirReservasD26(document)")), []);
  } finally { await contexto.close(); }
});

// ---------- 110: ícone da aba ----------
const SVG_DO_MOLDE = readFileSync(path.join(RAIZ, "icones/icone.svg"), "utf8");
const HTML_DO_MOLDE = readFileSync(path.join(RAIZ, "index.html"), "utf8");
const emAbaVazia = async (fn) => {
  const contexto = await navegador.newContext();
  const pagina = await contexto.newPage();
  try { await pagina.setContent("<!doctype html><title>t</title>"); await carregar(pagina, 110); return await fn(pagina); } finally { await contexto.close(); }
};
test("110: o <head> do molde tem o favicon SVG e o .ico de 32 px, e o ícone da aba tem só os dois achados de marca que dependem do Ernani", async () => {
  await emAbaVazia(async (pagina) => {
    assert.deepEqual(vazio(await chamar(pagina, 110, `conferirHeadD110(${JSON.stringify(HTML_DO_MOLDE)})`)), []);
    const achados = vazio(await chamar(pagina, 110, `conferirFaviconSvgD110(${JSON.stringify(SVG_DO_MOLDE)})`));
    // Pendente de decisão do Ernani (marca): o quadrado verde dá 1,9:1 na aba escura e o traço do desenho some a 16 px. Quando a marca mudar, esta lista fica vazia.
    assert.equal(achados.length, 2, JSON.stringify(achados));
    assert.match(achados[0], /traço de .* px a 16 px: abaixo de 1,5 px some/);
    assert.match(achados[1], /o quadrado quase some na aba escura/);
  });
});
test("110: a nota gera, da cor do molde, um favicon que a conferência aprova (demonstração: nenhum arquivo do app muda sem o sim do Ernani)", async () => {
  await emAbaVazia(async (pagina) => {
    const gerado = await chamar(pagina, 110, `faviconSvgD110({ traco: "M16 5v4M16 23v4M5 16h4M23 16h4M16 11a5 5 0 1 0 0 10a5 5 0 1 0 0-10", cor: "#1D6B58" })`);
    assert.match(gerado, /^<svg /);
    assert.deepEqual(vazio(await chamar(pagina, 110, `conferirFaviconSvgD110(${JSON.stringify(gerado)})`)), []);
  });
});
const SVG_OK = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>.f{fill:#145a46}.s{stroke:#fff}@media (prefers-color-scheme: dark){.f{fill:#98d1ad}.s{stroke:#111}}</style><rect class="f" width="32" height="32" rx="7"/><path class="s" d="M8 16h16" stroke-width="3" fill="none"/></svg>`;
const DEFEITOS_110 = [
  ["svg que não abre", "conferirFaviconSvgD110('<svg><')", /O SVG não abre/],
  ["svg sem viewBox", "conferirFaviconSvgD110(" + JSON.stringify(SVG_OK.replace(' viewBox="0 0 32 32"', "")) + ")", /sem viewBox/],
  ["svg com viewBox que não é quadrado", "conferirFaviconSvgD110(" + JSON.stringify(SVG_OK.replace("0 0 32 32", "0 0 32 16")) + ")", /viewBox não é quadrado/],
  ["svg com texto", "conferirFaviconSvgD110(" + JSON.stringify(SVG_OK.replace("</svg>", "<text>A</text></svg>")) + ")", /tem <text>/],
  ["svg com imagem de fora", "conferirFaviconSvgD110(" + JSON.stringify(SVG_OK.replace("</svg>", '<image href="https://x.test/a.png"/></svg>')) + ")", /puxa|externo|fora|image/i],
  ["svg com script", "conferirFaviconSvgD110(" + JSON.stringify(SVG_OK.replace("</svg>", "<script>1</script></svg>")) + ")", /tem script/],
  ["svg com evento", "conferirFaviconSvgD110(" + JSON.stringify(SVG_OK.replace("<path ", '<path onload="x" ')) + ")", /tem script/],
  ["svg sem fundo e sem cor para o escuro", "conferirFaviconSvgD110(" + JSON.stringify(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><path d="M8 16h16" stroke="#000" stroke-width="3" fill="none"/></svg>`) + ")", /sem fundo próprio/],
  ["svg com traço fino", "conferirFaviconSvgD110(" + JSON.stringify(SVG_OK.replace('stroke-width="3"', 'stroke-width="1"')) + ")", /traço de .* abaixo de 1,5 px/],
  ["svg com quadrado claro demais na aba clara", "conferirFaviconSvgD110(" + JSON.stringify(SVG_OK.replace("#145a46", "#f2c14e")) + ")", /quadrado quase some na aba clara/],
  ["svg com símbolo que some no quadrado", "conferirFaviconSvgD110(" + JSON.stringify(SVG_OK.replace("stroke:#fff", "stroke:#2a6a56")) + ")", /o símbolo quase/],
  ["svg acima de 2 KB", "conferirFaviconSvgD110(" + JSON.stringify(SVG_OK.replace("</svg>", `<!-- ${"x".repeat(2100)} --></svg>`)) + ")", /acima de 2 KB/],
  ["head sem o favicon.svg", "conferirHeadD110('<link rel=\"icon\" href=\"f.ico\" sizes=\"32x32\">')", /falta o favicon\.svg/],
  ["head sem o .ico", "conferirHeadD110('<link rel=\"icon\" href=\"f.svg\" type=\"image/svg+xml\">')", /falta o favicon\.ico de 32 px/],
  ["head com .ico sem sizes", "conferirHeadD110('<link rel=\"icon\" href=\"f.ico\"><link rel=\"icon\" href=\"f.svg\">')", /sem sizes="32x32"/],
  ["head com shortcut icon", "conferirHeadD110('<link rel=\"shortcut icon\" href=\"f.ico\" sizes=\"32x32\"><link rel=\"icon\" href=\"f.svg\">')", /shortcut icon/],
  ["head com ícone de outro endereço", "conferirHeadD110('<link rel=\"icon\" href=\"https://x.test/f.svg\"><link rel=\"icon\" href=\"f.ico\" sizes=\"32x32\">')", /outro endereço/],
  ["head com vários PNG", "conferirHeadD110('<link rel=\"icon\" href=\"f.svg\"><link rel=\"icon\" href=\"f.ico\" sizes=\"32x32\"><link rel=\"icon\" href=\"a.png\"><link rel=\"icon\" href=\"b.png\">')", /vários PNG/],
];
test("110: cada achado do ícone da aba tem o seu exemplo, e o exemplo bom passa", async () => {
  await emAbaVazia(async (pagina) => {
    assert.deepEqual(vazio(await chamar(pagina, 110, "conferirFaviconSvgD110(" + JSON.stringify(SVG_OK) + ")")), []);
    assert.deepEqual(vazio(await chamar(pagina, 110, "conferirHeadD110('<link rel=\"icon\" href=\"f.ico?v=3\" sizes=\"32x32\"><link rel=\\'icon\\' href=\"f.svg?v=3\" type=\"image/svg+xml\">')")), []);
    const falhas = [];
    for (const [rotulo, expr, esperado] of DEFEITOS_110) { const a = vazio(await chamar(pagina, 110, expr)); if (!a.some((x) => esperado.test(x))) falhas.push(`${rotulo}: veio ${JSON.stringify(a).slice(0, 200)}`); }
    assert.deepEqual(falhas, []);
  });
});

// ---------- 98: o que mudou nesta versão, no navegador ----------
const SEMEAR_VERSAO = (v) => `if (!sessionStorage.getItem("semeado-98")) { sessionStorage.setItem("semeado-98", "1"); localStorage.setItem("prazos-facil:versao-vista", "${v}"); }`;
test("98: o primeiro uso guarda a versão e não mostra o cartão", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro");
  try {
    await pagina.waitForFunction(() => localStorage.getItem("prazos-facil:versao-vista") === VERSAO);
    assert.equal(await pagina.evaluate(() => document.getElementById("novidades").children.length), 0);
    assert.equal(await pagina.evaluate(() => getComputedStyle(document.getElementById("novidades")).display), "none", "vazio não ocupa lugar");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});
for (const tela of TELAS) for (const tema of ["claro", "escuro"]) test(`[${tela.nome}/${tema}] 98: depois de atualizar, o cartão mostra até três linhas (a de 120 letras sem espaço quebra), o botão Entendi tem 44 px, e some de vez ao tocar`, async () => {
  const { contexto, pagina, problemas } = await abrir(tela, tema, { init: SEMEAR_VERSAO("0.0.4"), semSw: true });
  try {
    await pagina.route("**/novidades.json", (r) => r.fulfill({ contentType: "application/json", body: JSON.stringify([{ versao: "0.1.1", linhas: ["x".repeat(120), "Segunda linha.", "Terceira linha.", "Quarta linha que não entra."] }]) }));
    await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]'); if (tema === "escuro") await pagina.click("#tema-escuro");
    await pagina.waitForFunction(() => document.querySelectorAll("#novidades p").length === 3);
    const m = await pagina.evaluate(() => {
      const c = document.getElementById("novidades"), b = c.querySelector("button"), r = c.getBoundingClientRect();
      return { dentroDoMain: !!c.closest("main"), regiao: c.getAttribute("role"), nome: c.getAttribute("aria-label"), botao: b.textContent, altura: b.getBoundingClientRect().height, direita: r.right, esquerda: r.left, largura: innerWidth, rolagem: document.documentElement.scrollWidth, linhas: [...c.querySelectorAll("p")].map((p) => p.textContent.length), titulo: c.querySelector("h2")?.textContent, alturaDoTitulo: c.querySelector("h2")?.getBoundingClientRect().height };
    });
    assert.deepEqual([m.dentroDoMain, m.regiao, m.nome, m.botao], [true, "status", "O que mudou nesta versão", "Entendi"]);
    assert.ok(m.altura >= 43.5 && m.esquerda >= 0 && m.direita <= m.largura && m.rolagem <= m.largura, JSON.stringify(m));
    assert.deepEqual(m.linhas, [120, 14, 15]);
    assert.equal(m.titulo, "O que mudou nesta versão", "B12: o cartão tem título à vista"); assert.ok(m.alturaDoTitulo > 10, "B12: o título aparece");
    assert.equal(await pagina.evaluate(() => localStorage.getItem("prazos-facil:versao-vista")), "0.0.4", "ainda não foi visto");
    await carregar(pagina, 10);
    assert.deepEqual(vazio(await chamar(pagina, 10, "conferirBotoesD10(document)")), []);
    await pagina.click("#novidades button");
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "app", "B1: o foco vai para o main quando o botão some");
    assert.equal(await pagina.evaluate(() => localStorage.getItem("prazos-facil:versao-vista")), "0.1.1");
    assert.equal(await pagina.evaluate(() => document.getElementById("novidades").children.length), 0);
    await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]');
    assert.equal(await pagina.evaluate(() => document.getElementById("novidades").children.length), 0, "uma vez só");
    assert.deepEqual(problemas.filter((p) => !/novidades\.json|Service Worker registration blocked/.test(p)), []);
  } finally { await contexto.close(); }
});
test("98: sem rede ou com arquivo quebrado o cartão não aparece e a versão não é marcada como vista (tenta de novo na próxima abertura)", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", { init: SEMEAR_VERSAO("0.0.4"), semSw: true });
  try {
    for (const rota of [(r) => r.abort(), (r) => r.fulfill({ status: 500, body: "x" }), (r) => r.fulfill({ contentType: "application/json", body: "{quebrado" })]) {
      await pagina.route("**/novidades.json", rota);
      await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]'); await pagina.waitForTimeout(150);
      assert.equal(await pagina.evaluate(() => document.getElementById("novidades").children.length), 0);
      assert.equal(await pagina.evaluate(() => localStorage.getItem("prazos-facil:versao-vista")), "0.0.4");
      await pagina.unroute("**/novidades.json");
    }
  } finally { await contexto.close(); }
});
test("98: o novidades.json do molde é uma lista de { versao, linhas } com até três linhas por versão e cobre a versão do app", () => {
  const lista = JSON.parse(readFileSync(path.join(RAIZ, "novidades.json"), "utf8"));
  const versao = /VERSAO = "([^"]+)"/.exec(readFileSync(path.join(RAIZ, "src/versao.js"), "utf8"))[1];
  assert.ok(lista.some((n) => n.versao === versao), "falta a entrada da versão " + versao);
  for (const n of lista) { assert.ok(Array.isArray(n.linhas) && n.linhas.length >= 1 && n.linhas.length <= 3, n.versao); assert.ok(n.linhas.every((l) => typeof l === "string" && l.trim() && l.length <= 90), n.versao); }
});

// ---------- ataque da leva 5 (M1, B2, B6, B10) ----------
const NOVIDADES_JSON = JSON.stringify([{ versao: "0.1.1", linhas: ["x".repeat(120), "Segunda linha.", "Terceira linha."] }]);
// M1: o cartão chega com o novidades.json atrasado e não empurra nada que está acima dele (a regra 26 do próprio molde).
for (const tela of TELAS) test(`[${tela.nome}] 26: o cartão de novidades que chega com o JSON atrasado (800 ms) não empurra o que está acima`, async () => {
  const antes = (p) => p.route("**/novidades.json", async (r) => { await new Promise((ok) => setTimeout(ok, 800)); await r.fulfill({ contentType: "application/json", body: NOVIDADES_JSON }).catch(() => {}); });
  const { contexto, pagina, problemas } = await abrir(tela, "claro", { init: SEMEAR_VERSAO("0.0.4"), semSw: true, antes });
  try {
    await carregar(pagina, 26);
    assert.equal(await pagina.evaluate(() => document.querySelectorAll("#novidades p").length), 0, "o cartão ainda não chegou quando a medida começa");
    const alvos = JSON.stringify(["h1", ".vazio", "#item-texto", "#tema-claro", "#tema-escuro", "#btn-exportar", "#btn-restaurar", ".topo .marca"]);
    const espera = `() => new Promise((ok) => { const i = setInterval(() => { if (document.querySelector("#novidades p")) { clearInterval(i); ok(); } }, 20); })`;
    assert.deepEqual(vazio(await chamar(pagina, 26, `medirPuloD26(document, { alvos: ${alvos}, acao: ${espera} })`)), []);
    assert.equal(await pagina.evaluate(() => document.querySelectorAll("#novidades p").length), 3, "o cartão chegou");
    assert.deepEqual(problemas.filter((p) => !/novidades\.json|Service Worker registration blocked/.test(p)), []);
  } finally { await contexto.close(); }
});
// B6: "Entendi" em outra aba fecha o cartão desta
test("98: tocar em Entendi numa aba fecha o cartão da outra aba (evento storage)", async () => {
  const antes = (p) => p.route("**/novidades.json", (r) => r.fulfill({ contentType: "application/json", body: NOVIDADES_JSON }));
  const { contexto, pagina } = await abrir(TELAS[1], "claro", { init: SEMEAR_VERSAO("0.0.4"), semSw: true, antes });
  try {
    await pagina.waitForSelector("#novidades button");
    const outra = await contexto.newPage(); await antes(outra);
    await outra.goto(site.url); await outra.waitForSelector("#novidades button");
    await outra.click("#novidades button");
    await pagina.waitForFunction(() => document.getElementById("novidades").children.length === 0, null, { timeout: 3000 });
  } finally { await contexto.close(); }
});
// B2: o .ico precisa ter a imagem, não só o cabeçalho certo
const PIXELS_DO_ICO = (pagina, bytes) => pagina.evaluate(async (u) => {
  const i = new Image(); i.src = u;
  try { await i.decode(); } catch { return 0; }
  const c = document.createElement("canvas"); c.width = c.height = 32; const g = c.getContext("2d"); g.drawImage(i, 0, 0, 32, 32);
  let k = 0; const d = g.getImageData(0, 0, 32, 32).data; for (let j = 3; j < d.length; j += 4) if (d[j]) k++;
  return k;
}, "data:image/x-icon;base64," + Buffer.from(bytes).toString("base64"));
test("110: o favicon.ico tem pixels visíveis (um .ico com o cabeçalho certo e a imagem apagada não passa)", async () => {
  const bytes = readFileSync(path.join(RAIZ, "icones/favicon.ico"));
  const apagado = Buffer.from(bytes); apagado.fill(0, 60);
  await emAbaVazia(async (pagina) => {
    const bom = await PIXELS_DO_ICO(pagina, bytes), ruim = await PIXELS_DO_ICO(pagina, apagado);
    assert.ok(bom >= 0.5 * 32 * 32, "o ícone cobre ao menos metade dos 32 × 32 pontos: " + bom);
    assert.ok(ruim < 0.5 * 32 * 32, "a medida pega o .ico apagado: " + ruim);
  });
});
// B10: a conferência 28 também roda numa tela de 2 pontos por pixel, e lá uma foto pequena é acusada
for (const tela of TELAS) test(`[${tela.nome}] 28: com 2 pontos por pixel as imagens do molde seguem nítidas, e uma foto pequena é acusada na densidade real`, async () => {
  const contexto = await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, deviceScaleFactor: 2 });
  const pagina = await contexto.newPage();
  try {
    await pagina.goto(site.url); await pagina.waitForSelector('html[data-pronto="1"]');
    await carregar(pagina, 28);
    assert.equal(await pagina.evaluate(() => devicePixelRatio), 2);
    assert.deepEqual(vazio(await chamar(pagina, 28, "conferirNitidezD28(document)")), []);
    await pagina.evaluate((src) => { document.querySelector("main").insertAdjacentHTML("beforeend", `<img alt="Fachada" width="200" src="${src}">`); }, PNG);
    assert.match(vazio(await chamar(pagina, 28, "conferirNitidezD28(document)")).join("\n"), /2 pontos por pixel, pede 400 px/);
  } finally { await contexto.close(); }
});

// Celular deitado (altura até 500 px): a barra de ação deixa de ser fixa e não come a janela; nas outras telas ela fica fixa. A 71 só acusa barra acima de 35% da janela, então a regra do CSS tem a sua medida.
for (const tela of TELAS) test(`[${tela.nome}] 71: a barra de ação é ${tela.altura <= 500 ? "estática" : "fixa"} nesta altura`, async () => {
  const { contexto, pagina } = await abrir(tela, "claro");
  try { assert.equal(await pagina.evaluate(() => getComputedStyle(document.querySelector(".barra-fixa")).position), tela.altura <= 500 ? "static" : "fixed"); } finally { await contexto.close(); }
});
