// Ordem dos scripts no index.html e ligações que o e2e só prova de longe (item 8 da rodada de correções da 0.3.0).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { lerJS } from "./apoio/textos.mjs";

const require = createRequire(import.meta.url);
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const listarJS = (dir) => readdirSync(new URL("../" + dir, import.meta.url), { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? listarJS(dir + e.name + "/") : e.name.endsWith(".js") ? [dir + e.name] : []);

const SCRIPTS = [...ler("index.html").matchAll(/<script src="([^"]+)"><\/script>/g)].map((m) => m[1]);
const pos = (f) => { const i = SCRIPTS.indexOf(f); assert.notEqual(i, -1, f + " não está no index.html"); return i; };

test("index.html: catálogos antes de idioma.js; idioma.js antes de todo script que usa Idioma", () => {
  const catalogos = SCRIPTS.filter((f) => f.startsWith("src/idiomas/"));
  assert.ok(catalogos.length >= 3);
  for (const c of catalogos) assert.ok(pos(c) < pos("src/idioma.js"), c + " antes de idioma.js");
  const usam = SCRIPTS.filter((f) => f !== "src/idioma.js" && !f.startsWith("src/idiomas/") && /\bIdioma\b/.test(lerJS(ler(f)).codigo));
  assert.ok(usam.length >= 6, "esperava vários scripts que usam Idioma: " + usam);
  for (const f of usam) assert.ok(pos("src/idioma.js") < pos(f), "idioma.js antes de " + f);
});

test("index.html: paises/BR.js antes de pais.js; pais.js e idioma.js antes de formatos.js", () => {
  assert.ok(pos("src/paises/BR.js") < pos("src/pais.js"));
  assert.ok(pos("src/pais.js") < pos("src/formatos.js"));
  assert.ok(pos("src/idioma.js") < pos("src/formatos.js"));
});

test("app.js chama Idioma.aplicar(document) antes de montar qualquer tela", () => {
  const codigo = lerJS(ler("src/app.js")).codigo;
  const i = codigo.indexOf("Idioma.aplicar(document)");
  assert.notEqual(i, -1, "app.js não chama Idioma.aplicar(document)");
  assert.ok(i < codigo.indexOf("function mostrar"), "a chamada vem logo no começo");
});

test("a palavra de confirmação do apagar tudo existe só no catálogo: nenhum literal igual a ela em src/ (nem em apagar.js)", () => {
  const palavra = require("../src/idiomas/pt-BR.js")["apagar.palavra"];
  assert.ok(palavra && palavra === palavra.toUpperCase());
  for (const f of listarJS("src/").filter((x) => !x.startsWith("src/idiomas/"))) {
    for (const l of lerJS(ler(f)).literais) assert.notEqual(l.valor.toUpperCase(), palavra, f + ":" + l.linha + " traz a palavra de confirmação fixa");
  }
});
