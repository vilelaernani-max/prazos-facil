// 0.8.2 (docs/spec/0.8.2.md), no navegador de verdade: o valor do resumo nunca fica menor que 1rem, nunca quebra dentro do número e nunca passa do cartão (160 a 1280 px, claro e escuro).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servirHospedeira as servir, abrirNavegador } from "./ajuda.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const MEDIR = ([valor, id]) => {
  const antes = document.documentElement.scrollWidth;
  const r = Resumo.montar({ id, titulo: "Falta receber hoje", valor, detalhe: "2 de 3", periodo: "Hoje" }).elemento;
  document.getElementById("demo-agenda").prepend(r);
  const v = r.querySelector(".resumo-valor"), caixa = r.getBoundingClientRect(), pad = parseFloat(getComputedStyle(r).paddingRight);
  const numero = v.lastElementChild, faixa = document.createRange();
  faixa.selectNodeContents(numero);
  const retNum = [...faixa.getClientRects()].filter((x) => x.width > 0);
  faixa.selectNodeContents(v);
  const todos = [...faixa.getClientRects()].filter((x) => x.width > 0);
  return {
    texto: v.textContent, tamanho: parseFloat(getComputedStyle(v).fontSize),
    linhasNumero: new Set(retNum.map((x) => Math.round(x.top))).size,
    linhasValor: new Set(todos.map((x) => Math.round(x.top))).size,
    rolaDentro: v.scrollWidth > v.clientWidth,
    fora: todos.some((x) => x.right > caixa.right - pad + 0.5 || x.left < caixa.left + pad - 0.5),
    cartao: r.scrollWidth <= r.clientWidth, pagina: document.documentElement.scrollWidth <= Math.max(antes, innerWidth),
  };
};
const CASOS = [0, 115, -5, 12345678.9, 88888888.88, -88888888.88];

for (const largura of [160, 195, 320, 390, 1280]) for (const tema of ["claro", "escuro"]) {
  test(`CA-1 [${largura} px/${tema}] valor nunca menor que 16 px, número numa linha só, dentro do cartão`, async () => {
    const contexto = await navegador.newContext({ viewport: { width: largura, height: 800 }, deviceScaleFactor: 1 });
    const pagina = await contexto.newPage();
    if (tema === "escuro") await pagina.addInitScript(() => localStorage.setItem("familia:tema", "escuro"));
    await pagina.goto(site.url);
    await pagina.waitForSelector('html[data-pronto="1"]');
    try {
      for (const [i, valor] of CASOS.entries()) {
        const m = await pagina.evaluate(MEDIR, [valor, "v" + i]);
        assert.ok(m.tamanho >= 16, `"${m.texto}" com ${m.tamanho}px`);
        assert.equal(m.linhasNumero, 1, `o número de "${m.texto}" quebrou em ${m.linhasNumero} linhas`);
        if (largura >= 320) assert.ok(!m.rolaDentro && !m.fora, `"${m.texto}" passa do cartão`);
        else assert.ok(m.rolaDentro === m.fora, `"${m.texto}": ou cabe no cartão ou rola dentro do próprio valor (rola ${m.rolaDentro}, fora ${m.fora})`);
        assert.ok(m.cartao, `"${m.texto}" faz o cartão rolar`);
        assert.ok(m.pagina, `"${m.texto}" alarga a página`);
        if (largura >= 320) assert.equal(m.linhasValor, 1, `"${m.texto}" devia caber numa linha`);
        if (largura >= 320 && (valor === 0 || valor === 115)) assert.ok(m.tamanho >= (largura === 320 ? 24 : 30), `"${m.texto}" encolheu para ${m.tamanho}px`);
        if (largura === 1280) assert.equal(m.tamanho, 34, "2 rem (letra de 17 px) quando cabe");
      }
    } finally { await contexto.close(); }
  });
}

test("CA-3: tela de 160 px com o valor que não cabe nem no piso: rola dentro do valor, o cartão e a página não passam", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 160, height: 800 } });
  const pagina = await contexto.newPage();
  await pagina.goto(site.url); await pagina.waitForSelector('html[data-pronto="1"]');
  try {
    const m = await pagina.evaluate(MEDIR, [12345678.9, "rola"]);
    assert.ok(m.rolaDentro && m.cartao && m.pagina, JSON.stringify(m));
  } finally { await contexto.close(); }
});

test("CA-2: no piso, o valor longo quebra só entre o R$ e o número, e o texto continua R$ + espaço + número", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 230, height: 800 } });
  const pagina = await contexto.newPage();
  await pagina.goto(site.url); await pagina.waitForSelector('html[data-pronto="1"]');
  try {
    const m = await pagina.evaluate(MEDIR, [12345678.9, "piso"]);
    assert.equal(m.texto, "R$ 12.345.678,90"); assert.equal(m.tamanho, 17, "1 rem = 17 px"); assert.equal(m.linhasValor, 2, "R$ numa linha e o número na outra"); assert.equal(m.linhasNumero, 1);
  } finally { await contexto.close(); }
});
