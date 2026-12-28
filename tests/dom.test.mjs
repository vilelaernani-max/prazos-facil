// Dom.el: elemento só com textContent e atributos; nunca endereço executável nem HTML em texto.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

function carregar() {
  const criar = (tag) => ({ tag, attrs: {}, filhos: [], className: "", textContent: "", ouv: {}, setAttribute(k, v) { this.attrs[k] = v; }, appendChild(f) { this.filhos.push(f); }, addEventListener(n, f) { this.ouv[n] = f; } });
  const raiz = { document: { createElement: criar, createTextNode: (texto) => ({ texto }) } };
  vm.runInNewContext(readFileSync(new URL("../src/dom.js", import.meta.url), "utf8"), raiz);
  return raiz.Dom.el;
}
const el = carregar();

test("javascript: em href e src nunca entra (com espaço, tab, quebra ou maiúscula no meio), srcdoc também; endereço comum entra", () => {
  for (const ruim of ["javascript:alert(1)", "JavaScript:alert(1)", " \tjava\nscript:alert(1)", "\u0001javascript:x"]) {
    assert.equal("href" in el("a", { href: ruim }).attrs, false, JSON.stringify(ruim));
    assert.equal("src" in el("img", { src: ruim }).attrs, false, JSON.stringify(ruim));
  }
  assert.equal("srcdoc" in el("iframe", { srcdoc: "<script>x</script>" }).attrs, false);
  assert.equal(el("a", { href: "https://exemplo.test/a?b=javascript:1" }).attrs.href, "https://exemplo.test/a?b=javascript:1");
  assert.equal(el("a", { href: "#ancora" }).attrs.href, "#ancora");
  assert.equal(el("a", { href: "mailto:ana@exemplo.test" }).attrs.href, "mailto:ana@exemplo.test");
});

test("número entra como texto, texto não vira HTML, false e null somem, lista é achatada", () => {
  const e = el("p", { classe: "x" }, 0, 42, "<b>oi</b>", false, null, undefined, ["a", 7]);
  assert.deepEqual(e.filhos.map((f) => f.texto), ["0", "42", "<b>oi</b>", "a", "7"]);
  assert.equal(e.className, "x");
});
