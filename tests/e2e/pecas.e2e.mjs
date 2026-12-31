// Peças do molde 0.2.0 medidas na tela: barra fixa, guarda de saída, duas abas, confirmação de restauro, apagar em dois passos.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servirHospedeira as servir, abrirNavegador, TELAS } from "./ajuda.mjs";

const SAIDA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../test-results");
mkdirSync(SAIDA, { recursive: true });

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const TEMAS = ["claro", "escuro"];
const EMAIL_LONGO = "nome.sobrenome.muito.comprido@" + "x".repeat(88) + ".com.br"; // 120 caracteres, sem espaço
const FRASE_LONGA = ("Cabo de reboque do convés de popa, conferido duas vezes " + "e anotado ").slice(0, 200).trim();

function itens(textos) {
  return textos.map((texto, i) => ({ id: "s" + String(i + 1).padStart(3, "0"), texto, criadoEm: 1700000000000 + i, atualizadoEm: 1700000000000 + i }));
}
const MUITOS = itens(["Primeiro item", EMAIL_LONGO, FRASE_LONGA, "Café com açúcar", ...Array.from({ length: 21 }, (_, i) => "Item de enchimento " + (i + 1))]);

async function abrir(tela, tema = "claro", opcoes = {}) {
  const contexto = opcoes.contexto || await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, deviceScaleFactor: 1, acceptDownloads: true });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  if (tema === "escuro") await pagina.click("#tema-escuro");
  if (opcoes.itens) await semear(pagina, opcoes.itens);
  return { contexto, pagina, problemas };
}

async function semear(pagina, lista) {
  await pagina.evaluate(async (l) => {
    await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l }));
    document.dispatchEvent(new CustomEvent("dados-mudaram"));
    await new Promise((r) => setTimeout(r, 50));
  }, lista);
}
const noBanco = (pagina) => pagina.evaluate(() => Armazenamento.listarItens());
const caixa = (pagina, seletor) => pagina.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, height: r.height, width: r.width }; }, seletor);
const visivel = (pagina, seletor) => pagina.evaluate((s) => { const e = document.querySelector(s); return !!e && e.checkVisibility() && !e.hidden; }, seletor);
const janela = (pagina) => pagina.evaluate(() => ({ w: window.innerWidth, h: window.innerHeight, sw: document.documentElement.scrollWidth }));

// Nenhum elemento visível passa da largura da janela, nenhum texto estoura a própria caixa, controles com 44 px.
async function medirLayout(pagina) {
  return pagina.evaluate(() => {
    const w = window.innerWidth;
    const fora = [], estoura = [], pequenos = [];
    for (const e of document.body.querySelectorAll("*")) {
      if (!e.checkVisibility()) continue;
      const r = e.getBoundingClientRect();
      const nome = e.tagName.toLowerCase() + (e.id ? "#" + e.id : e.className ? "." + String(e.className).split(" ")[0] : "");
      if (r.width && (r.left < -0.5 || r.right > w + 0.5)) fora.push(nome + " " + Math.round(r.left) + ".." + Math.round(r.right));
      const cs = getComputedStyle(e);
      if (cs.display !== "inline" && e.scrollWidth > e.clientWidth + 1 && !["scroll", "auto", "hidden"].includes(cs.overflowX) && e.tagName !== "HTML" && e.tagName !== "BODY" && !e.matches("input, textarea")) estoura.push(nome + " " + e.scrollWidth + ">" + e.clientWidth);
      if (e.matches("button, input:not([type=hidden]):not([type=file])") && r.height < 44) pequenos.push(nome + " " + Math.round(r.height));
    }
    return { sw: document.documentElement.scrollWidth, w, fora, estoura, pequenos };
  });
}

// ---------- contraste medido na tela ----------
function contrasteNaTela(pagina, seletores) {
  return pagina.evaluate((sels) => {
    const lum = (c) => { const v = c.map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const rgba = (s) => { const m = s.match(/rgba?\(([^)]+)\)/); const p = m[1].split(/[ ,/]+/).map(Number); return { c: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 }; };
    const fundo = (e) => { for (let x = e; x; x = x.parentElement) { const b = rgba(getComputedStyle(x).backgroundColor); if (b.a > 0.99) return b.c; } return [255, 255, 255]; };
    const res = {};
    for (const s of sels) {
      for (const e of document.querySelectorAll(s)) {
        if (!e.checkVisibility() || e.disabled) continue;
        const t = rgba(getComputedStyle(e).color).c, f = fundo(e);
        const [a, b] = [lum(t), lum(f)].sort((p, q) => q - p);
        const r = (a + 0.05) / (b + 0.05);
        res[s] = Math.min(res[s] ?? 99, r);
      }
    }
    return res;
  }, seletores);
}

// ======================= 1. Barra fixa =======================
// Até 500 px de altura (celular deitado) a barra deixa de ser fixa de propósito: as telas baixas têm os seus testes mais abaixo e em leva5.e2e.mjs.
for (const tela of TELAS.filter((t) => t.altura > 500)) for (const tema of TEMAS) {
  test(`[${tela.nome}/${tema}] barra fixa: sempre visível sem rolar, conteúdo não fica atrás dela, rótulo longo não estoura`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, tema, { itens: MUITOS });
    try {
      const j = await janela(pagina);
      const altoPagina = await pagina.evaluate(() => document.documentElement.scrollHeight);
      assert.ok(altoPagina > j.h * 1.5, "a página precisa rolar para o teste valer");
      for (const y of [0, 400, 100000]) {
        await pagina.evaluate((yy) => window.scrollTo(0, yy), y);
        const b = await caixa(pagina, ".barra-fixa");
        assert.ok(Math.abs(b.bottom - j.h) < 1, `barra fora da base com rolagem ${y}: bottom ${b.bottom} vs ${j.h}`);
        assert.ok(b.left >= 0 && b.right <= j.w + 0.5);
        const bt = await caixa(pagina, "#salvar-item");
        assert.ok(bt.height >= 44 && bt.top >= b.top - 0.5 && bt.bottom <= b.bottom + 0.5);
      }
      // No fim da página, o último cartão fica inteiro acima da barra.
      const b = await caixa(pagina, ".barra-fixa");
      const ultimo = await pagina.evaluate(() => { const c = document.querySelectorAll("main > .card"); return c[c.length - 1].getBoundingClientRect().bottom; });
      assert.ok(ultimo <= b.top - 0.5, `conteúdo atrás da barra: ${ultimo} > ${b.top}`);
      const pad = await pagina.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom));
      assert.ok(pad >= b.height, `padding-bottom ${pad} menor que a barra ${b.height}`);

      // Rótulo de 120 caracteres sem espaço.
      await pagina.evaluate((t) => window.AppMolde.barra.rotular(t), EMAIL_LONGO);
      const j2 = await janela(pagina);
      assert.ok(j2.sw <= j2.w, `rolagem lateral com rótulo longo: ${j2.sw} > ${j2.w}`);
      const b2 = await caixa(pagina, ".barra-fixa");
      const bt2 = await caixa(pagina, "#salvar-item");
      assert.ok(bt2.left >= 0 && bt2.right <= j2.w + 0.5 && Math.abs(b2.bottom - j2.h) < 1);
      assert.ok(b2.top >= 0, "a barra cobre a tela inteira");
      const estouro = await pagina.evaluate(() => { const e = document.getElementById("salvar-item"); return e.scrollWidth - e.clientWidth; });
      assert.ok(estouro <= 1, "o texto do botão estoura o botão: " + estouro);
      await pagina.evaluate(() => window.scrollTo(0, 100000));
      const pad2 = await pagina.evaluate(() => parseFloat(getComputedStyle(document.body).paddingBottom));
      assert.ok(pad2 >= b2.height, `padding-bottom ${pad2} menor que a barra ${b2.height} com rótulo longo`);
      const ult2 = await pagina.evaluate(() => { const c = document.querySelectorAll("main > .card"); return c[c.length - 1].getBoundingClientRect().bottom; });
      assert.ok(ult2 <= b2.top - 0.5, "conteúdo atrás da barra com rótulo longo");
      await pagina.screenshot({ path: path.join(SAIDA, `barra-${tela.nome}-${tema}.png`) });
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

test("barra fixa em tela baixa (teclado aberto): deixa de ser fixa e não cobre o conteúdo", async () => {
  const { contexto, pagina } = await abrir({ largura: 390, altura: 360 }, "claro", { itens: MUITOS });
  try {
    const pos = await pagina.evaluate(() => getComputedStyle(document.querySelector(".barra-fixa")).position);
    assert.equal(pos, "static");
    await pagina.evaluate(() => window.scrollTo(0, 100000));
    const b = await caixa(pagina, ".barra-fixa");
    const j = await janela(pagina);
    assert.ok(b.bottom <= j.h + 0.5 && b.top >= 0, "a barra precisa aparecer no fim da página");
    assert.ok(b.height < j.h / 2);
  } finally { await contexto.close(); }
});

// ======================= 2. Erro de campo: visível, com foco e aria-invalid =======================
for (const tela of TELAS) for (const tema of TEMAS) {
  test(`[${tela.nome}/${tema}] erro de campo: visível entre o topo e a barra, com foco, aria-invalid e mensagem junto do campo`, async () => {
    const { contexto, pagina } = await abrir(tela, tema, { itens: MUITOS });
    try {
      // Antes de qualquer envio o campo já diz "false": Safari e Firefox leem obrigatório vazio como inválido se o atributo faltar.
      assert.equal(await pagina.evaluate(() => document.getElementById("item-texto").getAttribute("aria-invalid")), "false");
      await pagina.evaluate(() => window.scrollTo(0, 100000)); // campo fica longe da vista
      await pagina.click("#salvar-item");
      const estado = await pagina.evaluate(() => ({
        invalido: document.getElementById("item-texto").getAttribute("aria-invalid"),
        foco: document.activeElement.id,
        msg: document.getElementById("erro-texto").textContent
      }));
      assert.equal(estado.invalido, "true");
      assert.equal(estado.foco, "item-texto");
      assert.match(estado.msg, /Escreva o texto/);
      // O smooth scroll não existe aqui (scroll instantâneo): mede já.
      const c = await caixa(pagina, "#item-texto");
      const e = await caixa(pagina, "#erro-texto");
      const barra = await caixa(pagina, ".barra-fixa");
      const j = await janela(pagina);
      assert.ok(c.top >= 0 && c.bottom <= barra.top, `campo fora da área livre: ${c.top}..${c.bottom} (barra em ${barra.top})`);
      assert.ok(e.top >= c.bottom - 0.5 && e.bottom <= barra.top && e.height > 10, "mensagem de erro não está junto do campo ou está coberta");
      assert.ok(await visivel(pagina, "#erro-texto"));
      const cor = await contrasteNaTela(pagina, ["#erro-texto"]);
      assert.ok(cor["#erro-texto"] >= 4.5, "contraste do erro " + cor["#erro-texto"]);
      assert.ok(j.sw <= j.w);
      // Corrigiu: o erro some.
      await pagina.keyboard.type("ok");
      assert.equal(await pagina.evaluate(() => document.getElementById("item-texto").getAttribute("aria-invalid")), "false");
    } finally { await contexto.close(); }
  });
}

test("erro de campo com viewport baixo (teclado aberto): campo e mensagem dentro da janela", async () => {
  const { contexto, pagina } = await abrir({ largura: 390, altura: 330 }, "claro", { itens: MUITOS });
  try {
    await pagina.evaluate(() => window.scrollTo(0, 100000));
    await pagina.evaluate(() => document.getElementById("form-item").requestSubmit());
    const c = await caixa(pagina, "#item-texto");
    const e = await caixa(pagina, "#erro-texto");
    const j = await janela(pagina);
    assert.ok(c.top >= 0 && e.bottom <= j.h, `campo/mensagem fora da janela baixa: ${c.top}..${e.bottom} de ${j.h}`);
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "item-texto");
  } finally { await contexto.close(); }
});

// ======================= 3. Guarda de saída =======================
test("guarda: navegar pelo hash com alteração não salva pede confirmação na página; o roteador só vê a navegação confirmada", async () => {
  const { contexto, pagina } = await abrir(TELAS[1]);
  try {
    await pagina.evaluate(() => { window.__nav = []; window.addEventListener("hashchange", () => window.__nav.push(location.hash)); });
    // Limpo: navega livre, sem aviso.
    await pagina.evaluate(() => { location.hash = "#/livre"; });
    await pagina.waitForFunction(() => window.__nav.length === 1);
    assert.equal(await visivel(pagina, "#aviso-sair"), false);
    await pagina.evaluate(() => { location.hash = ""; });
    await pagina.waitForFunction(() => window.__nav.length === 2);

    await pagina.fill("#item-texto", "algo digitado");
    await pagina.evaluate(() => { window.__dialogos = 0; window.confirm = () => { window.__dialogos++; return true; }; location.hash = "#/outra"; });
    await pagina.waitForSelector("#aviso-sair:not([hidden])");
    assert.equal(await pagina.evaluate(() => location.hash), "", "a URL deveria voltar para a tela atual");
    assert.deepEqual(await pagina.evaluate(() => window.__nav), ["#/livre", ""], "o roteador não pode ver a navegação barrada");
    assert.equal(await pagina.evaluate(() => window.__dialogos), 0, "confirm() nativo não pode ser usado");
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "aviso-sair-continuar");
    const a = await caixa(pagina, "#aviso-sair");
    const barra = await caixa(pagina, ".barra-fixa");
    assert.ok(a.top >= 0 && a.bottom <= barra.top, "aviso fora da área livre");

    await pagina.click("#aviso-sair-continuar");
    assert.equal(await visivel(pagina, "#aviso-sair"), false);
    assert.equal(await pagina.inputValue("#item-texto"), "algo digitado");

    await pagina.evaluate(() => { location.hash = "#/outra"; });
    await pagina.waitForSelector("#aviso-sair:not([hidden])");
    await pagina.click("#aviso-sair-sair");
    await pagina.waitForFunction(() => window.__nav.length === 3);
    assert.equal(await pagina.evaluate(() => location.hash), "#/outra");
    assert.deepEqual(await pagina.evaluate(() => window.__nav), ["#/livre", "", "#/outra"]);
    // Depois de sair sem salvar o formulário está limpo: navega sem aviso.
    await pagina.evaluate(() => { location.hash = "#/mais"; });
    await pagina.waitForFunction(() => window.__nav.length === 4);
    assert.equal(await visivel(pagina, "#aviso-sair"), false);
  } finally { await contexto.close(); }
});

test("guarda: fechar a aba com alteração não salva dispara beforeunload; limpo não dispara", async () => {
  const { contexto, pagina } = await abrir(TELAS[1]);
  try {
    const tentar = () => pagina.evaluate(() => { const ev = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(ev); return ev.defaultPrevented; });
    assert.equal(await tentar(), false);
    await pagina.fill("#item-texto", "x");
    assert.equal(await tentar(), true);
    // De verdade: fechar a página pede o diálogo do navegador.
    const tipos = [];
    pagina.on("dialog", async (d) => { tipos.push(d.type()); await d.accept(); });
    await pagina.close({ runBeforeUnload: true });
    await new Promise((r) => setTimeout(r, 300));
    assert.deepEqual(tipos, ["beforeunload"]);
  } finally { await contexto.close(); }
});

test("guarda: texto digitado durante a gravação continua protegido (não marca limpo)", async () => {
  const { contexto, pagina } = await abrir(TELAS[1]);
  try {
    await pagina.evaluate(() => {
      const original = Armazenamento.salvarItem;
      Armazenamento.salvarItem = (e, o) => new Promise((r) => setTimeout(r, 500)).then(() => original(e, o));
    });
    await pagina.fill("#item-texto", "abc");
    await pagina.click("#salvar-item");
    await pagina.focus("#item-texto");
    await pagina.keyboard.type("def"); // durante a gravação lenta
    await pagina.waitForFunction(() => document.getElementById("status-itens").textContent.includes("durante a gravação"));
    assert.equal(await pagina.inputValue("#item-texto"), "abcdef");
    const protegido = await pagina.evaluate(() => { const ev = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(ev); return ev.defaultPrevented; });
    assert.equal(protegido, true, "o texto novo ainda não está no banco");
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto), ["abc"]);
    // Salvando de novo (agora sem digitar) fica limpo.
    await pagina.click("#salvar-item");
    await pagina.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
    assert.equal(await pagina.evaluate(() => { const ev = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(ev); return ev.defaultPrevented; }), false);
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto), ["abcdef"]);
  } finally { await contexto.close(); }
});

// ======================= 4. Duas abas =======================
test("duas abas: salvar com item mudado em outra aba é recusado, com erro visível e sem perder nenhuma escrita", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const A = (await abrir(TELAS[1], "claro", { contexto, itens: itens(["Original"]) })).pagina;
  const B = (await abrir(TELAS[1], "claro", { contexto })).pagina;
  try {
    await B.waitForSelector("#lista-itens .item");
    await A.click(".item >> text=Editar");
    await A.waitForFunction(() => document.getElementById("modo-item").textContent === "Editando um item");
    await B.click(".item >> text=Editar");
    await B.waitForFunction(() => document.getElementById("modo-item").textContent === "Editando um item");
    await B.fill("#item-texto", "Da aba B");
    await B.click("#salvar-item");
    await B.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");

    await A.fill("#item-texto", "Da aba A");
    await A.click("#salvar-item");
    await A.waitForFunction(() => document.getElementById("erro-texto").textContent.includes("outra aba"));
    assert.equal(await A.inputValue("#item-texto"), "Da aba A", "o que foi digitado continua na tela");
    assert.equal(await A.evaluate(() => document.getElementById("item-texto").getAttribute("aria-invalid")), "true");
    assert.equal(await A.evaluate(() => document.activeElement.id), "item-texto");
    const c = await caixa(A, "#item-texto"), e = await caixa(A, "#erro-texto"), barra = await caixa(A, ".barra-fixa");
    assert.ok(c.top >= 0 && e.bottom <= barra.top, "erro de duas abas fora da área livre");
    assert.deepEqual((await noBanco(A)).map((i) => i.texto), ["Da aba B"], "a escrita da aba B não pode ser sobrescrita");
    assert.equal(await A.evaluate(() => { const ev = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(ev); return ev.defaultPrevented; }), true, "o texto da aba A ainda está só na tela");

    // Item apagado em outra aba: gravar também é recusado e não ressuscita o item.
    await B.click(".item >> text=Apagar");
    await B.click("[id^=apagar-de-vez]");
    await B.waitForFunction(() => document.getElementById("status-itens").textContent === "Item apagado.");
    await A.click("#salvar-item");
    await A.waitForFunction(() => document.getElementById("erro-texto").textContent.includes("apagado em outra aba"));
    assert.deepEqual(await noBanco(A), []);
  } finally { await contexto.close(); }
});

test("carimbo de atualizadoEm é a hora real (Date.now sem truncar para 32 bits) e cresce a cada gravação", async () => {
  const { contexto, pagina } = await abrir(TELAS[1]);
  try {
    const antes = Date.now(); // relógio-livre: confere o carimbo contra a hora real
    await pagina.fill("#item-texto", "carimbo");
    await pagina.click("#salvar-item");
    await pagina.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
    const [it] = await noBanco(pagina);
    assert.ok(it.atualizadoEm >= antes - 2000 && it.atualizadoEm <= Date.now() + 2000, "carimbo fora da hora real: " + it.atualizadoEm + " vs " + antes); // relógio-livre: idem
    assert.equal(it.criadoEm, it.atualizadoEm);
    await pagina.click(".item >> text=Editar");
    await pagina.waitForFunction(() => document.getElementById("modo-item").textContent === "Editando um item");
    await pagina.fill("#item-texto", "carimbo 2");
    await pagina.click("#salvar-item");
    await pagina.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
    const [it2] = await noBanco(pagina);
    assert.ok(it2.atualizadoEm > it.atualizadoEm && it2.criadoEm === it.criadoEm);
  } finally { await contexto.close(); }
});

test("duas abas: itens novos criados ao mesmo tempo ficam todos (um registro por item)", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const A = (await abrir(TELAS[1], "claro", { contexto })).pagina;
  const B = (await abrir(TELAS[1], "claro", { contexto })).pagina;
  try {
    await Promise.all([A, B].map(async (p, i) => { await p.fill("#item-texto", "da aba " + i); await p.click("#salvar-item"); await p.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo."); }));
    assert.deepEqual((await noBanco(A)).map((i) => i.texto).sort(), ["da aba 0", "da aba 1"]);
  } finally { await contexto.close(); }
});

// ======================= 5. Confirmação ao restaurar =======================
function arquivoBackup(nome, objeto) {
  const caminho = path.join(SAIDA, nome);
  writeFileSync(caminho, typeof objeto === "string" ? objeto : JSON.stringify(objeto));
  return caminho;
}
const envelope = (dados, extra = {}) => ({ app: "prazos-facil", formato: 1, versaoApp: "0.2.0", criadoEm: "2026-11-01T10:05:00-03:00", dados, ...extra });

test("restaurar: mostra contagem e data do arquivo antes de substituir; sem confirmar nada muda; cancelar não altera", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", { itens: itens(["um", "dois"]) });
  try {
    const arq = arquivoBackup("restauro-3.json", envelope({ itens: itens(["a", "b", "c"]) }));
    await pagina.setInputFiles("#arquivo-backup", arq);
    await pagina.waitForSelector("#confirmar-restauro");
    const txt = await pagina.textContent("#confirmar-restauro p");
    assert.match(txt, /O arquivo traz 3 itens, criado em 01\/11\/2026 às 10:05/);
    assert.match(txt, /substitui tudo o que está neste aparelho \(2 itens\)/);
    const a = await caixa(pagina, "#confirmar-restauro");
    const j = await janela(pagina);
    assert.ok(a.top >= 0 && a.bottom <= j.h && a.right <= j.w);
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "btn-cancelar-restauro");
    await new Promise((r) => setTimeout(r, 300));
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto).sort(), ["dois", "um"], "sem confirmar, nada pode mudar");
    await pagina.keyboard.press("Escape");
    await pagina.waitForFunction(() => !document.getElementById("confirmar-restauro"));
    assert.match(await pagina.textContent("#status"), /cancelada/);
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto).sort(), ["dois", "um"]);

    await pagina.setInputFiles("#arquivo-backup", arq);
    await pagina.click("#btn-substituir");
    await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("restaurado"));
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto).sort(), ["a", "b", "c"]);
    assert.equal(await pagina.locator("#lista-itens .item").count(), 3);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("restaurar: backup da versão anterior (0.1.0, sem itens) pede confirmação e funciona", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", { itens: itens(["um"]) });
  try {
    const antigo = arquivoBackup("restauro-0.1.0.json", '{"app":"prazos-facil","formato":1,"versaoApp":"0.1.0","criadoEm":"2026-11-01T09:00:00-03:00","dados":{}}');
    await pagina.setInputFiles("#arquivo-backup", antigo);
    await pagina.waitForSelector("#confirmar-restauro");
    assert.match(await pagina.textContent("#confirmar-restauro p"), /O arquivo está vazio \(traz 0 itens\) e vai apagar tudo/);
    assert.equal((await noBanco(pagina)).length, 1);
    await pagina.click("#btn-substituir");
    await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("restaurado"));
    assert.equal((await noBanco(pagina)).length, 0);
  } finally { await contexto.close(); }
});

test("restaurar: arquivo forjado é recusado com erro visível, sem banner de confirmação e sem alterar nada", async () => {
  const { contexto, pagina } = await abrir(TELAS[0], "claro", { itens: itens(["um", "dois"]) });
  try {
    const ok = itens(["x"])[0];
    const casos = {
      "outro app": [envelope({}, { app: "outro" }), /outro app/],
      "item com texto vazio": [envelope({ itens: [{ ...ok, texto: "" }] }), /obrigat/],
      "item com campo estranho": [envelope({ itens: [{ ...ok, admin: true }] }), /campo desconhecido/],
      "texto com invisível": [envelope({ itens: [{ ...ok, texto: "a\u200Bb" }] }), /invisíve|normalizado/],
      "data infinita": [envelope({ itens: [{ ...ok, atualizadoEm: 1e400 }] }), /faixa válida|não é um backup/],
      "ids repetidos": [envelope({ itens: [ok, ok] }), /id repetido/],
      "itens não é lista": [envelope({ itens: { a: 1 } }), /lista/],
      "poluição de protótipo": ['{"app":"prazos-facil","formato":1,"dados":{"__proto__":{"x":1}}}', /proibidas/],
      "JSON quebrado": ["{", /não é um backup/],
      "formato do futuro": [envelope({}, { formato: 99 }), /mais nova/],
      "texto longo demais": [envelope({ itens: [{ ...ok, texto: "a".repeat(201) }] }), /passa de 200/]
    };
    let n = 0;
    for (const [nome, [conteudo, msg]] of Object.entries(casos)) {
      await pagina.setInputFiles("#arquivo-backup", arquivoBackup("forjado-" + (n++) + ".json", conteudo));
      await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("recusado"));
      assert.match(await pagina.textContent("#status"), msg, nome);
      assert.equal(await pagina.evaluate(() => document.getElementById("status").getAttribute("role")), "alert", nome);
      assert.ok(await visivel(pagina, "#status"), nome);
      const e = await caixa(pagina, "#status"), j = await janela(pagina);
      assert.ok(e.top >= 0 && e.bottom <= j.h && e.right <= j.w + 0.5, "erro fora da janela: " + nome);
      assert.equal(await pagina.locator("#confirmar-restauro").count(), 0, nome);
      assert.deepEqual((await noBanco(pagina)).map((i) => i.texto).sort(), ["dois", "um"], nome);
      await pagina.evaluate(() => { document.getElementById("status").textContent = ""; });
    }
  } finally { await contexto.close(); }
});

test("restaurar: disco cheio na gravação mostra erro e não troca nada (tudo ou nada)", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", { itens: itens(["um", "dois"]) });
  try {
    await pagina.setInputFiles("#arquivo-backup", arquivoBackup("restauro-cheio.json", envelope({ itens: itens(["a", "b", "c"]) })));
    await pagina.waitForSelector("#confirmar-restauro");
    await pagina.evaluate(() => { IDBObjectStore.prototype.put = function () { throw new DOMException("cheio", "QuotaExceededError"); }; });
    await pagina.click("#btn-substituir");
    await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("cheio"));
    assert.equal(await pagina.evaluate(() => document.getElementById("status").getAttribute("role")), "alert");
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto).sort(), ["dois", "um"], "a restauração falhou: os dados antigos têm de continuar");
    assert.equal(await pagina.locator("#confirmar-restauro").count(), 1, "a confirmação continua aberta para tentar de novo");
    assert.equal(await pagina.isDisabled("#btn-substituir"), false);
  } finally { await contexto.close(); }
});

// ======================= 6. Apagar em dois passos =======================
test("apagar item: confirmação ao lado com o que será apagado e atalho de backup; cancelar não apaga; toque duplo apaga uma vez só", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", { itens: itens(["Primeiro", EMAIL_LONGO, "Terceiro"]) });
  try {
    await pagina.evaluate(() => {
      window.__apagou = 0;
      const original = IDBObjectStore.prototype.delete;
      IDBObjectStore.prototype.delete = function () { window.__apagou++; return original.apply(this, arguments); };
      window.__chamadas = 0;
      const apagarItem = Armazenamento.apagarItem;
      Armazenamento.apagarItem = function () { window.__chamadas++; return apagarItem.apply(this, arguments); };
    });
    const segundo = pagina.locator("#lista-itens .item", { hasText: "nome.sobrenome" });
    await segundo.locator("text=Apagar").first().click();
    const aviso = segundo.locator(".banner");
    await aviso.waitFor();
    assert.match(await aviso.locator("p").first().textContent(), /Vai apagar este item: “nome\.sobrenome/);
    assert.ok(await aviso.locator("text=Exportar backup").count() === 1);
    assert.equal((await noBanco(pagina)).length, 3, "o primeiro passo não apaga");
    const a = await caixa(pagina, ".item .banner"), j = await janela(pagina);
    assert.ok(a.right <= j.w + 0.5 && j.sw <= j.w);

    // O atalho exporta o backup.
    const [dl] = await Promise.all([pagina.waitForEvent("download"), aviso.locator("text=Exportar backup").click()]);
    assert.match(dl.suggestedFilename(), /^prazos-facil-backup-/);

    await aviso.locator("text=Cancelar").click();
    assert.equal(await pagina.locator("#lista-itens .item .banner").count(), 0);
    assert.equal((await noBanco(pagina)).length, 3);

    await segundo.locator("text=Apagar").first().click();
    await aviso.waitFor();
    // Dois toques seguidos no mesmo instante.
    await pagina.evaluate(() => { const b = document.querySelector("[id^=apagar-de-vez]"); b.click(); b.click(); });
    await pagina.waitForFunction(() => document.getElementById("status-itens").textContent === "Item apagado.");
    assert.equal(await pagina.evaluate(() => window.__chamadas), 1, "o toque duplo pediu para apagar mais de uma vez");
    assert.equal(await pagina.evaluate(() => window.__apagou), 1, "apagou mais de uma vez");
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto).sort(), ["Primeiro", "Terceiro"]);
  } finally { await contexto.close(); }
});

test("apagar item com disco cheio: erro visível junto da confirmação e nada apagado", async () => {
  const { contexto, pagina } = await abrir(TELAS[0], "claro", { itens: itens(["Primeiro", "Segundo"]) });
  try {
    await pagina.evaluate(() => { window.__delOriginal = IDBObjectStore.prototype.delete; IDBObjectStore.prototype.delete = function () { throw new DOMException("cheio", "QuotaExceededError"); }; });
    await pagina.locator("#lista-itens .item").first().locator("text=Apagar").click();
    await pagina.click("[id^=apagar-de-vez]");
    await pagina.waitForFunction(() => document.querySelector("[id^=apagar-erro]").textContent.includes("cheio"));
    const e = await caixa(pagina, "[id^=apagar-erro]"), j = await janela(pagina);
    assert.ok(e.top >= 0 && e.bottom <= j.h && e.height > 10, "erro de disco cheio fora da vista");
    assert.equal((await noBanco(pagina)).length, 2);
    assert.equal(await pagina.locator("#lista-itens .item").count(), 2);
    // Libera o disco e tenta de novo: agora apaga.
    await pagina.evaluate(() => { IDBObjectStore.prototype.delete = window.__delOriginal; });
    await pagina.click("[id^=apagar-de-vez]");
    await pagina.waitForFunction(() => document.getElementById("status-itens").textContent === "Item apagado.");
    assert.equal((await noBanco(pagina)).length, 1);
  } finally { await contexto.close(); }
});

test("apagar tudo: exige digitar APAGAR literal; variações não valem; mesmo forçando o botão nada é apagado", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", { itens: itens(["um", "dois", "três"]) });
  try {
    await pagina.click("#btn-apagar-tudo");
    await pagina.waitForSelector("[id^=apagar-digitar]");
    assert.match(await pagina.textContent("[id^=apagar-texto]"), /Vai apagar tudo o que está neste aparelho: 3 itens/);
    assert.equal(await pagina.isDisabled("[id^=apagar-de-vez]"), true);
    for (const v of ["apagar", "Apagar", "APAGAR ", " APAGAR", "APAGAR\u200B", "APAG\u00ADAR", "APAGAR\u00A0", "АPAGAR"]) {
      await pagina.fill("[id^=apagar-digitar]", v);
      assert.equal(await pagina.isDisabled("[id^=apagar-de-vez]"), true, JSON.stringify(v));
    }
    // Forçar o botão (devtools) com texto errado: o clique também confere.
    await pagina.fill("[id^=apagar-digitar]", "apagar");
    await pagina.evaluate(() => { const b = document.querySelector("[id^=apagar-de-vez]"); b.disabled = false; b.click(); });
    await new Promise((r) => setTimeout(r, 300));
    assert.equal((await noBanco(pagina)).length, 3);
    await pagina.fill("[id^=apagar-digitar]", "APAGAR");
    assert.equal(await pagina.isDisabled("[id^=apagar-de-vez]"), false);
    await pagina.click("[id^=apagar-de-vez]");
    await pagina.waitForFunction(() => document.getElementById("status-itens").textContent.startsWith("Tudo apagado: 3 itens"));
    assert.equal((await noBanco(pagina)).length, 0);
  } finally { await contexto.close(); }
});

test("apagar tudo: se os dados mudaram em outra aba depois de abrir a confirmação, nada é apagado", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const A = (await abrir(TELAS[1], "claro", { contexto, itens: itens(["um", "dois"]) })).pagina;
  const B = (await abrir(TELAS[1], "claro", { contexto })).pagina;
  try {
    await A.click("#btn-apagar-tudo");
    await A.fill("[id^=apagar-digitar]", "APAGAR");
    await B.fill("#item-texto", "novo na B");
    await B.click("#salvar-item");
    await B.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
    await A.click("[id^=apagar-de-vez]");
    await A.waitForFunction(() => document.querySelector("[id^=apagar-erro]").textContent.includes("outra aba"));
    assert.equal((await noBanco(A)).length, 3);
  } finally { await contexto.close(); }
});

test("apagar tudo com disco cheio: erro visível e nada apagado", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", { itens: itens(["um", "dois"]) });
  try {
    await pagina.evaluate(() => { IDBObjectStore.prototype.clear = function () { throw new DOMException("cheio", "QuotaExceededError"); }; });
    await pagina.click("#btn-apagar-tudo");
    await pagina.fill("[id^=apagar-digitar]", "APAGAR");
    await pagina.click("[id^=apagar-de-vez]");
    await pagina.waitForFunction(() => document.querySelector("[id^=apagar-erro]").textContent.includes("cheio"));
    assert.equal((await noBanco(pagina)).length, 2);
  } finally { await contexto.close(); }
});

// ======================= 7. Tudo aberto, casos difíceis, medido =======================
async function abrirTudo(tela, tema) {
  const ctx = await abrir(tela, tema, { itens: MUITOS });
  const { pagina } = ctx;
  await pagina.evaluate(() => { window.__nav = []; });
  // 1) erro de campo; 2) texto digitado + navegação barrada (aviso de saída); 3) confirmação de apagar item longo;
  // 4) confirmação de apagar tudo; 5) banner de restauração com data estranha e nomes longos; 6) erro de backup no status.
  await pagina.click("#salvar-item");
  await pagina.fill("#item-texto", FRASE_LONGA);
  await pagina.evaluate(() => { location.hash = "#/outra"; });
  await pagina.waitForSelector("#aviso-sair:not([hidden])");
  await pagina.locator("#lista-itens .item", { hasText: "nome.sobrenome" }).locator("text=Apagar").click();
  await pagina.waitForSelector(".item .banner");
  await pagina.click("#btn-apagar-tudo");
  await pagina.waitForSelector("[id^=apagar-digitar]");
  await pagina.fill("[id^=apagar-digitar]", "x".repeat(60));
  const longos = itens([EMAIL_LONGO, FRASE_LONGA]);
  await pagina.setInputFiles("#arquivo-backup", arquivoBackup("tudo-restauro.json", envelope({ itens: longos }, { criadoEm: "x".repeat(300) })));
  await pagina.waitForSelector("#confirmar-restauro");
  return ctx;
}

for (const tela of TELAS) for (const tema of TEMAS) {
  test(`[${tela.nome}/${tema}] tudo aberto com dados difíceis: sem rolagem lateral, nada estoura, controles de 44 px, contraste`, async () => {
    const { contexto, pagina, problemas } = await abrirTudo(tela, tema);
    try {
      const m = await medirLayout(pagina);
      assert.ok(m.sw <= m.w, `rolagem lateral: ${m.sw} > ${m.w}`);
      assert.deepEqual(m.fora, [], "elementos fora da janela");
      assert.deepEqual(m.estoura, [], "texto estoura a caixa");
      assert.deepEqual(m.pequenos, [], "controles menores que 44 px");
      const cores = await contrasteNaTela(pagina, [".erro", ".banner p", ".banner label", ".btn.perigo", ".btn.primario", ".btn.sm", ".dica", ".item-texto", ".rotulo", "#status"]);
      const ruins = Object.entries(cores).filter(([, r]) => r < 4.5);
      assert.deepEqual(ruins, [], "contraste abaixo de 4,5");
      assert.ok(Object.keys(cores).length >= 7, "o teste precisa medir de verdade: " + Object.keys(cores));
      const textoRestauro = await pagina.textContent("#confirmar-restauro p");
      assert.match(textoRestauro, /data não informada/, "data estranha do arquivo não pode ir para a tela");
      await pagina.screenshot({ path: path.join(SAIDA, `tudo-aberto-${tela.nome}-${tema}.png`), fullPage: true });
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

// ======================= 8. Leva curta (0.2.0) =======================
test("apagar item: se outra aba editou o item depois de abrir o 'Apagar', confirmar dá erro visível e o item fica", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 } });
  const A = (await abrir(TELAS[1], "claro", { contexto, itens: itens(["Original"]) })).pagina;
  const B = (await abrir(TELAS[1], "claro", { contexto })).pagina;
  try {
    await B.waitForSelector("#lista-itens .item");
    await B.click(".item >> text=Apagar");
    await B.waitForSelector(".item .banner [id^=apagar-de-vez]");
    // A edita o item enquanto o aviso está aberto na B.
    await A.click(".item >> text=Editar");
    await A.waitForFunction(() => document.getElementById("modo-item").textContent === "Editando um item");
    await A.fill("#item-texto", "Editado na aba A");
    await A.click("#salvar-item");
    await A.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
    await B.click("[id^=apagar-de-vez]");
    await B.waitForFunction(() => document.querySelector(".item .banner .erro")?.textContent.includes("outra aba"));
    assert.equal(await B.locator("#lista-itens .item .banner .erro").isVisible(), true, "erro visível junto da confirmação");
    assert.equal(await B.textContent("#status-itens"), "", "não pode dizer que apagou");
    assert.deepEqual((await noBanco(B)).map((i) => i.texto), ["Editado na aba A"], "o item editado na outra aba precisa ficar");
  } finally { await contexto.close(); }
});

test("texto só com caracteres sem glifo (Hangul vazio + braille vazio) é recusado na tela e no backup", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro");
  try {
    await pagina.fill("#item-texto", "\u3164\u2800");
    await pagina.click("#salvar-item");
    await pagina.waitForFunction(() => document.getElementById("erro-texto").textContent.includes("letras ou números visíveis"));
    assert.equal(await pagina.getAttribute("#item-texto", "aria-invalid"), "true");
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "item-texto");
    assert.deepEqual(await noBanco(pagina), []);
    // Invisível no meio: a tela normaliza (tira) e grava "ab".
    await pagina.fill("#item-texto", "a\u3164b");
    await pagina.click("#salvar-item");
    await pagina.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto), ["ab"]);
    // Backup com o mesmo texto: recusado, sem banner de confirmação, nada muda.
    for (const [nome, texto] of [["so-invisivel", "\u3164\u2800"], ["invisivel-no-meio", "a\u3164b"]]) {
      await pagina.setInputFiles("#arquivo-backup", arquivoBackup("glifo-" + nome + ".json", envelope({ itens: itens([texto]) })));
      await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("Backup recusado"));
      assert.equal(await pagina.locator("#confirmar-restauro").count(), 0, nome);
      assert.deepEqual((await noBanco(pagina)).map((i) => i.texto), ["ab"], nome);
      await pagina.evaluate(() => { document.getElementById("status").textContent = ""; });
    }
    assert.match(await pagina.evaluate(() => document.getElementById("status").textContent), /^$/);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("restaurar backup com texto digitado e não salvo: o texto fica e a guarda continua valendo", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", { itens: itens(["um"]) });
  try {
    await pagina.fill("#item-texto", "rascunho que não pode sumir");
    await pagina.setInputFiles("#arquivo-backup", arquivoBackup("restauro-sujo.json", envelope({ itens: itens(["a", "b"]) })));
    await pagina.click("#btn-substituir");
    await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("restaurado"));
    await pagina.waitForFunction(() => document.querySelectorAll("#lista-itens .item").length === 2);
    assert.equal(await pagina.inputValue("#item-texto"), "rascunho que não pode sumir", "o texto digitado foi apagado pela restauração");
    assert.equal(await pagina.evaluate(() => { const ev = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(ev); return ev.defaultPrevented; }), true, "a guarda foi limpa");
    // Salvar o rascunho cria item novo (não tenta editar o item que não existe mais).
    await pagina.click("#salvar-item");
    await pagina.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto).sort(), ["a", "b", "rascunho que não pode sumir"]);
  } finally { await contexto.close(); }
});

test("restaurar backup com formulário limpo continua limpando (sem rascunho a proteger)", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", { itens: itens(["um"]) });
  try {
    await pagina.click(".item >> text=Editar");
    await pagina.waitForFunction(() => document.getElementById("item-texto").value === "um");
    await pagina.setInputFiles("#arquivo-backup", arquivoBackup("restauro-limpo.json", envelope({ itens: itens(["a"]) })));
    await pagina.click("#btn-substituir");
    await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("restaurado"));
    assert.equal(await pagina.inputValue("#item-texto"), "");
    assert.equal(await pagina.evaluate(() => document.getElementById("modo-item").textContent), "Novo item");
  } finally { await contexto.close(); }
});

test("[320] aviso de apagar: nenhum botão passa de 48 px de altura (Exportar backup numa linha) e nada estoura", async () => {
  const { contexto, pagina } = await abrir(TELAS[0], "claro", { itens: itens([EMAIL_LONGO]) });
  try {
    await pagina.click(".item >> text=Apagar");
    await pagina.waitForSelector(".item .banner [id^=apagar-exportar]");
    const alturas = await pagina.evaluate(() => [...document.querySelectorAll(".item .banner button")].map((b) => ({ id: b.id, h: b.getBoundingClientRect().height, r: b.getBoundingClientRect().right })));
    assert.equal(alturas.length, 3);
    for (const b of alturas) { assert.ok(b.h <= 48.5, b.id + " com " + b.h + " px (quebrou em 2 linhas)"); assert.ok(b.r <= 320.5, b.id + " estoura"); }
    const j = await janela(pagina);
    assert.ok(j.sw <= j.w);
  } finally { await contexto.close(); }
});

test("tela baixa (390×420) com 30 itens: digitar e apertar Enter grava (a barra é estática e fica longe)", async () => {
  const lista = itens(Array.from({ length: 30 }, (_, i) => "Item " + (i + 1)));
  const { contexto, pagina } = await abrir({ nome: "baixa", largura: 390, altura: 420 }, "claro", { itens: lista });
  try {
    assert.equal(await pagina.evaluate(() => getComputedStyle(document.querySelector(".barra-fixa")).position), "static", "em tela baixa a barra é estática");
    await pagina.click("#item-texto");
    await pagina.keyboard.type("Gravado com Enter");
    await pagina.keyboard.press("Enter");
    await pagina.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
    const textos = (await noBanco(pagina)).map((i) => i.texto);
    assert.equal(textos.length, 31);
    assert.ok(textos.includes("Gravado com Enter"));
    assert.equal(await pagina.inputValue("#item-texto"), "", "formulário limpo depois de gravar");
    // Enter com campo vazio mostra o erro junto do campo (não grava nada).
    await pagina.keyboard.press("Enter");
    await pagina.waitForFunction(() => document.getElementById("erro-texto").textContent.length > 0);
    assert.equal((await noBanco(pagina)).length, 31);
  } finally { await contexto.close(); }
});
