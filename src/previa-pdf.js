// Prévia do PDF antes de salvar (0.11.0): uso, camadas e limites em docs/PREVIA-PDF.md.
(function (raiz, fabrica) {
  var X = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = X;
  else raiz.PreviaPdf = X;
})(this, function (raizPadrao) {
  var RESERVADOS = /^(con|prn|aux|nul|com[1-9\u00b9\u00b2\u00b3]|lpt[1-9\u00b9\u00b2\u00b3])(\..*)?$/i;
  var INVISIVEIS = /[\u0000-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u2028-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;
  var LIMITE = 60000, BYTES = 116;
  var UTF8 = new TextEncoder();

  function nomeSeguro(nome) {
    var s = typeof nome === "string" ? nome.normalize("NFC") : "", b = 0;
    s = s.replace(INVISIVEIS, "").replace(/[\\\/:*?"<>|]/g, "-").replace(/\s+/g, " ").trim();
    for (s = s.replace(/[.\s]+$/, ""); /\.pdf$/i.test(s);) s = s.slice(0, -4).replace(/[.\s]+$/, "");
    s = s.replace(/^[.\s-]+/, "");
    s = Array.from(s).filter(function (c) { b += UTF8.encode(c).length; return b <= BYTES; }).join("").replace(/[.\s]+$/, "") || "documento";
    return (RESERVADOS.test(s) ? "_" : "") + s + ".pdf";
  }

  function escolherCamada(nav, renderizador) {
    if (nav && nav.pdfViewerEnabled === true) return "iframe";
    return typeof renderizador === "function" ? "renderizador" : "fora";
  }

  function criar(raiz) {
    var renderizador = null, atual = null;
    function t(chave) { return raiz.Idioma.t(chave); }
    function el() { return raiz.Dom.el.apply(null, arguments); }
    function nada() {}
    function pdfOk(b) { return b instanceof raiz.Blob && b.size > 0; }
    function chamar(f, a, b) { try { return Promise.resolve(f(a, b)); } catch (e) { return Promise.reject(e); } }
    function comLimite(p, ms) {
      var h;
      return Promise.race([p, new Promise(function (_, rej) { h = raiz.setTimeout(rej, Math.min(ms > 0 ? ms : LIMITE, 2147483647), new Error("previa-pdf:tempo")); })]).finally(function () { raiz.clearTimeout(h); });
    }
    function erro(botao, chave) {
      var m = t(chave);
      if (raiz.AvisoPerto) raiz.AvisoPerto.avisar(botao, m, { tipo: "erro" });
      if (raiz.AvisoFalado) raiz.AvisoFalado.avisar(m, { urgente: true });
    }
    function usarRenderizador(fn) { renderizador = typeof fn === "function" ? fn : null; }

    function abrir(opcoes) {
      var o = opcoes || {};
      if (!pdfOk(o.blob)) return null;
      if (atual) atual.fechar();
      var doc = raiz.document, nav = raiz.navigator;
      var blob = o.blob.type === "application/pdf" ? o.blob : new raiz.Blob([o.blob], { type: "application/pdf" });
      var nome = nomeSeguro(o.nome);
      var url = raiz.URL.createObjectURL(blob);
      var encerrada = false;
      var volta = o.volta || doc.activeElement;

      var fechar = el("button", { type: "button", classe: "btn sm", id: "previa-pdf-fechar", texto: t("comum.fechar") });
      var quadro = el("div", { classe: "previa-pdf-quadro" });
      var salvar = el("a", { classe: "btn primario", id: "previa-pdf-salvar", href: url, download: nome, texto: t("previa-pdf.salvar") });   // link-ok: endereço do blob criado aqui, nunca texto de fora
      var acoes = el("div", { classe: "acoes previa-pdf-acoes" }, salvar);
      var dlg = el("dialog", { classe: "folha previa-pdf", id: "previa-pdf", "aria-labelledby": "previa-pdf-titulo" },
        el("div", { classe: "folha-topo" }, el("h2", { id: "previa-pdf-titulo", texto: t("previa-pdf.titulo") }), fechar),
        o.titulo ? el("p", { classe: "dica previa-pdf-nome", texto: String(o.titulo) }) : null,
        quadro, acoes);

      function encerrar() {
        if (encerrada) return;
        encerrada = true;
        if (atual && atual.dlg === dlg) atual = null;
        raiz.URL.revokeObjectURL(url);
        if (dlg.parentNode) dlg.parentNode.removeChild(dlg);
        if (volta && typeof volta.focus === "function" && volta.isConnected !== false) volta.focus();
      }
      function fecharAgora() { if (dlg.open) dlg.close(); encerrar(); }

      function semPrevia(falhou) {
        var tinha = quadro.contains(doc.activeElement);
        quadro.textContent = "";
        quadro.appendChild(el("p", { classe: "dica", id: "previa-pdf-fora", texto: t("previa-pdf.fora") }));
        quadro.dataset.camada = "fora";
        salvar.after(el("a", { classe: "btn", id: "previa-pdf-ver", href: url, target: "_blank", rel: "noopener", texto: t("previa-pdf.ver") }));   // link-ok: endereço do blob criado aqui, nunca texto de fora
        if (tinha) salvar.focus();
        if (falhou && raiz.AvisoFalado) raiz.AvisoFalado.avisar(t("previa-pdf.fora"));
      }
      var camada = escolherCamada(nav, renderizador);
      quadro.dataset.camada = camada;
      if (camada === "iframe") {
        quadro.appendChild(el("iframe", { classe: "previa-pdf-iframe", id: "previa-pdf-iframe", src: url, title: String(o.titulo || nome) }));
      } else if (camada === "renderizador") {
        var paginas = el("div", { classe: "previa-pdf-paginas", role: "region", "aria-label": String(o.titulo || nome), tabindex: "0" });
        quadro.appendChild(paginas);
        comLimite(chamar(renderizador, blob, paginas), o.limite).then(function () { if (!paginas.childNodes.length) throw new Error("previa-pdf:vazio"); })
          .catch(function () { if (!encerrada) semPrevia(true); });
      } else semPrevia();

      if (nav && typeof nav.canShare === "function" && typeof raiz.File === "function") {
        var arquivo = null, pode = false;
        try { arquivo = new raiz.File([blob], nome, { type: "application/pdf" }); pode = nav.canShare({ files: [arquivo] }) === true; } catch (e) { pode = false; }
        if (pode) {
          var comp = el("button", { type: "button", classe: "btn", id: "previa-pdf-compartilhar", texto: t("previa-pdf.compartilhar"), onclick: function () {
            chamar(o.compartilhar || function () { return nav.share({ files: [arquivo], title: String(o.titulo || nome) }); }, blob, nome).catch(function (e) {
              if (!e || e.name !== "AbortError") erro(comp, "previa-pdf.erro-compartilhar");   // texto-tecnico: nome do erro de cancelamento do navegador
            });
          } });
          acoes.appendChild(comp);
        }
      }

      salvar.addEventListener("click", function () { if (o.aoSalvar) chamar(o.aoSalvar, blob, nome).catch(nada); });
      fechar.addEventListener("click", fecharAgora);
      dlg.addEventListener("close", encerrar);
      dlg.addEventListener("keydown", function (ev) {
        if (ev.key !== "Tab") return;   // texto-tecnico: nome da tecla Tab do evento
        var itens = Array.prototype.filter.call(dlg.querySelectorAll("a[href], button:not([disabled]), [tabindex=\"0\"]"), function (x) { return !x.hidden; });
        if (!itens.length) return;
        var primeiro = itens[0], ultimo = itens[itens.length - 1];
        if (ev.shiftKey && (doc.activeElement === primeiro || doc.activeElement === dlg)) { ev.preventDefault(); ultimo.focus(); }
        else if (!ev.shiftKey && doc.activeElement === ultimo) { ev.preventDefault(); primeiro.focus(); }
      });

      doc.body.appendChild(dlg);
      if (raiz.Janela) { raiz.Janela.ligar(dlg); raiz.Janela.abrir(dlg); }
      else dlg.showModal();
      salvar.focus();
      atual = { dlg: dlg, fechar: fecharAgora };
      return dlg;
    }

    var gerando = new WeakSet();
    function gerarEPrevia(botao, gerar, opcoes) {
      if (gerando.has(botao)) return Promise.resolve(null);
      gerando.add(botao);
      var o = opcoes || {}, doc = raiz.document, nos = [].slice.call(botao.childNodes), antes = botao.getAttribute("aria-disabled"), aviso = botao.nextElementSibling;
      if (aviso && aviso.classList.contains("aviso-perto")) aviso.hidden = true;
      botao.setAttribute("aria-disabled", "true");
      botao.setAttribute("aria-busy", "true");
      botao.textContent = t("previa-pdf.gerando");
      function soltar() {
        if (!gerando.delete(botao)) return;
        botao.removeAttribute("aria-busy");
        if (antes === null) botao.removeAttribute("aria-disabled"); else botao.setAttribute("aria-disabled", antes);
        botao.textContent = "";
        nos.forEach(function (n) { botao.appendChild(n); });
      }
      function vivo() { return botao.isConnected && (!botao.getClientRects || botao.getClientRects().length > 0); }
      return comLimite(chamar(gerar), o.limite).then(function (blob) {
        if (!pdfOk(blob)) throw new TypeError("previa-pdf:sem-blob");
        soltar();
        return vivo() ? abrir(Object.assign({}, o, { blob: blob, volta: botao })) : null;
      }).catch(function () {
        soltar();
        if (!vivo()) return null;
        if (!doc.activeElement || doc.activeElement === doc.body) botao.focus();
        erro(botao, "previa-pdf.erro");
        return null;
      });
    }

    return { abrir: abrir, gerarEPrevia: gerarEPrevia, usarRenderizador: usarRenderizador, criar: criar, nomeSeguro: nomeSeguro, escolherCamada: escolherCamada, aberta: function () { return !!atual; } };
  }

  return criar(raizPadrao);
});
