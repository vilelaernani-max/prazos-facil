import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const A = require("../src/armazenamento.js");
const ok = { id: "a1", texto: "Item", criadoEm: 1000, atualizadoEm: 1000 };

test("normalizarTexto: NFC, espaços Unicode, invisíveis, quebras e bordas (tabela única)", () => {
  const tabela = [
    ["  oi  ", "oi"], ["a\u00A0b", "a b"], ["a\u2003b", "a b"], ["a\u3000b", "a b"], ["a\u200Bb", "ab"], ["a\u00ADb", "ab"],
    ["a\u202Eb", "ab"], ["a\uFEFFb", "ab"], ["a\nb\tc", "a b c"], ["a   b", "a b"], ["é", "é"], ["", ""], [null, ""], [undefined, ""],
    ["a\u0000b", "ab"], ["a\r\nb", "a b"], ["a\u2028b", "a b"]
  ];
  for (const [entrada, esperado] of tabela) assert.equal(A.normalizarTexto(entrada), esperado, JSON.stringify(entrada));
});

test("validarItem aceita o item correto", () => {
  assert.deepEqual(A.validarItem({ ...ok }), ok);
});

test("validarItem recusa cada caso ruim (tabela única, também usada na importação)", () => {
  const ruins = {
    "sem id": { ...ok, id: "" }, "id com barra": { ...ok, id: "a/b" }, "id com espaço": { ...ok, id: "a b" }, "id longo": { ...ok, id: "a".repeat(101) },
    "id número": { ...ok, id: 5 }, "texto vazio": { ...ok, texto: "" }, "texto número": { ...ok, texto: 5 },
    "texto longo": { ...ok, texto: "a".repeat(A.MAX_TEXTO + 1) }, "texto com espaço nas pontas": { ...ok, texto: " a" },
    "texto com NBSP": { ...ok, texto: "a\u00A0b" }, "texto com ZWSP": { ...ok, texto: "a\u200Bb" }, "texto com quebra": { ...ok, texto: "a\nb" },
    "texto não NFC": { ...ok, texto: "é" }, "campo desconhecido": { ...ok, extra: 1 }, "criadoEm zero": { ...ok, criadoEm: 0 },
    "criadoEm infinito": { ...ok, criadoEm: Infinity }, "atualizadoEm NaN": { ...ok, atualizadoEm: NaN }, "atualizadoEm fracionário": { ...ok, atualizadoEm: 1000.5 },
    "atualizadoEm ano 2100+": { ...ok, atualizadoEm: 4102444800001 }, "atualizadoEm antes de criadoEm": { ...ok, atualizadoEm: 999 },
    "atualizadoEm string": { ...ok, atualizadoEm: "1000" }, "array": [], "null": null, "texto livre": "x"
  };
  for (const [nome, item] of Object.entries(ruins)) assert.throws(() => A.validarItem(item), /Não foi possível gravar/, nome);
  const limite = { ...ok, texto: "a".repeat(A.MAX_TEXTO) };
  assert.doesNotThrow(() => A.validarItem(limite));
  assert.doesNotThrow(() => A.validarItem({ ...ok, atualizadoEm: 4102444800000, criadoEm: 4102444800000 }));
});

test("validarItem recusa protótipo estranho e __proto__ como chave própria", () => {
  assert.throws(() => A.validarItem(JSON.parse('{"id":"a","texto":"t","criadoEm":1,"atualizadoEm":1,"__proto__":{"x":1}}')));
  class X { constructor() { Object.assign(this, ok); } }
  assert.throws(() => A.validarItem(new X()));
});

test("prepararImportacao: backup da versão anterior (0.1.0, sem itens) vira lista vazia", () => {
  const vazio = { itens: [], garantias: [], chamados: [], comprovantes: [] };   // T-3: o pacote leva as quatro listas
  assert.deepEqual(A.prepararImportacao({}), vazio);
  assert.deepEqual(A.prepararImportacao({ qualquerCoisa: 1 }), vazio);
});

test("prepararImportacao: aceita lista válida e recusa tudo ou nada", () => {
  assert.deepEqual(A.prepararImportacao({ itens: [ok, { ...ok, id: "b" }] }).itens.length, 2);
  assert.throws(() => A.prepararImportacao({ itens: [ok, { ...ok, id: "b", texto: "" }] }));
  assert.throws(() => A.prepararImportacao({ itens: [ok, ok] }), /id repetido/);
  assert.throws(() => A.prepararImportacao({ itens: {} }));
  assert.throws(() => A.prepararImportacao({ itens: "x" }));
  assert.throws(() => A.prepararImportacao(null));
  assert.throws(() => A.prepararImportacao({ itens: new Array(A.MAX_ITENS + 1).fill(ok) }), /itens demais/);
});

test("conferirEsperado: item novo exige ausência; item existente exige a mesma rev (item antigo, sem rev, vale 0)", () => {
  const r3 = { ...ok, rev: 3 };
  assert.equal(A.conferirEsperado(undefined, null), true);
  assert.equal(A.conferirEsperado(null, null), true);
  assert.equal(A.conferirEsperado(r3, null), false, "item novo mas já existe");
  assert.equal(A.conferirEsperado(r3, 3), true);
  assert.equal(A.conferirEsperado(r3, 2), false);
  assert.equal(A.conferirEsperado(r3, 4), false);
  assert.equal(A.conferirEsperado(r3, r3.atualizadoEm), false, "o atualizadoEm não é mais o que se confere");
  assert.equal(A.conferirEsperado(ok, 0), true, "item antigo, sem rev, vale 0");
  assert.equal(A.conferirEsperado(ok, 1), false);
  assert.equal(A.conferirEsperado(undefined, 3), false, "foi apagado em outra aba");
  for (const ruim of [undefined, "1000", NaN, {}]) assert.throws(() => A.conferirEsperado(ok, ruim), /esperado/, String(ruim));
});

test("proximoCarimbo: sempre maior que o anterior, usa o relógio real e recusa faixa inválida", () => {
  assert.equal(A.proximoCarimbo(5000, 0), 5000);
  assert.equal(A.proximoCarimbo(5000, 5000), 5001, "mesmo milissegundo: o carimbo ainda muda");
  assert.equal(A.proximoCarimbo(5000, 9000), 9001, "relógio voltou: o carimbo não volta");
  const antes = Date.now(); // relógio-livre: confere o carimbo contra a hora real
  assert.ok(A.proximoCarimbo(Date.now(), 0) >= antes, "Date.now real, sem `| 0` (estouraria 32 bits)"); // relógio-livre: idem
  assert.throws(() => A.proximoCarimbo(Infinity, 0));
  assert.throws(() => A.proximoCarimbo(NaN, 0));
  assert.throws(() => A.proximoCarimbo(4102444800001, 0));
});

test("assinatura muda quando um item é editado, criado ou apagado", () => {
  const base = [ok, { ...ok, id: "b" }];
  const s = A.assinatura(base);
  assert.equal(A.assinatura([base[1], base[0]]), s, "ordem não importa");
  assert.notEqual(A.assinatura([{ ...ok, atualizadoEm: 1001 }, base[1]]), s);
  assert.notEqual(A.assinatura([base[0]]), s);
  assert.notEqual(A.assinatura([...base, { ...ok, id: "c" }]), s);
});

test("traduzir: disco cheio vira mensagem clara; erros nossos passam intactos", () => {
  const q = A.traduzir({ name: "QuotaExceededError", message: "x" });
  assert.match(q.message, /espaço do aparelho está cheio/);
  assert.equal(q.discoCheio, true);
  const m = new Error("m"); m.mudouEmOutraAba = true;
  assert.equal(A.traduzir(m), m);
  assert.match(A.traduzir(new Error("falhou")).message, /Nada foi alterado/);
});

// ---------- 0.2.0 (leva curta): apagarItem, invisíveis, id "constructor" ----------
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";

// IndexedDB falso mínimo (um store, chave "id") para exercitar apagarItem/salvarItem de verdade no Node.
function bancoFalso() {
  const dados = new Map();
  const fila = (fn) => queueMicrotask(fn);
  const pedido = (valor) => { const rq = { result: undefined }; fila(() => { rq.result = valor(); rq.onsuccess && rq.onsuccess(); }); return rq; };
  const db = {
    objectStoreNames: { contains: () => true },
    onversionchange: null,
    close() {},
    transaction() {
      const t = { oncomplete: null, onabort: null, error: null, abort() { if (t.fim) return; t.fim = true; fila(() => t.onabort && t.onabort()); } };
      const store = {
        get: (id) => pedido(() => (dados.has(id) ? structuredClone(dados.get(id)) : undefined)),
        getAll: () => pedido(() => [...dados.values()].map((v) => structuredClone(v))),
        count: () => pedido(() => dados.size),
        put: (v) => { dados.set(v.id, structuredClone(v)); },
        delete: (id) => { dados.delete(id); },
        clear: () => { dados.clear(); }
      };
      t.objectStore = () => store;
      fila(() => fila(() => fila(() => fila(() => { if (!t.fim) { t.fim = true; t.oncomplete && t.oncomplete(); } }))));
      return t;
    }
  };
  return { dados, indexedDB: { open() { const rq = { result: db }; fila(() => rq.onsuccess && rq.onsuccess()); return rq; } } };
}
function carregarComBanco() {
  const fake = bancoFalso();
  const raiz = { indexedDB: fake.indexedDB, crypto: globalThis.crypto, LimparTexto: require("../src/limpar-texto.js"), ArmazenamentoValidar: require("../src/armazenamento-validar.js"), ArmazenamentoRegras: require("../src/armazenamento-regras.js"), ArmazenamentoGravar: require("../src/armazenamento-gravar.js") };
  const fonte = readFileSync(fileURLToPath(new URL("../src/armazenamento.js", import.meta.url)), "utf8");
  const modulo = { exports: {} };
  new Function("module", fonte).call(raiz, modulo);
  return { API: modulo.exports, dados: fake.dados };
}

test("apagarItem: esperado velho (outra aba editou) rejeita com mudouEmOutraAba e o item fica", async () => {
  const { API, dados } = carregarComBanco();
  const salvo = await API.salvarItem({ texto: "Original" }, { esperado: null });
  const velho = salvo.rev;
  const novo = await API.salvarItem({ id: salvo.id, texto: "Editado na outra aba" }, { esperado: velho });
  assert.ok(novo.rev > velho);
  await assert.rejects(API.apagarItem(salvo.id, { esperado: velho }), (e) => e.mudouEmOutraAba === true);
  assert.equal(dados.get(salvo.id).texto, "Editado na outra aba", "o item não pode ser apagado");
  assert.equal(await API.apagarItem(salvo.id, { esperado: novo.rev }), true);
  assert.equal(dados.size, 0);
  assert.equal(await API.apagarItem(salvo.id, { esperado: novo.rev }), false, "item que já não existe: false");
});

test("apagarItem sem `esperado` é recusado (contrato)", async () => {
  const { API, dados } = carregarComBanco();
  const salvo = await API.salvarItem({ texto: "X" }, { esperado: null });
  await assert.rejects(API.apagarItem(salvo.id), (e) => e.regra === true);
  assert.equal(dados.size, 1);
});

test("invisíveis ampliados: tabela única para normalizar e validar (tela e backup)", () => {
  const invis = ["\u3164", "\u115F", "\u1160", "\u2800", "\u034F", "\uFE00", "\uFE0F", "\u061C", "\u180B", "\u180C", "\u180D",
    "\u2060", "\u2063", "\u206F", "\u{E0000}", "\u{E0041}", "\u{E007F}", "￼", "\uFFA0"];
  for (const c of invis) {
    const nome = "U+" + c.codePointAt(0).toString(16).toUpperCase();
    assert.equal(A.normalizarTexto("a" + c + "b"), "ab", nome + " no meio sai");
    assert.equal(A.normalizarTexto(c + "a" + c), "a", nome + " nas pontas sai");
    assert.throws(() => A.validarItem({ ...ok, texto: "a" + c + "b" }), /normalizado/, nome + " no meio é recusado no backup");
    assert.throws(() => A.validarItem({ ...ok, texto: c }), /letras ou números visíveis/, nome + " sozinho é recusado");
  }
  assert.equal(A.normalizarTexto("a\u3164b"), "ab");
  assert.throws(() => A.validarItem({ ...ok, texto: "a\u3164b" }), /normalizado/);
  assert.throws(() => A.validarItem({ ...ok, texto: "\u3164\u2800" }), /o texto precisa ter letras ou números visíveis/);
  assert.equal(A.temGlifo(A.normalizarTexto("\u3164\u2800")), false);
  // Limites da faixa: vizinhos legítimos continuam valendo.
  assert.equal(A.normalizarTexto("a⁥⁰b"), "a⁥⁰b".replace(/[\u2060-\u206F]/g, ""));
  assert.equal(A.normalizarTexto("café ação"), "café ação");
  assert.equal(A.validarItem({ ...ok, texto: "!!!" }).texto, "!!!");
  assert.equal(A.temGlifo("́"), false, "marca combinante solta não tem glifo");
});

test("invisíveis no backup: prepararImportacao recusa '\u3164\u2800' e texto com invisível no meio", () => {
  assert.throws(() => A.prepararImportacao({ itens: [{ ...ok, texto: "\u3164\u2800" }] }), /letras ou números visíveis/);
  assert.throws(() => A.prepararImportacao({ itens: [{ ...ok, texto: "a\u3164b" }] }), /normalizado/);
});

test("prepararImportacao: ids 'constructor', 'toString' e '__proto__' são válidos; repetido de verdade continua recusado", () => {
  for (const id of ["constructor", "toString", "__proto__", "hasOwnProperty", "valueOf"]) {
    const r = A.prepararImportacao({ itens: [{ ...ok, id }, { ...ok, id: "outro" }] });
    assert.equal(r.itens.length, 2, id);
    assert.equal(r.itens[0].id, id);
    assert.throws(() => A.prepararImportacao({ itens: [{ ...ok, id }, { ...ok, id }] }), /id repetido/, id + " repetido");
  }
});
