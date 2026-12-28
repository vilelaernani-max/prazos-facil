// Barras presas que soltam com zoom ou letra grande (acessibilidade 70): BarrasSoltas.ligar() põe html.barras-soltas (o estilo.css solta as barras) quando as barras presas passam de um terço da tela.
// Mesmo método da nota tests/apoio/acessibilidade/acessibilidade-70.js, sem a conferência.
(function (raiz) {
  var doc = raiz.document, html = doc.documentElement;
  var FORA = 'dialog, .pular, .so-leitor, [hidden], [data-fixa-ok], [aria-live], [role="status"], [role="alert"]';
  var vigia = null;

  function escondido(el) {
    for (var e = el; e && e.nodeType === 1; e = e.parentElement) {
      var cs = raiz.getComputedStyle(e);
      if (cs.display === "none" || cs.visibility === "hidden") return true;
    }
    return false;
  }

  function presas() {
    var H = raiz.innerHeight, L = raiz.innerWidth, achadas = [];
    var els = doc.body.querySelectorAll("*");
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.closest(FORA) || achadas.some(function (a) { return a.contains(el); })) continue;
      var cs = raiz.getComputedStyle(el), pos = cs.position;
      if (pos !== "fixed" && pos !== "sticky") continue;
      if (escondido(el)) continue;
      var r = el.getBoundingClientRect();
      if (r.height <= 0 || r.bottom <= 0 || r.top >= H || r.right <= 0 || r.left >= L) continue;
      if (pos === "sticky") {
        var cima = parseFloat(cs.top), baixo = parseFloat(cs.bottom);
        if (!((!isNaN(cima) && r.top <= cima + 1) || (!isNaN(baixo) && r.bottom >= H - baixo - 1))) continue;
      }
      achadas.push(el);
    }
    return achadas;
  }

  function altura() {
    var H = raiz.innerHeight, L = raiz.innerWidth, soma = 0, fim = -Infinity;
    presas().map(function (el) { return el.getBoundingClientRect(); }).filter(function (r) { return r.width >= L / 2; })
      .map(function (r) { return [Math.max(r.top, 0), Math.min(r.bottom, H)]; }).sort(function (a, b) { return a[0] - b[0]; })
      .forEach(function (f) { if (f[1] <= fim) return; soma += f[1] - Math.max(f[0], fim); fim = f[1]; });
    return soma;
  }

  function medir(limite) { html.classList.remove("barras-soltas"); var passou = altura() > raiz.innerHeight * limite; if (passou) html.classList.add("barras-soltas"); return passou; }

  function ligar(limite) {
    limite = typeof limite === "number" && limite > 0 && limite <= 1 ? limite : 1 / 3;
    if (vigia) vigia();
    var espera = 0;
    function agora() { medir(limite); }
    function depois() { if (!espera) espera = raiz.setTimeout(function () { espera = 0; agora(); }, 100); }
    function aoMudar() { raiz.requestAnimationFrame(agora); }
    raiz.addEventListener("resize", aoMudar);
    var olhos = typeof raiz.MutationObserver === "function" ? new raiz.MutationObserver(depois) : null;
    if (olhos) {
      olhos.observe(html, { attributes: true, attributeFilter: ["style"] });
      olhos.observe(doc.body, { attributes: true, attributeFilter: ["style", "class", "hidden"], childList: true, subtree: true });
    }
    vigia = function () { raiz.removeEventListener("resize", aoMudar); if (olhos) olhos.disconnect(); raiz.clearTimeout(espera); vigia = null; };
    agora();
    return vigia;
  }

  raiz.BarrasSoltas = { ligar: ligar };
})(this);
