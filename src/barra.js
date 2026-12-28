// Barra fixa de ação: botão primário (ex.: Salvar) sempre visível na base da tela, com respiro para a área segura.
// O corpo da página ganha padding-bottom igual à altura REAL da barra (medida), então nada fica escondido atrás dela,
// nem quando o rótulo do botão quebra em várias linhas.
// Uso: var barra = Barra.montar({ rotulo: "Salvar", form: "form-item" });  // botão type=submit do formulário
//      var barra = Barra.montar({ rotulo: "Exportar", aoClicar: fn });     // botão comum
(function (raiz, fabrica) {
  raiz.Barra = fabrica(raiz);
})(this, function (raiz) {
  var doc = raiz.document;
  var t = raiz.Idioma.t;

  function montar(opcoes) {
    opcoes = opcoes || {};
    var barra = doc.createElement("div");
    barra.className = "barra-fixa";
    barra.setAttribute("role", "region");   // acessibilidade 36: o botão da barra fica dentro de uma região que o leitor de tela lista
    barra.setAttribute("aria-label", opcoes.nome || t("barra.nome"));
    var miolo = doc.createElement("div");
    miolo.className = "barra-miolo";
    barra.appendChild(miolo);

    var botao = doc.createElement("button");
    botao.className = "btn primario";
    botao.id = opcoes.id || "barra-acao";
    botao.textContent = opcoes.rotulo || t("barra.salvar");
    if (opcoes.form) { botao.type = "submit"; botao.setAttribute("form", opcoes.form); }
    else { botao.type = "button"; }
    if (typeof opcoes.aoClicar === "function") botao.addEventListener("click", opcoes.aoClicar);
    miolo.appendChild(botao);

    // Botões extras (ex.: Cancelar) ficam antes do primário.
    (opcoes.extras || []).forEach(function (x) {
      var b = doc.createElement("button");
      b.type = "button";
      b.className = "btn";
      b.textContent = x.rotulo;
      if (x.id) b.id = x.id;
      if (typeof x.aoClicar === "function") b.addEventListener("click", x.aoClicar);
      miolo.insertBefore(b, botao);
    });

    doc.body.appendChild(barra);
    doc.body.classList.add("com-barra");

    function medir() {
      var h = Math.ceil(barra.getBoundingClientRect().height);
      // Barra estática (tela baixa) não cobre nada: o padding vira 0 pelo CSS.
      doc.documentElement.style.setProperty("--barra-h", h + "px");
    }
    var obs = null;
    if (typeof raiz.ResizeObserver === "function") { obs = new raiz.ResizeObserver(medir); obs.observe(barra); }
    raiz.addEventListener("resize", medir);
    medir();

    return {
      elemento: barra,
      botao: botao,
      rotular: function (texto) { botao.textContent = texto; medir(); },
      desabilitar: function (sim) { botao.disabled = !!sim; },
      destruir: function () {
        if (obs) obs.disconnect();
        raiz.removeEventListener("resize", medir);
        barra.remove();
        doc.body.classList.remove("com-barra");
        doc.documentElement.style.removeProperty("--barra-h");
      }
    };
  }

  return { montar: montar };
});
