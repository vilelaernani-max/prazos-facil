// Alvo de navegadores da família: Safari 15 em diante (iPhone antigo). Lookbehind em expressão regular (Safari 16.4) deixa o app inteiro sem abrir ("SyntaxError" ao carregar o script),
// e as APIs abaixo chegaram só no Safari 15.4 ou 16. Este teste lê o código de `src/` (sem os comentários) e acusa o uso. Limite: não vê recurso montado por texto (`new RegExp("(?<=...)")` é visto; `eval`, não).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

import { acusarFora } from "./apoio/alvo-navegadores.mjs";
const listar = (dir) => readdirSync(new URL("../" + dir, import.meta.url), { withFileTypes: true }).flatMap((e) => e.isDirectory() ? listar(dir + e.name + "/") : e.name.endsWith(".js") ? [dir + e.name] : []);

test("src/ e sw.js não usam lookbehind nem API fora do alvo de navegadores (Safari 15)", () => {
  const arquivos = [...listar("src/"), "sw.js"];
  assert.ok(arquivos.length > 25);
  const achados = arquivos.flatMap((f) => acusarFora(readFileSync(new URL("../" + f, import.meta.url), "utf8")).map((a) => f + " " + a));
  assert.deepEqual(achados, []);
});

test("a conferência pega o defeito: lookbehind, lookbehind negativo e API nova, e ignora comentário", () => {
  assert.equal(acusarFora("const r = /(?<!\\d)x/g;").length, 1);
  assert.equal(acusarFora("const r = new RegExp('(?<=a)b');").length, 1);
  assert.equal(acusarFora("const u = lista.at(-1);").length, 1);
  assert.equal(acusarFora("const o = structuredClone(x);").length, 1);
  for (const x of ["a?.at (-1)", "a.toSorted?.()", "lista.with(0, 1)", "new Set(a).union(b)", "a.isSubsetOf?.(b)", "AbortSignal.timeout(5000)", "new RegExp('[a--b]', 'v')", "new RegExp(x, \"giv\")"]) assert.equal(acusarFora(x).length, 1, x);
  for (const x of ["crypto.randomUUID?.()", "new RegExp(x, 'gi')", "a.with = 1", "fetch(u, { signal: s })"]) assert.deepEqual(acusarFora(x), [], x);
  assert.deepEqual(acusarFora("// sem (?<!lookbehind) aqui\n/* (?<=x) */ const a = 1;\nconst b = 2; // lista.at(0)"), []);
});
