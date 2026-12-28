// 0.9.0 (docs/spec/0.9.0.md), o que se prova sem navegador: a prévia ("até N", CA-12), arquivos novos no CASCO e no index.html (CA-1, CA-6, CA-11), CSS só com tokens (todas), catálogo (CA-15) e documentos e versão (CA-15, CA-16). O resto está em tests/e2e/leva9.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { cascoDoSw } from "./apoio/peso-do-app.mjs";
const require = createRequire(import.meta.url);
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const Previa = require("../src/previa.js");

test("CA-12: a prévia sempre diz 'até': 0, 1 (singular) e N (plural); o destaque só entra se for maior que 0 e nunca passa de N", () => {
  const casos = [
    [{ ate: 0 }, "Nada a fazer."],
    [{ ate: 1 }, "Vai afetar até 1 item."],
    [{ ate: 5 }, "Vão afetar até 5 itens."],
    [{ ate: 5, destaque: 2 }, "Vão afetar até 5 itens. 2 deles já passaram do prazo."],
    [{ ate: 5, destaque: 1 }, "Vão afetar até 5 itens. 1 deles já passou do prazo."],
    [{ ate: 1, destaque: 1 }, "Vai afetar até 1 item. 1 deles já passou do prazo."],
    [{ ate: 5, destaque: 0 }, "Vão afetar até 5 itens."],
    [{ ate: 3, destaque: 9 }, "Vão afetar até 3 itens. 3 deles já passaram do prazo."],
    [{ ate: 0, destaque: 4 }, "Nada a fazer."],
    [{ ate: 1234 }, "Vão afetar até 1234 itens."]
  ];
  for (const [entrada, esperado] of casos) assert.equal(Previa.texto(entrada), esperado, JSON.stringify(entrada));
  for (const n of [1, 2, 7, 100]) assert.match(Previa.texto({ ate: n }), /até /);
});

test("CA-12: número torto vira inteiro seguro (nunca NaN, undefined, negativo nem decimal na frase)", () => {
  const casos = [[NaN, "Nada a fazer."], [-3, "Nada a fazer."], [Infinity, "Nada a fazer."], [undefined, "Nada a fazer."], [null, "Nada a fazer."], ["5", "Nada a fazer."], [{}, "Nada a fazer."], [2.9, "Vão afetar até 2 itens."], [1.2, "Vai afetar até 1 item."]];
  for (const [ate, esperado] of casos) assert.equal(Previa.texto({ ate }), esperado, String(ate));
  for (const destaque of [NaN, -1, "2", undefined, null, Infinity, {}]) assert.equal(Previa.texto({ ate: 4, destaque }), "Vão afetar até 4 itens.", String(destaque));
  assert.equal(Previa.texto({ ate: 4, destaque: 1.9 }), "Vão afetar até 4 itens. 1 deles já passou do prazo.");
  assert.equal(Previa.texto(), "Nada a fazer.");
  assert.equal(Previa.texto(null), "Nada a fazer.");
  for (const lixo of [Previa.texto({ ate: "<img src=x>" }), Previa.texto({ ate: NaN, destaque: NaN })]) assert.doesNotMatch(lixo, /undefined|NaN|null|\[object|<img/);
});

test("CA-12: o app pode usar as próprias chaves do catálogo (chaveAte e chaveDestaque)", () => {
  assert.equal(Previa.texto({ ate: 2, chaveAte: "itens.contagem" }), "2 itens");
  assert.equal(Previa.texto({ ate: 2, destaque: 1, chaveAte: "itens.contagem", chaveDestaque: "itens.contagem" }), "2 itens 1 item");
});

const NOVOS = ["comece-por-aqui", "faixa-avisos", "item-menu", "previa"];
test("CA-1, CA-6, CA-11, CA-12: cada arquivo novo existe, está no CASCO e no index.html, depois de idioma.js e dom.js (e AvisoFalado antes da faixa)", () => {
  const casco = cascoDoSw(ler("sw.js")), html = ler("index.html");
  for (const n of NOVOS) {
    assert.ok(ler("src/" + n + ".js").length > 300, n);
    assert.ok(casco.includes("src/" + n + ".js"), n + " fora do CASCO");
    assert.equal(html.split(`<script src="src/${n}.js"></script>`).length - 1, 1, n + " fora do index.html (ou repetido)");
  }
  const ordem = (a, b) => assert.ok(html.indexOf(`src/${a}.js`) < html.indexOf(`src/${b}.js`), `${a} antes de ${b}`);
  for (const n of NOVOS) { ordem("idioma", n); ordem(n, "app"); }
  for (const n of ["comece-por-aqui", "faixa-avisos", "item-menu"]) ordem("dom", n);
  ordem("aviso-falado", "faixa-avisos"); ordem("apagar", "demo-agenda"); ordem("previa", "demo-agenda");
});

test("todas: o CSS novo só usa tokens da família (nenhuma cor nem tamanho de toque solto) e as classes existem", () => {
  const css = ler("estilo.css");
  const i = css.indexOf("Peças do molde 0.9.0");
  assert.ok(i > 0, "bloco 0.9.0 do estilo.css");
  const novo = css.slice(i);
  assert.doesNotMatch(novo, /#[0-9a-fA-F]{3,8}\b|rgba?\(|hsla?\(/, "cor solta no CSS novo");
  for (const classe of [".comece", ".faixa-avisos", ".item-menu", ".item-menu-dica", ".cartao-topo", ".cartao-titulo", ".cartao-num", ".cartao-campos"]) assert.ok(novo.includes(classe), classe);
  assert.match(novo, /\.cartao-num\{[^}]*white-space:nowrap/, "valor e data não quebram no meio");
  assert.match(novo, /\.item-menu\{[^}]*min-height:var\(--alvo\)/, "alvo de 44 px pelo token");
  assert.match(novo, /\.item-menu-dica\{[^}]*color:var\(--muted\)/);
  assert.doesNotMatch(novo, /overflow-wrap:\s*normal/, "texto dinâmico quebra em qualquer lugar");
});

test("CA-15: as chaves novas estão no pt-BR e en e es têm as mesmas, vazias", () => {
  const chaves = (f) => [...ler("src/idiomas/" + f).matchAll(/^\s*"([^"]+)":\s*(.*?),?$/gm)].map((m) => [m[1], m[2]]);
  const pt = chaves("pt-BR.js").map((c) => c[0]);
  for (const k of ["comece.titulo", "comece.progresso", "comece.feito", "avisos.titulo", "avisos.visto", "avisos.visto-de", "avisos.ler", "avisos.ler-de", "avisos.marcado", "avisos.novos", "avisos.erro-visto", "previa.ate", "previa.destaque", "previa.confirmar"]) assert.ok(pt.includes(k), k);
  for (const f of ["en.js", "es.js"]) assert.deepEqual(chaves(f).map((c) => c[0]), pt, f + ": mesmas chaves, na mesma ordem");
});

test("CA-15: os padrões estão em docs/PADRAO-VISUAL-AGENDA.md, REGRAS-NO-MOLDE.md, estado.md e no CHANGELOG", () => {
  const padrao = ler("docs/PADRAO-VISUAL-AGENDA.md");
  for (const titulo of ["## Comece por aqui", "## Faixa de avisos", "## Item de menu com dica", "## Confirmação com prévia", "## Lista de cartões no lugar de tabela"]) assert.ok(padrao.includes(titulo), titulo);
  for (const arq of ["comece-por-aqui.js", "faixa-avisos.js", "item-menu.js", "previa.js"]) assert.ok(padrao.includes(arq), arq + " no padrão");
  assert.match(ler("docs/REGRAS-NO-MOLDE.md"), /0\.9\.0/);
  assert.match(ler("docs/estado.md"), /0\.9\.0/);
  assert.match(ler("CHANGELOG.md"), /\n## 0\.9\.0 /);   // a 0.9.1 está na frente (tests/leva91.test.mjs)
});
