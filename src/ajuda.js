// Tela Ajuda (T-10): o que é o app, chamado, dias úteis, garantias, agenda, plano, backup e privacidade, em linguagem simples. Peça sob demanda (fora do CASCO, na lista TARDIO do sw.js).
// Os textos vêm de src/idiomas/sob-demanda/ajuda.js. Nada aqui promete o que o app não faz (tests/ajuda-dados.test.mjs confere o texto).
(function (raiz, fabrica) {
  var A = fabrica(raiz);
  raiz.Ajuda = A;
  (raiz.PECAS = raiz.PECAS || {})["src/ajuda.js"] = "0.1.1";
})(this, function (raiz) {
  var t = raiz.Idioma.t, el = raiz.Dom.el;
  var POLITICA = "./docs/juridico/politica-de-privacidade.html", TERMOS = "./docs/juridico/termos-de-uso.html";
  var SECOES = [
    ["ajuda.oque", ["ajuda.oque-texto"]],
    ["ajuda.chamado", ["ajuda.chamado-texto"]],
    ["ajuda.prazo", ["ajuda.prazo-texto", "ajuda.prazo-uteis"]],
    ["ajuda.garantia", ["ajuda.garantia-legal", "ajuda.garantia-contratual", "ajuda.garantia-estendida", "ajuda.garantia-fim"]],
    ["ajuda.agenda", ["ajuda.agenda-texto"]],
    ["ajuda.itens", ["ajuda.itens-texto"]],
    ["ajuda.plano", ["ajuda.plano-texto"]],
    ["ajuda.backup", ["ajuda.backup-texto", "ajuda.backup-como"]],
    ["ajuda.privacidade", ["ajuda.privacidade-texto"]]
  ];
  // Devolve as seções (a de contato fica com quem chama, em src/telas.js, para aparecer mesmo se esta peça falhar).
  function montar() {
    var no = el("div");
    SECOES.forEach(function (s, i) {
      var cartao = el("section", { classe: "card", "aria-labelledby": "t-aj" + i }, el("h2", { id: "t-aj" + i, texto: t(s[0]) }));
      s[1].forEach(function (k) { cartao.appendChild(el("p", { texto: t(k) })); });
      if (s[0] === "ajuda.privacidade") cartao.appendChild(el("ul", { classe: "menu-lista" }, raiz.ItemMenu.montar({ href: POLITICA, titulo: t("ajuda.politica") }), raiz.ItemMenu.montar({ href: TERMOS, titulo: t("ajuda.termos") })));   // link-ok: rotas fixas do app
      no.appendChild(cartao);
    });
    return no;
  }
  return { montar: montar, POLITICA: POLITICA, TERMOS: TERMOS };
});
