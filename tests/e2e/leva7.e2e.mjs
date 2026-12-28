// 0.6.0 (docs/spec/0.6.0.md), no navegador de verdade: blocos recolhidos com contagem (CA-1 a CA-7), cartão de horário (CA-8 a CA-14), 404.html (CA-15),
// aviso ao lado do botão (CA-16, acessibilidade 74) e barras que soltam com zoom (CA-17, acessibilidade 70). 320, 390x844, 1280 (e as telas da 4b onde a medida muda), claro e escuro.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servirHospedeira as servir, abrirNavegador, TELAS } from "./ajuda.mjs";
import { carregar, chamar } from "../apoio/design/carregar.mjs";
import { readFileSync } from "node:fs";

const RAIZ = process.env.MOLDE_RAIZ || new URL("../..", import.meta.url).pathname;
const PREFIXO = /PREFIXO_APP = "([^"]+)"/.exec(readFileSync(RAIZ + "/src/versao.js", "utf8"))[1];   // o app herdeiro troca o prefixo em src/versao.js; o teste acompanha

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const TRES = TELAS.filter((t) => ["celular-320", "celular-390", "desktop-1280"].includes(t.nome));
const LONGO = "x".repeat(120);

async function abrir(tela, tema, caminho = "") {
  const contexto = await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, deviceScaleFactor: 1 });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problemas.push("console: " + m.text()); });
  if (tema === "escuro") await pagina.addInitScript(() => localStorage.setItem("familia:tema", "escuro"));
  const resposta = await pagina.goto(site.url + caminho);
  if (!caminho) await pagina.waitForSelector('html[data-pronto="1"]');
  return { contexto, pagina, problemas, resposta };
}
const semRolagem = (pagina) => pagina.evaluate(() => ({ largura: innerWidth, rolagem: document.documentElement.scrollWidth, fora: [...document.querySelectorAll("body *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.right > innerWidth + 0.5 && !e.closest(".so-leitor,.pular"); }).map((e) => e.tagName.toLowerCase() + "." + e.className) }));
const sem = (m) => { assert.ok(m.rolagem <= m.largura, `rolagem horizontal: ${m.rolagem} > ${m.largura}`); assert.deepEqual(m.fora, []); };

// ---------- 1. blocos recolhidos ----------
for (const tela of TRES) for (const tema of ["claro", "escuro"]) {
  test(`[${tela.nome}/${tema}] blocos: começam recolhidos com a contagem no título, abrem por Enter e espaço, 44 px, foco visível, sem rolagem horizontal`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, tema);
    try {
      const blocos = pagina.locator("#demo-agenda details.bloco");
      assert.equal(await blocos.count(), 2);
      assert.deepEqual(await blocos.evaluateAll((l) => l.map((d) => d.open)), [false, false]);
      assert.deepEqual(await blocos.locator("summary").allInnerTexts(), ["Horários de hoje (3)", "Falta pagar (2)"]);
      const resumo = blocos.first().locator("summary");
      assert.ok((await resumo.boundingBox()).height >= 43.5, "summary com menos de 44 px");
      await pagina.keyboard.press("Tab");   // marca a navegação por teclado: o anel só aparece com o teclado
      await resumo.focus();
      assert.notEqual(await resumo.evaluate((e) => getComputedStyle(e).outlineStyle), "none", "sem anel de foco");
      await pagina.keyboard.press("Enter");
      assert.equal(await blocos.first().evaluate((d) => d.open), true, "Enter abre");
      await pagina.keyboard.press("Space");
      assert.equal(await blocos.first().evaluate((d) => d.open), false, "espaço fecha");
      await resumo.click();
      assert.equal(await pagina.locator("#demo-agenda li.horario:visible").count(), 3);
      sem(await semRolagem(pagina));
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

test("blocos: abrir e fechar ficam lembrados no aparelho com o prefixo do app, e o outro bloco não muda", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro");
  try {
    const resumo = (n) => pagina.locator("#demo-agenda summary").nth(n);
    await resumo(0).click();
    await pagina.waitForFunction((p) => localStorage.getItem(p + ":bloco:horarios") === "1", PREFIXO);
    await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]');
    assert.deepEqual(await pagina.locator("#demo-agenda details").evaluateAll((l) => l.map((d) => d.open)), [true, false]);
    await resumo(0).click();
    await pagina.waitForFunction((p) => localStorage.getItem(p + ":bloco:horarios") === "0", PREFIXO);
    assert.equal(await pagina.evaluate((p) => localStorage.getItem(p + ":bloco:falta-pagar"), PREFIXO), null);
    await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]');
    assert.deepEqual(await pagina.locator("#demo-agenda details").evaluateAll((l) => l.map((d) => d.open)), [false, false]);
  } finally { await contexto.close(); }
});

test("blocos: sem localStorage funciona (começa recolhido, abrir não dá erro); id torto é recusado; contar(n) troca só o número e deixa o foco e o estado", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro");
  try {
    const r = await pagina.evaluate(async () => {
      const velho = { g: Storage.prototype.getItem, s: Storage.prototype.setItem }, s = {};
      Storage.prototype.getItem = () => { throw new Error("sem armazenamento"); }; Storage.prototype.setItem = () => { throw new Error("sem armazenamento"); };
      try {
        const b = Blocos.montar({ id: "teste", titulo: "Pendentes", contagem: 2, conteudo: document.createElement("p") });
        document.body.appendChild(b.elemento); s.abriu = b.elemento.open; s.titulo = b.elemento.querySelector("summary").textContent;
        b.elemento.open = true; b.elemento.querySelector("summary").focus();
        await new Promise((f) => setTimeout(f, 100));   // o evento toggle chega depois, tenta gravar e engole o erro
        b.contar(7); s.depois = b.elemento.querySelector("summary").textContent; s.aberto = b.elemento.open; s.foco = document.activeElement === b.elemento.querySelector("summary");
      } finally { Storage.prototype.getItem = velho.g; Storage.prototype.setItem = velho.s; }
      s.recusou = 0;
      for (const id of ["", "A b", "x".repeat(41), "a:b", undefined, 5]) { try { Blocos.montar({ id, titulo: "t" }); } catch (e) { if (e.name === "RangeError") s.recusou++; } }
      try { Blocos.montar(undefined); } catch (e) { s.recusou++; }
      return s;
    });
    assert.deepEqual(r, { abriu: false, titulo: "Pendentes (2)", depois: "Pendentes (7)", aberto: true, foco: true, recusou: 6 + 1 });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

for (const tela of TRES.slice(0, 2)) {
  test(`[${tela.nome}] blocos: título com 120 letras sem espaço quebra, HTML no título aparece escrito, e o conteúdo fechado não recebe o Tab`, async () => {
    const { contexto, pagina } = await abrir(tela, "claro");
    try {
      await pagina.evaluate((longo) => {
        const botao = document.createElement("button"); botao.type = "button"; botao.id = "dentro"; botao.textContent = "Dentro";
        const corpo = document.createElement("div"); corpo.appendChild(botao);
        const a = Blocos.montar({ id: "longo", titulo: longo, contagem: 1234, conteudo: corpo });
        const b = Blocos.montar({ id: "html", titulo: "<b>negrito</b><img src=x onerror=alert(1)>", contagem: 0 });
        const ancora = document.createElement("button"); ancora.id = "antes"; ancora.type = "button"; ancora.textContent = "Antes";
        document.getElementById("demo-agenda").prepend(ancora, a.elemento, b.elemento);
      }, LONGO);
      sem(await semRolagem(pagina));
      assert.equal(await pagina.locator("#demo-agenda b, #demo-agenda img").count(), 0, "o título virou HTML");
      assert.match(await pagina.locator("details.bloco").nth(1).locator("summary").innerText(), /^<b>negrito<\/b><img src=x onerror=alert\(1\)> \(0\)$/);
      await pagina.focus("#antes"); await pagina.keyboard.press("Tab"); await pagina.keyboard.press("Tab");   // o resumo do bloco longo e depois o do outro: nunca o botão de dentro
      assert.notEqual(await pagina.evaluate(() => document.activeElement.id), "dentro", "o botão do bloco fechado recebeu o Tab");
      assert.equal(await pagina.locator("#dentro").isVisible(), false);
      await pagina.locator("details.bloco").first().locator("summary").click();
      assert.equal(await pagina.locator("#dentro").isVisible(), true);
      sem(await semRolagem(pagina));
    } finally { await contexto.close(); }
  });
}

// ---------- 2. cartão de horário ----------
const luz = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v = +v / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

for (const tela of TRES) for (const tema of ["claro", "escuro"]) {
  test(`[${tela.nome}/${tema}] cartão de horário na demonstração: hora à esquerda, barra e selos da situação, ordem do corpo, selos com contraste de 4,5 ou mais`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, tema);
    try {
      await pagina.locator("#demo-agenda summary").first().click();
      const cartoes = pagina.locator("#demo-agenda details").first().locator("li.horario");
      assert.equal(await cartoes.count(), 3);
      const c = await cartoes.evaluateAll((lis) => lis.map((li) => {
        const cs = getComputedStyle(li), r = (s) => li.querySelector(s).getBoundingClientRect(), tok = getComputedStyle(document.documentElement);
        return {
          classes: [...li.classList].filter((x) => x.startsWith("sit-")), barra: cs.borderLeftColor, tokens: { ok: tok.getPropertyValue("--ok"), warn: tok.getPropertyValue("--warn"), accent: tok.getPropertyValue("--accent") },
          textos: [...li.querySelectorAll(".horario-ini,.horario-fim,.horario-nome,.horario-valor,.horario-servico,.selo")].map((e) => e.className.split(" ")[0] + "=" + e.textContent),
          horaAEsquerda: r(".horario-hora").right <= r(".horario-corpo").left, fimAbaixo: r(".horario-fim").top >= r(".horario-ini").bottom - 1,
          ordem: ["horario-nome", "horario-servico", "horario-selos"].map((s) => r("." + s).top), selos: [...li.querySelectorAll(".selo")].map((e) => { const s = getComputedStyle(e); return { fundo: s.backgroundColor, texto: s.color, alt: e.getBoundingClientRect().height }; })
        };
      }));
      assert.deepEqual(c.map((x) => x.classes), [["sit-ok"], ["sit-warn"], ["sit-accent"]]);
      assert.deepEqual(c[0].textos.filter((_, k) => k !== 3), ["horario-ini=09:00", "horario-fim=até 09:45", "horario-nome=Maria Exemplo", "horario-servico=Corte e escova · 45\u00A0min", "selo=Confirmado", "selo=Pago"]);
      assert.match(c[0].textos[3], /^horario-valor=R\$\s60,00$/);
      assert.deepEqual([c[1].textos.at(-2), c[1].textos.at(-1), c[2].textos.at(-2), c[2].textos.at(-1)], ["selo=Aguardando", "selo=Não pago", "selo=Concluído", "selo=Não pago"]);
      for (const x of c) {
        assert.ok(x.horaAEsquerda && x.fimAbaixo, "início e fim à esquerda, o fim embaixo do início");
        assert.ok(x.ordem[0] < x.ordem[1] && x.ordem[1] < x.ordem[2], "ordem: nome, serviço, selos");
        for (const s of x.selos) { assert.ok(contraste(s.fundo, s.texto) >= 4.5, `selo ${s.fundo} / ${s.texto}: ${contraste(s.fundo, s.texto).toFixed(2)}:1`); assert.ok(s.alt >= 24 && s.alt <= 36, "selo apertado ou quebrado em duas linhas: " + s.alt); }
      }
      assert.equal(c[0].barra, await pagina.evaluate(() => { const e = document.createElement("i"); e.style.color = "var(--ok)"; document.body.appendChild(e); const v = getComputedStyle(e).color; e.remove(); return v; }), "a barra é o token --ok");
      sem(await semRolagem(pagina));
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

for (const tela of TRES.slice(0, 2)) for (const tema of ["claro", "escuro"]) {
  test(`[${tela.nome}/${tema}] cartão de horário: nome e serviço de 120 letras sem espaço, valor enorme e HTML no nome não estouram nem viram HTML`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, tema);
    try {
      await pagina.evaluate((longo) => {
        const ul = document.createElement("ul"); ul.className = "lista"; ul.id = "extremos";
        ul.append(CartaoHorario.montar({ inicio: "23:30", fim: "23:59", nome: longo, valor: 123456789.9, servico: longo, duracao: 29, situacao: "cancelado", pago: false }),
          CartaoHorario.montar({ inicio: "00:00", fim: "00:30", nome: "<img src=x onerror=alert(1)>" + "y".repeat(40), situacao: "confirmado", pago: true }));
        document.getElementById("demo-agenda").prepend(ul);
      }, LONGO);
      sem(await semRolagem(pagina));
      const cartoes = pagina.locator("#extremos li");
      for (let i = 0; i < 2; i++) { const b = await cartoes.nth(i).boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= tela.largura + 0.5, "cartão fora da tela"); }
      assert.equal(await pagina.locator("#extremos img").count(), 0);
      assert.match(await cartoes.nth(1).locator(".horario-nome").innerText(), /^<img src=x onerror=alert\(1\)>y{40}$/);
      assert.equal(await cartoes.nth(1).locator(".horario-valor, .horario-servico").count(), 0, "sem valor e sem serviço a linha não aparece");
      assert.deepEqual(await cartoes.first().evaluate((li) => [li.classList.contains("sit-bad"), li.querySelector(".selo").textContent]), [true, "Cancelado"]);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

// Letra grande (zoom do sistema) em tela estreita: a hora não pode comer o cartão e os selos quebram linha (achado do ataque e da revisão visual da 0.6.0).
for (const largura of [160, 200, 240, 320]) for (const zoom of ["200%", "300%"]) {
  test(`cartão de horário com letra a ${zoom} em ${largura} px: a lista, o cartão e os selos não passam da tela e o cartão passa de 140 px; "45 min" não separa o número da unidade`, async () => {
    const { contexto, pagina } = await abrir({ nome: "z", largura, altura: 640 }, "claro");
    try {
      await pagina.evaluate(([longo, z]) => {
        document.documentElement.style.fontSize = z;
        const ul = document.createElement("ul"); ul.className = "lista"; ul.id = "zoom";
        ul.append(CartaoHorario.montar({ inicio: "09:00", fim: "09:45", nome: "Maria Exemplo", valor: 60, servico: "Corte e escova", duracao: 45, situacao: "confirmado", pago: true }),
          CartaoHorario.montar({ inicio: "10:00", fim: "10:30", nome: longo, valor: 1234567.5, servico: longo, duracao: 30, situacao: "aguardando", pago: false }));
        document.getElementById("demo-agenda").prepend(ul);
      }, [LONGO, zoom]);
      const m = await pagina.evaluate(() => ({ sw: document.getElementById("zoom").scrollWidth, cw: document.getElementById("zoom").clientWidth, cartoes: [...document.querySelectorAll("#zoom li")].map((li) => { const b = li.getBoundingClientRect(); return { dentro: b.left >= 0 && b.right <= innerWidth + 0.5, largo: b.width, proprio: li.scrollWidth <= li.clientWidth, fora: [...li.querySelectorAll("*")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && (r.right > b.right + 0.5 || r.left < b.left - 0.5); }).map((e) => e.className) }; }), min: document.querySelector("#zoom .horario-servico").textContent }));
      assert.ok(m.sw <= m.cw, `a lista de cartões rola para o lado: ${m.sw} > ${m.cw}`);
      for (const c of m.cartoes) { assert.ok(c.dentro, "cartão fora da tela"); assert.ok(c.proprio, "o cartão rola para o lado"); assert.deepEqual(c.fora, [], "elemento fora do cartão"); assert.ok(c.largo > 140 || largura < 240, `cartão com ${c.largo} px`); }
      assert.match(m.min, /45\u00A0min$/, "espaço sem quebra entre o número e min");
    } finally { await contexto.close(); }
  });
}

test("blocos e cartão com dado torto: contagem que não é número usa 0, título ausente não vira \"undefined\", fim ausente some, duração inválida some, valor infinito some e só pago === true vale como pago", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro");
  try {
    const r = await pagina.evaluate(() => {
      const titulos = [undefined, null, "", 5].map((titulo) => Blocos.montar({ id: "t", titulo, contagem: 2 }).elemento.querySelector("summary").textContent);
      const contagens = ["5", NaN, Infinity, -3, null, {}, 2.9].map((contagem) => Blocos.montar({ id: "c", titulo: "X", contagem }).elemento.querySelector("summary").textContent);
      const b = Blocos.montar({ id: "c", titulo: "X", contagem: 1 }); b.contar("abc"); const trocada = b.elemento.querySelector("summary").textContent;
      const base = { inicio: "09:00", nome: "Ana", situacao: "confirmado" };
      const m = (extra) => CartaoHorario.montar({ ...base, ...extra });
      const txt = (li, c) => { const e = li.querySelector("." + c); return e ? e.textContent : null; };
      const fim = [undefined, null, ""].map((fim) => txt(m({ fim }), "horario-fim"));
      const durs = ["abc", -5, 0, NaN, Infinity, "45", 45].map((duracao) => txt(m({ servico: "Corte", duracao }), "horario-servico"));
      const valores = [NaN, Infinity, -Infinity, "60"].map((valor) => { try { return txt(m({ valor }), "horario-valor"); } catch (e) { return "ERRO " + e.message; } });
      const pagos = [true, 1, "true", "sim", {}, [], undefined, null, false].map((pago) => txt(m({ pago }), "selo") && m({ pago }).querySelectorAll(".selo")[1].textContent);
      return { titulos, contagens, trocada, fim, durs, valores, pagos };
    });
    assert.deepEqual(r, {
      titulos: ["(2)", "(2)", "(2)", "5 (2)"],
      contagens: ["X (0)", "X (0)", "X (0)", "X (0)", "X (0)", "X (0)", "X (2)"], trocada: "X (0)",
      fim: [null, null, null],
      durs: ["Corte", "Corte", "Corte", "Corte", "Corte", "Corte", "Corte \u00B7 45\u00A0min"],
      valores: [null, null, null, null],
      pagos: ["Pago", "Não pago", "Não pago", "Não pago", "Não pago", "Não pago", "Não pago", "Não pago", "Não pago"]
    });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("cartão de horário: situação desconhecida (inclusive nome de Object.prototype) é recusada", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro");
  try {
    const r = await pagina.evaluate(() => ["", "atrasado", "constructor", "toString", undefined].map((situacao) => { try { CartaoHorario.montar({ inicio: "a", fim: "b", nome: "n", situacao }); return "passou"; } catch (e) { return e.name + ":" + e.message; } }));
    assert.deepEqual(r, Array(5).fill("RangeError:cartao-horario:situacao"));
  } finally { await contexto.close(); }
});

// ---------- 3. 404.html ----------
for (const tela of TRES) for (const tema of ["claro", "escuro"]) {
  test(`[${tela.nome}/${tema}] 404.html: endereço que não existe responde 404 com a página, uma frase de gente, dois caminhos de 44 px, sem rolagem horizontal e passa na conferência 33`, async () => {
    const { contexto, pagina, problemas, resposta } = await abrir(tela, tema, "nao-existe");
    try {
      assert.equal(resposta.status(), 404);
      await pagina.waitForFunction(() => document.querySelector("h1").textContent === "Esta página não existe ou mudou de lugar.");
      await carregar(pagina, 33);
      assert.deepEqual(await chamar(pagina, 33, "conferirNaoAchouD33(document)"), []);
      const links = await pagina.locator("main a").evaluateAll((l) => l.map((a) => { const r = a.getBoundingClientRect(); return [a.textContent, a.getAttribute("href"), r.height, r.width]; }));
      assert.deepEqual(links.map((l) => l.slice(0, 2)), [["Ir para o início", "./"], ["Exportar ou restaurar o backup", "./#t-backup"]]);
      for (const l of links) assert.ok(l[2] >= 43.5 && l[3] >= 43.5, `link ${l[0]} com ${l[3]}x${l[2]}`);
      assert.equal(await pagina.evaluate(() => document.documentElement.lang), "pt-BR");
      assert.equal(await pagina.title(), "Página não encontrada");
      assert.equal(await pagina.evaluate(() => document.documentElement.getAttribute("data-theme")), tema === "escuro" ? "dark" : "light");
      sem(await semRolagem(pagina));
      assert.deepEqual(problemas.filter((p) => !/404 \(Not Found\)/.test(p)), []);   // o próprio endereço errado aparece no console como 404
      await pagina.click("text=Ir para o início");
      await pagina.waitForSelector('html[data-pronto="1"]');
    } finally { await contexto.close(); }
  });
}

// ---------- 4. avisarPerto (acessibilidade 74) ----------
test("aviso perto: o ok some com o tempo, o erro fica, foco e mouse param o relógio, mexer no formulário apaga o ok, aria-hidden, e texto comprido quebra na barra de 320 px", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[0], "claro");
  try {
    const r = await pagina.evaluate(async () => {
      const espera = (ms) => new Promise((f) => setTimeout(f, ms)), s = {};
      const form = document.createElement("form"); form.innerHTML = '<input id="aa" aria-label="aa"><button type="button" id="bb">Teste</button>';
      document.getElementById("demo-agenda").append(form); const b = form.querySelector("#bb"), c = form.querySelector("#aa");
      const a = AvisoPerto.avisar(b, "Salvo", { dura: 150 });
      s.texto = a.textContent; s.escondido = a.getAttribute("aria-hidden"); s.junto = a.previousElementSibling === b;
      await espera(400); s.sumiu = a.hidden; s.sumiuDeVerdade = !a.checkVisibility();   // [hidden] precisa esconder de verdade (CSS), não só o atributo
      AvisoPerto.avisar(b, "Salvo", { dura: 150 }); b.focus(); await espera(400); s.focoSegura = !a.hidden; b.blur(); await espera(400); s.depoisDoFoco = a.hidden;
      AvisoPerto.avisar(b, "Salvo", { dura: 150 }); c.focus(); c.dispatchEvent(new Event("input", { bubbles: true })); s.mexeu = a.hidden;
      AvisoPerto.avisar(b, "Não salvou", { tipo: "erro", dura: 50 }); await espera(300); s.erroFica = !a.hidden; s.erroTexto = a.textContent; s.tipo = a.dataset.tipo;
      c.dispatchEvent(new Event("input", { bubbles: true })); s.erroSobreviveAoInput = !a.hidden;
      AvisoPerto.avisar(b, "Salvo", { dura: 100 }); await espera(300); s.erroSaiNoOk = a.hidden;
      AvisoPerto.avisar(b, "z".repeat(120), { dura: 5000 }); const rr = a.getBoundingClientRect(); s.cabe = rr.left >= 0 && rr.right <= innerWidth + 0.5;
      s.outroTipo = AvisoPerto.avisar(b, "x", { tipo: "qualquer" }).dataset.tipo; s.vazio = AvisoPerto.avisar(b, undefined).textContent;
      s.um = form.querySelectorAll(".aviso-perto").length;
      return s;
    });
    assert.deepEqual(r, { texto: "\u2713 Salvo", escondido: "true", junto: true, sumiu: true, sumiuDeVerdade: true, focoSegura: true, depoisDoFoco: true, mexeu: true, erroFica: true, erroTexto: "\u26A0 Não salvou", tipo: "erro", erroSobreviveAoInput: true, erroSaiNoOk: true, cabe: true, outroTipo: "ok", vazio: "\u2713 ", um: 1 });
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("aviso perto: o relógio é o monotônico (ajuste da hora do aparelho não muda o tempo que resta), aba escondida não programa o sumiço, e duração que não é número finito maior que 0 vira 8 s", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[0], "claro");
  try {
    const r = await pagina.evaluate(async () => {
      const s = {}, atrasos = [], setOriginal = window.setTimeout;
      window.setTimeout = function (f, ms) { atrasos.push(ms); return setOriginal.apply(window, arguments); };
      const form = document.createElement("form"); form.innerHTML = '<button type="button" id="bb">Teste</button>'; document.getElementById("demo-agenda").append(form);
      const b = form.querySelector("#bb");
      // duração inválida: o padrão (8000); válida: a dada
      for (const dura of [NaN, Infinity, -Infinity, -5, 0, "x", null, {}, undefined]) { atrasos.length = 0; AvisoPerto.avisar(b, "ok", { dura }); b.blur(); s["d_" + String(dura)] = atrasos.at(-1); }
      atrasos.length = 0; AvisoPerto.avisar(b, "ok", { dura: 3000 }); s.valida = atrasos.at(-1);
      // a hora do aparelho pula uma hora: o que resta continua sendo o que sobrou no relógio monotônico
      const dateNow = Date.now; let salto = 0; Date.now = () => dateNow() + salto;
      AvisoPerto.avisar(b, "ok", { dura: 5000 }); salto = 3600000; b.focus(); b.blur(); b.dispatchEvent(new Event("pointerleave"));
      s.resta = atrasos.at(-1); Date.now = dateNow;
      // aba escondida: avisar não programa o sumiço; ao voltar, programa o que resta
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true });
      atrasos.length = 0; const a = AvisoPerto.avisar(b, "ok", { dura: 7777 }); s.escondidaProgramou = atrasos.includes(7777); s.escondidaVisivel = !a.hidden;
      Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange"));
      s.voltouProgramou = atrasos.at(-1);
      // aviso já aparecido e a aba vai para o fundo: o relógio para; ao voltar, retoma
      const a2 = AvisoPerto.avisar(b, "ok", { dura: 6666 });
      Object.defineProperty(document, "hidden", { configurable: true, get: () => true }); document.dispatchEvent(new Event("visibilitychange"));
      s.fundoSumiu = a2.hidden;
      Object.defineProperty(document, "hidden", { configurable: true, get: () => false }); document.dispatchEvent(new Event("visibilitychange"));
      s.retomou = atrasos.at(-1) <= 6666 && atrasos.at(-1) > 6000;
      delete document.hidden; window.setTimeout = setOriginal;
      return s;
    });
    assert.equal(r.valida, 3000);
    for (const k of Object.keys(r).filter((k) => k.startsWith("d_"))) assert.equal(r[k], 8000, k);
    assert.ok(r.resta > 4000 && r.resta <= 5000, "resta com a hora do aparelho pulando: " + r.resta);
    assert.deepEqual([r.escondidaProgramou, r.escondidaVisivel, r.voltouProgramou, r.fundoSumiu, r.retomou], [false, true, 7777, false, true]);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("aviso perto no molde: salvar enquanto a pessoa ainda digita (ramo \"digitando\") também mostra o \"Item salvo.\" ao lado do botão", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro");
  try {
    await pagina.evaluate(() => {
      const original = Armazenamento.salvarItem;
      window.__espera = new Promise((r) => { window.__liberar = r; });
      Armazenamento.salvarItem = (e, o) => window.__espera.then(() => original(e, o));
    });
    await pagina.fill("#item-texto", "Primeiro texto");
    await pagina.click("#salvar-item");
    await pagina.waitForFunction(() => document.getElementById("salvar-item").getAttribute("aria-busy") === "true");
    await pagina.fill("#item-texto", "Primeiro texto e mais um pouco");   // digitou durante a gravação
    await pagina.evaluate(() => window.__liberar());
    await pagina.waitForFunction(() => { const a = document.querySelector(".aviso-perto"); return a && !a.hidden; });
    assert.equal(await pagina.evaluate(() => document.querySelector(".aviso-perto").textContent), "\u2713 Item salvo.");
    assert.equal(await pagina.inputValue("#item-texto"), "Primeiro texto e mais um pouco", "o que foi digitado depois continua no campo");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("aviso perto no molde: o aviso fica numa linha acima do Salvar, a barra cresce sem cobrir o fim da página, os botões seguem com 44 px e nada passa da largura (320, 390 e 1280)", async () => {
  for (const tela of TRES) {
    const { contexto, pagina, problemas } = await abrir(tela, "claro");
    try {
      await pagina.fill("#item-texto", "Maria Exemplo"); await pagina.click("#salvar-item");
      await pagina.waitForSelector(".barra-fixa .aviso-perto:not([hidden])");
      const m = await pagina.evaluate(() => { const b = document.querySelector("#salvar-item").getBoundingClientRect(), a = document.querySelector(".aviso-perto").getBoundingClientRect(), bar = document.querySelector(".barra-fixa").getBoundingClientRect(); return { acima: a.bottom <= b.top + 1, dentro: a.top >= bar.top - 1 && a.bottom <= bar.bottom + 1, alt: b.height, texto: document.querySelector(".aviso-perto").textContent, padding: getComputedStyle(document.body).paddingBottom, barraH: Math.ceil(bar.height) }; });
      assert.deepEqual([m.acima, m.dentro, m.texto], [true, true, "\u2713 Item salvo."], tela.nome);
      await pagina.fill("#item-texto", "x");   // mexer no formulário apaga o ok: some de verdade, não só o atributo hidden
      assert.equal(await pagina.evaluate(() => { const a = document.querySelector(".aviso-perto"); return [a.hidden, a.checkVisibility()]; }).then(String), "true,false", tela.nome + ": aviso escondido mas visível");
      assert.ok(m.alt >= 43.5, "Salvar com " + m.alt);
      assert.equal(parseFloat(m.padding), m.barraH + 16, "o corpo guarda o respiro da barra (com o aviso)");
      sem(await semRolagem(pagina));
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  }
});

// ---------- 5. barras soltas (acessibilidade 70) ----------
test("barras soltas: a tela normal mantém a barra presa; letra a 300% solta; voltar a 100% prende de novo; parar a vigia congela", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro");
  try {
    await pagina.evaluate(() => Atualizacao.mostrar(() => {}));
    await pagina.waitForSelector("#aviso-versao");
    const estado = () => pagina.evaluate(() => [document.documentElement.classList.contains("barras-soltas"), getComputedStyle(document.querySelector(".barra-fixa")).position, getComputedStyle(document.querySelector("#aviso-versao")).position]);
    assert.deepEqual(await estado(), [false, "fixed", "fixed"]);
    await pagina.setViewportSize({ width: 320, height: 640 });
    await pagina.evaluate(() => { document.documentElement.style.fontSize = "300%"; });
    await pagina.waitForFunction(() => document.documentElement.classList.contains("barras-soltas"));
    assert.deepEqual(await estado(), [true, "static", "static"]);
    await pagina.evaluate(() => { document.documentElement.style.fontSize = ""; });
    await pagina.waitForFunction(() => !document.documentElement.classList.contains("barras-soltas"));
    assert.deepEqual(await estado(), [false, "fixed", "fixed"]);
    const parar = await pagina.evaluate(() => { window.__parar = BarrasSoltas.ligar(); return typeof window.__parar; });
    assert.equal(parar, "function");
    await pagina.evaluate(() => { window.__parar(); document.documentElement.style.fontSize = "300%"; });
    await pagina.waitForTimeout(400);
    assert.equal(await pagina.evaluate(() => document.documentElement.classList.contains("barras-soltas")), false, "a vigia parada mediu mesmo assim");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("barras soltas: o limite é um terço da tela (logo abaixo não solta, logo acima solta) e uma barra sticky presa no topo também conta", async () => {
  const { contexto, pagina, problemas } = await abrir({ nome: "baixa", largura: 320, altura: 640 }, "claro");
  try {
    const solta = () => pagina.evaluate(() => new Promise((f) => setTimeout(() => f(document.documentElement.classList.contains("barras-soltas")), 400)));
    const barra = (alt, pos) => pagina.evaluate(([alt, pos]) => { document.getElementById("teste-barra")?.remove(); if (!alt) return; const d = document.createElement("div"); d.id = "teste-barra"; d.setAttribute("data-teste", ""); d.style.cssText = `position:${pos};top:0;left:0;width:100%;height:${alt}px;z-index:1;background:#888`; document.body.prepend(d); }, [alt, pos]);
    const base = await pagina.evaluate(() => document.querySelector(".barra-fixa").getBoundingClientRect().height);   // a barra do molde já é presa
    assert.ok(base > 40 && base < 120, "barra do molde: " + base);
    await barra(100, "fixed"); assert.equal(await solta(), false, "barra do molde + 100 px passa de um terço? " + (base + 100));
    await barra(Math.ceil(640 / 3 - base) - 20, "fixed"); assert.equal(await solta(), false, "logo abaixo de um terço");
    await barra(Math.ceil(640 / 3 - base) + 20, "fixed"); assert.equal(await solta(), true, "logo acima de um terço solta");
    await barra(0); assert.equal(await solta(), false);
    await barra(300, "sticky"); assert.equal(await solta(), true, "sticky presa no topo conta como barra presa");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});
