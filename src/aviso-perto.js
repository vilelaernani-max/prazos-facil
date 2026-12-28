// A resposta aparece onde a pessoa tocou (acessibilidade 74), à vista de quem usa lupa: AvisoPerto.avisar(botao, texto, { tipo: "erro", dura: 8000 }). aria-hidden (quem fala é src/aviso-falado.js).
// O ok some em `dura` (relógio parado com foco, mouse e app em segundo plano) ou quando se mexe no formulário; o erro fica até a próxima tentativa. Lógica da nota tests/apoio/acessibilidade/acessibilidade-74.js.
(function (raiz) {
  function avisar(botao, texto, opcoes) {
    var doc = botao.ownerDocument, win = doc.defaultView;
    var tipo = opcoes && opcoes.tipo === "erro" ? "erro" : "ok";
    var dura = opcoes && typeof opcoes.dura === "number" && isFinite(opcoes.dura) && opcoes.dura > 0 ? opcoes.dura : 8000;   // número finito maior que 0; o resto vira o padrão
    var agora = function () { return win.performance.now(); };   // relógio que não anda para trás nem pula com o ajuste de hora do aparelho
    var aviso = botao.nextElementSibling;
    if (!aviso || !aviso.classList.contains("aviso-perto")) {
      aviso = doc.createElement("span");
      aviso.className = "aviso-perto";
      aviso.setAttribute("aria-hidden", "true");
      botao.insertAdjacentElement("afterend", aviso);
    }
    var r = aviso._perto || (aviso._perto = { relogio: 0, resta: 0, desde: 0, pausas: new Set() });
    win.clearTimeout(r.relogio);
    aviso.dataset.tipo = tipo;
    aviso.textContent = (tipo === "erro" ? "\u26A0 " : "\u2713 ") + String(texto === undefined || texto === null ? "" : texto);   // texto-tecnico: o texto já vem traduzido de quem chama
    aviso.hidden = false;
    r.esconder = function () { aviso.hidden = true; };
    r.correr = function () { if (r.pausas.size || tipo === "erro") return; r.desde = agora(); r.relogio = win.setTimeout(r.esconder, r.resta); };
    r.pausar = function (m) { r.pausas.add(m); win.clearTimeout(r.relogio); if (r.desde) r.resta -= agora() - r.desde; r.desde = 0; };
    r.soltar = function (m) { if (r.pausas.delete(m)) r.correr(); };
    r.resta = dura; r.desde = 0;
    if (!r.ligado) {
      r.ligado = true;
      [botao, aviso].forEach(function (el) {
        var m = (el === botao ? "mb" : "ma");
        el.addEventListener("pointerenter", function () { r.pausar(m); });
        el.addEventListener("pointerleave", function () { r.soltar(m); });
      });
      botao.addEventListener("focus", function () { r.pausar("foco"); });
      botao.addEventListener("blur", function () { r.soltar("foco"); });
      doc.addEventListener("visibilitychange", function () { if (doc.hidden) r.pausar("fundo"); else r.soltar("fundo"); });
      var form = botao.form || botao.closest("form");
      if (form) form.addEventListener("input", function () { if (aviso.dataset.tipo === "ok") r.esconder(); });
    }
    if (doc.activeElement === botao) r.pausas.add("foco"); else r.pausas.delete("foco");
    if (doc.hidden) r.pausas.add("fundo"); else r.pausas.delete("fundo");   // aba escondida: o relógio só corre quando a pessoa voltar
    r.correr();
    return aviso;
  }
  raiz.AvisoPerto = { avisar: avisar };
})(this);
