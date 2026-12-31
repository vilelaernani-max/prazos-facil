// 0.12.0 (docs/spec/0.12.0.md): último backup, lembrete e "Conferir um backup", o que se prova sem navegador.
// A prova de propriedade usa gerador pseudoaleatório semeado próprio (sem fast-check, que não está no molde): a semente vem de SEMENTE (ambiente) ou é fixa, e sai na mensagem de toda falha.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import nodeCrypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { listaDoApp, acharTermos, textosDoCatalogo, formatarTermos } from "./apoio/termos.mjs";

const require = createRequire(import.meta.url);
const Backup = require("../src/backup.js");
const Datas = require("../src/datas.js");
const Armazenamento = require("../src/armazenamento.js");
const LimparTexto = require("../src/limpar-texto.js");
const Conferir = require("../src/backup-conferir.js");
const { t } = require("../src/idioma.js");
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const APP = "prazos-facil";
const OPCOES = { app: APP, versaoApp: "0.12.0", criadoEm: "2026-12-26T10:00:00-03:00" };
const DIA = 864e5;

// ---------- Datas.diasEntre e Backup.situacao: uma tabela só, em vários fusos ----------
const local = (tz, texto) => { // "2026-03-08 00:30" em hora local do fuso `tz`
  const [d, h = "0:0"] = texto.split(" ");
  const [a, m, di] = d.split("-").map(Number), [hh, mm] = h.split(":").map(Number);
  return new Date(a, m - 1, di, hh, mm).getTime();
};
const noFuso = (tz, f) => { const antes = process.env.TZ; process.env.TZ = tz; try { return f(); } finally { process.env.TZ = antes; } };
const FUSOS = ["America/Sao_Paulo", "America/New_York", "Europe/London", "Asia/Tokyo", "Pacific/Auckland", "UTC", "Pacific/Kiritimati"];
// [último, agora, dias esperados]
const TABELA_DIAS = [
  ["2026-12-26 10:00", "2026-12-26 10:00", 0],
  ["2026-12-26 00:01", "2026-12-26 23:59", 0],
  ["2026-12-25 23:59", "2026-12-26 00:01", 1],
  ["2026-01-31 12:00", "2026-02-07 12:00", 7],      // virada de mês
  ["2026-02-28 23:00", "2026-03-07 00:10", 7],      // fevereiro curto
  ["2028-02-28 23:00", "2028-03-06 00:10", 7],      // ano bissexto (29/02 existe)
  ["2026-12-29 12:00", "2027-01-05 12:00", 7],      // virada de ano
  ["2026-12-31 23:59", "2027-01-01 00:00", 1],
  ["2026-03-01 23:00", "2026-03-08 00:30", 7],      // 6 dias e 1 h 30 min: 7 dias de calendário (e atravessa o horário de verão dos EUA)
  ["2026-03-01 23:00", "2026-03-07 23:30", 6],
  ["2026-10-24 12:00", "2026-11-01 12:00", 8],      // atravessa o fim do horário de verão dos EUA
  ["2026-03-20 12:00", "2026-03-29 12:00", 9],      // atravessa o horário de verão da Europa
  ["2026-12-26 10:00", "2026-12-26 09:00", 0]       // relógio voltou: nunca negativo em quem usa
];
test("CA-1: Datas.diasEntre conta dias de calendário local (virada de mês, de ano, bissexto, horário de verão), em sete fusos", () => {
  for (const tz of FUSOS) noFuso(tz, () => {
    for (const [a, b, esperado] of TABELA_DIAS.slice(0, -1)) assert.equal(Datas.diasEntre(local(tz, a), local(tz, b)), esperado, tz + " " + a + " -> " + b);
  });
});

test("CA-3 e CA-5: situacao, tabela de casos: dias, nunca, lixo, futuro, dispensa de 7 dias, sem dados", () => {
  for (const tz of ["America/Sao_Paulo", "America/New_York", "Asia/Tokyo"]) noFuso(tz, () => {
    const em = (x) => local(tz, x);
    const s = (u, d, agora, dados = true) => Backup.situacao(u, d, agora, dados);
    const agora = em("2026-12-26 10:00");
    assert.deepEqual(s(em("2026-12-26 08:00"), 0, agora), { dias: 0, lembrar: false });
    assert.deepEqual(s(em("2026-12-20 23:00"), 0, agora), { dias: 6, lembrar: false }, "6 dias: ainda não");
    assert.deepEqual(s(em("2026-12-19 23:00"), 0, agora), { dias: 7, lembrar: true }, "7 dias de calendário (6 dias e 11 h): lembra");
    assert.deepEqual(s(em("2026-11-01 09:00"), 0, agora), { dias: 55, lembrar: true });
    // nunca: lembra só com dados
    assert.deepEqual(s(0, 0, agora, true), { dias: null, lembrar: true });
    assert.deepEqual(s(0, 0, agora, false), { dias: null, lembrar: false });
    assert.deepEqual(s(null, undefined, agora, true), { dias: null, lembrar: true });
    // lixo, antes de 2014 e futuro além de 1 dia valem como nunca
    for (const ruim of [NaN, Infinity, -1, 0.5, 1.5e12 + 0.5, "1767000000000", "x", {}, [], true, 1.3e12, agora + 2 * DIA, 9e15])
      assert.deepEqual(s(ruim, 0, agora, true), { dias: null, lembrar: true }, "lixo: " + String(ruim));
    assert.equal(s(agora + 3600e3, 0, agora).dias, 0, "uma hora no futuro (relógio ajustado): hoje");
    // dispensa: só volta 7 dias depois
    const velho = em("2026-11-01 09:00");
    assert.equal(s(velho, em("2026-12-26 09:00"), agora).lembrar, false, "dispensado hoje");
    assert.equal(s(velho, em("2026-12-20 23:00"), agora).lembrar, false, "dispensado há 6 dias");
    assert.equal(s(velho, em("2026-12-19 23:00"), agora).lembrar, true, "dispensado há 7 dias: volta");
    assert.equal(s(velho, agora + 3 * DIA, agora).lembrar, true, "dispensa no futuro vale como nunca dispensada");
    assert.equal(s(velho, "x", agora).lembrar, true, "dispensa com lixo");
    assert.equal(s(0, em("2026-12-25 10:00"), agora, true).lembrar, false, "nunca fez backup, mas dispensou ontem");
    // backup novo tira o lembrete mesmo sem dispensar
    assert.equal(s(em("2026-12-26 09:59"), 0, agora).lembrar, false);
  });
});

test("CA-5: situacao não olha o relógio de verdade (agora vem de fora) e não usa toISOString().slice", () => {
  const fonte = ler("src/backup.js") + ler("src/datas.js") + ler("src/app.js");
  assert.ok(!/toISOString\(\)\s*\.slice/.test(fonte), "toISOString().slice");
  const corpo = /function situacao[\s\S]*?\n  }\n/.exec(ler("src/backup.js"))[0];
  assert.ok(!/Date\.now|new Date\(\)/.test(corpo), "situacao usa o relógio de verdade"); // relógio-livre: o teste procura este uso no código
});

test("CA-16: o catálogo sob demanda passa nas mesmas conferências dos outros: termos proibidos, sem valor vazio no pt-BR e en e es com as mesmas chaves", () => {
  const cat = require("../src/idiomas/sob-demanda/conferir.js");
  const textos = Object.entries(cat).flatMap(([idioma, c]) => textosDoCatalogo("src/idiomas/sob-demanda/conferir.js", idioma, c));
  assert.ok(textos.length >= 54, "leu os três idiomas: " + textos.length);
  assert.equal(formatarTermos(acharTermos(textos, listaDoApp(path.join(path.dirname(fileURLToPath(import.meta.url)), "apoio")))), "");
  assert.deepEqual(Object.keys(cat).sort(), ["en", "es", "pt-BR"]);
  assert.ok(Object.values(cat["pt-BR"]).every((v) => typeof v === "string" && v.trim() !== ""), "pt-BR sem valor vazio");
  for (const c of ["en", "es"]) assert.deepEqual(Object.keys(cat[c]), Object.keys(cat["pt-BR"]), c);
  const abertura = ler("src/idiomas/pt-BR.js");   // o texto do arquivo: o objeto do require já recebeu as chaves da peça
  assert.deepEqual(Object.keys(cat["pt-BR"]).filter((k) => abertura.includes('"' + k + '"')), [], "nenhuma chave repetida nos catálogos da abertura");
});

// ---------- selo, totais e formato ----------
const itensDe = (n) => Array.from({ length: n }, (_, i) => ({ id: "i" + i, texto: "Item " + i, criadoEm: 1700000000000 + i, atualizadoEm: 1700000000000 + i }));

test("CA-12: exportar escreve totais e selo; o formato continua 1; as chaves de antes ficam na mesma ordem", () => {
  const o = JSON.parse(Backup.exportar({ itens: itensDe(3), nada: [], outro: { a: 1 }, texto: "x" }, OPCOES));
  assert.deepEqual(Object.keys(o), ["app", "formato", "versaoApp", "criadoEm", "totais", "dados", "selo"]);
  assert.deepEqual(o.totais, { itens: 3, nada: 0 });
  assert.equal(o.formato, 1);
  assert.match(o.selo, /^[0-9a-f]{1,8}$/);
  assert.equal(o.selo, Backup.selo(o));
});

test("CA-12: o selo muda com qualquer mudança no conteúdo (cada campo coberto, 1 letra a mais, ordem) e não muda com o que não é conteúdo", () => {
  const base = JSON.parse(Backup.exportar({ itens: itensDe(2) }, OPCOES));
  const outro = (f) => { const c = JSON.parse(JSON.stringify(base)); f(c); return Backup.selo(c); };
  for (const [nome, f] of [["app", (c) => { c.app += "x"; }], ["formato", (c) => { c.formato = 2; }], ["versaoApp", (c) => { c.versaoApp = "0.12.1"; }], ["criadoEm", (c) => { c.criadoEm = "2026-12-26T10:00:01-03:00"; }],
    ["totais", (c) => { c.totais.itens = 3; }], ["id", (c) => { c.dados.itens[0].id = "j0"; }], ["texto", (c) => { c.dados.itens[1].texto += "."; }], ["ordem", (c) => { c.dados.itens.reverse(); }], ["item a mais", (c) => { c.dados.itens.push(c.dados.itens[0]); }]])
    assert.notEqual(outro(f), base.selo, nome);
  assert.equal(outro(() => {}), base.selo);
  const comSelo = JSON.parse(JSON.stringify(base)); comSelo.selo = "00000000";
  assert.equal(Backup.selo(comSelo), base.selo, "o selo não entra na própria conta");
});

test("CA-12: a cópia gerada pela 0.12.0 (fixture) ainda tem o selo certo: se um dia a conta do selo mudar, este arquivo precisa continuar abrindo", () => {
  const texto = ler("tests/fixtures/copia-0.12.0.json");
  const r = Backup.importar(texto, { app: APP });
  assert.equal(r.ok, true);
  const a = Conferir.analisar(r);
  assert.deepEqual([a.erro, a.selo, a.total], ["", "confere", 3]);
});

// ---------- a conferência (parte pura) ----------
const conferirTexto = (texto, opcoes = {}) => {
  const r = Backup.importar(texto, { app: APP });
  if (!r.ok) return { recusado: r.erro };
  return Conferir.analisar(r, { ...Conferir.ponto, semAntigo: false, ...opcoes });   // semAntigo:false = o ponto admite cópia de antes do selo (a do molde); no app de verdade é true
};

// As cópias do molde (0.6.1) provam o formato antigo; o Prazos Fácil grava selo desde a 0.1.0, então para a conferência elas valem como "de antes do selo" (versão 0.0.6) e a conta do restauro não muda.
const antesDoSelo = (texto) => { const o = JSON.parse(texto); o.versaoApp = "0.0.6"; return JSON.stringify(o); };

test("CA-8: conta o que o arquivo traz, nunca o total declarado (arquivo com total falso e selo refeito, e com selo ausente)", () => {
  const base = JSON.parse(Backup.exportar({ itens: itensDe(3) }, OPCOES));
  const forjar = (f, refazer) => { const c = JSON.parse(JSON.stringify(base)); f(c); if (refazer) c.selo = Backup.selo(c); return JSON.stringify(c); };
  const a = conferirTexto(forjar((c) => { c.totais.itens = 99; }, true));
  assert.equal(a.erro, "totais", "total declarado falso, selo refeito: acusa");
  assert.equal(conferirTexto(forjar((c) => { c.totais.itens = 99; delete c.selo; c.versaoApp = "0.0.9"; }, false)).erro, "totais", "sem selo também (cópia de antes do selo)");
  assert.equal(conferirTexto(forjar((c) => { c.totais = []; }, true)).erro, "totais", "totais que não é objeto");
  assert.equal(conferirTexto(forjar((c) => { c.totais = null; }, true)).erro, "totais");
  assert.equal(conferirTexto(forjar((c) => { c.totais.extra = 1; }, true)).erro, "totais", "total de lista que não existe");
  const certo = conferirTexto(forjar(() => {}, false));
  assert.deepEqual([certo.erro, certo.total, certo.tipos.map((x) => x.n)], ["", 3, [3, 0, 0, 0]]);
  const semTotais = conferirTexto(forjar((c) => { delete c.totais; delete c.selo; c.versaoApp = "0.0.9"; }, false));
  assert.deepEqual([semTotais.erro, semTotais.total, semTotais.selo], ["", 3, "ausente"], "cópia sem totais nem selo: conta e diz que não tem selo");
});

test("CA-9 e CA-10: selo que não bate, item inválido (motivo curto, sem despejar o arquivo) e versão nova", () => {
  const base = JSON.parse(Backup.exportar({ itens: itensDe(2) }, OPCOES));
  const com = (f, refazer = true) => { const c = JSON.parse(JSON.stringify(base)); f(c); if (refazer) { c.totais = Backup.totais(c.dados); c.selo = Backup.selo(c); } return JSON.stringify(c); };
  assert.equal(conferirTexto(com((c) => { c.dados.itens[0].texto = "Outro"; }, false)).erro, "selo");
  assert.equal(conferirTexto(com((c) => { c.selo = 5; }, false)).erro, "selo", "selo que não é texto");
  assert.equal(conferirTexto(com((c) => { c.selo = null; }, false)).erro, "selo");
  const ruim = conferirTexto(com((c) => { c.dados.itens[0]["x".repeat(500)] = 1; }));
  assert.equal(ruim.erro, "itens");
  assert.ok(ruim.motivo.length <= 120, "motivo curto: " + ruim.motivo.length);
  assert.equal(conferirTexto(com((c) => { c.dados.itens[1].id = c.dados.itens[0].id; })).erro, "itens", "id repetido");
  assert.equal(conferirTexto(com((c) => { c.dados.itens[0].texto = ""; })).erro, "itens");
  assert.equal(conferirTexto(com((c) => { c.dados.itens[0].atualizadoEm = 0; })).erro, "itens", "datas fora da faixa");
  assert.equal(conferirTexto(com((c) => { c.dados.itens = {}; })).erro, "itens", "lista que não é lista");
  const nova = Conferir.analisar(Backup.importar(com((c) => { c.versaoApp = "0.13.0"; }), { app: APP }), { ...Conferir.ponto, versao: "0.12.0" });
  assert.equal(nova.versaoNova, true);
  assert.equal(Conferir.analisar(Backup.importar(com((c) => { c.versaoApp = "0.9.0"; }), { app: APP }), { ...Conferir.ponto, versao: "0.12.0" }).versaoNova, false, "0.9.0 é mais velha que 0.12.0 (não é texto)");
  assert.equal(Conferir.maisNova("0.10.0", "0.9.0"), true);
  assert.equal(Conferir.maisNova("0.12.0", "0.12.0"), false);
  assert.equal(Conferir.maisNova("lixo", "0.1.0"), false);
});

test("CA-7 e CA-10: cada erro do arquivo tem a sua frase (outro app, formato futuro, formato torto, JSON quebrado, vazio, grande, cifrado sem cabeçalho) e nenhuma despeja o arquivo", () => {
  const base = JSON.parse(Backup.exportar({ itens: itensDe(2) }, OPCOES));
  const com = (f) => { const c = JSON.parse(JSON.stringify(base)); f(c); return JSON.stringify(c); };
  const casos = [
    [com((c) => { c.app = "outro-app"; }), t("backup.erro.outro-app")],
    [com((c) => { c.formato = 2; }), t("backup.erro.mais-nova")],
    [com((c) => { c.formato = "1"; }), t("backup.erro.formato")],
    [com((c) => { delete c.dados; }), t("backup.erro.sem-dados")],
    [com((c) => { c.dados = { itens: [{ ["__proto__"]: 1 }], constructor: { a: 1 } }; }), t("backup.erro.chaves")],
    ["{ não é json", t("backup.erro.nao-valido")], ["", t("backup.erro.nao-valido")], ["[]", t("backup.erro.nao-valido")], ["null", t("backup.erro.nao-valido")],
    [" ".repeat(Backup.LIMITE_BYTES + 1), t("backup.erro.grande")],
    [com((c) => { c.cifrado = 1; }), t("backup.erro.senha")]
  ];
  for (const [texto, frase] of casos) {
    const r = Backup.importar(texto, { app: APP });
    assert.equal(r.ok, false);
    assert.equal(r.erro, frase);
    assert.ok(r.erro.length < 80 && !/[{}\[\]"]/.test(r.erro), "frase curta, sem JSON: " + r.erro);
  }
});

test("CA-6: a conferência não escreve em lugar nenhum (nenhuma gravação no código da peça) e não mexe no que recebe (dado congelado)", () => {
  const fonte = ler("src/backup-conferir.js").replace(/^\s*\/\/.*$/gm, "");
  assert.ok(!/substituirTudo|salvarItem|apagarItem|apagarTudo|localStorage|sessionStorage|indexedDB|\.setItem|\.removeItem|\.put\(|\.clear\(|\.add\(|openCursor|caches\.|Persistencia|createObjectURL|\.download\b|fetch\(/.test(fonte), "a peça chama algo que grava");
  const congelar = (v) => { if (v && typeof v === "object") { Object.freeze(v); Object.values(v).forEach(congelar); } return v; };
  const texto = Backup.exportar({ itens: itensDe(5) }, OPCOES);
  const r = congelar(Backup.importar(texto, { app: APP }));
  const antes = JSON.stringify(r);
  const a = Conferir.analisar(r);
  assert.equal(a.erro, "");
  Conferir.linhas(a, 5);
  assert.equal(JSON.stringify(r), antes);
});

test("CA-8: as frases dizem a contagem e a comparação com o aparelho; sem selo diz que não dá para saber; erro vem sozinho, sem o resto", () => {
  const texto = Backup.exportar({ itens: itensDe(3) }, OPCOES);
  const a = conferirTexto(texto);
  const l = (n) => Conferir.linhas(a, n).join("\n");
  assert.match(l(3), new RegExp(t("conferir.titulo-ok").replace(/[()]/g, "\\$&")));
  assert.match(l(3), /Feito em: 26\/12\/2026 às 10:00\./);
  assert.match(l(3), /Versão do app que fez o backup: 0\.12\.0\./);
  assert.match(l(3), /Itens: 3\n/);
  assert.match(l(3), /Total no backup: 3 itens\./);
  assert.match(l(3), /Neste aparelho agora há 3 itens: a mesma quantidade\./);
  assert.match(l(5), /Neste aparelho agora há 5 itens; o backup tem 3 itens\. É só informação\./);
  assert.match(l(0), /há 0 itens; o backup tem 3 itens/);
  assert.match(l(false), /Não foi possível contar o que há neste aparelho agora\./);
  assert.match(l(3), /Nada foi gravado nem restaurado\./);
  const velho = conferirTexto(antesDoSelo(ler("tests/fixtures/copia-0.6.1.json")));
  assert.equal(velho.selo, "ausente");
  assert.match(Conferir.linhas(velho, 2)[0], /não tem selo de integridade[\s\S]*Não dá para saber se foi alterado depois/);
  assert.match(Conferir.linhas(velho, 2).join("\n"), /Itens: 2/);
  const ruim = Conferir.linhas({ erro: "selo" }, 1);
  assert.equal(ruim.length, 1);
  assert.match(ruim[0], /Não use para restaurar/);
  assert.equal(Conferir.linhas({ erro: "totais" }, 1).length, 1);
  assert.match(Conferir.linhas({ erro: "itens", motivo: "campo x" }, 1)[0], /item inválido: campo x\./);
  assert.match(Conferir.linhas(conferirTexto(Backup.exportar({ itens: itensDe(1) }, { ...OPCOES, criadoEm: "ontem" })), 1)[2], /data não informada/, "data estranha do arquivo não vai para a tela");
  assert.match(Conferir.linhas({ ...a, versaoApp: "" }, 3)[3], /não informada/);
});

test("CA-7: backup da 0.6.1 (fixture) e da 0.7.0 com senha (fixture) são conferidos; senha errada e arquivo mexido não passam", async () => {
  const velho = Backup.importar(antesDoSelo(ler("tests/fixtures/copia-0.6.1.json")), { app: APP });
  const admite = { ...Conferir.ponto, semAntigo: false };
  assert.equal(Conferir.analisar(velho).erro, "sem-selo", "no app de verdade, sem selo não passa");
  assert.deepEqual([Conferir.analisar(velho, admite).erro, Conferir.analisar(velho, admite).total, Conferir.analisar(velho, admite).selo], ["", 2, "ausente"]);
  const cifrado = ler("tests/fixtures/copia-0.7.0-com-senha.json");
  assert.equal(Backup.importar(cifrado, { app: APP }).cifrado, true);
  const certo = await Backup.importarCifrado(cifrado, "senha de teste 0.7.0", { app: APP });
  assert.equal(certo.ok, true);
  const doMolde = { ...Conferir.ponto, selo: "0.12.0", semAntigo: false };   // a cópia cifrada é da 0.7.0 do molde e não pode ser refeita: vale com o limite do selo do molde
  assert.deepEqual([Conferir.analisar(certo, doMolde).erro, Conferir.analisar(certo, doMolde).total], ["", 2]);
  const errada = await Backup.importarCifrado(cifrado, "senha de teste 0.7.1", { app: APP });
  assert.deepEqual([errada.ok, errada.senhaErrada], [false, true]);
  const mexido = JSON.parse(cifrado); mexido.dados = mexido.dados.slice(0, -4) + "AAAA";
  assert.equal((await Backup.importarCifrado(JSON.stringify(mexido), "senha de teste 0.7.0", { app: APP })).ok, false);
});

// ---------- prova de propriedade ----------
const SEMENTE = Number(process.env.SEMENTE) || 20261226;
function gerador(semente) { // mulberry32
  let a = semente >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let x = a; x = Math.imul(x ^ (x >>> 15), x | 1); x ^= x + Math.imul(x ^ (x >>> 7), x | 61); return ((x ^ (x >>> 14)) >>> 0) / 4294967296; };
}
const BASE_DE_LETRAS = ["a", "Z", "é", "ç", "ã", "ñ", "ü", "ß", "0", "7", "-", "_", ".", "@", "/", "\\", "\"", "'", "<", ">", "&", "😀", "👨\u200d👩\u200d👧", "🏳\ufe0f\u200d🌈", "日", "本", "語", "한", "ع", "ש", "्", "e\u0301", "a\u0308", "𝔘", "\u00A0", "\u2003", "\u200B", "\uFEFF", "\u202E", "\u0000", "\n", "\t", "\uD800", "=", "+", "@SUM(1)", "  "];
function criarCaso(sorteio) {
  const inteiro = (n) => Math.floor(sorteio() * n);
  const grande = sorteio() < 0.1;
  const n = sorteio() < 0.08 ? 0 : 1 + inteiro(grande ? 60 : 12);
  const itens = [], ids = new Set();
  for (let i = 0; i < n; i++) {
    let texto = "";
    for (let k = 0, q = 1 + inteiro(grande ? 190 : 40); k < q; k++) texto += BASE_DE_LETRAS[inteiro(BASE_DE_LETRAS.length)];
    texto = Armazenamento.normalizarTexto(texto);
    while (LimparTexto.contar(texto) > Armazenamento.MAX_TEXTO) texto = Armazenamento.normalizarTexto(Array.from(texto).slice(0, Math.floor(Array.from(texto).length * 0.8)).join(""));
    if (!Armazenamento.temGlifo(texto)) texto = "item " + i;
    let id; do { id = (sorteio() < 0.1 ? "constructor" : "id") + inteiro(1e9).toString(36); } while (ids.has(id));
    ids.add(id);
    const criado = 1600000000000 + inteiro(4e11);
    itens.push({ id, texto, criadoEm: criado, atualizadoEm: criado + inteiro(1e9) });
  }
  return { itens };
}
const contaDoAparelho = (dados) => Conferir.ponto.contar(dados).reduce((a, x) => a + x.n, 0); // contagem independente do arquivo
const PIPE = (texto, opcoes) => { const r = Backup.importar(texto, { app: APP }); return r.ok ? Conferir.analisar(r, { ...Conferir.ponto, ...opcoes }) : { recusado: r.erro }; };
const tudoCerto = (a) => !a.recusado && a.erro === "" && a.selo === "confere";
const semUsar = (cond, msg, semente, i) => assert.ok(cond, msg + " [semente " + semente + ", caso " + i + "; repita com SEMENTE=" + semente + "]");

test("CA-18: propriedade (500 casos): exportar -> conferir mostra EXATAMENTE a contagem do aparelho, por tipo, em total e nas frases", () => {
  const sorteio = gerador(SEMENTE);
  for (let i = 0; i < 520; i++) {
    const dados = criarCaso(sorteio), aparelho = contaDoAparelho(dados);
    const a = PIPE(Backup.exportar(dados, OPCOES));
    semUsar(tudoCerto(a), "o arquivo certo não foi aceito: " + JSON.stringify(a).slice(0, 200), SEMENTE, i);
    semUsar(a.total === dados.itens.length && a.total === aparelho && a.tipos.length === 4 && a.tipos[0].n === dados.itens.length, "total diferente do aparelho: " + a.total + " x " + dados.itens.length, SEMENTE, i);
    const frases = Conferir.linhas(a, aparelho).join("\n");
    semUsar(frases.includes(t("conferir.total", { itens: t("itens.contagem", { n: dados.itens.length }) })) && frases.includes(t("conferir.aparelho-igual", { itens: t("itens.contagem", { n: aparelho }) })), "frases sem a contagem exata", SEMENTE, i);
    const outro = aparelho + 1 + Math.floor(sorteio() * 5);   // aparelho com outra quantidade: a diferença aparece, informativa
    semUsar(Conferir.linhas(a, outro).join("\n").includes(t("conferir.aparelho-diferente", { aparelho: t("itens.contagem", { n: outro }), backup: t("itens.contagem", { n: aparelho }) })), "diferença não dita", SEMENTE, i);
  }
});

test("CA-18: propriedade (500 casos): corromper 1 caractere, 1 byte, 1 campo, o selo ou o total NUNCA dá 'tudo certo'", () => {
  const sorteio = gerador(SEMENTE + 1), inteiro = (n) => Math.floor(sorteio() * n);
  let acusados = 0;
  for (let i = 0; i < 520; i++) {
    const dados = criarCaso(sorteio), texto = Backup.exportar(dados, OPCOES), forma = i % 5;
    let ruim;
    if (forma === 0) { // 1 caractere trocado em qualquer lugar do arquivo
      const p = inteiro(texto.length); let c; do { c = String.fromCharCode(32 + inteiro(95)); } while (c === texto[p]);
      ruim = texto.slice(0, p) + c + texto.slice(p + 1);
    } else if (forma === 1) { // 1 bit de 1 byte
      const b = Buffer.from(texto, "utf8"); b[inteiro(b.length)] ^= 1 << inteiro(8); ruim = b.toString("utf8");
    } else if (forma === 2) { // 1 campo de 1 item, sem refazer o selo
      const o = JSON.parse(texto);
      if (o.dados.itens.length === 0) o.dados.itens.push({ id: "novo", texto: "x", criadoEm: 1, atualizadoEm: 1 });
      else { const it = o.dados.itens[inteiro(o.dados.itens.length)]; const campo = ["id", "texto", "criadoEm", "atualizadoEm"][inteiro(4)]; it[campo] = typeof it[campo] === "number" ? it[campo] + 1 : it[campo] + "x"; }
      ruim = JSON.stringify(o);
    } else if (forma === 3) { // o selo ou o total mexido
      const o = JSON.parse(texto);
      if (inteiro(2)) o.selo = o.selo.slice(1) + (o.selo[0] === "0" ? "1" : "0"); else o.totais.itens = o.totais.itens + 1 + inteiro(5);
      ruim = JSON.stringify(o);
    } else { // item tirado ou repetido
      const o = JSON.parse(texto);
      if (o.dados.itens.length && inteiro(2)) o.dados.itens.pop(); else o.dados.itens.push(o.dados.itens[0] || { id: "z", texto: "x", criadoEm: 1, atualizadoEm: 1 });
      ruim = JSON.stringify(o);
    }
    if (ruim === texto) continue;
    const a = PIPE(ruim);
    semUsar(!tudoCerto(a), "arquivo corrompido aceito (forma " + forma + ")", SEMENTE + 1, i);
    acusados++;
  }
  assert.ok(acusados >= 500, "casos que corromperam de verdade: " + acusados);
});

test("CA-18: propriedade (500 casos): mesmo com o total e o selo refeitos por quem mexe, o total declarado falso é acusado e o que se mostra é a contagem do arquivo", () => {
  const sorteio = gerador(SEMENTE + 2);
  for (let i = 0; i < 520; i++) {
    const dados = criarCaso(sorteio), o = JSON.parse(Backup.exportar(dados, OPCOES));
    o.totais.itens = dados.itens.length + 1 + Math.floor(sorteio() * 9); o.selo = Backup.selo(o);
    const a = PIPE(JSON.stringify(o));
    semUsar(a.erro === "totais" && a.total === undefined, "confiou no total declarado: " + JSON.stringify(a).slice(0, 120), SEMENTE + 2, i);
  }
});

test("CA-18: propriedade (500 casos): conferir nunca altera nada: dado congelado, mesmo resultado duas vezes, nenhuma exceção, nem com arquivo corrompido", () => {
  const sorteio = gerador(SEMENTE + 3), inteiro = (n) => Math.floor(sorteio() * n);
  const congelar = (v) => { if (v && typeof v === "object") { Object.freeze(v); Object.values(v).forEach(congelar); } return v; };
  for (let i = 0; i < 520; i++) {
    let texto = Backup.exportar(criarCaso(sorteio), OPCOES);
    if (i % 2) { const b = Buffer.from(texto, "utf8"); b[inteiro(b.length)] ^= 1 << inteiro(8); texto = b.toString("utf8"); }
    const r = Backup.importar(texto, { app: APP });
    if (!r.ok) continue;
    congelar(r);
    const antes = JSON.stringify(r);
    let a1, a2;
    try { a1 = Conferir.analisar(r); a2 = Conferir.analisar(r); Conferir.linhas(a1, 3); } catch (e) { semUsar(false, "lançou: " + e.message, SEMENTE + 3, i); }
    semUsar(JSON.stringify(r) === antes && JSON.stringify(a1) === JSON.stringify(a2), "mudou o que recebeu", SEMENTE + 3, i);
  }
});

// Cifrado: cifrarDeFora usa só node:crypto com 100000 voltas (o mínimo aceito) para caber nos 500 casos; os de 600000 voltas de verdade são os últimos casos.
const aad = (o) => Buffer.from(JSON.stringify([o.app, o.formato, o.cifrado, o.versaoApp, o.kdf, o.iter, o.sal]), "utf8");
function cifrarDeFora(claro, senha, sorteio) {
  const o = { app: APP, formato: 1, cifrado: 1, versaoApp: OPCOES.versaoApp, kdf: "PBKDF2-SHA256", iter: 100000, sal: nodeCrypto.randomBytes(16).toString("base64") };
  const iv = nodeCrypto.randomBytes(12);
  const chave = nodeCrypto.pbkdf2Sync(Buffer.from(senha.normalize("NFC"), "utf8"), Buffer.from(o.sal, "base64"), o.iter, 32, "sha256");
  const c = nodeCrypto.createCipheriv("aes-256-gcm", chave, iv); c.setAAD(aad(o));
  const cif = Buffer.concat([c.update(claro, "utf8"), c.final(), c.getAuthTag()]);
  return JSON.stringify({ ...o, iv: iv.toString("base64"), dados: cif.toString("base64") });
}
test("CA-18: propriedade com senha (126 casos de 100 mil voltas + 3 de 600 mil): exportar com senha -> conferir com a senha = contagem do aparelho; senha errada ou 1 caractere mexido nunca abre", async () => {
  const sorteio = gerador(SEMENTE + 4), inteiro = (n) => Math.floor(sorteio() * n);
  for (let i = 0; i < 129; i++) {
    const dados = criarCaso(sorteio), senha = "senha número " + inteiro(1e9) + " ção", real = i >= 126;
    const arquivo = real ? await Backup.exportarCifrado(dados, OPCOES, senha) : cifrarDeFora(Backup.exportar(dados, OPCOES), senha);
    const r = await Backup.importarCifrado(arquivo, senha, { app: APP });
    semUsar(r.ok === true, "senha certa não abriu", SEMENTE + 4, i);
    const a = Conferir.analisar(r);
    semUsar(tudoCerto(a) && a.total === contaDoAparelho(dados) && a.total === dados.itens.length, "contagem diferente do aparelho com senha", SEMENTE + 4, i);
    const errada = await Backup.importarCifrado(arquivo, senha + "x", { app: APP }).then((x) => x, () => ({ ok: false }));
    if (errada.ok) semUsar(false, "senha errada abriu", SEMENTE + 4, i);
    if (!real && i % 3 === 0) {
      const p = inteiro(arquivo.length); let c; do { c = String.fromCharCode(33 + inteiro(90)); } while (c === arquivo[p]);
      const mexido = arquivo.slice(0, p) + c + arquivo.slice(p + 1);
      const m = await Backup.importarCifrado(mexido, senha, { app: APP });
      semUsar(!m.ok || (m.ok && mexido === arquivo), "arquivo cifrado mexido abriu (posição " + p + ")", SEMENTE + 4, i);
    }
  }
});
