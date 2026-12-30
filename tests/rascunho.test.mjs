// Regra 4 (interface): rascunho que não se perde. Casos do Repositório SoluFácil (src/demos/4-rascunho.js e a nota da fábrica), com um formulário e um aparelho de mentira.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { pararRelogio } from "./apoio/relogio.mjs";

const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const DIA = 24 * 3600 * 1000;
const relogios = new WeakMap();

function cenario(t, { guardaQuebrada = false, ativo = () => true, aoRecuperar = () => {}, montar = null, memoria = {}, chave = "ficha" } = {}) {
  if (!relogios.has(t)) relogios.set(t, pararRelogio(t, "2026-12-10 10:00", { apis: ["setTimeout"] }));
  const relogio = relogios.get(t);
  const localStorage = { getItem: (k) => (k in memoria ? memoria[k] : null), removeItem: (k) => { delete memoria[k]; }, setItem: (k, v) => { if (guardaQuebrada) throw new Error("cheio"); memoria[k] = String(v); } };
  const janela = {}, doc = { visibilityState: "visible", ouv: {}, addEventListener(n, f) { this.ouv[n] = f; } };
  const raiz = { PREFIXO_APP: "prazos-facil", localStorage, Date: globalThis.Date, setTimeout: (f, ms) => globalThis.setTimeout(f, ms), clearTimeout: (id) => globalThis.clearTimeout(id), Event: class { constructor(tipo) { this.tipo = tipo; } }, document: doc, addEventListener: (n, f) => { janela[n] = f; }, removeEventListener() {} };
  vm.runInNewContext(ler("src/rascunho.js"), raiz);
  const campo = (o) => ({ matches: () => true, hasAttribute: (a) => !!(o.atrib || []).includes(a), checked: false, value: "", eventos: [], dispatchEvent(ev) { this.eventos.push(ev.tipo); }, ...o });
  const campos = montar ? montar(campo) : [campo({ name: "nome", type: "text" }), campo({ name: "obs", type: "textarea" }), campo({ name: "senha", type: "password" }), campo({ name: "doc", type: "text", atrib: ["data-nao-guardar"] }),
    campo({ name: "anexo", type: "file" }), campo({ name: "termo", type: "checkbox" }), campo({ name: "via", type: "radio", value: "a" }), campo({ name: "via", type: "radio", value: "b" }), campo({ name: "enviar", type: "submit", value: "Enviar" })];
  const ouvintes = {};
  const form = { elements: campos, isConnected: true, addEventListener: (n, f) => { ouvintes[n] = f; } };
  const r = raiz.Rascunho.ligar(form, { chave, ativo, aoRecuperar });
  const digitar = (c, v) => { c.value = v; ouvintes.input({ target: c }); };
  const guardado = () => JSON.parse(memoria["prazos-facil:rascunho:" + (typeof chave === "function" ? chave() : chave)] || "null");
  return { r, campos, digitar, guardado, memoria, relogio, janela, doc, tique: (ms) => t.mock.timers.tick(ms), raiz, ouvintes };
}

test("grava meio segundo depois de parar de digitar, sem senha, arquivo, botão nem campo marcado como não guardável; caixa guarda marcada ou não; só o botão de opção escolhido", (t) => {
  const c = cenario(t); const [nome, obs, senha, doc, anexo, termo, viaA, viaB] = c.campos;
  c.digitar(nome, "Rex"); c.digitar(obs, "linha 1\nlinha 2"); c.digitar(senha, "segredo"); c.digitar(doc, "529.982.247-25"); anexo.value = "C:\\x.pdf";
  termo.checked = true; viaB.checked = true; c.ouvintes.change({ target: termo });
  c.tique(499); assert.equal(c.guardado(), null, "ainda não gravou: espera 500 ms depois do último toque");
  c.tique(1);
  assert.deepEqual(c.guardado().dados, { nome: "Rex", obs: "linha 1\nlinha 2", termo: true, via: "b" });
  assert.equal(c.guardado().em, c.relogio.inicio.getTime() + 500);
  assert.ok(!JSON.stringify(c.memoria).includes("segredo") && !JSON.stringify(c.memoria).includes("529.982"), "senha e documento nunca são guardados");
});

test("tudo vazio apaga o rascunho (nada de entrada com texto em branco)", (t) => {
  const c = cenario(t); const [nome] = c.campos;
  c.digitar(nome, "Rex"); c.tique(500); assert.ok(c.guardado());
  c.digitar(nome, "   "); c.tique(500); assert.equal(c.guardado(), null);
});

test("aba escondida ou página fechando: grava já o que ainda esperava o tempo de digitar", (t) => {
  const c = cenario(t); const [nome] = c.campos;
  c.digitar(nome, "Rex"); assert.equal(c.guardado(), null);
  c.janela.pagehide(); assert.equal(c.guardado().dados.nome, "Rex");
  c.digitar(nome, "Rex 2"); c.doc.visibilityState = "hidden"; c.doc.ouv.visibilitychange(); assert.equal(c.guardado().dados.nome, "Rex 2");
});

test("ao abrir devolve o que foi guardado há menos de 7 dias (aqui, 6), avisa uma vez, e não mexe no que a pessoa já digitou", (t) => {
  let avisos = 0;
  const c = cenario(t, { aoRecuperar: () => { avisos++; } }); const [nome, obs, , , , termo, viaA, viaB] = c.campos;
  c.memoria["prazos-facil:rascunho:ficha"] = JSON.stringify({ dados: { nome: "Rex", obs: "texto", termo: true, via: "b", doc: "529.982.247-25" }, em: c.relogio.inicio.getTime() - 6 * DIA });
  c.digitar(obs, "digitei primeiro"); c.tique(500);
  c.memoria["prazos-facil:rascunho:ficha"] = JSON.stringify({ dados: { nome: "Rex", obs: "texto", termo: true, via: "b", doc: "529.982.247-25" }, em: c.relogio.inicio.getTime() - 6 * DIA });
  assert.equal(c.r.recuperar(), true);
  assert.deepEqual([nome.value, obs.value, termo.checked, viaA.checked, viaB.checked, c.campos[3].value], ["Rex", "digitei primeiro", true, false, true, ""]);
  assert.equal(avisos, 1);
  assert.ok(nome.eventos.includes("input"), "avisa a guarda de saída: o texto ainda não foi salvo");
  c.tique(1000); assert.equal(c.guardado().em, c.relogio.inicio.getTime() - 6 * DIA, "recuperar não renova a validade do rascunho");
});

test("passou de 7 dias, ou foi gravado no futuro (relógio errado): é jogado fora", (t) => {
  for (const em of [-7 * DIA - 1, 5 * 60 * 1000 + 1]) {
    const c = cenario(t); c.memoria["prazos-facil:rascunho:ficha"] = JSON.stringify({ dados: { nome: "Rex" }, em: c.relogio.inicio.getTime() + em });
    assert.equal(c.r.recuperar(), false, String(em)); assert.equal(c.guardado(), null, "apagado"); assert.equal(c.campos[0].value, "");
  }
  const c = cenario(t); c.memoria["prazos-facil:rascunho:ficha"] = "{lixo"; assert.equal(c.r.recuperar(), false);
  c.memoria["prazos-facil:rascunho:ficha"] = JSON.stringify({ dados: "x", em: 1 }); assert.equal(c.r.recuperar(), false);
});

test("apagar tira o rascunho e cancela a gravação que esperava; com ativo() falso nada grava nem volta", (t) => {
  const c = cenario(t); c.digitar(c.campos[0], "Rex"); c.r.apagar(); c.tique(500); assert.equal(c.guardado(), null);
  let editando = false;
  const d = cenario(t, { ativo: () => !editando });
  d.digitar(d.campos[0], "Rex"); d.tique(500); assert.ok(d.guardado());
  editando = true; d.digitar(d.campos[0], "Outro"); d.tique(500); assert.equal(d.guardado().dados.nome, "Rex", "em modo de edição não grava por cima");
  d.campos[0].value = ""; assert.equal(d.r.recuperar(), false, "em modo de edição não devolve"); assert.equal(d.campos[0].value, "");
});

test("armazenamento cheio ou bloqueado não derruba o app", (t) => {
  const c = cenario(t, { guardaQuebrada: true });
  c.digitar(c.campos[0], "Rex"); assert.doesNotThrow(() => c.tique(500));
  assert.doesNotThrow(() => c.r.apagar()); assert.equal(c.r.recuperar(), false);
});

// ---- Correções do ataque da leva 3 (A1, A2, M9) ----
test("A1: caixas, listas múltiplas e campos de mesmo name voltam cada um no seu lugar (por índice), e botões de opção só pelo escolhido", (t) => {
  const montar = (campo) => [campo({ name: "tel[]", type: "text" }), campo({ name: "tel[]", type: "text" }), campo({ name: "cor", type: "checkbox" }), campo({ name: "cor", type: "checkbox" }), campo({ name: "cor", type: "checkbox" }),
    campo({ name: "tags", type: "select-multiple", options: ["a", "b", "c"].map((value) => ({ value, selected: false })) }), campo({ name: "via", type: "radio", value: "a" }), campo({ name: "via", type: "radio", value: "b" }), campo({ name: "outro", type: "radio", value: "x" })];
  const c = cenario(t, { montar }); const [t1, t2, c1, c2, c3, tags, va, vb] = c.campos;
  t1.value = "111"; t2.value = "222"; c1.checked = true; c3.checked = true; tags.options[0].selected = true; tags.options[2].selected = true; vb.checked = true;
  c.ouvintes.input({ target: t1 }); c.tique(500);
  assert.deepEqual(c.guardado().dados, { "tel[]": ["111", "222"], cor: [true, false, true], tags: ["a", "c"], via: "b" });
  const d = cenario(t, { montar, memoria: c.memoria }); d.r.recuperar();
  const [u1, u2, k1, k2, k3, tg, wa, wb] = d.campos;
  assert.deepEqual([u1.value, u2.value, k1.checked, k2.checked, k3.checked, tg.options.map((o) => o.selected), wa.checked, wb.checked], ["111", "222", true, false, true, [true, false, true], false, true]);
});

test("A2: nunca guarda senha (nem a que virou type=text), cartão, código de uso único, campo oculto nem data-nao-guardar", (t) => {
  const montar = (campo) => [campo({ name: "nome", type: "text" }), campo({ name: "senha", type: "text" }), campo({ name: "x1", type: "text", autocomplete: "new-password" }), campo({ name: "x2", type: "text", autocomplete: "current-password" }),
    campo({ name: "x3", type: "text", autocomplete: "cc-number" }), campo({ name: "x4", type: "text", autocomplete: "section-a cc-csc" }), campo({ name: "x5", type: "text", autocomplete: "one-time-code" }), campo({ name: "x6", type: "hidden" }), campo({ name: "x7", type: "text", atrib: ["data-nao-guardar"] }),
    campo({ name: "confirmaPassword", type: "text" }), campo({ name: "passageiro", type: "text" })];
  const c = cenario(t, { montar }); const [nome, ...resto] = c.campos;
  resto.forEach((f) => { f.value = "segredo-" + f.name; c.ouvintes.input({ target: f }); }); c.digitar(nome, "Rex"); c.tique(500);
  assert.deepEqual(c.guardado().dados, { nome: "Rex", passageiro: "segredo-passageiro" });
  assert.ok(!JSON.stringify(c.memoria).includes("segredo-senha"));
});

test("A2: a chave pode ser uma função (rascunho amarrado ao item aberto): a ficha 2 não recebe o rascunho da ficha 1", (t) => {
  let id = "1"; const memoria = {};
  const a = cenario(t, { memoria, chave: () => "ficha-" + id }); a.digitar(a.campos[0], "da ficha 1"); a.tique(500);
  id = "2"; assert.equal(a.r.recuperar(), false, "ficha 2 não tem rascunho");
  id = "1"; assert.equal(JSON.parse(memoria["prazos-facil:rascunho:ficha-1"]).dados.nome, "da ficha 1");
});

test("M9: duas abas: salvar numa aba só apaga o rascunho que ela escreveu ou recuperou; o que a outra escreveu depois fica", (t) => {
  const memoria = {};
  const a = cenario(t, { memoria }), b = cenario(t, { memoria });
  a.digitar(a.campos[0], "da aba A"); a.tique(500);
  b.r.recuperar(); assert.equal(b.campos[0].value, "da aba A", "B pega o rascunho de A");
  b.digitar(b.campos[0], "da aba B"); b.tique(500);                  // B escreveu depois de A
  a.r.apagar();                                                      // A salva o item dela: o rascunho agora é de B
  assert.equal(b.guardado().dados.nome, "da aba B", "o rascunho de B não some porque A salvou");
  b.r.apagar(); assert.equal(b.guardado(), null, "B apaga o seu");
  const x = cenario(t, { memoria }), y = cenario(t, { memoria });
  x.digitar(x.campos[0], "x"); x.tique(500); y.r.recuperar(); y.r.apagar();
  assert.equal(y.guardado(), null, "quem recuperou o rascunho e salvou apaga (mesmo carimbo)");
});

test("M9: gravar vazio numa aba não apaga o rascunho que a outra aba escreveu", (t) => {
  const memoria = {}; const a = cenario(t, { memoria }), b = cenario(t, { memoria });
  a.digitar(a.campos[0], "A"); a.tique(500); b.digitar(b.campos[0], "B"); b.tique(500);
  a.digitar(a.campos[0], ""); a.tique(500);
  assert.equal(b.guardado().dados.nome, "B");
});

test("M9: apagar(carimbo) tira só o rascunho que existia ao começar a gravar; o escrito durante a gravação fica", (t) => {
  const c = cenario(t); c.digitar(c.campos[0], "texto antigo"); c.tique(500);
  const antes = c.r.carimbo(); assert.match(antes, /:1$/);
  c.digitar(c.campos[0], "texto antigo e mais"); c.tique(500);            // digitou durante a gravação
  c.r.apagar(antes); assert.equal(c.guardado().dados.nome, "texto antigo e mais", "o rascunho novo não é apagado pelo carimbo velho");
  const d = cenario(t); d.digitar(d.campos[0], "gravado"); d.tique(500);
  d.r.apagar(d.r.carimbo()); assert.equal(d.guardado(), null, "sem digitar durante a gravação: o rascunho do que foi gravado sai");
  const e = cenario(t); e.r.apagar(null); assert.equal(e.guardado(), null);
});

test("B28: armazenamento cheio ou bloqueado: a pessoa é avisada uma vez (evento rascunho-falhou), e o app segue", (t) => {
  const c = cenario(t, { guardaQuebrada: true });
  const avisos = [];
  c.doc.dispatchEvent = (ev) => avisos.push(ev.tipo);
  c.digitar(c.campos[0], "Rex"); c.tique(500);
  c.digitar(c.campos[0], "Rex 2"); c.tique(500);
  assert.deepEqual(avisos, ["rascunho-falhou"], "um aviso só, não um por tecla");
});
