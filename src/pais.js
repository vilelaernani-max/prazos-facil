// País: onde o negócio do usuário funciona (moeda, telefone, documentos, CEP, meios de pagamento, feriados).
// Não depende do idioma. Nesta versão o país é BR e fixo; a escolha por app fica para o segundo país (docs/IDIOMAS.md).
// Carregar depois de src/paises/BR.js. Uso: Pais.atual().moeda · Pais.atual().tem("pix") · Pais.atual().feriados(2026)
(function (raiz, fabrica) {
  var node = typeof module === "object" && module.exports;
  var P = fabrica({ BR: node ? require("./paises/BR.js") : raiz.Paises.BR });
  if (node) module.exports = P;
  else raiz.Pais = P;
})(this, function (perfis) {
  return { perfis: perfis, atual: function () { return perfis.BR; } };
});
