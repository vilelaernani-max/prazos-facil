// 0.13.0 (docs/spec/0.13.0.md, CA-17 a CA-21): uma constante só para o teto do dinheiro (VALOR_MAXIMO, em centavos, src/limite.js), usada pelo campo, pela importação, pelo restaurar e pela caixa de texto.
// Origem: Orçamento 1.5.11 (o Exportar gerava um arquivo que o Restaurar recusava).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { carregarComBanco } from "./apoio/banco-falso.mjs";
import { lerCodigo } from "./apoio/sem-comentarios.mjs";

const require = createRequire(import.meta.url);
const Limite = require("../src/limite.js");
const Backup = require("../src/backup.js");
const D = require("../src/valor.js");
const Armazenamento = require("../src/armazenamento.js");
const MAX = Limite.VALOR_MAXIMO;
const OPCOES = { app: "prazos-facil", versaoApp: "0.13.0", criadoEm: "2026-12-26T10:00:00-03:00" };
const item = (id, valor) => ({ id, texto: "Cobrança " + id, valor, situacao: "aberto", criadoEm: 1790000000000, atualizadoEm: 1790000000000 });

// Todas as formas de escrever o teto (99999999 centavos) ou o teto + 1 (100000000): decimal com separador, notação científica, hexadecimal, potência.
const REPETE_O_TETO = (n) => new RegExp(String(n) + "|99[.,_']?999[.,_']?999|\\b100[.,_']?000[.,_']?000\\b|\\b1e\\+?8\\b|\\b10e\\+?7\\b|\\b100e\\+?6\\b|\\b9\\.9999999e\\+?7\\b|0x5f5e0ff\\b|0x5f5e100\\b|\\b10\\s*\\*\\*\\s*8\\b|Math\\.pow\\(\\s*10\\s*,\\s*8\\s*\\)|Math\\.pow\\(\\s*10\\s*,\\s*9\\s*\\)\\s*\\/\\s*10|\\b999[.,_']?999[.,]99\\b|\\b1[.,_']?000[.,_']?000[.,]00\\b", "i");
test("CA-17: o teto é um inteiro de centavos definido uma vez só; nenhum outro arquivo de src/ escreve o número (nem como 1e8, 100000000, 0x5F5E0FF, 10 ** 8)", () => {
  assert.ok(Number.isSafeInteger(MAX) && MAX > 0);
  const repete = REPETE_O_TETO(MAX);
  for (const f of readdirSync(new URL("../src/", import.meta.url), { recursive: true }).filter((n) => n.endsWith(".js") && n !== "limite.js")) {
    const { codigo } = lerCodigo(readFileSync(new URL("../src/" + f, import.meta.url), "utf8"));   // (antes passava a URL e não lia nada: o teste nunca olhava arquivo nenhum)
    assert.ok(codigo.length > 100 && !repete.test(codigo), f + " vazio ou repete o teto em vez de usar Limite.VALOR_MAXIMO");
  }
  for (const solta of ["v <= 99999999", "v < 1e8", "v < 1E+8", "v <= 1e8 - 1", "v <= 100_000_000 - 1", "v <= 0x5F5E0FF", "v < 10 ** 8", "v <= 99.999.999", "x = 99_999_999", "v < 10e7", "Math.pow(10, 8)", "9.9999999e7", "100,000,000", "v <= 999999.99 * 100", "v < 999999,99 * 100", "v > 1.000.000,00 * 100", "1000000.00"]) assert.ok(repete.test(solta), "o detector deixou passar: " + solta);
  for (const ok of ["anexo: v.length <= 1e6", "setTimeout(f, 10000)", "var t = 1e3", "5 * 1024 * 1024", "MAX_TS = 4102444800000", "id1234567", "preço 999.99", "1000000 ms"]) assert.ok(!repete.test(ok), "falso alarme: " + ok);
});

test("CA-18: importação aceita o teto exato e recusa teto + 1 centavo (também fração, negativo, texto e Infinity)", () => {
  assert.equal(Armazenamento.prepararImportacao({ itens: [item("a", MAX)] }).itens[0].valor, MAX);
  for (const ruim of [MAX + 1, -1, 1.5, "100", Infinity, NaN, null]) assert.throws(() => Armazenamento.prepararImportacao({ itens: [item("b", ruim)] }), undefined, String(ruim));
});

test("CA-19: exportar e restaurar no teto exato funciona e preserva o valor; o arquivo com teto + 1 centavo é recusado no restaurar", async () => {
  const { API } = carregarComBanco();
  await API.substituirTudo(API.prepararImportacao({ itens: [item("a", MAX), item("b", 1)] }));
  const arquivo = Backup.exportar({ itens: API.prepararImportacao({ itens: await API.listarItens() }).itens }, OPCOES);
  const aberto = Backup.importar(arquivo, { app: "prazos-facil" });
  assert.equal(aberto.ok, true);
  const outro = carregarComBanco();
  await outro.API.substituirTudo(outro.API.prepararImportacao(aberto.dados));
  assert.deepEqual((await outro.API.listarItens()).map((i) => i.valor).sort((x, y) => x - y), [1, MAX]);
  const adulterado = JSON.stringify({ app: "prazos-facil", formato: 1, versaoApp: "0.13.0", criadoEm: OPCOES.criadoEm, dados: { itens: [item("c", MAX + 1)] } });
  const r = Backup.importar(adulterado, { app: "prazos-facil" });
  assert.ok(r.ok === false || (() => { try { Armazenamento.prepararImportacao(r.dados); return false; } catch { return true; } })(), "teto + 1 centavo tem de ser recusado");
});

test("CA-20 (propriedade): exportar nunca gera arquivo que o restaurar recusa; no banco com valor acima do teto, o Exportar recusa antes de gerar", async () => {
  const valores = [0, 1, 99, 100, 12345, MAX - 1, MAX];
  for (const v of valores) {
    const lista = valores.map((x, i) => item("p" + i, x)).concat([item("q", v)]);
    const texto = Backup.exportar({ itens: Armazenamento.prepararImportacao({ itens: lista }).itens }, OPCOES);
    const volta = Backup.importar(texto, { app: "prazos-facil" });
    assert.equal(volta.ok, true, "valor " + v);
    Armazenamento.prepararImportacao(volta.dados);
  }
  // O que o banco guarda de uma versão antiga pode passar do teto de hoje: exportar recusa (a guarda de src/app.js) e Backup.exportar também.
  assert.throws(() => Armazenamento.prepararImportacao({ itens: [item("z", MAX + 1)] }));
  const guarda = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  assert.match(guarda, /dados = Armazenamento\.prepararImportacao\(dados\)/, "src/app.js: o Exportar passa pela mesma validação do Restaurar");
});

test("CA-21: o campo da demonstração lê '1.250,50' como 125050 e o teto exato, e o que passa do teto volta maior que ele", () => {
  assert.equal(D.lerValor("1.250,50"), 125050);
  assert.equal(D.lerValor("999.999,99"), MAX);
  assert.ok(D.lerValor("1.000.000,00") > MAX);
  assert.equal(D.lerValor("abc"), null);
  assert.equal(D.lerValor("12,345"), null);
});

test("M2: o Exportar sem senha também confere o limite do arquivo (o mesmo que o Restaurar recusa): 53 itens com anexo de 1 MB não geram arquivo, e a mensagem diz o que fazer", () => {
  const grandes = Array.from({ length: 53 }, (_, i) => ({ id: "g" + i, texto: "Anexo " + i, criadoEm: 1790000000000, atualizadoEm: 1790000000000, anexo: "A".repeat(1e6) }));
  const dados = { itens: Armazenamento.prepararImportacao({ itens: grandes }).itens };
  assert.throws(() => Backup.exportar(dados, OPCOES), /grande demais \(\d+ MB; o limite é 50 MB\).*Apague os PDFs/);
  const texto = Backup.exportar({ itens: dados.itens.slice(0, 52) }, OPCOES);   // 52 x 1.000.000 caracteres ainda cabem em 52.428.800
  assert.ok(texto.length <= 50 * 1024 * 1024 && Backup.importar(texto, { app: "prazos-facil" }).ok === true, "52 anexos de 1 MB cabem e voltam");
});

test("M1 (0.13.0, 3º commit): o limite do arquivo é em BYTES UTF-8 (como o Restaurar mede arquivo.size), não em caracteres: acentos e emoji que cabem em caracteres mas passam em bytes são recusados; o teto exato em bytes passa e volta", () => {
  const anexo = (n, c) => ({ id: "x", texto: "Anexo", criadoEm: 1790000000000, atualizadoEm: 1790000000000, anexo: c.repeat(n) });
  const dadosDe = (anexos) => ({ itens: Armazenamento.prepararImportacao({ itens: anexos.map((a, i) => Object.assign({}, a, { id: "x" + i })) }).itens });
  const bytes = (s) => Buffer.byteLength(s, "utf8");
  // 53 anexos de 1.000.000 bytes (500.000 "é"): 26,5 milhões de caracteres, 53 milhões de bytes: o Restaurar recusaria o arquivo (arquivo.size > 52.428.800).
  assert.throws(() => Backup.exportar(dadosDe(Array.from({ length: 53 }, () => anexo(500000, "é"))), OPCOES), /grande demais \(\d+ MB; o limite é 50 MB\)/);
  // No teto: 50 anexos acentuados + 2 de 1 MB + um último de "A" (1 byte cada) que cresce até o último tamanho que cabe.
  const monta = (k) => dadosDe(Array.from({ length: 50 }, () => anexo(500000, "é")).concat([anexo(1e6, "A"), anexo(1e6, "A"), anexo(k, "A")]));
  const base = bytes(Backup.exportar(monta(0), OPCOES));
  let ultimo = null, recusou = false;
  for (let k = Backup.LIMITE_BYTES - base - 10; k <= 1e6 && !recusou; k++) {   // o selo muda de tamanho com o conteúdo: procura em volta
    try { ultimo = Backup.exportar(monta(k), OPCOES); } catch (e) { assert.match(e.message, /grande demais/); recusou = true; }
    if (ultimo && bytes(ultimo) > Backup.LIMITE_BYTES) assert.fail("exportou " + bytes(ultimo) + " bytes, acima do limite");
  }
  assert.ok(recusou && ultimo && bytes(ultimo) >= Backup.LIMITE_BYTES - 8, "o último que cabe encosta no teto: " + (ultimo && bytes(ultimo)));
  assert.ok(ultimo.length < bytes(ultimo), "o arquivo tem acentos: bytes > caracteres");
  assert.equal(Backup.importar(ultimo, { app: "prazos-facil" }).ok, true, "o Restaurar (tamanho em bytes e importar) aceita o que o Exportar aceitou");
});

test("M1 (propriedade): tudo que o Exportar aceita o Restaurar aceita, com acento, emoji, texto combinado e substituto solto", () => {
  const amostras = ["café", "ação", "😀".repeat(30), "e\u0301".repeat(40), "a\ud800b", "日本語", "ñ\u0000x", "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}"];
  for (const a of amostras) for (const n of [1, 1000, 100000]) {
    const texto = Backup.exportar({ itens: Armazenamento.prepararImportacao({ itens: [{ id: "i", texto: "t", criadoEm: 1790000000000, atualizadoEm: 1790000000000, anexo: a.repeat(n).slice(0, 1e6) }] }).itens }, OPCOES);
    assert.ok(Buffer.byteLength(texto, "utf8") <= Backup.LIMITE_BYTES, "arquivo maior que o limite em bytes");
    const volta = Backup.importar(texto, { app: "prazos-facil" });
    assert.equal(volta.ok, true, JSON.stringify(a));
    Armazenamento.prepararImportacao(volta.dados);
  }
});

test("B3: recusar itens demais diz o que fazer, e a mensagem do limite existe nos três catálogos", () => {
  const lista = Array.from({ length: Armazenamento.MAX_ITENS + 1 }, (_, i) => item("d" + i, 100));
  assert.throws(() => Armazenamento.prepararImportacao({ itens: lista }), /itens demais no backup \(limite 10000\); apague os que não precisa mais e tente de novo/);
  for (const chave of ["armazenamento.erro.demais", "backup.erro.exportar-grande"]) for (const l of ["pt-BR", "en", "es"]) assert.ok(chave in require("../src/idiomas/" + l + ".js"), l + " sem " + chave);
  assert.match(require("../src/idiomas/sob-demanda/telas.js")["pt-BR"]["plano.limite-aviso"], /continua aqui/);   // a mensagem do limite do plano grátis vive no catálogo das telas (a do molde, item.quase-cheio, saiu com a demonstração)
});
