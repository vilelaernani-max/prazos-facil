// Leva 5b do molde 0.5.0 (design): tabela que se lê (8), barra de navegação embaixo (16), selo "novo" (29), menu lateral no computador (40), edição que salva sozinha (60) e linha de lista igual (66).
// São peças com CSS ou código próprio (notas do Repositório SoluFácil em tests/apoio/design/) que o molde não usa na tela dele: a página inicial está no teto de peso e ele tem uma tela só.
// Aqui cada peça roda numa página montada com o estilo.css do molde e o CSS da nota, em 320, 390x844, 1280, 844x390 e 768x1024, claro e escuro, com os casos difíceis (nome de 120 letras sem espaço,
// foto de outro site, endereço perigoso, dado antigo); o app que quiser a peça copia a nota para src/ e o CSS para o estilo.css (CHANGELOG, "Como levar").
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { abrirNavegador, TELAS } from "./ajuda.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const ler = (p) => readFileSync(path.join(RAIZ, p), "utf8");
const ESTILO = ler("estilo.css");
const nota = (n) => ler("tests/apoio/design/design-" + n + ".js"), css = (n) => ler("tests/apoio/design/design-" + n + ".css");
let navegador;
before(async () => { navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); });

const LONGO = "x".repeat(120), NOME_LONGO = "Bartolomeu-de-Albuquerque-e-Souza-Neto-Sem-Espaco-Nenhum-No-Nome-" + "y".repeat(40);
// A nota entra isolada: tudo o que ela declara no topo vira propriedade de `window.__d[n]` (como em tests/apoio/design/carregar.mjs, mas sem a regra de 5 telas).
const nomesDeTopo = (t) => [...new Set(t.split("\n").flatMap((l) => { const r = /^(?:async\s+)?function\*?\s+(\w+)/.exec(l) || /^(?:const|let|var|class)\s+(\w+)/.exec(l); return r ? [r[1]] : []; }))];
const carregarNota = (pagina, n, texto = nota(n)) => pagina.evaluate(`(function(){\n${texto}\n;window.__d = window.__d || {}; window.__d[${JSON.stringify(String(n))}] = { ${nomesDeTopo(texto).join(", ")} };\n})()`);
async function abrir(tela, tema, corpo, estilosDasNotas = [], notas = [], { depois } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, deviceScaleFactor: 1 });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  await pagina.setContent(`<!doctype html><html lang="pt-BR" data-theme="${tema === "escuro" ? "dark" : "light"}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>t</title><style>${ESTILO}\n${estilosDasNotas.map(css).join("\n")}</style></head><body>${corpo}</body></html>`);
  for (const n of notas) await carregarNota(pagina, n);
  if (depois) await depois(pagina);
  return { contexto, pagina, problemas };
}
const semRolagemLateral = (pagina) => pagina.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: innerWidth }));
const cor = (pagina, seletor, prop) => pagina.evaluate(([s, p]) => getComputedStyle(document.querySelector(s))[p], [seletor, prop]);
const BASE = (tela) => tela.largura;
const cada = (nome, fn, opc = {}) => { for (const tela of TELAS) for (const tema of ["claro", "escuro"]) test(`[${tela.nome}/${tema}] ${nome}`, () => fn(tela, tema)); };
// contraste (WCAG) de duas cores `rgb(...)`
const razao = (a, b) => { const l = (c) => { const [r, g, bl] = c.match(/[\d.]+/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * bl; }; const [x, y] = [l(a), l(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

// ---------- 8: tabela que se lê ----------
const TABELA = (linhas = 30) => `<main><h1>Extrato</h1><div class="tabela-rolagem" tabindex="0" role="region" aria-label="Extrato de exemplo" id="caixa"><table class="tabela-lida listrada" id="tab"><thead><tr><th>Data</th><th>Descrição</th><th class="num">Valor (R$)</th></tr></thead><tbody>${Array.from({ length: linhas }, (_, i) => `<tr><td>${(i % 28) + 1}/12</td><td>${i === 2 ? "Material de escritório com nome bem comprido para quebrar a linha em tela estreita" : i === 3 ? LONGO : "Lançamento " + (i + 1)}</td><td class="num">${(1000 + i * 137.5).toLocaleString("pt-BR", { minimumFractionDigits: 2 })}</td></tr>`).join("")}</tbody></table></div></main>`;
cada("regra 8: a página não ganha rolagem lateral, a caixa rola por dentro, o cabeçalho fica no topo ao rolar e o número fica à direita sem quebrar", async (tela, tema) => {
  const { contexto, pagina, problemas } = await abrir(tela, tema, TABELA(), [8]);
  try {
    const { sw, w } = await semRolagemLateral(pagina);
    assert.ok(sw <= w, `rolagem lateral da página: ${sw} > ${w}`);
    const m = await pagina.evaluate(() => {
      const cx = document.getElementById("caixa"), th = document.querySelector("th"), td = document.querySelector("td.num"), tb = document.getElementById("tab");
      cx.scrollTop = 400; const topoCx = cx.getBoundingClientRect().top, topoTh = th.getBoundingClientRect().top;
      const cs = getComputedStyle(th), cn = getComputedStyle(td);
      return { th: Math.abs(topoTh - topoCx) <= 2, fundo: cs.backgroundColor, posicao: cs.position, alinha: cn.textAlign, nowrap: cn.whiteSpace, linhaFina: getComputedStyle(document.querySelector("td")).borderBottomWidth, listra: getComputedStyle(document.querySelectorAll("tbody tr")[1]).backgroundColor, rolaCx: cx.scrollHeight > cx.clientHeight, foco: cx.tabIndex, papel: cx.getAttribute("role"), tabW: tb.scrollWidth, cxW: cx.clientWidth };
    });
    assert.equal(m.th, true, "o cabeçalho saiu do topo ao rolar"); assert.equal(m.posicao, "sticky");
    assert.ok(!/rgba\(0, 0, 0, 0\)|transparent/.test(m.fundo), "o cabeçalho fixo ficou transparente: " + m.fundo);
    assert.equal(m.alinha, "end"); assert.equal(m.nowrap, "nowrap"); assert.equal(m.linhaFina, "1px");
    assert.notEqual(m.listra, "rgba(0, 0, 0, 0)"); assert.equal(m.rolaCx, true); assert.equal(m.foco, 0); assert.equal(m.papel, "region");
    // a palavra sem espaço de 120 letras alarga a tabela e quem rola é a caixa (a página não)
    assert.ok(m.tabW >= m.cxW);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});
test("regra 8: com o teclado a caixa que rola recebe foco com anel visível (3 px) e o texto do cabeçalho passa de 4,5:1 nos dois temas", async () => {
  for (const tema of ["claro", "escuro"]) {
    const { contexto, pagina } = await abrir(TELAS[1], tema, TABELA(), [8]);
    try {
      await pagina.keyboard.press("Tab");
      const foco = await pagina.evaluate(() => ({ id: document.activeElement.id, anel: getComputedStyle(document.activeElement).outlineWidth, estilo: getComputedStyle(document.activeElement).outlineStyle }));
      assert.deepEqual(foco, { id: "caixa", anel: "3px", estilo: "solid" });
      const [ink, fundo] = await Promise.all([cor(pagina, "th", "color"), cor(pagina, "th", "backgroundColor")]);
      assert.ok(razao(ink, fundo) >= 4.5, `${tema}: cabeçalho ${razao(ink, fundo).toFixed(2)}:1`);
      const [t, f] = await Promise.all([cor(pagina, "tbody tr:nth-child(2) td", "color"), cor(pagina, "tbody tr:nth-child(2)", "backgroundColor")]);
      assert.ok(razao(t, f) >= 4.5, `${tema}: linha listrada ${razao(t, f).toFixed(2)}:1`);
    } finally { await contexto.close(); }
  }
});

// ---------- 16: barra de navegação embaixo ----------
const DEST = [{ id: "inicio", nome: "Início", rota: "#/" }, { id: "agenda", nome: "Agenda", rota: "#/agenda" }, { id: "clientes", nome: "Clientes", rota: "#/clientes" }];
const MAIS = [...DEST, { id: "caixa", nome: "Caixa", rota: "#/caixa" }, { id: "contas", nome: "Contas a pagar", rota: "#/contas" }, { id: "ajustes", nome: "Ajustes", rota: "#/ajustes" }, { id: "ajuda", nome: "Ajuda", rota: "#/ajuda" }];
const PAGINA16 = '<body class="com-nav-baixo"><main><h1>Tela</h1><label for="c">Nome</label><input id="c" type="text"><button type="button" id="b">Botão</button></main></body>';
async function montarNav(pagina, destinos, opc) {
  return pagina.evaluate(([d, o]) => { document.body.className = "com-nav-baixo"; const r = window.__d["16"].barraDeNavegacao(d, o); document.body.append(r.barra); return { itens: r.barra.querySelectorAll("a").length, noMais: r.noMais.map((x) => x.id), atuais: [...r.barra.querySelectorAll("[aria-current]")].map((x) => x.textContent) }; }, [destinos, opc]);
}
cada("regra 16: a barra de baixo (3 destinos) tem itens de 44 px, um só atual, nome curto, não alarga a página e o texto da tela não fica por baixo dela", async (tela, tema) => {
  const { contexto, pagina, problemas } = await abrir(tela, tema, "<main><h1>Tela</h1><p>Texto</p></main>", [16], [16]);
  try {
    const r = await montarNav(pagina, DEST.map((d) => ({ ...d, nome: d.id === "clientes" ? NOME_LONGO : d.nome })), { atual: "agenda" });
    assert.deepEqual([r.itens, r.atuais.length], [3, 1]);
    const m = await pagina.evaluate(() => ({ alvos: [...document.querySelectorAll(".nav-baixo a")].map((a) => { const b = a.getBoundingClientRect(); return [Math.round(b.width), Math.round(b.height)]; }), nav: document.querySelector(".nav-baixo").getBoundingClientRect().toJSON(), vw: innerWidth, vh: innerHeight }));
    for (const [w, h] of m.alvos) assert.ok(w >= 44 && h >= 44, `alvo ${w}x${h}`);
    const dentro = await pagina.evaluate(() => [...document.querySelectorAll(".nav-baixo a")].map((a) => { const b = a.getBoundingClientRect(), n = a.querySelector(".nav-nome").getBoundingClientRect(); return b.left >= -0.5 && b.right <= innerWidth + 0.5 && n.right <= b.right + 0.5 && n.left >= b.left - 0.5; }));
    assert.deepEqual(dentro, [true, true, true], "o nome comprido saiu do item ou da barra");
    const { sw, w } = await semRolagemLateral(pagina); assert.ok(sw <= w, `rolagem lateral ${sw} > ${w}`);
    if (tela.largura < 960) { assert.ok(Math.abs(m.nav.bottom - m.vh) <= 1 && m.nav.left === 0 && Math.round(m.nav.width) === m.vw, "a barra fica embaixo, de lado a lado"); assert.ok(await pagina.evaluate(() => parseFloat(getComputedStyle(document.querySelector("main")).paddingBottom) >= 64)); }
    else { assert.equal(Math.round(m.nav.width), 220); assert.equal(await cor(pagina, "main", "marginLeft"), "220px"); }
    const [c, f] = await Promise.all([cor(pagina, '.nav-baixo a:not([aria-current])', "color"), cor(pagina, ".nav-baixo", "backgroundColor")]);
    assert.ok(razao(c, f) >= 4.5, `item comum ${razao(c, f).toFixed(2)}:1`);
    const [ca, fa] = await Promise.all([cor(pagina, '.nav-baixo a[aria-current] ', "color"), cor(pagina, ".nav-baixo a[aria-current] .nav-icone", "backgroundColor")]);
    assert.ok(razao(ca, fa) >= 4.5, `item atual ${razao(ca, fa).toFixed(2)}:1`);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});
test("regra 16: mais de 5 destinos viram 4 mais o item Mais (o atual dentro do Mais marca o Mais); menos de 3 não monta; nome só de invisível não vira item", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", "<main></main>", [16], [16]);
  try {
    const r = await montarNav(pagina, MAIS, { atual: "ajuda", rotuloMais: "Mais" });
    assert.deepEqual([r.itens, r.noMais, r.atuais], [5, ["contas", "ajustes", "ajuda"], ["Mais"]]);
    const dois = await pagina.evaluate(() => { try { window.__d["16"].barraDeNavegacao([{ id: "a", nome: "A", rota: "#/" }, { id: "b", nome: "B", rota: "#/b" }]); return "montou"; } catch (e) { return e.message; } });
    assert.equal(dois, "a barra de baixo pede de 3 a 5 destinos");
    const invisivel = await pagina.evaluate(() => { try { window.__d["16"].barraDeNavegacao([...[1, 2].map((i) => ({ id: "i" + i, nome: "Item " + i, rota: "#/" + i })), { id: "z", nome: "\u200B\u202E", rota: "#/z" }]); return "montou"; } catch (e) { return e.message; } });
    assert.equal(invisivel, "a barra de baixo pede de 3 a 5 destinos");
    const nomes = await pagina.evaluate(() => window.__d["16"].barraDeNavegacao([{ id: "a", nome: "  Início\u200B  ", rota: "#/" }, { id: "b", nome: "B", rota: "#/b" }, { id: "c", nome: "C", rota: "#/c" }]).barra.querySelector(".nav-nome").textContent);
    assert.equal(nomes, "Início");
  } finally { await contexto.close(); }
});
test("regra 16: o destino só pode ser do próprio app (javascript:, outro site, usuário e senha no endereço, barra invertida e espaço viram #/); HTML no nome fica texto", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", "<main></main>", [16], [16]);
  try {
    const hrefs = await pagina.evaluate(() => { const ruins = ["javascript:alert(1)", "https://evil.example/x", "https://u:s@" + location.host + "/x", "\\\\evil", "//evil.example", "/a b", "data:text/html,x", "  #/ok"]; const hrefs = []; let imgs = 0, texto = ""; for (const ruim of ruins) { const r = window.__d["16"].barraDeNavegacao([{ id: "a", nome: "<img src=x onerror=alert(1)>", rota: ruim }, { id: "b", nome: "B", rota: "#/b" }, { id: "c", nome: "C", rota: "#/c" }]); const a = r.barra.querySelectorAll("a"); hrefs.push(a[0].getAttribute("href")); imgs += r.barra.querySelectorAll("img").length; texto = a[0].querySelector(".nav-nome").textContent; } return { hrefs, imgs, texto }; });
    assert.ok(hrefs.hrefs.every((h) => h === "#/"), JSON.stringify(hrefs.hrefs));
    assert.equal(hrefs.imgs, 0); assert.equal(hrefs.texto, "<img src=x onerror=alert(1)>");
    const bons = await pagina.evaluate(() => [...window.__d["16"].barraDeNavegacao([{ id: "a", nome: "A", rota: "/agenda" }, { id: "b", nome: "B", rota: "#/b" }, { id: "c", nome: "C", rota: "https://" + location.host + "/c" }]).barra.querySelectorAll("a")].map((x) => x.getAttribute("href")));
    assert.deepEqual(bons.slice(0, 2), ["/agenda", "#/b"]);   // https da mesma origem da página também vale (a página de prova é about:blank, sem origem: vira #/)
  } finally { await contexto.close(); }
});
test("regra 16: no celular a barra some enquanto se digita num campo de texto, mas não com um botão focado; no computador ela fica", async () => {
  for (const [tela, esperado] of [[TELAS[1], "none"], [TELAS[2], "grid"]]) {
    const { contexto, pagina } = await abrir(tela, "claro", PAGINA16, [16], [16]);
    try {
      await montarNav(pagina, DEST, { atual: "inicio" });
      await pagina.focus("#b"); assert.equal(await cor(pagina, ".nav-baixo", "display"), "grid");
      await pagina.focus("#c"); assert.equal(await cor(pagina, ".nav-baixo", "display"), esperado);
    } finally { await contexto.close(); }
  }
});

// ---------- 29: o selo "Novo" ----------
const FICHAS29 = { guarda: (inicial) => `(() => { const m = ${JSON.stringify(inicial)}; return { getItem: (k) => (k in m ? m[k] : null), setItem: (k, v) => { m[k] = v; }, _m: m }; })()` };
test("regra 29: o selo vale 14 dias a contar do dia do lançamento no fuso da conta, um por tela, sai ao usar o recurso e nunca volta", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", '<main><button id="rec" type="button">Relatórios</button><button id="rec2" type="button">Backup</button></main>', [29], [29]);
  try {
    const r = await pagina.evaluate(() => {
      const { criarNovidades } = window.__d["29"], s = {};
      const memoria = {}; const guarda = { getItem: (k) => (k in memoria ? memoria[k] : null), setItem: (k, v) => { memoria[k] = v; } };
      const em = (iso) => Date.parse(iso);
      const mk = (agora) => criarNovidades({ guarda, agora: () => agora, fuso: "America/Sao_Paulo", doc: document });
      s.antes = mk(em("2026-11-20T02:59:00Z")).mostrar("rel", "2026-11-20");        // 23h59 do dia 19 em São Paulo: ainda não
      s.primeiro = mk(em("2026-11-20T03:00:00Z")).mostrar("rel", "2026-11-20");      // meia-noite em São Paulo: já
      s.ultimo = mk(em("2026-12-04T02:59:00Z")).mostrar("rel", "2026-11-20");        // último minuto do 14º dia
      s.fim = mk(em("2026-12-04T03:00:00Z")).mostrar("rel", "2026-11-20");           // 14 dias depois: sumiu
      s.dataFalsa = mk(em("2026-12-01T12:00:00Z")).mostrar("rel", "2026-02-30");
      const n = mk(em("2026-11-25T12:00:00Z")); const a = n.selo("rel", "2026-11-20"), b = n.selo("rec2", "2026-11-20");
      s.umPorTela = [a && a.textContent, b]; n.novaTela(); s.outraTela = !!n.selo("rec2", "2026-11-20");
      document.getElementById("rec").append(a); n.aoUsar(document.getElementById("rec"), "rel"); document.getElementById("rec").click();
      s.usou = [document.querySelectorAll(".selo-novo").length, JSON.parse(memoria["novos-vistos"]).rel > 0, mk(em("2026-11-25T12:00:00Z")).mostrar("rel", "2026-11-20")];
      return s;
    });
    assert.deepEqual(r, { antes: false, primeiro: true, ultimo: true, fim: false, dataFalsa: false, umPorTela: ["Novo", null], outraTela: true, usou: [0, true, false] });
  } finally { await contexto.close(); }
});
test("regra 29: lixo no armazenamento ou armazenamento bloqueado não derruba o selo; o id constructor não nasce visto", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", "<main></main>", [29], [29]);
  try {
    const r = await pagina.evaluate(() => {
      const { criarNovidades } = window.__d["29"], agora = () => Date.parse("2026-11-25T12:00:00Z"), s = [];
      for (const v of ["{quebrado", "null", "[1,2]", '"texto"', '{"rel":"x"}']) s.push(criarNovidades({ guarda: { getItem: () => v, setItem() {} }, agora, doc: document }).mostrar("rel", "2026-11-20"));
      const bloqueado = criarNovidades({ guarda: { getItem() { throw new Error("bloqueado"); }, setItem() { throw new Error("bloqueado"); } }, agora, doc: document });
      s.push(bloqueado.mostrar("rel", "2026-11-20")); bloqueado.marcarVisto("rel"); s.push(bloqueado.mostrar("rel", "2026-11-20"));
      const mem = {}; const c = criarNovidades({ guarda: { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = v; } }, agora, doc: document });
      s.push(c.mostrar("constructor", "2026-11-20"), c.mostrar("__proto__", "2026-11-20"));
      s.push(criarNovidades({ guarda: null, fuso: "Nao/Existe", agora, doc: document }).mostrar("rel", "2026-11-20"));
      return s;
    });
    assert.deepEqual(r, [true, true, true, true, true, true, false, true, true, true]);
  } finally { await contexto.close(); }
});
cada("regra 29: o selo tem letra de 12 px ou mais, 4,5:1 de contraste e não alarga a linha com o botão de nome de 120 letras", async (tela, tema) => {
  const { contexto, pagina } = await abrir(tela, tema, `<main><button type="button" class="btn" id="rec">${LONGO}</button></main>`, [29], [29]);
  try {
    await pagina.evaluate(() => { const n = window.__d["29"].criarNovidades({ guarda: null, agora: () => Date.parse("2026-11-25T12:00:00Z"), doc: document }); document.getElementById("rec").append(n.selo("rel", "2026-11-20")); });
    const m = await pagina.evaluate(() => { const s = document.querySelector(".selo-novo"), cs = getComputedStyle(s); return { fonte: parseFloat(cs.fontSize), cor: cs.color, fundo: cs.backgroundColor }; });
    assert.ok(m.fonte >= 12); assert.ok(razao(m.cor, m.fundo) >= 4.5, razao(m.cor, m.fundo).toFixed(2));
    const { sw, w } = await semRolagemLateral(pagina); assert.ok(sw <= w, `rolagem lateral ${sw} > ${w}`);
  } finally { await contexto.close(); }
});

// ---------- 40: o menu lateral no computador ----------
const MENU40 = `<div class="layout-menu" id="lay"><nav class="menu-lateral" aria-label="Seções">${["Início", "Pets", "Agenda", NOME_LONGO].map((n, i) => `<a href="#/${i}" ${i === 1 ? 'aria-current="page"' : ""}><svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 11l8-7 8 7"/></svg><span class="menu-rotulo">${n}</span></a>`).join("")}</nav><div class="menu-conteudo"><h1>Pets</h1><div class="lista-e-detalhe"><ul class="lista"><li><button class="btn sm" type="button">${NOME_LONGO}</button></li><li><button class="btn sm" type="button">Thor</button></li></ul><div id="detalhe">${LONGO}</div></div></div></div>`;
cada("regra 40: embaixo no celular, faixa de ícones a partir de 768 px e menu com nome a partir de 1200 px; lista e ficha lado a lado só no menu largo; sem rolagem lateral com nome de 120 letras", async (tela, tema) => {
  const { contexto, pagina, problemas } = await abrir(tela, tema, MENU40, [40]);
  try {
    const m = await pagina.evaluate(() => { const nav = document.querySelector(".menu-lateral").getBoundingClientRect(), c = document.querySelector(".menu-conteudo").getBoundingClientRect(), l = document.querySelector(".lista").getBoundingClientRect(), d = document.getElementById("detalhe").getBoundingClientRect(); return { nav: [Math.round(nav.left), Math.round(nav.top), Math.round(nav.width), Math.round(nav.height)], conteudoEsq: Math.round(c.left), lado: d.left > l.right - 1 && Math.abs(d.top - l.top) < 40, vw: innerWidth, vh: innerHeight, alvos: [...document.querySelectorAll(".menu-lateral a")].map((a) => Math.round(a.getBoundingClientRect().height)) }; });
    if (tela.largura < 768) { assert.equal(m.nav[2], m.vw); assert.ok(m.nav[1] + m.nav[3] <= m.vh + 1 && m.nav[1] > 0, "a barra fica embaixo"); assert.equal(m.lado, false); }
    else if (tela.largura < 1200) { assert.equal(m.nav[2], 80); assert.equal(m.nav[0], 0); assert.equal(m.conteudoEsq, 80); assert.equal(m.lado, false); }
    else { assert.equal(m.nav[2], 240); assert.equal(m.lado, true); }
    for (const h of m.alvos) assert.ok(h >= 44, "item de menu com " + h + " px");
    const { sw, w } = await semRolagemLateral(pagina); assert.ok(sw <= w, `rolagem lateral ${sw} > ${w}`);
    const [c, f] = await Promise.all([cor(pagina, ".menu-lateral a:not([aria-current])", "color"), cor(pagina, ".menu-lateral", "backgroundColor")]);
    assert.ok(razao(c, f) >= 4.5, `item comum ${razao(c, f).toFixed(2)}:1`);
    const [ca, fa] = await Promise.all([cor(pagina, ".menu-lateral a[aria-current]", "color"), cor(pagina, ".menu-lateral a[aria-current]", "backgroundColor")]);
    assert.ok(razao(ca, fa) >= 4.5, `item atual ${razao(ca, fa).toFixed(2)}:1`);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});
test("regra 40: o menu não aparece na impressão", async () => {
  const { contexto, pagina } = await abrir(TELAS[2], "claro", MENU40, [40]);
  try { await pagina.emulateMedia({ media: "print" }); assert.equal(await cor(pagina, ".menu-lateral", "display"), "none"); } finally { await contexto.close(); }
});

// ---------- 60: edição que salva sozinha ----------
const AUTO = '<main><label for="n">Anotação</label><textarea id="n"></textarea><p id="e" class="dica"></p></main>';
async function comAuto(fn) {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", AUTO, [], [60]);
  try { await fn(pagina); } finally { await contexto.close(); }
}
test("regra 60: grava um pouco depois da última tecla (uma vez só) e diz 'Salvo às HH:MM'", () => comAuto(async (pagina) => {
  await pagina.evaluate(() => { window.G = []; window.auto = window.__d["60"].autoSalvar(document.getElementById("n"), { estado: document.getElementById("e"), esperar: 40, tentarDe: 60, gravar: async (t) => { window.G.push(t); }, agora: () => new Date(2026, 11, 22, 9, 5) }); });
  await pagina.fill("#n", "a"); await pagina.type("#n", "bc");
  await pagina.waitForFunction(() => /^Salvo às 09:05$/.test(document.getElementById("e").textContent));
  assert.deepEqual(await pagina.evaluate(() => window.G), ["abc"]);
  assert.equal(await pagina.evaluate(() => document.getElementById("e").nextElementSibling.textContent), "");   // o leitor não fala o "Salvo" comum
}));
test("regra 60: gravação que falha (erro, sem linha, rede pendurada) diz 'Não salvou', tenta de novo com intervalo que dobra e o 'Salvo' que volta é falado; sem internet diz isso", () => comAuto(async (pagina) => {
  await pagina.evaluate(() => { window.N = 0; window.auto = window.__d["60"].autoSalvar(document.getElementById("n"), { estado: document.getElementById("e"), esperar: 20, tentarDe: 50, limite: 120, gravar: async (t) => { window.N++; if (window.N === 1) throw new Error("rede"); if (window.N === 2) return new Promise(() => {}); } }); });
  await pagina.fill("#n", "texto");
  await pagina.waitForFunction(() => document.getElementById("e").textContent === "Não salvou, tentando de novo");
  await pagina.waitForFunction(() => /^Salvo às \d\d:\d\d$/.test(document.getElementById("e").textContent), null, { timeout: 4000 });
  assert.ok(await pagina.evaluate(() => window.N) >= 3, "tentou de novo depois da falha e da rede pendurada");
  await pagina.waitForFunction(() => /^Salvo às/.test(document.getElementById("e").nextElementSibling.textContent));   // o "Salvo" depois de uma falha é falado
}));
test("regra 60: sem internet o texto diz isso e a gravação sai na hora em que a conexão volta; ao esconder a aba grava o que está pendente; parar() tira os ouvintes e limpa 'Salvando…'", () => comAuto(async (pagina) => {
  await pagina.evaluate(() => { window.OK = false; window.G = []; window.auto = window.__d["60"].autoSalvar(document.getElementById("n"), { estado: document.getElementById("e"), esperar: 20, tentarDe: 60000, gravar: async (t) => { if (!window.OK) throw new Error("rede"); window.G.push(t); } }); });
  await pagina.context().setOffline(true);
  await pagina.fill("#n", "sem rede");
  await pagina.waitForFunction(() => document.getElementById("e").textContent === "Sem internet, salva quando a conexão voltar");
  await pagina.evaluate(() => { window.OK = true; }); await pagina.context().setOffline(false);
  await pagina.waitForFunction(() => window.G.length === 1 && /^Salvo às/.test(document.getElementById("e").textContent));
  await pagina.evaluate(() => { window.auto.parar(); });
  await pagina.fill("#n", "depois de parar"); await pagina.waitForTimeout(150);
  assert.deepEqual(await pagina.evaluate(() => window.G), ["sem rede"]);
}));
test("regra 60: o aviso de sair da página só vale enquanto há o que perder; o texto que muda durante a gravação é gravado de novo", () => comAuto(async (pagina) => {
  await pagina.evaluate(() => { window.G = []; window.auto = window.__d["60"].autoSalvar(document.getElementById("n"), { estado: document.getElementById("e"), esperar: 10, gravar: (t) => new Promise((ok) => { window.G.push(t); setTimeout(ok, 80); }) }); window.antes = (() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; })(); });
  assert.equal(await pagina.evaluate(() => window.antes), false);
  await pagina.fill("#n", "um"); await pagina.waitForFunction(() => window.G.length === 1);
  await pagina.fill("#n", "dois");                                                                   // durante a gravação
  assert.equal(await pagina.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }), true);
  await pagina.waitForFunction(() => window.G.length === 2 && /^Salvo às/.test(document.getElementById("e").textContent));
  assert.deepEqual(await pagina.evaluate(() => window.G), ["um", "dois"]);
  assert.equal(await pagina.evaluate(() => { const e = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(e); return e.defaultPrevented; }), false);
}));

// ---------- 66: linha de lista igual em todo o app ----------
const LISTA66 = '<main><h1>Clientes</h1><ul class="lista-de-linhas" id="ul"></ul></main>';
const DADOS66 = [
  { href: "#/c/1", nome: "Maria da Silva", detalhe: "Rua das Flores, 120", direita: "R$ 1.234,56" },
  { href: "#/c/2", nome: NOME_LONGO, detalhe: LONGO, direita: "12/12/2026" },
  { href: "#/c/3", nome: "Ana", detalhe: "Plano mensal", situacao: { texto: "Em dia", tom: "ok" } },
  { href: "#/c/4", nome: "João Pedro", detalhe: "Plano anual", situacao: { texto: "Vence em 3 dias, renovar com urgência e por favor confirmar", tom: "atencao" } },
  { href: "#/c/5", nome: "Zé", detalhe: "Sem retorno", situacao: { texto: "Atrasado", tom: "erro" } },
];
cada("regra 66: toda linha tem o mesmo desenho (56 px, foto ou iniciais, nome, detalhe, valor ou situação), a linha toda é o link, nada alarga a página e as três situações passam de 4,5:1", async (tela, tema) => {
  const { contexto, pagina, problemas } = await abrir(tela, tema, LISTA66, [66], [66]);
  try {
    await pagina.evaluate((d) => { const ul = document.getElementById("ul"); for (const x of d) { const li = document.createElement("li"); li.append(window.__d["66"].linhaDeLista(x)); ul.append(li); } }, DADOS66);
    const m = await pagina.evaluate(() => [...document.querySelectorAll(".linha-lista")].map((a) => { const b = a.getBoundingClientRect(), nome = a.querySelector(".nome"), dir = a.querySelector(".direita"); return { h: Math.round(b.height), href: a.getAttribute("href"), inic: a.querySelector(".avatar")?.textContent, filhos: a.children.length, nomeCorta: nome.scrollWidth > nome.clientWidth, semQuebra: getComputedStyle(dir).whiteSpace, dirW: dir.getBoundingClientRect().width, vw: innerWidth, botoes: a.querySelectorAll("button, a").length }; }));
    assert.deepEqual(m.map((x) => x.filhos), [3, 3, 3, 3, 3]);
    assert.deepEqual(m.map((x) => x.inic), ["MS", "B", "A", "JP", "Z"]);
    for (const x of m) { assert.ok(x.h >= 56, `linha com ${x.h} px`); assert.equal(x.botoes, 0); assert.ok(x.dirW <= x.vw * 0.45 + 1, "coluna da direita larga demais: " + x.dirW); }
    assert.deepEqual(m.map((x) => x.semQuebra), ["nowrap", "nowrap", "normal", "normal", "normal"]);   // valor e data não quebram; a situação quebra
    assert.equal(m[1].nomeCorta, true);                                                              // corta com reticências, não alarga
    const { sw, w } = await semRolagemLateral(pagina); assert.ok(sw <= w, `rolagem lateral ${sw} > ${w}`);
    for (const tom of ["ok", "atencao", "erro"]) {
      const [c, f] = await Promise.all([cor(pagina, `.situacao.${tom}`, "color"), cor(pagina, `.situacao.${tom}`, "backgroundColor")]);
      assert.ok(razao(c, f) >= 4.5, `${tema} ${tom}: ${razao(c, f).toFixed(2)}:1`);
    }
    const [c, f] = await Promise.all([cor(pagina, ".avatar", "color"), cor(pagina, ".avatar", "backgroundColor")]);
    assert.ok(razao(c, f) >= 3, `iniciais ${razao(c, f).toFixed(2)}:1`);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});
test("regra 66: endereço e foto só do próprio app; HTML e invisível no texto; foto de outro site vira iniciais; o valor com número não quebra", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", LISTA66, [66], [66]);
  try {
    const r = await pagina.evaluate(() => {
      const { linhaDeLista } = window.__d["66"], o = location.origin, s = {};
      const una = (d) => linhaDeLista({ nome: "Maria Souza", detalhe: "d", direita: "1", ...d });
      s.hrefs = ["javascript:alert(1)", "https://evil.example/x", "https://u:p@" + location.host + "/x", "/a b", "\\\\x", "#/ok", "/ok"].map((h) => una({ href: h }).getAttribute("href"));
      s.fotos = ["https://evil.example/a.png", "//evil.example/a.png", "javascript:x", "/fotos/a.png", "data:image/png;base64,AAAA", "data:text/html;base64,AAAA", "blob:" + o + "/id1", "blob:https://evil.example/id"].map((f) => !!una({ foto: f }).querySelector("img"));
      s.html = [una({ nome: "<img src=x onerror=1>" }).querySelectorAll("img").length, una({ nome: "A\u202EB" }).querySelector(".nome").textContent, una({ nome: "\u200B\u202E" }).querySelector(".avatar").textContent];
      s.valor = [una({ direita: "R$ 1.234,56" }).querySelector(".direita").classList.contains("valor"), una({ direita: "Pago" }).querySelector(".direita").classList.contains("valor"), una({ situacao: { texto: "x", tom: "perigo" } }).querySelector(".situacao").className];
      return s;
    });
    assert.deepEqual(r.hrefs, ["#/", "#/", "#/", "#/", "#/", "#/ok", "/ok"]);
    assert.deepEqual(r.fotos, [false, false, false, true, true, false, true, false]);
    assert.deepEqual(r.html, [0, "AB", "?"]);
    assert.deepEqual(r.valor, [true, false, "situacao atencao"]);
  } finally { await contexto.close(); }
});
