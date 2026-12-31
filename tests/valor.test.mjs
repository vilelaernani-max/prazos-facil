// Leitor do valor em reais da tela de itens (T-5): tabela única de entradas, igual à regra do molde (dinheiro pergunta no ambíguo).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Valor = require("../src/valor.js");
const Limite = require("../src/limite.js");

test("o leitor de valor aceita só reais com vírgula decimal (1.250,50) e devolve centavos; nada de ponto decimal, notação científica, símbolo ou dígito de outro alfabeto", () => {
  for (const [texto, c] of [["1.250,50", 125050], ["1250,5", 125050], ["1250", 125000], ["0,01", 1], ["999.999,99", 99999999], ["1.000.000,00", 100000000], ["  12 ,30", 1230], ["1\u00a0250,50", 125050], ["1 250,50", 125050], ["12 345", 1234500], ["10 200,5", 1020050]]) assert.equal(Valor.lerValor(texto), c, texto);
  for (const ruim of ["", "abc", "1250.50", "1.25,50", "1,250.50", "1e3", "R$ 10", "-5", "+5", "١٢٣", "1,234", "1.2345,00", "1..000,00", ",50", "10,", "10 20", "1 2 3", "10 2000", "1 25,50", "1.250 000,00", "12\n34", "10 20,50", "10\t200", "10\n200", "10\u2009200", "10\u202f200", "10\u3000200", "10\u200a200", "10\u2003200,50", "0.500", "00.500", "0 500", "000.000", "0.000,50", "0\u00a0500"]) assert.equal(Valor.lerValor(ruim), null, JSON.stringify(ruim));
  assert.equal(Valor.lerValor("9".repeat(40)), Infinity, "número gigante não vira número seguro");
});

test("o teto do dinheiro: 999.999,99 cabe, 1.000.000,00 passa (quem chama compara com Limite.VALOR_MAXIMO)", () => {
  assert.equal(Valor.lerValor("999.999,99"), Limite.VALOR_MAXIMO);
  assert.ok(Valor.lerValor("1.000.000,00") > Limite.VALOR_MAXIMO);
});

test("textoDoValor: o texto que o campo mostra ao editar volta ao mesmo valor (idempotente, sem perder centavo)", () => {
  for (const c of [0, 1, 99, 100, 125050, 99999999, 5, 100000]) assert.equal(Valor.lerValor(Valor.textoDoValor(c)), c, String(c));
  assert.equal(Valor.textoDoValor(125050), "1.250,50");
});
