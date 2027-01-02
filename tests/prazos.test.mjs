// Prazos (T-2, CA-3 a CA-6, exemplos 1 a 3 do spec): dias úteis, garantias e decisões do dia.
// Tabela de casos conferida à mão contra o calendário; propriedades com semente fixa (nada de Math.random).
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const Prazos = require("../src/prazos.js");
const BR = require("../src/paises/BR.js");
const Datas = require("../src/datas.js");

const FERIADOS_2026 = BR.feriados(2026).map((f) => f.data);
const ehFimDeSemana = (iso) => { const [a, m, d] = iso.split("-").map(Number); const w = new Date(Date.UTC(a, m - 1, d)).getUTCDay(); return w === 0 || w === 6; };
const ehFeriado = (iso) => BR.feriados(Number(iso.slice(0, 4))).some((f) => f.data === iso);

// ---------- feriados nacionais (só em src/paises/BR.js) ----------
test("Sexta-feira Santa: 2026-04-03, 2027-03-26, 2028-04-14 (e Carnaval e Corpus Christi não são feriado nacional)", () => {
  for (const [ano, d] of [[2026, "2026-04-03"], [2027, "2027-03-26"], [2028, "2028-04-14"]]) {
    const f = BR.feriados(ano).find((x) => x.nome === "Sexta-feira Santa");
    assert.equal(f && f.data, d, String(ano));
  }
  const nomes = BR.feriados(2026).map((f) => f.nome).join("|");
  assert.doesNotMatch(nomes, /Carnaval|Corpus/);
});

test("Consciência Negra é feriado nacional só desde 2024 (Lei 14.759/2023)", () => {
  for (const ano of [2020, 2023]) assert.ok(!BR.feriados(ano).some((f) => f.data === ano + "-11-20"), String(ano));
  for (const ano of [2024, 2026, 2030]) assert.ok(BR.feriados(ano).some((f) => f.data === ano + "-11-20"), String(ano));
  assert.equal(BR.feriados(2023).length, 9);
  assert.equal(BR.feriados(2024).length, 10);
});

test("feriado nenhum mora fora de src/paises/BR.js", () => {
  const fonte = readFileSync(new URL("../src/prazos.js", import.meta.url), "utf8");
  assert.doesNotMatch(fonte, /tiradentes|natal|finados|\b04-21\b|\b12-25\b|pascoa|páscoa/i);
  assert.match(fonte, /feriados\(/);
});

// ---------- datas ----------
test("somarDias: virada de mês, de ano e ano bissexto", () => {
  const casos = [
    ["2026-12-31", 1, "2027-01-01"], ["2026-12-22", 8, "2026-12-30"], ["2027-02-28", 1, "2027-03-01"],
    ["2028-02-28", 1, "2028-02-29"], ["2028-02-29", 1, "2028-03-01"], ["2026-01-31", 30, "2026-03-02"],
    ["2026-03-10", 0, "2026-03-10"], ["2026-03-10", -10, "2026-02-28"],
  ];
  for (const [base, n, esperado] of casos) assert.equal(Prazos.somarDias(base, n), esperado, base + "+" + n);
});

test("somarMeses: nunca passa do fim do mês (31/01 + 1 mês = 28/02 ou 29/02) e volta ao dia de origem quando o mês comporta", () => {
  const casos = [
    ["2026-01-31", 1, "2026-02-28"], ["2028-01-31", 1, "2028-02-29"], ["2026-03-31", 1, "2026-04-30"],
    ["2026-08-31", 6, "2027-02-28"], ["2028-02-29", 12, "2029-02-28"], ["2028-02-29", 48, "2032-02-29"],
    ["2027-03-10", 12, "2028-03-10"], ["2026-12-15", 1, "2027-01-15"], ["2026-11-30", 3, "2027-02-28"],
    ["2026-05-31", 0, "2026-05-31"], ["2026-03-31", -1, "2026-02-28"], ["2026-01-15", -2, "2025-11-15"],
  ];
  for (const [base, n, esperado] of casos) assert.equal(Prazos.somarMeses(base, n), esperado, base + "+" + n + "m");
});

test("datas inválidas viram null, nunca uma data inventada", () => {
  for (const ruim of ["2026-02-30", "2026-13-01", "2026-00-10", "26-01-01", "2026-1-1", "", null, undefined, 20260101, "2026-01-01T10:00", " 2026-01-01", "2026-01-01\n", "2026/01/01", "２０２６-01-01"]) {
    assert.equal(Prazos.somarDias(ruim, 1), null, String(ruim));
    assert.equal(Prazos.diasUteisA(ruim, 1), null, String(ruim));
    assert.equal(Prazos.somarMeses(ruim, 1), null, String(ruim));
    assert.equal(Prazos.ehDiaUtil(ruim), false, String(ruim));
  }
  assert.equal(Prazos.somarDias("2026-01-01", 1.5), null);
  assert.equal(Prazos.somarDias("2026-01-01", NaN), null);
  assert.equal(Prazos.somarDias("2026-01-01", Infinity), null);
  assert.equal(Prazos.somarMeses("2026-01-01", 1.5), null);
  assert.equal(Prazos.somarMeses("2026-01-01", "3"), null);
  assert.equal(Prazos.somarDias("2026-01-01", 1e9), null, "faixa válida: nada de data em 2700");
  assert.equal(Prazos.somarMeses("2026-01-01", 1e6), null);
  assert.equal(Prazos.diasEntreDatas("2026-01-01", "2026-02-30"), null);
});

test("diasEntreDatas: dias de calendário, inclusive virada de ano e ano bissexto", () => {
  assert.equal(Prazos.diasEntreDatas("2026-12-31", "2027-01-01"), 1);
  assert.equal(Prazos.diasEntreDatas("2028-02-28", "2028-03-01"), 2);
  assert.equal(Prazos.diasEntreDatas("2027-03-10", "2027-06-08"), 90);
  assert.equal(Prazos.diasEntreDatas("2026-05-05", "2026-05-05"), 0);
  assert.equal(Prazos.diasEntreDatas("2026-05-06", "2026-05-05"), -1);
});

// ---------- dias úteis ----------
test("ehDiaUtil: sábado, domingo e feriado nacional não são", () => {
  const casos = [["2026-12-24", true], ["2026-12-25", false], ["2026-12-26", false], ["2026-12-27", false], ["2026-12-28", true],
    ["2026-04-03", false], ["2026-04-21", false], ["2026-05-01", false], ["2026-09-07", false], ["2026-10-12", false], ["2026-11-02", false],
    ["2026-11-15", false], ["2026-11-20", false], ["2026-01-01", false], ["2026-02-17", true], ["2026-06-04", true],
    ["2023-11-20", true], ["2024-11-20", false]];
  for (const [d, ok] of casos) assert.equal(Prazos.ehDiaUtil(d), ok, d);
});

test("exemplo 2 do spec: terça 22/12/2026 + 5 dias úteis = 30/12/2026 (25/12 é feriado; 26 e 27, fim de semana)", () => {
  assert.equal(Prazos.diasUteisA("2026-12-22", 5), "2026-12-30");
  assert.deepEqual([1, 2, 3, 4, 5].map((n) => Prazos.diasUteisA("2026-12-22", n)), ["2026-12-23", "2026-12-24", "2026-12-28", "2026-12-29", "2026-12-30"]);
});

test("diasUteisA: tabela de casos (fim de semana, feriado no último dia, virada de mês e de ano, bissexto)", () => {
  const casos = [
    ["2026-12-25", 1, "2026-12-28"],   // base é feriado: conta a partir do dia seguinte
    ["2026-12-24", 1, "2026-12-28"],   // o dia 1 cairia no feriado (25), sábado e domingo
    ["2026-12-30", 1, "2026-12-31"], ["2026-12-31", 1, "2027-01-04"],   // 01/01/2027 é feriado, sexta; 02 e 03 fim de semana
    ["2026-12-31", 2, "2027-01-05"],
    ["2026-04-02", 1, "2026-04-06"],   // quinta antes da Sexta-feira Santa (03/04): sexta feriado, sábado, domingo
    ["2026-04-20", 1, "2026-04-22"],   // 21/04 (Tiradentes, terça) pulada
    ["2026-04-17", 3, "2026-04-23"],   // sexta + 3: seg 20, qua 22, qui 23 (terça é feriado)
    ["2026-05-29", 1, "2026-06-01"],   // sexta -> segunda
    ["2026-05-30", 1, "2026-06-01"],   // sábado -> segunda
    ["2026-05-31", 1, "2026-06-01"],   // domingo -> segunda
    ["2026-05-31", 5, "2026-06-05"],
    ["2028-02-28", 1, "2028-02-29"], ["2028-02-29", 1, "2028-03-01"],   // bissexto, segunda e terça
    ["2027-02-26", 1, "2027-03-01"],   // sexta, ano comum
    ["2026-11-19", 1, "2026-11-23"],   // quinta; 20/11 (consciência, sexta) feriado, fim de semana
    ["2023-11-19", 1, "2023-11-20"],   // em 2023 20/11 ainda era dia útil
    ["2026-09-04", 1, "2026-09-08"],   // sexta; 07/09 segunda é feriado
    ["2026-10-09", 1, "2026-10-13"],   // sexta; 12/10 segunda é feriado
    ["2026-10-30", 1, "2026-11-03"],   // sexta; 02/11 segunda é feriado
    ["2026-11-13", 1, "2026-11-16"],   // sexta; 15/11 é domingo: dia normal de fim de semana
    ["2026-03-10", 10, "2026-03-24"],
    ["2026-12-22", 20, "2027-01-21"],
  ];
  for (const [base, n, esperado] of casos) assert.equal(Prazos.diasUteisA(base, n), esperado, base + " + " + n);
});

test("exemplo 3 do spec: n = 0 devolve a própria data (prazo hoje é hoje, não amanhã)", () => {
  for (const d of ["2026-12-22", "2026-12-25", "2026-12-26", "2028-02-29"]) assert.equal(Prazos.diasUteisA(d, 0), d);
});

test("diasUteisA: n inválido (negativo, fração, texto, NaN, Infinity, passa de 1000) vira null", () => {
  for (const ruim of [-1, 1.5, "5", NaN, Infinity, -Infinity, null, undefined, 1001, 1e9]) assert.equal(Prazos.diasUteisA("2026-12-22", ruim), null, String(ruim));
  assert.equal(Prazos.diasUteisA("2026-12-22", 1000) !== null, true);
});

// ---------- propriedades (semente fixa) ----------
function gerador(semente) { let s = semente >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; }

test("propriedade: diasUteisA(n >= 1) nunca cai em fim de semana nem feriado, é monótono e o intervalo tem exatamente n dias úteis", () => {
  const sorteio = gerador(20261228);
  for (let i = 0; i < 1500; i++) {
    const base = Prazos.somarDias("2024-01-01", Math.floor(sorteio() * 1800));
    const n = 1 + Math.floor(sorteio() * 60);
    const r = Prazos.diasUteisA(base, n);
    assert.ok(!ehFimDeSemana(r) && !ehFeriado(r), base + "+" + n + " = " + r);
    assert.ok(r > base, "avança");
    const anterior = Prazos.diasUteisA(base, n - 1);
    assert.ok(anterior < r, "monótono: " + base + " " + n);
    assert.ok(Prazos.diasUteisA(base, n + 1) > r);
    // exatamente n dias úteis no intervalo (base, r]
    let uteis = 0;
    for (let d = Prazos.somarDias(base, 1); d <= r; d = Prazos.somarDias(d, 1)) if (!ehFimDeSemana(d) && !ehFeriado(d)) uteis++;
    assert.equal(uteis, n, base + "+" + n);
  }
});

test("propriedade: somarDias e diasEntreDatas se desfazem; somarMeses nunca passa do mês pedido", () => {
  const sorteio = gerador(7);
  for (let i = 0; i < 1500; i++) {
    const base = Prazos.somarDias("2000-01-01", Math.floor(sorteio() * 12000));
    const n = Math.floor(sorteio() * 4000) - 2000;
    const r = Prazos.somarDias(base, n);
    assert.equal(Prazos.diasEntreDatas(base, r), n);
    assert.equal(Prazos.somarDias(r, -n), base);
    const m = Math.floor(sorteio() * 240) - 120;
    const rm = Prazos.somarMeses(base, m);
    const alvo = Number(base.slice(0, 4)) * 12 + Number(base.slice(5, 7)) - 1 + m;
    assert.equal(Number(rm.slice(0, 4)) * 12 + Number(rm.slice(5, 7)) - 1, alvo, base + " " + m);
    assert.ok(Number(rm.slice(8)) <= Number(base.slice(8)));
  }
});

// ---------- garantias ----------
test("exemplo 1 do spec: geladeira durável recebida em 10/03/2027, legal até 08/06/2027 (90 dias) e contratual de 12 meses até 10/03/2028", () => {
  const item = { id: "i1", nome: "Geladeira", tipo: "compra", recebidoEm: "2027-03-10", duravel: true, garantias: [{ tipo: "contratual", meses: 12, quem: "fabricante" }] };
  const g = Prazos.garantiasDoItem(item);
  assert.deepEqual(g.map((x) => [x.tipo, x.inicio, x.fim]), [["legal", "2027-03-10", "2027-06-08"], ["contratual", "2027-03-10", "2028-03-10"]]);
  assert.equal(g[1].quem, "fabricante");
});

test("CA-4: legal de 90 dias se durável e 30 se não durável, a partir do recebimento (dia do recebimento é o dia 0)", () => {
  assert.equal(Prazos.garantiaLegal("2026-12-01", true).fim, "2027-03-01");
  assert.equal(Prazos.garantiaLegal("2026-12-01", false).fim, "2026-12-31");
  assert.equal(Prazos.garantiaLegal("2026-12-01", true).dias, 90);
  assert.equal(Prazos.garantiaLegal("2026-12-01", false).dias, 30);
  assert.equal(Prazos.garantiaLegal("2027-12-02", true).fim, "2028-03-01", "bissexto: 2028 tem 29/02");
  assert.equal(Prazos.garantiaLegal("2026-12-01", "sim"), null, "durável tem que ser verdadeiro ou falso");
  assert.equal(Prazos.garantiaLegal("2026-12-01"), null);
  assert.equal(Prazos.garantiaLegal("2026-02-30", true), null);
  assert.equal(Prazos.garantiaLegal("2026-12-01", true).tipo, "legal");
});

test("CA-5: contratual de 12 meses e legal de 90 dias aparecem as duas, cada uma com o seu tipo; a estendida também", () => {
  const item = { recebidoEm: "2026-01-31", duravel: true, garantias: [{ tipo: "contratual", meses: 12 }, { tipo: "estendida", meses: 1, inicio: "2027-01-31" }] };
  const g = Prazos.garantiasDoItem(item);
  assert.deepEqual(g.map((x) => x.tipo), ["legal", "contratual", "estendida"]);
  assert.equal(g[1].fim, "2027-01-31");
  assert.equal(g[2].fim, "2027-02-28", "31/01 + 1 mês = 28/02");
});

test("garantia digitada com data de fim (sem meses) e com data de início própria; fim antes do início é recusado", () => {
  const item = { recebidoEm: "2026-06-10", duravel: false, garantias: [{ tipo: "estendida", fim: "2028-06-10" }, { tipo: "contratual", fim: "2026-06-01" }, { tipo: "contratual", meses: 0 }, { tipo: "contratual", meses: 1201 }, { tipo: "outra", meses: 3 }, { tipo: "contratual" }] };
  const g = Prazos.garantiasDoItem(item);
  assert.deepEqual(g.map((x) => [x.tipo, x.fim]), [["legal", "2026-07-10"], ["estendida", "2028-06-10"]]);
});

test("item sem recebimento válido não tem garantia legal nem calculada; garantia com início próprio vale sozinha", () => {
  assert.deepEqual(Prazos.garantiasDoItem({ duravel: true, garantias: [{ tipo: "contratual", meses: 6 }] }), []);
  const g = Prazos.garantiasDoItem({ duravel: true, garantias: [{ tipo: "contratual", meses: 6, inicio: "2026-03-01" }] });
  assert.deepEqual(g.map((x) => [x.tipo, x.fim]), [["contratual", "2026-09-01"]]);
  assert.deepEqual(Prazos.garantiasDoItem(null), []);
  assert.deepEqual(Prazos.garantiasDoItem({ recebidoEm: "2026-06-10", duravel: true }).map((x) => x.tipo), ["legal"]);
});

// ---------- prazo prometido (CA-3) ----------
test("CA-3: prazo em N dias úteis a partir da data do chamado, ou data digitada", () => {
  assert.equal(Prazos.prazoPrometido("2026-12-22", { diasUteis: 5 }), "2026-12-30");
  assert.equal(Prazos.prazoPrometido("2026-12-22", { data: "2027-01-15" }), "2027-01-15");
  assert.equal(Prazos.prazoPrometido("2026-12-22", { data: "2026-12-22" }), "2026-12-22", "hoje vale");
  assert.equal(Prazos.prazoPrometido("2026-12-22", { data: "2026-12-21" }), null, "data antes do chamado");
  assert.equal(Prazos.prazoPrometido("2026-12-22", { data: "2026-02-30" }), null);
  assert.equal(Prazos.prazoPrometido("2026-12-22", { diasUteis: 0 }), "2026-12-22");
  assert.equal(Prazos.prazoPrometido("2026-12-22", { diasUteis: -3 }), null);
  assert.equal(Prazos.prazoPrometido("2026-12-22", {}), null);
  assert.equal(Prazos.prazoPrometido("2026-12-22", null), null);
});

// ---------- decisões do dia (CA-2 e CA-6) ----------
const CHAMADOS = [
  { id: "c1", empresa: "Loja X", protocolo: "2026-889", prazoPrometido: "2026-12-30", itemId: "i1" },
  { id: "c2", empresa: "Loja Y", protocolo: "", prazoPrometido: "2026-12-30" },
  { id: "c3", empresa: "Loja Z", protocolo: "77", prazoPrometido: "2027-01-02" },
  { id: "c4", empresa: "Loja W", protocolo: "88", prazoPrometido: "2026-12-29", resolvido: true },
  { id: "c5", empresa: "Loja V", protocolo: "99" },
];

test("exemplo 3 e CA-2: o prazo prometido para hoje aparece hoje, não amanhã; antes de hoje já aparece; resolvido e sem prazo nunca", () => {
  const ontem = Prazos.decisoesDoDia([], CHAMADOS, "2026-12-29");
  assert.deepEqual(ontem, [], "um dia antes: nada (c4 está resolvido)");
  const hoje = Prazos.decisoesDoDia([], CHAMADOS, "2026-12-30");
  assert.deepEqual(hoje.map((d) => d.chamadoId), ["c1", "c2"]);
  assert.equal(hoje[0].texto, "Prometeram até 30/12/2026: cobrar com o protocolo 2026-889");
  assert.equal(hoje[1].texto, "Prometeram até 30/12/2026: cobrar a empresa");
  assert.equal(hoje[0].tipo, "prazo");
  assert.equal(hoje[0].data, "2026-12-30");
  const depois = Prazos.decisoesDoDia([], CHAMADOS, "2027-01-05");
  assert.deepEqual(depois.map((d) => d.chamadoId), ["c1", "c2", "c3"], "atrasado continua até resolver");
});

test("CA-6: garantia que acaba em até 30 dias gera a Decisão; 31 dias não; dia do fim sim; acabou ontem ainda aparece, dito 'venceu ontem'; 2 dias depois some", () => {
  const item = { id: "i1", nome: "Geladeira", recebidoEm: "2026-03-10", duravel: true, garantias: [{ tipo: "contratual", meses: 12 }] };   // legal até 2026-06-08
  const dec = (hoje) => Prazos.decisoesDoDia([item], [], hoje);
  assert.equal(dec("2026-05-08").length, 0, "31 dias antes");
  assert.equal(dec("2026-05-09").length, 1, "30 dias antes");
  assert.equal(dec("2026-06-08").length, 1, "no dia");
  assert.equal(dec("2026-06-09").length, 1, "acabou ontem: fica por mais um dia (achado 6 da Muse)");
  assert.equal(dec("2026-06-09")[0].texto, "Garantia legal de Geladeira venceu ontem, em 08/06/2026", "diz 'venceu ontem', sem mandar testar o que já acabou");
  assert.equal(dec("2026-06-09")[0].venceuOntem, true);
  assert.equal(dec("2026-06-08")[0].venceuOntem, undefined, "no dia do fim ainda não venceu");
  assert.equal(dec("2026-06-10").length, 0, "dois dias depois some");
  const serv = { id: "s1", nome: "Instalação", tipo: "servico", recebidoEm: "2026-03-10", duravel: false, garantias: [{ tipo: "contratual", meses: 3 }] };
  const ds = Prazos.decisoesDoDia([serv], [], "2026-06-11").filter((d) => d.venceuOntem);
  assert.ok(ds.length >= 1 && ds.every((d) => /venceu ontem/.test(d.texto)), "serviço também diz 'venceu ontem': " + JSON.stringify(ds));
  assert.equal(dec("2026-05-09")[0].texto, "Garantia legal de Geladeira acaba em 08/06/2026: testar o produto agora");
  assert.equal(dec("2026-05-09")[0].tipo, "garantia");
  assert.equal(dec("2026-05-09")[0].itemId, "i1");
  // virada de ano: 30 dias antes de 15/01/2027 é 16/12/2026
  const outro = { id: "i2", nome: "TV", recebidoEm: "2026-10-17", duravel: true, garantias: [] };   // legal até 2027-01-15
  assert.equal(Prazos.decisoesDoDia([outro], [], "2026-12-16").length, 1);
  assert.equal(Prazos.decisoesDoDia([outro], [], "2026-12-15").length, 0);
});

test("decisões ordenadas por data e depois por tipo; item sem nome e dado torto não quebram", () => {
  const item = { id: "i1", nome: "Fogão", recebidoEm: "2026-10-01", duravel: false, garantias: [{ tipo: "estendida", fim: "2026-12-30" }] };
  const sujo = [null, undefined, 5, "x", { id: "z", prazoPrometido: "lixo" }, { id: "y", itemId: 3, prazoPrometido: 20261230 }];
  const r = Prazos.decisoesDoDia([item, null, { id: "sem" }, 7], CHAMADOS.concat(sujo), "2026-12-30");
  assert.deepEqual(r.map((d) => d.tipo + ":" + (d.chamadoId || d.itemId)), ["garantia:i1", "prazo:c1", "prazo:c2"]);
  assert.ok(r.every((d, i) => i === 0 || r[i - 1].data <= d.data));
  assert.deepEqual(Prazos.decisoesDoDia(undefined, undefined, "2026-12-30"), []);
  assert.deepEqual(Prazos.decisoesDoDia([item], [], "hoje"), [], "hoje inválido não decide nada");
});

test("o texto da decisão vem do catálogo e entra como texto: nome com tag fica como veio (a tela escapa)", () => {
  const item = { id: "i1", nome: "<b>Geladeira</b> " + "x".repeat(120), recebidoEm: "2026-03-10", duravel: true, garantias: [] };
  const d = Prazos.decisoesDoDia([item], [], "2026-05-09")[0];
  assert.ok(d.texto.includes("<b>Geladeira</b>"));
  assert.ok(d.texto.includes("x".repeat(120)));
});

// ---------- catálogo ----------
test("as chaves do prazo (peça sob demanda) existem em pt-BR, en e es (en e es nascem vazios)", () => {
  const pecas = require("../src/idiomas/sob-demanda/prazos.js");
  for (const idioma of ["pt-BR", "en", "es"]) {
    const c = pecas[idioma];
    for (const k of ["decisao.prazo", "decisao.prazo-sem-protocolo", "decisao.garantia", "garantia.tipo.legal", "garantia.tipo.contratual", "garantia.tipo.estendida"]) {
      assert.ok(Object.prototype.hasOwnProperty.call(c, k), idioma + " sem " + k);
      if (idioma === "pt-BR") assert.ok(c[k].length > 3, k);
    }
  }
});

test("hora local: o fuso do aparelho não muda a conta (TZ de Tóquio e de Los Angeles dão o mesmo)", async () => {
  const { execFileSync } = await import("node:child_process");
  const script = "const P=require('./src/prazos.js');process.stdout.write(JSON.stringify([P.diasUteisA('2026-12-22',5),P.somarDias('2026-03-07',1),P.somarDias('2026-11-01',1),P.garantiaLegal('2027-03-10',true).fim,P.somarMeses('2026-01-31',1)]))";
  for (const tz of ["Asia/Tokyo", "America/Los_Angeles", "America/Sao_Paulo", "Pacific/Kiritimati"]) {
    const saida = execFileSync(process.execPath, ["-e", script], { cwd: new URL("..", import.meta.url).pathname, env: { ...process.env, TZ: tz } }).toString();
    assert.equal(saida, JSON.stringify(["2026-12-30", "2026-03-08", "2026-11-02", "2027-06-08", "2026-02-28"]), tz);
  }
});

void Datas; void FERIADOS_2026;

// ---------- T-4/T-6: do que está guardado para as decisões do dia ----------
const _item = (o = {}) => ({ id: "i1", texto: "Geladeira", tipo: "compra", dataRecebimento: "2027-03-10", duravel: true, ...o });
const _cham = (o = {}) => ({ id: "c1", empresa: "Loja X", protocolo: "2026-889", disse: "x", prazo: "2026-12-30", instante: 1, ...o });

test("decisoesDosRegistros: exemplo 2 (retorno em 5 dias úteis, terça 22/12/2026) aparece em 30/12/2026, não antes; hoje conta (exemplo 3); atrasado continua", () => {
  const prazo = Prazos.prazoPrometido("2026-12-22", { diasUteis: 5 });
  assert.equal(prazo, "2026-12-30");
  const c = [_cham({ prazo })];
  assert.deepEqual(Prazos.decisoesDosRegistros([], [], c, "2026-12-29"), []);
  const hoje = Prazos.decisoesDosRegistros([], [], c, "2026-12-30");
  assert.equal(hoje.length, 1);
  assert.equal(hoje[0].texto, "Prometeram até 30/12/2026: cobrar com o protocolo 2026-889");
  assert.equal(hoje[0].chave, "prazo:c1:2026-12-30");
  assert.equal(Prazos.decisoesDosRegistros([], [], c, "2027-01-15").length, 1);
});

test("decisoesDosRegistros: a garantia legal da geladeira (exemplo 1) entra faltando 30 dias e as garantias digitadas só do próprio item", () => {
  const itens = [_item(), _item({ id: "i2", texto: "Sofá", dataRecebimento: "2027-03-10" })];
  const gs = [{ id: "g1", itemId: "i1", tipo: "contratual", inicio: "2027-03-10", meses: 12, quem: "Fabricante" }];
  assert.deepEqual(Prazos.decisoesDosRegistros(itens, gs, [], "2027-05-08").filter((d) => d.tipo === "garantia"), []);
  const d = Prazos.decisoesDosRegistros(itens, gs, [], "2027-05-09");
  assert.deepEqual(d.map((x) => [x.itemId, x.data]), [["i1", "2027-06-08"], ["i2", "2027-06-08"]]);
  assert.match(d[0].texto, /^Garantia legal de Geladeira acaba em 08\/06\/2027: testar o produto agora$/);
  const c = Prazos.decisoesDosRegistros(itens, gs, [], "2028-02-09");
  assert.deepEqual(c.map((x) => [x.itemId, x.data]), [["i1", "2028-03-10"]]);
  assert.match(c[0].texto, /^Garantia contratual de Geladeira/);
});

test("decisoesDosRegistros: registro torto (null, texto, sem campos) é ignorado sem lançar; hoje inválido devolve vazio", () => {
  assert.deepEqual(Prazos.decisoesDosRegistros([null, 3, {}], [undefined], [null, "x", {}], "2026-12-30"), []);
  assert.deepEqual(Prazos.decisoesDosRegistros(undefined, undefined, undefined, "2026-12-30"), []);
  assert.deepEqual(Prazos.decisoesDosRegistros([_item()], [], [_cham()], "30/12/2026"), []);
});

test("situacao: vencido, hoje, perto (até 30 dias), longe, e data torta vira null", () => {
  for (const [fim, hoje, estado, dias] of [["2026-12-29", "2026-12-30", "vencido", -1], ["2026-12-30", "2026-12-30", "hoje", 0], ["2027-01-29", "2026-12-30", "perto", 30], ["2027-01-30", "2026-12-30", "longe", 31]]) assert.deepEqual(Prazos.situacao(fim, hoje), { estado, dias }, fim);
  assert.equal(Prazos.situacao("2026-02-30", "2026-12-30"), null);
});
