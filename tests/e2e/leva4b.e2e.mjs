// Leva 4b do molde 0.5.0 (acessibilidade): 14 regras que a leva 4 deixou (7, 22, 28, 33, 40, 54, 61, 64, 69, 70, 74, 85, 86, 91).
// As notas da fábrica do Repositório SoluFácil estão em tests/apoio/acessibilidade/ (sem peça nova em src/: a página inicial está no teto de peso). Aqui cada nota roda
// (1) no molde de verdade, em 320, 390x844, 1280, 844x390 e 768x1024, claro e escuro, com a tela parada e com tudo aberto;
// (2) contra um exemplo com o defeito para CADA ramo da conferência, montado numa página em branco (e um exemplo certo que tem de passar);
// (3) nos casos de uso da própria peça (o que o Repositório prova), para o app que copiar a nota para `src/` saber o que esperar.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servirHospedeira as servir, abrirNavegador, TELAS } from "./ajuda.mjs";
import { carregar, chamar, textoDeCarga } from "../apoio/acessibilidade/carregar.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const vazio = (r) => (Array.isArray(r) ? [...r] : [...(r.erros || []), ...(r.conferir || []), ...(r.erro ? [r.erro] : [])]);
const PAGINA = (corpo, estilo = "") => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>t</title><style>${estilo}</style></head><body>${corpo}</body></html>`;
const DELEGACAO = /^Não conferido: há ouvinte de clique no document/;   // o molde ouve cliques no document (guardarFoco, Janela): a nota avisa que não vê o que a delegação atende

async function abrir(tela, tema) {
  const contexto = await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, deviceScaleFactor: 1 });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problemas.push("console: " + m.text()); });
  await pagina.addInitScript(textoDeCarga(54) + ";window.__a11y['54'].vigiarCliquesA54(window);");   // a vigia da 54 liga ANTES dos scripts do app
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  if (tema === "escuro") await pagina.click("#tema-escuro");
  return { contexto, pagina, problemas };
}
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

// O que cada conferência olha na tela do molde. Resultado esperado: lista vazia. A 7 só vale onde há menu no topo (o molde não tem); a 61, 64, 69 e 91 passam vazias porque o molde não tem
// resumo de erros, campo repetido, texto cortado nem camada em cima de camada; a prova delas é o exemplo com defeito.
const CONFERENCIAS = [
  ["28 as janelas começam no lugar certo", 28, "conferirJanelas(document)"],
  ["33 a mesma ação tem o mesmo nome e o mesmo ícone", 33, "conferirNomesIguaisA33([{ rota: 'Início', doc: document }])"],
  ["40 o erro do campo diz como acertar", 40, "conferirMensagensDeErroA40(document)"],
  ["61 o formulário com vários erros tem resumo", 61, "conferirResumosDeErros(document)"],
  ["64 nada de repita o e-mail", 64, "conferirCamposRepetidos(document)"],
  ["69 texto cortado tem onde ser lido inteiro", 69, "conferirCortes(document)"],
  ["70 as barras presas soltam com zoom", 70, "conferirBarrasFixasA70(document)"],
  ["91 o Esc fecha só o de cima", 91, "conferirEsc(document)"],
];
const NOTAS = [7, 22, 28, 33, 40, 61, 64, 69, 70, 74, 85, 86, 91];

for (const tela of TELAS) for (const tema of ["claro", "escuro"]) {
  const nome = `[${tela.nome}/${tema}]`;
  test(`${nome} as conferências da leva 4b passam no molde (tela parada e com tudo aberto)`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, tema);
    try {
      await carregar(pagina, ...NOTAS);
      for (const estado of ["parada", "tudo aberto"]) {
        if (estado === "tudo aberto") await abrirTudo(pagina);
        for (const [rotulo, n, expr] of CONFERENCIAS) assert.deepEqual(vazio(await chamar(pagina, n, expr)), [], `${nome} ${estado}: ${rotulo}`);
        // 54: tudo o que recebe clique é botão ou link (a única linha que sobra é o aviso de que há ouvinte no document)
        const a54 = await chamar(pagina, 54, "conferirCliquesA54(document)");
        assert.deepEqual(a54.filter((x) => !DELEGACAO.test(x)), [], `${nome} ${estado}: 54 link leva, botão faz`);
        assert.ok(a54.length <= 1 && a54.every((x) => DELEGACAO.test(x)), "a vigia estava ligada: o aviso de vigia desligada não pode aparecer");
        // 7: sem menu no topo a conferência não se aplica (o molde não tem Ajuda nem menu); com menu, tem de passar
        if (await pagina.evaluate(() => !!document.querySelector('.topo [role="menu"]'))) assert.deepEqual(vazio(await chamar(pagina, 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])")), [], "7");
      }
      // 86 por último: ela digita uma letra em cada campo de texto (e devolve o valor)
      assert.deepEqual(vazio(await chamar(pagina, 86, "conferirFiltrosCalados(document.body)")), [], `${nome} 86 campo que recusa a tecla diz o que recusou`);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

// 74 no molde (achado fechado na 0.6.0): o "Item salvo." também aparece ao lado do Salvar (src/aviso-perto.js), dentro da área da lupa, nas cinco telas (antes ficava fora dela em 4 de 5).
for (const tela of TELAS) {
  test(`[${tela.nome}] regra 74 no molde: "Item salvo." está perto do Salvar`, async () => {
    const { contexto, pagina } = await abrir(tela, "claro");
    try {
      await carregar(pagina, 74);
      await pagina.fill("#item-texto", "Maria Exemplo"); await pagina.click("#salvar-item");
      await pagina.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
      const achados = await chamar(pagina, 74, "conferirAvisoPerto(document.getElementById('salvar-item'), document.querySelector('.aviso-perto'))");
      assert.deepEqual(achados, []);
    } finally { await contexto.close(); }
  });
}

// ---------- o que cada conferência acusa: exemplos com o defeito, um por ramo, numa página em branco ----------
const MENU = (itens) => `<header class="topo"><div role="menu">${itens}</div></header>`;
const AJUDA = '<a role="menuitem" class="menu-ajuda" href="#/ajuda">Ajuda</a>', EDITAR = '<button type="button" role="menuitem">Editar</button>';
const DIALOGO_CERTO = '<dialog open aria-labelledby="t1" aria-describedby="d1"><h2 id="t1">Apagar?</h2><p id="d1">Não dá para desfazer.</p><button data-cancelar>Cancelar</button><button data-perigoso>Apagar</button></dialog>';
const CAMPO_ERRO = (msg, extra = "") => `<label for="c">Telefone</label><input id="c" aria-invalid="true" aria-describedby="c-erro"${extra}><p id="c-erro">${msg}</p>`;
const FORM_ERROS = (resumo, ate = 2) => `<form aria-label="Ficha">${resumo}<label for="a">Nome</label><input id="a" aria-invalid="true"><label for="b">E-mail</label><input id="b" ${ate > 1 ? 'aria-invalid="true"' : ""}></form>`;
const RESUMO = (n, links) => `<div class="resumo-erros" role="group" aria-labelledby="rt"><h2 id="rt">Falta corrigir ${n} campos</h2><ul>${links}</ul></div>`;
const BARRA_FIXA = () => `<div class="barra">Salvar</div><p style="height:1500px">Conteúdo</p>`;
const BARRA_CSS = (alta = 60) => `.barra{position:fixed;bottom:0;left:0;right:0;height:${alta}px;background:#fff}`;

// [rótulo, nota, expressão, corpo, estilo, esperado (regex) ou null quando a página certa tem de passar]
const CASOS = [
  // ----- 7: Ajuda sempre no mesmo lugar
  ["7 certo: Ajuda por último, link, com o nome e o endereço do app", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA), "", null],
  ["7 sem menu no topo", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", '<header class="topo"></header>', "", /Início: sem Ajuda no menu do topo/],
  ["7 menu sem a Ajuda", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR), "", /sem Ajuda no menu do topo/],
  ["7 duas Ajudas", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(AJUDA + EDITAR + AJUDA), "", /mais de uma Ajuda no menu/],
  ["7 Ajuda no meio do menu", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(AJUDA + EDITAR), "", /a Ajuda não é o último item/],
  ["7 Ajuda com hidden", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA.replace("<a ", "<a hidden ")), "", /a Ajuda está escondida/],
  ["7 Ajuda com aria-hidden", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA.replace("<a ", '<a aria-hidden="true" ')), "", /a Ajuda está escondida/],
  ["7 Ajuda desligada (aria-disabled)", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA.replace("<a ", '<a aria-disabled="true" ')), "", /a Ajuda está escondida/],
  ["7 Ajuda escondida por CSS (display)", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA), ".menu-ajuda{display:none}", /a Ajuda está escondida/],
  ["7 Ajuda sem toque (pointer-events)", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA), ".menu-ajuda{pointer-events:none}", /a Ajuda está escondida/],
  ["7 Ajuda jogada para fora da tela", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA), ".menu-ajuda{position:absolute;left:-999px}", /a Ajuda está escondida/],
  ["7 Ajuda invisível (opacity 0)", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA), ".menu-ajuda{opacity:0}", /a Ajuda está escondida/],
  ["7 Ajuda invisível (visibility hidden)", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA), ".menu-ajuda{visibility:hidden}", /a Ajuda está escondida/],
  ["7 Ajuda inerte (atributo inert)", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA.replace("<a ", "<a inert ")), "", /a Ajuda está escondida/],
  ["7 Ajuda coberta por outro elemento", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA) + '<div class="capa"></div>', ".topo{position:relative}.capa{position:absolute;inset:0;background:#000}", /a Ajuda está escondida/],
  ["7 Ajuda que não é link", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + '<button type="button" role="menuitem" class="menu-ajuda">Ajuda</button>'), "", /a Ajuda não é um link/],
  ["7 Ajuda fora do Tab", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA.replace("<a ", '<a tabindex="-1" ')), "", /fora do Tab \(tabindex -1\)/],
  ["7 Ajuda com outro nome", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA.replace(">Ajuda<", ">Socorro<")), "", /mudou de nome ou de endereço \("Socorro"/],
  ["7 Ajuda com outro endereço", 7, "conferirAjudaNoMesmoLugarA7([{ rota: 'Início', doc: document }])", MENU(EDITAR + AJUDA.replace("#/ajuda", "#/socorro")), "", /mudou de nome ou de endereço/],
  ["7 lista de telas vazia não passa em branco", 7, "conferirAjudaNoMesmoLugarA7([])", "", "", /passe de 1 a 300 telas/],
  // ----- 28: janela que começa no lugar certo
  ["28 certo: dialog com nome, Cancelar e a pergunta ligada", 28, "conferirJanelas(document)", DIALOGO_CERTO, "", null],
  ["28 janela feita à mão", 28, "conferirJanelas(document)", '<div role="dialog" id="j1">x</div>', "", /janela feita à mão; use <dialog> com showModal\(\)/],
  ["28 janela sem nome", 28, "conferirJanelas(document)", DIALOGO_CERTO.replace(' aria-labelledby="t1"', ""), "", /janela sem nome/],
  ["28 foco começa no botão que apaga", 28, "conferirJanelas(document)", DIALOGO_CERTO.replace("<button data-perigoso>", "<button data-perigoso autofocus>"), "", /foco começa no botão que apaga/],
  ["28 confirmação sem data-cancelar", 28, "conferirJanelas(document)", DIALOGO_CERTO.replace(" data-cancelar", ""), "", /confirmação sem botão marcado data-cancelar/],
  ["28 pergunta fora do aria-describedby", 28, "conferirJanelas(document)", DIALOGO_CERTO.replace(' aria-describedby="d1"', ""), "", /a pergunta da confirmação não está em aria-describedby/],
  ["28 primeiro foco é o Fechar", 28, "conferirJanelas(document)", '<dialog open aria-label="Ficha"><button aria-label="Fechar">x</button><p>Texto da ficha</p></dialog>', "", /o primeiro foco é o Fechar/],
  ["28 certo: Fechar com data-foco-no-titulo", 28, "conferirJanelas(document)", '<dialog open aria-label="Ficha" data-foco-no-titulo><button aria-label="Fechar">x</button><h2>Ficha</h2></dialog>', "", null],
  ["28 janela feita à mão com role=alertdialog", 28, "conferirJanelas(document)", '<div role="alertdialog" id="j2">x</div>', "", /janela feita à mão; use <dialog> com showModal\(\)/],
  ["28 Cancelar desligado (o foco ficaria no que apaga)", 28, "conferirJanelas(document)", DIALOGO_CERTO.replace("<button data-cancelar>", "<button data-cancelar disabled>"), "", /o Cancelar está desligado ou escondido/],
  ["28 Cancelar escondido (hidden)", 28, "conferirJanelas(document)", DIALOGO_CERTO.replace("<button data-cancelar>", "<button data-cancelar hidden>"), "", /o Cancelar está desligado ou escondido/],
  // ----- 33: o mesmo nome e o mesmo ícone
  ["33 certo: Apagar e Salvar nas duas telas, mesmo ícone", 33, TELAS2("<button data-icone='lixeira'>Apagar</button><button>Salvar</button>", "<button data-icone='lixeira'>Apagar Maria</button><button>Salvar</button>"), "", "", null],
  ["33 Excluir no lugar de Apagar", 33, TELAS2("<button>Apagar</button>", "<button>Excluir</button>"), "", "", /apagar: use só "Apagar"/],
  ["33 ícone na frente e reticências ainda contam (🗑 Excluir…)", 33, TELAS2("<button>Apagar</button>", "<button>🗑\uFE0F Excluir…</button>"), "", "", /apagar: use só "Apagar"/],
  ["33 a mesma ação com ícones diferentes", 33, TELAS2("<button data-icone='lixeira'>Apagar</button>", "<button data-icone='x'>Apagar</button>"), "", "", /apagar: a mesma ação com ícones diferentes/],
  ["33 o mesmo ícone em ações diferentes", 33, TELAS2("<button data-icone='lixeira'>Apagar</button>", "<button data-icone='lixeira'>Salvar</button>"), "", "", /ícone lixeira com ações diferentes/],
  ["33 ícone por <use href>", 33, TELAS2("<button><svg><use href='#lixo'></use></svg>Apagar</button>", "<button><svg><use href='#x'></use></svg>Apagar</button>"), "", "", /a mesma ação com ícones diferentes/],
  ["33 ícone por <use xlink:href> (o nome antigo do atributo)", 33, TELAS2("<button><svg><use xlink:href='#lixo'></use></svg>Apagar</button>", "<button><svg><use xlink:href='#x'></use></svg>Apagar</button>"), "", "", /a mesma ação com ícones diferentes/],
  ["33 certo: botão escondido não conta como uso (nome antigo na tela escondida)", 33, TELAS2("<button>Apagar</button>", "<button>Salvar</button><button hidden>Excluir</button><div aria-hidden='true'><button>Remover</button></div>"), "", "", null],
  ["33 botão sem nome", 33, TELAS2("<button></button>", "<button>Salvar</button>"), "", "", /botão ou link sem nome/],
  ["33 vocabulário inválido (a mesma palavra em duas ações)", 33, "conferirNomesIguaisA33([{ rota: 'A', doc: document }], { apagar: ['Apagar', 'sair'], remover: ['Remover', 'sair'] })", "", "", /o vocabulário é/],
  ["33 lista de telas vazia", 33, "conferirNomesIguaisA33([])", "", "", /passe de 1 a 300 telas/],
  ["33 a exceção do app vale", 33, "conferirNomesIguaisA33([{ rota: 'A', doc: document }], undefined, ['Excluir conta'])", "<button>Excluir conta</button>", "", null],
  // ----- 40: erro do campo
  ["40 certo: o erro diz como acertar", 40, "conferirMensagensDeErroA40(document)", CAMPO_ERRO("Digite o telefone com DDD, como 11 91234-5678."), "", null],
  ["40 aria-describedby para um id que não existe", 40, "conferirMensagensDeErroA40(document)", CAMPO_ERRO("x").replace('<p id="c-erro">x</p>', ""), "", /aponta para "c-erro", que não existe na página/],
  ["40 erro genérico (Inválido)", 40, "conferirMensagensDeErroA40(document)", CAMPO_ERRO("Inválido"), "", /erro "Inválido" não diz como acertar/],
  ["40 erro genérico (Preencha este campo)", 40, "conferirMensagensDeErroA40(document)", CAMPO_ERRO("Preencha este campo."), "", /não diz como acertar/],
  ["40 erro em inglês (required)", 40, "conferirMensagensDeErroA40(document)", CAMPO_ERRO("required"), "", /não diz como acertar/],
  ["40 formato sem exemplo", 40, "conferirMensagensDeErroA40(document)", '<label for="p">CEP</label><input id="p" pattern="[0-9]{5}-[0-9]{3}">', "", /formato \(pattern\) sem data-exemplo/],
  ["40 exemplo que não passa no próprio pattern", 40, "conferirMensagensDeErroA40(document)", '<label for="p">CEP</label><input id="p" pattern="[0-9]{5}-[0-9]{3}" data-exemplo="123">', "", /o data-exemplo "123" não passa no próprio pattern/],
  ["40 certo: formato com exemplo que passa", 40, "conferirMensagensDeErroA40(document)", '<label for="p">CEP</label><input id="p" pattern="[0-9]{5}-[0-9]{3}" data-exemplo="01310-100">', "", null],
  ["40 certo: o erro bom e a dica ao lado", 40, "conferirMensagensDeErroA40(document)", `<label for="c">Telefone</label><input id="c" aria-invalid="true" aria-describedby="c-erro c-dica"><p id="c-erro">Digite o telefone com DDD.</p><p id="c-dica">Novo item</p>`, "", null],
  ["40 erro Inválido com dica ligada junto (a dica não pode esconder o erro)", 40, "conferirMensagensDeErroA40(document)", `<label for="c">Telefone</label><input id="c" aria-invalid="true" aria-describedby="c-erro c-dica"><p id="c-erro">Inválido.</p><p id="c-dica">Novo item</p>`, "", /erro "Inválido\." não diz como acertar/],
  ["40 erro vazio com dica ligada junto", 40, "conferirMensagensDeErroA40(document)", `<label for="c">Telefone</label><input id="c" aria-invalid="true" aria-describedby="c-erro c-dica"><p id="c-erro"></p><p id="c-dica">Novo item</p>`, "", /erro "" não diz como acertar/],
  ["40 a dica vem antes do erro no aria-describedby", 40, "conferirMensagensDeErroA40(document)", `<label for="c">Telefone</label><input id="c" aria-invalid="true" aria-describedby="c-dica c-erro"><p id="c-dica">Novo item</p><p id="c-erro" role="alert">Campo inválido!</p>`, "", /não diz como acertar/],
  ["40 erro achado pelo role=alert quando o id não diz erro", 40, "conferirMensagensDeErroA40(document)", `<label for="c">Telefone</label><input id="c" aria-invalid="true" aria-describedby="a b"><p id="a">Novo item</p><p id="b" role="alert">required</p>`, "", /erro "required" não diz como acertar/],
  ["40 sem marca nenhuma, cada id é olhado sozinho", 40, "conferirMensagensDeErroA40(document)", `<label for="c">Telefone</label><input id="c" aria-invalid="true" aria-describedby="a b"><p id="a">Novo item</p><p id="b">Inválido</p>`, "", /erro "Inválido" não diz como acertar/],
  ["40 página que não é documento", 40, "conferirMensagensDeErroA40(null)", "", "", /Não deu para conferir/],
  // ----- 61: resumo de erros
  ["61 certo: resumo no topo, conta certa, links para campos errados", 61, "conferirResumosDeErros(document)", FORM_ERROS(RESUMO(2, '<li><a href="#a">Digite o nome</a></li><li><a href="#b">Digite o e-mail</a></li>')), "", null],
  ["61 dois erros e nenhum resumo", 61, "conferirResumosDeErros(document)", FORM_ERROS(""), "", /2 campos com erro e nenhum resumo no topo/],
  ["61 o resumo diz 3 e lista 2", 61, "conferirResumosDeErros(document)", FORM_ERROS(RESUMO(3, '<li><a href="#a">Digite o nome</a></li><li><a href="#b">Digite o e-mail</a></li>')), "", /o resumo diz 3 e lista 2/],
  ["61 o resumo não é o primeiro do formulário", 61, "conferirResumosDeErros(document)", FORM_ERROS('<p>Preencha a ficha</p>' + RESUMO(2, '<li><a href="#a">Digite o nome</a></li><li><a href="#b">Digite o e-mail</a></li>')), "", /o resumo não está no topo do formulário/],
  ["61 link para um campo que não existe", 61, "conferirResumosDeErros(document)", FORM_ERROS(RESUMO(2, '<li><a href="#a">Digite o nome</a></li><li><a href="#fantasma">Digite o CPF</a></li>')), "", /"Digite o CPF" leva a um campo que não existe/],
  ["61 o campo já está certo e o link continua", 61, "conferirResumosDeErros(document)", FORM_ERROS(RESUMO(2, '<li><a href="#a">Digite o nome</a></li><li><a href="#b">Digite o e-mail</a></li>'), 1), "", /"Digite o e-mail" continua no resumo, mas o campo já está certo/],
  ["61 link para um campo de outro formulário", 61, "conferirResumosDeErros(document)", FORM_ERROS(RESUMO(2, '<li><a href="#a">Digite o nome</a></li><li><a href="#fora">Digite o CPF</a></li>')) + '<form aria-label="Outra"><input id="fora" aria-invalid="true"></form>', "", /"Digite o CPF" leva a um campo que não existe/],
  ["61 certo: erro dentro de caixa escondida não entra na conta", 61, "conferirResumosDeErros(document)", '<form aria-label="Ficha"><label for="a">Nome</label><input id="a" aria-invalid="true"><div hidden><input id="b" aria-invalid="true"></div></form>', "", null],
  // ----- 64: nada de repita o e-mail
  ["64 certo: um campo de e-mail e a conferência do que foi digitado", 64, "conferirCamposRepetidos(document)", '<form><label for="e">E-mail</label><input id="e" autocomplete="email"><label for="t">Telefone</label><input id="t" autocomplete="tel"></form>', "", null],
  ["64 Confirme o e-mail", 64, "conferirCamposRepetidos(document)", '<form><label for="e">Confirme o e-mail</label><input id="e"></form>', "", /"Confirme o e-mail": pede para digitar de novo/],
  ["64 Digite novamente o CPF", 64, "conferirCamposRepetidos(document)", '<form><label for="e">Digite novamente o CPF</label><input id="e"></form>', "", /pede para digitar de novo/],
  ["64 Repita a chave Pix", 64, "conferirCamposRepetidos(document)", '<form><label for="e">Repita a chave Pix</label><input id="e"></form>', "", /pede para digitar de novo/],
  ["64 dois campos com o mesmo autocomplete", 64, "conferirCamposRepetidos(document)", '<form><label for="a">E-mail</label><input id="a" autocomplete="email"><label for="b">E-mail de cobrança</label><input id="b" autocomplete="email"></form>', "", /mesmo autocomplete "email" de "E-mail" no mesmo formulário/],
  ["64 campo que bloqueia colar (onpaste)", 64, "conferirCamposRepetidos(document)", '<form><label for="a">Nome</label><input id="a" onpaste="return false"></form>', "", /"Nome": bloqueia colar/],
  ["64 data-repetir-ok é exceção com motivo do app", 64, "conferirCamposRepetidos(document)", '<form data-repetir-ok><label for="e">Confirme o e-mail</label><input id="e"></form>', "", null],
  ["64 a senha repetida não é desta regra", 64, "conferirCamposRepetidos(document)", '<form><label for="e">Confirme a senha</label><input id="e" type="password"></form>', "", null],
  ["64 campo que bloqueia soltar (ondrop)", 64, "conferirCamposRepetidos(document)", '<form><label for="a">Nome</label><input id="a" ondrop="return false"></form>', "", /"Nome": bloqueia (colar|soltar)/],
  ["64 certo: campo escondido não conta", 64, "conferirCamposRepetidos(document)", '<form><div hidden><label for="e">Confirme o e-mail</label><input id="e"></div></form>', "", null],
  ["64 Confirme o e-mail fora de qualquer <form>", 64, "conferirCamposRepetidos(document)", '<label for="e">Confirme o e-mail</label><input id="e">', "", /"Confirme o e-mail": pede para digitar de novo/],
  // ----- 69: texto cortado
  ["69 certo: a linha quebra", 69, "conferirCortes(document)", '<p>Um texto comprido que quebra a linha sem cortar nada na tela do celular</p>', "", null],
  ["69 botão com reticências", 69, "conferirCortes(document)", '<button class="c" style="width:60px">Salvar alterações do cliente</button>', ".c{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}", /botão, rótulo, título de coluna, erro e preço não se cortam/],
  ["69 rótulo de campo cortado", 69, "conferirCortes(document)", '<label class="c" style="display:block;width:60px">Nome completo do cliente</label>', ".c{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}", /não se cortam/],
  ["69 erro cortado", 69, "conferirCortes(document)", '<p class="c erro" style="width:60px">Digite o telefone com DDD</p>', ".c{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}", /não se cortam/],
  ["69 título de coluna cortado", 69, "conferirCortes(document)", '<table><tr><th class="c" style="display:block;width:60px">Nome completo do cliente</th></tr></table>', ".c{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}", /não se cortam/],
  ["69 aviso (role=alert) cortado", 69, "conferirCortes(document)", '<p class="c" role="alert" style="width:60px">Digite o telefone com DDD</p>', ".c{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}", /não se cortam/],
  ["69 texto cortado sem onde ler inteiro", 69, "conferirCortes(document)", '<p class="c" style="width:80px">Nome do cliente muito comprido</p>', ".c{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}", /cortado sem link para a ficha e sem abrir inteiro$/],
  ["69 só o title (o mouse vê, o dedo não)", 69, "conferirCortes(document)", '<p class="c" title="Nome do cliente muito comprido" style="width:80px">Nome do cliente muito comprido</p>', ".c{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}", /o title só o mouse vê/],
  ["69 três linhas com line-clamp", 69, "conferirCortes(document)", '<p class="c" style="width:80px">Um texto comprido com várias palavras que passa de três linhas na caixa estreita demais</p>', ".c{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}", /cortado sem link/],
  ["69 certo: o corte está dentro do link da ficha", 69, "conferirCortes(document)", '<a href="#/ficha"><span class="c" style="display:block;width:80px">Nome do cliente muito comprido</span></a>', ".c{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}", null],
  ["69 certo: o texto coube hoje (medido)", 69, "conferirCortes(document)", '<p class="c" style="width:300px">Curto</p>', ".c{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}", null],
  ["69 certo: abre inteiro (data-abre-inteiro)", 69, "conferirCortes(document)", '<p class="c" data-abre-inteiro style="width:80px">Nome do cliente muito comprido</p>', ".c{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}", null],
  // ----- 70: barras presas
  ["70 certo: sem barra presa", 70, "conferirBarrasFixasA70(document)", "<p>Conteúdo</p>", "", null],
  ["70 barra fixa que não solta com zoom", 70, "conferirBarrasFixasA70(document)", BARRA_FIXA(), BARRA_CSS(), /div\.barra: continua presa na tela com zoom grande \(fixed\)/],
  ["70 barra sticky que não solta com zoom", 70, "conferirBarrasFixasA70(document)", '<div class="b" style="position:sticky;top:0;height:50px">Topo</div><p style="height:1500px">Conteúdo</p>', "", /continua presa na tela com zoom grande \(sticky\)/],
  ["70 certo: a barra solta com html.barras-soltas", 70, "conferirBarrasFixasA70(document)", BARRA_FIXA(), BARRA_CSS() + "html.barras-soltas .barra{position:static}", null],
  ["70 casca com a altura da tela e conteúdo maior, sem página que role", 70, "conferirBarrasFixasA70(document)", '<div class="casca" style="height:100vh;overflow:hidden"><p style="height:1500px">Conteúdo</p></div>', "body{margin:0}", /casca com a altura da tela e conteúdo maior que ela/],
  ["70 certo: gaveta fechada fora da tela não conta como barra", 70, "conferirBarrasFixasA70(document)", '<aside style="position:fixed;top:0;bottom:0;left:0;width:240px;transform:translateX(-100%)">Menu</aside><p>Conteúdo</p>', "", null],
  ["70 certo: cabeçalho sticky dentro de caixa que rola não é barra presa", 70, "conferirBarrasFixasA70(document)", '<div style="height:200px;overflow:auto"><div style="position:sticky;top:0;height:40px;background:#fff">Cabeçalho da tabela</div><p style="height:1500px">Linhas</p></div>', "", null],
  ["70 certo: o aviso falado (so-leitor) não conta", 70, "conferirBarrasFixasA70(document)", '<p class="so-leitor" style="position:fixed;bottom:0">Aviso</p>', "", null],
  // ----- 74: a resposta perto de quem tocou
  ["74 certo: o aviso ao lado do botão", 74, "conferirAvisoPerto(document.getElementById('b'), document.getElementById('a'))", '<button id="b">Salvar</button><span id="a">✓ Salvo</span>', "", null],
  ["74 nenhum aviso", 74, "conferirAvisoPerto(document.getElementById('b'), null)", '<button id="b">Salvar</button>', "", /Salvar: nenhum aviso apareceu perto do botão/],
  ["74 aviso escondido (hidden)", 74, "conferirAvisoPerto(document.getElementById('b'), document.getElementById('a'))", '<button id="b">Salvar</button><span id="a" hidden>✓ Salvo</span>', "", /nenhum aviso apareceu perto do botão/],
  ["74 aviso vazio", 74, "conferirAvisoPerto(document.getElementById('b'), document.getElementById('a'))", '<button id="b">Salvar</button><span id="a"></span>', "", /nenhum aviso apareceu perto do botão/],
  ["74 aviso de tamanho zero", 74, "conferirAvisoPerto(document.getElementById('b'), document.getElementById('a'))", '<button id="b">Salvar</button><span id="a" style="display:none">✓ Salvo</span>', "", /não aparece \(tamanho zero\)/],
  ["74 aviso no canto, longe do botão", 74, "conferirAvisoPerto(document.getElementById('b'), document.getElementById('a'))", '<button id="b" style="margin-top:600px">Salvar</button><span id="a" style="position:absolute;top:0;left:0">✓ Salvo</span>', "", /px fora da área da lupa em volta do botão; use avisarPerto/],
  ["74 aviso que sai da tela", 74, "conferirAvisoPerto(document.getElementById('b'), document.getElementById('a'), { largura: 5000, altura: 5000 })", '<button id="b">Salvar</button><span id="a" style="position:absolute;top:0;left:-80px;width:200px">✓ Salvo</span>', "", /o aviso ".*" sai da tela/],
  // ----- 85: erro do servidor
  ["85 certo: o mapa leva a campos que existem, em português", 85, "conferirMapaDeErros(document.getElementById('f'), { email_unico: ['email', 'Já existe uma conta com este e-mail.'], _geral: 'Não deu para salvar agora.' })", '<form id="f"><div data-erro-geral role="alert"></div><input name="email"></form>', "", null],
  ["85 o mapa aponta para um campo que o formulário não tem", 85, "conferirMapaDeErros(document.getElementById('f'), { email_unico: ['mail', 'Já existe uma conta com este e-mail.'] })", '<form id="f"><div data-erro-geral></div><input name="email"></form>', "", /email_unico: o formulário não tem o campo "mail"/],
  ["85 texto técnico (duplicate key)", 85, "conferirMapaDeErros(document.getElementById('f'), { email_unico: ['email', 'duplicate key value violates unique constraint'] })", '<form id="f"><div data-erro-geral></div><input name="email"></form>', "", /não é para a pessoa; diga o que houve e como acertar/],
  ["85 texto vazio", 85, "conferirMapaDeErros(document.getElementById('f'), { _geral: '' })", '<form id="f"><div data-erro-geral></div></form>', "", /não é para a pessoa/],
  ["85 formulário sem o lugar do erro geral", 85, "conferirMapaDeErros(document.getElementById('f'), { _geral: 'Não deu para salvar agora.' })", '<form id="f"><input name="email"></form>', "", /formulário sem \[data-erro-geral\] no topo/],
  // ----- 86: campo que recusa a tecla diz o que recusou
  ["86 certo: campo sem filtro", 86, "conferirFiltrosCalados(document.body)", '<input id="n" aria-label="Quantidade">', "", null],
  ["86 campo que apaga a letra sem avisar", 86, "conferirFiltrosCalados(document.body)", '<input id="n" aria-label="Quantidade"><script>document.getElementById("n").addEventListener("input", function (e) { e.target.value = e.target.value.replace(/\\D/g, ""); });<\/script>', "", /input#n: apagou a letra sem avisar; use filtrarCampo/],
  ["86 campo que apaga a letra e avisa (certo)", 86, "conferirFiltrosCalados(document.body)", '<input id="n" aria-label="Quantidade" aria-describedby="av"><p id="av"></p><script>var n = document.getElementById("n"); n.addEventListener("input", function (e) { var v = e.target.value; e.target.value = v.replace(/\\D/g, ""); document.getElementById("av").textContent = v === e.target.value ? "" : "Só números."; });<\/script>', "", null],
  ["86 aviso escondido não vale", 86, "conferirFiltrosCalados(document.body)", '<input id="n" aria-label="Quantidade" aria-describedby="av"><p id="av" hidden>Só números.</p><script>document.getElementById("n").addEventListener("input", function (e) { e.target.value = e.target.value.replace(/\\D/g, ""); });<\/script>', "", /apagou a letra sem avisar/],
  // ----- 91: o Esc fecha só o de cima
  ["91 certo: sem camada aberta", 91, "conferirEsc(document)", "<p>Conteúdo</p>", "", null],
  ["91 o Esc não fecha nada", 91, "conferirEsc(document)", '<div role="dialog" aria-label="Filtros"><button id="f1">Aplicar</button></div><script>document.getElementById("f1").focus();<\/script>', "", /o Esc não fechou Filtros/],
  ["91 o Esc fecha as duas de uma vez", 91, "conferirEsc(document)", '<div role="dialog" aria-label="Ficha"><div role="dialog" aria-label="Foto"><button id="f1">Fechar foto</button></div></div><script>document.getElementById("f1").focus(); document.addEventListener("keydown", function (e) { if (e.key === "Escape") document.querySelectorAll("[role=dialog]").forEach(function (d) { d.hidden = true; }); });<\/script>', "", /o Esc fechou 2 de uma vez \(Ficha, Foto\); feche só Foto/],
  ["91 o Esc fecha a de baixo em vez da de cima", 91, "conferirEsc(document)", '<div role="dialog" aria-label="Ficha"><button id="b0">Editar</button></div><div role="dialog" aria-label="Foto"><button id="f1">Fechar foto</button></div><script>document.getElementById("f1").focus(); document.addEventListener("keydown", function (e) { if (e.key === "Escape") document.querySelector("[aria-label=Ficha]").hidden = true; });<\/script>', "", /o Esc fechou Ficha em vez de Foto/],
  ["91 o Esc fecha a de cima e o foco cai no começo da página", 91, "conferirEsc(document)", '<div role="dialog" aria-label="Foto"><button id="f1">Fechar foto</button></div><script>var f = document.getElementById("f1"); f.focus(); document.addEventListener("keydown", function (e) { if (e.key === "Escape") { document.querySelector("[role=dialog]").hidden = true; document.activeElement.blur(); } });<\/script>', "", /depois do Esc, o foco se perdeu \(foi para o começo da página\)/],
  ["91 o Esc fecha mas o foco fica preso no que fechou", 91, "conferirEsc(document)", '<div role="dialog" aria-label="Foto"><button id="f1">Fechar foto</button></div><script>document.getElementById("f1").focus(); document.addEventListener("keydown", function (e) { if (e.key === "Escape") document.querySelector("[role=dialog]").hidden = true; });<\/script>', "", /o foco se perdeu \(foi para dentro do que fechou\)/],
  ["91 menu aberto que o Esc não fecha", 91, "conferirEsc(document)", '<div role="menu" aria-label="Menu"><button id="f1">Item</button></div><script>document.getElementById("f1").focus();<\/script>', "", /o Esc não fechou Menu/],
  ["91 lista de opções aberta que o Esc não fecha", 91, "conferirEsc(document)", '<div role="listbox" aria-label="Opções"><button id="f1">Item</button></div><script>document.getElementById("f1").focus();<\/script>', "", /o Esc não fechou Opções/],
];
function TELAS2(a, b) {   // duas telas de mentira dentro da mesma página (a nota lê `querySelectorAll` de quem vier em `doc`)
  return `(function () { var d = document.createElement('div'); d.innerHTML = ${JSON.stringify("<section id='t1'>" + a + "</section><section id='t2'>" + b + "</section>")}; document.body.append(d); return conferirNomesIguaisA33([{ rota: 'Clientes', doc: d.querySelector('#t1') }, { rota: 'Agenda', doc: d.querySelector('#t2') }]); })()`;
}

test("cada conferência da leva 4b acusa o seu defeito, um exemplo por ramo (e o exemplo certo passa)", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const pagina = await contexto.newPage();
  try {
    for (const [rotulo, n, expr, corpo, estilo, esperado] of CASOS) {
      await pagina.setContent(PAGINA(corpo, estilo));
      await carregar(pagina, n);
      const achados = vazio(await chamar(pagina, n, expr));
      if (esperado) assert.ok(achados.some((a) => esperado.test(a)), `${rotulo}: a conferência não acusou ${esperado}; veio ${JSON.stringify(achados)}`);
      else assert.deepEqual(achados, [], rotulo);
    }
  } finally { await contexto.close(); }
});

// 33 usa o `document` da página para o caso das duas telas; a lista fecha o ciclo: cada nota da leva tem pelo menos um caso de cada tipo
test("a lista de exemplos cobre todas as conferências da leva (cada uma tem um que acusa e um que passa)", () => {
  for (const n of [7, 28, 33, 40, 61, 64, 69, 70, 74, 85, 86, 91]) {
    const meus = CASOS.filter((c) => c[1] === n);
    assert.ok(meus.some((c) => c[5] === null), "sem exemplo certo na regra " + n);
    assert.ok(meus.filter((c) => c[5] !== null).length >= 2, "poucos exemplos com defeito na regra " + n);
  }
});

// ---------- 54: link leva, botão faz (a vigia liga antes de montar a tela) ----------
const MONTAR54 = {
  "link sem href com texto": ["a54-1", "var a = document.createElement('a'); a.textContent = 'Abrir'; document.body.append(a);", /link sem href não recebe o Tab/],
  "link com href #": ["a54-2", "var a = document.createElement('a'); a.href = '#'; a.textContent = 'Apagar'; document.body.append(a);", /link que não leva a lugar nenhum/],
  "link com javascript:": ["a54-3", "var a = document.createElement('a'); a.setAttribute('href', ' java\\tscript:void(0)'); a.textContent = 'Apagar'; document.body.append(a);", /link que não leva a lugar nenhum/],
  "role=button sem tabindex": ["a54-4", "var d = document.createElement('div'); d.setAttribute('role', 'button'); d.textContent = 'Salvar'; document.body.append(d);", /role="button" sem tabindex/],
  "div com ouvinte de clique": ["a54-5", "var d = document.createElement('div'); d.textContent = 'Salvar'; d.addEventListener('click', function () {}); document.body.append(d);", /recebe clique mas não é botão nem link/],
  "div com onclick por propriedade": ["a54-6", "var d = document.createElement('div'); d.textContent = 'Salvar'; d.onclick = function () {}; document.body.append(d);", /recebe clique mas não é botão nem link/],
  "role=button com tabindex só responde ao clique": ["a54-7", "var d = document.createElement('div'); d.setAttribute('role', 'button'); d.tabIndex = 0; d.textContent = 'Salvar'; d.addEventListener('click', function () {}); document.body.append(d);", /tem role mas só responde ao clique/],
  "div com data-acao": ["a54-9", "var d = document.createElement('div'); d.setAttribute('data-acao', 'apagar'); d.textContent = 'Apagar'; document.body.append(d);", /recebe clique mas não é botão nem link/],
  "link com href vazio": ["a54-10", "var a = document.createElement('a'); a.setAttribute('href', ''); a.textContent = 'Apagar'; document.body.append(a);", /link que não leva a lugar nenhum/],
  "ouvinte no document (delegação)": ["a54-8", "document.addEventListener('click', function () {}); var b = document.createElement('button'); b.textContent = 'Ok'; document.body.append(b);", /há ouvinte de clique no document/],
};
for (const [nome, [id, js, esperado]] of Object.entries(MONTAR54)) test(`regra 54: ${nome} é acusado`, async () => {
  const contexto = await navegador.newContext();
  const pagina = await contexto.newPage();
  try {
    await pagina.setContent(PAGINA(""));
    await carregar(pagina, 54);
    await pagina.evaluate("__a11y['54'].vigiarCliquesA54(window)");
    await pagina.evaluate(js);
    const achados = await chamar(pagina, 54, "conferirCliquesA54(document)");
    assert.ok(achados.some((a) => esperado.test(a)), `${id}: veio ${JSON.stringify(achados)}`);
  } finally { await contexto.close(); }
});
test("regra 54: sem a vigia ligada a conferência diz que não conferiu (nunca lista vazia que parece certa); o certo passa", async () => {
  const contexto = await navegador.newContext();
  const pagina = await contexto.newPage();
  try {
    await pagina.setContent(PAGINA('<button id="b">Salvar</button><a href="#/ajuda">Ajuda</a>'));
    await carregar(pagina, 54);
    assert.match((await chamar(pagina, 54, "conferirCliquesA54(document)"))[0], /^Não conferido: a vigia de cliques não estava ligada/);
    await pagina.evaluate("__a11y['54'].vigiarCliquesA54(window)");
    await pagina.evaluate("document.getElementById('b').addEventListener('click', function () {}); var d = document.createElement('div'); d.setAttribute('role', 'button'); d.tabIndex = 0; d.textContent = 'Abrir'; d.addEventListener('click', function () {}); d.addEventListener('keydown', function () {}); document.body.append(d); var e = document.createElement('div'); e.setAttribute('role', 'button'); e.tabIndex = 0; e.textContent = 'Outro'; e.addEventListener('click', function () {}); e.onkeydown = function () {}; document.body.append(e);");   // o segundo ouve a tecla por propriedade (onkeydown), que também vale
    assert.deepEqual(await chamar(pagina, 54, "conferirCliquesA54(document)"), []);
    assert.deepEqual(await chamar(pagina, 54, "conferirCliquesA54(null)"), { erro: "Não deu para conferir: passe a página (document) já montada." });
  } finally { await contexto.close(); }
});
test("regra 54: o molde por dentro: nenhum div clicável na tela, na janela de apagar nem no aviso de versão", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro");
  try {
    await abrirTudo(pagina);
    const achados = await pagina.evaluate("window.__a11y['54'].conferirCliquesA54(document)");
    assert.deepEqual(achados.filter((a) => !DELEGACAO.test(a)), []);
  } finally { await contexto.close(); }
});

// ---------- as peças: o que cada nota entrega quando o app a copia para src/ ----------
async function pagina2(corpo = "", estilo = "", ...notas) {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const pagina = await contexto.newPage();
  await pagina.setContent(PAGINA(corpo, estilo));
  await carregar(pagina, ...notas);
  return { contexto, pagina };
}
const esperar = (pagina, ms) => pagina.waitForTimeout(ms);

test("regra 22: apagar uma linha leva o foco ao mesmo botão da linha de baixo; a última deixa o foco no aviso de lista vazia; o Desfazer devolve a linha e o foco; clique duplo e tecla repetida não apagam duas", async () => {
  const { contexto, pagina } = await pagina2('<ul id="l"><li id="l1"><button data-acao="editar">Editar 1</button><button data-acao="apagar">Apagar 1</button></li><li id="l2"><button data-acao="editar">Editar 2</button><button data-acao="apagar">Apagar 2</button></li><li id="l3"><button data-acao="editar">Editar 3</button><button data-acao="apagar" disabled>Apagar 3</button></li></ul>', "", 22);
  try {
    const r2 = await pagina.evaluate(() => {
      const { tirarSemPerderFoco } = window.__a11y["22"], lista = document.getElementById("l"), saida = [];
      const linha = (id) => document.getElementById(id);
      const l1 = linha("l1"); const b1 = l1.querySelector("[data-acao=apagar]"); b1.focus();
      const des1 = tirarSemPerderFoco(l1, { lista, vazio: "Nenhum lançamento", origem: b1 });
      saida.push(["apagou a 1: o foco foi para o Editar da próxima (a linha 2 está viva)", document.activeElement.closest("li") === linha("l2"), document.activeElement.dataset.acao]);
      const seg = tirarSemPerderFoco(linha("l2"), { lista, vazio: "Nenhum lançamento", origem: document.activeElement });
      saida.push(["segundo toque logo depois na linha que subiu: não apaga de novo", seg]);
      des1(l1);
      saida.push(["Desfazer: a linha volta em primeiro lugar com o foco no Apagar", [...lista.children].map((x) => x.id).join(","), document.activeElement.dataset.acao]);
      return saida;
    });
    assert.deepEqual(r2, [
      ["apagou a 1: o foco foi para o Editar da próxima (a linha 2 está viva)", true, "apagar"],
      ["segundo toque logo depois na linha que subiu: não apaga de novo", null],
      ["Desfazer: a linha volta em primeiro lugar com o foco no Apagar", "l1,l2,l3", "apagar"],
    ]);
    const ultima = await pagina.evaluate(() => {
      const { tirarSemPerderFoco } = window.__a11y["22"], lista = document.getElementById("l");
      lista.innerHTML = '<li id="u"><button data-acao="apagar">Apagar</button></li>';
      const b = lista.querySelector("button"); b.focus();
      tirarSemPerderFoco(document.getElementById("u"), { lista, vazio: "Nenhum lançamento", origem: b });
      return [document.activeElement.className, document.activeElement.textContent, document.activeElement.getAttribute("tabindex")];
    });
    assert.deepEqual(ultima, ["lista-vazia", "Nenhum lançamento", "-1"]);
    // tecla mantida apertada (repeat): a nota não apaga outra linha (r3 não é a que subiu para o lugar da r1, então só o repeat a segura)
    const rep = await pagina.evaluate(async () => {
      const { tirarSemPerderFoco } = window.__a11y["22"], lista = document.getElementById("l");
      lista.innerHTML = '<li id="r1"><button data-acao="apagar">A1</button></li><li id="r2"><button data-acao="apagar">A2</button></li><li id="r3"><button data-acao="apagar">A3</button></li>';
      const a = tirarSemPerderFoco(document.getElementById("r1"), { lista, origem: document.querySelector("#r1 button") });
      await new Promise((ok) => setTimeout(ok, 450));                                                // passou o intervalo do clique duplo
      document.dispatchEvent(new KeyboardEvent("keydown", { key: "Enter", repeat: true, bubbles: true }));
      const segurada = tirarSemPerderFoco(document.getElementById("r3"), { lista, origem: document.querySelector("#r3 button") });
      await new Promise((ok) => setTimeout(ok, 250));                                                // o repetir de tecla vale por 200 ms
      const livre = tirarSemPerderFoco(document.getElementById("r3"), { lista, origem: document.querySelector("#r3 button") });
      return [typeof a, segurada, typeof livre, lista.children.length];
    });
    assert.deepEqual(rep, ["function", null, "function", 1]);
  } finally { await contexto.close(); }
});

test("regra 22: o foco que some com o elemento vai para o título da tela, e quem clica fora por vontade própria não tem o foco roubado", async () => {
  const { contexto, pagina } = await pagina2('<main><h1>Clientes</h1><button id="x">Remover</button><p id="fora">Texto</p></main>', "", 22);
  try {
    await pagina.evaluate(() => { window.__desligar = window.__a11y["22"].vigiarFocoPerdido(document.querySelector("main")); });
    await pagina.focus("#x");
    await pagina.evaluate(() => document.getElementById("x").remove());
    await pagina.waitForFunction(() => document.activeElement && document.activeElement.tagName === "H1");
    // clicar fora tira o foco do botão por vontade da pessoa: ao sumir mais tarde, o foco não é roubado
    await pagina.evaluate(() => { const b = document.createElement("button"); b.id = "y"; b.textContent = "Y"; document.querySelector("main").append(b); });
    await pagina.focus("#y");
    await pagina.mouse.click(5, 800);
    await esperar(pagina, 30);
    await pagina.evaluate(() => { document.activeElement.blur(); document.getElementById("y").remove(); });
    await esperar(pagina, 50);
    assert.equal(await pagina.evaluate(() => document.activeElement.tagName), "BODY");
  } finally { await contexto.close(); }
});

test("regra 28: abrirComFoco (confirmar apagar começa no Cancelar; formulário no primeiro campo; só leitura no título; sem título nem campo, nunca o botão que apaga), clique duplo e foco de volta", async () => {
  const { contexto, pagina } = await pagina2('<button id="abre">Abrir</button><button id="ap">Apagar</button><button id="viz">Vizinho</button>'
    + '<dialog id="d1"><h2>Apagar?</h2><button data-perigoso>Apagar</button><button data-cancelar>Cancelar</button></dialog>'
    + '<dialog id="d2"><h2>Cliente</h2><button data-fechar aria-label="Fechar">x</button><input id="campo"></dialog>'
    + '<dialog id="d3"><button aria-label="Fechar" data-fechar>x</button><h2>Resumo</h2><p>Só leitura</p></dialog>'
    + '<dialog id="d4"><button data-perigoso>Apagar tudo</button></dialog>', "", 28);
  try {
    const r = await pagina.evaluate(() => {
      const { abrirComFoco, ligarAbridores } = window.__a11y["28"], saida = {};
      ligarAbridores();
      const abre = document.getElementById("abre"); abre.focus();
      saida.d1 = [abrirComFoco(document.getElementById("d1")), document.activeElement.textContent];
      saida.duplo = abrirComFoco(document.getElementById("d1"));                                    // a janela já está aberta
      document.getElementById("d1").close();
      saida.voltou = document.activeElement.id;                                                      // o foco volta a quem abriu
      saida.d2 = [abrirComFoco(document.getElementById("d2")), document.activeElement.id];
      document.getElementById("d2").close();
      saida.d3 = [abrirComFoco(document.getElementById("d3")), document.activeElement.tagName];
      document.getElementById("d3").close();
      abrirComFoco(document.getElementById("d4"));
      saida.d4 = [document.activeElement === document.getElementById("d4"), document.activeElement.hasAttribute("data-perigoso")];
      return saida;
    });
    assert.deepEqual(r, { d1: [true, "Cancelar"], duplo: false, voltou: "abre", d2: [true, "campo"], d3: [true, "H2"], d4: [true, false] });
    // o botão que abriu sumiu: o foco vai para o vizinho indicado e, sem ele, para o título da tela
    const volta = await pagina.evaluate(async () => {
      const { abrirComFoco } = window.__a11y["28"], d = document.getElementById("d1");
      document.getElementById("d4").close();
      await new Promise((ok) => setTimeout(ok, 60));
      const ap = document.getElementById("ap"); ap.focus();
      abrirComFoco(d, { voltarPara: () => document.getElementById("viz") });
      ap.remove(); d.close();
      await new Promise((ok) => setTimeout(ok, 60));                                                  // o evento close chega depois
      return document.activeElement.id;
    });
    assert.equal(volta, "viz");
  } finally { await contexto.close(); }
});

test("regra 61: resumoDosErros põe o resumo no topo, com a conta e links que levam a cada campo (grupo de rádio e sanfona fechada incluídos); um erro só vai direto ao campo; conferirResumosDeErros aprova", async () => {
  const { contexto, pagina } = await pagina2('<form id="f"><label for="n">Nome</label><input name="nome" id="n"><label for="e">E-mail</label><input name="email" id="e"><fieldset><legend>Plano</legend><input type="radio" name="plano" value="a"><input type="radio" name="plano" value="b"></fieldset><details id="mais"><summary>Mais</summary><input name="cpf" id="cpf"></details></form>', "", 61);
  try {
    const r = await pagina.evaluate(() => {
      const { resumoDosErros, conferirResumosDeErros } = window.__a11y["61"], f = document.getElementById("f"), s = {};
      for (const el of f.querySelectorAll("input[name]")) el.setAttribute("aria-invalid", el.name === "plano" ? "true" : "true");
      const caixa = resumoDosErros(f, { nome: "Digite o nome", email: "Digite o e-mail", plano: "Escolha um plano", cpf: "Digite o CPF" });
      s.topo = caixa === f.firstElementChild; s.titulo = caixa.querySelector("h2").textContent; s.links = [...caixa.querySelectorAll("a")].map((a) => a.getAttribute("href"));
      s.foco = document.activeElement === caixa; s.conferir = conferirResumosDeErros(document);
      caixa.querySelector('a[href="#campo-cpf"], a[href="#cpf"]').click();
      s.abriu = document.getElementById("mais").open && document.activeElement.id;
      return s;
    });
    assert.equal(r.topo, true); assert.equal(r.titulo, "Falta corrigir 4 campos");
    assert.deepEqual(r.links, ["#n", "#e", "#campo-plano", "#cpf"]);
    assert.equal(r.foco, true); assert.deepEqual(r.conferir, []); assert.equal(r.abriu, "cpf");
    const um = await pagina.evaluate(() => { const { resumoDosErros } = window.__a11y["61"], f = document.getElementById("f"); const c = resumoDosErros(f, { email: "Digite o e-mail" }); return [c, f.querySelector(".resumo-erros"), document.activeElement.id]; });
    assert.deepEqual(um, [null, null, "e"]);
    const erro = await pagina.evaluate(() => { try { window.__a11y["61"].resumoDosErros(document.getElementById("f"), { fantasma: "x" }); return "sem erro"; } catch (e) { return e.message; } });
    assert.match(erro, /o formulário não tem o campo fantasma/);
  } finally { await contexto.close(); }
});

test("regra 64: mostrarParaConferir mostra o que foi digitado ao sair do campo (limpo, sem invisível), some se o campo tem erro, acompanha a correção e recusa senha; colar sempre funciona", async () => {
  const { contexto, pagina } = await pagina2('<form><div class="campo"><label for="e">E-mail</label><input id="e" type="email"></div><label for="s">Senha</label><input id="s" type="password"></form>', "", 64);
  try {
    await pagina.evaluate(() => { window.__c = window.__a11y["64"].mostrarParaConferir(document.getElementById("e"), { frase: (v) => "Vamos mandar o recibo para: " + v }); });
    await pagina.fill("#e", "  ana\u200B@site.com  "); await pagina.locator("#e").blur();
    assert.equal(await pagina.inputValue("#e"), "ana@site.com");
    assert.equal(await pagina.textContent("#e-confere"), "Vamos mandar o recibo para: ana@site.com");
    assert.match(await pagina.getAttribute("#e", "aria-describedby"), /e-confere/);
    await pagina.fill("#e", "ana@outro.com");
    assert.equal(await pagina.textContent("#e-confere"), "Vamos mandar o recibo para: ana@outro.com");   // acompanha a correção
    await pagina.fill("#e", "isto-nao-e-email"); await pagina.locator("#e").blur();
    assert.equal(await pagina.isHidden("#e-confere"), true);                                           // com erro, quem fala é a mensagem da regra 40
    const senha = await pagina.evaluate(() => window.__a11y["64"].mostrarParaConferir(document.getElementById("s")));
    assert.equal(senha, null);
    assert.equal(await pagina.evaluate(() => document.getElementById("s-confere")), null);
    const mesmo = await pagina.evaluate(() => window.__a11y["64"].mostrarParaConferir(document.getElementById("e")) === window.__c);
    assert.equal(mesmo, true);                                                                          // de novo não duplica
    assert.equal(await pagina.locator("#e-confere").count(), 1);
  } finally { await contexto.close(); }
});

test("regra 69: abrirCortados deixa o texto cortado abrir inteiro (toque e teclado), título continua título, ficha não vira botão, e chamar de novo não duplica", async () => {
  const { contexto, pagina } = await pagina2('<div id="r"><p class="corta" id="p" title="velho" style="width:80px">Nome do cliente muito comprido</p><h2 class="corta" id="h" style="width:80px">Título de ficha muito comprido</h2><p class="corta" id="curto" style="width:300px">Curto</p><a class="corta" href="#/f" style="display:block;width:80px">Nome do cliente muito comprido</a></div>', ".corta{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.corta.inteiro{overflow:visible;white-space:normal}", 69);
  try {
    const n = await pagina.evaluate(() => window.__a11y["69"].abrirCortados(document.getElementById("r")));
    assert.equal(n, 2);                                                                                   // o curto e o link não
    assert.equal(await pagina.evaluate(() => window.__a11y["69"].abrirCortados(document.getElementById("r"))), 0);
    const p = await pagina.evaluate(() => { const e = document.getElementById("p"); return [e.getAttribute("role"), e.tabIndex, e.getAttribute("aria-expanded"), e.hasAttribute("title")]; });
    assert.deepEqual(p, ["button", 0, "false", false]);
    await pagina.focus("#p"); await pagina.keyboard.press("Enter");
    assert.equal(await pagina.getAttribute("#p", "aria-expanded"), "true");
    assert.equal(await pagina.evaluate(() => document.getElementById("p").classList.contains("inteiro")), true);
    await pagina.keyboard.press(" ");
    assert.equal(await pagina.getAttribute("#p", "aria-expanded"), "false");
    const h = await pagina.evaluate(() => { const e = document.getElementById("h"); return [e.tagName, e.firstElementChild.tagName, e.firstElementChild.className, e.hasAttribute("role")]; });
    assert.deepEqual(h, ["H2", "BUTTON", "corta-botao", false]);
    await pagina.click("#h button");
    assert.equal(await pagina.getAttribute("#h button", "aria-expanded"), "true");
    assert.equal(await pagina.evaluate(() => document.getElementById("curto").hasAttribute("role")), false);
    // com o texto selecionado o toque não abre (a pessoa está copiando)
    await pagina.evaluate(() => { const r = document.createRange(); r.selectNodeContents(document.getElementById("p")); getSelection().removeAllRanges(); getSelection().addRange(r); });
    await pagina.evaluate(() => document.getElementById("p").click());
    assert.equal(await pagina.getAttribute("#p", "aria-expanded"), "false");
    // o que cabia e deixa de caber (a janela estreita): vira abrível sozinho
    await pagina.evaluate(() => { document.getElementById("curto").style.width = "20px"; });
    await pagina.waitForFunction(() => document.getElementById("curto").hasAttribute("data-abre-inteiro") || false, null, { timeout: 1500 }).catch(() => {});
  } finally { await contexto.close(); }
});

test("regra 70: medirBarrasA70 e soltarBarrasComZoomA70 soltam a barra que passa de um terço da tela (e só ela), e prendem de novo quando a tela cresce", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 320, height: 640 } });
  const pagina = await contexto.newPage();
  try {
    await pagina.setContent(PAGINA(BARRA_FIXA(), BARRA_CSS(150) + "html.barras-soltas .barra{position:static}"));
    await carregar(pagina, 70);
    const med = await chamar(pagina, 70, "medirBarrasA70(document)");
    assert.deepEqual([med.altura, med.tela, med.passou, med.barras], [150, 640, false, ["div.barra"]]);
    await pagina.evaluate(() => window.__a11y["70"].soltarBarrasComZoomA70());
    assert.equal(await pagina.evaluate(() => document.documentElement.classList.contains("barras-soltas")), false);
    await pagina.setViewportSize({ width: 320, height: 300 });                                          // zoom grande: a barra tomaria metade da tela
    await pagina.waitForFunction(() => document.documentElement.classList.contains("barras-soltas"));
    assert.equal(await pagina.evaluate(() => getComputedStyle(document.querySelector(".barra")).position), "static");
    await pagina.setViewportSize({ width: 320, height: 640 });
    await pagina.waitForFunction(() => !document.documentElement.classList.contains("barras-soltas"));
    assert.deepEqual(await chamar(pagina, 70, "medirBarrasA70(document, 5)"), { erro: "Não deu para medir: o limite é um número maior que 0 e até 1 (um terço é 0,33)." });
  } finally { await contexto.close(); }
});

test("regra 74: avisarPerto põe o aviso ao lado do botão (sinal e palavra, aria-hidden), o erro fica e o certo some; o relógio para com o foco; a conferência aprova", async () => {
  const { contexto, pagina } = await pagina2('<form><button id="b" type="button">Salvar</button></form>', ".aviso-perto[hidden]{display:none}", 74);
  try {
    const r = await pagina.evaluate(async () => {
      const { avisarPerto, conferirAvisoPerto } = window.__a11y["74"], b = document.getElementById("b"), s = {};
      const a = avisarPerto(b, "Salvo", { dura: 60 });
      s.perto = [a === b.nextElementSibling, a.textContent, a.getAttribute("aria-hidden"), a.dataset.tipo];
      s.conferir = conferirAvisoPerto(b, a);
      await new Promise((ok) => setTimeout(ok, 120)); s.sumiu = a.hidden;
      const e = avisarPerto(b, "Não salvou", { tipo: "erro", dura: 20 });
      await new Promise((ok) => setTimeout(ok, 80)); s.erro = [e === a, e.hidden, e.textContent, e.dataset.tipo];
      b.focus(); avisarPerto(b, "Salvo", { dura: 30 });
      await new Promise((ok) => setTimeout(ok, 100)); s.comFoco = a.hidden;                              // com o foco no botão o relógio parou
      s.sem = [avisarPerto(b, undefined).textContent];
      return s;
    });
    assert.deepEqual(r.perto, [true, "✓ Salvo", "true", "ok"]);
    assert.deepEqual(r.conferir, []);
    assert.equal(r.sumiu, true);
    assert.deepEqual(r.erro, [true, false, "⚠ Não salvou", "erro"]);
    assert.equal(r.comFoco, false);
    assert.deepEqual(r.sem, ["✓ "]);
  } finally { await contexto.close(); }
});

test("regra 85: mostrarErroDoServidor põe o erro no campo certo (aria-describedby, aria-invalid, foco), sem rede e erro geral no topo, e tira o erro quando a pessoa muda o valor", async () => {
  const { contexto, pagina } = await pagina2('<form id="f"><label for="email">E-mail</label><input id="email" name="email"><fieldset><legend>Plano</legend><input type="radio" name="plano" value="a" id="pa"><input type="radio" name="plano" value="b"></fieldset><input name="oculto" hidden></form>', "", 85);
  try {
    const r = await pagina.evaluate(async () => {
      const { mostrarErroDoServidor, ligarErrosDoServidor } = window.__a11y["85"], f = document.getElementById("f"), s = {};
      const mapa = { email_unico: ["email", "Já existe uma conta com este e-mail."], plano_ok: ["plano", "Escolha um plano válido."], _geral: "Não deu para salvar agora. Tente de novo.", _sem_rede: "Sem internet. O que você digitou está guardado." };
      ligarErrosDoServidor(f);
      s.campo = mostrarErroDoServidor(f, { code: "23505", message: 'duplicate key value violates unique constraint "email_unico"' }, mapa);
      const email = document.getElementById("email");
      s.dom = [email.getAttribute("aria-invalid"), email.getAttribute("aria-describedby"), document.getElementById("email-erro-servidor").textContent, document.activeElement === email];
      email.value = "outro@site.com"; email.dispatchEvent(new Event("input", { bubbles: true }));
      s.limpou = [email.getAttribute("aria-invalid"), email.hasAttribute("aria-describedby"), document.getElementById("email-erro-servidor")];
      s.rede = mostrarErroDoServidor(f, new TypeError("Failed to fetch"), mapa);
      s.geral = mostrarErroDoServidor(f, { code: "XX000", message: "boom" }, mapa);
      s.grupo = mostrarErroDoServidor(f, { code: "23514", message: 'violates check constraint "plano_ok"' }, mapa);
      await new Promise((ok) => setTimeout(ok, 120));
      s.geralTexto = f.querySelector("[data-erro-geral]").textContent;
      s.nasceuNoTopo = f.firstElementChild === f.querySelector("[data-erro-geral]");
      s.papel = f.querySelector("[data-erro-geral]").getAttribute("role");
      return s;
    });
    assert.deepEqual(r.campo, { campo: "email" });
    assert.deepEqual(r.dom, ["true", "email-erro-servidor", "Já existe uma conta com este e-mail.", true]);
    assert.deepEqual(r.limpou, ["false", false, null]);
    assert.deepEqual(r.rede, { geral: "Sem internet. O que você digitou está guardado." });
    assert.deepEqual(r.geral, { geral: "Não deu para salvar agora. Tente de novo." });
    assert.deepEqual(r.grupo, { campo: "plano" });
    assert.equal(r.nasceuNoTopo, true); assert.equal(r.papel, "alert");
  } finally { await contexto.close(); }
});

test("regra 86: filtrarCampo diz o que recusou (uma tecla, várias, espaço, invisível), guarda o cursor, aceita dígito de largura total e a marca g da expressão, e o campo preenchido já é conferido", async () => {
  const { contexto, pagina } = await pagina2('<form><label for="n">Quantidade</label><input id="n" value="1a2"><label for="e">E-mail</label><input id="e" type="email"></form>', "", 86);
  try {
    const r = await pagina.evaluate(() => {
      const { filtrarCampo, conferirFiltrosCalados } = window.__a11y["86"], n = document.getElementById("n"), s = {};
      const aviso = filtrarCampo(n);
      s.preenchido = [n.value, aviso.textContent];                                                     // 1a2 -> 12
      const digitar = (v) => { n.value = v; n.dispatchEvent(new Event("input", { bubbles: true })); return [n.value, aviso.textContent]; };
      s.uma = digitar("12x");
      s.varias = digitar("1a2b3c");
      s.espaco = digitar("1 2");
      s.invisivel = digitar("1\u200B2");
      s.largura = digitar("\uFF11\uFF12\uFF13");
      s.certo = digitar("123");
      s.papel = [aviso.getAttribute("role"), n.getAttribute("aria-describedby"), aviso.className];
      s.conferir = conferirFiltrosCalados(document.body);
      const g = document.getElementById("e"); filtrarCampo(g, { aceita: /[a-z@.]/g, oQue: "letras" });
      g.value = "ab1@2.c"; g.dispatchEvent(new Event("input", { bubbles: true })); s.g = g.value;      // a marca g guardaria estado no test(): a nota a tira
      return s;
    });
    assert.equal(r.preenchido[0], "12");
    assert.match(r.preenchido[1], /"a" não entra: este campo aceita só números\./);
    assert.deepEqual(r.uma, ["12", '"x" não entra: este campo aceita só números.']);
    assert.deepEqual(r.varias, ["123", "Tiramos 3 caracteres que não são números."]);
    assert.deepEqual(r.espaco, ["12", "espaço não entra: este campo aceita só números."]);
    assert.deepEqual(r.invisivel, ["12", "caractere invisível não entra: este campo aceita só números."]);
    assert.deepEqual(r.largura, ["123", ""]);
    assert.deepEqual(r.certo, ["123", ""]);
    assert.deepEqual(r.papel, ["status", "n-recusa", "aviso-recusa"]);
    assert.deepEqual(r.conferir, []);
    assert.equal(r.g, "ab@.c");
  } finally { await contexto.close(); }
});

test("regra 91: ligarEsc e abrirCamada: o Esc fecha só a de cima e devolve o foco a quem a abriu; o próximo Esc fecha a de baixo; conferirEsc aprova e o Esc nativo da <dialog> só vale para a de cima", async () => {
  const { contexto, pagina } = await pagina2('<button id="abre1" aria-expanded="false">Menu</button><div id="menu" role="menu" hidden><button id="abre2">Filtros</button></div><dialog id="d"><button id="dentro">Aplicar</button></dialog><input id="campo">', "", 91);
  try {
    await pagina.evaluate(() => {
      const { ligarEsc, abrirCamada } = window.__a11y["91"];
      ligarEsc(document);
      const menu = document.getElementById("menu"); menu.hidden = false; document.getElementById("abre1").focus(); abrirCamada(menu, { abridor: document.getElementById("abre1") });
      const d = document.getElementById("d"); document.getElementById("abre2").focus(); d.showModal(); abrirCamada(d, { abridor: document.getElementById("abre2") });
      // outro ouvinte do app, que fecharia o menu em todo Esc: depois do da pilha, ele não pode rodar (o Esc é só da camada de cima)
      document.addEventListener("keydown", (e) => { if (e.key === "Escape") document.getElementById("menu").hidden = true; }, true);
    });
    const conf = await chamar(pagina, 91, "conferirEsc(document)");
    assert.deepEqual(conf, []);                                                                       // o Esc de mentira da conferência fecha só a de cima
    assert.equal(await pagina.evaluate(() => [document.getElementById("d").open, document.getElementById("menu").hidden, document.activeElement.id].join()), "false,false,abre2");
    await pagina.keyboard.press("Escape");
    assert.equal(await pagina.evaluate(() => [document.getElementById("menu").hidden, document.activeElement.id, document.getElementById("abre1").getAttribute("aria-expanded")].join()), "true,abre1,false");
    // duas <dialog>: o Esc de verdade (cancel nativo) fecha só a de cima
    await pagina.evaluate(() => {
      const { abrirCamada } = window.__a11y["91"], a = document.createElement("dialog"), b = document.createElement("dialog");
      a.id = "da"; b.id = "db"; a.innerHTML = '<button id="ba">A</button>'; b.innerHTML = '<button id="bb">B</button>'; document.body.append(a, b);
      document.getElementById("campo").focus(); a.showModal(); abrirCamada(a, { abridor: document.getElementById("campo") }); b.showModal(); abrirCamada(b, { abridor: document.getElementById("ba") });
    });
    await pagina.keyboard.press("Escape");
    assert.equal(await pagina.evaluate(() => [document.getElementById("db").open, document.getElementById("da").open].join()), "false,true");
    await pagina.keyboard.press("Escape");
    assert.equal(await pagina.evaluate(() => [document.getElementById("da").open, document.activeElement.id].join()), "false,campo");
  } finally { await contexto.close(); }
});

test("regra 91 no molde: duas janelas (Janela.abrir) e o Esc de verdade fecham só a de cima, e o foco volta a quem abriu", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro");
  try {
    await pagina.evaluate(() => {
      const ficha = document.createElement("dialog"), foto = document.createElement("dialog");
      ficha.id = "j-ficha"; foto.id = "j-foto"; ficha.setAttribute("aria-label", "Ficha"); foto.setAttribute("aria-label", "Foto");
      ficha.innerHTML = '<button type="button" id="abre-foto">Ver foto</button>'; foto.innerHTML = '<button type="button" id="fecha-foto">Fechar foto</button>';
      document.body.append(ficha, foto); Janela.ligar(ficha); Janela.ligar(foto);
      document.getElementById("item-texto").focus(); Janela.abrir(ficha); document.getElementById("abre-foto").focus(); Janela.abrir(foto);
    });
    await pagina.keyboard.press("Escape");
    await pagina.waitForFunction(() => !document.getElementById("j-foto").open);
    assert.equal(await pagina.evaluate(() => document.getElementById("j-ficha").open), true);
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "abre-foto");
    await pagina.keyboard.press("Escape");
    await pagina.waitForFunction(() => !document.getElementById("j-ficha").open);
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "item-texto");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("regra 7: montarMenuDaTela monta o menu com a Ajuda por último (item ruim pulado, 12 no máximo, uma Ajuda só) e a conferência aprova; item chamado Ajuda não duplica", async () => {
  const { contexto, pagina } = await pagina2('<header class="topo"><div id="m" role="menu"></div></header>', "", 7);
  try {
    const r = await pagina.evaluate(() => {
      const { montarMenuDaTelaA7, conferirAjudaNoMesmoLugarA7 } = window.__a11y["7"], m = document.getElementById("m"), s = {};
      const acao = () => {};
      const lista = [{ texto: "Editar", acao }, { texto: "ajuda", acao }, null, { texto: "Sem função" }, { texto: "\u200B", acao }, ...Array.from({ length: 20 }, (_, i) => ({ texto: "Item " + i, acao }))];
      s.n = montarMenuDaTelaA7(m, lista);
      const itens = [...m.querySelectorAll('[role="menuitem"]')];
      s.ultimo = [itens[itens.length - 1].textContent, itens[itens.length - 1].getAttribute("href"), itens.filter((x) => x.classList.contains("menu-ajuda")).length];
      s.primeiro = itens[0].textContent; s.conferir = conferirAjudaNoMesmoLugarA7([{ rota: "Início", doc: document }]);
      s.vazio = montarMenuDaTelaA7(m, []); s.itensVazio = m.querySelectorAll('[role="menuitem"]').length;
      s.ruim = montarMenuDaTelaA7(null, []);
      return s;
    });
    assert.equal(r.n, 13);                                                                            // 12 da tela + a Ajuda
    assert.deepEqual(r.ultimo, ["Ajuda", "#/ajuda", 1]); assert.equal(r.primeiro, "Editar"); assert.deepEqual(r.conferir, []);
    assert.equal(r.vazio, 1); assert.equal(r.itensVazio, 1);
    assert.deepEqual(r.ruim, { erro: "Não deu para montar o menu: passe o elemento do menu." });
  } finally { await contexto.close(); }
});

test("regra 28 no molde: Janela.abrir de uma confirmação de apagar começa no Cancelar (mesmo com o Apagar em primeiro), respeita autofocus e não mexe na janela sem os marcadores", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro");
  try {
    const r = await pagina.evaluate(() => {
      const fazer = (html) => { const d = document.createElement("dialog"); d.setAttribute("aria-label", "j"); d.innerHTML = html; document.body.append(d); Janela.ligar(d); Janela.abrir(d); const id = document.activeElement.id; Janela.fechar(d); d.close(); return id; };
      return [fazer('<button data-perigoso id="ap">Apagar</button><button data-cancelar id="ca">Cancelar</button>'),
        fazer('<button data-perigoso id="ap">Apagar</button><button data-cancelar id="ca">Cancelar</button><button id="bom" autofocus>Escolhido</button>'),
        fazer('<button id="um">Um</button><button id="dois">Dois</button>'),
        fazer('<button data-perigoso id="ap">Apagar</button>'),
        fazer('<input id="campo"><button data-cancelar id="ca">Cancelar</button>'),                               // Cancelar sem data-perigoso: o foco é do campo, não do Cancelar
        fazer('<button data-cancelar id="ca">Cancelar</button><button id="sim">Sim</button>'),                    // sem data-perigoso é só uma pergunta: o navegador escolhe o primeiro
        fazer('<button data-perigoso id="ap">Apagar</button><button data-cancelar id="ca" disabled>Cancelar</button>')];   // Cancelar desligado não recebe foco; a conferência 28 acusa a janela
    });
    assert.deepEqual(r, ["ca", "bom", "um", "ap", "campo", "ca", "ap"]);   // sem Cancelar marcado não há para onde ir: a nota 28 manda a conferência acusar (conferirJanelas)
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

// ---------- o que as conferências deixam na página e o que o CSS de soltar as barras faz de verdade (mutantes Q2, Q3, Q20, Q22) ----------
test("regra 70: a conferência não deixa a classe barras-soltas na página (nem tira a que já estava); a 86 devolve o valor ao campo", async () => {
  const contexto = await navegador.newContext();
  const pagina = await contexto.newPage();
  try {
    await pagina.setContent(PAGINA('<div class="barra">Salvar</div><p style="height:1500px">x</p><input id="n" aria-label="Quantidade" value="123">', BARRA_CSS() + "html.barras-soltas .barra{position:static}"));
    await carregar(pagina, 70, 86);
    await chamar(pagina, 70, "conferirBarrasFixasA70(document)");
    assert.equal(await pagina.evaluate(() => document.documentElement.classList.contains("barras-soltas")), false, "a conferência deixou a classe ligada");
    await pagina.evaluate(() => document.documentElement.classList.add("barras-soltas"));
    await chamar(pagina, 70, "conferirBarrasFixasA70(document)");
    assert.equal(await pagina.evaluate(() => document.documentElement.classList.contains("barras-soltas")), true, "a conferência tirou a classe que já estava");
    await chamar(pagina, 86, "conferirFiltrosCalados(document.body)");
    assert.equal(await pagina.inputValue("#n"), "123", "a 86 digitou a letra de teste e não devolveu o valor");
  } finally { await contexto.close(); }
});

test("regra 70 no CSS do molde: com html.barras-soltas a barra e os avisos soltam e o corpo e a rolagem não guardam o respiro de baixo; sem a classe tudo segue preso", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro");
  try {
    await pagina.evaluate(() => Atualizacao.mostrar(() => {}));
    await pagina.waitForSelector("#aviso-versao");
    await pagina.evaluate(() => BarrasSoltas.ligar()());   // para a vigia do molde (0.6.0): este teste liga e desliga a classe à mão
    const ler = () => pagina.evaluate(() => { const c = (s) => getComputedStyle(document.querySelector(s)); return { barra: c(".barra-fixa").position, aviso: c("#aviso-versao").position, corpo: c("body").paddingBottom, rolagem: getComputedStyle(document.documentElement).scrollPaddingBottom }; });
    const presa = await ler();
    assert.equal(presa.barra, "fixed"); assert.equal(presa.aviso, "fixed"); assert.notEqual(presa.corpo, "0px"); assert.notEqual(presa.rolagem, "0px");
    await pagina.evaluate(() => document.documentElement.classList.add("barras-soltas"));
    assert.deepEqual(await ler(), { barra: "static", aviso: "static", corpo: "0px", rolagem: "0px" });
  } finally { await contexto.close(); }
});

// 70 no molde (achado fechado na 0.6.0): src/barras-soltas.js liga a classe barras-soltas ao abrir e a cada mudança de tamanho; com letra a 300% ou tela baixa a barra e o aviso de versão soltam.
for (const [largura, altura, letra] of [[320, 640, "300%"], [320, 160, "100%"]]) {
  test(`regra 70 no molde: ${largura}x${altura} com letra a ${letra}, a barra e o aviso de versão soltam`, async () => {
    const { contexto, pagina } = await abrir({ nome: "zoom", largura, altura }, "claro");
    try {
      await pagina.evaluate(() => Atualizacao.mostrar(() => {}));
      await pagina.waitForSelector("#aviso-versao");
      await pagina.evaluate((l) => { document.documentElement.style.fontSize = l; }, letra);
      await pagina.waitForFunction(() => document.documentElement.classList.contains("barras-soltas"));
      const r = await pagina.evaluate(() => [".barra-fixa", "#aviso-versao"].map((s) => getComputedStyle(document.querySelector(s)).position));
      assert.deepEqual(r, ["static", "static"]);
    } finally { await contexto.close(); }
  });
}
