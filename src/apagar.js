// Apagar em dois passos, na própria página (sem confirm() nativo):
//   "Apagar" -> aviso ao lado com O QUE será apagado + atalho para exportar backup antes -> "Apagar de vez".
// Para "apagar tudo", o aviso pede digitar APAGAR (comparação literal ===, sem aparar nem ignorar maiúsculas).
// Erro de disco cheio (ou outro) aparece no aviso e nada é apagado. Toque duplo não apaga duas vezes.
// Uso:
//   Apagar.ligar({
//     botao: elementoBotao,                 // o botão "Apagar"
//     descrever: function () { return Promise.resolve("Vai apagar o item X."); },  // texto do que será apagado (pode rejeitar)
//     apagar: function () { return Armazenamento.apagarItem(id, { esperado: n }); },
//     aoApagar: function (resultado) { /* atualizar a tela */ },
//     exportar: function () { /* exporta o backup */ },   // opcional: mostra o atalho
//     exigir: Idioma.t("apagar.palavra")                 // opcional: só habilita "Apagar de vez" com esse texto exato
//     rotulo: "Gerar agora", neutro: true               // opcional: confirmação que não apaga (com a prévia de src/previa.js em `descrever`); o botão leva o rótulo e não fica em perigo
//   });
(function (raiz, fabrica) {
  var A = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = A;
  else raiz.Apagar = A;
})(this, function (raiz) {
  // Literal: espaço nas pontas, minúscula, espaço Unicode, ZWSP e U+00AD não valem.
  function textoConfere(digitado, exigido) { return typeof digitado === "string" && digitado === exigido; }

  var A = { textoConfere: textoConfere };
  var doc = raiz.document;
  if (!doc) return A;
  var t = raiz.Idioma.t;
  var contador = 0;

  function el(tag, classe, texto) {
    var e = doc.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  A.ligar = function (o) {
    var botao = o.botao;
    var local = o.local || botao.parentNode; // o aviso entra logo depois deste elemento
    var aberto = null;
    contador++;
    var n = contador;

    function fechar() {
      if (aberto) { aberto.remove(); aberto = null; }
      botao.disabled = false;
    }

    function abrirAviso(texto, ehErro) {
      if (aberto) aberto.remove();
      var aviso = el("div", "banner " + (ehErro ? "bad" : "warn"));
      aviso.setAttribute("role", "alert");
      aviso.setAttribute("data-tela", "");
      aviso.tabIndex = -1;
      aviso.id = "apagar-aviso-" + n;
      var p = el("p", "", texto);
      p.id = "apagar-texto-" + n;
      aviso.appendChild(p);
      aberto = aviso;
      local.parentNode.insertBefore(aviso, local.nextSibling);
      return aviso;
    }

    botao.addEventListener("click", function () {
      if (aberto) return;
      botao.disabled = true;
      Promise.resolve().then(o.descrever).then(function (texto) {
        var aviso = abrirAviso(texto, false);
        var campo = null;
        if (o.exigir) {
          var c = el("div", "campo");
          var rot = el("label", "rotulo", t("apagar.digite", { palavra: o.exigir }));
          campo = el("input");
          campo.type = "text"; campo.id = "apagar-digitar-" + n; campo.autocomplete = "off"; campo.spellcheck = false;
          campo.setAttribute("autocapitalize", "off"); campo.setAttribute("autocorrect", "off");
          rot.setAttribute("for", campo.id);
          c.appendChild(rot); c.appendChild(campo);
          aviso.appendChild(c);
        }
        var erro = el("p", "erro", "");
        erro.id = "apagar-erro-" + n;
        erro.setAttribute("role", "alert");
        aviso.appendChild(erro);
        var acoes = el("div", "acoes");
        if (o.exportar) {
          var exp = el("button", "btn sm", t("backup.exportar"));
          exp.type = "button"; exp.id = "apagar-exportar-" + n;
          exp.addEventListener("click", o.exportar);
          acoes.appendChild(exp);
        }
        var cancelar = el("button", "btn primario", t("comum.cancelar"));
        cancelar.type = "button"; cancelar.id = "apagar-cancelar-" + n;
        var vez = el("button", o.neutro ? "btn" : "btn perigo", o.rotulo || t("apagar.de-vez"));
        vez.type = "button"; vez.id = "apagar-de-vez-" + n;
        acoes.appendChild(cancelar); acoes.appendChild(vez);
        aviso.appendChild(acoes);

        var andamento = false;
        function conferir() { vez.disabled = andamento || (!!campo && !textoConfere(campo.value, o.exigir)); }
        conferir();
        if (campo) campo.addEventListener("input", conferir);
        cancelar.addEventListener("click", function () { if (andamento) return; fechar(); botao.focus(); });
        aviso.addEventListener("keydown", function (ev) { if (ev.key === "Escape") cancelar.click(); });
        vez.addEventListener("click", function () {
          if (andamento) return; // toque duplo: o segundo toque não apaga de novo
          if (campo && !textoConfere(campo.value, o.exigir)) return;
          andamento = true; conferir(); cancelar.disabled = true;
          Promise.resolve().then(o.apagar).then(function (r) {
            fechar();
            if (o.neutro) botao.focus();   // confirmação que não apaga: o foco volta a quem abriu a pergunta
            if (o.aoApagar) o.aoApagar(r);
          }, function (e) {
            andamento = false; cancelar.disabled = false; conferir();
            erro.textContent = e && e.message ? e.message : t("apagar.erro");
            aviso.scrollIntoView({ block: "center" });
            (campo || cancelar).focus({ preventScroll: true });
            if (e && e.mudouEmOutraAba) { vez.disabled = true; }
          });
        });
        aviso.scrollIntoView({ block: "center" });
        (campo || cancelar).focus({ preventScroll: true });
      }, function (e) {
        var aviso = abrirAviso(e && e.message ? e.message : t("apagar.erro-preparar"), true);
        var f = el("button", "btn primario", t("comum.fechar"));
        f.type = "button";
        f.addEventListener("click", function () { fechar(); botao.focus(); });
        var acoes = el("div", "acoes");
        acoes.appendChild(f);
        aviso.appendChild(acoes);
        aviso.scrollIntoView({ block: "center" });
        f.focus({ preventScroll: true });
      });
    });

    return { fechar: fechar, aberto: function () { return !!aberto; } };
  };

  return A;
});
