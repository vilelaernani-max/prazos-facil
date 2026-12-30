// Valor em reais digitado -> centavos, e de volta. Peça sob demanda (vem com a tela de itens). A moeda e o teto vêm de fora: Formatos.moeda e Limite.VALOR_MAXIMO.
// O separador dos centavos é o do idioma (o mesmo com que textoDoValor escreve): em pt-BR e es a vírgula, em en o ponto.
// "1.250,50" -> 125050; "1250,5" -> 125050; "1250" -> 125000. Recusa (null) o que pode ser lido de dois jeitos ("1250.50", "1,234") e o que não é dinheiro; valor gigante vira Infinity (quem chama compara com o teto).
(function (raiz, fabrica) {
  var V = fabrica(raiz.Formatos || require("./formatos.js"));
  if (typeof module === "object" && module.exports) module.exports = V;
  else { raiz.Valor = V; (raiz.PECAS = raiz.PECAS || {})["src/valor.js"] = "0.1.1"; }   // peça sob demanda: versão e registro no fim (src/app.js confere)
})(this, function (Formatos) {
  var VIRGULA = /^([1-9]\d{0,2}(?:\.\d{3})+|[1-9]\d{0,2}(?:[ \u00a0]\d{3})+|\d+)(?:,(\d{1,2}))?$/;
  var PONTO = /^([1-9]\d{0,2}(?:,\d{3})+|[1-9]\d{0,2}(?:[ \u00a0]\d{3})+|\d+)(?:\.(\d{1,2}))?$/;
  function comPonto() { return textoDoValor(150).indexOf(".") !== -1; }   // 1.50 ou 1,50
  function lerValor(texto) {
    var ponto = comPonto(), m = (ponto ? PONTO : VIRGULA).exec(String(texto).normalize("NFC").replace(ponto ? /\s+\./ : /\s+,/, ponto ? "." : ",").trim());
    if (!m) return null;
    var c = Number(m[1].replace(/[., \u00a0]/g, "")) * 100 + Number((m[2] || "").padEnd(2, "0"));
    return Number.isSafeInteger(c) ? c : Infinity;
  }
  function textoDoValor(centavos) { return Formatos.numero(centavos / 100, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }
  return { lerValor: lerValor, textoDoValor: textoDoValor, comPonto: comPonto };
});
