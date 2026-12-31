// 0.8.1 (docs/spec/0.8.1.md; os tamanhos e o piso de 160 e 195 px passaram para leva82 na 0.8.2), no navegador de verdade: o valor do resumo nunca quebra no meio dos dígitos (CA-1), letra grande (CA-2), fontes carregam (CA-6), atualizar sem escrita à toa (CA-4) e texto torto (CA-5).
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servirHospedeira as servir, abrirNavegador } from "./ajuda.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

async function abrir(largura, tema, altura = 800) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, deviceScaleFactor: 1 });
  const pagina = await contexto.newPage();
  if (tema === "escuro") await pagina.addInitScript(() => localStorage.setItem("familia:tema", "escuro"));
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  return { contexto, pagina };
}

// Mede o valor: linhas (tops distintos dos retângulos do texto), se passa do cartão e da página.
const MEDIR = ([valor, id]) => {
  const antes = document.documentElement.scrollWidth;
  const r = Resumo.montar({ id, titulo: "Falta receber hoje", valor, detalhe: "2 de 3", periodo: "Hoje" }).elemento;
  document.getElementById("demo-agenda").prepend(r);
  const v = r.querySelector(".resumo-valor"), caixa = r.getBoundingClientRect(), faixa = document.createRange();
  faixa.selectNodeContents(v);
  const retangulos = [...faixa.getClientRects()].filter((x) => x.width > 0);
  const linhas = new Set(retangulos.map((x) => Math.round(x.top))).size;
  const fora = retangulos.some((x) => x.right > caixa.right - parseFloat(getComputedStyle(r).paddingRight) + 0.5 || x.left < caixa.left - 0.5);
  return { texto: v.textContent, linhas, fora, cartao: r.scrollWidth <= r.clientWidth, pagina: document.documentElement.scrollWidth <= Math.max(antes, innerWidth), dentro: caixa.right <= innerWidth + 0.5, tamanho: parseFloat(getComputedStyle(v).fontSize) };
};

for (const largura of [320, 390]) for (const tema of ["claro", "escuro"]) for (const valor of [115, 12345678.9]) {
  test(`CA-1 [${largura} px/${tema}] valor ${valor}: uma linha só (nenhum dígito cortado), dentro do cartão, sem rolagem lateral`, async () => {
    const { contexto, pagina } = await abrir(largura, tema);
    try {
      const m = await pagina.evaluate(MEDIR, [valor, "medida"]);
      assert.equal(m.linhas, 1, `"${m.texto}" ocupa ${m.linhas} linhas`);
      assert.ok(!m.fora, `"${m.texto}" passa do cartão`);
      assert.ok(m.cartao, "o cartão rola para o lado"); assert.ok(m.pagina, "a página fica mais larga"); assert.ok(m.dentro, "cartão fora da tela");
      assert.match(m.texto, /^R\$ [\d.]+,\d\d$/, "R$, espaço e número (desde a 0.8.2 o espaço quebra só no piso; ver leva82)");
    } finally { await contexto.close(); }
  });
}

test("CA-1: o valor curto aparece maior que o valor longo na mesma largura (o tamanho segue o tamanho do texto)", async () => {
  const { contexto, pagina } = await abrir(320, "claro");
  try {
    const curto = await pagina.evaluate(MEDIR, [115, "curto"]), longo = await pagina.evaluate(MEDIR, [12345678.9, "longo"]);
    assert.ok(curto.tamanho > longo.tamanho + 4, `curto ${curto.tamanho}px, longo ${longo.tamanho}px`);
  } finally { await contexto.close(); }
});

test("CA-1: valor negativo e número simples também ficam numa linha em 320 px", async () => {
  const { contexto, pagina } = await abrir(320, "claro");
  try {
    for (const v of [-1234.5, { numero: 1234567.25 }]) {
      const m = await pagina.evaluate(MEDIR, [v, "n" + (typeof v === "number" ? "a" : "b")]);
      assert.equal(m.linhas, 1, m.texto); assert.ok(!m.fora && m.cartao, m.texto);
    }
  } finally { await contexto.close(); }
});

test("CA-2: o tamanho do valor é em rem e cresce com a letra (150% e 200% da letra) onde o cartão tem espaço", async () => {
  const { contexto, pagina } = await abrir(1280, "claro", 900);
  try {
    const t = [];
    for (const z of ["100%", "150%", "200%"]) { await pagina.evaluate((z) => { document.documentElement.style.fontSize = z; }, z); t.push((await pagina.evaluate(MEDIR, [115, "z" + z.slice(0, 3)])).tamanho); }
    assert.ok(t[1] > t[0] * 1.4 && t[2] > t[0] * 1.9, "tamanhos " + t.join(", "));
    assert.equal(t[0], 32, "2 rem na letra normal quando cabe");
  } finally { await contexto.close(); }
});

test("CA-6: as três fontes da família carregam de verdade (document.fonts) e o corpo e o título usam as fontes certas", async () => {
  const { contexto, pagina } = await abrir(390, "claro");
  try {
    const r = await pagina.evaluate(async () => {
      await Promise.all([...document.fonts].map((f) => f.load()));
      await document.fonts.ready;
      return { faces: [...document.fonts].map((f) => f.family.replace(/"/g, "") + " " + f.weight + " " + f.status), checks: ['400 1em "Atkinson Hyperlegible"', '700 1em "Atkinson Hyperlegible"', '700 1em "Bricolage Grotesque"'].map((x) => document.fonts.check(x)) };
    });
    assert.deepEqual(r.faces.sort(), ["Atkinson Hyperlegible 400 loaded", "Atkinson Hyperlegible 700 loaded", "Bricolage Grotesque 700 loaded"]);
    assert.deepEqual(r.checks, [true, true, true]);
  } finally { await contexto.close(); }
});

test("CA-4: atualizar não mexe no texto quando ele não mudou (a leitora de tela não repete), e mexe quando mudou", async () => {
  const { contexto, pagina } = await abrir(390, "claro");
  try {
    const r = await pagina.evaluate(() => {
      const x = Resumo.montar({ id: "aria", titulo: "T", valor: 10, detalhe: "d", periodo: "Hoje" });
      document.body.append(x.elemento);
      let n = 0; const o = new MutationObserver((l) => { n += l.length; }); o.observe(x.elemento, { subtree: true, childList: true, characterData: true, attributes: true });
      const contar = (f) => new Promise((ok) => { n = 0; f(); setTimeout(() => ok(n), 30); });
      return (async () => ({
        igual: await contar(() => x.atualizar({ titulo: "T", valor: 10, detalhe: "d", periodo: "Hoje" })),
        trocou: await contar(() => x.atualizar({ valor: 11 })),
        traco: await contar(() => x.atualizar({ valor: "lixo" })),
        tracoRepetido: await contar(() => x.atualizar({ valor: NaN })),
      }))();
    });
    assert.equal(r.igual, 0, "escreveu sem mudar"); assert.ok(r.trocou > 0, "não escreveu o valor novo"); assert.ok(r.traco > 0, "não escreveu o traço"); assert.equal(r.tracoRepetido, 0, "traço repetido escreveu de novo");
  } finally { await contexto.close(); }
});

test("CA-5: false, NaN, null e undefined em título, detalhe e período ficam vazios; 0 continua 0; número simples sem -0", async () => {
  const { contexto, pagina } = await abrir(390, "claro");
  try {
    const r = await pagina.evaluate(() => {
      const ler = (v) => { const e = Resumo.montar({ id: "x", titulo: v, valor: 1, detalhe: v, periodo: v }).elemento; return [e.children[0].textContent, e.children[2].textContent, e.children[2].hidden, e.children[3].hidden]; };
      const n = (v) => Resumo.montar({ id: "n", titulo: "t", valor: { numero: v } }).elemento.querySelector(".resumo-valor").textContent;
      return { vazios: [false, NaN, null, undefined, ""].map(ler), zero: ler(0), n: [-0, 0, -0.0001, 0.5, -3].map(n), esperado: [Formatos.numero(0), Formatos.numero(0), Formatos.numero(-0.0001), "0,5", "-3"] };
    });
    for (const v of r.vazios) assert.deepEqual(v, ["", "", true, true]);
    assert.deepEqual(r.zero.slice(0, 2), ["0", "0"]); assert.ok(!r.zero[2] && !r.zero[3], "0 aparece");
    assert.deepEqual(r.n, r.esperado); assert.equal(r.n[0], "0");
  } finally { await contexto.close(); }
});
