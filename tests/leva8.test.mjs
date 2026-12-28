// 0.8.0 (docs/spec/0.8.0.md), o que se prova sem navegador: fontes e ícones recomprimidos sem perda (CA-1 a CA-3), arquivos e catálogo do resumo (CA-4, CA-6, CA-9, CA-10) e CSS só com tokens (CA-8). O resto está em tests/e2e/leva8.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
import { inflateSync } from "node:zlib";
import { cascoDoSw } from "./apoio/peso-do-app.mjs";

const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const bin = (p) => readFileSync(new URL("../" + p, import.meta.url));
const IMPRESSAO = JSON.parse(ler("tests/fixtures/peso-sem-perda.json"));
const tamanhos = (dir, fim) => readdirSync(new URL("../" + dir, import.meta.url)).filter((n) => n.endsWith(fim)).map((n) => statSync(new URL("../" + dir + "/" + n, import.meta.url)).size);

// Lê a tabela de um .woff (WOFF 1.0) e devolve { tag: sha256 dos bytes depois de descomprimir }.
function tabelasDoWoff(buf) {
  assert.equal(buf.toString("latin1", 0, 4), "wOFF");
  const n = buf.readUInt16BE(12), r = {};
  for (let i = 0; i < n; i++) {
    const e = 44 + 20 * i, tag = buf.toString("latin1", e, e + 4), off = buf.readUInt32BE(e + 4), cl = buf.readUInt32BE(e + 8), ol = buf.readUInt32BE(e + 12);
    const bruto = buf.subarray(off, off + cl), dados = cl < ol ? inflateSync(bruto) : bruto;
    assert.equal(dados.length, ol, tag + ": tamanho original");
    r[tag] = createHash("sha256").update(dados).digest("hex").slice(0, 16);
  }
  return r;
}

test("CA-1: os três .woff têm as mesmas tabelas e os mesmos bytes depois de descomprimir (glifos, métricas e cmap iguais) e pesam até 66 000 bytes juntos", () => {
  const nomes = Object.keys(IMPRESSAO.fontes);
  assert.equal(nomes.length, 3);
  for (const nome of nomes) assert.deepEqual(tabelasDoWoff(bin("fonts/" + nome)), IMPRESSAO.fontes[nome], nome);
  const total = tamanhos("fonts", ".woff").reduce((a, b) => a + b, 0);
  assert.ok(total <= 66000, `fontes com ${total} bytes (eram 68 692)`);
});

test("CA-2: os quatro PNG pesam até 30 000 bytes juntos e a impressão dos pixels (no Chromium) está na fixture; assinatura PNG e IEND no fim", () => {
  const nomes = Object.keys(IMPRESSAO.icones);
  assert.equal(nomes.length, 4);
  for (const nome of nomes) {
    const b = bin("icones/" + nome);
    assert.deepEqual([...b.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10], nome);
    assert.equal(b.toString("latin1", b.length - 8, b.length - 4), "IEND", nome);
    assert.deepEqual([b.readUInt32BE(16), b.readUInt32BE(20)], IMPRESSAO.icones[nome].slice(0, 2), nome + ": largura e altura");
  }
  const total = tamanhos("icones", ".png").reduce((a, b) => a + b, 0);
  assert.ok(total <= 30000, `PNG com ${total} bytes (eram 56 611)`);
});

test("CA-3: en.js e es.js seguem com as mesmas chaves do pt-BR.js (nada foi cortado)", () => {
  const chaves = (f) => [...ler("src/idiomas/" + f).matchAll(/^\s*"([^"]+)":/gm)].map((m) => m[1]);
  const base = chaves("pt-BR.js");
  assert.ok(base.length > 150);
  for (const f of ["en.js", "es.js"]) assert.deepEqual(chaves(f), base, f);
});

test("CA-4, CA-6, CA-9: src/resumo.js existe, está no CASCO e no index.html, e o catálogo tem as chaves do resumo nos três idiomas", () => {
  assert.ok(existsSync(new URL("../src/resumo.js", import.meta.url)));
  assert.ok(cascoDoSw(ler("sw.js")).includes("src/resumo.js"), "fora do CASCO");
  assert.match(ler("index.html"), /<script src="src\/resumo\.js"><\/script>/);
  assert.ok(ler("index.html").indexOf("src/resumo.js") < ler("index.html").indexOf("src/demo-agenda.js"), "resumo.js carrega antes da demonstração");
  for (const f of ["pt-BR.js", "en.js", "es.js"]) for (const k of ["resumo.periodo", "resumo.sem-valor", "padrao.resumo.titulo", "padrao.resumo.detalhe", "padrao.resumo.periodo"]) assert.match(ler("src/idiomas/" + f), new RegExp('"' + k.replace(/\./g, "\\.") + '":'), f + " " + k);
  assert.match(ler("src/idiomas/pt-BR.js"), /"resumo\.periodo": "Período: \{periodo\}"/);
});

test("CA-9: a demonstração monta o resumo antes dos blocos recolhidos", () => {
  const demo = ler("src/demo-agenda.js");
  assert.ok(demo.indexOf("Resumo.montar") > 0 && demo.indexOf("Resumo.montar") < demo.indexOf('bloco("horarios"'), "o resumo vem primeiro");
});

test("CA-8: o CSS do resumo usa só tokens (var(--...)), sem hexadecimal, sem unsafe-inline e com quebra de texto (o valor não quebra, o resto quebra em qualquer lugar)", () => {
  const css = ler("estilo.css");
  const regras = css.split("\n").filter((l) => /^\.resumo/.test(l));
  assert.ok(regras.length >= 5, "regras do resumo");
  for (const l of regras) { assert.ok(!/#[0-9a-fA-F]{3,8}\b/.test(l), "cor fora de token: " + l); }
  assert.match(regras.join("\n"), /\.resumo-valor\{[^}]*overflow-wrap:normal/);
  assert.match(regras.join("\n"), /\.resumo-detalhe[^{]*\{[^}]*overflow-wrap:anywhere/);
  assert.ok(!/\.resumo[^{]*\{[^}]*\b(width|min-width):\s*\d+(px|rem)/.test(regras.join("\n")), "largura fixa no resumo");
});

test("CA-10: o padrão do resumo está escrito sem citar app em docs/PADRAO-VISUAL-AGENDA.md e em docs/REGRAS-NO-MOLDE.md", () => {
  assert.match(ler("docs/PADRAO-VISUAL-AGENDA.md"), /## Resumo no topo/);
  assert.match(ler("docs/PADRAO-VISUAL-AGENDA.md"), /src\/resumo\.js/);
  assert.match(ler("docs/REGRAS-NO-MOLDE.md"), /src\/resumo\.js/);
  const secao = /## Resumo no topo([\s\S]*?)(\n## |$)/.exec(ler("docs/PADRAO-VISUAL-AGENDA.md"))[1];
  assert.ok(!/Agenda F|Translado|Prestação|Entrada e Saída|Matilha|Cuida|Revenda|SST/.test(secao), "a seção cita app");
});
