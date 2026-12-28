// Trazido do Repositório SoluFácil, regra 7 de testes.
// Regra 7: teste sem conferência não vale. O CI acusa o teste que não conferiu nada.
// Teste que chama a função e não confere o resultado fica verde para sempre, até com a função
// apagada por dentro. Aqui cada assert (do node:assert, do node:assert/strict e do t.assert) é
// contado, e o caso que termina sem nenhuma conferência falha com o nome dele. Vale também para
// t.test(...) (subteste) e para o caso com callback (t, done): o done tem de ser chamado e tem de
// haver conferência. O require("node:assert") (createRequire) também é contado (instalarRequire).
// Uso: node --import ./regra07-preparo.mjs --test tests/
// (o preparo registra um gancho que entrega estas versões contadas a quem importa assert e node:test)
// Limites: o campo location do node:test, nas falhas, aponta para este arquivo e não para o teste (o Node usa quem
// chamou test(); a pilha da falha e o nome do caso mostram o arquivo certo). Assert de outra origem (chai, expect) não conta.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Module from 'node:module';

let conferencias = 0;
export const contadas = () => conferencias;

// assert.ok(v === 1) sem mensagem: o Node monta a mensagem lendo a linha de quem chamou, e aqui quem chamou é o
// embrulho. Refazemos a mensagem com a linha do teste (coluna da pilha, parênteses casados).
function refazerMensagemOk(e) {
  if (e?.code !== 'ERR_ASSERTION' || !e.generatedMessage || !String(e.message).startsWith('The expression evaluated to a falsy value:')) return;
  try {
    const quadro = String(e.stack).split('\n').slice(1).find((l) => !l.includes('contar-conferencias.mjs') && /:\d+:\d+\)?$/.test(l));
    const [, caminho, linha, coluna] = /((?:file:\/\/)?\/[^\s():]+):(\d+):(\d+)\)?$/.exec(quadro);
    const linhas = readFileSync(caminho.startsWith('file:') ? fileURLToPath(caminho) : caminho, 'utf8').split('\n');
    const resto = linhas.slice(Number(linha) - 1).join('\n');
    let ini = Number(coluna) - 1;
    while (ini > 0 && /[\w$.]/.test(resto[ini - 1])) ini--;
    let abre = resto.indexOf('(', ini), nivel = 0, fim = abre;
    for (; fim < resto.length; fim++) { if (resto[fim] === '(') nivel++; else if (resto[fim] === ')' && --nivel === 0) break; }
    if (abre < 0 || fim >= resto.length) return;
    const nova = `The expression evaluated to a falsy value:\n\n  ${resto.slice(ini, fim + 1)}\n`;
    e.stack = String(e.stack).replace(e.message, nova);
    e.message = nova;
  } catch { /* fica a mensagem do Node */ }
}

const contando = (fn) => function (...a) {
  conferencias++;
  try { return fn.apply(this, a); } catch (e) { refazerMensagemOk(e); throw e; }
};
const conferidor = (k, v) => typeof v === 'function' && /^[a-z]/.test(k);

// Versão contada do módulo assert: a função assert(x) e cada método (equal, deepEqual, throws...).
export function contar(original) {
  const embrulho = contando(original);
  for (const k of Object.keys(original)) {
    if (k === 'strict') continue;
    embrulho[k] = conferidor(k, original[k]) ? contando(original[k]) : original[k];
  }
  if (original.strict) embrulho.strict = original.strict === original ? embrulho : contar(original.strict);
  return embrulho;
}

const tsContados = new WeakSet(), subtestes = new WeakSet();
function contarNoT(t) {
  const a = t?.assert;
  if (a && !tsContados.has(a)) {
    tsContados.add(a);
    for (const k of ['ok', 'equal', 'notEqual', 'deepEqual', 'notDeepEqual', 'deepStrictEqual', 'notDeepStrictEqual', 'strictEqual', 'notStrictEqual', 'match', 'doesNotMatch', 'throws', 'doesNotThrow', 'rejects', 'doesNotReject', 'ifError', 'fail', 'partialDeepStrictEqual', 'snapshot', 'fileSnapshot']) {
      if (typeof a[k] === 'function') a[k] = contando(a[k]);
    }
  }
  if (typeof t?.test === 'function' && !subtestes.has(t)) {
    subtestes.add(t);
    const registrar = t.test;
    t.test = comCorpoConferido((...args) => registrar.apply(t, args));
  }
}

const SEM_CONFERENCIA = 'o teste não conferiu nada: nenhum assert rodou. Confira o resultado (assert.equal, assert.deepEqual, assert.throws) ou apague o teste';

// O corpo do caso passa a exigir ao menos uma conferência. Com callback (t, done): o done precisa ser chamado e precisa haver conferência.
export function exigirConferencia(fn) {
  if (typeof fn !== 'function') return fn;
  if (fn.length >= 2) {
    return function (t, ...resto) {
      contarNoT(t);
      const antes = conferencias;
      return new Promise((ok, falha) => {
        let chamado = false;
        const feito = (erro) => {
          if (chamado) return;
          chamado = true;
          if (erro) falha(erro);
          else if (conferencias === antes) falha(new Error(SEM_CONFERENCIA));
          else ok();
        };
        try { const r = fn.call(this, t, feito, ...resto.slice(1)); if (typeof r?.then === 'function') r.then(null, falha); } catch (e) { falha(e); }
      });
    };
  }
  return async function (t, ...resto) {
    contarNoT(t);
    const antes = conferencias;
    await fn.call(this, t, ...resto);
    if (conferencias === antes) throw new Error(SEM_CONFERENCIA);
  };
}

const comCorpoConferido = (registrar) => (...args) => {
  const i = args.findLastIndex((a) => typeof a === 'function');
  if (i >= 0) args[i] = exigirConferencia(args[i]);
  return registrar(...args);
};

export function embrulharTeste(nt) {
  const r = {};
  for (const nome of ['test', 'it']) {
    const f = comCorpoConferido((...a) => nt[nome](...a));
    // mock, describe, before, after, beforeEach, afterEach, suite, run... vêm do node:test como são; skip, todo e only conferem o corpo.
    for (const [k, d] of Object.entries(Object.getOwnPropertyDescriptors(nt[nome]))) {
      if (['length', 'name', 'prototype'].includes(k)) continue;
      if (['skip', 'todo', 'only'].includes(k)) f[k] = comCorpoConferido((...a) => nt[nome][k](...a));
      else Object.defineProperty(f, k, d);
    }
    r[nome] = f;
  }
  for (const nome of ['test', 'it']) { r.test[nome] = r[nome]; r.it[nome] = r[nome]; }
  return r;
}

// require("node:assert") (createRequire, módulo CommonJS) não passa pelo gancho do import: troca o Module._load.
export function instalarRequire() {
  if (Module._load.contado) return;
  const original = Module._load, feitos = new Map();
  Module._load = function (pedido, ...resto) {
    const modulo = original.call(this, pedido, ...resto);
    const nome = String(pedido).replace(/^node:/, '');
    if (nome !== 'assert' && nome !== 'assert/strict') return modulo;
    if (!feitos.has(modulo)) feitos.set(modulo, contar(modulo));
    return feitos.get(modulo);
  };
  Module._load.contado = true;
}
