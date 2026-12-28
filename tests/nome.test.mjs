// Regra 105 (interface): nome que se arruma quando vem todo em maiúscula. Casos do Repositório SoluFácil (tests/referencia6.test.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const Nome = require("../src/nome.js");
const U = (...cods) => String.fromCharCode(...cods);
function semente(a) { return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

test("os exemplos da regra: MARIA DA SILVA, joão dos santos, Ana-Clara, D'Ávila, LTDA e II", () => {
  const tabela = { "MARIA DA SILVA": "Maria da Silva", "joão dos santos": "João dos Santos", "ANA-CLARA D'ÁVILA": "Ana-Clara D'Ávila", "PET SHOP BICHO FELIZ LTDA": "Pet Shop Bicho Feliz LTDA", "PEDRO II": "Pedro II", "rex": "Rex", "  MARIA   DA  SILVA ": "Maria da Silva", "CARLA DIAS": "Carla Dias", "LUÍS DE CAMÕES": "Luís de Camões", "JOÃO D'ARC": "João D'Arc", "LUAN": "Luan" };
  for (const [de, para] of Object.entries(tabela)) assert.equal(Nome.arrumarNome(de), para, de);
});

test("o que a pessoa escolheu fica: Ana McLaren, João DE Deus, sigla curta (ONG, BB) e texto sem letra", () => {
  for (const t of ["Ana McLaren", "João DE Deus", "ONG", "BB", "12345", "---", "iFood"]) assert.equal(Nome.arrumarNome(t), t);
});

test("o nome sai em NFC: JOSÉ com o acento separado vira José inteiro, igual ao digitado com acento junto", () => {
  const separado = "JOSE" + U(0x301) + " DA CONCEIC" + U(0x327) + "A" + U(0x303) + "O", junto = "José da Conceição".normalize("NFC");
  assert.equal(Nome.arrumarNome(separado), junto);
  assert.equal(Nome.arrumarNome("josé").length, 4);
});

test("caractere invisível (largura zero, bidi, controle) não vai para o nome", () => {
  for (const inv of [U(0x200B), U(0x202E), U(0xFEFF), U(0x2060), U(0xAD), U(7)]) assert.equal(Nome.arrumarNome("MARIA" + inv + " DA SILVA"), "Maria da Silva", JSON.stringify(inv));
});

test("propriedade (semente fixa, 3000 textos): sai NFC, sem invisível, arrumar duas vezes dá o mesmo, as letras são as mesmas e nome misto não muda de caixa", () => {
  const r = semente(105), ALFA = ["a", "B", "é", "Ç", "o", "D", "'", "-", " ", " ", U(0xA0), U(0x200B), U(0x301), "ã", "Z", "\u{1F600}", "7", "x", U(0x202E), "E", "ñ"];
  const NFC = (t) => t.normalize("NFC"), INV = /[\u200B-\u200F\u202A-\u202E\u2060-\u206F\uFEFF\u00AD\u0000-\u001F]/, INVG = new RegExp(INV.source, "g");
  for (let i = 0; i < 3000; i++) {
    const t = Array.from({ length: Math.floor(r() * 24) }, () => ALFA[Math.floor(r() * ALFA.length)]).join(""), a = Nome.arrumarNome(t);
    assert.equal(a, NFC(a), "NFC: " + JSON.stringify(t)); assert.ok(!INV.test(a), "invisível: " + JSON.stringify(t)); assert.equal(Nome.arrumarNome(a), a, "idempotente: " + JSON.stringify(t));
    const letras = (x) => NFC(x.replace(INVG, "")).replace(/[^\p{L}]/gu, "").toLocaleLowerCase("pt-BR"); assert.equal(letras(a), letras(t), "as letras mudaram: " + JSON.stringify(t));
    const l = NFC(t.replace(INVG, "")).replace(/[^\p{L}]/gu, "");
    if (l && l !== l.toLocaleUpperCase("pt-BR") && l !== l.toLocaleLowerCase("pt-BR")) assert.equal(a.replace(/ +/g, " ").trim(), NFC(t.replace(INVG, "")).replace(/[\s\u00A0]+/g, " ").trim(), "nome misto mudou: " + JSON.stringify(t));
  }
});

test("N3: a partícula 'de', 'da' no começo do nome leva maiúscula; no meio fica minúscula", () => {
  assert.equal(Nome.arrumarNome("DE PAULA SOUZA"), "De Paula Souza");
  assert.equal(Nome.arrumarNome("DA SILVA"), "Da Silva");
  assert.equal(Nome.arrumarNome("JOAO DE SOUZA"), "Joao de Souza");
});
