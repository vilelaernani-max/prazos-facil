import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Idioma = require("../src/idioma.js");

const PT = { "a.oi": "Oi", "a.nome": "Olá, {nome}!", "a.so-pt": "Só no pt", "a.itens": { "0": "0 itens", one: "{n} item", other: "{n} itens" } };
const EN_PRONTO = { "a.oi": "Hi", "a.nome": "Hello, {nome}!", "a.so-pt": "", "a.itens": { "0": "none", one: "{n} item", other: "{n} items" } };
const EN_COMPLETO = { "a.oi": "Hi", "a.nome": "Hello, {nome}!", "a.so-pt": "Only pt", "a.itens": { "0": "none", one: "{n} item", other: "{n} items" } };
const ES_COMPLETO = { "a.oi": "Hola", "a.nome": "¡Hola, {nome}!", "a.so-pt": "Solo pt", "a.itens": { "0": "ninguno", one: "{n} elemento", other: "{n} elementos" } };
const cat = (extra) => ({ "pt-BR": PT, ...extra });

test("catálogo completo: nenhum valor vazio, nem nas formas do plural", () => {
  assert.equal(Idioma.completo(PT), true);
  assert.equal(Idioma.completo(EN_COMPLETO), true);
  assert.equal(Idioma.completo(EN_PRONTO), false, "valor vazio");
  assert.equal(Idioma.completo({ "a.itens": { one: "x", other: "" } }), false, "forma de plural vazia");
  assert.equal(Idioma.completo(undefined), false);
});

test("critério 1: pt-BR, pt-PT e pt usam pt-BR", () => {
  const c = cat({ en: EN_COMPLETO });
  for (const p of [["pt-BR"], ["pt-PT"], ["pt"], ["PT-br"]]) assert.equal(Idioma.escolher(p, c), "pt-BR", p[0]);
});

test("critério 2: en-US e es-MX com catálogos incompletos ficam em pt-BR (as chaves nascem vazias)", () => {
  const c = cat({ en: { ...EN_PRONTO }, es: Object.fromEntries(Object.keys(PT).map((k) => [k, typeof PT[k] === "object" ? { one: "", other: "" } : ""])) });
  for (const p of [["en-US"], ["es-MX"], ["en-GB", "es"], []]) assert.equal(Idioma.escolher(p, c), "pt-BR", p.join());
  // Os catálogos que vêm no molde também nascem incompletos.
  const real = { "pt-BR": require("../src/idiomas/pt-BR.js"), en: require("../src/idiomas/en.js"), es: require("../src/idiomas/es.js") };
  assert.equal(Idioma.completo(real["pt-BR"]), true);
  assert.equal(Idioma.completo(real.en), false);
  assert.equal(Idioma.completo(real.es), false);
  assert.equal(Idioma.escolher(["en-US", "es-MX"], real), "pt-BR");
});

test("critério 4: vale o primeiro preferido com catálogo pronto; código inteiro antes da língua; sem nenhum, pt-BR", () => {
  const c = cat({ en: EN_COMPLETO, es: ES_COMPLETO });
  assert.equal(Idioma.escolher(["en-US"], c), "en");
  assert.equal(Idioma.escolher(["en-GB"], c), "en");
  assert.equal(Idioma.escolher(["es-MX"], c), "es");
  assert.equal(Idioma.escolher(["fr-FR", "es-AR", "en"], c), "es", "pula o que não tem catálogo");
  assert.equal(Idioma.escolher(["fr", "de"], c), "pt-BR");
  assert.equal(Idioma.escolher(["en-US", "pt-BR"], cat({ en: EN_PRONTO })), "pt-BR", "en incompleto é pulado e o próximo vale");
  assert.equal(Idioma.escolher(["EN-us"], c), "en", "maiúsculas não importam");
  // código inteiro antes da língua: catálogo "en-GB" próprio vence "en".
  assert.equal(Idioma.escolher(["en-GB"], { ...c, "en-GB": EN_COMPLETO }), "en-GB");
  for (const lixo of [undefined, null, "en", 5, [null, 5, {}]]) assert.equal(Idioma.escolher(lixo, c), "pt-BR", String(lixo));
});

test("critério 5: t troca {nome}; valor não vira HTML nem outra chave; {nome} sem valor é erro", () => {
  const i = Idioma.criar(cat(), ["pt-BR"]);
  assert.equal(i.t("a.oi"), "Oi");
  assert.equal(i.t("a.nome", { nome: "Ana" }), "Olá, Ana!");
  assert.equal(i.t("a.nome", { nome: "<b>x</b>" }), "Olá, <b>x</b>!", "texto puro: quem mostra usa textContent");
  assert.equal(i.t("a.nome", { nome: "a.oi" }), "Olá, a.oi!", "valor nunca é lido como chave");
  assert.equal(i.t("a.nome", { nome: "{nome}" }), "Olá, {nome}!", "valor nunca é interpretado de novo");
  assert.equal(i.t("a.nome", { nome: "$&$1" }), "Olá, $&$1!", "padrões de replace não valem");
  assert.equal(i.t("a.nome", { nome: "x", sobra: 1 }), "Olá, x!");
  assert.throws(() => i.t("a.nome"), /sem-valor/);
  assert.throws(() => i.t("a.nome", {}), /sem-valor/);
  assert.throws(() => i.t("a.nome", { outro: "x" }), /sem-valor/);
});

test("critério 6: plural por n; forma exata vence a regra; pt-BR segue saindo 0 itens, 1 item, 2 itens", () => {
  const i = Idioma.criar(cat(), ["pt-BR"]);
  assert.equal(i.t("a.itens", { n: 0 }), "0 itens");
  assert.equal(i.t("a.itens", { n: 1 }), "1 item");
  assert.equal(i.t("a.itens", { n: 2 }), "2 itens");
  assert.equal(i.t("a.itens", { n: 10000 }), "10000 itens");
  // Sem a forma exata "0", o CLDR do português diz que 0 é "one" (a armadilha que a forma exata evita).
  const sem0 = Idioma.criar({ "pt-BR": { "a.itens": { one: "{n} item", other: "{n} itens" } } }, ["pt-BR"]);
  assert.equal(sem0.t("a.itens", { n: 0 }), "0 item");
  // Forma exata vence também em outro idioma; as demais formas do Intl.PluralRules entram.
  const en = Idioma.criar(cat({ en: EN_COMPLETO }), ["en"]);
  assert.equal(en.t("a.itens", { n: 0 }), "none");
  assert.equal(en.t("a.itens", { n: 1 }), "1 item");
  assert.equal(en.t("a.itens", { n: 5 }), "5 items");
  const ar = Idioma.criar({ "pt-BR": PT, ar: { ...EN_COMPLETO, "a.itens": { zero: "z{n}", one: "u{n}", two: "d{n}", few: "f{n}", many: "m{n}", other: "o{n}" } } }, ["ar"]);
  assert.equal(ar.t("a.itens", { n: 2 }), "d2");
  assert.equal(ar.t("a.itens", { n: 3 }), "f3");
  assert.throws(() => i.t("a.itens"), /sem-n/);
});

test("critério 7: chave ausente no idioma em uso cai no pt-BR; ausente em todos devolve a própria chave", () => {
  // Um idioma incompleto nem entra em uso (rodada de correções, item 1); a queda no pt-BR continua como defesa
  // se uma chave sumir do catálogo depois de escolhido (aqui apagada na mão).
  const en = { ...EN_COMPLETO };
  const i = Idioma.criar(cat({ en }), ["en"]);
  assert.equal(i.atual(), "en");
  delete en["a.so-pt"]; delete en["a.nome"]; delete en["a.itens"];
  assert.equal(i.t("a.oi"), "Hi");
  assert.equal(i.t("a.so-pt"), "Só no pt");
  assert.equal(i.t("a.nome", { nome: "Ana" }), "Olá, Ana!");
  assert.equal(i.t("a.itens", { n: 3 }), "3 itens");
  assert.equal(i.t("nada.aqui"), "nada.aqui");
  const vazio = Idioma.criar(cat({ en: { "a.oi": "" } }), ["en"]);
  assert.equal(vazio.atual(), "pt-BR");
  assert.equal(vazio.t("a.oi"), "Oi", "valor vazio nunca vira texto vazio na tela");
  assert.equal(i.t("toString"), "toString");
  assert.equal(i.t("__proto__"), "__proto__");
});

test("localidade e idioma em uso", () => {
  const c = cat({ en: EN_COMPLETO });
  assert.equal(Idioma.criar(c, ["en-US"]).localidade(), "en");
  assert.equal(Idioma.criar(c, ["pt-PT"]).localidade(), "pt-BR");
  assert.equal(Idioma.atual(), "pt-BR", "no Node (sem aparelho) o idioma padrão é pt-BR");
});

// Documento falso mínimo: elementos com atributos e textContent.
function docFalso(elementos) {
  const attrs = {};
  return {
    attrs,
    documentElement: { setAttribute: (k, v) => { attrs[k] = v; } },
    querySelectorAll: (s) => elementos.filter((e) => e.casa(s))
  };
}
function elemento(attrs) {
  const e = {
    attrs: { ...attrs }, textContent: "texto original",
    getAttribute: (k) => (k in e.attrs ? e.attrs[k] : null),
    setAttribute: (k, v) => { e.attrs[k] = v; },
    casa: (s) => { const m = /^\[([\w-]+)\]$/.exec(s); return !!m && m[1] in e.attrs; }
  };
  return e;
}

test("aplicar: põe lang, textos e os atributos aria-label, placeholder, title e alt (nunca innerHTML)", () => {
  const c = cat({ en: EN_COMPLETO });
  for (const [prefs, lang, oi] of [[["pt-BR"], "pt-BR", "Oi"], [["en-US"], "en", "Hi"]]) {
    const i = Idioma.criar(c, prefs);
    const a = elemento({ "data-t": "a.oi" });
    const b = elemento({ "data-t-aria-label": "a.oi", "aria-label": "antigo" });
    const p = elemento({ "data-t-placeholder": "a.oi", placeholder: "antigo" });
    const t = elemento({ "data-t-title": "a.oi", title: "antigo" });
    const al = elemento({ "data-t-alt": "a.oi", alt: "antigo" });
    const m = elemento({ "data-marca": "", "data-t": undefined });
    delete m.attrs["data-t"]; m.textContent = "Marca";
    const doc = docFalso([a, b, p, t, al, m]);
    i.aplicar(doc);
    assert.equal(doc.attrs.lang, lang);
    assert.equal(a.textContent, oi);
    assert.equal(b.attrs["aria-label"], oi, "aria-label");
    assert.equal(p.attrs.placeholder, oi, "placeholder");
    assert.equal(t.attrs.title, oi, "title");
    assert.equal(al.attrs.alt, oi, "alt");
    assert.equal(m.textContent, "Marca", "o nome do app não se traduz");
  }
});

// ---------- rodada de correções: idioma torto não entra em uso (item 1) ----------
const PT2 = { "a.oi": "Oi", "a.nome": "Olá, {nome}!", "a.dois": "{a} e {b}", "a.itens": { "0": "0 itens", one: "{n} item", other: "{n} itens" } };
const OK2 = { "a.oi": "Hi", "a.nome": "Hello, {nome}!", "a.dois": "{b} and {a}", "a.itens": { one: "{n} item", other: "{n} items" } };
const pronto = (en) => Idioma.escolher(["en"], { "pt-BR": PT2, en }) === "en";

test("idioma pronto só se bater com o pt-BR: mesmas chaves, tipos, marcadores e plural com other", () => {
  assert.equal(pronto(OK2), true, "en certo, sem a forma exata 0");
  const casos = {
    "chave a menos": (({ "a.oi": _, ...r }) => r)(OK2),
    "chave a mais": { ...OK2, "a.extra": "x" },
    "marcador diferente ({limit} no lugar de {nome})": { ...OK2, "a.nome": "Hello, {limit}!" },
    "marcador faltando em texto simples": { ...OK2, "a.dois": "{a} only" },
    "marcador a mais em texto simples": { ...OK2, "a.dois": "{a} {b} {c}" },
    "marcador desconhecido em forma de plural": { ...OK2, "a.itens": { one: "{x} item", other: "{n} items" } },
    "objeto onde o pt-BR tem texto": { ...OK2, "a.oi": { one: "Hi", other: "Hi" } },
    "texto onde o pt-BR tem plural": { ...OK2, "a.itens": "items" },
    "plural sem other": { ...OK2, "a.itens": { one: "{n} item" } },
    "plural vazio": { ...OK2, "a.itens": {} },
    "valor vazio": { ...OK2, "a.oi": "" },
    "valor número": { ...OK2, "a.oi": 5 },
    "valor array": { ...OK2, "a.oi": ["Hi"] },
    "valor null": { ...OK2, "a.oi": null },
    "forma de plural que não é texto": { ...OK2, "a.itens": { one: 1, other: "{n} items" } }
  };
  for (const [nome, en] of Object.entries(casos)) assert.equal(pronto(en), false, nome);
});

test("completo(catalogo, referencia): sem referência só confere textos não vazios; com referência confere tudo", () => {
  assert.equal(Idioma.completo({ "a.oi": 5 }), false);
  assert.equal(Idioma.completo({ "a.oi": ["x"] }), false);
  assert.equal(Idioma.completo({ "a.oi": null }), false);
  assert.equal(Idioma.completo(OK2, PT2), true);
  assert.equal(Idioma.completo({ ...OK2, "a.extra": "x" }, PT2), false);
});

test("idioma torto nunca derruba t: marcador diferente cai no pt-BR e t não lança", () => {
  const i = Idioma.criar({ "pt-BR": PT2, en: { ...OK2, "a.nome": "Hello, {limit}!" } }, ["en"]);
  assert.equal(i.atual(), "pt-BR");
  assert.equal(i.t("a.nome", { nome: "Ana" }), "Olá, Ana!");
});

test("idioma com chave a menos: aplicar deixa a tela inteira em pt-BR com lang pt-BR", () => {
  const { "a.oi": _, ...semUma } = OK2;
  const i = Idioma.criar({ "pt-BR": PT2, en: semUma }, ["en-US"]);
  const a = elemento({ "data-t": "a.oi" });
  const doc = docFalso([a]);
  i.aplicar(doc);
  assert.equal(i.atual(), "pt-BR");
  assert.equal(doc.attrs.lang, "pt-BR");
  assert.equal(a.textContent, "Oi", "o en sem a chave a.oi não entra, nem para as outras");
});

// ---------- item 2: aplicar não troca texto bom por chave crua ----------
test("aplicar: chave que não existe em nenhum catálogo deixa o texto que já está no HTML", () => {
  const i = Idioma.criar({}, ["pt-BR"]);
  const a = elemento({ "data-t": "a.oi" });
  const b = elemento({ "data-t-aria-label": "a.oi", "aria-label": "Fechar" });
  const doc = docFalso([a, b]);
  i.aplicar(doc);
  assert.equal(a.textContent, "texto original");
  assert.equal(b.attrs["aria-label"], "Fechar");
  assert.equal(i.tem("a.oi"), false);
  const c = Idioma.criar(cat(), ["pt-BR"]);
  assert.equal(c.tem("a.oi"), true);
  assert.equal(c.tem("toString"), false);
});

test("aplicar: suporta aria-description, aria-placeholder, aria-roledescription e aria-valuetext", () => {
  const i = Idioma.criar(cat(), ["pt-BR"]);
  const nomes = ["aria-description", "aria-placeholder", "aria-roledescription", "aria-valuetext"];
  const els = nomes.map((n) => elemento({ ["data-t-" + n]: "a.oi", [n]: "antigo" }));
  i.aplicar(docFalso(els));
  els.forEach((e, k) => assert.equal(e.attrs[nomes[k]], "Oi", nomes[k]));
});

test("idioma.js carrega sem window.Idiomas (catálogo do pt-BR que falhou ao carregar)", async () => {
  const { readFileSync } = await import("node:fs");
  const vm = await import("node:vm");
  const fonte = readFileSync(new URL("../src/idioma.js", import.meta.url), "utf8");
  const raiz = { navigator: { languages: ["en-US"] } };
  vm.runInNewContext(fonte, raiz);
  assert.equal(raiz.Idioma.atual(), "pt-BR");
  assert.equal(raiz.Idioma.t("a.chave"), "a.chave");
});

// ---------- item 8: lacunas ----------
test("interpolar numa passada só: {b} dentro do valor de {a} não é trocado depois", () => {
  const i = Idioma.criar({ "pt-BR": { "x.b": "{a}" } }, ["pt-BR"]);
  assert.equal(i.t("x.b", { a: "{b}", b: "X" }), "{b}");
});
