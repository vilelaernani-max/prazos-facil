// T-6, CA-7 e CA-13: o arquivo de agenda (.ics) leva título, data e o protocolo no texto, e o texto digitado nunca vira linha, campo ou evento novo.
// Leitor do teste: desdobra as linhas (CRLF + espaço) e desfaz o escape do RFC 5545, para provar que o texto original volta inteiro.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const Ics = require("../src/ics.js");
const AGORA = Date.UTC(2026, 11, 28, 15, 30, 5);

function ler(texto) {
  assert.ok(texto.endsWith("\r\n"), "termina em CRLF");
  assert.ok(!/(^|[^\r])\n/.test(texto), "nenhum LF solto: toda quebra de linha é CRLF");
  const bruto = texto.split("\r\n");
  bruto.pop();
  for (const l of bruto) assert.ok(Buffer.byteLength(l, "utf8") <= 75, "linha com mais de 75 bytes: " + l.length);
  const linhas = [];
  for (const l of bruto) { if (l.startsWith(" ")) linhas[linhas.length - 1] += l.slice(1); else linhas.push(l); }
  return linhas;
}
function desescapar(v) { let r = ""; for (let i = 0; i < v.length; i++) { if (v[i] === "\\") { const n = v[++i]; r += n === "n" ? "\n" : n; } else r += v[i]; } return r; }
const campo = (linhas, nome) => { const l = linhas.find((x) => x.startsWith(nome + ":") || x.startsWith(nome + ";")); return l === undefined ? undefined : l.slice(l.indexOf(":") + 1); };

test("evento de dia inteiro com título, data e protocolo no texto; DTEND é o dia seguinte; livre; carimbo em UTC", () => {
  const l = ler(Ics.evento({ id: "c1", titulo: "Cobrar a Loja X", descricao: "Protocolo 2026-889. Prometeram retorno.", data: "2026-12-30", agora: AGORA }));
  assert.deepEqual(l.filter((x) => /^(BEGIN|END|VERSION|CALSCALE|METHOD):/.test(x)), ["BEGIN:VCALENDAR", "VERSION:2.0", "CALSCALE:GREGORIAN", "METHOD:PUBLISH", "BEGIN:VEVENT", "END:VEVENT", "END:VCALENDAR"]);
  assert.equal(campo(l, "DTSTART"), "20261230");
  assert.ok(l.includes("DTSTART;VALUE=DATE:20261230") && l.includes("DTEND;VALUE=DATE:20261231"));
  assert.equal(campo(l, "DTSTAMP"), "20261228T153005Z");
  assert.equal(campo(l, "SUMMARY"), "Cobrar a Loja X");
  assert.match(desescapar(campo(l, "DESCRIPTION")), /Protocolo 2026-889/);
  assert.equal(campo(l, "TRANSP"), "TRANSPARENT");
  assert.equal(campo(l, "UID"), "c1-20261230@prazos-facil");
});

test("DTEND vira o mês e o ano (31/12 -> 01/01, 28/02 de ano comum -> 01/03, 29/02 bissexto -> 01/03)", () => {
  for (const [d, fim] of [["2026-12-31", "20270101"], ["2027-02-28", "20270301"], ["2028-02-28", "20280229"], ["2028-02-29", "20280301"], ["2199-12-30", "21991231"]]) {
    const l = ler(Ics.evento({ id: "x", titulo: "t", descricao: "d", data: d, agora: AGORA }));
    assert.equal(campo(l, "DTEND"), fim, d);
  }
});

test("data que não existe, fora de 1900 a 2199, texto ou vazia: recusa (nunca um evento com data inventada)", () => {
  for (const d of ["2026-02-30", "2027-02-29", "2026-13-01", "2026-00-10", "1899-12-31", "2200-01-01", "26-12-30", "2026-12-30T10:00", "", null, undefined, 20261230, "2026-12-3"]) assert.throws(() => Ics.evento({ id: "x", titulo: "t", descricao: "d", data: d, agora: AGORA }), RangeError, String(d));
  assert.throws(() => Ics.evento({ id: "x", titulo: "t", descricao: "d", data: "2026-12-30", agora: NaN }), RangeError);
  assert.throws(() => Ics.evento({ id: "x", titulo: "t", descricao: "d", data: "2026-12-30" }), RangeError);
});

const HOSTIS = [
  "Loja, Ltda; filial 2", "a\\b\\nc", "linha 1\nlinha 2\r\nlinha 3\rlinha 4", "x\u2028y\u2029z\u0085w", "tab\there\u0000nulo\u0007sino\u001b[31m",
  "FIM\r\nEND:VEVENT\r\nBEGIN:VEVENT\r\nSUMMARY:Evento falso", "\r\nATTENDEE:mailto:a@b.c", "ação ç ñ 日本語 😀 👨\u200D👩\u200D👧 \u202e invertido", ";;;,,,\\\\\\", "'=1+1\"<script>alert(1)</script>",
  "palavra".repeat(40), "é".repeat(200), "😀".repeat(100), "a".repeat(74) + "ç" + "b".repeat(74), "a".repeat(73) + "😀" + "b".repeat(10), "linha longa, com vírgula; e ponto e vírgula\\ ".repeat(30),
];

test("texto hostil no título e na descrição: cada valor volta igual (menos controles), fica numa linha lógica só, nenhuma linha passa de 75 bytes e nenhum campo ou evento novo nasce", () => {
  for (const t of HOSTIS) {
    const texto = Ics.evento({ id: "c1", titulo: t, descricao: "Protocolo " + t, data: "2026-12-30", agora: AGORA });
    const l = ler(texto);
    assert.equal(l.filter((x) => x === "BEGIN:VEVENT").length, 1, "um evento só: " + JSON.stringify(t).slice(0, 60));
    assert.equal(l.filter((x) => x.startsWith("SUMMARY:")).length, 1);
    assert.equal(l.filter((x) => x.startsWith("DESCRIPTION:")).length, 1);
    assert.ok(!l.some((x) => /^(ATTENDEE|ORGANIZER|URL|ATTACH)/.test(x)), "nenhum campo de fora: " + JSON.stringify(t).slice(0, 60));
    assert.equal(l.length, 15, "o arquivo tem exatamente as 15 linhas do molde");
    const esperado = t.normalize("NFC").replace(/\r\n|\r|\u2028|\u2029|\u0085/g, "\n").replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u0084\u0086-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, "");
    assert.equal(desescapar(campo(l, "SUMMARY")), esperado, "título volta inteiro");
    assert.equal(desescapar(campo(l, "DESCRIPTION")), "Protocolo " + esperado, "descrição volta inteira");
  }
});

test("a dobra de linha nunca parte um caractere (emoji de 4 bytes e acento de 2 bytes no limite dos 75) e o texto desdobrado é o original", () => {
  for (let n = 60; n < 80; n++) {
    for (const c of ["😀", "ç", "日"]) {
      const t = "a".repeat(n) + c + "fim";
      const l = ler(Ics.evento({ id: "c", titulo: t, descricao: "", data: "2026-12-30", agora: AGORA }));
      assert.equal(desescapar(campo(l, "SUMMARY")), t, n + c);
    }
  }
});

test("texto de 5000 letras é cortado com reticências (arquivo de agenda não cresce sem limite)", () => {
  const l = ler(Ics.evento({ id: "c", titulo: "t", descricao: "x".repeat(5000), data: "2026-12-30", agora: AGORA }));
  const d = desescapar(campo(l, "DESCRIPTION"));
  assert.ok(d.length <= 3000 && d.endsWith("…"), d.length);
});

test("o id vira só letras, números e . _ : - (nada de quebra de linha no UID) e o nome do arquivo sai limpo", () => {
  const l = ler(Ics.evento({ id: "a\r\nBEGIN:X b@c;d", titulo: "t", descricao: "", data: "2026-12-30", agora: AGORA }));
  assert.match(campo(l, "UID"), /^[A-Za-z0-9_.:-]+-20261230@prazos-facil$/);
  assert.equal(Ics.nomeDoArquivo("chamado", "2026-12-30"), "prazos-facil-chamado-20261230.ics");
  assert.equal(Ics.nomeDoArquivo("../garantia legal/\r\n", "2026-12-30"), "prazos-facil-garantia-legal-20261230.ics");
});

test("mesma entrada, mesmo arquivo (nada de relógio nem sorteio dentro do módulo) e sem comentários de rede: não fala com a internet", () => {
  const e = { id: "c1", titulo: "t", descricao: "d", data: "2026-12-30", agora: AGORA };
  assert.equal(Ics.evento(e), Ics.evento(e));
  const fonte = readFileSync(new URL("../src/ics.js", import.meta.url), "utf8");
  assert.doesNotMatch(fonte.replace(/\/\/.*$/gm, ""), new RegExp(["Da" + "te\\.now", "new Da" + "te\\(\\)", "Math\\.random", "fetch", "XMLHttpRequest"].join("|")));
});

test("no arquivo bruto, vírgula, ponto e vírgula e barra do texto saem escapadas (nunca soltas), em todos os textos hostis", () => {
  for (const h of HOSTIS) {
    const l = ler(Ics.evento({ id: "c1", titulo: h, descricao: h, data: "2026-12-30", agora: AGORA }));
    for (const nome of ["SUMMARY", "DESCRIPTION"]) {
      const valor = campo(l, nome);
      assert.doesNotMatch(valor.replace(/\\\\|\\[,;n]/g, ""), /[,;\\]/, nome + ": " + JSON.stringify(h).slice(0, 40));
    }
  }
});
