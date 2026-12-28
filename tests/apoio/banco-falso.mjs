// IndexedDB falso mínimo (um store, chave "id") para exercitar salvarItem, apagarItem, apagarTudo e substituirTudo de verdade no Node, com o Armazenamento carregado como no navegador.
// Também serve para pôr no banco, direto, o que a validação nunca deixaria entrar (item de uma versão antiga, valor acima do limite de hoje).
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);

function bancoFalso() {
  const dados = new Map();
  const fila = (fn) => queueMicrotask(fn);
  const pedido = (valor) => { const rq = { result: undefined }; fila(() => { rq.result = valor(); rq.onsuccess && rq.onsuccess(); }); return rq; };
  const db = {
    objectStoreNames: { contains: () => true },
    onversionchange: null,
    close() {},
    transaction() {
      const t = { oncomplete: null, onabort: null, error: null, abort() { if (t.fim) return; t.fim = true; fila(() => t.onabort && t.onabort()); } };
      const escritas = [];
      const store = {
        get: (id) => pedido(() => (dados.has(id) ? structuredClone(dados.get(id)) : undefined)),
        getAll: () => pedido(() => [...dados.values()].map((v) => structuredClone(v))),
        put: (v) => { escritas.push(() => dados.set(v.id, structuredClone(v))); },
        delete: (id) => { escritas.push(() => dados.delete(id)); },
        clear: () => { escritas.push(() => dados.clear()); }
      };
      t.objectStore = () => store;
      // As escritas só valem no commit, e transação abortada não deixa nada (como no banco de verdade).
      fila(() => fila(() => fila(() => fila(() => fila(() => { if (!t.fim) { t.fim = true; escritas.forEach((e) => e()); t.oncomplete && t.oncomplete(); } })))));
      return t;
    }
  };
  return { dados, indexedDB: { open() { const rq = { result: db }; fila(() => rq.onsuccess && rq.onsuccess()); return rq; } } };
}

// `arquivo`: o armazenamento.js a carregar (a cópia de um mutante, por exemplo); padrão, o do molde.
export function carregarComBanco(arquivo = new URL("../../src/armazenamento.js", import.meta.url)) {
  const fake = bancoFalso();
  const raiz = { indexedDB: fake.indexedDB, crypto: globalThis.crypto, Idioma: require("../../src/idioma.js"), LimparTexto: require("../../src/limpar-texto.js"), Limite: require("../../src/limite.js") };
  const modulo = { exports: {} };
  new Function("module", readFileSync(typeof arquivo === "string" ? arquivo : fileURLToPath(arquivo), "utf8")).call(raiz, modulo);
  return { API: modulo.exports, dados: fake.dados };
}
