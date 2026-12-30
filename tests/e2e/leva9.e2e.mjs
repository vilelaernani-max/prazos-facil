// 0.9.0 (docs/spec/0.9.0.md), no navegador de verdade: Comece por aqui (CA-1 a CA-5), faixa de avisos (CA-6 a CA-10), item de menu (CA-11), confirmação com prévia (CA-12, CA-13) e lista de cartões (CA-14).
// 160, 195, 320, 390 e 1280 px, claro e escuro; peças montadas direto no <main> (é onde um app as põe), com texto de 120 letras sem espaço.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servirHospedeira as servir, abrirNavegador } from "./ajuda.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const LONGO = "x".repeat(120);
async function abrir(largura, tema = "claro", altura = 800) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: 1 });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problemas.push("console: " + m.text()); });
  if (tema === "escuro") await pagina.addInitScript(() => localStorage.setItem("familia:tema", "escuro"));
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  return { contexto, pagina, problemas };
}
// Medidas comuns, dentro da página: caixa (rolagem do próprio elemento), texto fora da caixa, contraste do texto e altura dos controles.
const MEDIDAS = () => {
  const luz = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v = +v / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b + 0; };
  const fundoDe = (e) => { for (; e; e = e.parentElement) { const c = getComputedStyle(e).backgroundColor; const a = c.match(/[\d.]+/g); if (a && (a.length < 4 || +a[3] > 0.9)) return c; } return "rgb(255, 255, 255)"; };
  const razao = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
  window.__medir = (el) => {
    const caixa = el.getBoundingClientRect(), faixa = document.createRange();
    const rolaSozinho = (n) => { for (let e = n.parentElement; e && e !== el.parentElement; e = e.parentElement) { const o = getComputedStyle(e).overflowX; if ((o === "auto" || o === "scroll") && e.scrollWidth > e.clientWidth) return true; } return false; };
    const fora = [], contrastes = [];
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n; (n = walker.nextNode());) {
      if (!n.textContent.trim() || n.parentElement.closest("[hidden]")) continue;
      faixa.selectNodeContents(n);
      for (const r of faixa.getClientRects()) if (r.width > 0 && (r.right > caixa.right + 0.5 || r.left < caixa.left - 0.5) && !rolaSozinho(n)) fora.push(n.textContent.trim().slice(0, 20));
      const p = n.parentElement;
      contrastes.push([n.textContent.trim().slice(0, 20), razao(getComputedStyle(p).color, fundoDe(p))]);
    }
    const controles = [...el.querySelectorAll("a[href], button")].filter((c) => !c.closest("[hidden]")).map((c) => c.getBoundingClientRect().height);
    return { proprio: el.scrollWidth <= el.clientWidth, fora: [...new Set(fora)], menorContraste: contrastes.length ? Math.min(...contrastes.map((c) => c[1])) : 99, piorContraste: contrastes.sort((a, b) => a[1] - b[1])[0], menorControle: controles.length ? Math.min(...controles) : 99, paginaOk: document.documentElement.scrollWidth <= Math.max(innerWidth, window.__larguraInicial || 0), esquerda: caixa.left, direita: caixa.right };
  };
  window.__larguraInicial = document.documentElement.scrollWidth;
  window.__no = (el) => { const app = document.getElementById("app"); app.insertBefore(el, app.querySelector("h1").nextSibling); return el; };
};

// ---------------- 1. Comece por aqui ----------------
const PASSOS = (longo) => [
  { titulo: longo || "Dados do app", texto: longo || "Nome e contato.", feito: true, links: [{ href: "#t-backup", texto: longo || "Abrir dados" }] },
  { titulo: "Planos", texto: "Ex.: mensal.", feito: false, links: [{ href: "#t-itens", texto: "Cadastrar planos" }, { href: "#t-aparencia", texto: "Importar" }] },
  { titulo: "Equipe", links: [{ href: "#t-padrao", texto: "Convidar" }] }
];

for (const largura of [160, 195, 320, 390, 1280]) for (const tema of ["claro", "escuro"]) {
  test(`CA-1 a CA-5, CA-11, CA-14 [${largura} px/${tema}] as peças cabem, têm controles de 44 px e contraste 4,5:1 com texto de 120 letras sem espaço`, async () => {
    const { contexto, pagina, problemas } = await abrir(largura, tema);
    try {
      await pagina.evaluate(MEDIDAS);
      const r = await pagina.evaluate(([longo, passos]) => {
        const out = {};
        const c = window.__no(ComecePorAqui.montar({ id: "m1", passos }).elemento);
        out.comece = window.__medir(c);
        const f = FaixaAvisos.montar({ id: "m2", ler: () => [{ id: 1, nome: longo, texto: longo, href: "#t-backup" }, { id: 2, nome: "Rex", texto: "Chega às 14h", href: "#t-itens" }], marcarVisto: () => {} });
        window.__no(f.elemento); f.atualizar(true);
        out.faixaEl = f.elemento;
        const m = document.createElement("ul"); m.className = "menu-lista";
        m.append(ItemMenu.montar({ href: "#t-backup", titulo: longo, dica: longo }), ItemMenu.montar({ href: "#t-itens", titulo: "Backup", dica: "Guarde uma cópia dos dados" }), ItemMenu.montar({ href: "#t-itens", titulo: "Só título" }));
        window.__no(m); out.menu = window.__medir(m);
        const l = document.createElement("ul"); l.className = "lista";
        const cartao = (titulo, valor, campos) => { const li = document.createElement("li"); li.className = "item v-cartao";
          const topo = document.createElement("div"); topo.className = "cartao-topo";
          const a = document.createElement("p"); a.className = "cartao-titulo"; a.textContent = titulo; const b = document.createElement("p"); b.className = "cartao-num"; b.textContent = valor; topo.append(a, b);
          const dl = document.createElement("dl"); dl.className = "cartao-campos";
          for (const [k, v, num] of campos) { const d = document.createElement("div"); const dt = document.createElement("dt"); dt.textContent = k; const dd = document.createElement("dd"); dd.textContent = v; if (num) dd.className = "cartao-num"; d.append(dt, dd); dl.append(d); }
          li.append(topo, dl); return li; };
        l.append(cartao("24/12/2026", "R$ 12.345.678,90", [["Serviço", longo], ["Data", "25/12/2026", true]]), cartao(longo, "R$ 5,00", [["Serviço", "Banho"], ["Vence", "31/12/2026", true]]));
        window.__no(l); out.cartoes = window.__medir(l);
        out.cartaoNum = [...l.querySelectorAll(".cartao-num")].map((e) => { const rg = document.createRange(); rg.selectNodeContents(e); return { texto: e.textContent, linhas: new Set([...rg.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size }; });
        return out;
      }, [LONGO, PASSOS(LONGO)]);
      const faixa = await pagina.evaluate(() => window.__medir(document.querySelector('[aria-labelledby="faixa-t-m2"]')));
      for (const [nome, m] of [["comece", r.comece], ["faixa", faixa], ["menu", r.menu], ["cartões", r.cartoes]]) {
        assert.ok(m.proprio, `${nome}: rola para o lado`);
        assert.deepEqual(m.fora, [], `${nome}: texto fora da caixa`);
        assert.ok(m.menorContraste >= 4.5, `${nome}: contraste ${m.menorContraste} em ${JSON.stringify(m.piorContraste)}`);
        assert.ok(m.menorControle >= 43.5, `${nome}: controle de ${m.menorControle}px`);
        assert.ok(m.paginaOk, `${nome}: a página rola para o lado`);
      }
      for (const n of r.cartaoNum) assert.equal(n.linhas, 1, `"${n.texto}" quebrou em ${n.linhas} linhas`);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

test("CA-2, CA-3: Comece por aqui é uma lista numerada ligada ao título, com 'N de M passos feitos', o selo 'Feito' só no passo pronto (feito === true) e um link por entrada", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    const r = await pagina.evaluate((passos) => {
      const c = ComecePorAqui.montar({ id: "a1", passos }).elemento; document.getElementById("app").append(c);
      const h = c.querySelector("h2");
      return { tag: c.tagName, rotulo: c.getAttribute("aria-labelledby"), hid: h.id, titulo: h.textContent, ol: c.querySelectorAll("ol > li").length, estilo: getComputedStyle(c.querySelector("ol")).listStyleType,
        progresso: c.querySelector(".comece-progresso").textContent, selos: [...c.querySelectorAll(".selo")].map((s) => s.textContent + "/" + s.closest("li").querySelector(".comece-passo-titulo").textContent),
        links: [...c.querySelectorAll("a")].map((a) => a.getAttribute("href") + "|" + a.textContent + "|" + a.className + "|" + getComputedStyle(a).textDecorationLine), vivo: c.querySelectorAll("[aria-live],[role=status],[role=alert]").length };
    }, PASSOS());
    assert.deepEqual([r.tag, r.rotulo, r.hid, r.titulo, r.ol, r.estilo], ["SECTION", "comece-t-a1", "comece-t-a1", "Comece por aqui", 3, "decimal"]);
    assert.equal(r.progresso, "1 de 3 passos feitos");
    assert.deepEqual(r.selos, ["Feito/Dados do app"]);
    assert.deepEqual(r.links, ["#t-backup|Abrir dados|btn sm|none", "#t-itens|Cadastrar planos|btn sm|none", "#t-aparencia|Importar|btn sm|none", "#t-padrao|Convidar|btn sm|none"]);
    assert.equal(r.vivo, 0, "lista parada: sem região viva");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-4: some quando a lista é vazia, não é lista ou tudo está feito; volta quando aparece um passo por fazer; só feito === true vale", async () => {
  const { contexto, pagina } = await abrir(390);
  try {
    const r = await pagina.evaluate(() => {
      const ok = (p) => ({ titulo: "A", feito: p });
      const c = ComecePorAqui.montar({ id: "b1", passos: [] }); document.getElementById("app").append(c.elemento);
      const fila = [];
      const ver = (rotulo) => fila.push(rotulo + ":" + c.elemento.hidden);
      ver("vazio");
      for (const lixo of ["x", null, undefined, {}, 5]) { c.atualizar([ok(false)]); c.atualizar(lixo); ver("lixo"); }
      c.atualizar([ok(true), ok(true)]); ver("todos");
      c.atualizar([ok(true), ok(false)]); ver("falta um");
      c.atualizar([ok("sim")]); ver("sim");
      c.atualizar([ok(1)]); ver("um");
      c.atualizar([ok(true)]); ver("true");
      c.atualizar([ok(true), ok(false)]); ver("volta");
      return { fila, selos: c.elemento.querySelectorAll(".selo").length };
    });
    assert.deepEqual(r.fila, ["vazio:true", "lixo:true", "lixo:true", "lixo:true", "lixo:true", "lixo:true", "todos:true", "falta um:false", "sim:false", "um:false", "true:true", "volta:false"]);
    assert.equal(r.selos, 1);
  } finally { await contexto.close(); }
});

test("CA-1, CA-5: id inválido lança RangeError; título, texto e link do usuário entram como texto; javascript: não vira link; passo sem título e entrada torta são ignorados", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    const r = await pagina.evaluate(() => {
      const erro = (id) => { try { ComecePorAqui.montar({ id, passos: [] }); return "passou"; } catch (e) { return e.name + ":" + e.message; } };
      const ruim = '<img src=x onerror="window.__xss=1">';
      const c = ComecePorAqui.montar({ id: "c1", passos: [{ titulo: ruim, texto: ruim, links: [{ href: "javascript:window.__xss=2", texto: ruim }, { href: " \tjava\nscript:window.__xss=3", texto: "b" }, { href: 5, texto: "c" }, null, "x", { href: "#ok" }] }, null, 7, "x", { texto: "sem título" }, { titulo: "" }] }).elemento;
      document.getElementById("app").append(c);
      const erroFaixa = (id) => { try { FaixaAvisos.montar({ id, ler: () => [], marcarVisto: () => {} }); return "passou"; } catch (e) { return e.name + ":" + e.message; } };
      return { errosFaixa: ["", "A", "a b", "a".repeat(41), "a_b", undefined, 5].map(erroFaixa), erros: ["", "A", "a b", "a".repeat(41), "a_b", undefined, 5].map(erro), imgs: c.querySelectorAll("img").length, titulos: [...c.querySelectorAll(".comece-passo-titulo")].map((e) => e.textContent), passos: c.querySelectorAll("li").length,
        hrefs: [...c.querySelectorAll("a")].map((a) => a.getAttribute("href")), links: c.querySelectorAll("a").length, xss: window.__xss || 0, progresso: c.querySelector(".comece-progresso").textContent };
    });
    assert.deepEqual(r.erros, Array(7).fill("RangeError:comece-por-aqui:id-invalido"));
    assert.deepEqual(r.errosFaixa, Array(7).fill("RangeError:faixa-avisos:id-invalido"));
    assert.deepEqual([r.imgs, r.xss, r.passos, r.links], [0, 0, 1, 0]);
    assert.deepEqual(r.titulos, ['<img src=x onerror="window.__xss=1">']);
    assert.ok(r.hrefs.every((h) => !h || !/script/i.test(h)), JSON.stringify(r.hrefs));
    assert.equal(r.progresso, "0 de 1 passos feitos");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-5: atualizar com a mesma lista não mexe no DOM (o foco no link continua) e com lista nova troca só o que mudou de lugar sem perder o foco no mesmo link", async () => {
  const { contexto, pagina } = await abrir(390);
  try {
    const r = await pagina.evaluate((passos) => {
      const c = ComecePorAqui.montar({ id: "d1", passos }); document.getElementById("app").append(c.elemento);
      const link = c.elemento.querySelectorAll("a")[1]; link.focus();
      let mudancas = 0; const o = new MutationObserver((l) => { mudancas += l.length; }); o.observe(c.elemento, { subtree: true, childList: true, characterData: true, attributes: true });
      c.atualizar(JSON.parse(JSON.stringify(passos)));
      return new Promise((ok) => setTimeout(() => { o.takeRecords(); const m1 = mudancas; c.atualizar(passos.map((p, i) => i === 2 ? { ...p, feito: true } : p)); setTimeout(() => ok({ semMudar: m1, mesmoNo: document.activeElement === link, foco: document.activeElement.textContent, selos: c.elemento.querySelectorAll(".selo").length }), 30); }, 30));
    }, PASSOS());
    assert.equal(r.semMudar, 0, "lista igual reescreveu o DOM");
    assert.equal(r.selos, 2);
    assert.equal(r.foco, "Cadastrar planos", "o foco devia ficar no mesmo link");
  } finally { await contexto.close(); }
});

// ---------------- 2. Faixa de avisos ----------------
const montarFaixa = (p, opcoes = "{}") => p.evaluate((o) => {
  window.__chamadas = { ler: 0, visto: [] }; window.__avisos = [{ id: "a", nome: "Rex", texto: "Chega às 14h", href: "#t-backup" }, { id: "b", nome: "Mel", texto: "Mensagem nova" }];
  const f = FaixaAvisos.montar({ id: "f1", ler: () => { window.__chamadas.ler++; return window.__lerLento ? window.__lerLento() : window.__avisos.slice(); }, marcarVisto: (a) => { window.__chamadas.visto.push(a.id); return window.__marcar ? window.__marcar(a) : undefined; }, haNovidade: () => window.__novidade });
  document.getElementById("app").insertBefore(f.elemento, document.querySelector("#app h1").nextSibling); window.__faixa = f; return f.atualizar(true);
}, opcoes);

test("CA-6, CA-7, CA-10: a faixa mostra o título no singular e no plural, 'Marcar como visto' (cheio, ação principal desde a 0.9.1) e 'Ler e responder' (sem preenchimento) com o nome do item; sem href não há 'Ler e responder'; item sem id ou nome é ignorado", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    await montarFaixa(pagina);
    const ler = async () => pagina.evaluate(() => { const e = document.querySelector("[aria-labelledby=\"faixa-t-f1\"]"); return { oculta: e.hidden, titulo: e.querySelector("h2").textContent, tabindex: e.querySelector("h2").getAttribute("tabindex"), rotulo: e.getAttribute("aria-labelledby") === e.querySelector("h2").id,
      itens: [...e.querySelectorAll("li")].map((li) => ({ nome: li.querySelector(".faixa-nome").textContent, texto: li.querySelector(".faixa-texto")?.textContent ?? null, botoes: [...li.querySelectorAll("button, a")].map((b) => [b.tagName, b.textContent, b.getAttribute("aria-label"), b.getAttribute("href"), b.className, getComputedStyle(b).backgroundColor]) })) }; });
    const r = await ler();
    assert.deepEqual([r.oculta, r.titulo, r.tabindex, r.rotulo], [false, "2 avisos novos", "-1", true]);
    assert.deepEqual(r.itens[0], { nome: "Rex", texto: "Chega às 14h", botoes: [["BUTTON", "Marcar como visto", "Marcar como visto: Rex", null, "btn primario sm", "rgb(71, 101, 11)"], ["A", "Ler e responder", "Ler e responder: Rex", "#t-backup", "btn sm", "rgba(0, 0, 0, 0)"]] });
    assert.deepEqual(r.itens[1].botoes.map((b) => b[1]), ["Marcar como visto"], "sem href não há Ler e responder");
    await pagina.evaluate(() => { window.__avisos = [{ id: "a", nome: "Rex" }, { id: "", nome: "sem id" }, { nome: "sem id 2" }, { id: "c" }, { id: "d", nome: "" }, null, "x", { id: 0, nome: "zero" }]; return window.__faixa.atualizar(true); });
    const s = await ler();
    assert.deepEqual(s.itens.map((i) => i.nome), ["Rex", "zero"]);
    assert.equal(s.titulo, "2 avisos novos");
    await pagina.evaluate(() => { window.__avisos = [{ id: "a", nome: "Rex" }]; return window.__faixa.atualizar(true); });
    assert.equal((await ler()).titulo, "1 aviso novo");
    const ruim = await pagina.evaluate(() => { window.__avisos = [{ id: "x", nome: '<img src=x onerror="window.__xss=1">', texto: "<b>t</b>" }, { id: "y", nome: "Mel" }]; return window.__faixa.atualizar(true).then(() => { const e = document.querySelector('[aria-labelledby="faixa-t-f1"]'); return { imgs: e.querySelectorAll("img, b").length, nome: e.querySelector(".faixa-nome").textContent, xss: window.__xss || 0 }; }); });
    assert.deepEqual(ruim, { imgs: 0, nome: '<img src=x onerror="window.__xss=1">', xss: 0 });
    const foco = await pagina.evaluate(async () => { const b = document.querySelectorAll('[aria-labelledby="faixa-t-f1"] button')[1]; b.focus(); await window.__faixa.atualizar(true); return document.activeElement === b; });
    assert.ok(foco, "a mesma lista não reescreve a faixa: o foco no botão fica");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-8: marcar como visto tira o aviso, leva o foco ao título e fala 'Aviso marcado como visto.'; o último aviso esconde a faixa e o foco vai para o h1", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    await montarFaixa(pagina);
    await pagina.evaluate(() => { window.__marcar = (a) => { window.__avisos = window.__avisos.filter((x) => x.id !== a.id); }; });
    await pagina.getByRole("button", { name: "Marcar como visto: Rex" }).click();
    await pagina.waitForFunction(() => document.querySelectorAll("[aria-labelledby=\"faixa-t-f1\"] li").length === 1);
    const r = await pagina.evaluate(() => ({ foco: document.activeElement.tagName + ":" + document.activeElement.textContent, chamadas: window.__chamadas.visto, oculta: document.querySelector("[aria-labelledby=\"faixa-t-f1\"]").hidden }));
    assert.deepEqual(r, { foco: "H2:1 aviso novo", chamadas: ["a"], oculta: false });
    await pagina.waitForFunction(() => document.getElementById("aviso-falado").textContent === "Aviso marcado como visto.", null, { timeout: 3000 });
    await pagina.getByRole("button", { name: "Marcar como visto: Mel" }).click();
    await pagina.waitForFunction(() => document.querySelector("[aria-labelledby=\"faixa-t-f1\"]").hidden);
    const f = await pagina.evaluate(() => ({ foco: document.activeElement.tagName, chamadas: window.__chamadas.visto }));
    assert.deepEqual(f, { foco: "H1", chamadas: ["a", "b"] });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-8: se marcarVisto falha o aviso fica, o botão volta e tem o foco, e a mensagem de erro (role=alert) aparece junto da faixa; nada é falado como sucesso", async () => {
  const { contexto, pagina } = await abrir(390);
  try {
    await montarFaixa(pagina);
    await pagina.evaluate(() => { window.__marcar = () => { document.activeElement.blur(); return Promise.reject(new Error("rede")); }; });   // o foco se perde (botão desligado), como em outros navegadores
    await pagina.getByRole("button", { name: "Marcar como visto: Rex" }).click();
    await pagina.waitForFunction(() => document.querySelector("[aria-labelledby=\"faixa-t-f1\"] .erro").textContent !== "");
    const r = await pagina.evaluate(() => { const e = document.querySelector("[aria-labelledby=\"faixa-t-f1\"]"); const b = e.querySelector("button"); return { itens: e.querySelectorAll("li").length, erro: e.querySelector(".erro").textContent, papel: e.querySelector(".erro").getAttribute("role"), desligado: b.disabled, foco: document.activeElement === b, falado: document.getElementById("aviso-falado").textContent }; });
    assert.deepEqual(r, { itens: 2, erro: "Não foi possível marcar como visto. Tente de novo.", papel: "alert", desligado: false, foco: true, falado: "" });
    await pagina.evaluate(() => { window.__marcar = undefined; });
    await pagina.getByRole("button", { name: "Marcar como visto: Rex" }).click();
    await pagina.waitForFunction(() => document.querySelectorAll("[aria-labelledby=\"faixa-t-f1\"] li").length === 1);
    assert.equal(await pagina.evaluate(() => document.querySelector("[aria-labelledby=\"faixa-t-f1\"] .erro").textContent), "", "o erro some depois que dá certo");
  } finally { await contexto.close(); }
});

test("CA-9: só relê quando há o que mostrar (faixa vazia + haNovidade falso não chama ler; haNovidade verdadeiro chama; faixa aberta sempre chama; atualizar(true) sempre chama); falha ao ler mantém a tela", async () => {
  const { contexto, pagina } = await abrir(390);
  try {
    await pagina.evaluate(() => { window.__avisos = []; });
    await montarFaixa(pagina);
    await pagina.evaluate(() => { window.__avisos = []; return window.__faixa.atualizar(true); });
    const chamar = (novidade, forcar) => pagina.evaluate(async ([n, f]) => { window.__novidade = n; const antes = window.__chamadas.ler; await window.__faixa.atualizar(f); return window.__chamadas.ler - antes; }, [novidade, forcar]);
    assert.equal(await chamar(false, false), 0, "vazia e sem novidade: não lê");
    assert.equal(await chamar(0, undefined), 0);
    assert.equal(await chamar(true, false), 1, "com novidade: lê");
    assert.equal(await chamar(false, true), 1, "forçado: lê");
    await pagina.evaluate(() => { window.__avisos = [{ id: "z", nome: "Zé" }]; return window.__faixa.atualizar(true); });
    assert.equal(await chamar(false, false), 1, "faixa aberta: lê sempre, para poder tirar o que foi visto");
    await pagina.evaluate(() => { window.__lerLento = () => { throw new Error("rede"); }; });
    await chamar(true, false); await pagina.evaluate(() => window.__faixa.atualizar(true));
    assert.equal(await pagina.evaluate(() => document.querySelectorAll("[aria-labelledby=\"faixa-t-f1\"] li").length), 1, "falha ao ler mantém o que está na tela");
    await pagina.evaluate(() => { window.__lerLento = undefined; delete window.__novidade; });
    const sem = await pagina.evaluate(async () => { const f = FaixaAvisos.montar({ id: "f2", ler: () => { window.__chamadas.ler++; return []; }, marcarVisto: () => {} }); const antes = window.__chamadas.ler; await f.atualizar(); return window.__chamadas.ler - antes; });
    assert.equal(sem, 1, "sem haNovidade lê sempre");
  } finally { await contexto.close(); }
});

test("CA-9: resposta velha não vence a nova, e leitura em andamento não traz de volta o aviso que acabou de ser marcado", async () => {
  const { contexto, pagina } = await abrir(390);
  try {
    await montarFaixa(pagina);
    const r = await pagina.evaluate(async () => {
      let solta; const lenta = new Promise((ok) => { solta = ok; });
      window.__lerLento = () => lenta;                                   // 1ª leitura (velha) fica pendurada
      const velha = window.__faixa.atualizar(true);
      window.__lerLento = () => [{ id: "n", nome: "Nova" }];
      await window.__faixa.atualizar(true);                              // 2ª leitura (nova) termina primeiro
      solta([{ id: "a", nome: "Rex" }, { id: "b", nome: "Mel" }]);
      await velha;
      const depoisDaVelha = [...document.querySelectorAll("[aria-labelledby=\"faixa-t-f1\"] .faixa-nome")].map((e) => e.textContent);
      window.__lerLento = undefined; window.__avisos = [{ id: "a", nome: "Rex" }, { id: "b", nome: "Mel" }]; await window.__faixa.atualizar(true);
      let solta2; const lenta2 = new Promise((ok) => { solta2 = ok; });
      window.__lerLento = () => lenta2;
      const emAndamento = window.__faixa.atualizar(true);                // leitura em andamento, ainda com Rex
      document.querySelector('[aria-labelledby=\"faixa-t-f1\"] button').click();   // marca Rex como visto
      await new Promise((ok) => setTimeout(ok, 50));
      solta2([{ id: "a", nome: "Rex" }, { id: "b", nome: "Mel" }]);
      await emAndamento;
      return { depoisDaVelha, final: [...document.querySelectorAll("[aria-labelledby=\"faixa-t-f1\"] .faixa-nome")].map((e) => e.textContent) };
    });
    assert.deepEqual(r.depoisDaVelha, ["Nova"]);
    assert.deepEqual(r.final, ["Mel"]);
  } finally { await contexto.close(); }
});

test("CA-10: aviso que chega depois da primeira leitura é falado no singular e no plural; a primeira leitura e o que já estava na tela não são falados", async () => {
  const { contexto, pagina } = await abrir(390);
  try {
    await montarFaixa(pagina);
    const falado = () => pagina.evaluate(() => document.getElementById("aviso-falado").textContent);
    await pagina.waitForTimeout(300);
    assert.equal(await falado(), "", "primeira leitura em silêncio");
    await pagina.evaluate(() => { window.__avisos.push({ id: "c", nome: "Bia" }); return window.__faixa.atualizar(true); });
    await pagina.waitForFunction(() => document.getElementById("aviso-falado").textContent === "Chegou 1 aviso novo.", null, { timeout: 3000 });
    await pagina.evaluate(() => { window.__avisos.push({ id: "d", nome: "Leo" }, { id: "e", nome: "Ana" }); return window.__faixa.atualizar(true); });
    await pagina.waitForFunction(() => document.getElementById("aviso-falado").textContent === "Chegaram 2 avisos novos.", null, { timeout: 3000 });
    await pagina.evaluate(() => { document.getElementById("aviso-falado").textContent = ""; return window.__faixa.atualizar(true); });
    await pagina.waitForTimeout(400);
    assert.equal(await falado(), "", "mesma lista: nada novo para falar");
  } finally { await contexto.close(); }
});

// ---------------- 3. Item de menu ----------------
test("CA-11: o item de menu é um link de duas linhas (título e dica em cinza), sem dica não tem a segunda linha, sem href (ou href que não é texto) lança RangeError, endereço recusado descarta o item (0.9.1) e o texto do usuário entra como texto", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    const r = await pagina.evaluate(() => {
      const ul = document.createElement("ul"); ul.className = "menu-lista"; document.getElementById("app").append(ul);
      const ruim = '<img src=x onerror="window.__xss=1">';
      ul.append(ItemMenu.montar({ href: "#t-backup", titulo: "Backup", dica: "Guarde uma cópia" }), ItemMenu.montar({ href: "#t-itens", titulo: ruim, dica: ruim }), ItemMenu.montar({ href: "#t-itens", titulo: "Só título" }));
      const erro = (o) => { try { ItemMenu.montar(o); return "passou"; } catch (e) { return e.name + ":" + e.message; } };
      const a = ul.querySelector("a"), t = a.querySelector(".item-menu-titulo"), d = a.querySelector(".item-menu-dica");
      return { tag: ul.firstChild.tagName, href: a.getAttribute("href"), classe: a.className, titulo: t.textContent, dica: d.textContent, pesoTitulo: getComputedStyle(t).fontWeight, corDica: getComputedStyle(d).color, corMuted: getComputedStyle(document.documentElement).getPropertyValue("--muted").trim(), altura: a.getBoundingClientRect().height, alturas: [...ul.querySelectorAll(".item-menu")].map((x) => x.getBoundingClientRect().height),
        imgs: ul.querySelectorAll("img").length, titulos: [...ul.querySelectorAll(".item-menu-titulo")].map((e) => e.textContent), dicas: ul.querySelectorAll(".item-menu-dica").length, linhas: [...ul.children].map((li) => li.querySelectorAll(".item-menu > span").length),
        erros: [{ titulo: "x" }, { href: 5, titulo: "x" }, { href: "", titulo: "x" }, undefined, { href: "javascript:alert(1)", titulo: "x" }, { href: "#a" }, { href: "#a", titulo: " " }].map(erro) };
    });
    assert.deepEqual([r.tag, r.href, r.classe, r.titulo, r.dica, r.pesoTitulo], ["LI", "#t-backup", "item-menu", "Backup", "Guarde uma cópia", "700"]);
    assert.ok(r.altura >= 44 && r.alturas.every((h) => h >= 43.5), "altura " + r.alturas);
    assert.equal(r.corDica, "rgb(86, 106, 96)", "a dica usa o token --muted (" + r.corMuted + ")");
    assert.deepEqual([r.imgs, r.titulos[1], r.dicas, r.linhas], [0, '<img src=x onerror="window.__xss=1">', 2, [2, 2, 1]]);
    assert.deepEqual(r.erros, ["RangeError:item-menu:href-invalido", "RangeError:item-menu:href-invalido", "passou", "RangeError:item-menu:href-invalido", "passou", "RangeError:item-menu:titulo-invalido", "RangeError:item-menu:titulo-invalido"]);   // 0.9.1: "" e javascript: descartam o item, sem lançar
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

// ---------------- 4. Confirmação com prévia ----------------
test("CA-12, CA-13: confirmação com prévia: mostra a frase 'até N', o foco começa em Cancelar, o botão de confirmar usa o rótulo do app e não é perigo, Esc cancela e confirmar roda uma vez só", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    await pagina.evaluate(() => {
      window.__gerou = 0; window.__aoGerar = 0;
      const b = document.createElement("button"); b.type = "button"; b.id = "gerar"; b.className = "btn"; b.textContent = "Gerar"; document.getElementById("app").append(b);
      Apagar.ligar({ botao: b, descrever: () => Previa.texto({ ate: 5, destaque: 2 }), apagar: () => { window.__gerou++; return new Promise((ok) => setTimeout(ok, 100)); }, aoApagar: () => { window.__aoGerar++; }, rotulo: "Gerar agora", neutro: true });
    });
    await pagina.click("#gerar");
    await pagina.waitForSelector(".banner[id^=\"apagar-aviso-\"]");
    const r = await pagina.evaluate(() => { const a = document.querySelector(".banner[id^=\"apagar-aviso-\"]"); const [cancelar, vez] = a.querySelectorAll(".acoes .btn"); return { texto: a.querySelector("p").textContent, foco: document.activeElement === cancelar, cancelar: cancelar.textContent, vez: vez.textContent, perigo: vez.classList.contains("perigo"), alvo: Math.min(cancelar.getBoundingClientRect().height, vez.getBoundingClientRect().height), papel: a.getAttribute("role") }; });
    assert.deepEqual(r, { texto: "Vão afetar até 5 itens. 2 deles já passaram do prazo.", foco: true, cancelar: "Cancelar", vez: "Gerar agora", perigo: false, alvo: r.alvo, papel: "alert" });
    assert.ok(r.alvo >= 44, "alvo " + r.alvo);
    await pagina.keyboard.press("Escape");
    await pagina.waitForSelector(".banner[id^=\"apagar-aviso-\"]", { state: "detached" });
    assert.equal(await pagina.evaluate(() => window.__gerou), 0, "Esc não gera nada");
    await pagina.click("#gerar");
    await pagina.waitForSelector(".banner[id^=\"apagar-aviso-\"]");
    await pagina.click("[id^=\"apagar-de-vez-\"]", { clickCount: 2 });
    await pagina.waitForFunction(() => window.__aoGerar === 1);
    assert.deepEqual(await pagina.evaluate(() => [window.__gerou, window.__aoGerar]), [1, 1]);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-13: sem as opções novas o Apagar não muda: 'Apagar de vez' em perigo, foco em Cancelar", async () => {
  const { contexto, pagina } = await abrir(390);
  try {
    await pagina.evaluate(() => { const b = document.createElement("button"); b.type = "button"; b.id = "apg"; b.className = "btn"; b.textContent = "Apagar"; document.getElementById("app").append(b); Apagar.ligar({ botao: b, descrever: () => "Vai apagar X.", apagar: () => {} }); });
    await pagina.click("#apg"); await pagina.waitForSelector(".banner[id^=\"apagar-aviso-\"]");
    const r = await pagina.evaluate(() => { const [c, v] = document.querySelectorAll(".banner[id^=\"apagar-aviso-\"] .acoes .btn"); return [document.activeElement === c, v.textContent, v.className]; });
    assert.deepEqual(r, [true, "Apagar de vez", "btn perigo"]);
  } finally { await contexto.close(); }
});

// ---------------- demonstração ----------------
for (const largura of [320, 390, 1280]) for (const tema of ["claro", "escuro"]) {
  test(`demonstração [${largura} px/${tema}]: as cinco peças aparecem, sem rolagem lateral e sem erro de console`, async () => {
    const { contexto, pagina, problemas } = await abrir(largura, tema);
    try {
      const r = await pagina.evaluate(() => { const d = document.getElementById("app"); return { comece: !!d.querySelector(".comece:not([hidden])"), faixa: !!d.querySelector(".faixa-avisos:not([hidden]) button"), menu: d.querySelectorAll(".item-menu-dica").length, resumoPrimeiro: document.getElementById("demo-agenda").firstElementChild.classList.contains("resumo"), previa: !!d.querySelector("button#demo-gerar"), cartoes: d.querySelectorAll(".cartao-campos").length, pagina: document.documentElement.scrollWidth <= innerWidth }; });
      assert.deepEqual([r.comece, r.faixa, r.previa, r.pagina, r.resumoPrimeiro], [true, true, true, true, true]);
      assert.ok(r.menu >= 2 && r.cartoes >= 2, JSON.stringify(r));
      await pagina.click("#demo-gerar");
      await pagina.waitForSelector("#demo-agenda .banner");
      assert.match(await pagina.locator("#demo-agenda .banner p").first().innerText(), /até/);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}
