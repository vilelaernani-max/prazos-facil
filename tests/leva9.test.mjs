// 0.9.0 (docs/spec/0.9.0.md), o que se prova sem navegador: a prévia ("até N", CA-12), arquivos novos no CASCO e no index.html (CA-1, CA-6, CA-11), CSS só com tokens (todas), catálogo (CA-15) e documentos e versão (CA-15, CA-16). O resto está em tests/e2e/leva9.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { cascoDoSw } from "./apoio/peso-do-app.mjs";
const require = createRequire(import.meta.url);
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");

const NOVOS = ["faixa-avisos", "item-menu"];   // comece-por-aqui e previa saíram do Prazos Fácil (peso, T-4); seus testes saíram junto
test("CA-1, CA-6, CA-11, CA-12: cada arquivo novo existe, está no CASCO e no index.html, depois de idioma.js e dom.js (e AvisoFalado antes da faixa)", () => {
  const casco = cascoDoSw(ler("sw.js")), html = ler("index.html");
  for (const n of NOVOS) {
    assert.ok(ler("src/" + n + ".js").length > 300, n);
    assert.ok(casco.includes("src/" + n + ".js"), n + " fora do CASCO");
    assert.equal(html.split(`<script src="src/${n}.js"></script>`).length - 1, 1, n + " fora do index.html (ou repetido)");
  }
  const ordem = (a, b) => assert.ok(html.indexOf(`src/${a}.js`) < html.indexOf(`src/${b}.js`), `${a} antes de ${b}`);
  for (const n of NOVOS) { ordem("idioma", n); ordem(n, "app"); }
  for (const n of ["faixa-avisos", "item-menu"]) ordem("dom", n);
  ordem("aviso-falado", "faixa-avisos");
});

test("todas: o CSS novo só usa tokens da família (nenhuma cor nem tamanho de toque solto) e as classes existem", () => {
  const css = ler("estilo.css");
  const i = css.indexOf("Peças do molde 0.9.0");
  assert.ok(i > 0, "bloco 0.9.0 do estilo.css");
  const novo = css.slice(i);
  assert.doesNotMatch(novo, /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/, "cor solta no CSS novo");
  for (const classe of [".faixa-avisos", ".item-menu", ".item-menu-dica", ".cartao-topo", ".cartao-titulo", ".cartao-num", ".cartao-campos"]) assert.ok(novo.includes(classe), classe);
  assert.match(novo, /\.cartao-num\{[^}]*white-space:nowrap/, "valor e data não quebram no meio");
  assert.match(novo, /\.item-menu\{[^}]*min-height:var\(--alvo\)/, "alvo de 44 px pelo token");
  assert.match(novo, /\.item-menu-dica\{[^}]*color:var\(--muted\)/);
  assert.doesNotMatch(novo, /overflow-wrap:\s*normal/, "texto dinâmico quebra em qualquer lugar");
});

test("CA-15: as chaves novas estão no pt-BR e en e es têm as mesmas, vazias", () => {
  const chaves = (f) => [...ler("src/idiomas/" + f).matchAll(/^\s*"([^"]+)":\s*(.*?),?$/gm)].map((m) => [m[1], m[2]]);
  const pt = chaves("pt-BR.js").map((c) => c[0]);
  for (const k of ["avisos.titulo", "avisos.visto", "avisos.visto-de", "avisos.ler", "avisos.ler-de", "avisos.marcado", "avisos.novos", "avisos.erro-visto"]) assert.ok(pt.includes(k), k);
  for (const f of ["en.js", "es.js"]) assert.deepEqual(chaves(f).map((c) => c[0]), pt, f + ": mesmas chaves, na mesma ordem");
});

test("CA-15: os padrões estão em docs/PADRAO-VISUAL-AGENDA.md, REGRAS-NO-MOLDE.md, estado.md e no CHANGELOG", () => {
  const padrao = ler("docs/PADRAO-VISUAL-AGENDA.md");
  for (const titulo of ["## Comece por aqui", "## Faixa de avisos", "## Item de menu com dica", "## Confirmação com prévia", "## Lista de cartões no lugar de tabela"]) assert.ok(padrao.includes(titulo), titulo);
  for (const arq of ["faixa-avisos.js", "item-menu.js"]) assert.ok(padrao.includes(arq), arq + " no padrão");
  assert.match(ler("docs/REGRAS-NO-MOLDE.md"), /0\.9\.0/);
  assert.match(ler("docs/estado.md"), /0\.9\.0/);
  assert.match(ler("CHANGELOG.md"), /\n## 0\.9\.0 /);   // a 0.9.1 está na frente (tests/leva91.test.mjs)
});
