import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const css = readFileSync(new URL("../estilo.css", import.meta.url), "utf8");
const semComentarios = css.replace(/\/\*[\s\S]*?\*\//g, "");

// Lição das @media: sem `screen`, regra de largura/altura também vale na impressão (a página sai em folha A4 de ~600px de largura).
test("toda @media de largura ou altura começa com `screen and` (cada item da lista)", () => {
  const medias = [...semComentarios.matchAll(/@media\s+([^{]+)\{/g)].map((m) => m[1].trim());
  assert.ok(medias.length >= 4, "esperava achar as @media do CSS");
  const sem = medias.flatMap((m) => m.split(",").map((x) => x.trim())).filter((x) => /\b(min|max)?-?(width|height)\b/.test(x) && !/^screen\s+and\s/.test(x));
  assert.deepEqual(sem, [], "@media de largura/altura sem `screen and`");
});

test("o verificador de @media pega o defeito (sem screen, em lista, em maiúscula)", () => {
  const pega = (txt) => [...txt.matchAll(/@media\s+([^{]+)\{/g)].map((m) => m[1].trim()).flatMap((m) => m.split(",").map((x) => x.trim())).filter((x) => /\b(min|max)?-?(width|height)\b/.test(x) && !/^screen\s+and\s/.test(x));
  assert.equal(pega("@media (max-width:540px){a{}}").length, 1);
  assert.equal(pega("@media screen and (max-width:540px), (min-height:5px){a{}}").length, 1);
  assert.equal(pega("@media print and (max-width:540px){a{}}").length, 1);
  assert.equal(pega("@media screen and (max-width:540px){a{}}").length, 0);
  assert.equal(pega("@media (hover:hover){a{}}").length, 0);
});

test("nenhuma cor nova: hexadecimais só nos dois blocos de tokens da família", () => {
  const fora = semComentarios.replace(/:root(\[data-theme="dark"\])?\{--bg:[^}]*\}/g, "").replace(/(:root\[data-theme="dark"\] )?#abertura\{--ab-cor:#[0-9A-Fa-f]{6};--ab-ink:#[0-9A-Fa-f]{6}\}/g, "");
  assert.deepEqual(fora.match(/#[0-9A-Fa-f]{3,8}\b/g) || [], []);
});

test("barra fixa: fixa na base, respeita a área segura e o corpo reserva a altura real", () => {
  const regra = /\.barra-fixa\{([^}]*)\}/.exec(semComentarios)[1];
  assert.match(regra, /position:fixed/);
  assert.match(regra, /bottom:0/);
  assert.match(regra, /env\(safe-area-inset-bottom\)/);
  assert.match(semComentarios, /body\.com-barra\{padding-bottom:calc\(var\(--barra-h/);
});

test("botão e campos quebram texto longo sem espaço (overflow-wrap:anywhere)", () => {
  assert.match(/\n\.btn\{([^}]*)\}/.exec(semComentarios)[1], /overflow-wrap:anywhere/);
  assert.match(/\.banner\{([^}]*)\}/.exec(semComentarios)[1], /overflow-wrap:anywhere/);
  assert.match(/\.item-texto\{([^}]*)\}/.exec(semComentarios)[1], /overflow-wrap:anywhere/);
  assert.match(/\.erro\{([^}]*)\}/.exec(semComentarios)[1], /overflow-wrap:anywhere/);
});
