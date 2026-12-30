// Revisão visual 2 (29/12/2026, relatório-2): um teste de navegador por item (a) a (h). Cada medida falha no HEAD 29cfda5 e passa depois.
// Sem mudar token, fonte, toque nem ícone. Medidas por elemento (getBoundingClientRect, cores calculadas), nunca só texto.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const HOJE = new Date(Date.UTC(2026, 11, 28, 13, 0));   // segunda 28/12/2026, 10h em São Paulo
const NATIVO = () => { window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {} }; };
async function abrir({ largura = 390, altura = 844, tema = "claro", android = false, pago = false } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR", acceptDownloads: true });
  await contexto.clock.install({ time: HOJE });
  await contexto.addInitScript(() => { Object.defineProperty(navigator, "pdfViewerEnabled", { get: () => false }); });
  await contexto.addInitScript((t) => { try { if (!localStorage.getItem("familia:tema")) localStorage.setItem("familia:tema", t); } catch (e) {} }, tema);
  if (android) await contexto.addInitScript(NATIVO);
  const p = await contexto.newPage(), problemas = [];
  p.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problemas.push("console: " + m.text()); });
  await p.goto(site.url); await p.waitForSelector('html[data-pronto="1"]');
  if (pago) {
    if (android) { await p.waitForFunction(() => typeof window.Plano === "object"); await p.evaluate(() => Plano.usarLoja({ consultar: async () => ({ estado: "ativo", ate: "2099-01-01", plano: "mensal" }), comprar: async () => ({ resultado: "erro" }), restaurar: async () => ({}), gerenciar: async () => {} })); await p.evaluate("Plano.conferir()"); }
    else await p.evaluate(() => { AppMolde.plano = "pago"; });
  }
  return { contexto, p, problemas };
}
async function ir(p, hash) {
  await p.evaluate((h) => { location.hash = h; }, hash);
  await p.waitForFunction((h) => location.hash === h && document.documentElement.getAttribute("data-pronto") === "1", hash);
  await p.waitForFunction(() => document.querySelector("#tela").children.length > 0 || !document.querySelector("#sec-backup").hidden);
  await p.waitForTimeout(250);
}
const semear = (p, fn, arg) => p.evaluate(`(async () => { const arg = ${JSON.stringify(arg ?? null)}; ${fn} })()`);
const aberto = (p) => p.evaluate(() => { document.querySelectorAll("details.bloco").forEach((d) => { d.open = true; }); });
// Contraste do texto contra o fundo, na cor que a pessoa vê (mistura a opacidade do elemento e dos pais com o fundo opaco mais próximo).
const contraste = (p, seletor) => p.evaluate((sel) => {
  const e = document.querySelector(sel), rgb = (s) => { const m = s.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
  const mix = (c, f, a) => ({ r: c.r * a + f.r * (1 - a), g: c.g * a + f.g * (1 - a), b: c.b * a + f.b * (1 - a), a: 1 });
  let op = 1; for (let n = e; n; n = n.parentElement) op *= +getComputedStyle(n).opacity;
  let fundo = { r: 255, g: 255, b: 255, a: 1 }, camadas = [];
  for (let n = e; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.a > 0) camadas.push(c); if (c.a === 1) break; }
  for (const c of camadas.reverse()) fundo = mix(c, fundo, c.a);
  const L = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const pai = e.parentElement; let atras = { r: 255, g: 255, b: 255, a: 1 }; const cp = []; for (let n = pai; n; n = n.parentElement) { const c = rgb(getComputedStyle(n).backgroundColor); if (c.a > 0) cp.push(c); if (c.a === 1) break; } for (const c of cp.reverse()) atras = mix(c, atras, c.a);
  const bgEf = mix(fundo, atras, op), fgEf = mix(rgb(getComputedStyle(e).color), atras, op);
  const a = L(bgEf), b = L(fgEf);
  return Math.max(a, b) / Math.min(a, b) > 0 ? (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05) : 0;
}, seletor);

// ---------- (a) Plano no Android só promete o que existe ----------
test("(a) Plano no Android (grátis e pago): promete itens sem limite e dossiê; o Drive aparece só como 'ainda não ligado', nunca como vantagem nem 'quando disponível'; Backup do Android diz o mesmo", async () => {
  for (const pago of [false, true]) {
    const { contexto, p, problemas } = await abrir({ android: true, pago });
    try {
      await ir(p, "#/plano"); await p.waitForTimeout(400);
      const q = pago ? "pago" : "grátis";
      const lis = await p.locator("#tela li").allInnerTexts(), tudo = await p.innerText("#tela");
      assert.ok(!lis.some((x) => /Drive/i.test(x)), q + ": o Drive não é item da lista de vantagens: " + lis.join(" | "));
      assert.doesNotMatch(tudo, /quando disponível/, q);
      assert.match(tudo, /backup no Drive é opcional e ainda não está ligado neste app/, q + ": diz a verdade sobre o Drive");
      assert.match(tudo, /Itens sem limite|sem limite/); if (!pago) assert.match(lis.join("|"), /Dossiê em PDF/);
      await ir(p, "#/backup");
      assert.match(await p.innerText("#aviso-nativo"), /Drive ainda não está disponível/, "Backup do Android diz o mesmo que o Plano");
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  }
});

// ---------- (b) Backup no Android: um só caminho ----------
test("(b) Backup no Android: nenhum texto fala em 'navegador', e tudo o que a tela manda fazer tem o botão à vista (Exportar backup)", async () => {
  for (const tema of ["claro", "escuro"]) {
    const { contexto, p, problemas } = await abrir({ android: true, pago: true, tema });
    try {
      await ir(p, "#/backup"); await p.waitForTimeout(300);
      const texto = await p.evaluate(() => [...document.querySelectorAll("#sec-aparelho, #sec-backup")].filter((s) => !s.hidden).map((s) => s.innerText).join("\n"));
      assert.doesNotMatch(texto, /navegador|iPhone/i, tema + ": texto de navegador num app instalado");
      assert.ok(await p.locator("#btn-exportar").isVisible(), "o que a tela manda fazer existe");
      assert.match(await p.innerText("#aviso-nativo"), /Exportar backup/);
      assert.match(await p.innerText("#guardado-estado"), /neste aparelho/i);
      const m = await medirLayout(p); assert.ok(m.sw <= m.w);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  }
});

// ---------- (c) cartão dentro de cartão ----------
// Caixa = borda nos quatro lados com canto arredondado; conta o que está dentro de .card e não é controle, aviso, selo ou imagem.
const CAIXAS = () => [...document.querySelectorAll(".card *, #sec-backup *, #sec-aparelho *")].filter((e) => {
  if (!e.checkVisibility() || e.matches("button,input,select,textarea,a.btn,.btn,.banner,.selo,img,dialog,.aviso-perto,summary,li.item.v-cartao,.resumo,.faixa-avisos")) return false;
  if (e.closest("li.item.v-cartao, .faixa-avisos, dialog, .resumo")) return false;
  const c = getComputedStyle(e), lados = ["Top", "Right", "Bottom", "Left"].every((s) => parseFloat(c["border" + s + "Width"]) > 0 && c["border" + s + "Style"] !== "none");
  return lados && parseFloat(c.borderTopLeftRadius) > 0;
}).map((e) => e.tagName.toLowerCase() + (e.id ? "#" + e.id : "") + (e.className ? "." + String(e.className).trim().split(/\s+/)[0] : ""));
test("(c) nenhuma caixa com borda dentro de cartão: Backup no Drive (grátis e pago), Mais detalhes e Adicionar garantia, nos dois temas e em 320, 390 e 1280", async () => {
  for (const tema of ["claro", "escuro"]) for (const largura of [320, 390, 1280]) {
    for (const pago of [false, true]) {
      const { contexto, p, problemas } = await abrir({ largura, tema, pago });
      try {
        const q = `${tema}/${largura}/${pago ? "pago" : "grátis"}`;
        await ir(p, "#/backup"); await p.waitForSelector("#drive-secao");
        assert.deepEqual(await p.evaluate(CAIXAS), [], q + ": Backup");
        await ir(p, "#/chamado/novo"); await aberto(p);
        assert.ok(await p.locator("details.bloco[open]").count() > 0, "Mais detalhes aberto");
        assert.deepEqual(await p.evaluate(CAIXAS), [], q + ": Novo chamado com Mais detalhes");
        const id = await semear(p, "return (await Dados.criarItem({ tipo: 'compra', texto: 'Geladeira', duravel: true, dataRecebimento: '2026-12-01' }, { plano: 'pago' })).id;");
        await ir(p, "#/item/" + id); await aberto(p);
        assert.deepEqual(await p.evaluate(CAIXAS), [], q + ": Item com Adicionar garantia aberto");
        const m = await medirLayout(p); assert.ok(m.sw <= m.w, q + ": rolagem lateral");
        assert.deepEqual(problemas, []);
      } finally { await contexto.close(); }
    }
  }
});

// ---------- (d) convite do Drive e Drive sem CLIENT_ID ----------
test("(d) convite do Drive: título perto do topo do bloco e 'Ver o plano' a 12 px ou mais do texto; no plano pago sem CLIENT_ID a frase é 'ainda não está ligado neste app'", async () => {
  for (const largura of [320, 390, 1280]) {
    const { contexto, p, problemas } = await abrir({ largura });
    try {
      await p.route("**/src/drive.js", async (r) => { const res = await r.fetch(); await r.fulfill({ response: res, body: (await res.text()).replace("SEU_CLIENT_ID.apps.googleusercontent.com", "123456789012-abcdefghijklmnop.apps.googleusercontent.com") }); });   // o convite só aparece com o Drive ligado no app (0.1.1)
      await ir(p, "#/backup"); await p.waitForSelector("#drive-convite");
      const g = await p.evaluate(() => { const s = document.querySelector("#drive-secao").getBoundingClientRect(), h = document.querySelector("#t-drive").getBoundingClientRect(), d = document.querySelector("#drive-convite").getBoundingClientRect(), b = document.querySelector("#drive-secao a.btn").getBoundingClientRect(); return { topo: h.top - s.top, entre: b.top - d.bottom, sw: document.documentElement.scrollWidth, w: innerWidth }; });
      assert.ok(g.topo <= 14, largura + ": folga do título " + g.topo);
      assert.ok(g.entre >= 12, largura + ": distância texto → botão " + g.entre);
      assert.ok(g.sw <= g.w);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  }
  const { contexto, p } = await abrir({ pago: true });
  try {
    await ir(p, "#/backup"); await p.waitForSelector("#drive-sem-config");
    const t = await p.innerText("#drive-sem-config"); assert.match(t, /ainda não está ligado neste app/); assert.doesNotMatch(t, /disponível/);
    for (const h of ["#/plano", "#/meus-dados"]) { await ir(p, h); assert.doesNotMatch(await p.innerText("#tela"), /quando disponível neste app/, h); }
  } finally { await contexto.close(); }
});

// ---------- (e) decisões de garantia do mesmo item num cartão só ----------
const semearGarantias = (p) => semear(p, `
  const i = await Dados.criarItem({ tipo: 'compra', texto: 'Geladeira', duravel: true, dataRecebimento: '2026-10-05' }, { plano: 'pago' });
  await Dados.criarGarantia(i.id, { tipo: 'contratual', inicio: '2026-01-10', meses: 12 });
  await Dados.criarGarantia(i.id, { tipo: 'estendida', inicio: '2026-01-20', meses: 12 });
  const o = await Dados.criarItem({ tipo: 'compra', texto: 'Fogão', duravel: true, dataRecebimento: '2026-12-01' }, { plano: 'pago' });
  await Dados.criarGarantia(o.id, { tipo: 'contratual', inicio: '2026-01-25', meses: 12 });
  await Dados.criarChamado({ itemId: o.id, empresa: 'Loja', disse: 'Pedi.', prazo: '2026-12-20' });
  return i.id;`);
test("(e) Início: as garantias do mesmo item viram UM cartão com as datas listadas; cada uma mantém o seu 'Já resolvi'; item sozinho e chamado seguem cartões próprios", async () => {
  for (const largura of [320, 390, 1280]) {
    const { contexto, p, problemas } = await abrir({ largura });
    try {
      await semearGarantias(p); await p.reload(); await p.waitForSelector('html[data-pronto="1"]'); await p.waitForSelector("#lista-decisoes");
      const r = await p.evaluate(() => ({ cartoes: document.querySelectorAll("#lista-decisoes > li").length, decisoes: document.querySelectorAll("[data-decisao]").length, resolvi: [...document.querySelectorAll('[data-acao="resolvi"]')].map((b) => b.getAttribute("aria-label")), grupos: [...document.querySelectorAll("#lista-decisoes > li")].map((li) => ({ n: li.querySelectorAll("[data-decisao]").length, texto: li.innerText })) }));
      const geladeira = r.grupos.find((g) => /Geladeira/.test(g.texto) && g.n > 1);
      assert.ok(geladeira, largura + ": um cartão da Geladeira com as garantias: " + JSON.stringify(r.grupos.map((g) => g.n)));
      assert.equal(geladeira.n, 3, "legal, contratual e estendida");
      for (const d of ["legal", "contratual", "estendida"]) assert.match(geladeira.texto, new RegExp(d, "i"));
      for (const data of ["03/01/2027", "10/01/2027", "20/01/2027"]) assert.ok(geladeira.texto.includes(data), largura + ": data " + data + " listada");
      assert.equal(r.cartoes, 3, "Geladeira (grupo), Fogão e o chamado atrasado: " + r.cartoes);
      assert.equal(r.resolvi.length, r.decisoes, "um 'Já resolvi' por decisão");
      assert.equal(new Set(r.resolvi).size, r.resolvi.length, "cada 'Já resolvi' diz de qual é");
      // "Já resolvi" da contratual da Geladeira tira só ela
      await p.locator('[data-acao="resolvi"][aria-label*="contratual"]').first().click();
      await p.waitForFunction((n) => document.querySelectorAll("[data-decisao]").length === n, r.decisoes - 1);
      const depois = await p.evaluate(() => ({ cartoes: document.querySelectorAll("#lista-decisoes > li").length, decisoes: document.querySelectorAll("[data-decisao]").length }));
      assert.equal(depois.decisoes, r.decisoes - 1); assert.equal(depois.cartoes, 3, "o cartão da Geladeira segue com as outras duas");
      const m = await medirLayout(p); assert.ok(m.sw <= m.w, largura + ": rolagem lateral"); assert.deepEqual(m.estoura, []);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  }
});

// ---------- (f) dicas ----------
test("(f) 'Quando foi o contato' em frases inteiras (sem dois-pontos solto) e o Plano web sem o 'Aqui, não.' seco", async () => {
  const { contexto, p } = await abrir();
  try {
    await ir(p, "#/chamado/novo"); await aberto(p);
    const dica = await p.evaluate(() => { const campo = [...document.querySelectorAll("label")].find((l) => /Quando foi o contato/.test(l.textContent)); const c = campo && campo.closest(".campo"); return c ? [...c.querySelectorAll(".dica")].map((d) => d.innerText).join(" ") : ""; });
    assert.ok(dica.length > 20, "achou a dica: " + dica);
    assert.doesNotMatch(dica, /digite:|:\s+o prazo/);
    assert.ok((dica.match(/[.!?](\s|$)/g) || []).length >= 3, "três frases inteiras: " + dica);
    await ir(p, "#/plano");
    const sem = await p.innerText("#plano-sem-preco");
    assert.doesNotMatch(sem, /Aqui, não/); assert.match(sem, /Google Play/); assert.match(sem, /preço/);
  } finally { await contexto.close(); }
});

// ---------- (g) ordem do Tab ----------
test("(g) Tab no Início (e no vazio): cada parada tem o anel à vista, o controle inteiro dentro da janela com folga para o anel, e nenhuma cai no contêiner da página", async () => {
  for (const [largura, altura] of [[390, 844], [320, 568], [390, 400]]) {
    for (const rico of [true, false]) {
      const { contexto, p, problemas } = await abrir({ largura, altura });
      try {
        if (rico) { await semearGarantias(p); await p.reload(); await p.waitForSelector('html[data-pronto="1"]'); await p.waitForSelector("#lista-decisoes"); }
        await p.waitForTimeout(500);
        const q = `${largura}x${altura}/${rico ? "rico" : "vazio"}`;
        let parou = 0;
        for (let i = 0; i < 60; i++) {
          await p.keyboard.press("Tab");
          const r = await p.evaluate(() => { const e = document.activeElement, c = getComputedStyle(e), b = e.getBoundingClientRect(); return { tag: e.tagName, id: e.id, texto: (e.textContent || "").trim().slice(0, 24), fv: e.matches(":focus-visible"), anel: c.outlineStyle !== "none" && parseFloat(c.outlineWidth) >= 2, topo: b.top, base: b.bottom, H: innerHeight, barra: (() => { const f = document.querySelector(".barra-fixa"); return f ? f.getBoundingClientRect().top : innerHeight; })() }; });
          if (r.tag === "BODY" || (r.id === "" && r.texto.startsWith("Pular") && i > 3)) break;   // deu a volta
          parou++;
          assert.ok(r.fv && r.anel, q + ": parada sem anel: " + JSON.stringify(r));
          assert.ok(r.base <= Math.min(r.H, r.barra) - 5 || r.tag === "A" && r.texto.startsWith("Pular"), q + ": anel cortado embaixo (" + Math.round(r.base) + " de " + r.H + ") em " + r.texto);
        }
        assert.ok(parou >= 5, q + ": percorreu as paradas (" + parou + ")");
        assert.deepEqual(problemas, []);
      } finally { await contexto.close(); }
    }
  }
});

// ---------- (h) botão desabilitado legível ----------
test("(h) 'Apagar de vez' desabilitado: texto com contraste de 4,5:1 ou mais sobre o fundo real, nos dois temas, e ainda distinto do habilitado (não parece ativo)", async () => {
  for (const tema of ["claro", "escuro"]) {
    const { contexto, p, problemas } = await abrir({ tema });
    try {
      await semear(p, "await Dados.criarChamado({ disse: 'x' });");
      await ir(p, "#/meus-dados"); await p.click("#btn-apagar-tudo"); await p.waitForSelector("[id^=apagar-de-vez]");
      assert.equal(await p.locator("[id^=apagar-de-vez]").isDisabled(), true);
      const c = await contraste(p, "[id^=apagar-de-vez]");
      assert.ok(c >= 4.5, tema + ": contraste do desabilitado " + c.toFixed(2));
      await p.fill("[id^=apagar-digitar]", "APAGAR");
      assert.equal(await p.locator("[id^=apagar-de-vez]").isDisabled(), false);
      const habil = await contraste(p, "[id^=apagar-de-vez]"); assert.ok(habil >= 4.5, tema + ": habilitado " + habil.toFixed(2));
      assert.ok(habil !== c, "o desabilitado não é igual ao habilitado");
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  }
});
