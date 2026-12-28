// Leva 4 (acessibilidade), conferências de CI sem navegador: o que se lê do texto do CSS. Cada uma roda no estilo.css do molde e contra um exemplo com o defeito.
// Notas da fábrica do Repositório SoluFácil copiadas sem mudança em tests/apoio/acessibilidade/ (73 e 75); a letra mínima (79) tem aqui a conferência estática do texto do CSS,
// e a medida na tela (zoom, escala, campos, gráfico) está em tests/e2e/leva4.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const nota = (n) => ler("tests/apoio/acessibilidade/acessibilidade-" + n + ".js");
const modulo = (texto, nomes) => vm.runInNewContext(texto + "\n;({ " + nomes + " })", { String, Number, Math, Object, RegExp, Array, Set, Map, JSON, Error, Intl, parseFloat, isFinite, Infinity, NaN });
// O resultado vem de outro contexto do `vm`: a lista é copiada para o Array deste arquivo, para o deepEqual estrito comparar.
const daqui = (r) => (Array.isArray(r) ? [...r] : r);
const A73 = modulo(nota(73), "conferirCampoPreenchidoA73").conferirCampoPreenchidoA73, A75 = modulo(nota(75), "conferirBordaDosCamposA75").conferirBordaDosCamposA75;
const conferirCampoPreenchidoA73 = (...a) => daqui(A73(...a)), conferirBordaDosCamposA75 = (...a) => daqui(A75(...a));
const CSS = ler("estilo.css");

test("acessibilidade 73: o campo preenchido pelo navegador fica legível nos dois temas (texto e fundo do tema do app)", () => {
  assert.deepEqual(conferirCampoPreenchidoA73(CSS), []);
  assert.match(CSS, /:-webkit-autofill\{[^}]*-webkit-text-fill-color:var\(--ink\)[^}]*box-shadow:0 0 0 1000px var\(--surface\) inset/);
});

test("acessibilidade 73: a conferência acusa o CSS sem a regra do autofill, o de contraste baixo e o mínimo inválido", () => {
  const sem = CSS.replace(/:is\(input,textarea,select\):-webkit-autofill\{[^}]*\}/, "");
  assert.notEqual(sem, CSS, "o exemplo precisa tirar a regra");
  assert.match(conferirCampoPreenchidoA73(sem)[0], /Sem regra para o campo preenchido pelo navegador/);
  const fraco = "input:-webkit-autofill{-webkit-text-fill-color:#111;caret-color:#111;box-shadow:0 0 0 1000px #222 inset}";
  assert.deepEqual(conferirCampoPreenchidoA73(fraco, { minimo: 4.5 }), ["texto do campo preenchido com contraste 1,19:1 sobre o fundo; precisa de 4,5:1"]);
  assert.ok(conferirCampoPreenchidoA73(CSS, { minimo: 21 }).length === 2, "pedindo 21:1 os dois temas são acusados");
  assert.ok(conferirCampoPreenchidoA73(CSS, { minimo: "abc" }).erro, "mínimo que não é número volta { erro }");
});

test("acessibilidade 73: texto transparente no campo preenchido é acusado", () => {
  const css = "input:-webkit-autofill{-webkit-text-fill-color:transparent;caret-color:#111;box-shadow:0 0 0 1000px #fff inset}";
  assert.deepEqual(conferirCampoPreenchidoA73(css), ["o texto do campo preenchido está transparente: a pessoa não vê o que o navegador pôs"]);
});

test("acessibilidade 75: o contorno dos campos tem 3:1 contra o fundo da tela e do cartão, nos dois temas, parado e com erro", () => {
  assert.deepEqual(conferirBordaDosCamposA75(CSS), []);
});

test("acessibilidade 75: o contorno do campo com erro (aria-invalid) também precisa de 3:1, mesmo com o campo parado bom", () => {
  const css = ":root{--bg:#fff;--surface:#f4f6f8;--muted:#555} input{border:1px solid var(--muted)} input[aria-invalid=\"true\"]{border:1px solid #eee}";
  const r = conferirBordaDosCamposA75(css);
  assert.ok(r.length > 0 && r.every((x) => /^Campo com erro:/.test(x)), JSON.stringify(r));
});

test("acessibilidade 75: a conferência acusa o contorno fraco e o campo sem contorno", () => {
  const fraco = ":root{--bg:#fff;--surface:#f4f6f8;--borda:#ddd} input{border:1px solid var(--borda)}";
  assert.deepEqual(conferirBordaDosCamposA75(fraco), ["Campo: o contorno (#ddd) sobre --bg (#fff) dá 1,36:1; precisa de 3:1", "Campo: o contorno (#ddd) sobre --surface (#f4f6f8) dá 1,25:1; precisa de 3:1"]);
  assert.equal(conferirBordaDosCamposA75(":root{--bg:#fff} input{border:0}").length, 1);
  const molde = CSS.replace("border:1px solid var(--muted);border-radius:12px", "border:1px solid var(--line);border-radius:12px");
  assert.notEqual(molde, CSS);
  assert.ok(conferirBordaDosCamposA75(molde).length > 0, "o campo do molde com a cor da linha (--line) perde o 3:1");
});

// ---------- acessibilidade 79, parte do texto do CSS: nenhuma letra declarada abaixo de 12 px ----------
// A medida na tela (zoom, escala, campo, gráfico) é a nota 79 no e2e; aqui só o que está escrito no CSS, para o `npm test` pegar antes de abrir o navegador.
// Lê `font-size:` e `font:` em px e rem (rem pela base do `html`); `max(...)`, `em` e `%` não se leem do texto e ficam para a medida.
export function letrasAbaixoDe(css, minimo = 12) {
  const sem = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const base = Number(/html\s*\{[^}]*font-size:\s*([\d.]+)px/.exec(sem)?.[1] ?? 16);
  const erros = [];
  for (const m of sem.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    for (const d of m[2].matchAll(/(?:^|;)\s*(font-size|font)\s*:\s*([^;]+)/g)) {
      const v = d[2].trim();
      const t = d[1] === "font-size" ? /^([\d.]+)(px|rem)\b/.exec(v) : /(?:^|\s)([\d.]+)(px|rem)(?=[\s/]|$)/.exec(v);
      if (!t) continue;
      const px = Number(t[1]) * (t[2] === "rem" ? base : 1);
      if (px < minimo - 0.05) erros.push(`${m[1].trim()}: ${d[1]}: ${v} = ${Math.round(px * 10) / 10} px; o mínimo é ${minimo} px`);
    }
  }
  return erros;
}

test("acessibilidade 79: nenhum font-size do estilo.css fica abaixo de 12 px (rem pela base do html)", () => {
  assert.deepEqual(letrasAbaixoDe(CSS), []);
});

test("acessibilidade 79: a conferência do CSS acusa px, rem e font curto abaixo de 12 px, e deixa passar max() e o limite exato", () => {
  assert.equal(letrasAbaixoDe(".a{font-size:10px}").length, 1);
  assert.equal(letrasAbaixoDe("html{font-size:17px}.a{font-size:.6rem}").length, 1, ".6rem de 17 px = 10,2 px");
  assert.equal(letrasAbaixoDe(".a{font:700 11px/1.2 sans-serif}").length, 1);
  assert.equal(letrasAbaixoDe(".a{margin:0;font:400 .7rem/1 x}").length, 1);
  assert.deepEqual(letrasAbaixoDe(".a{font-size:12px}.b{font-size:max(.75rem,12px)}.c{font:700 1.3rem/1.2 x}"), []);
  assert.equal(letrasAbaixoDe(CSS.replace(".versao{font-size:.78rem", ".versao{font-size:.6rem")).length, 1, "o .versao do molde a .6rem de 17 px fica abaixo");
  assert.equal(letrasAbaixoDe("/* .a{font-size:8px} */.b{font-size:14px}").length, 0, "comentário não conta");
});
