// Regra 112 (interface): texto colado que chega limpo. Casos do Repositório SoluFácil (tests/referencia7b.test.mjs e referencia7c.test.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const L = require("../src/limpar-texto.js");
const U = (...cods) => String.fromCodePoint(...cods);
function semente(a) { return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const INVIS = [0xad, 0x180e, 0x200b, 0x200c, 0x200e, 0x200f, 0x202a, 0x202b, 0x202c, 0x202d, 0x202e, 0x2060, 0x2061, 0x2062, 0x2063, 0x2064, 0x2066, 0x2067, 0x2068, 0x2069, 0xfeff];
const ESP = [0xa0, 0x1680, 0x2000, 0x2003, 0x200a, 0x202f, 0x205f, 0x3000];
const FAMILIA = U(0x1f468, 0x200d, 0x1f469, 0x200d, 0x1f467), ARCOIRIS = U(0x1f3f3, 0xfe0f, 0x200d, 0x1f308), CORACAO_FOGO = U(0x2764, 0xfe0f, 0x200d, 0x1f525), PROFISSIONAL = U(0x1f469, 0x1f3fd, 0x200d, 0x2695, 0xfe0f);
const limpar = L.limparTexto;

test("espaço duro, largura zero, marca de direção e hífen escondido saem, e o nome volta igual ao digitado", () => {
  for (const c of INVIS) assert.equal(limpar("Ana" + U(c) + "Souza"), "AnaSouza", "U+" + c.toString(16));
  for (const c of ESP) assert.equal(limpar("Ana" + U(c) + "Souza"), "Ana Souza", "U+" + c.toString(16));
  assert.equal(limpar(U(0xfeff) + "  Maria" + U(0xa0, 0xa0) + "da   Silva\t "), "Maria da Silva");
  assert.equal(limpar("Maria da Silva"), "Maria da Silva"); assert.equal(limpar(null), ""); assert.equal(limpar(undefined), "");
});

test("o José com o acento separado vira o mesmo José digitado, também com um invisível no meio", () => {
  assert.equal(limpar("Jose" + U(0x301)), "Jos" + U(0xe9)); assert.equal(limpar("Jos" + U(0xe9)), "Jos" + U(0xe9)); assert.equal(limpar("Joa" + U(0x303) + "o"), "Jo" + U(0xe3) + "o");
  assert.equal(limpar("Jose" + U(0x200b, 0x301)), "Jos" + U(0xe9)); assert.equal(limpar("Jose" + U(0xad, 0x301)), "Jos" + U(0xe9));
});

test("o juntor solto entre letras sai, e o do emoji de família, bandeira de arco-íris, coração em chamas e profissional de tom médio ficam inteiros", () => {
  assert.equal(limpar("Ana" + U(0x200d) + "Souza"), "AnaSouza"); assert.equal(limpar(U(0x200d) + "Rex"), "Rex"); assert.equal(limpar("Rex " + FAMILIA), "Rex " + FAMILIA);
  for (const e of [ARCOIRIS, CORACAO_FOGO, PROFISSIONAL]) assert.equal(limpar("Oi " + e), "Oi " + e, [...e].map((c) => c.codePointAt(0).toString(16)).join(" "));
});

test("a marca de direção do árabe sai; a quebra rara (NEL, separador de linha e de parágrafo) vira espaço no campo de uma linha", () => {
  assert.equal(limpar("Ana" + U(0x61c) + "Souza"), "AnaSouza");
  for (const c of [0x85, 0x2028, 0x2029]) assert.equal(limpar("Ana" + U(c) + "Souza"), "Ana Souza", "U+" + c.toString(16));
  assert.equal(limpar("Ana\r\nSouza\n\n  Lima\tNeto"), "Ana Souza Lima Neto");
});

test("observação: as linhas ficam, com no máximo uma em branco, sem espaço repetido no meio nem sobra no fim, e o recuo do começo fica", () => {
  assert.equal(limpar("a  b\n\n\n\nc   d  \n  e", { umaLinha: false }), "a b\n\nc d\n  e");
  assert.equal(limpar("linha 1\r\nlinha 2", { umaLinha: false }), "linha 1\nlinha 2");
  assert.equal(limpar("  \n  ", { umaLinha: false }), "");
});

test("metade de emoji solta e NUL não ficam no texto; o juntor solto entre letras sai", () => {
  for (const solto of [String.fromCharCode(0xD800), String.fromCharCode(0xDC00), String.fromCharCode(0)]) assert.equal(limpar("a" + solto + "b"), "ab");
  assert.equal(limpar("A" + U(0x200D) + "B"), "AB");
});

test("propriedade (semente fixa): limpar duas vezes dá o mesmo, o resultado vem em NFC, sem invisível, sem espaço repetido, sem borda", () => {
  const r = semente(112), pedacos = ["Ana", "Jos" + U(0xe9), "Jose", U(0x301), U(0x303), "ão", " ", "  ", "\t", "\n", U(0xa0), U(0x3000), ...INVIS.map((c) => U(c)), U(0x200d), FAMILIA, ARCOIRIS, "a1", "-", "@", "."];
  for (let i = 0; i < 400; i++) {
    const s = Array.from({ length: 1 + Math.floor(r() * 12) }, () => pedacos[Math.floor(r() * pedacos.length)]).join(""), um = limpar(s), dois = limpar(um);
    assert.equal(dois, um, "limpar de novo mudou: " + JSON.stringify(s)); assert.equal(um, um.normalize("NFC")); assert.ok(!/ {2}|^ | $|\n/.test(um), "espaço ou quebra: " + JSON.stringify(um));
    for (const c of INVIS) if (c !== 0x200d) assert.ok(!um.includes(U(c)), "invisível U+" + c.toString(16) + " ficou em " + JSON.stringify(s));
  }
});

function campoFalso(o) { return { disabled: false, dataset: {}, tagName: "INPUT", ...o }; }
test("valoresLimpos: caixa desmarcada, senha, arquivo, botão e campo desativado não saem; campos de mesmo nome viram lista", () => {
  const form = { elements: [
    campoFalso({ name: "nome", type: "text", value: "Ana" + U(0xa0) + "Souza" + U(0x200b) }),
    campoFalso({ name: "obs", type: "textarea", tagName: "TEXTAREA", value: "a  b\n\n\n\nc" }),
    campoFalso({ name: "senha", type: "password", value: " x " }),
    campoFalso({ name: "termo", type: "checkbox", checked: false, value: "on" }),
    campoFalso({ name: "ok", type: "checkbox", checked: true, value: "sim" }),
    campoFalso({ name: "fixo", type: "text", value: "x", disabled: true }),
    campoFalso({ name: "tel[]", type: "text", value: "1" }), campoFalso({ name: "tel[]", type: "text", value: "2" }),
    campoFalso({ name: "dup", type: "text", value: "a" }), campoFalso({ name: "dup", type: "text", value: "b" }),
    campoFalso({ name: "bruto", type: "text", value: " cru ", dataset: { semLimpeza: "" } })] };
  assert.deepEqual(L.valoresLimpos(form), { nome: "Ana Souza", obs: "a b\n\nc", ok: "sim", "tel[]": ["1", "2"], dup: ["a", "b"], bruto: " cru " });
});

// ---- Correções do ataque da leva 3 (M8 e baixos) ----
import { createRequire as _cr } from "node:module";
const _A = _cr(import.meta.url)("../src/armazenamento.js");
test("M8: colar e gravar usam a mesma lista de invisíveis e o mesmo resultado; o juntor de emoji sobrevive à gravação", () => {
  const FAM = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}", CORACAO = "\u2764\uFE0F", BANDEIRA = "\u{1F3F4}\u{E0067}\u{E0062}\u{E0065}\u{E006E}\u{E0067}\u{E007F}";
  for (const t of [FAM, CORACAO, BANDEIRA, "ana " + FAM, "a\u200Db", "a\uFE0Fb", "a\u200Cb", "\u0915\u094D\u200D\u0937", "\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645", "a\u00ADb", "a\u2060b", "\u3164x\u2800", "a\u180Bb", "a\u{E0001}b", "a\u0600b", "a\u{1D173}b", "a\u{E0100}b", "a\u2028b", "a\u0085b", "a\u00A0\u3000b", "  a  b  ", "a\u180Eb", "a\uFFFCb"]) {
    assert.equal(_A.normalizarTexto(t), L.limparTexto(t, { umaLinha: true }), "colar = gravar: " + JSON.stringify(t));
  }
  assert.equal(_A.normalizarTexto(FAM), FAM, "a família de emoji não é quebrada ao gravar");
  assert.equal(_A.normalizarTexto(CORACAO), CORACAO);
});
test("baixo: U+200C e o juntor do hindi e do persa não saem; no meio de letras latinas continuam saindo", () => {
  assert.equal(L.limparTexto("\u0915\u094D\u200D\u0937"), "\u0915\u094D\u200D\u0937");
  assert.equal(L.limparTexto("\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645"), "\u0645\u06CC\u200C\u062E\u0648\u0627\u0647\u0645");
  assert.equal(L.limparTexto("Jo\u200Cse"), "Jose");
  assert.equal(L.limparTexto("Jo\u200Dse"), "Jose");
});
function campoColavel(o) {
  const ouv = {}; const c = { tagName: "INPUT", type: "text", value: "", maxLength: -1, readOnly: false, disabled: false, selectionStart: 0, selectionEnd: 0, dataset: {}, addEventListener: (n, f) => { ouv[n] = f; }, dispatchEvent() {}, setRangeText(t, i, f) { c.value = c.value.slice(0, i) + t + c.value.slice(f); }, ...o };
  L.limparAoColar(c);
  const colar = (texto) => { let barrou = false; if (!ouv.paste) return false; ouv.paste({ clipboardData: { getData: () => texto }, preventDefault() { barrou = true; } }); return barrou; };
  return { c, colar };
}
test("baixo: colar respeita readonly, disabled e maxlength", () => {
  const ro = campoColavel({ readOnly: true }); assert.equal(ro.colar("a\u200Bb"), false); assert.equal(ro.c.value, "");
  const dis = campoColavel({ disabled: true }); assert.equal(dis.colar("a\u200Bb"), false);
  const ml = campoColavel({ maxLength: 3 }); assert.equal(ml.colar("a\u200Bbcdef"), true); assert.equal(ml.c.value, "abc");
  const par = campoColavel({ maxLength: 2 }); par.colar("a\u200B\u{1F600}"); assert.equal(par.c.value, "a", "não corta o emoji ao meio");
});
test("T4: senha nunca passa pela limpeza de colar (o que a pessoa colou fica exatamente como está); data-sem-limpeza também", () => {
  const senha = campoColavel({ type: "password" }); assert.equal(senha.colar("a\u200Bb"), false, "sem ouvinte: o navegador cola como veio");
  const livre = campoColavel({ dataset: { semLimpeza: "" } }); assert.equal(livre.colar("a\u200Bb"), false);
  const normal = campoColavel({}); assert.equal(normal.colar("a\u200Bb"), true);
});

test("quebra de linha no campo de uma linha: 200.000 espaços seguidos limpam em menos de 0,5 s e o resultado é o de sempre (palavras separadas por um espaço só)", () => {
  for (const t of [" ".repeat(200000) + "a", "a" + " ".repeat(200000) + "\n" + " ".repeat(200000) + "b", ("a" + " ".repeat(40) + "\n").repeat(5000)]) {
    const antes = process.hrtime.bigint(); limpar(t); assert.ok(Number(process.hrtime.bigint() - antes) / 1e6 < 500, "limparTexto trava com muito espaço");
  }
  const peca = ["a", "b", " ", "\n", "\t", "\r\n", "\r", "\f", "\v", U(0xa0), U(0x2028), U(0x2029), U(0x85), U(0x3000)], r = semente(7);   // referência independente: quebra o texto em qualquer espaço e junta com um só
  for (let i = 0; i < 400; i++) {
    const t = Array.from({ length: Math.floor(r() * 30) }, () => peca[Math.floor(r() * peca.length)]).join("");
    assert.equal(limpar(t), t.split(/[\s\u0085]+/).filter(Boolean).join(" "), JSON.stringify(t));
  }
});
