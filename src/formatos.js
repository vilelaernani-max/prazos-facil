// Formatos de número, moeda, data e hora por Intl, na localidade do idioma e com a moeda do país.
// Datas entram como Date local (nunca cortar o toISOString). Para mostrar a data de um texto sem converter para o fuso
// do aparelho, monte o Date com Date.UTC e passe fuso "UTC" (é o que src/restauro.js faz).
// Moeda: valor que arredonda para zero sai sem sinal (zero comum, nunca zero negativo); valor que não é número finito
// (NaN, Infinity, texto, null, undefined) lança RangeError("formatos:valor-invalido") em vez de mostrar o símbolo e NaN.
// Carregar depois de src/idioma.js e src/pais.js.
(function (raiz, fabrica) {
  var node = typeof module === "object" && module.exports;
  var F = fabrica(raiz.Idioma || require("./idioma.js"), raiz.Pais || require("./pais.js"));
  if (node) module.exports = F;
  else raiz.Formatos = F;
})(this, function (Idioma, Pais) {
  var DATA = { day: "2-digit", month: "2-digit", year: "numeric" };
  var HORA = { hour: "2-digit", minute: "2-digit" };

  function criar(idioma, pais) {
    function intl(opcoes, fuso) {
      var o = {};
      for (var k in opcoes) o[k] = opcoes[k];
      if (fuso) o.timeZone = fuso;
      return new Intl.DateTimeFormat(idioma.localidade(), o);
    }
    return {
      moeda: function (valor) {
        if (typeof valor !== "number" || !isFinite(valor)) throw new RangeError("formatos:valor-invalido");
        var f = new Intl.NumberFormat(idioma.localidade(), { style: "currency", currency: pais.atual().moeda });
        return f.format(Math.abs(valor)) === f.format(0) ? f.format(0) : f.format(valor);
      },
      moedaDeCentavos: function (c) { return this.moeda(c / 100); },
      numero: function (valor, opcoes) {
        var f = new Intl.NumberFormat(idioma.localidade(), opcoes);
        return typeof valor === "number" && f.format(Math.abs(valor)) === f.format(0) ? f.format(0) : f.format(valor);   // zero sem sinal, como a moeda
      },
      data: function (d, fuso) { return intl(DATA, fuso).format(d); },
      hora: function (d, fuso) { return intl(HORA, fuso).format(d); },
      dataHora: function (d, fuso) { return intl({ day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit" }, fuso).format(d); }
    };
  }

  var padrao = criar(Idioma, Pais);
  padrao.criar = criar;
  return padrao;
});
