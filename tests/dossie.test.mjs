// T-7 (CA-11, CA-13): dossiê em PDF, a parte que roda sem navegador. A prévia e o PDF saem da mesma lista de páginas; o leitor do molde (tests/apoio/pdf-simples.mjs) lê o PDF de volta.
// A prova da tela (prévia desenhada = PDF baixado, plano grátis e pago) está em tests/e2e/dossie.e2e.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { itensDoPdf, textoDoPdf } from "./apoio/pdf-simples.mjs";

const require = createRequire(import.meta.url);
const Idioma = require("../src/idioma.js");
const telas = require("../src/idiomas/sob-demanda/telas.js");
Object.assign(Idioma.catalogos["pt-BR"], telas["pt-BR"]);
const Dossie = require("../src/dossie.js");
const { PAGINA: P } = Dossie;

const AGORA = new Date(2026, 11, 28, 10, 30).getTime();   // hora local, como o app
const W40 = "W".repeat(40), PROTOCOLO60 = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789WWWWWWWWWWWWWWWWWWWWWWWW".slice(0, 60);
const ITEM = { id: "i1", tipo: "compra", texto: "Geladeira " + W40, loja: "Loja (Centro) \\ Filial", dataCompra: "2027-03-08", dataRecebimento: "2027-03-10", valor: 349990, duravel: true, nota: "Linha 1\nLinha 2 com €, “aspas” e ação" };
const GARANTIAS = [{ id: "g1", itemId: "i1", tipo: "contratual", inicio: "2027-03-10", meses: 12, quem: "Fabricante Exemplo" }, { id: "g2", itemId: "i1", tipo: "estendida", inicio: "2027-03-10", fim: "2029-03-10" }];
const COMPROVANTES = [{ nome: "nota-fiscal.pdf" }, { nome: "foto-da-etiqueta.jpg" }];
const chamado = (n, extra = {}) => ({ id: "c" + String(n).padStart(3, "0"), instante: new Date(2026, 11, 22, 16, 10).getTime() + n * 60000, empresa: "Loja Exemplo", protocolo: PROTOCOLO60, canal: "telefone", com: "Maria", disse: "Disseram que o técnico passa amanhã.\nSegunda linha.", orientacao: "Guardar o protocolo.", prazo: "2026-12-30", ...extra });
const MONTAR = (e) => Dossie.paginar(Dossie.documento({ agora: AGORA, comprovantes: [], garantias: [], chamados: [], itens: [], ...e }));
const textos = (paginas) => paginas.flat().map((o) => o.texto);

test("CA-11: o dossiê do item traz dados, garantias com tipo e datas, comprovantes por nome e a linha do tempo dos chamados, e o aviso de rascunho", () => {
  const pag = MONTAR({ item: ITEM, garantias: GARANTIAS, comprovantes: COMPROVANTES, chamados: [chamado(2), chamado(1, { canal: "whatsapp", disse: "Primeiro contato." })] });
  const t = textos(pag).join("\n");
  assert.match(t, /Rascunho: não é aconselhamento jurídico/);
  assert.match(t, /Compra/); assert.match(t, /Loja \(Centro\) \\ Filial/); assert.match(t, /08\/03\/2027/); assert.match(t, /R\$.*3\.499,90/);
  assert.match(t, /Garantia legal: de 10\/03\/2027 até 08\/06\/2027/); assert.match(t, /Garantia contratual: de 10\/03\/2027 até 10\/03\/2028\. Oferecida por Fabricante Exemplo/); assert.match(t, /Garantia estendida: de 10\/03\/2027 até 10\/03\/2029/);
  assert.match(t, /- nota-fiscal\.pdf/); assert.match(t, /- foto-da-etiqueta\.jpg/);
  assert.ok(t.indexOf("Primeiro contato.") < t.indexOf("Disseram que o técnico"), "linha do tempo em ordem de data");
  assert.match(t, /WhatsApp/); assert.match(t, /Telefone/);
  assert.doesNotMatch(t, /undefined|null|NaN/);
});

test("CA-11: o dossiê de chamados avulsos ou escolhidos mostra o item de cada um (ou Avulso) e o rascunho", () => {
  const t = textos(MONTAR({ itens: [ITEM], chamados: [chamado(1, { itemId: "i1" }), chamado(2)] })).join("\n");
  assert.match(t, /Dossiê de chamados/); assert.match(t, /Item: Geladeira/); assert.match(t, /Item: Avulso/); assert.match(t, /Rascunho: não é aconselhamento jurídico/);
  assert.equal(textos(MONTAR({})).join("\n").includes("Nenhum chamado."), true, "vazio diz que não há chamado");
});

test("CA-11 (prévia = PDF): o leitor do molde lê do PDF exatamente as linhas da prévia, na mesma ordem, posição e corpo, e nada além", () => {
  const pag = MONTAR({ item: ITEM, garantias: GARANTIAS, comprovantes: COMPROVANTES, chamados: Array.from({ length: 30 }, (_, i) => chamado(i)) });
  assert.ok(pag.length >= 2, "mais de uma página");
  const lido = itensDoPdf(Dossie.pdf(pag));
  assert.equal(lido.paginas.length, pag.length);
  lido.paginas.forEach((p, i) => {
    assert.deepEqual(p.itens.map((x) => [x.texto, x.x, x.y, x.corpo]), pag[i].map((o) => [o.texto, o.x, o.y, o.tam]), "página " + (i + 1));
    assert.deepEqual([p.largura, p.altura], [595, 842]);
  });
  const pdftotext = textoDoPdf(Dossie.pdf(pag));   // o leitor de verdade quando o pdftotext existe; senão o do molde
  for (const o of pag.flat().slice(0, 40)) assert.ok(pdftotext.replace(/\s+/g, " ").includes(o.texto.replace(/\s+/g, " ").trim()), "no PDF: " + o.texto);
});

test("CA-13 e pior caso: nome de 40 letras largas, protocolo de 60 caracteres e palavra enorme nunca passam da margem direita nem da de baixo, em nenhuma linha", () => {
  const enorme = "M".repeat(300);
  const pag = MONTAR({ item: { ...ITEM, texto: W40, nota: enorme }, garantias: GARANTIAS, comprovantes: [{ nome: "W".repeat(100) + ".pdf" }], chamados: [chamado(1, { empresa: W40, protocolo: PROTOCOLO60 }), chamado(2, { disse: enorme, com: W40 })] });
  for (const o of pag.flat()) {
    assert.ok(o.x + Dossie.largura(o.texto, o.tam) <= P.w - P.m + 0.01, "passa da margem direita: " + o.texto.slice(0, 30) + " " + (o.x + Dossie.largura(o.texto, o.tam)));
    assert.ok(o.y >= P.m - 0.01 && o.y <= P.h - P.m, "fora da página: " + o.y);
  }
  assert.ok(textos(pag).join("").includes("W".repeat(40)), "o nome inteiro está lá (quebrado, não cortado)");
  const junto = textos(pag).join("");
  assert.ok(junto.includes(PROTOCOLO60), "o protocolo de 60 caracteres sai inteiro");
});

test("paginação: nenhum título fica sozinho no fim da página, a ordem das linhas se mantém e cada página cabe na margem", () => {
  const pag = MONTAR({ item: ITEM, garantias: GARANTIAS, comprovantes: COMPROVANTES, chamados: Array.from({ length: 60 }, (_, i) => chamado(i)) });
  assert.ok(pag.length >= 5);
  for (const p of pag) {
    assert.ok(p.length > 0);
    assert.ok(p[p.length - 1].tam <= 11 || p[p.length - 1].texto.length > 0);
    const ult = p[p.length - 1];
    assert.ok(!(ult.tam >= 11 && /^\d\d\/\d\d\/\d{4}|^Linha do tempo|^Garantias$|^Dados do item$|^Comprovantes/.test(ult.texto)), "título no fim da página: " + ult.texto);
    for (let i = 1; i < p.length; i++) assert.ok(p[i].y < p[i - 1].y, "y sempre desce");
  }
  const ordem = textos(pag).filter((x) => /^\d\d\/\d\d\/\d{4}/.test(x) && / - Telefone/.test(x));
  assert.equal(ordem.length, 60);
  assert.deepEqual(ordem, [...ordem].sort(), "linha do tempo em ordem");
});

test("CA-13: texto hostil sai escapado e saneado no PDF: parênteses e barra, quebras e invisíveis, emoji, CJK e o que o WinAnsi não tem; nada vira operador do PDF", () => {
  const hostil = "A) Tj ET BT /F1 99 Tf (injeção \\ ) \u202e\u200b\u0000 \u{1F600}\u{1F468}\u200D\u{1F469}\u200D\u{1F467} 漢字 \t=SOMA(1;1) € “ok”\r\nsegunda <b>x</b>";
  const pag = MONTAR({ item: { ...ITEM, texto: hostil, nota: hostil }, chamados: [chamado(1, { disse: hostil, empresa: hostil })] });
  const bytes = Dossie.pdf(pag);
  const lido = itensDoPdf(bytes);   // o leitor recusa operador estranho (TJ, ', ") e página que não bate: se a injeção virasse operador, falharia
  assert.deepEqual(lido.paginas.flatMap((p) => p.itens.map((x) => x.texto)), textos(pag));
  const t = textos(pag).join("\n");
  assert.match(t, /\[emoji\]/); assert.match(t, /\[\?\]/); assert.match(t, /€/); assert.match(t, /“ok”/); assert.match(t, /injeção/);
  assert.doesNotMatch(t, /[\u202e\u200b\u0000\t]|\u{1F600}/u);
  const bruto = Buffer.from(bytes).toString("latin1");
  assert.ok(!/[^\x09\x0a\x20-\xff]/.test(bruto), "nenhum caractere fora do WinAnsi no arquivo");
  assert.ok(bruto.includes("\\(injeção \\\\ \\)") || bruto.includes("\\(inje"), "parênteses e barra escapados");
  assert.match(textoDoPdf(bytes), /injeção/);
});

test("o PDF tem estrutura válida: cabeçalho, tabela xref com os deslocamentos certos e %%EOF", () => {
  const bytes = Dossie.pdf(MONTAR({ item: ITEM, chamados: [chamado(1)] }));
  const x = Buffer.from(bytes).toString("latin1");
  assert.ok(x.startsWith("%PDF-1.4\n") && x.endsWith("%%EOF\n"));
  const inicio = +/startxref\n(\d+)/.exec(x)[1];
  assert.equal(x.slice(inicio, inicio + 4), "xref");
  const linhas = [...x.slice(inicio).matchAll(/^(\d{10}) 00000 n $/gm)].map((m) => +m[1]);
  linhas.forEach((off, i) => assert.ok(x.slice(off).startsWith(i + 1 + " 0 obj"), "objeto " + (i + 1) + " no deslocamento " + off));
});

test("as chaves do dossiê (peça sob demanda) existem em pt-BR, en e es (en e es nascem vazios) e o pt-BR não tem valor vazio", () => {
  const pecas = require("../src/idiomas/sob-demanda/dossie.js");
  const chaves = Object.keys(pecas["pt-BR"]);
  assert.ok(chaves.length >= 15);
  for (const idioma of ["en", "es"]) assert.deepEqual(Object.keys(pecas[idioma]), chaves, idioma);
  for (const k of chaves) assert.ok(pecas["pt-BR"][k].length > 3, k);
});

test("CA-11: no dossiê do item a linha do chamado não mostra 'Item: false' (o item já está no título)", () => {
  const t = textos(MONTAR({ item: ITEM, chamados: [chamado(1)] })).join("\n");
  assert.doesNotMatch(t, /false|undefined|null/);
  assert.doesNotMatch(t, /^Item:/m);
});

test("CA-11: a quebra de linha respeita as palavras (só parte a palavra que sozinha não cabe numa linha)", () => {
  const frase = "Disseram que o técnico passa amanhã e que o reparo é coberto pela garantia legal do produto, sem custo.";
  for (const max of [230, 240, 250, 260, 270]) {
    const ls = Dossie.quebrar(frase, max, 10);
    assert.ok(ls.length > 1);
    assert.equal(ls.join(" "), frase, "largura " + max + ": juntando com espaço volta o texto, nenhuma palavra foi partida");
    ls.forEach((l) => assert.ok(Dossie.largura(l, 10) <= max));
  }
  const longa = Dossie.quebrar("ab " + "W".repeat(40) + " cd", 100, 10);
  assert.equal(longa.join("").replace(/ /g, ""), "ab" + "W".repeat(40) + "cd");
  longa.forEach((l) => assert.ok(Dossie.largura(l, 10) <= 100));
});

test("CA-13: caracteres invisíveis somem sem deixar marca no PDF (nada de '[?]' no meio da palavra)", () => {
  assert.equal(Dossie.limpo("a\u200bb\u00adc\u202ed\ufeffe"), "abcde");
  const t = textos(MONTAR({ item: { ...ITEM, nota: "Pro\u200btoco\u200blo" } })).join("\n");
  assert.match(t, /Protocolo/); assert.doesNotMatch(t, /\[\?\]/);
});
