// Abertura de 3,0 s (padrão da família, JERVIS-CRADIO docs/PADRAO-ABERTURA.md) no navegador de verdade: tempos, versão curta, toque, reduzir movimento e frase em uma linha.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servir, abrirNavegador } from "./ajuda.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

// abrirNavegador já marca a sessão como "abertura vista"; aqui a marca sai antes de a página rodar (o script entra depois do dela).
async function abrir({ largura = 390, altura = 844, tema = "claro", calmo = false, jaVista = false } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, serviceWorkers: "block", locale: "pt-BR", reducedMotion: calmo ? "reduce" : "no-preference" });
  await contexto.addInitScript(([vista, t]) => { try { if (!vista && !sessionStorage.getItem("teste-limpou")) { sessionStorage.removeItem("prazos-facil:abertura"); sessionStorage.setItem("teste-limpou", "1"); } localStorage.setItem("familia:tema", t); } catch (e) {} }, [jaVista, tema]);
  const pagina = await contexto.newPage(), problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  const t0 = performance.now();
  await pagina.goto(site.url, { waitUntil: "commit" });
  return { contexto, pagina, problemas, t0 };
}
const sumiu = (pagina) => pagina.waitForFunction(() => !document.getElementById("abertura"), null, { timeout: 8000 });

test("primeira abertura: o selo, o nome e a frase aparecem e a abertura sai entre 2,6 e 3,8 s", async () => {
  const { contexto, pagina, problemas, t0 } = await abrir();
  try {
    await pagina.waitForSelector("#abertura .ab-frase");
    assert.equal(await pagina.locator("#abertura").getAttribute("aria-hidden"), "true");
    assert.match(await pagina.innerText("#abertura"), /Prazos\s+Fácil[\s\S]*Prazos e protocolos no bolso/);
    await sumiu(pagina);
    const dt = performance.now() - t0;
    assert.ok(dt >= 2600 && dt <= 3800, "saiu em " + dt + " ms");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("recarregar na mesma sessão: versão curta, fora em até 1,5 s", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    await pagina.waitForSelector("#abertura");
    await sumiu(pagina);
    const t1 = performance.now();
    await pagina.reload({ waitUntil: "commit" });
    await pagina.waitForSelector("#abertura.curta", { state: "attached" });
    await sumiu(pagina);
    assert.ok(performance.now() - t1 <= 1500, "versão curta demorou " + (performance.now() - t1));
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("toque com o app pronto: sai em menos de 0,7 s", async () => {
  const { contexto, pagina } = await abrir();
  try {
    await pagina.waitForSelector('html[data-pronto="1"]');
    await pagina.waitForSelector("#abertura");
    const t1 = performance.now();
    await pagina.mouse.click(100, 100);
    await sumiu(pagina);
    assert.ok(performance.now() - t1 < 700, "saiu em " + (performance.now() - t1));
  } finally { await contexto.close(); }
});

test("reduzir movimento: nome e frase visíveis desde o início e saída entre 1,0 e 1,8 s", async () => {
  const { contexto, pagina, t0 } = await abrir({ calmo: true });
  try {
    await pagina.waitForSelector("#abertura .ab-frase");
    const o = await pagina.evaluate(() => [".ab-nome", ".ab-frase"].map((s) => getComputedStyle(document.querySelector(s)).opacity));
    assert.deepEqual(o, ["1", "1"]);
    await sumiu(pagina);
    const dt = performance.now() - t0;
    assert.ok(dt >= 1000 && dt <= 1800, "saiu em " + dt);
  } finally { await contexto.close(); }
});

for (const largura of [320, 390, 1280]) for (const tema of ["claro", "escuro"]) {
  test(`[${largura} ${tema}] a frase e o nome cabem em uma linha, sem rolagem lateral, e o app fica por baixo`, async () => {
    const { contexto, pagina } = await abrir({ largura, tema });
    try {
      await pagina.waitForSelector("#abertura .ab-frase");
      await pagina.waitForTimeout(2000);
      const m = await pagina.evaluate(() => {
        const linhas = (s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(); return { h: r.height, lh: parseFloat(getComputedStyle(e).lineHeight) || parseFloat(getComputedStyle(e).fontSize) * 1.2, dir: r.right, esq: r.left }; };
        return { nome: linhas(".ab-nome"), frase: linhas(".ab-frase"), rolagem: document.documentElement.scrollWidth <= innerWidth, w: innerWidth, fundo: getComputedStyle(document.getElementById("abertura")).backgroundColor, cor: getComputedStyle(document.querySelector(".ab-nome span")).color };
      });
      for (const k of ["nome", "frase"]) { assert.ok(m[k].h <= m[k].lh * 1.5, k + " quebrou de linha: " + JSON.stringify(m[k])); assert.ok(m[k].esq >= 0 && m[k].dir <= m.w, k + " estourou"); }
      assert.ok(m.rolagem);
      assert.equal(m.cor, tema === "claro" ? "rgb(71, 101, 11)" : "rgb(204, 230, 153)");
      assert.equal(m.fundo, tema === "claro" ? "rgb(238, 243, 241)" : "rgb(17, 28, 24)");
      await sumiu(pagina);
      assert.equal(await pagina.evaluate(() => document.documentElement.getAttribute("data-pronto")), "1", "o app carregou por baixo");
    } finally { await contexto.close(); }
  });
}
