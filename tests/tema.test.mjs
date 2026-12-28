import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Tema = require("../src/tema.js");

import vm from "node:vm";
import { readFileSync } from "node:fs";

// Roda src/tema.js como o navegador roda (script comum, `this` = janela), com uma janela falsa.

function ambiente({ guardado, falhaGravar = false, falhaLer = false } = {}) {
  const attrs = {};
  const meta = { content: "#1D6B58", setAttribute(k, v) { if (k === "content") meta.content = v; } };
  const armazem = guardado === undefined ? {} : { "familia:tema": guardado };
  const raiz = {
    localStorage: {
      getItem: (k) => { if (falhaLer) throw new Error("bloqueado"); return k in armazem ? armazem[k] : null; },
      setItem: (k, v) => { if (falhaGravar) throw new Error("cheio"); armazem[k] = v; }
    },
    document: {
      documentElement: { setAttribute: (k, v) => { attrs[k] = v; } },
      querySelector: (s) => (s === 'meta[name="theme-color"]' ? meta : null)
    }
  };
  const codigo = readFileSync(new URL("../src/tema.js", import.meta.url), "utf8");
  const f = new vm.Script("(function(){" + codigo + "}).call(raiz)");
  const ctx = vm.createContext({ raiz });
  f.runInContext(ctx);
  return { raiz, attrs, meta, armazem };
}

test("sem escolha guardada, o padrão é claro", () => {
  const e = ambiente();
  assert.equal(e.raiz.Tema.ler(), "claro");
  assert.equal(e.attrs["data-theme"], "light");
  assert.equal(e.meta.content, "#1D6B58");
});

test("escolha guardada vale já na carga (escuro)", () => {
  const e = ambiente({ guardado: "escuro" });
  assert.equal(e.attrs["data-theme"], "dark");
  assert.equal(e.meta.content, "#111C18");
});

test("valor guardado inválido volta para claro", () => {
  for (const ruim of ["roxo", "", "ESCURO", "null"]) {
    const e = ambiente({ guardado: ruim });
    assert.equal(e.raiz.Tema.ler(), "claro", ruim);
    assert.equal(e.attrs["data-theme"], "light", ruim);
  }
});

test("escolher aplica e grava; se não grava, avisa com false mas aplica", () => {
  const ok = ambiente();
  assert.equal(ok.raiz.Tema.escolher("escuro"), true);
  assert.equal(ok.armazem["familia:tema"], "escuro");
  const cheio = ambiente({ falhaGravar: true });
  assert.equal(cheio.raiz.Tema.escolher("escuro"), false);
  assert.equal(cheio.attrs["data-theme"], "dark");
});

test("armazenamento bloqueado não derruba o app", () => {
  const e = ambiente({ falhaLer: true });
  assert.equal(e.raiz.Tema.ler(), "claro");
  assert.equal(e.attrs["data-theme"], "light");
});

test("tema desconhecido é tratado como claro", () => {
  const e = ambiente();
  assert.equal(e.raiz.Tema.escolher("<img onerror=1>"), true);
  assert.equal(e.armazem["familia:tema"], "claro");
});

test("o módulo também carrega no Node (para teste)", () => {
  assert.deepEqual(Tema.VALIDOS, ["claro", "escuro"]);
});
