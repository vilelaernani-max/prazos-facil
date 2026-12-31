// Comece por aqui: lista numerada de passos de primeiros passos, cada um com "Feito" quando pronto e links para a tela certa. Some quando todos estão feitos.
// Uso: var c = ComecePorAqui.montar({ id: "inicio", passos: [{ titulo, texto, feito: true, links: [{ href: "#/planos", texto: "Cadastrar planos" }] }] }); pai.prepend(c.elemento); c.atualizar(passosNovos);
// Os passos de cada perfil são decididos por quem chama (a função só recebe a lista). Texto por textContent; textos fixos pelo catálogo; só feito === true vale; link `javascript:` não vira link.
(function (raiz) {
  var t = raiz.Idioma.t;
  var el = raiz.Dom.el;

  function cheio(v) { return typeof v === "string" && v.trim() !== ""; }

  function normalizar(passos) {
    var r = [];
    (Array.isArray(passos) ? passos : []).forEach(function (p) {
      if (!p || typeof p !== "object" || !cheio(p.titulo)) return;
      var links = [];
      (Array.isArray(p.links) ? p.links : []).forEach(function (l) { if (l && typeof l.href === "string" && cheio(l.texto) && raiz.Dom.endereco(l.href)) links.push({ href: l.href, texto: l.texto }); }); // link-ok: só #, /, ./ e https:// (Dom.endereco)
      r.push({ titulo: p.titulo, texto: typeof p.texto === "string" ? p.texto : "", feito: p.feito === true, links: links });
    });
    return r;
  }

  function montar(d) {
    var id = d && d.id;
    if (typeof id !== "string" || !/^[a-z0-9-]{1,40}$/.test(id)) throw new RangeError("comece-por-aqui:id-invalido");
    var titulo = el("h2", { id: "comece-t-" + id, classe: "comece-titulo", tabindex: "-1", texto: t("comece.titulo") });
    var progresso = el("p", { classe: "dica comece-progresso" });
    var ol = el("ol", { classe: "lista comece-lista" });
    var s = el("section", { classe: "comece", "aria-labelledby": "comece-t-" + id }, titulo, progresso, ol);
    var atual = null, ancoras = [];   // ancoras: cada link com a chave do passo (título e texto) e a posição dele no passo

    function atualizar(passos) {
      var lista = normalizar(passos), assinatura = JSON.stringify(lista);
      if (assinatura === atual) return;   // mesma lista: o DOM (e o foco) ficam como estão
      atual = assinatura;
      var ativo = ancoras.filter(function (x) { return x.a === raiz.document.activeElement; })[0];
      ol.textContent = "";
      ancoras = [];
      lista.forEach(function (p) {
        var chave = p.titulo + "\u0000" + p.texto;
        var botoes = p.links.map(function (l, i) { var a = el("a", { classe: "btn sm", href: l.href, texto: l.texto }); ancoras.push({ a: a, chave: chave, i: i }); return a; }); // link-ok: só #, /, ./ e https:// (Dom.endereco)
        ol.appendChild(el("li", { classe: "item comece-passo" },
          el("div", { classe: "comece-passo-topo" }, el("p", { classe: "comece-passo-titulo", texto: p.titulo }), p.feito ? el("span", { classe: "selo accent", texto: t("comece.feito") }) : null),
          p.texto ? el("p", { classe: "dica", texto: p.texto }) : null,
          botoes.length ? el("div", { classe: "acoes" }, botoes) : null));
      });
      var feitos = lista.filter(function (p) { return p.feito; }).length;
      progresso.textContent = t("comece.progresso", { feitos: feitos, total: lista.length });
      s.hidden = lista.length === 0 || feitos === lista.length;
      if (!ativo) return;
      // O foco acompanha o link pela chave do passo (não pela posição); se o passo some, vai para o título da peça, ou para o h1 quando a peça some.
      var novo = ancoras.filter(function (x) { return x.chave === ativo.chave && x.i === ativo.i; })[0] || ancoras.filter(function (x) { return x.chave === ativo.chave; })[0];
      var h1 = raiz.document.querySelector("h1");
      var alvo = s.hidden ? h1 : novo ? novo.a : titulo;
      if (alvo) { if (alvo === h1) h1.tabIndex = -1; alvo.focus(); }
    }
    atualizar(d.passos);
    return { elemento: s, atualizar: atualizar };
  }

  raiz.ComecePorAqui = { montar: montar };
})(this);
