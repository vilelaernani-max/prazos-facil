// Item de menu com linha de dica: o título em negrito e, embaixo, uma frase curta em cinza do que a tela faz. Devolve um <li> com um link (44 px, texto que quebra em qualquer lugar).
// Uso: var ul = document.createElement("ul"); ul.className = "menu-lista"; ul.appendChild(ItemMenu.montar({ href: "#/backup", titulo: "Backup", dica: "Guarde uma cópia dos dados" }));
(function (raiz) {
  var el = raiz.Dom.el;

  function montar(d) {
    if (!d || typeof d.href !== "string") throw new RangeError("item-menu:href-invalido");
    if (!raiz.Dom.endereco(d.href)) return raiz.document.createDocumentFragment();   // endereço que o molde não aceita (vazio, javascript:, //): o item é descartado, sem lançar
    if (typeof d.titulo !== "string" || d.titulo.trim() === "") throw new RangeError("item-menu:titulo-invalido");
    var a = el("a", { classe: "item-menu", href: d.href }, el("span", { classe: "item-menu-titulo", texto: d.titulo }), typeof d.dica === "string" && d.dica !== "" ? el("span", { classe: "item-menu-dica", texto: d.dica }) : null); // link-ok: rota que o app escreve no código, nunca texto do usuário (Dom.el recusa javascript:)
    return el("li", null, a);
  }

  raiz.ItemMenu = { montar: montar };
})(this);
