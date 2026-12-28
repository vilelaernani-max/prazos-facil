// 0.13.0 (docs/spec/0.13.0.md, critérios 1 a 7): "saídas iguais". O mesmo cenário gera a tela, o CSV, o texto do WhatsApp (wa.me decodificado) e o PDF; o número final de cada rótulo tem de ser o mesmo em todas as saídas
// que o registro (src/rotulos-de-dinheiro.js) lista para ele. Aqui, sem navegador: a tela é o texto que o registro entrega (o texto renderizado de verdade está em tests/e2e/saidas-iguais.e2e.mjs).
// Origem: Translado 0.49.9 ("A receber" deu 240 na tela e 90 no CSV e no PDF; quem achou foi o testador cego, não os testes).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { lerCodigo } from "./apoio/sem-comentarios.mjs";
import { textoDoPdf, itensDoPdf, temPdftotext, lerComLeitorProprio } from "./apoio/pdf-simples.mjs";
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

const require = createRequire(import.meta.url);
const Rot = require("../src/rotulos-de-dinheiro.js");
const D = require("../src/demo-dinheiro.js");
const Idioma = require("../src/idioma.js");
const Limite = require("../src/limite.js");
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const cenario = JSON.parse(ler("tests/cenarios/saidas-iguais.json"));
const [A, M, Dd, H, Mi] = cenario.agora;
const AGORA = new Date(A, M - 1, Dd, H, Mi).getTime();   // relógio fixo do cenário, hora local
const t = Idioma.t;

// ---------- extração do número de cada rótulo, em cada saída ----------
const limpo = (s) => s.replace(/[\u00a0\u202f]/g, " ").replace(/^\uFEFF/, "");
const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
// "R$ 2.350,50" ou "2.350,50" -> 235050 (centavos); "3" -> 3 (contagem)
function numeroDe(txt) {
  const m = /^(?:R\$\s*)?(-?\d{1,3}(?:\.\d{3})*|-?\d+)(?:,(\d{2}))?$/.exec(txt.trim());
  if (!m) return NaN;
  const inteiro = Number(m[1].replace(/\./g, ""));
  return m[2] === undefined ? inteiro : inteiro * 100 + Number(m[2]);
}
// Todas as linhas "Rótulo: valor" (ou "Rótulo;valor" no CSV) do texto; devolve os números achados para o rótulo.
function achados(texto, nome) {
  const re = new RegExp("^\\s*\"?" + escapar(nome) + "\"?\\s*[:;]\\s*\"?([^\"\\n]+?)\"?\\s*$", "gm");
  return [...limpo(texto).matchAll(re)].map((m) => numeroDe(m[1]));
}

const itens = cenario.itens;
function saidas(lista = itens, agora = AGORA) {
  const zap = D.whatsapp(lista, agora);
  assert.ok(zap.link.startsWith("https://wa.me/?text="), "o link do WhatsApp é o wa.me");
  assert.match(zap.link.slice("https://wa.me/?text=".length), /^[A-Za-z0-9%._~!*'()-]+$/, "o texto vai codificado (sem espaço, quebra de linha, & ou # soltos)");
  const decodificado = decodeURIComponent(zap.link.slice("https://wa.me/?text=".length));
  assert.equal(decodificado, zap.texto, "o texto do link é o texto");
  return {
    tela: Rot.linhas(lista, agora, "tela").map((x) => x.nome + ": " + x.texto).join("\n"),
    csv: D.csv(lista, agora),
    whatsapp: decodificado,
    pdf: textoDoPdf(D.pdf(lista, agora))
  };
}

test("CA-1: o registro tem uma linha por rótulo ({rotulo, calcula, saidas}), cada rótulo existe no catálogo e as saídas são conhecidas", () => {
  assert.ok(Rot.ROTULOS.length >= 5);
  const vistos = new Set();
  for (const r of Rot.ROTULOS) {
    assert.match(r.rotulo, /^rotulo\.[a-z-]+$/, "chave do catálogo");
    assert.ok(!vistos.has(r.rotulo), "rótulo repetido: " + r.rotulo); vistos.add(r.rotulo);
    assert.equal(typeof r.calcula, "function", r.rotulo);
    assert.ok(Array.isArray(r.saidas) && r.saidas.length >= 2, r.rotulo + ": um rótulo só entra no registro se aparece em mais de uma saída");
    for (const s of r.saidas) assert.ok(["tela", "csv", "whatsapp", "pdf"].includes(s), r.rotulo + ": saída desconhecida " + s);
    assert.ok(["dinheiro", "contagem"].includes(r.tipo), r.rotulo);
    assert.ok(Idioma.tem(r.rotulo), "o catálogo não tem " + r.rotulo);
  }
});

test("CA-2: o cenário fixo tem 6 registros (pago, cancelado, vencido, 1.250,50, removido e um sem vencimento) e o relógio é o dele, não o de agora", () => {
  assert.equal(itens.length, 6);
  assert.deepEqual(itens.map((i) => i.situacao), ["pago", "cancelado", "aberto", "aberto", "removido", "aberto"]);
  assert.equal(itens[5].vence, undefined, "o sem vencimento nunca está vencido");
  assert.equal(Rot.vencido(itens[5], new Date(2099, 0, 1).getTime()), false);
  assert.ok(itens.some((i) => i.valor === 125050), "o de 1.250,50");
  assert.equal(Rot.vencido(itens[2], AGORA), true, "o vencido está vencido às 12h de 26/12/2026");
  assert.equal(Rot.vencido(itens[3], AGORA), false, "o de janeiro ainda não venceu");
  assert.equal(Rot.vencido(itens[3], new Date(2027, 0, 10, 12).getTime()), false, "no dia do vencimento ainda não é atraso");
  assert.equal(Rot.vencido(itens[3], new Date(2027, 0, 11, 0, 1).getTime()), true, "no dia seguinte é atraso");
  for (const i of itens) assert.doesNotThrow(() => require("../src/armazenamento.js").validarItem(i), i.id);
  const fonte = ler("tests/saidas-iguais.test.mjs").replace(/\/\/.*$/gm, "");
  assert.ok(!/new Date\(\)|Date\.now\(\)/.test(fonte), "o teste não lê o relógio de agora"); // relógio-livre: só confere que este arquivo não lê a hora
});

test("CA-3: o número final de cada rótulo é o mesmo em todas as saídas em que ele aparece (e é o esperado do cenário)", () => {
  const s = saidas();
  for (const r of Rot.ROTULOS) {
    const nome = t(r.rotulo);
    for (const saida of r.saidas) {
      const lista = achados(s[saida], nome);
      assert.equal(lista.length, 1, nome + " na saída " + saida + ": esperava uma linha e achei " + lista.length + "\n" + s[saida]);
      assert.equal(lista[0], cenario.esperado[r.rotulo], nome + " na saída " + saida + " (" + s[saida].split("\n").find((l) => l.includes(nome)) + ")");
    }
    for (const saida of ["tela", "csv", "whatsapp", "pdf"].filter((x) => !r.saidas.includes(x))) assert.deepEqual(achados(s[saida], nome), [], nome + " aparece em " + saida + ", que o registro não lista: o registro mente");
  }
});

test("CA-3: o cancelado e o removido não entram em soma nenhuma, e item sem valor (da lista comum) não é cobrança", () => {
  const comum = { id: "x1", texto: "Item comum, sem valor", criadoEm: 1, atualizadoEm: 1 };
  const base = Rot.linhas(itens, AGORA, "tela").map((x) => x.valor);
  assert.deepEqual(Rot.linhas([...itens, comum], AGORA, "tela").map((x) => x.valor), base);
  assert.deepEqual(Rot.linhas([itens[1], itens[4]], AGORA, "tela").map((x) => x.valor), [0, 0, 0, 0, 0], "só cancelado e removido: tudo zero");
  assert.ok(!D.csv(itens, AGORA).includes("Cobrança removida"), "o removido não sai nas linhas da planilha");
  assert.ok(D.csv(itens, AGORA).includes("Taxa cancelada"), "o cancelado sai na lista, com a situação, mas não na soma");
});

test("CA-3: virada de dia e de ano mudam o Vencido nas quatro saídas ao mesmo tempo", () => {
  for (const [agora, vencido] of [[new Date(2026, 11, 10, 23, 59), 0], [new Date(2026, 11, 11, 0, 1), 30000], [new Date(2027, 0, 10, 23, 59), 30000], [new Date(2027, 0, 11, 0, 1), 155050]]) {
    const s = saidas(itens, agora.getTime()), nome = t("rotulo.vencido");
    for (const saida of ["tela", "csv", "whatsapp"]) assert.deepEqual(achados(s[saida], nome), [vencido], saida + " em " + agora.toISOString());
  }
});

// ---------- CA-4 e CA-5: o que escapa do registro ----------
const SEM = (f) => f.replace(/\\/g, "/");
const listarJS = (dir) => readdirSync(new URL("../" + dir, import.meta.url), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listarJS(dir + e.name + "/") : e.name.endsWith(".js") ? [dir + e.name] : []));
const PALAVRAS_DE_DINHEIRO = /R\$|\btotal\b|receber|\bpag[oa]s?\b|\bsaldo\b|vencid/i;
// Textos de dinheiro do catálogo que NÃO são um rótulo de soma (nome da tela, aviso, situação de um registro, campo): cada um com o motivo. Texto novo com palavra de dinheiro sem linha aqui e sem rótulo no registro reprova.
const NAO_ROTULOS = {
  "padrao.resumo.titulo": "demonstração só de tela do Resumo no topo (uma saída só: não há o que comparar); o app herdeiro troca pelo registro",
  "padrao.resumo.detalhe": "idem, texto do Resumo da demonstração de tela",
  "padrao.resumo.periodo": "idem, período do Resumo da demonstração de tela",
  "padrao.falta-pagar": "título de bloco da demonstração de tela, sem número próprio",
  "padrao.gerar": "botão da demonstração da confirmação com prévia",
  "padrao.gerado": "aviso falado da demonstração da confirmação",
  "horario.pago": "situação de pagamento do cartão de horário (um registro por vez), não é soma",
  "horario.nao-pago": "idem",
  "comece.progresso": "\"total\" aqui é a contagem de passos do Comece por aqui, não dinheiro",
  "dinheiro.valor": "rótulo do campo de valor (entrada), não é soma",
  "dinheiro.erro.maximo": "mensagem de erro do campo com o limite (Limite.VALOR_MAXIMO)",
  "dinheiro.situacao.pago": "situação de um registro na lista, não é soma",
  "dinheiro.situacao.vencido": "situação de um registro na lista, não é soma",
  "dinheiro.adicionar": "botão do formulário",
  "dinheiro.nota": "frase que explica na tela o cancelado (está na lista e fora do total): a contagem vem do próprio registro, não é soma de valor",
  "dinheiro.vazio": "tela vazia da lista",
  "dinheiro.titulo": "título da seção",
  "dinheiro.whatsapp-titulo": "primeira linha do texto do WhatsApp",
  "dinheiro.pdf-titulo": "título do PDF"
};
function catalogoPtBR() { return { ...require("../src/idiomas/pt-BR.js"), ...require("../src/idiomas/sob-demanda/dinheiro.js")["pt-BR"] }; }
// Achados do catálogo: rótulo no catálogo sem linha no registro (e o contrário) e texto com palavra de dinheiro que não é rótulo nem está na lista de motivos.
function varrerCatalogo(catalogo, registro, naoRotulos) {
  const achado = [], chavesDoRegistro = new Set(registro.map((r) => r.rotulo));
  for (const [k, v] of Object.entries(catalogo)) {
    const texto = typeof v === "string" ? v : Object.values(v).join(" ");
    if (k.startsWith("rotulo.") && !chavesDoRegistro.has(k)) achado.push(k + ": rótulo de dinheiro sem linha em src/rotulos-de-dinheiro.js");
    else if (!k.startsWith("rotulo.") && PALAVRAS_DE_DINHEIRO.test(texto) && !(k in naoRotulos)) achado.push(k + ": texto de dinheiro (\"" + texto.slice(0, 40) + "\") fora do registro: ponha uma linha em src/rotulos-de-dinheiro.js ou, se não é soma, explique em NAO_ROTULOS");
  }
  for (const k of chavesDoRegistro) if (!(k in catalogo)) achado.push(k + ": linha do registro sem texto no catálogo");
  for (const k of Object.keys(naoRotulos)) if (!(k in catalogo)) achado.push(k + ": exceção que sobrou (a chave não existe mais)");
  return achado;
}
// Literais (textos entre aspas ou crase) de um arquivo, sem os comentários.
function literais(fonte) {
  const { codigo, emString } = lerCodigo(fonte), saida = [];
  for (let i = 0, ini = -1; i <= codigo.length; i++) {
    if (i < codigo.length && emString[i]) { if (ini < 0) ini = i; } else if (ini >= 0) { saida.push({ texto: codigo.slice(ini + 1, i - 1), linha: codigo.slice(0, ini).split("\n").length }); ini = -1; }
  }
  return saida;
}
const FONTES_SRC = listarJS("src/").filter((f) => !f.startsWith("src/idiomas/"));
const GERADORES = FONTES_SRC.filter((f) => /text\/csv|\.csv\b|%PDF|PreviaPdf|wa\.me/.test(lerCodigo(ler(f)).codigo));

test("CA-4: rótulo novo sem linha no registro reprova: o catálogo e os geradores de CSV, WhatsApp e PDF são varridos por palavra de dinheiro", () => {
  assert.deepEqual(varrerCatalogo(catalogoPtBR(), Rot.ROTULOS, NAO_ROTULOS), []);
  assert.ok(GERADORES.includes("src/demo-dinheiro.js"), "a varredura acha o gerador: " + GERADORES);
  for (const f of GERADORES) {
    const soltos = literais(ler(f)).filter((l) => PALAVRAS_DE_DINHEIRO.test(l.texto) && !/^[a-z0-9._-]+$/.test(l.texto));   // chave do catálogo ou id técnico (tudo minúsculo, sem espaço) não é texto de tela
    assert.deepEqual(soltos.map((l) => f + ":" + l.linha + " " + l.texto), [], f + ": texto de dinheiro escrito no gerador (tem de vir do catálogo, pelo registro)");
  }
});

test("CA-4: a varredura pega o defeito (rótulo novo no catálogo, linha do registro sem texto, frase de dinheiro solta num gerador)", () => {
  const catalogo = catalogoPtBR();
  assert.match(varrerCatalogo({ ...catalogo, "rotulo.saldo": "Saldo" }, Rot.ROTULOS, NAO_ROTULOS).join("\n"), /rotulo\.saldo: rótulo de dinheiro sem linha/);
  assert.match(varrerCatalogo({ ...catalogo, "tela.falta": "Falta receber" }, Rot.ROTULOS, NAO_ROTULOS).join("\n"), /tela\.falta: texto de dinheiro/);
  assert.match(varrerCatalogo({ ...catalogo, "tela.preco": "Preço: R$ 10" }, Rot.ROTULOS, NAO_ROTULOS).join("\n"), /tela\.preco/);
  assert.match(varrerCatalogo(catalogo, [...Rot.ROTULOS, { rotulo: "rotulo.saldo" }], NAO_ROTULOS).join("\n"), /rotulo\.saldo: linha do registro sem texto/);
  assert.match(varrerCatalogo(catalogo, Rot.ROTULOS, { ...NAO_ROTULOS, "x.sumiu": "motivo" }).join("\n"), /x\.sumiu: exceção que sobrou/);
  const fonte = 'function pdf() { linha("A receber: " + v); linha(t("rotulo.total")); }';
  assert.deepEqual(literais(fonte).filter((l) => PALAVRAS_DE_DINHEIRO.test(l.texto) && !/^[a-z0-9._-]+$/.test(l.texto)).map((l) => l.texto), ["A receber: "]);
});

const NUMERO_FIXO = /\b\d+\s*\/\s*\d+\b|\b\d+\s*%|R\$\s*\d/;
// Texto fixo com número (20/30, 33%, R$ 240) fora do catálogo: o número precisa vir do cálculo, e a frase do catálogo. Literais técnicos ficam em PERMITIDOS, cada um com o motivo.
const PERMITIDOS_COM_NUMERO = [];
test("CA-5: nenhum texto fixo com número (\"20/30\", \"33%\", \"R$ 240\") fora do catálogo", () => {
  const achado = FONTES_SRC.flatMap((f) => literais(ler(f)).filter((l) => NUMERO_FIXO.test(l.texto) && !PERMITIDOS_COM_NUMERO.includes(f + " " + l.texto)).map((l) => f + ":" + l.linha + " " + l.texto));
  assert.deepEqual(achado, []);
  assert.deepEqual(literais('x = "20/30 pagos"; y = `33% do total`; z = "R$ 240,00";').filter((l) => NUMERO_FIXO.test(l.texto)).map((l) => l.texto), ["20/30 pagos", "33% do total", "R$ 240,00"], "o detector acusa os exemplos");
});

// ---------- CA-6 (prova de que pega): o que os mutantes plantam, na mão ----------
test("CA-6: se o CSV somar por conta própria (incluindo o cancelado) ou o PDF mantiver a frase antiga, o teste de saídas iguais falha (o que os mutantes CI1 e CI2 plantam)", () => {
  const s = saidas();
  const csvTorto = s.csv.replace("Total;2.550,50", "Total;3.849,50");
  assert.notEqual(csvTorto, s.csv, "a troca pegou no texto do CSV");
  assert.notEqual(achados(csvTorto, t("rotulo.total"))[0], achados(s.tela, t("rotulo.total"))[0], "o número torto é visto");
  const pdfAntigo = limpo(s.pdf).replace(/A receber: R\$ 1\.750,50/, "A receber: R$ 240,00");   // limpo(): o leitor próprio devolve espaço duro (sem pdftotext no PATH)
  assert.match(pdfAntigo, /A receber: R\$ 240,00/, "a troca pegou no texto do PDF");
  assert.notEqual(achados(pdfAntigo, t("rotulo.a-receber"))[0], cenario.esperado["rotulo.a-receber"]);
});

// ---------- M3: o CSV confere linha a linha (situação e valor de cada registro), não só os totais ----------
function linhasDoCsv(csv) {
  return limpo(csv).split("\r\n").slice(1).filter(Boolean).map((l) => l.split(";")).filter((c) => c.length === 4).map((c) => [c[0].replace(/^"|"$/g, ""), c[1], c[2].replace(/^"|"$/g, ""), c[3]]);
}
test("M3: o CSV tem uma linha por registro visível, com descrição, valor, situação (o cancelado marcado como cancelado) e vencimento do cenário", () => {
  assert.deepEqual(linhasDoCsv(D.csv(itens, AGORA)), cenario.linhas);
  assert.ok(cenario.linhas.some((l) => l[2] === "Cancelada" && l[1] === "500,00"), "o cancelado sai marcado");
  assert.equal(cenario.linhas.some((l) => l[0].includes("removida")), false, "o removido não sai");
  const torto = D.csv(itens, AGORA).replace('"Cancelada"', '"Em aberto"');
  assert.notDeepEqual(linhasDoCsv(torto), cenario.linhas, "o conferidor vê a situação trocada");
});

// ---------- o leitor próprio de PDF não devolve texto parcial ----------
test("o leitor próprio de PDF confere /Count e falha, sem devolver parcial, com página que falta ou texto em operador que ele não lê (TJ)", () => {
  const lista = Array.from({ length: 80 }, (_, i) => ({ id: "x" + i, texto: "Cobrança " + i, valor: 100, criadoEm: i + 1, atualizadoEm: i + 1 }));
  const bom = Buffer.from(D.pdf(lista, AGORA)), x = bom.toString("latin1");
  assert.ok(lerComLeitorProprio(bom).paginas.length >= 2, "o PDF de teste tem mais de uma página");
  const comTJ = x.replace(/\((Cobrança 3)\) Tj ET/, "[($1)] TJ ET");
  assert.notEqual(comTJ, x);
  assert.throws(() => lerComLeitorProprio(Buffer.from(comTJ, "latin1")), /não lê|parcial/);
  assert.throws(() => lerComLeitorProprio(Buffer.from(x.replace(/\/Count (\d+)/, (_, n) => "/Count " + (+n + 1)), "latin1")), /páginas/);
  assert.throws(() => lerComLeitorProprio(Buffer.from(x.replace(/\/Count (\d+)/, (_, n) => "/Count " + (+n - 1)), "latin1")), /páginas/);
  assert.throws(() => lerComLeitorProprio(Buffer.from(x.replace(/(<< \/Type \/Page \/Parent 2 0 R [^\n]*>>)\nendobj/, "<< /Type /Foo >>\nendobj"), "latin1")), /páginas|conteúdo/);
  assert.doesNotThrow(() => lerComLeitorProprio(Buffer.from(D.pdf([{ id: "b", texto: "BT (Tj) ET TJ", valor: 100, criadoEm: 1, atualizadoEm: 1 }], AGORA))), "texto que parece operador, entre parênteses, não confunde");
});

test("emoji no PDF (Helvetica sem emoji): vira [emoji], um por emoji (família, bandeira e pele contam um), nunca \"??\" em silêncio; o CSV guarda o emoji", () => {
  for (const [entra, sai] of [["Festa 🎉", "Festa [emoji]"], ["🎉🎉", "[emoji][emoji]"], ["Família 👨\u200D👩\u200D👧 ok", "Família [emoji] ok"], ["Brasil 🇧🇷", "Brasil [emoji]"], ["Oi 👍🏽", "Oi [emoji]"], ["\u2764\uFE0F amor", "[emoji] amor"], ["Sem emoji ñ", "Sem emoji ñ"], ["número 1\uFE0F\u20E3", "número [emoji]"]]) assert.equal(D.semEmoji(entra), sai, entra);
  const bytes = D.pdf([{ id: "e", texto: "Festa 🎉🎉 de 日本", valor: 100, criadoEm: 1, atualizadoEm: 1 }], AGORA);
  const texto = lerComLeitorProprio(bytes).paginas[0].itens.map((i) => i.texto);
  assert.ok(texto.includes("Festa [emoji][emoji] de [?][?]"), texto.join(" | "));   // 3º commit: o que o WinAnsi não tem (CJK) vira [?], nunca "??" em silêncio
  assert.ok(D.csv([{ id: "e", texto: "Festa 🎉", valor: 100, criadoEm: 1, atualizadoEm: 1 }], AGORA).includes('"Festa 🎉"'));
  const P = D.PAGINA, longo = D.pdf([{ id: "e", texto: "🎉".repeat(60), valor: 99999999, criadoEm: 1, atualizadoEm: 1 }], AGORA);
  for (const it of lerComLeitorProprio(longo).paginas.flatMap((p) => p.itens)) assert.ok(it.x + D.largura(it.texto, it.corpo) <= P.w - P.m + 0.05, "emoji em excesso passou da margem: " + it.texto.slice(0, 20));
});

// 3º commit (M3): © ® ™ € “ ” ‘ ’ — – … • existem no WinAnsi e saem certos; só o que ele não tem vira [emoji] (pictográfico) ou [?] (CJK, árabe...).
const WINANSI = "\u20ac\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152\u017d\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153\u017e\u0178\u00a9\u00ae";
const FRASE = "Tinta Suvinil\u00ae \u00a9 \u2122 \u201caspas\u201d \u2014 \u2026 \u20ac \u2022 \u2018x\u2019 \u2013 caf\u00e9";
test("M3: © ® ™ € “ ” ‘ ’ — – … • saem certos no PDF (pdftotext e leitor próprio leem igual); o resto do WinAnsi também; emoji vira [emoji] e CJK vira [?]", () => {
  assert.equal(D.semEmoji(FRASE), FRASE, "o que o WinAnsi tem não é trocado");
  for (const c of WINANSI) assert.equal(D.semEmoji(c), c, "U+" + c.codePointAt(0).toString(16));
  for (const [entra, sai] of [["Festa \u{1F389} \u00a9", "Festa [emoji] \u00a9"], ["\u2122\uFE0F ok", "\u2122 ok"], ["日本語", "[?][?][?]"], ["a\u0645b", "a[?]b"], ["\u{1D49C}", "[?]"], ["x \u2764\uFE0F \u2122", "x [emoji] \u2122"]]) assert.equal(D.semEmoji(entra), sai, entra);
  const bytes = D.pdf([{ id: "a", texto: FRASE, valor: 100, criadoEm: 1, atualizadoEm: 1 }, { id: "b", texto: WINANSI, valor: 100, criadoEm: 1, atualizadoEm: 1 }], AGORA);
  assert.ok(Buffer.from(bytes).includes(Buffer.from([0x99])) && Buffer.from(bytes).includes(Buffer.from([0x93])) && Buffer.from(bytes).includes(Buffer.from([0x80])), "os códigos WinAnsi (0x80 euro, 0x93 aspas, 0x99 ™) estão no arquivo");
  const proprio = lerComLeitorProprio(bytes).paginas.flatMap((p) => p.itens.map((i) => i.texto));
  assert.ok(proprio.includes(FRASE) && proprio.includes(WINANSI), "o leitor próprio lê: " + proprio.join(" | "));
  const todo = textoDoPdf(bytes).replace(/\s+/g, " ");   // pdftotext, quando existe (o mesmo leitor próprio, quando não)
  assert.ok(todo.includes(FRASE) && todo.includes(WINANSI), "o texto do PDF: " + todo);
  if (temPdftotext()) {   // os dois leitores, lado a lado
    const dir = mkdtempSync(path.join(os.tmpdir(), "m3-"));
    try {
      writeFileSync(path.join(dir, "a.pdf"), bytes);
      const r = spawnSync("pdftotext", ["-enc", "UTF-8", path.join(dir, "a.pdf"), "-"], { encoding: "utf8" }).stdout.replace(/\s+/g, " ");
      assert.ok(r.includes(FRASE) && r.includes(WINANSI), "pdftotext: " + r);
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
});

test("M3: a tabela de larguras sabe a Helvetica dos símbolos do WinAnsi (valores do AFM) e a caixa de cada palavra no PDF bate (pdftotext -bbox)", () => {
  const AFM_SIMBOLOS = { "\u20ac": 556, "\u2026": 1000, "\u201c": 333, "\u201d": 333, "\u2018": 222, "\u2019": 222, "\u2022": 350, "\u2013": 556, "\u2014": 1000, "\u2122": 1000, "\u00a9": 737, "\u00ae": 737, "\u0152": 1000, "\u0153": 944, "\u0160": 667, "\u0161": 500, "\u017d": 611, "\u017e": 500, "\u0178": 667, "\u2020": 556, "\u2030": 1000 };
  for (const [c, w] of Object.entries(AFM_SIMBOLOS)) assert.equal(D.largura(c, 1000), w, "U+" + c.codePointAt(0).toString(16));
  assert.equal(D.largura("[?]", 1000), 278 + 556 + 278, "o [?] que o PDF escreve tem a largura de [?]");
  if (!temPdftotext()) return;
  const palavras = ["\u201cWolfgang\u201d", "Tinta\u00ae", "\u00a9Miranda", "Pre\u00e7o\u20ac", "\u2022WM\u2122", "Fim\u2026", "a\u2013b\u2014c", "\u2018MW\u2019"];
  const dir = mkdtempSync(path.join(os.tmpdir(), "m3b-"));
  try {
    writeFileSync(path.join(dir, "a.pdf"), D.pdf(palavras.map((w, i) => ({ id: "s" + i, texto: w, valor: 100 + i, criadoEm: i + 1, atualizadoEm: i + 1 })), AGORA));
    const html = spawnSync("pdftotext", ["-bbox", path.join(dir, "a.pdf"), "-"], { encoding: "utf8" }).stdout;
    let n = 0;
    for (const m of html.matchAll(/<word xMin="([\d.]+)" yMin="[\d.]+" xMax="([\d.]+)" yMax="[\d.]+">([^<]*)<\/word>/g)) {
      const palavra = m[3].replace(/&amp;/g, "&"), real = +m[2] - +m[1];
      if (!palavras.includes(palavra)) continue;
      n++; assert.ok(Math.abs(real - D.largura(palavra, 10)) <= 0.015 * real + 1.6, palavra + ": caixa " + real.toFixed(2) + " contra a tabela " + D.largura(palavra, 10).toFixed(2));
    }
    assert.equal(n, palavras.length, "palavras medidas");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

// ---------- Regra C: largura pelo pior caso (PDF) ----------
const AFM = { " ": 278, W: 944, M: 833, i: 222, l: 222, m: 833, "0": 556, "9": 556, ".": 278, ",": 278, R: 722, $: 556, "N": 722, "º": 1000 };   // Helvetica (Adobe AFM): conferência independente da tabela do gerador
test("Regra C: a tabela de larguras do PDF bate com a Helvetica (valores do AFM; e, havendo pdftotext, com a caixa de cada palavra do PDF)", () => {
  for (const [c, w] of Object.entries(AFM)) assert.equal(D.largura(c, 1000), c === "º" ? 1000 : w, JSON.stringify(c));
  assert.equal(D.largura("é", 1000), D.largura("e", 1000), "o acento vale o da letra");
  assert.equal(D.largura("\u00a0", 1000), 278);
  assert.equal(D.largura("日", 1000), 1000, "o que a tabela não conhece vale o pior caso");
  if (!temPdftotext()) return;
  const lista = Array.from({ length: 30 }, (_, i) => ({ id: "w" + i, texto: "Wolfgang Mirandópolis " + "WM".repeat(i % 7) + i, valor: 99999999 - i, criadoEm: i + 1, atualizadoEm: i + 1 }));
  const dir = mkdtempSync(path.join(os.tmpdir(), "bbox-"));
  try {
    writeFileSync(path.join(dir, "a.pdf"), D.pdf(lista, AGORA));
    const html = spawnSync("pdftotext", ["-bbox", path.join(dir, "a.pdf"), "-"], { encoding: "utf8" }).stdout;
    let n = 0;
    for (const m of html.matchAll(/<word xMin="([\d.]+)" yMin="[\d.]+" xMax="([\d.]+)" yMax="[\d.]+">([^<]*)<\/word>/g)) {
      const palavra = m[3].replace(/&amp;/g, "&"), real = +m[2] - +m[1];
      const pequeno = real < 40 ? 1 : 0.015 * real + 0.6;   // tolerância de arredondamento do leitor: 1,5% da palavra
      if (/^[A-Za-zÀ-ÿ0-9$.,:]+$/.test(palavra) && palavra !== "Cobranças") { n++; assert.ok(Math.abs(real - D.largura(palavra, 10)) <= pequeno + 1, palavra + ": caixa " + real.toFixed(2) + " contra a tabela " + D.largura(palavra, 10).toFixed(2)); }
    }
    assert.ok(n > 30, "palavras medidas: " + n);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

function pior(n, nome) {
  return Array.from({ length: n }, (_, i) => ({ id: "p" + String(i).padStart(5, "0"), texto: i === n - 1 ? nome : "Cobrança " + i, valor: i === n - 1 ? Limite.VALOR_MAXIMO : 1234 + i, situacao: "aberto", criadoEm: i + 1, atualizadoEm: i + 1 }));
}
test("Regra C: o PDF com o pior caso (R$ 999.999,99, nº 1234, nome de 40 letras largas) não passa da margem nem do pé da página, e nome, nº e valor não se encostam", () => {
  const P = D.PAGINA;
  for (const nome of ["W".repeat(40), "M".repeat(40) + "WWWW", "Wolfgang Amadeus Mozart Wilhelmina Marchetti Webber".repeat(2), "x".repeat(200), "WWWWWWWWWWWWWWWWWWWW WWWWWWWWWWWWWWWWWWWW"]) {
    const bytes = D.pdf(pior(1234, nome), AGORA), { paginas } = itensDoPdf(bytes);
    assert.ok(paginas.length > 20, "1234 linhas viram várias páginas: " + paginas.length);
    for (const [i, p] of paginas.entries()) {
      assert.equal(p.largura, P.w);
      for (const it of p.itens) {
        const fim = it.x + D.largura(it.texto, it.corpo);
        assert.ok(it.x >= P.m - 0.01 && fim <= P.w - P.m + 0.05, "página " + (i + 1) + ": '" + it.texto.slice(0, 30) + "' vai de " + it.x + " a " + fim.toFixed(2) + " (margem " + P.m + ")");
        assert.ok(it.y >= P.m - 0.01 && it.y <= P.h - P.m + 0.01, "página " + (i + 1) + ": '" + it.texto.slice(0, 30) + "' fora da altura: y " + it.y);
      }
    }
    const todos = paginas.flatMap((p) => p.itens);
    assert.ok(todos.some((x) => x.texto === "1234"), "o nº 1234 está lá");
    const valor = todos.filter((x) => limpo(x.texto) === "R$ 999.999,99");
    assert.equal(valor.length, 1, "o valor do teto aparece inteiro, uma vez");
    const nomes = paginas.find((p) => p.itens.includes(valor[0])).itens.filter((x) => x.x === P.nomeX && x.y === valor[0].y);
    assert.ok(nomes.length === 1 && nomes[0].x + D.largura(nomes[0].texto, 10) < valor[0].x - 4, "o nome não encosta no valor: " + nomes.map((n) => n.texto));
    const letras = (s) => s.replace(/[^A-Za-z]/g, "");
    assert.equal(letras(todos.filter((x) => x.x === P.nomeX && x.y <= valor[0].y + 0.01 && paginas.at(-1).itens.includes(x)).map((x) => x.texto).join("")), letras(nome), "nada do nome foi cortado: " + nome.slice(0, 20));
  }
});

test("Regra C: nome com parênteses, barra invertida e letra fora do Latin-1 não quebra o PDF (escapados, e o que não cabe vira [?])", () => {
  const bytes = D.pdf([{ id: "a", texto: "A (B) \\ C 日本 ñ", valor: 100, criadoEm: 1, atualizadoEm: 1 }], AGORA);
  assert.equal(lerComLeitorProprio(bytes).paginas[0].itens.some((i) => i.texto === "A (B) \\ C [?][?] ñ"), true);
  assert.match(textoDoPdf(bytes), /A \(B\) \\ C \[\?\]\[\?\] ñ/);
});

test("CSV: texto que começa com fórmula (também depois de espaço ou invisível) sai com apóstrofo, entre aspas, e as aspas dobram", () => {
  for (const [texto, esperado] of [["=1+1", '"\'=1+1"'], ["+55 11", '"\'+55 11"'], ["-1", '"\'-1"'], ["@SOMA(A1)", '"\'@SOMA(A1)"'], ["\tx", '"\'\tx"'], ["\u200b=1", '"\'\u200b=1"'], ["Ana", '"Ana"'], ['Ele disse "oi"', '"Ele disse ""oi"""'], ["a;b", '"a;b"']]) {
    const csv = D.csv([{ id: "a", texto, valor: 100, criadoEm: 1, atualizadoEm: 1 }], AGORA);
    assert.ok(csv.split("\r\n")[1].startsWith(esperado + ";1,00;"), JSON.stringify(texto) + " -> " + csv.split("\r\n")[1]);
  }
  assert.ok(D.csv([], AGORA).startsWith("\uFEFFDescrição;Valor;Situação;Vence em\r\n"), "BOM e cabeçalho");
});

test("o leitor de valor aceita só reais com vírgula decimal (1.250,50) e devolve centavos; nada de ponto decimal, notação científica, símbolo ou dígito de outro alfabeto", () => {
  for (const [texto, c] of [["1.250,50", 125050], ["1250,5", 125050], ["1250", 125000], ["0,01", 1], ["999.999,99", 99999999], ["1.000.000,00", 100000000], ["  12 ,30", 1230], ["1\u00a0250,50", 125050], ["1 250,50", 125050], ["12 345", 1234500], ["10 200,5", 1020050]]) assert.equal(D.lerValor(texto), c, texto);
  for (const ruim of ["", "abc", "1250.50", "1.25,50", "1,250.50", "1e3", "R$ 10", "-5", "+5", "١٢٣", "1,234", "1.2345,00", "1..000,00", ",50", "10,", "10 20", "1 2 3", "10 2000", "1 25,50", "1.250 000,00", "12\n34", "10 20,50", "10\t200", "10\n200", "10\u2009200", "10\u202f200", "10\u3000200", "10\u200a200", "10\u2003200,50"]) assert.equal(D.lerValor(ruim), null, JSON.stringify(ruim));
  assert.equal(D.lerValor("9".repeat(40)), Infinity, "número gigante não vira número seguro");
});

const SOMA_PERMITIDA = { "src/demo-agenda.js": "demonstração só de tela (o Resumo \"Falta receber\"): uma saída só, sem CSV, WhatsApp nem PDF de dinheiro, então não há o que comparar; o herdeiro troca pelo registro" };
// Soma de valor fora do registro: `x + r.valor`, `r.valor + x`, `total += r.valor`, `.reduce(... valor ...)`, `soma(`.
const SOMA_PROPRIA = /\.valor\s*[-+*]|[-+*]\s*[\w.]*\.valor|[-+*]=\s*[\w.[\]]*\.valor|\breduce\([^;]*?(?:;[^;]*?){0,3}\bvalor\b|\bsoma\(|\b(\w+)\s*=\s*\1\s*[-+*]\s*[^"'`\s]|\bfor\s*\([^)]*\bof\b[^)]*\)\s*\{?[^}]*?(?:\bvalor\b[^}]*?[-+*]=|[-+*]=[^}]*?\bvalor\b)/;   // 3º commit: também `s = s + x` e `for (... of ...) s += x`
test("só o registro soma: nenhum gerador de saída soma `valor` por conta própria (nem com `+=`, nem com `reduce`)", () => {
  for (const f of GERADORES.filter((x) => !(x in SOMA_PERMITIDA))) {
    const { codigo } = lerCodigo(ler(f));
    assert.ok(!SOMA_PROPRIA.test(codigo), f + ": soma de dinheiro fora de src/rotulos-de-dinheiro.js");
  }
  for (const solta of ["total += r.valor;", "t = t + r.valor;", "x = r.valor + 1", "l.reduce(function (s, r) { return s + r.valor; }, 0)", "l.reduce((s, r) => { const v = r.valor; return s + v; }, 0)", "itens.reduce(function (a, r) { var c = 1; return a + r.valor; }, 0)", "soma(l)", "t -= r.valor", "s = s + Number(r.valor)", "var s = 0; for (const r of l) { const v = r.valor; s = s + v; }", "for (const r of l) { const v = r.valor; total += v; }", "for (const r of visiveis(itens)) s += r.valor;"]) assert.ok(SOMA_PROPRIA.test(solta), "o detector deixou passar: " + solta);
  for (const ok of ["tabela += x;", "var valor = Rot.reais(r.valor);", "Array.from(s).reduce(function (a, c) { return a + 1; }, 0) * tam / 1000", "x = x + \"a\"", "for (const c of s) tabela += c;", "for (const [k, v] of Object.entries(o)) { texto += \"a\"; }"]) assert.ok(!SOMA_PROPRIA.test(ok), "falso alarme: " + ok);
});
