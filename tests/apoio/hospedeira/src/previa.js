// Prévia antes de uma ação em lote ("Vão afetar até 5 itens. 2 deles já passaram do prazo."). Só devolve a frase; a pergunta é o Apagar.ligar (rotulo, neutro), com o foco em Cancelar.
// Sempre "até": a conta da tela é uma estimativa (o que o app não sabe contar não entra). Uso: Previa.texto({ ate: 5, destaque: 2 }); chaves próprias: { chaveAte: "app.lote", chaveDestaque: "app.lote-atrasado" }.
(function (raiz, fabrica) {
  var X = fabrica(raiz.Idioma || (typeof require === "function" ? require("./idioma.js") : null));
  if (typeof module === "object" && module.exports) module.exports = X;
  else raiz.Previa = X;
})(this, function (Idioma) {
  // Número torto (texto, NaN, negativo, infinito) vira 0; decimal vira o inteiro de baixo.
  function inteiro(v) { return typeof v === "number" && isFinite(v) && v > 0 ? Math.floor(v) : 0; }

  function texto(d) {
    d = d || {};
    var ate = inteiro(d.ate), destaque = Math.min(inteiro(d.destaque), ate);
    var frase = Idioma.t(d.chaveAte || "previa.ate", { n: ate });
    return destaque > 0 ? frase + " " + Idioma.t(d.chaveDestaque || "previa.destaque", { n: destaque }) : frase;
  }

  return { texto: texto };
});
