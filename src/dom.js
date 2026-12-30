// Monta elementos só com textContent e atributos, nunca com HTML em texto (texto do usuário e do catálogo entra escapado).
// Uso: Dom.el("button", { type: "button", classe: "btn", texto: Idioma.t("chave"), onclick: fn }, filho1, filho2)
(function (raiz) {
  var URL_ATTR = /^(href|src|srcset|action|formaction|poster|data|ping|background|cite|longdesc|xlink:href)$/i;
  // Nos atributos de endereço entram os do app (#, /, ./, https://), mailto:, tel: e blob: (arquivo que o app mesmo criou).
  function enderecoDeAtributo(v) { return endereco(v) || (/^(?:mailto:|tel:|blob:)/.test(v) && !/[\u0000-\u0020\u007f-\u009f\u2028\u2029\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/.test(v)); }
  function el(tag, atributos) {
    var e = raiz.document.createElement(tag);
    var a = atributos || {};
    Object.keys(a).forEach(function (k) {
      var v = a[k];
      if (v === undefined || v === null || v === false) return;
      if (k === "texto") e.textContent = v;
      else if (k === "classe") e.className = v;
      else if (k.slice(0, 2) === "on") e.addEventListener(k.slice(2), v);
      else if (k === "srcdoc" || (URL_ATTR.test(k) && !enderecoDeAtributo(String(v)))) return; // HTML e endereço fora da lista (javascript:, data:, vbscript:...) nunca entram (texto do usuário vira atributo)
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
  // Endereço que as peças aceitam como link: só #, /, ./ e https:// (nunca //, barra invertida, vazio, javascript:, data:, caracteres de controle e invisíveis).
  function endereco(h) { return typeof h === "string" && /^(?:#|\.\/|\/(?![\/\\])|https:\/\/)/.test(h) && !/[\u0000-\u001f\u007f-\u009f\u2028\u2029\u200b-\u200f\u202a-\u202e\u2060-\u2064\ufeff]/.test(h); }
  raiz.Dom = { el: el, endereco: endereco };
})(this);
