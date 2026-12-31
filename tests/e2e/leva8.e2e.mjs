// 0.8.0 (docs/spec/0.8.0.md), no navegador de verdade: ícones sem perda (CA-2), resumo no topo (CA-4 a CA-9). 320, 390x844, 1280, claro e escuro, e letra grande em 160 a 320 px.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servirHospedeira as servir, abrirNavegador, TELAS } from "./ajuda.mjs";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";

const RAIZ = process.env.MOLDE_RAIZ || new URL("../..", import.meta.url).pathname;
const IMPRESSAO = JSON.parse(readFileSync(RAIZ + "/tests/fixtures/peso-sem-perda.json", "utf8"));

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const TRES = TELAS.filter((t) => ["celular-320", "celular-390", "desktop-1280"].includes(t.nome));
const LONGO = "x".repeat(120);

async function abrir(tela, tema) {
  const contexto = await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, deviceScaleFactor: 1 });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") problemas.push("console: " + m.text()); });
  if (tema === "escuro") await pagina.addInitScript(() => localStorage.setItem("familia:tema", "escuro"));
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  return { contexto, pagina, problemas };
}
const luz = (c) => { const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { v = +v / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contraste = (a, b) => { const [x, y] = [luz(a), luz(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

test("CA-2: os pixels dos quatro ícones PNG são os da 0.7.2 (recompressão sem perda)", async () => {
  const { contexto, pagina } = await abrir(TRES[0], "claro");
  try {
    for (const [nome, [w, h, hash]] of Object.entries(IMPRESSAO.icones)) {
      const r = await pagina.evaluate(async (u) => { const i = new Image(); i.src = u; await i.decode(); const c = document.createElement("canvas"); c.width = i.naturalWidth; c.height = i.naturalHeight; const x = c.getContext("2d"); x.drawImage(i, 0, 0); const d = x.getImageData(0, 0, c.width, c.height).data; let s = ""; for (let k = 0; k < d.length; k += 8192) s += String.fromCharCode(...d.subarray(k, k + 8192)); return [c.width, c.height, btoa(s)]; }, "icones/" + nome);
      assert.deepEqual([r[0], r[1], createHash("sha256").update(Buffer.from(r[2], "base64")).digest("hex").slice(0, 16)], [w, h, hash], nome);
    }
  } finally { await contexto.close(); }
});

for (const tela of TRES) for (const tema of ["claro", "escuro"]) {
  test(`[${tela.nome}/${tema}] resumo na demonstração: vem antes dos blocos, título, valor em moeda, detalhe e período, contraste de 4,5 ou mais e sem rolagem horizontal`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, tema);
    try {
      const m = await pagina.evaluate(() => {
        const r = document.querySelector("#demo-agenda > section.resumo"), cs = (e) => getComputedStyle(e), f = (s) => r.querySelector(s);
        return {
          primeiro: document.getElementById("demo-agenda").firstElementChild === r, antesDosBlocos: !!(r.compareDocumentPosition(document.querySelector("#demo-agenda details")) & Node.DOCUMENT_POSITION_FOLLOWING),
          rotulo: document.getElementById(r.getAttribute("aria-labelledby")).textContent, textos: [...r.children].map((e) => e.className + "=" + e.textContent), live: f(".resumo-valor").getAttribute("aria-live"),
          fundo: cs(r).backgroundColor, cores: [".resumo-titulo", ".resumo-valor", ".resumo-detalhe", ".resumo-periodo"].map((s) => cs(f(s)).color),
          rolagem: document.documentElement.scrollWidth, largura: innerWidth, dentro: r.getBoundingClientRect().right <= innerWidth + 0.5,
        };
      });
      assert.ok(m.primeiro && m.antesDosBlocos, "o resumo é o primeiro da demonstração");
      assert.equal(m.rotulo, "Falta receber hoje");
      assert.match(m.textos[1], /^resumo-valor=R\$\s115,00$/);
      assert.deepEqual([m.textos[0], m.textos[2], m.textos[3]], ["resumo-titulo=Falta receber hoje", "resumo-detalhe=2 de 3 horários por pagar", "resumo-periodo=Período: Hoje"]);
      assert.equal(m.live, "polite");
      for (const c of m.cores) assert.ok(contraste(m.fundo, c) >= 4.5, `${c} sobre ${m.fundo}: ${contraste(m.fundo, c).toFixed(2)}:1`);
      assert.ok(m.dentro && m.rolagem <= m.largura, `rolagem horizontal ${m.rolagem} > ${m.largura}`);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

const pesado = (longo) => `Resumo.montar({ id: "teste", titulo: "${longo}", valor: 123456789012.5, detalhe: "${longo}", periodo: "${longo}" })`;
for (const largura of [160, 200, 240, 320, 390]) for (const zoom of ["100%", "200%", "300%"]) {
  test(`resumo com texto de 120 letras sem espaço e valor enorme, letra a ${zoom} em ${largura} px: nada passa da tela nem do cartão e a página não fica mais larga por causa dele`, async () => {
    const { contexto, pagina } = await abrir({ nome: "z", largura, altura: 640 }, "claro");
    try {
      const antes = await pagina.evaluate((z) => { document.documentElement.style.fontSize = z; return document.documentElement.scrollWidth; }, zoom);   // o resto da página pode rolar com letra enorme; o resumo não pode piorar
      await pagina.evaluate(([longo]) => { const r = Resumo.montar({ id: "teste", titulo: longo, valor: 123456789012.5, detalhe: longo, periodo: longo }).elemento; r.id = "estresse"; document.getElementById("demo-agenda").prepend(r); }, [LONGO]);
      const m = await pagina.evaluate((antes) => { const r = document.getElementById("estresse"), b = r.getBoundingClientRect(); return { dentro: b.left >= 0 && b.right <= innerWidth + 0.5, proprio: r.scrollWidth <= r.clientWidth, doc: document.documentElement.scrollWidth <= Math.max(antes, innerWidth), fora: [...r.querySelectorAll("*")].filter((e) => !e.parentElement.classList.contains("resumo-valor")).filter((e) => { const x = e.getBoundingClientRect(); return x.width && (x.right > b.right + 0.5 || x.left < b.left - 0.5); }).map((e) => e.className) }; }, antes);
      assert.ok(m.dentro, "resumo fora da tela"); assert.ok(m.proprio, "o resumo rola para o lado"); assert.ok(m.doc, "o resumo alarga a página"); assert.deepEqual(m.fora, [], "elemento fora do resumo");
    } finally { await contexto.close(); }
  });
}

test("resumo: HTML no título, no detalhe e no período vira texto; id inválido (inclusive nome de Object.prototype e HTML) é recusado", async () => {
  const { contexto, pagina } = await abrir(TRES[1], "claro");
  try {
    const r = await pagina.evaluate(() => {
      const h = "<img src=x onerror=window.__xss=1><b>x</b>";
      const e = Resumo.montar({ id: "html", titulo: h, valor: 1, detalhe: h, periodo: h }).elemento; document.body.append(e);
      const recusas = ["", "A", "a b", "<b>", "constructor", "x".repeat(41), undefined, null, 5].map((id) => { try { Resumo.montar({ id }); return "passou"; } catch (x) { return x.name + ":" + x.message; } });
      return { filhos: e.querySelectorAll("img,b").length, texto: e.querySelector(".resumo-detalhe").textContent === h, periodo: e.querySelector(".resumo-periodo").textContent, xss: window.__xss === undefined, recusas };
    });
    assert.equal(r.filhos, 0); assert.ok(r.texto); assert.ok(r.xss); assert.equal(r.periodo, "Período: <img src=x onerror=window.__xss=1><b>x</b>");
    assert.deepEqual(r.recusas, ["RangeError:resumo:id-invalido", "RangeError:resumo:id-invalido", "RangeError:resumo:id-invalido", "RangeError:resumo:id-invalido", "passou", "RangeError:resumo:id-invalido", "RangeError:resumo:id-invalido", "RangeError:resumo:id-invalido", "RangeError:resumo:id-invalido"].map((x, i) => i === 4 ? "passou" : x));
  } finally { await contexto.close(); }
});

test("resumo: valor torto (ausente, NaN, infinito, texto, objeto sem número) vira traço, nunca NaN nem undefined; { numero } sai por Formatos.numero; detalhe e período vazios somem", async () => {
  const { contexto, pagina } = await abrir(TRES[1], "claro");
  try {
    const r = await pagina.evaluate(() => {
      const v = (valor) => Resumo.montar({ id: "v", titulo: "t", valor }).elemento.querySelector(".resumo-valor").textContent;
      const sem = Resumo.montar({ id: "s", titulo: "t", valor: 1, detalhe: "", periodo: "" }).elemento;
      return { tortos: [undefined, null, NaN, Infinity, -Infinity, "12", {}, { numero: "3" }, { numero: NaN }, []].map(v), numero: v({ numero: 12345.6 }), zero: v(0), negativo: v(-5), semDetalhe: sem.querySelector(".resumo-detalhe").hidden, semPeriodo: sem.querySelector(".resumo-periodo").hidden, esperadoNumero: Formatos.numero(12345.6), esperadoZero: Formatos.moeda(0), esperadoNeg: Formatos.moeda(-5), traco: Idioma.t("resumo.sem-valor") };
    });
    assert.deepEqual(r.tortos, Array(10).fill(r.traco)); assert.equal(r.traco, "—");
    assert.equal(r.numero, r.esperadoNumero); assert.equal(r.zero, r.esperadoZero.replace("\u00a0", " ")); assert.equal(r.negativo, r.esperadoNeg.replace("\u00a0", " "));   // 0.8.2: espaço comum depois do R$ no Resumo
    assert.ok(r.semDetalhe && r.semPeriodo, "detalhe e período vazios não aparecem");
  } finally { await contexto.close(); }
});

test("resumo: atualizar troca só os campos recebidos, mantém o mesmo elemento, esconde e mostra detalhe e período, e aceita chamada sem argumento", async () => {
  const { contexto, pagina } = await abrir(TRES[1], "claro");
  try {
    const r = await pagina.evaluate(() => {
      const x = Resumo.montar({ id: "u", titulo: "Título", valor: 10, detalhe: "d1", periodo: "Hoje" });
      const el = x.elemento, ler = () => [...el.children].map((c) => c.textContent + (c.hidden ? "(oculto)" : ""));
      const a = ler(); x.atualizar({ valor: 20 }); const b = ler();
      x.atualizar({ detalhe: "", periodo: "" }); const c = ler();
      x.atualizar({ detalhe: "d2", periodo: "Semana", titulo: "Outro" }); const d = ler();
      x.atualizar(); x.atualizar(null); const e = ler();
      x.atualizar({ valor: "lixo" }); const f = ler();
      return { a, b, c, d, e, f, igual: x.elemento === el };
    });
    assert.equal(r.a[0], "Título"); assert.match(r.a[1], /^R\$\s10,00$/); assert.match(r.b[1], /^R\$\s20,00$/);
    assert.deepEqual([r.b[0], r.b[2], r.b[3]], ["Título", "d1", "Período: Hoje"]);
    assert.deepEqual([r.c[2], r.c[3]], ["(oculto)", "(oculto)"]);
    assert.deepEqual([r.d[0], r.d[2], r.d[3]], ["Outro", "d2", "Período: Semana"]); assert.match(r.d[1], /^R\$\s20,00$/, "campo não recebido não muda");
    assert.deepEqual(r.e, r.d); assert.equal(r.f[1], "—"); assert.ok(r.igual);
  } finally { await contexto.close(); }
});
