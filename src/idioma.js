// Idioma: escolhe o idioma pelo aparelho, entrega os textos (Idioma.t) e preenche o HTML (Idioma.aplicar).
// Catálogos em src/idiomas/<idioma>.js; só catálogo completo e igual ao pt-BR em chaves, tipos e {marcadores} entra em uso, o resto fica em pt-BR.
// O idioma é escolhido uma vez, ao carregar. Carregar este arquivo no <head>, depois dos catálogos e antes de todo o resto.
// Uso: Idioma.t("backup.exportado")  ·  Idioma.t("backup.recusado", { erro: "..." })  ·  Idioma.t("itens.contagem", { n: 3 })
// A parte pura (escolher, criar) também roda no Node para teste. Documentação: docs/IDIOMAS.md.
(function (raiz, fabrica) {
  var node = typeof module === "object" && module.exports;
  var catalogos = node
    ? { "pt-BR": require("./idiomas/pt-BR.js"), en: require("./idiomas/en.js"), es: require("./idiomas/es.js") }
    : raiz.Idiomas || {};
  var I = fabrica(catalogos, raiz.navigator);
  if (node) module.exports = I;
  else raiz.Idioma = I;
})(this, function (reais, nav) {
  var RESERVA = "pt-BR";
  var ATRIBUTOS = ["aria-label", "placeholder", "title", "alt", "aria-description", "aria-placeholder", "aria-roledescription", "aria-valuetext"];

  function tem(o, k) { return Object.prototype.hasOwnProperty.call(o, k); }

  function marcadores(texto) { return texto.match(/\{[a-z][a-zA-Z0-9]*\}/g) || []; }
  function formas(v) { return typeof v === "string" ? [v] : Object.keys(v).map(function (f) { return v[f]; }); }
  function conjunto(lista) { return lista.filter(function (m, i) { return lista.indexOf(m) === i; }).sort().join(); }

  // Completo = tem chaves e todo valor é texto não vazio (ou plural com `other`). Com a referência (o pt-BR) confere também:
  // as mesmas chaves, o mesmo tipo em cada chave e só {marcadores} que existem nela (os mesmos, quando não é plural).
  function completo(catalogo, referencia) {
    if (catalogo === null || typeof catalogo !== "object") return false;
    var chaves = Object.keys(catalogo);
    if (chaves.length === 0) return false;
    var base = referencia && typeof referencia === "object" ? referencia : null;
    if (base && (Object.keys(base).length !== chaves.length || !chaves.every(function (k) { return tem(base, k); }))) return false;
    return chaves.every(function (k) {
      var v = catalogo[k];
      var plural = v !== null && typeof v === "object" && !Array.isArray(v);
      if (typeof v !== "string" && !plural) return false;
      if (plural && (Object.keys(v).length === 0 || typeof v.other !== "string")) return false;
      if (!formas(v).every(function (s) { return typeof s === "string" && s !== ""; })) return false;
      if (!base) return true;
      var r = base[k];
      if ((typeof r === "string") === plural) return false;
      var permitidos = conjunto(formas(r).reduce(function (a, s) { return a.concat(marcadores(s)); }, []));
      var usados = formas(v).reduce(function (a, s) { return a.concat(marcadores(s)); }, []);
      if (plural) return usados.every(function (m) { return ("," + permitidos + ",").indexOf("," + m + ",") !== -1; });
      return conjunto(usados) === permitidos;
    });
  }

  // Primeiro preferido com catálogo pronto: casa o código inteiro (en-GB) e depois só a língua (en-US -> en, pt-PT -> pt-BR).
  function escolher(preferidos, catalogos) {
    var base = catalogos[RESERVA];
    var prontos = !base ? [] : Object.keys(catalogos).filter(function (c) { return completo(catalogos[c], base); });
    var lista = preferidos && typeof preferidos.length === "number" && typeof preferidos !== "string" ? Array.prototype.slice.call(preferidos) : [];
    for (var i = 0; i < lista.length; i++) {
      if (typeof lista[i] !== "string") continue;
      var alvo = lista[i].toLowerCase();
      var lingua = alvo.split("-")[0];
      var achado = prontos.filter(function (c) { return c.toLowerCase() === alvo; })[0] ||
        prontos.filter(function (c) { return c.toLowerCase().split("-")[0] === lingua; })[0];
      if (achado) return achado;
    }
    return RESERVA;
  }

  function criar(catalogos, preferidos) {
    var codigo = escolher(preferidos, catalogos);

    // Idioma em uso, depois pt-BR.
    function achar(chave) {
      var ordem = codigo === RESERVA ? [RESERVA] : [codigo, RESERVA];
      for (var i = 0; i < ordem.length; i++) {
        var c = catalogos[ordem[i]];
        if (c && tem(c, chave) && c[chave] !== "") return { valor: c[chave], loc: ordem[i] };
      }
      return null;
    }

    // Forma exata ("0", "1") vence; depois a regra do Intl (one, few...); depois other.
    function forma(formas, loc, chave, valores) {
      if (!valores || typeof valores.n !== "number") throw new Error("idioma:sem-n:" + chave);
      var exata = String(valores.n);
      if (tem(formas, exata)) return formas[exata];
      var regra = new Intl.PluralRules(loc).select(valores.n);
      return tem(formas, regra) ? formas[regra] : formas.other;
    }

    // Uma passada só: o valor entra como texto e nunca é lido de novo (nem como chave, nem como {nome}).
    function interpolar(texto, valores, chave) {
      return texto.replace(/\{([a-z][a-zA-Z0-9]*)\}/g, function (_, nome) {
        if (!valores || !tem(valores, nome)) throw new Error("idioma:sem-valor:" + nome + ":" + chave);
        return String(valores[nome]);
      });
    }

    function t(chave, valores) {
      var a = achar(chave);
      if (!a) return chave;
      var texto = typeof a.valor === "object" ? forma(a.valor, a.loc, chave, valores) : a.valor;
      return interpolar(texto, valores, chave);
    }

    // Chave que não existe em nenhum catálogo deixa o texto que já está no HTML (nunca troca texto bom por chave crua).
    function aplicar(doc) {
      doc.documentElement.setAttribute("lang", codigo);
      var els = doc.querySelectorAll("[data-t]");
      for (var i = 0; i < els.length; i++) if (achar(els[i].getAttribute("data-t"))) els[i].textContent = t(els[i].getAttribute("data-t"));
      ATRIBUTOS.forEach(function (attr) {
        var com = doc.querySelectorAll("[data-t-" + attr + "]");
        for (var j = 0; j < com.length; j++) if (achar(com[j].getAttribute("data-t-" + attr))) com[j].setAttribute(attr, t(com[j].getAttribute("data-t-" + attr)));
      });
    }

    return { t: t, tem: function (chave) { return achar(chave) !== null; }, aplicar: aplicar, atual: function () { return codigo; }, localidade: function () { return codigo; } };
  }

  var preferidos = nav ? (nav.languages && nav.languages.length ? nav.languages : [nav.language]) : [];
  var padrao = criar(reais, preferidos);
  padrao.criar = criar;
  padrao.escolher = escolher;
  padrao.completo = completo;
  padrao.catalogos = reais;
  return padrao;
});
