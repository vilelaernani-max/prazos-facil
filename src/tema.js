// Tema claro/escuro. Padrão claro; a escolha do usuário fica guardada no aparelho.
// Carregado no <head> (sem inline, por causa da CSP) para o tema valer antes da primeira pintura.
(function (raiz, fabrica) {
  var api = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = api;
  else { raiz.Tema = api; api.aplicar(api.ler()); }
})(this, function (raiz) {
  var CHAVE = "familia:tema";
  var VALIDOS = ["claro", "escuro"];

  function ler() {
    try {
      var v = raiz.localStorage.getItem(CHAVE);
      return VALIDOS.indexOf(v) !== -1 ? v : "claro";
    } catch (e) { return "claro"; }
  }

  function aplicar(tema) {
    if (VALIDOS.indexOf(tema) === -1) tema = "claro";
    raiz.document.documentElement.setAttribute("data-theme", tema === "escuro" ? "dark" : "light");
    var meta = raiz.document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute("content", tema === "escuro" ? "#111C18" : "#1D6B58");
    return tema;
  }

  // Devolve false se não conseguiu gravar (o tema vale só nesta sessão).
  function escolher(tema) {
    tema = aplicar(tema);
    try { raiz.localStorage.setItem(CHAVE, tema); return true; } catch (e) { return false; }
  }

  return { ler: ler, aplicar: aplicar, escolher: escolher, VALIDOS: VALIDOS };
});
