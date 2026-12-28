// Monta elementos só com textContent e atributos, nunca com HTML em texto (texto do usuário e do catálogo entra escapado).
// Uso: Dom.el("button", { type: "button", classe: "btn", texto: Idioma.t("chave"), onclick: fn }, filho1, filho2)
(function (raiz) {
  function el(tag, atributos) {
    var e = raiz.document.createElement(tag);
    var a = atributos || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v === undefined || v === null || v === false) return;
      if (k === "texto") e.textContent = v;
      else if (k === "classe") e.className = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
      else if (k === "srcdoc" || ((k === "href" || k === "src") && /^javascript:/i.test(String(v).replace(/[\u0000-\u0020]/g, "")))) return; // HTML e endereço executável nunca entram (texto do usuário vira atributo)
      else e.setAttribute(k, v === true ? "" : String(v));
    });
    for (var i = 2; i < arguments.length; i++) acrescentar(e, arguments[i]);
    return e;
  }
  function acrescentar(pai, filho) {
    if (filho === undefined || filho === null || filho === false) return;
    if (Array.isArray(filho)) { filho.forEach(function (f) { acrescentar(pai, f); }); return; }
    pai.appendChild(typeof filho === "string" || typeof filho === "number" ? raiz.document.createTextNode(String(filho)) : filho);
  }
  // Endereço que as peças aceitam como link: só #, /, ./ e https:// (nunca //, barra invertida, vazio, javascript:, data:, caracteres de controle).
  function endereco(h) { return typeof h === "string" && /^(?:#|\.\/|\/(?![\/\\])|https:\/\/)/.test(h) && !/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/.test(h); }
  raiz.Dom = { el: el, endereco: endereco };
})(this);
