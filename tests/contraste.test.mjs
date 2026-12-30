import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../estilo.css", import.meta.url), "utf8");

function tokens(seletor) {
  const i = css.indexOf(seletor + "{");
  assert.ok(i >= 0, "bloco não encontrado: " + seletor);
  const corpo = css.slice(i + seletor.length + 1, css.indexOf("}", i));
  const t = {};
  for (const m of corpo.matchAll(/--([a-z-]+):(#[0-9A-Fa-f]{6})/g)) t[m[1]] = m[2];
  return t;
}

function lum(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function razao(a, b) {
  const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}

const CLARO = tokens(":root");
const ESCURO = { ...CLARO, ...tokens(':root[data-theme="dark"]') };

// Pares de texto que o app usa de verdade; todos precisam de AA (4,5:1).
const PARES = [
  ["ink", "bg"], ["ink", "surface"], ["muted", "bg"], ["muted", "surface"],
  ["accent", "bg"], ["accent", "surface"], ["accent", "accent-soft"], ["on-accent", "accent"],
  ["ok", "ok-soft"], ["warn", "warn-soft"], ["bad", "bad-soft"],
  ["bad", "bg"], ["bad", "surface"], ["on-accent", "bad"] // erro de campo, botão "Apagar de vez"
];

for (const [nome, t] of [["claro", CLARO], ["escuro", ESCURO]]) {
  test(`contraste AA no tema ${nome}`, () => {
    const ruins = [];
    for (const [a, b] of PARES) {
      assert.ok(t[a] && t[b], `token ausente: ${a} ou ${b}`);
      const r = razao(t[a], t[b]);
      if (r < 4.5) ruins.push(`${a} ${t[a]} sobre ${b} ${t[b]} = ${r.toFixed(2)}`);
    }
    assert.deepEqual(ruins, []);
  });
}

test("a cor de marca é a da família nos dois temas (e no theme-color)", () => {
  assert.equal(CLARO.accent, "#1D6B58");
  assert.equal(ESCURO.accent, "#98D1AD");
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.match(html, /name="theme-color" content="#1D6B58"/);
  const m = JSON.parse(readFileSync(new URL("../manifest.webmanifest", import.meta.url), "utf8"));
  assert.equal(m.theme_color, "#1D6B58");
});

test("o ícone usa o musgo do Prazos Fácil (marca aprovada em 29/12/2026; os tokens do app seguem os da família, ver docs/decisoes.md)", () => {
  for (const f of ["icones/icone.svg", "icones/icone-maskable.svg"]) {
    assert.match(readFileSync(new URL("../" + f, import.meta.url), "utf8"), /fill="#47650B"/, f);
  }
});
