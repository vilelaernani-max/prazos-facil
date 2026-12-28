// Regra 5 (interface): botão que não envia duas vezes. O corpo é o de src/demos/envio.js do Repositório SoluFácil, sem a fila (regra 7).
//  - travar(fn): a função só roda uma vez por vez; o toque repetido enquanto ela não termina é ignorado (devolve null).
//  - chave(maior): identificador único E ordenável (tempo + contador), usado como chave de envio quando há dinheiro ou pedido ao servidor.
//    Nunca é menor nem igual à anterior nem à `maior` (a maior chave já guardada), mesmo que o relógio volte.
//    Depois de uma falha, a MESMA chave vale na nova tentativa só se os valores não mudaram; valor novo pede chave nova.
(function (raiz, fabrica) {
  var E = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = E;
  else raiz.Envio = E;
})(this, function (raiz) {
  var ultimoT = 0, ultimoS = -1;

  function travar(fn) {
    var ocupado = false;
    return function () {
      if (ocupado) return null;
      ocupado = true;
      var args = arguments;
      return new Promise(function (ok) { ok(fn.apply(null, args)); }).then(
        function (v) { ocupado = false; return v; },
        function (e) { ocupado = false; throw e; });
    };
  }

  function pad(n, tam) { var s = n.toString(36); while (s.length < tam) s = "0" + s; return s; }
  function chave(maior) {
    var m = /^f([0-9a-z]{9})([0-9a-z]{4})-/.exec(maior || "");
    var mt = m ? parseInt(m[1], 36) : 0, ms = m ? parseInt(m[2], 36) : -1;
    var t = Math.max(Date.now(), ultimoT, mt), s = -1; // relógio que voltou: segue do maior tempo já visto
    if (t === ultimoT) s = Math.max(s, ultimoS);
    if (t === mt) s = Math.max(s, ms);
    ultimoT = t; ultimoS = ++s;
    var b = new Uint8Array(4);
    (raiz.crypto || globalThis.crypto).getRandomValues(b);
    return "f" + pad(t, 9) + pad(s, 4) + "-" + Array.prototype.map.call(b, function (x) { return pad(x, 2); }).join("");
  }

  return { travar: travar, chave: chave };
});
