// Regra 113 (interface): a tela de hoje que vira o dia sozinha. Casos do Repositório SoluFácil (tests/referencia7b.test.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const m = require("../src/dia-vira.js");
const Datas = require("../src/datas.js");

function montar(opcoes = {}) {
  const { dia = "2026-12-01", formulario = false, doc = { visibilityState: "visible" } } = opcoes;
  const e = { dia, formulario, viradas: [], avisos: [], timers: new Map(), ouvintes: {}, ids: 0 };
  e.janela = { document: doc, addEventListener: (n, f) => { e.ouvintes[n] = f; }, removeEventListener: (n) => { delete e.ouvintes[n]; } };
  e.v = m.vigiarODia({ hoje: () => e.dia, aoVirar: (a, b) => e.viradas.push([a, b]), formularioAberto: () => e.formulario, avisar: (d) => e.avisos.push(d),
    agendar: (f) => { const id = ++e.ids; e.timers.set(id, f); return id; }, parar: (id) => e.timers.delete(id), janela: e.janela });
  e.tic = () => { for (const f of [...e.timers.values()]) f(); };
  return e;
}

test("a cada minuto confere o dia, e quando muda vira sozinha com o dia novo e o de antes", () => {
  const e = montar(); e.tic(); assert.deepEqual(e.viradas, []);
  e.dia = "2026-12-02"; e.tic(); assert.deepEqual(e.viradas, [["2026-12-02", "2026-12-01"]]);
  e.tic(); assert.equal(e.viradas.length, 1, "o mesmo dia não vira duas vezes");
});

test("ao voltar para a aba, ao ganhar foco e ao voltar a internet confere na hora, e aba escondida não vira", () => {
  for (const evento of ["visibilitychange", "focus", "online"]) { const e = montar(); e.dia = "2026-12-02"; e.ouvintes[evento](); assert.equal(e.viradas.length, 1, evento); }
  const e = montar({ doc: { visibilityState: "hidden" } }); e.dia = "2026-12-02"; e.ouvintes.visibilitychange(); assert.equal(e.viradas.length, 0, "aba escondida não vira por aqui");
});

test("com formulário aberto não troca a tela: avisa uma vez só com o dia novo e espera; fechado o formulário, vira", () => {
  const e = montar({ formulario: true }); e.dia = "2026-12-02"; e.tic(); e.tic(); e.ouvintes.focus();
  assert.deepEqual(e.viradas, []); assert.deepEqual(e.avisos, ["2026-12-02"]);
  e.dia = "2026-12-03"; e.tic(); assert.deepEqual(e.avisos, ["2026-12-02", "2026-12-03"], "outro dia novo avisa de novo");
  e.formulario = false; e.tic(); assert.deepEqual(e.viradas, [["2026-12-03", "2026-12-01"]]);
});

test("'Ver o dia de hoje' vira na hora, mesmo com formulário aberto, e não avisa de novo o mesmo dia", () => {
  const e = montar({ formulario: true }); e.dia = "2026-12-02"; e.tic(); e.v.virarAgora();
  assert.deepEqual(e.viradas, [["2026-12-02", "2026-12-01"]]); e.tic(); assert.equal(e.avisos.length, 1);
});

test("desligar tira o relógio e os três ouvintes", () => {
  const e = montar(); assert.equal(e.timers.size, 1); assert.deepEqual(Object.keys(e.ouvintes).sort(), ["focus", "online", "visibilitychange"]);
  e.v.desligar(); assert.equal(e.timers.size, 0); assert.deepEqual(Object.keys(e.ouvintes), []);
});

test("o aviso diz o dia e não 'amanhã': Já é 02/12 depois de um feriado, e na virada de ano", () => {
  assert.equal(m.textoDoAviso("2026-12-02"), "Já é 02/12. Ver o dia de hoje");
  assert.equal(m.textoDoAviso("2027-01-01"), "Já é 01/01. Ver o dia de hoje");
});

test("a chamada só com o relógio do app (padraoDoDia) vigia o dia do fuso certo, sem escrever `hoje` à mão", () => {
  let agora = Date.UTC(2026, 11, 1, 20, 0); const relogio = { agora: () => agora }, e = { viradas: [], f: null };
  const v = m.vigiarODia({ ...m.padraoDoDia({ relogio, fuso: "America/Sao_Paulo" }), aoVirar: (a, b) => e.viradas.push([a, b]), agendar: (f) => { e.f = f; return 1; }, parar() {}, janela: { addEventListener() {}, removeEventListener() {} } });
  e.f(); assert.deepEqual(e.viradas, []);
  agora = Date.UTC(2026, 11, 2, 2, 59); e.f(); assert.deepEqual(e.viradas, [], "02:59 UTC ainda é 1º de dezembro em São Paulo (23:59)");
  agora = Date.UTC(2026, 11, 2, 3, 1); e.f(); assert.deepEqual(e.viradas, [["2026-12-02", "2026-12-01"]], "03:01 UTC é meia-noite e um de São Paulo");
  v.desligar();
});

test("o dia é o do fuso pedido e não o do UTC: Nova York, São Paulo e Tóquio na mesma hora; sem fuso vale o do aparelho", () => {
  const ms = Date.UTC(2026, 11, 2, 1, 30);
  assert.equal(m.diaNoFuso(ms, "America/Sao_Paulo"), "2026-12-01"); assert.equal(m.diaNoFuso(ms, "America/New_York"), "2026-12-01"); assert.equal(m.diaNoFuso(ms, "Asia/Tokyo"), "2026-12-02");
  assert.equal(m.diaNoFuso(Date.UTC(2026, 11, 31, 23, 59), "UTC"), "2026-12-31"); assert.equal(m.diaNoFuso(Date.UTC(2027, 0, 1, 2, 59), "America/Sao_Paulo"), "2026-12-31", "virada de ano");
  assert.equal(m.diaNoFuso(ms), Datas.hojeLocal(new Date(ms)), "sem fuso, o dia local do aparelho (o mesmo de src/datas.js)");
});

test("relógio do aparelho adiantado um dia: com a hora do servidor o app não vira o dia errado; sem internet vale a última diferença", async () => {
  let aparelho = Date.UTC(2026, 11, 2, 15, 0), servidor = Date.UTC(2026, 11, 1, 15, 0), cair = false;
  const r = m.relogioDoServidor({ aparelho: () => aparelho, lerServidor: async () => { if (cair) throw new Error("sem internet"); return servidor; } });
  assert.equal(m.diaNoFuso(r.agora(), "America/Sao_Paulo"), "2026-12-02", "antes de sincronizar vale a hora do aparelho");
  await r.sincronizar(); assert.equal(m.diaNoFuso(r.agora(), "America/Sao_Paulo"), "2026-12-01"); assert.equal(r.diferenca(), -864e5);
  cair = true; assert.equal(await r.sincronizar(), -864e5, "rede que falha não rejeita"); assert.equal(r.diferenca(), -864e5, "a falha não zera a diferença");
  cair = false; servidor = "lixo"; await r.sincronizar(); assert.equal(r.diferenca(), -864e5, "resposta que não é hora também não zera");
});

test("M7: hora do servidor ausente (null, vazio, Date(null), cabeçalho Date faltando, antes de 2000) não vira 1970: fica a última diferença", async () => {
  let servidor = Date.UTC(2026, 11, 1, 12), aparelho = Date.UTC(2026, 11, 2, 12);
  const r = m.relogioDoServidor({ aparelho: () => aparelho, lerServidor: async () => servidor });
  await r.sincronizar(); assert.equal(r.diferenca(), -864e5);
  for (const ruim of [null, undefined, "", new Date(null), 0, -1, "0", new Date(NaN), new Date("lixo"), Date.UTC(1999, 11, 31), "Date ausente"]) {
    servidor = ruim; await r.sincronizar();
    assert.equal(r.diferenca(), -864e5, "ignorou " + String(ruim));
    assert.equal(m.diaNoFuso(r.agora(), "America/Sao_Paulo"), "2026-12-01");
  }
  const nova = m.relogioDoServidor({ aparelho: () => aparelho, lerServidor: async () => null });
  await nova.sincronizar(); assert.equal(nova.diferenca(), 0, "sem hora nenhuma, vale a do aparelho");
  assert.equal(m.diaNoFuso(nova.agora(), "America/Sao_Paulo"), "2026-12-02");
});

test("D4: a vigia confere o dia a cada minuto (60 000 ms)", () => {
  let periodo = null;
  const v = m.vigiarODia({ hoje: () => "2026-12-01", aoVirar() {}, agendar: (f, ms) => { periodo = ms; return 1; }, parar() {}, janela: { addEventListener() {}, removeEventListener() {} } });
  assert.equal(periodo, 60000); v.desligar();
});
