import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Pais = require("../src/pais.js");
const BR = Pais.atual();
const PerfilBR = require("../src/paises/BR.js");

test("src/paises/BR.js: o perfil do arquivo é o que Pais.atual() entrega", () => {
  assert.equal(PerfilBR.codigo, "BR");
  assert.equal(BR.moeda, PerfilBR.moeda);
  assert.equal(BR.ddi, PerfilBR.ddi);
});

// Dados de teste fictícios (números que só servem para provar a conta dos dígitos verificadores).
test("critério 11: Pais.atual() devolve o perfil BR com os campos combinados", () => {
  assert.equal(BR.codigo, "BR");
  assert.equal(BR.moeda, "BRL");
  assert.equal(BR.ddi, "55");
  assert.equal(BR.primeiroDiaDaSemana, 0, "domingo (0 = domingo, como Date#getDay)");
  for (const parte of ["telefone", "cep", "cpf", "cnpj"]) {
    assert.equal(typeof BR[parte].valido, "function", parte);
    assert.equal(typeof BR[parte].formatar, "function", parte);
  }
  // Nomes neutros, para o código do app não citar o Brasil: o mesmo validador, por papel.
  assert.equal(BR.documentos.pessoa, BR.cpf);
  assert.equal(BR.documentos.empresa, BR.cnpj);
  assert.equal(BR.codigoPostal, BR.cep);
  for (const r of ["pix", "cpf", "cnpj", "cep"]) assert.equal(BR.tem(r), true, r);
  for (const r of ["ssn", "iban", "", undefined, "toString", "__proto__"]) assert.equal(BR.tem(r), false, String(r));
});

test("CPF: dígitos verificadores, máscara e inválidos (tabela única)", () => {
  const ok = ["111.444.777-35", "11144477735", "529.982.247-25", "52998224725", "000.000.001-91"];
  const ruim = ["111.444.777-36", "111.444.777-45", "11144477734", "000.000.000-00", "111.111.111-11", "99999999999", "123", "", "1114447773", "111444777350",
    "111.444.777-3a", "abc.def.ghi-jk", "111/444/777-35", "111.444.777.35", "111 444 777 35", "111.444.777-35 ", " 111.444.777-35", "111.444.777-35\u00A0",
    "111.444\u00A0777-35", "+11144477735", "111.444.777-35\n", "１１１４４４７７７３５" /* dígitos de largura total */, "111.444.777-3٥", null, undefined, 11144477735, {}];
  for (const v of ok) assert.equal(BR.cpf.valido(v), true, String(v));
  for (const v of ruim) assert.equal(BR.cpf.valido(v), false, JSON.stringify(v));
  assert.equal(BR.cpf.formatar("11144477735"), "111.444.777-35");
  assert.equal(BR.cpf.formatar("111.444.777-35"), "111.444.777-35");
  assert.equal(BR.cpf.formatar("111.444.777-36"), "111.444.777-36", "inválido volta como veio");
  assert.equal(BR.cpf.formatar("abc"), "abc");
});

test("CNPJ numérico: dígitos verificadores, máscara e inválidos", () => {
  const ok = ["11.222.333/0001-81", "11222333000181", "11.444.777/0001-61"];
  const ruim = ["11.222.333/0001-82", "11.222.333/0001-91", "00.000.000/0000-00", "11.111.111/1111-11", "11222333000180", "", "1122233300018", "112223330001811",
    "11.222.333/0001-8a", "11.222.333-0001/81", "11 222 333 0001 81", "11.222.333/0001-81 ", "11.222.333/0001\u00A0-81", "11.222.333\u20030001-81", "+11222333000181", null, undefined, 11222333000181];
  for (const v of ok) assert.equal(BR.cnpj.valido(v), true, String(v));
  for (const v of ruim) assert.equal(BR.cnpj.valido(v), false, JSON.stringify(v));
  assert.equal(BR.cnpj.formatar("11222333000181"), "11.222.333/0001-81");
  assert.equal(BR.cnpj.formatar("11.222.333/0001-82"), "11.222.333/0001-82");
});

test("CNPJ alfanumérico da Receita: exemplo oficial, maiúsculas, valor = ASCII - 48", () => {
  assert.equal(BR.cnpj.valido("12.ABC.345/01DE-35"), true, "exemplo oficial");
  assert.equal(BR.cnpj.valido("12ABC34501DE35"), true);
  assert.equal(BR.cnpj.formatar("12ABC34501DE35"), "12.ABC.345/01DE-35");
  const ruim = ["12.ABC.345/01DE-36", "12.ABC.345/01DE-53", "12.ABC.345/01DE-3A", "12.ABC.345/01DE-A5", "12.ABC.345/01D?-35", "12.ABC.345/01DÉ-35",
    "12.ABC.345/01DE-35 ", "12.ABC.345/01DE\u00A0-35", "12 ABC 345 01DE 35", "12.ABC.345/01DE+35", "AAAAAAAAAAAAAA", "12.ABC.345/01DE-35\u200B", "12.ABC.345/01DE-３５"];
  for (const v of ruim) assert.equal(BR.cnpj.valido(v), false, JSON.stringify(v));
  // Item 7: minúsculas digitadas valem e saem em maiúsculas; o dígito verificador continua só dígito.
  for (const v of ["12.abc.345/01de-35", "12abc34501de35", "12.aBc.345/01De-35"]) {
    assert.equal(BR.cnpj.valido(v), true, v);
    assert.equal(BR.cnpj.formatar(v), "12.ABC.345/01DE-35", v);
  }
  for (const v of ["12.abc.345/01de-36", "12.abc.345/01de-3a", "12.ſbc.345/01de-35", "12.ıbc.345/01de-35", "12.abc.345/01dé-35"]) assert.equal(BR.cnpj.valido(v), false, v);
  assert.equal(BR.cnpj.formatar("12.abc.345/01de-36"), "12.abc.345/01de-36", "inválido volta como veio");
  // Um dígito trocado por letra muda o resultado (a letra vale o código ASCII menos 48).
  assert.equal(BR.cnpj.valido("12.ABD.345/01DE-35"), false);
});

test("CEP: oito dígitos, máscara; inválidos", () => {
  for (const v of ["01310-100", "01310100", "70040-010"]) assert.equal(BR.cep.valido(v), true, v);
  for (const v of ["00000-000", "00000000", "0131010", "013101000", "01310-10a", "01310 100", "01310-100 ", "01310\u00A0100", "01.310-100", "+01310100", "", null, undefined, 1310100])
    assert.equal(BR.cep.valido(v), false, JSON.stringify(v));
  assert.equal(BR.cep.formatar("01310100"), "01310-100");
  assert.equal(BR.cep.formatar("01310-100"), "01310-100");
  assert.equal(BR.cep.formatar("0131"), "0131");
});

test("telefone: fixo e celular com DDD, com ou sem +55; ramal, letras, barras, Unicode e + no meio são recusados", () => {
  const ok = ["(11) 98765-4321", "11987654321", "11 98765-4321", "(11) 2345-6789", "1123456789", "11 2345-6789", "+55 11 98765-4321", "+55 (11) 98765-4321",
    "5511987654321", "+5511987654321", "(55) 98765-4321", "55 55 98765-4321", "(21) 3456-7890", "(99) 5123-4567"];
  const ruim = ["(00) 98765-4321", "(10) 98765-4321", "(20) 98765-4321", "(23) 98765-4321", "(11) 8765-4321", "(11) 1234-5678", "(11) 6345-6789", "(11) 9345-6789",
    "(11) 88765-4321", "(11) 2345-678", "(11) 98765-432", "(11) 987654-321", "98765-4321", "2345-6789", "",
    "(11) 2345-6789 r. 12", "(11) 2345-6789 ramal 12", "(11) 2345-6789x12", "(11) 98765-43AB", "(11) 9876O-4321", "11/98765-4321", "(11)/98765-4321", "11\\987654321",
    "11+987654321", "+55+11987654321", "++5511987654321", "(11) 98765-4321+", "5 11 98765-4321", "+56 11 98765-4321", "+551 1987654321",
    "(11)\u00A098765-4321", "(11)\u200998765-4321", "11\u2003987654321", "(11) 98765-4321\u00A0", "\u00A0(11) 98765-4321", "(11) 98765‐4321" /* hífen Unicode */, "(11)  98765-4321",
    "（11）98765-4321", "(11) 98765-4321\n", null, undefined, 11987654321];
  for (const v of ok) assert.equal(BR.telefone.valido(v), true, String(v));
  for (const v of ruim) assert.equal(BR.telefone.valido(v), false, JSON.stringify(v));
  assert.equal(BR.telefone.formatar("11987654321"), "(11) 98765-4321");
  assert.equal(BR.telefone.formatar("+55 11 98765-4321"), "(11) 98765-4321");
  assert.equal(BR.telefone.formatar("1123456789"), "(11) 2345-6789");
  assert.equal(BR.telefone.formatar("(11) 2345-6789"), "(11) 2345-6789");
  assert.equal(BR.telefone.formatar("12345"), "12345", "inválido volta como veio");
});

test("feriados nacionais: fixos e Sexta-feira Santa, em data local AAAA-MM-DD, com o nome do catálogo", () => {
  const datas = (a) => BR.feriados(a).map((f) => f.data);
  assert.deepEqual(datas(2026), ["2026-01-01", "2026-04-03", "2026-04-21", "2026-05-01", "2026-09-07", "2026-10-12", "2026-11-02", "2026-11-15", "2026-11-20", "2026-12-25"]);
  // Páscoa: 2024-03-31, 2025-04-20, 2027-03-28, 2028-04-16, 2038-04-25 (Sexta-feira Santa dois dias antes).
  const sexta = { 2024: "2024-03-29", 2025: "2025-04-18", 2027: "2027-03-26", 2028: "2028-04-14", 2038: "2038-04-23", 2030: "2030-04-19", 2035: "2035-03-23" };
  for (const [ano, d] of Object.entries(sexta)) assert.ok(datas(Number(ano)).includes(d), ano + " " + d);
  for (const f of BR.feriados(2026)) {
    assert.match(f.data, /^\d{4}-\d{2}-\d{2}$/);
    assert.equal(typeof f.nome, "string");
    assert.ok(f.nome.length > 2 && !f.nome.startsWith("feriado."), "nome vem do catálogo, nunca a chave crua: " + f.nome);
  }
  assert.equal(BR.feriados(2026)[1].nome, "Sexta-feira Santa");
  assert.equal(BR.feriados(2026).length, 10);
  // Ordenado e sem repetição em qualquer ano (a Sexta-feira Santa cai em 21/04 em alguns anos: duas datas iguais, dois nomes).
  for (let ano = 1990; ano <= 2060; ano++) {
    const d = datas(ano);
    assert.deepEqual(d, [...d].sort(), String(ano));
    assert.equal(new Set(BR.feriados(ano).map((f) => f.data + f.nome)).size, ano >= 2024 ? 10 : 9, String(ano));   // Consciência Negra só desde 2024
  }
  for (const ruim of [NaN, 2026.5, "2026", null, undefined, 0, -1, Infinity]) assert.deepEqual(BR.feriados(ruim), [], String(ruim));
});

test("Pais.atual() é sempre o perfil BR nesta versão", () => {
  assert.equal(Pais.atual(), BR);
  assert.equal(Pais.perfis.BR, BR);
});
