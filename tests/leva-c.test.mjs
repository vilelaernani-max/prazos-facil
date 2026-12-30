// Leva C da auditoria da Muse (30/12/2026): pacote web, textos do pacote, endereços, emenda de garantia, novidades, CI e documentos.
// Cada teste falhava na cabeça ee37436 (saídas coladas no relatório da leva).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtempSync, readFileSync, rmSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import vm from "node:vm";
import * as Montar from "../tools/montar-web.mjs";

const require = createRequire(import.meta.url);
const RAIZ = resolve(new URL("..", import.meta.url).pathname);
const ler = (f) => readFileSync(join(RAIZ, f), "utf8");

function pacote(web) {
  const dest = mkdtempSync(join(tmpdir(), "pzc-"));
  try { return { dest, arquivos: Montar.montar(dest, RAIZ, web), ler: (f) => readFileSync(join(dest, f), "utf8"), tem: (f) => existsSync(join(dest, f)), limpar: () => rmSync(dest, { recursive: true, force: true }) }; }
  catch (e) { rmSync(dest, { recursive: true, force: true }); throw e; }
}

// ---------- 5 e 30: pacote web próprio ----------
test("5/30: o pacote web é uma pasta montada (nunca a raiz): leva a página de volta do Drive, os cabeçalhos e o security.txt sem domínio de exemplo, e nada de repositório", () => {
  const p = pacote(true);
  try {
    for (const f of ["index.html", "sw.js", "drive-retorno.html", "drive-retorno.js", "_headers", ".well-known/security.txt"]) assert.ok(p.arquivos.includes(f), "falta no pacote web: " + f);
    for (const f of p.arquivos) assert.doesNotMatch(f, /^(tests|tools|\.github|android|node_modules|test-results)\/|^(package(-lock)?\.json|CLAUDE\.md|SECURITY\.md|README\.md|CHANGELOG\.md|pre-release\.json|\.varredura\.json|capacitor\.config\.json)$/, "arquivo de repositório no pacote: " + f);
    for (const f of p.arquivos.filter((x) => x.startsWith("docs/"))) assert.match(f, /^docs\/juridico\//, "doc interno no pacote: " + f);
    const sec = p.ler(".well-known/security.txt");
    assert.doesNotMatch(sec, /\.example|Canonical/, "domínio de exemplo no security.txt do pacote");
    assert.match(sec, /Contact: mailto:contato\.prazosfacil@gruposolufacil\.com\.br/);
    assert.match(ler(".well-known/security.txt"), /\.example/, "o arquivo do repositório não muda (os testes de segurança leem Canonical dele)");
    assert.doesNotMatch(p.arquivos.map((f) => (/\.(m?js|html)$/.test(f) ? p.ler(f) : "")).join("\n"), /usar(Loja|Ambiente)\w*\s*=/, "gancho de loja falsa no pacote web");
  } finally { p.limpar(); }
  assert.throws(() => Montar.securityDoPacote("Contact: mailto:x@y.test\nPolicy: https://app.example/p\n"), /exemplo/, "sobrou domínio de exemplo: a montagem falha");
});

// ---------- 10: o texto jurídico do pacote não leva as notas ao advogado ----------
test("10: política e termos no pacote seguem RASCUNHO, mas sem '[Advogado: ...]' e sem a seção de perguntas ao advogado (web e Android); o fonte mantém as notas", () => {
  for (const web of [false, true]) {
    const p = pacote(web);
    try {
      for (const f of ["docs/juridico/politica-de-privacidade.html", "docs/juridico/termos-de-uso.html"]) {
        const h = p.ler(f);
        assert.doesNotMatch(h, /\[Advogado|Perguntas para o advogado|id="t-adv"/, f + (web ? " (web)" : " (android)"));
        assert.match(h, /RASCUNHO/, f + " precisa seguir marcado como rascunho");
        assert.equal((h.match(/<section/g) || []).length, (h.match(/<\/section>/g) || []).length, "HTML desequilibrado em " + f);
        assert.doesNotMatch(h, /<(p|li)>\s*<\/\1>/, "sobrou item vazio em " + f);
      }
    } finally { p.limpar(); }
  }
  assert.match(ler("docs/juridico/termos-de-uso.html"), /\[Advogado: licença de uso\.\]/);
  assert.match(ler("docs/juridico/politica-de-privacidade.html"), /Perguntas para o advogado/);
  assert.throws(() => Montar.juridicoDoPacote("<h2>Texto</h2><p>[Advogado: x]</p>"), /RASCUNHO/);
});

// ---------- 31: trava contra gancho de teste contornável ----------
test("31: gancho de teste fora das marcas é barrado também por ||=, ??=, método de objeto e nome montado por pedaços", () => {
  const G = "/* @so-teste-inicio: x */\n  X.usarLoja = function () {};\n  /* @so-teste-fim */\n";
  for (const c of ["X.usarLoja ||= f;\n", "X.usarLoja ??= f;\n", "({ usarLoja(l) {} });\n", 'X["usar" + "Loja"] = f;\n', "X.usarAmbiente ||= f;\n", "const o = { usarAmbiente() {} };\n", "X['usar'] = f;\n"])
    assert.throws(() => Montar.semGanchosDeTeste(G + c), /sobrou gancho/, JSON.stringify(c));
  // comentário que cita o nome continua valendo (o src/plano.js real o faz na linha 5)
  assert.equal(Montar.semGanchosDeTeste("// usarLoja é o gancho de teste\n" + G + "b;\n"), "// usarLoja é o gancho de teste\nb;\n");
  assert.doesNotThrow(() => Montar.semGanchosDeTeste(ler("src/plano.js")));
});

// ---------- 29: endereço ----------
function carregarDom() {
  const criar = (tag) => ({ tag, attrs: {}, filhos: [], setAttribute(k, v) { this.attrs[k] = v; }, appendChild() {}, addEventListener() {} });
  const raiz = { document: { createElement: criar, createTextNode: (t) => ({ t }) } };
  vm.runInNewContext(ler("src/dom.js"), raiz);
  return raiz.Dom;
}
test("M12: srcset, ping, background, cite, longdesc e data também só aceitam endereços do app (javascript:, data:, //, invisíveis não entram)", () => {
  const Dom = carregarDom();
  for (const attr of ["srcset", "ping", "background", "cite", "longdesc", "data"]) {
    for (const ruim of ["javascript:x", "data:text/html,<b>", "//evil.test/x", "https://evil.test/\u200bx"]) assert.equal(attr in Dom.el("img", { [attr]: ruim }).attrs, false, attr + " " + JSON.stringify(ruim));
    assert.equal(attr in Dom.el("img", { [attr]: "https://exemplo.test/a.png" }).attrs, true, attr + " https segue valendo");
  }
});

test("29: href, src, action e formaction só aceitam os endereços do app, mailto:, tel: e blob:; data:, vbscript: e invisíveis não entram", () => {
  const Dom = carregarDom();
  for (const ruim of ["data:text/html,<script>alert(1)</script>", "vbscript:x", "JaVaScRiPt:x", "//evil.test/x", "\\\\evil.test", "https://evil.test/\u202etxt.exe", "https://evil.test/\u200bx", "file:///etc/passwd", "blob:\u200bx"]) {
    for (const [tag, attr] of [["a", "href"], ["img", "src"], ["form", "action"], ["button", "formaction"], ["iframe", "src"]]) assert.equal(attr in Dom.el(tag, { [attr]: ruim }).attrs, false, tag + " " + attr + " " + JSON.stringify(ruim));
    assert.equal(Dom.endereco(ruim), false, JSON.stringify(ruim));
  }
  for (const bom of ["#/item/1", "./docs/juridico/termos-de-uso.html", "/x", "https://exemplo.test/a?b=1", "mailto:a@b.test", "tel:+5521999999999", "blob:https://exemplo.test/1-2-3"]) assert.equal("href" in Dom.el("a", { href: bom }).attrs, true, bom);
});

// ---------- 39: emenda de garantia ----------
test("39: contratual e estendida em meses, emendadas, somam os meses a partir do início da contratual (31/01 + 1 + 1 meses = 31/03; 6 + 6 meses de 31/08 = 31/08)", () => {
  const P = require("../src/prazos.js");
  const fim = (item, tipo) => P.garantiasDoItem(item).find((g) => g.tipo === tipo).fim;
  assert.equal(fim({ recebidoEm: "2026-01-31", garantias: [{ tipo: "contratual", inicio: "2026-01-31", meses: 1 }, { tipo: "estendida", inicio: "2026-03-01", meses: 1 }] }, "estendida"), "2026-03-31");
  assert.equal(fim({ recebidoEm: "2025-08-31", garantias: [{ tipo: "contratual", inicio: "2025-08-31", meses: 6 }, { tipo: "estendida", inicio: "2026-03-01", meses: 6 }] }, "estendida"), "2026-08-31");
  // sem fim de mês nada muda: 12 + 12 meses = 24 meses; contratual com data de fim digitada conta do fim dela
  assert.equal(fim({ recebidoEm: "2026-03-10", garantias: [{ tipo: "contratual", inicio: "2026-03-10", meses: 12 }, { tipo: "estendida", inicio: "2027-03-11", meses: 12 }] }, "estendida"), "2028-03-10");
  assert.equal(fim({ recebidoEm: "2026-03-10", garantias: [{ tipo: "contratual", inicio: "2026-03-10", fim: "2027-03-09" }, { tipo: "estendida", inicio: "2027-03-10", meses: 12 }] }, "estendida"), "2028-03-09");
  // estendida que NÃO emenda (um dia de vão) conta do próprio início
  assert.equal(fim({ recebidoEm: "2026-01-31", garantias: [{ tipo: "contratual", inicio: "2026-01-31", meses: 1 }, { tipo: "estendida", inicio: "2026-03-05", meses: 1 }] }, "estendida"), "2026-04-05");
});

// ---------- 35: novidades sem prazo ----------
test("35: a busca de novidades que nunca responde vira 'falhou' no prazo, sem pendurar a abertura", async () => {
  globalThis.Idioma = require("../src/idioma.js");
  const Novidades = require("../src/novidades.js");
  const guardar = { getItem: () => "0.0.1", setItem() {} };
  const r = await Promise.race([Novidades.mostrar("0.1.1", { chave: "k", guardar, buscar: () => new Promise(() => {}), doc: {}, caixa: {}, prazo: 30 }), new Promise((ok) => setTimeout(() => ok("pendurada"), 1500))]);
  assert.equal(r, "falhou");
  const meio = await Promise.race([Novidades.mostrar("0.1.1", { chave: "k", guardar, buscar: async () => ({ ok: true, json: () => new Promise(() => {}) }), doc: {}, caixa: {}, prazo: 30 }), new Promise((ok) => setTimeout(() => ok("pendurada"), 1500))]);
  assert.equal(meio, "falhou", "corpo que nunca termina também");
});

// ---------- 21: filtro de caminhos do CI ----------
test("21: o filtro de caminhos do CI roda a suíte quando muda o que os testes leem em docs/ e nos .md (jurídico, preços, lista do aparelho, README, CLAUDE.md)", () => {
  const ci = ler(".github/workflows/ci.yml");
  const pr = /pull_request:[\s\S]*?paths:\n([\s\S]*?)\n  workflow_dispatch/.exec(ci)[1];
  for (const c of ["docs/juridico/**", "docs/*.json", "docs/android.md", "README.md", "CLAUDE.md"]) assert.ok(pr.includes("'" + c + "'"), "o CI não roda em PR que muda " + c);
});

// ---------- 26: vitrine, ficha, README e spec ----------
test("26: README, spec e ficha da Play não trazem preço fora de docs/precos.json, nem dizem que a cobrança e o Android 'ainda não existem', e a ficha diz o limite do grátis", () => {
  const tabela = JSON.parse(ler("docs/precos.json")).centavos;
  const reais = (c) => (c / 100).toFixed(2).replace(".", ",");
  const ok = new Set(Object.values(tabela).flatMap((p) => Object.values(p)).map(reais));
  for (const f of ["README.md", "docs/spec/0.1.0.md", "docs/loja/ficha-play.md", "docs/loja/ficha-app-store.md"])
    for (const [, v] of ler(f).matchAll(/R\$\s*(\d{1,3}(?:\.\d{3})*,\d{2})/g)) assert.ok(ok.has(v), f + ": R$ " + v + " não está em docs/precos.json");
  assert.doesNotMatch(ler("README.md"), /Ainda não existem: cobrança/);
  assert.match(ler("README.md"), /Versão 0\.1\.1/);
  assert.match(ler("docs/loja/ficha-play.md"), /até 5 itens/);
  assert.doesNotMatch(ler("docs/loja/ficha-play.md"), /aviso só quando/i, "o app não avisa fora dele");
});
