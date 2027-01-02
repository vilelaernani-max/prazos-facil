// Cartão "Assinar pela Google Play" da tela Plano (T-8, CA-16 e CA-17), peça sob demanda que só o Android baixa (src/app.js), junto de src/plano.js.
// Só desenha: a regra mora em src/plano.js. Todo texto entra por textContent. O preço mostrado é o que a Play devolveu, nunca um valor escrito aqui.
(function (raiz, fabrica) {
  raiz.TelaPlano = fabrica(raiz);
  (raiz.PECAS = raiz.PECAS || {})["src/tela-plano.js"] = "0.1.1";   // peça sob demanda: versão e registro no fim (src/app.js confere)
})(this, function (raiz) {
  var t = raiz.Idioma.t, el = raiz.Dom.el, P = raiz.Plano;
  var ultima = null, vez = 0;   // ultima: { texto, erro }, a frase fica quando a tela se refaz por causa da mudança de plano; vez: cada visita à tela Plano, a resposta de uma visita antiga não fala na nova

  function dataTela(iso) { return raiz.Formatos.data(new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))); }

  function montar() {
    var corpo = el("div", { id: "plano-corpo" });
    var status = el("p", { classe: "dica", id: "plano-status", role: "status", "aria-live": "polite" });
    var no = el("section", { classe: "card", id: "cartao-plano", "aria-labelledby": "t-plano-android" }, el("h2", { id: "t-plano-android", texto: t("plano.android-titulo") }), corpo, status);
    var saiu = false, minha = vez;

    function dizer(texto, erro) {
      if (minha !== vez) return;
      ultima = texto ? { texto: texto, erro: !!erro } : null;
      status.textContent = texto || "";
      status.className = erro && texto ? "banner bad" : "dica";
      status.setAttribute("role", erro ? "alert" : "status");
      if (erro && texto) status.scrollIntoView({ block: "center" });   // o erro fica junto dos botões, entre o cabeçalho e a barra fixa
    }
    function botao(rotulo, classe, id, aoClicar) { var b = el("button", { type: "button", classe: "btn " + classe, id: id, texto: rotulo, onclick: aoClicar }); corpo.appendChild(el("div", { classe: "acoes" }, b)); return b; }
    function travar(sim) { Array.prototype.forEach.call(corpo.querySelectorAll("button"), function (b) { b.disabled = sim; }); }

    function desenhar() {
      if (saiu) return;
      var s = P.estado(), precos = P.precos();
      corpo.textContent = "";
      if (s.relogioSuspeito) corpo.appendChild(el("p", { classe: "banner warn", id: "plano-relogio", texto: t("plano.relogio") }));
      if (s.atualizarApp) corpo.appendChild(el("p", { classe: "banner warn", id: "plano-atualizar", texto: t("plano.atualizar-app") }));
      if (s.plano === "pago") {
        var acabou = !!s.ate && s.ate < s.ref;   // o período pago terminou e a renovação ainda não foi conferida (folga de 3 dias)
        corpo.appendChild(el("p", { classe: "plano-linha", id: "plano-estado", texto: s.ate && !acabou ? t("plano.ativo-ate", { data: dataTela(s.ate) }) : t("plano.ativo") }));
        if (s.estado === "carencia") corpo.appendChild(el("p", { classe: "dica", id: "plano-carencia", texto: t("plano.carencia") }));
        if (s.precisaConectar) corpo.appendChild(el("p", { classe: "dica", id: "plano-conectar", texto: acabou ? t("plano.conectar-periodo", { data: dataTela(s.ate) }) : t("plano.conectar") }));
        botao(t("plano.gerenciar"), "primario", "plano-gerenciar", function () { P.gerenciar().then(function (ok) { if (!saiu && !ok) dizer(t("plano.abra-play"), false); }); });
        corpo.appendChild(el("p", { classe: "dica", id: "plano-renova-pago", texto: t("plano.renova-pago") }));   // quem já assina pode ter cancelado na Play: o app não sabe, então não afirma que renova
        if (s.precisaConectar) botao(t("plano.conferir"), "", "plano-conferir", conferir);
        return;
      }
      if (P.pendente()) corpo.appendChild(el("p", { classe: "plano-linha", id: "plano-pendente", texto: t("plano.pendente") }));
      corpo.appendChild(el("p", { classe: "plano-linha", id: "plano-precos", texto: P.frasePrecos(precos) }));
      if (precos.mensal || precos.anual) {
        if (precos.mensal) botao(t("plano.assinar-mensal", { preco: precos.mensal.texto }), "primario", "plano-assinar-mensal", function () { assinar("mensal"); });
        if (precos.anual) botao(t("plano.assinar-anual", { preco: precos.anual.texto }), precos.mensal ? "" : "primario", "plano-assinar-anual", function () { assinar("anual"); });
        if (precos.mensal && precos.mensal.depois) corpo.appendChild(el("p", { classe: "dica", id: "plano-depois-mensal", texto: t("plano.depois-mensal", { depois: precos.mensal.depois }) }));
        if (precos.anual && precos.anual.depois) corpo.appendChild(el("p", { classe: "dica", id: "plano-depois-anual", texto: t("plano.depois-anual", { depois: precos.anual.depois }) }));
        var eco = P.economiaAnual(precos);
        if (eco) corpo.appendChild(el("p", { classe: "dica", id: "plano-economia", texto: eco }));
        corpo.appendChild(el("p", { classe: "dica", id: "plano-renova", texto: t("plano.renova") }));
      } else {
        corpo.appendChild(el("p", { classe: "dica", id: "plano-sem-preco-play", texto: t("plano.sem-preco-play") }));
        botao(t("plano.tentar"), "primario", "plano-conferir", conferir);
      }
      botao(t("plano.restaurar"), "", "plano-restaurar", restaurar);
      if (raiz.Telas && raiz.Telas.limiteDoPlano) raiz.Telas.limiteDoPlano().then(function (l) {
        if (saiu || P.estado().plano === "pago" || l.limite === null || l.itens <= l.limite) return;
        corpo.appendChild(el("p", { classe: "dica", id: "plano-acima", texto: t("plano.acima", { n: l.itens, max: l.limite }) }));   // CA-17: o que passa de 5 segue visível e editável
      });
    }
    function conferir() {
      travar(true); dizer(t("plano.conferindo"));
      P.conferir().then(function (r) { if (saiu) return; desenhar(); dizer(r.ok ? "" : t("plano.sem-play-agora"), !r.ok); });
    }
    function assinar(qual) {
      travar(true); dizer(t("plano.abrindo"));
      P.assinar(qual).then(function (r) {
        if (saiu) return;
        desenhar();
        if (r.resultado === "aprovada") dizer(t("plano.assinatura-ativa"));
        else if (r.resultado === "erro") dizer(r.mensagem, true);
        else dizer("");   // pendente (a frase fica na tela), cancelou ou a folha da Play está aberta: sem erro
      });
    }
    function restaurar() {
      travar(true); dizer(t("plano.procurando"));
      P.restaurar().then(function (r) { if (saiu) return; desenhar(); if (r.achou) dizer(t("plano.achada")); else dizer(r.mensagem, !!r.erro); });
    }
    desenhar();
    if (ultima) dizer(ultima.texto, ultima.erro);
    var parar = P.ouvir(function () { if (!no.isConnected) { saiu = true; parar(); return; } desenhar(); });
    // Sem internet a Play pode não responder: o cartão não espera; a resposta, se vier, o redesenha (P.ouvir).
    P.conferir();
    return no;
  }
  return { montar: montar, esquecer: function () { vez++; ultima = null; } };
});
