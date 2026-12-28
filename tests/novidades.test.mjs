// Design 98: "O que mudou nesta versão", até três linhas, uma vez só depois de atualizar (src/novidades.js). No navegador: tests/e2e/leva5.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Novidades = require("../src/novidades.js");
const { versaoMaior, linhasDasNovidades } = Novidades;
globalThis.Idioma = require("../src/idioma.js");

const ARQ = [
  { versao: "0.4.0", linhas: ["Velha."] },
  { versao: "0.5.0", linhas: ["Cinco um.", "  Cinco dois.  ", "", 7, "Cinco três.", "Cinco quatro."] },
  { versao: "0.10.0", linhas: ["Dez."] },
  { versao: "0.11.0", linhas: ["Futura demais."] }
];
// Armazenamento, busca e caixa de mentira.
function mundo({ vista, resposta = { ok: true, json: async () => ARQ }, bloqueado = false, semCaixa = false, semEspaco = false } = {}) {
  const guardado = new Map(vista === undefined ? [] : [["app:versao-vista", vista]]);
  const guardar = { getItem: (k) => { if (bloqueado) throw new Error("bloqueado"); return guardado.has(k) ? guardado.get(k) : null; }, setItem: (k, v) => { if (bloqueado || semEspaco) throw new Error("bloqueado"); guardado.set(k, v); } };
  const buscados = [];
  const buscar = async (u) => { buscados.push(u); if (resposta instanceof Error) throw resposta; return resposta; };
  const criar = (tag) => ({ tag, className: "", textContent: "", type: "", onclick: null });
  const caixa = { filhos: [], replaceChildren(...f) { this.filhos = f; } };
  const ouvintes = [], focados = [], principal = { focus: (o) => focados.push(o) };
  const doc = { createElement: criar, getElementById: (id) => (id === "novidades" && !semCaixa ? caixa : id === "app" ? principal : null), defaultView: { addEventListener: (tipo, f) => ouvintes.push([tipo, f]) } };
  return { guardado, guardar, buscar, buscados, caixa, doc, ouvintes, focados, opcoes: (extra = {}) => ({ guardar, buscar, doc, chave: "app:versao-vista", ...(semCaixa ? {} : { caixa }), ...extra }) };
}

test("versão: 1.10 é maior que 1.9 (não é texto), v1.3 vale como 1.3, igual não é maior, lixo vale zero", () => {
  assert.equal(versaoMaior("0.10.0", "0.9.0"), true);
  assert.equal(versaoMaior("0.9.0", "0.10.0"), false);
  assert.equal(versaoMaior("v1.3", "1.3"), false);
  assert.equal(versaoMaior("1.3.1", "1.3"), true);
  assert.equal(versaoMaior("x", "0"), false);
  assert.equal(versaoMaior(undefined, null), false);
});

test("linhas: só as versões depois da vista e até a atual, a mais nova primeiro, no máximo três, só texto, sem espaço nas pontas", () => {
  assert.deepEqual(linhasDasNovidades(ARQ, "0.4.0", "0.5.0"), ["Cinco um.", "Cinco dois.", "Cinco três."]);
  assert.deepEqual(linhasDasNovidades(ARQ, "0.4.0", "0.10.0"), ["Dez.", "Cinco um.", "Cinco dois."]);
  assert.deepEqual(linhasDasNovidades(ARQ, "0.5.0", "0.5.0"), []);
  assert.deepEqual(linhasDasNovidades(ARQ, "0.0.1", "0.4.0"), ["Velha."]);
  for (const ruim of [null, undefined, "x", 5, {}, [null, 3, { versao: 1, linhas: ["a"] }, { versao: "1.0", linhas: "a" }]]) assert.deepEqual(linhasDasNovidades(ruim, "0", "9"), []);
});

test("primeiro uso: guarda a versão e não mostra nem busca nada", async () => {
  const m = mundo();
  assert.equal(await Novidades.mostrar("0.5.0", m.opcoes()), "primeiro-uso");
  assert.equal(m.guardado.get("app:versao-vista"), "0.5.0");
  assert.deepEqual(m.buscados, []);
  assert.equal(m.caixa.filhos.length, 0);
});

test("mesma versão (ou mais velha): nada a mostrar e nada guardado de novo", async () => {
  for (const vista of ["0.5.0", "0.9.0"]) {
    const m = mundo({ vista });
    assert.equal(await Novidades.mostrar("0.5.0", m.opcoes()), "sem-mudanca");
    assert.deepEqual(m.buscados, []);
    assert.equal(m.guardado.get("app:versao-vista"), vista);
  }
});

test("versão nova: mostra até três linhas com o botão, e só ao tocar em Entendi marca como vista; depois não volta", async () => {
  const m = mundo({ vista: "0.4.0" });
  assert.equal(await Novidades.mostrar("0.5.0", m.opcoes()), "mostrou");
  assert.deepEqual(m.buscados, ["novidades.json"]);
  const [titulo, p1, p2, p3, botao] = m.caixa.filhos;
  assert.deepEqual([titulo.tag, titulo.textContent], ["h2", "O que mudou nesta versão"], "o cartão tem título à vista (B12)");
  assert.deepEqual([p1, p2, p3].map((p) => p.textContent), ["Cinco um.", "Cinco dois.", "Cinco três."]);
  assert.equal(botao.tag, "button"); assert.equal(botao.type, "button"); assert.equal(botao.className, "btn sm"); assert.equal(botao.textContent, "Entendi");
  assert.equal(m.guardado.get("app:versao-vista"), "0.4.0", "ainda não foi visto");
  botao.onclick();
  assert.equal(m.caixa.filhos.length, 0);
  assert.equal(m.guardado.get("app:versao-vista"), "0.5.0");
  assert.equal(await Novidades.mostrar("0.5.0", m.opcoes()), "sem-mudanca");
});

test("falha de rede, resposta ruim, JSON quebrado ou armazenamento bloqueado: não derruba, não mostra e não marca como visto", async () => {
  for (const resposta of [new Error("sem rede"), { ok: false, json: async () => ARQ }, { ok: true, json: async () => { throw new SyntaxError("x"); } }]) {
    const m = mundo({ vista: "0.4.0", resposta });
    assert.equal(await Novidades.mostrar("0.5.0", m.opcoes()), "falhou");
    assert.equal(m.guardado.get("app:versao-vista"), "0.4.0");
    assert.equal(m.caixa.filhos.length, 0);
  }
  const b = mundo({ bloqueado: true });
  assert.equal(await Novidades.mostrar("0.5.0", b.opcoes()), "falhou");
});

test("sem novidade para a faixa, ou sem a caixa na página: guarda a versão e não mostra", async () => {
  const m = mundo({ vista: "0.4.0", resposta: { ok: true, json: async () => [{ versao: "0.4.0", linhas: ["x"] }] } });
  assert.equal(await Novidades.mostrar("0.5.0", m.opcoes()), "nada-para-mostrar");
  assert.equal(m.guardado.get("app:versao-vista"), "0.5.0");
  const s = mundo({ vista: "0.4.0", semCaixa: true });
  assert.equal(await Novidades.mostrar("0.5.0", s.opcoes()), "nada-para-mostrar");
  assert.equal(s.guardado.get("app:versao-vista"), "0.5.0");
});

test("a chave do aparelho leva o nome do app (PREFIXO_APP) e o arquivo vem do mesmo endereço, sem a barra do começo", async () => {
  const guardado = new Map();
  const chaves = [];
  const guardar = { getItem: (k) => { chaves.push(k); return null; }, setItem: (k, v) => guardado.set(k, v) };
  await Novidades.mostrar("0.5.0", { guardar, buscar: async () => { throw new Error("não devia buscar"); }, doc: mundo().doc, caixa: mundo().caixa });
  assert.deepEqual([...guardado.keys()], ["app:versao-vista"], "sem PREFIXO_APP global o nome é 'app'");
  const m = mundo({ vista: "0.4.0" });
  await Novidades.mostrar("0.5.0", { guardar: m.guardar, buscar: m.buscar, doc: m.doc, caixa: m.caixa, chave: "app:versao-vista" });
  assert.equal(m.buscados[0], "novidades.json");
});

test("B3: sem espaço ou armazenamento bloqueado ao tocar em Entendi: o cartão fecha, nada estoura e a versão continua não vista", async () => {
  const m = mundo({ vista: "0.4.0" });
  assert.equal(await Novidades.mostrar("0.5.0", m.opcoes()), "mostrou");
  const botao = m.caixa.filhos.at(-1);
  m.guardar.setItem = () => { throw new Error("cota cheia"); };
  assert.doesNotThrow(() => botao.onclick());
  assert.equal(m.caixa.filhos.length, 0);
  assert.equal(m.guardado.get("app:versao-vista"), "0.4.0", "tenta de novo na próxima abertura");
});

test("B4: JSON válido com formato errado (objeto, texto, nulo, lista de lixo) não marca a versão como vista; lista vazia ou sem a faixa marca", async () => {
  for (const corpo of [{}, { versao: "0.5.0", linhas: ["x"] }, "texto", null, 7, [1, null, "a"], [{ versao: 5, linhas: "x" }]]) {
    const m = mundo({ vista: "0.4.0", resposta: { ok: true, json: async () => corpo } });
    assert.equal(await Novidades.mostrar("0.5.0", m.opcoes()), "falhou", JSON.stringify(corpo));
    assert.equal(m.guardado.get("app:versao-vista"), "0.4.0", JSON.stringify(corpo));
  }
  const vazia = mundo({ vista: "0.4.0", resposta: { ok: true, json: async () => [] } });
  assert.equal(await Novidades.mostrar("0.5.0", vazia.opcoes()), "nada-para-mostrar");
  assert.equal(vazia.guardado.get("app:versao-vista"), "0.5.0");
});

test("B6: Entendi em outra aba (evento storage com a chave e a versão) fecha o cartão; outra chave ou outra versão não", async () => {
  const m = mundo({ vista: "0.4.0" });
  await Novidades.mostrar("0.5.0", m.opcoes());
  const [tipo, ouvir] = m.ouvintes[0];
  assert.equal(tipo, "storage");
  ouvir({ key: "outra", newValue: "0.5.0" }); ouvir({ key: "app:versao-vista", newValue: "0.4.5" });
  assert.equal(m.caixa.filhos.length, 5, "continua aberto");
  ouvir({ key: "app:versao-vista", newValue: "0.5.0" });
  assert.equal(m.caixa.filhos.length, 0);
});

test("B1: depois de Entendi o foco vai para o main (o botão some e o foco não pode cair no nada)", async () => {
  const m = mundo({ vista: "0.4.0" });
  await Novidades.mostrar("0.5.0", m.opcoes());
  m.caixa.filhos.at(-1).onclick();
  assert.deepEqual(m.focados, [{ preventScroll: true }]);
});
