// IndexedDB falso mínimo (um store, chave "id") para exercitar salvarItem, apagarItem, apagarTudo e substituirTudo de verdade no Node, com o Armazenamento carregado como no navegador.
// Também serve para pôr no banco, direto, o que a validação nunca deixaria entrar (item de uma versão antiga, valor acima do limite de hoje).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);

function bancoFalso() {
  const lojas = {};
  const loja = (nome) => (lojas[nome] ||= new Map());
  const dados = loja("itens");   // a loja dos itens: o que os testes antigos olham
  let ultimaEscrita = Promise.resolve();   // transação de escrita espera a anterior acabar (como o banco de verdade): duas abas não leem a mesma contagem ao mesmo tempo
  const fila = (fn) => queueMicrotask(fn);
  const db = {
    objectStoreNames: { contains: () => true },
    onversionchange: null,
    close() {},
    // A transação só termina quando não há mais pedido pendente (como o banco de verdade); as escritas só valem no commit, e transação abortada não deixa nada.
    transaction(_lojas, modo) {
      let liberar = () => {};
      const comeca = modo === "readwrite" ? ultimaEscrita : Promise.resolve();
      if (modo === "readwrite") ultimaEscrita = new Promise((ok) => { liberar = ok; });
      const t = { oncomplete: null, onabort: null, error: null, abort() { if (t.fim) return; t.fim = true; liberar(); fila(() => t.onabort && t.onabort()); } };
      const escritas = [];
      let pendentes = 0;
      const verificar = () => comeca.then(() => fila(() => { if (!t.fim && pendentes === 0) { t.fim = true; escritas.forEach((e) => e()); liberar(); t.oncomplete && t.oncomplete(); } }));
      const pedido = (valor) => {
        pendentes++;
        const rq = { result: undefined };
        comeca.then(() => fila(() => { if (t.fim) return; rq.result = valor(); try { rq.onsuccess && rq.onsuccess(); } finally { pendentes--; verificar(); } }));
        return rq;
      };
      const lojaDe = (nome) => {
        const m = loja(nome);
        return {
          get: (id) => pedido(() => (m.has(id) ? structuredClone(m.get(id)) : undefined)),
          getAll: () => pedido(() => [...m.values()].map((v) => structuredClone(v))),
          count: () => pedido(() => m.size),
          put: (v) => { escritas.push(() => m.set(v.id, structuredClone(v))); },
          delete: (id) => { escritas.push(() => m.delete(id)); },
          clear: () => { escritas.push(() => m.clear()); }
        };
      };
      t.objectStore = lojaDe;
      verificar();
      return t;
    }
  };
  return { dados, lojas, loja, indexedDB: { open() { const rq = { result: db }; fila(() => rq.onsuccess && rq.onsuccess()); return rq; } } };
}

// `arquivo`: o armazenamento.js a carregar (a cópia de um mutante, por exemplo); padrão, o do molde.
// `compartilhar`: o `banco` devolvido por outro carregarComBanco (a "outra aba": mesmo banco, outra cópia do código).
export function carregarComBanco(arquivo = new URL("../../src/armazenamento.js", import.meta.url), compartilhar = null) {
  const fake = compartilhar || bancoFalso();
  const raiz = { indexedDB: fake.indexedDB, crypto: globalThis.crypto, Idioma: require("../../src/idioma.js"), LimparTexto: require("../../src/limpar-texto.js"), Limite: require("../../src/limite.js"), ArmazenamentoValidar: require("../../src/armazenamento-validar.js"), ArmazenamentoRegras: require("../../src/armazenamento-regras.js"), ArmazenamentoGravar: require("../../src/armazenamento-gravar.js") };
  const modulo = { exports: {} };
  new Function("module", readFileSync(typeof arquivo === "string" ? arquivo : fileURLToPath(arquivo), "utf8")).call(raiz, modulo);
  return { API: modulo.exports, dados: fake.dados, lojas: fake.lojas, loja: fake.loja, banco: fake };
}

// O Dados (src/dados.js) em cima de um Armazenamento já carregado com o banco falso.
export function carregarDados(API, arquivo = new URL("../../src/dados.js", import.meta.url)) {
  const raiz = { Idioma: require("../../src/idioma.js"), LimparTexto: require("../../src/limpar-texto.js"), Armazenamento: API };
  const modulo = { exports: {} };
  new Function("module", readFileSync(typeof arquivo === "string" ? arquivo : fileURLToPath(arquivo), "utf8")).call(raiz, modulo);
  return modulo.exports;
}
