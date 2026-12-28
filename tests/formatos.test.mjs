import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Formatos = require("../src/formatos.js");
const Pais = require("../src/pais.js");

const idioma = (loc) => ({ localidade: () => loc });
const com = (loc, pais = Pais) => Formatos.criar(idioma(loc), pais);
const nbsp = (s) => s.replace(/[\u00A0\u202F]/g, " ");

test("critério 9: moeda no idioma e no país (pt-BR/BR dá R$ 1.234,50; en/BR dá reais no formato do inglês)", () => {
  assert.equal(Formatos.moeda(1234.5), "R$\u00A01.234,50", "padrão do Node: pt-BR e BR");
  assert.equal(nbsp(com("pt-BR").moeda(1234.5)), "R$ 1.234,50");
  assert.equal(nbsp(com("en").moeda(1234.5)), "R$1,234.50");
  assert.equal(nbsp(com("es").moeda(1234.5)), "1234,50 BRL", "es: sem separador de milhar para 4 dígitos, código da moeda depois");
  assert.equal(nbsp(com("pt-BR").moeda(0)), "R$ 0,00");
  assert.equal(nbsp(com("pt-BR").moeda(-5.1)), "-R$ 5,10");
  // A moeda vem do país, não do código: outro perfil troca o símbolo.
  const dolar = { atual: () => ({ moeda: "USD" }) };
  assert.equal(nbsp(com("en", dolar).moeda(1234.5)), "$1,234.50");
  assert.equal(nbsp(com("pt-BR", dolar).moeda(1234.5)), "US$ 1.234,50");
});

test("número", () => {
  assert.equal(nbsp(com("pt-BR").numero(1234567.891)), "1.234.567,891");
  assert.equal(com("en").numero(1234567.891), "1,234,567.891");
  assert.equal(com("pt-BR").numero(0.5, { style: "percent" }), "50%");
  assert.equal(com("pt-BR").numero(1.5, { minimumFractionDigits: 2 }), "1,50");
});

test("critério 10: data, hora e dataHora por Intl, com a localidade do idioma, sobre data local", () => {
  const d = new Date(2026, 10, 1, 10, 5); // 01/11/2026 10:05 no fuso do aparelho
  assert.equal(com("pt-BR").data(d), "01/11/2026");
  assert.equal(com("en").data(d), "11/01/2026");
  assert.equal(com("pt-BR").hora(d), "10:05");
  assert.equal(nbsp(com("en").hora(d)), "10:05 AM");
  assert.equal(nbsp(com("pt-BR").dataHora(d)), "01/11/2026, 10:05");
  // Meia-noite e virada de ano: sempre o dia local, nunca o do UTC.
  const virada = new Date(2026, 11, 31, 23, 59);
  assert.equal(com("pt-BR").data(virada), "31/12/2026");
  assert.equal(com("pt-BR").hora(new Date(2027, 0, 1, 0, 0)), "00:00");
});

test("fuso UTC explícito: a hora do texto não é convertida para o fuso do aparelho", () => {
  const original = process.env.TZ;
  try {
    for (const tz of ["America/Sao_Paulo", "Asia/Tokyo", "UTC", "Pacific/Auckland"]) {
      process.env.TZ = tz; // o Node refaz o fuso ao trocar TZ em execução
      const d = new Date(Date.UTC(2026, 10, 1, 2, 5)); // em São Paulo já é 31/10 à noite
      assert.equal(com("pt-BR").data(d, "UTC"), "01/11/2026", tz);
      assert.equal(com("pt-BR").hora(d, "UTC"), "02:05", tz);
    }
  } finally { if (original === undefined) delete process.env.TZ; else process.env.TZ = original; }
});

test("data inválida não vira texto bonito", () => {
  assert.throws(() => com("pt-BR").data(new Date(NaN)));
});

test("nenhum R$ nem separador de milhar escrito à mão em src/formatos.js", async () => {
  const { readFileSync } = await import("node:fs");
  const fonte = readFileSync(new URL("../src/formatos.js", import.meta.url), "utf8");
  assert.ok(!/R\$|BRL|["']\.["']|["'],["']/.test(fonte));
});

test("item 6: moeda que arredonda para zero negativo sai sem o sinal; valor que não é número finito lança", () => {
  for (const v of [-0, -0.001, -0.004, 0, 0.004]) assert.equal(nbsp(com("pt-BR").moeda(v)), "R$ 0,00", String(v));
  assert.equal(nbsp(com("en").moeda(-0.001)), "R$0.00");
  assert.equal(nbsp(com("pt-BR").moeda(-0.005)), "-R$ 0,01", "o que não arredonda para zero mantém o sinal");
  assert.equal(nbsp(com("pt-BR").moeda(-5.1)), "-R$ 5,10");
  for (const v of [NaN, Infinity, -Infinity, "12", "R$ 1", null, undefined, {}, [], 10n]) {
    assert.throws(() => com("pt-BR").moeda(v), (e) => e instanceof RangeError && e.message === "formatos:valor-invalido", String(typeof v) + String(v));
  }
});
