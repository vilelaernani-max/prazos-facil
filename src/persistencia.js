// Regra 15 (interface): dado que o iPhone não apaga. Pede ao navegador que guarde os dados de vez (storage.persist). O app pede uma vez só, depois da
// primeira gravação de verdade (nunca ao abrir). Sem suporte, não faz nada e nada quebra. Corpo trazido do Repositório SoluFácil sem mudança.
(function (raiz, fabrica) {
  var P = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = P;
  else raiz.Persistencia = P;
})(this, function (raiz) {
  var CHAVE = (raiz.PREFIXO_APP || "app") + ":persist-pedido";   // src/versao.js
  function gerente() { var s = raiz.navigator && raiz.navigator.storage; return s && typeof s.persist === "function" ? s : null; }

  // "sim", "nao" ou "sem-suporte"
  function estado() {
    var s = gerente();
    if (!s || typeof s.persisted !== "function") return Promise.resolve("sem-suporte");
    return s.persisted().then(function (v) { return v ? "sim" : "nao"; }, function () { return "sem-suporte"; });
  }
  function pedir() {
    var s = gerente();
    if (!s) return Promise.resolve(null);
    return Promise.resolve().then(function () { return s.persist(); }).then(function (v) { return !!v; }, function () { return null; });
  }
  function pedirUmaVez() {
    if (!gerente()) return Promise.resolve(null);
    try {
      if (raiz.localStorage.getItem(CHAVE)) return Promise.resolve(null);
      raiz.localStorage.setItem(CHAVE, "1");
    } catch (e) { return Promise.resolve(null); }
    return pedir();
  }
  // { usado, total, fracao } ou null
  function uso() {
    var s = raiz.navigator && raiz.navigator.storage;
    if (!s || typeof s.estimate !== "function") return Promise.resolve(null);
    return s.estimate().then(function (e) { return e && e.quota ? { usado: e.usage || 0, total: e.quota, fracao: (e.usage || 0) / e.quota } : null; }, function () { return null; });
  }
  return { CHAVE: CHAVE, estado: estado, pedir: pedir, pedirUmaVez: pedirUmaVez, uso: uso };
});
