// 0.9.1 (docs/spec/0.9.1.md), no navegador de verdade: achados do ataque (M1, M2, m1, m2, m4, m5, m8, m12) e da revisão visual (1 a 9) da 0.9.0.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servirHospedeira as servir, abrirNavegador } from "./ajuda.mjs";
import { ACEITOS, RECUSADOS } from "../apoio/enderecos.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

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
const esperar = (p, ms) => p.evaluate((m) => new Promise((f) => setTimeout(f, m)), ms);
// Monta uma faixa nova no topo do <main> e a deixa em window.__f; a lista e as chamadas ficam em window.__lista e window.__marc. modo: "tirar" (marcar tira da lista), "nunca" (nunca responde) ou nada.
const FAIXA = ({ lista, modo }) => {
  window.__lista = lista; window.__marc = [];
  const f = FaixaAvisos.montar({ id: "t91", ler: () => window.__lista.slice(), marcarVisto: (a) => { window.__marc.push(a.id); if (modo === "nunca") return new Promise(() => {}); if (modo === "tirar") window.__lista = window.__lista.filter((x) => x.id !== a.id); } });
  document.getElementById("app").prepend(f.elemento); window.__f = f;
  return f.atualizar(true);
};
const SEL = '[aria-labelledby="faixa-t-t91"]';

test("M1: marcarVisto em andamento: o aviso redesenhado continua com o botão desligado e o clique repetido não chama de novo", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    const r = await pagina.evaluate(async () => {
      const esp = (ms) => new Promise((x) => setTimeout(x, ms)); let chamadas = 0, soltar;
      window.__lista = [{ id: "a", nome: "A" }];
      const f = FaixaAvisos.montar({ id: "t91", ler: () => window.__lista.slice(), marcarVisto: () => { chamadas++; return new Promise((ok) => { soltar = ok; }); } });
      document.getElementById("app").prepend(f.elemento); await f.atualizar(true);
      f.elemento.querySelector("button").click(); await esp(10);
      window.__lista = [{ id: "a", nome: "A" }, { id: "z", nome: "Z" }]; await f.atualizar(true);   // chega aviso novo: a lista é redesenhada
      const b = f.elemento.querySelector("button"); const desligado = b.disabled; b.click(); b.click(); await esp(10);
      const novo = f.elemento.querySelectorAll("button")[1].disabled;
      soltar(); await esp(30);
      return { desligado, novo, chamadas, restam: [...f.elemento.querySelectorAll(".faixa-nome")].map((x) => x.textContent) };
    });
    assert.deepEqual(r, { desligado: true, novo: false, chamadas: 1, restam: ["Z"] });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("M2: o foco da faixa acompanha o botão pelo id (aviso novo na frente não o tira de lá); se o aviso some o foco vai para o título e, se a faixa some, para o h1 (nunca para o body)", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    await pagina.evaluate(FAIXA, { lista: [{ id: "a", nome: "A", href: "#t-backup" }, { id: "b", nome: "B", href: "#t-backup" }] });
    const r = await pagina.evaluate(async () => {
      const o = {}; const nomeDoFoco = () => { const a = document.activeElement; return a.tagName + ":" + (a.getAttribute("aria-label") || a.textContent.slice(0, 20)); };
      document.querySelector("[aria-labelledby=\"faixa-t-t91\"]" + " li:nth-child(2) a").focus();
      window.__lista = [{ id: "n", nome: "N" }, { id: "a", nome: "A", href: "#t-backup" }, { id: "b", nome: "B", href: "#t-backup" }]; await window.__f.atualizar();
      o.novoNaFrente = nomeDoFoco();
      window.__lista = [{ id: "a", nome: "A", href: "#t-backup" }, { id: "b", nome: "B", href: "#t-backup" }]; await window.__f.atualizar();   // o aviso do foco sumiu? não: "b" continua
      o.removeOutro = nomeDoFoco();
      window.__lista = [{ id: "a", nome: "A", href: "#t-backup" }]; await window.__f.atualizar();   // "b" (com o foco) sumiu
      o.sumiu = nomeDoFoco();
      document.querySelector("[aria-labelledby=\"faixa-t-t91\"]" + " button").focus();
      window.__lista = []; await window.__f.atualizar();
      o.faixaSumiu = nomeDoFoco();
      return o;
    }).catch((e) => String(e));
    assert.ok(typeof r === "object", String(r));
    assert.deepEqual(r, { novoNaFrente: "A:Ler e responder: B", removeOutro: "A:Ler e responder: B", sumiu: "H2:1 aviso novo", faixaSumiu: "H1:Início" });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("M2: Comece por aqui acompanha o foco pelo passo (título e texto), vai para o título da peça se o passo some e para o h1 quando todos os passos ficam feitos", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    const r = await pagina.evaluate(() => {
      const o = {}; const host = document.getElementById("app"); const foco = () => { const a = document.activeElement; return a.tagName + ":" + a.textContent; };
      const P = (t, extra) => Object.assign({ titulo: t, links: [{ href: "#t-" + t, texto: "Ir " + t }] }, extra);
      const c = ComecePorAqui.montar({ id: "m2", passos: [P("A"), P("B"), P("C")] }); host.prepend(c.elemento);
      c.elemento.querySelectorAll("a")[2].focus();
      c.atualizar([P("B"), P("C")]); o.removeOPrimeiro = foco();     // o foco seguia a posição 2 (que viraria nada); agora segue o passo C
      c.atualizar([P("C", { feito: true }), P("D")]); o.apareceOutro = foco();
      c.atualizar([P("D"), P("E")]); o.passoSumiu = foco();            // C saiu: foco no título da peça
      const c2 = ComecePorAqui.montar({ id: "m3", passos: [P("Z")] }); host.prepend(c2.elemento);
      c2.elemento.querySelector("a").focus(); c2.atualizar([P("Z", { feito: true })]);
      o.todosFeitos = foco() + "|" + c2.elemento.hidden;
      return o;
    });
    assert.deepEqual(r, { removeOPrimeiro: "A:Ir C", apareceOutro: "A:Ir C", passoSumiu: "H2:Comece por aqui", todosFeitos: "H1:Início|true" });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("m1: id NaN, infinito, repetido (também 1 e '1') ou do tipo errado não entra; vale o primeiro", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    const r = await pagina.evaluate(async () => {
      window.__lista = [{ id: NaN, nome: "nan" }, { id: Infinity, nome: "inf" }, { id: -Infinity, nome: "-inf" }, { id: "1", nome: "um" }, { id: 1, nome: "um-num" }, { id: "1", nome: "um-de-novo" }, { id: 2, nome: "dois" }, { id: {}, nome: "obj" }, { id: true, nome: "bool" }];
      const f = FaixaAvisos.montar({ id: "t91", ler: () => window.__lista.slice(), marcarVisto() {} }); document.getElementById("app").prepend(f.elemento); await f.atualizar(true);
      return [...f.elemento.querySelectorAll(".faixa-nome")].map((x) => x.textContent);
    });
    assert.deepEqual(r, ["um", "dois"]);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("m2: haNovidade que lança vira promessa que resolve em falso (nunca lança na hora) e a faixa fica como estava", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    const r = await pagina.evaluate(async () => {
      const f = FaixaAvisos.montar({ id: "t91", haNovidade: () => { throw new Error("x"); }, ler: () => [{ id: 1, nome: "A" }], marcarVisto() {} });
      let v; try { v = f.atualizar(); } catch (e) { return "THROW síncrono " + e.message; }
      return { promessa: typeof v.then === "function", valor: await v, oculta: f.elemento.hidden };
    });
    assert.deepEqual(r, { promessa: true, valor: false, oculta: true });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("m4: o erro sai quando o aviso some; se o botão foi removido o foco vai para o título; erro numa faixa escondida é falado pelo alerta da peça", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    const r = await pagina.evaluate(async () => {
      const esp = (ms) => new Promise((x) => setTimeout(x, ms)); const o = {};
      // 1. erro e depois o aviso some por outra via: o erro sai junto
      let falha = true; window.__lista = [{ id: "a", nome: "A" }, { id: "b", nome: "B" }];
      const f = FaixaAvisos.montar({ id: "t91", ler: () => window.__lista.slice(), marcarVisto: () => { if (falha) throw new Error("x"); } }); document.getElementById("app").prepend(f.elemento); await f.atualizar(true);
      f.elemento.querySelectorAll("button")[0].click(); await esp(30);
      o.erroAntes = f.elemento.querySelector(".erro").textContent;
      window.__lista = [{ id: "b", nome: "B" }]; await f.atualizar(true);
      o.erroDepois = f.elemento.querySelector(".erro").textContent; f.elemento.remove();
      // 2. marcarVisto falha depois que o aviso (e o botão) sumiram numa releitura: sem erro solto, foco no título
      let rej; window.__lista = [{ id: "a", nome: "A" }, { id: "b", nome: "B" }];
      const g = FaixaAvisos.montar({ id: "t91", ler: () => window.__lista.slice(), marcarVisto: () => new Promise((_, no) => { rej = no; }) }); document.getElementById("app").prepend(g.elemento); await g.atualizar(true);
      const bt = g.elemento.querySelector("button"); bt.focus(); bt.click(); await esp(10);
      window.__lista = [{ id: "b", nome: "B" }]; await g.atualizar(true); rej(new Error("x")); await esp(30);
      o.removido = { erro: g.elemento.querySelector(".erro").textContent, foco: document.activeElement.tagName + ":" + document.activeElement.textContent }; g.elemento.remove();
      // 3. faixa dentro de algo escondido: o aviso falado urgente existe
      window.__lista = [{ id: "a", nome: "A" }];
      const h = FaixaAvisos.montar({ id: "t91", ler: () => window.__lista.slice(), marcarVisto: () => { throw new Error("x"); } });
      const fora = document.createElement("div"); fora.appendChild(h.elemento); document.getElementById("app").prepend(fora); await h.atualizar(true);
      fora.hidden = true; h.elemento.querySelector("button").click(); await esp(200);
      o.escondida = document.getElementById("alerta-falado").textContent; fora.remove();
      return o;
    });
    assert.deepEqual(r, { erroAntes: "Não foi possível marcar como visto. Tente de novo.", erroDepois: "", removido: { erro: "", foco: "H2:1 aviso novo" }, escondida: "Não foi possível marcar como visto. Tente de novo." });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("m4: marcarVisto que nunca responde não prende o botão: depois de 15 s volta com o aviso de erro", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    await pagina.clock.install();
    await pagina.evaluate(FAIXA, { lista: [{ id: "a", nome: "A" }], modo: "nunca" });
    await pagina.locator(SEL + " button").click();
    await pagina.clock.runFor(1000);
    assert.equal(await pagina.locator(SEL + " button").isDisabled(), true, "ainda esperando");
    await pagina.clock.runFor(15000);
    const r = await pagina.evaluate((s) => { const e = document.querySelector(s); return { desligado: e.querySelector("button").disabled, erro: e.querySelector(".erro").textContent, foco: document.activeElement === e.querySelector("button") }; }, SEL);
    assert.deepEqual(r, { desligado: false, erro: "Não foi possível marcar como visto. Tente de novo.", foco: true });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("m5, N14: só #, /, ./ e https:// viram link no Comece por aqui, na faixa (Ler e responder) e no item de menu; o resto é descartado e vazio não vira link para a própria página", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    const r = await pagina.evaluate(async ([aceitos, recusados]) => {
      const out = { aceitos: [], recusados: [] };
      const um = async (h) => {
        const c = ComecePorAqui.montar({ id: "h", passos: [{ titulo: "t", links: [{ href: h, texto: "x" }] }] });
        const f = FaixaAvisos.montar({ id: "h", ler: () => [{ id: 1, nome: "n", href: h }], marcarVisto() {} }); await f.atualizar(true);
        let im; try { const li = ItemMenu.montar({ href: h, titulo: "t" }); im = li.querySelector ? (li.querySelector("a") ? li.querySelector("a").getAttribute("href") : null) : null; } catch (e) { im = "THROW " + (typeof h === "string" ? "" : "tipo"); }
        const fa = f.elemento.querySelector("a[data-acao=ler]");
        return { comece: c.elemento.querySelector("a") ? c.elemento.querySelector("a").getAttribute("href") : null, faixa: fa ? fa.getAttribute("href") : null, menu: im };
      };
      for (const h of aceitos) out.aceitos.push(await um(h));
      for (const h of recusados) out.recusados.push(await um(h));
      return out;
    }, [ACEITOS, RECUSADOS]);
    ACEITOS.forEach((h, i) => assert.deepEqual(r.aceitos[i], { comece: h, faixa: h, menu: h }, JSON.stringify(h)));
    RECUSADOS.forEach((h, i) => {
      const x = r.recusados[i];
      assert.deepEqual([x.comece, x.faixa], [null, null], JSON.stringify(h));
      if (typeof h === "string") assert.equal(x.menu, null, "item de menu descarta, não lança: " + JSON.stringify(h));
      else assert.match(String(x.menu), /^THROW/, "href que não é texto continua sendo erro de quem monta");
    });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("m5: ItemMenu com endereço recusado devolve um fragmento vazio que cabe em appendChild (o menu segue montado)", async () => {
  const { contexto, pagina } = await abrir(390);
  try {
    const r = await pagina.evaluate(() => { const ul = document.createElement("ul"); ul.appendChild(ItemMenu.montar({ href: "", titulo: "x" })); ul.appendChild(ItemMenu.montar({ href: "#a", titulo: "Ok" })); return ul.children.length + ":" + ul.textContent; });
    assert.equal(r, "1:Ok");
  } finally { await contexto.close(); }
});

test("m8: confirmação neutra (com prévia): depois de confirmar ou cancelar o foco volta ao botão que abriu a pergunta", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    for (const jeito of ["confirmar", "cancelar", "esc"]) {
      await pagina.click("#demo-gerar");
      await pagina.waitForSelector('#demo-agenda .banner');
      if (jeito === "confirmar") await pagina.click("[id^=apagar-de-vez]");
      else if (jeito === "cancelar") await pagina.click("[id^=apagar-cancelar]");
      else await pagina.keyboard.press("Escape");
      await pagina.waitForSelector("#demo-agenda .banner", { state: "detached" });
      assert.equal(await pagina.evaluate(() => document.activeElement.id), "demo-gerar", jeito);
    }
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("m12, N15, N21: o aviso sai pelo id (nomes iguais, ids diferentes) e a confirmação só com rótulo, sem neutro, continua em perigo com o texto do app", async () => {
  const { contexto, pagina, problemas } = await abrir(390);
  try {
    await pagina.evaluate(FAIXA, { lista: [{ id: "a", nome: "Rex" }, { id: "b", nome: "Rex" }, { id: "c", nome: "Rex" }], modo: "tirar" });
    await pagina.locator(SEL + " li").nth(1).locator("button").click();
    await pagina.waitForFunction((s) => document.querySelectorAll(s + " li").length === 2, SEL);
    const r = await pagina.evaluate((s) => ({ marcados: window.__marc, restam: [...document.querySelectorAll(s + " li")].map((l) => l.getAttribute("data-id")) }), SEL);
    assert.deepEqual(r, { marcados: ["b"], restam: ["a", "c"] });
    await pagina.evaluate(() => { const b = document.createElement("button"); b.id = "apg91"; b.textContent = "Apagar"; const w = document.createElement("div"); w.appendChild(b); document.getElementById("app").appendChild(w); Apagar.ligar({ botao: b, rotulo: "Descartar rascunho", descrever: () => "Vai descartar.", apagar: () => {} }); });
    await pagina.click("#apg91"); await pagina.waitForSelector(".banner[id^=apagar-aviso]");
    const v = await pagina.evaluate(() => { const [c, vez] = document.querySelectorAll(".banner[id^=apagar-aviso] .acoes .btn"); return [c.textContent, vez.textContent, vez.className]; });
    assert.deepEqual(v, ["Cancelar", "Descartar rascunho", "btn perigo"]);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

// ---------------- revisão visual ----------------
// Palavra partida: cada palavra do texto visível tem de ficar numa linha só (Range.getClientRects por palavra).
const PARTIDAS = () => {
  const out = { partidas: [], rola: [], pagina: document.documentElement.scrollWidth };
  for (const raiz of document.querySelectorAll(".comece, .faixa-avisos, #demo-agenda")) {
    const w = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
    for (let n; (n = w.nextNode());) {
      const p = n.parentElement;
      if (p.closest("[hidden]") || (p.closest("details:not([open])") && !p.closest("summary"))) continue;
      for (const m of n.textContent.matchAll(/\S+/g)) {
        const rg = document.createRange(); rg.setStart(n, m.index); rg.setEnd(n, m.index + m[0].length);
        if (new Set([...rg.getClientRects()].filter((x) => x.width > 0).map((x) => Math.round(x.top))).size > 1) out.partidas.push(m[0] + " em ." + p.className);
      }
    }
    for (const e of raiz.querySelectorAll("*")) { const o = getComputedStyle(e).overflowX; if ((o === "auto" || o === "scroll") && e.scrollWidth > e.clientWidth) out.rola.push(e.className + " " + e.scrollWidth + ">" + e.clientWidth); }
  }
  return out;
};
for (const largura of [160, 195, 320]) for (const tema of ["claro", "escuro"]) {
  test(`1, 2 [${largura} px/${tema}]: nenhum botão, título, data ou valor das peças da leva 0.9 parte palavra no meio nem rola sozinho`, async () => {
    const { contexto, pagina, problemas } = await abrir(largura, tema);
    try {
      const r = await pagina.evaluate(PARTIDAS);
      assert.deepEqual(r.partidas, [], "palavra partida");
      assert.deepEqual(r.rola, [], "valor que rola sozinho");
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

test("7: a demonstração põe a faixa de avisos e o Comece por aqui no topo da tela, antes do primeiro cartão (faixa primeiro)", async () => {
  const { contexto, pagina } = await abrir(390);
  try {
    const r = await pagina.evaluate(() => { const f = (s) => document.querySelector(s); const antes = (a, b) => !!(f(a).compareDocumentPosition(f(b)) & Node.DOCUMENT_POSITION_FOLLOWING); return { h1: antes("h1", ".faixa-avisos"), faixaComece: antes(".faixa-avisos", ".comece"), comeceCartao: antes(".comece", "main .card"), resumoNaDemo: document.getElementById("demo-agenda").firstElementChild.classList.contains("resumo") }; });
    assert.deepEqual(r, { h1: true, faixaComece: true, comeceCartao: true, resumoNaDemo: true });
  } finally { await contexto.close(); }
});

test("5, 6: 'Histórico' é título de verdade (h3 sob o h2, um degrau de espaço acima, 24 px) e o item de menu com dica tem seta de CSS e 24 px até o botão seguinte", async () => {
  const { contexto, pagina } = await abrir(390);
  try {
    const r = await pagina.evaluate(() => {
      const h = [...document.querySelectorAll("#demo-agenda h3")].find((x) => x.textContent === "Histórico");
      const lista = h.nextElementSibling, menu = document.querySelector("#demo-agenda .menu-lista"), botao = document.getElementById("demo-gerar");
      const a = menu.querySelector("a.item-menu"), seta = getComputedStyle(a, "::after");
      const mt = parseFloat(getComputedStyle(h).marginTop);
      return { nivel: h.tagName, pai: h.closest(".card").querySelector("h2").tagName, margem: mt, fonte: getComputedStyle(h).fontFamily.includes("Bricolage"), listaDepois: lista.classList.contains("lista"),
        seta: [seta.content, seta.width, seta.borderTopWidth, seta.borderTopColor === getComputedStyle(a.querySelector(".item-menu-dica")).color],
        distancia: Math.round(botao.getBoundingClientRect().top - menu.getBoundingClientRect().bottom) };
    });
    assert.deepEqual([r.nivel, r.pai, r.margem, r.fonte, r.listaDepois], ["H3", "H2", 24, true, true]);
    assert.deepEqual(r.seta, ['""', "8px", "2px", true]);
    assert.ok(r.distancia >= 24, "distância até o botão: " + r.distancia);
  } finally { await contexto.close(); }
});

for (const tema of ["claro", "escuro"]) test(`8 [${tema}]: 'Marcar como visto' é o botão cheio (ação principal) e 'Ler e responder' continua vazado`, async () => {
  const { contexto, pagina } = await abrir(390, tema);
  try {
    const r = await pagina.evaluate(() => { const l = document.querySelector(".faixa-avisos li"); const cs = (e) => getComputedStyle(e); const [v, a] = [l.querySelector("button"), l.querySelector("a")]; return { visto: [v.className, cs(v).backgroundColor !== "rgba(0, 0, 0, 0)"], ler: [a.className, cs(a).backgroundColor], cheios: document.querySelectorAll(".faixa-avisos li .btn.primario").length }; });
    assert.deepEqual(r.visto, ["btn primario sm", true]);
    assert.deepEqual(r.ler, ["btn sm", "rgba(0, 0, 0, 0)"]);
    assert.equal(r.cheios, 2, "um por aviso, nunca dois no mesmo aviso");
  } finally { await contexto.close(); }
});

test("9: o valor do resumo só vira região com foco quando de fato rola (160 px com valor enorme); cabendo, o Tab passa direto; a região tem nome (o título)", async () => {
  const { contexto, pagina, problemas } = await abrir(160);
  try {
    const r = await pagina.evaluate(async () => {
      const esp = (ms) => new Promise((x) => setTimeout(x, ms)); const o = {};
      const v = document.querySelector("#demo-agenda .resumo-valor");
      o.demo = { rola: v.scrollWidth > v.clientWidth, tabindex: v.getAttribute("tabindex") };
      const r = Resumo.montar({ id: "grande", titulo: "Total do mês", valor: 123456789012.5 }); document.getElementById("demo-agenda").prepend(r.elemento); await esp(100);
      const g = r.elemento.querySelector(".resumo-valor");
      o.grande = { rola: g.scrollWidth > g.clientWidth, tabindex: g.getAttribute("tabindex"), papel: g.getAttribute("role"), nome: document.getElementById(g.getAttribute("aria-labelledby")).textContent };
      r.atualizar({ valor: 5 }); await esp(100);
      o.depois = { tabindex: g.getAttribute("tabindex"), papel: g.getAttribute("role"), nome: g.getAttribute("aria-labelledby") };
      return o;
    });
    assert.deepEqual(r.demo, { rola: false, tabindex: null });
    assert.deepEqual(r.grande, { rola: true, tabindex: "0", papel: "group", nome: "Total do mês" });
    assert.deepEqual(r.depois, { tabindex: null, papel: null, nome: null });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});
