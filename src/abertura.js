// Abertura "desenha e respira" de 3,0 s (padrão da família, JERVIS-CRADIO docs/PADRAO-ABERTURA.md). O app carrega por baixo; app.js chama Abertura.pronto().
// Primeira vez na sessão: 2,6 s de animação + 0,4 s de saída; reabrir na sessão: 0,6 s; "reduzir movimento": parada por 1,0 s; teto de 6 s. Um toque ou tecla pula, com o app pronto.
(function () {
  var ABERTURA = { completa: 2600, curta: 600, calma: 1000, saida: 400, teto: 6000 };
  var el = document.getElementById("abertura");
  if (!el) return;
  var inicio = (window.performance && performance.now) ? performance.now() : 0, pronto = false, fechada = false, minimo;
  var curta = false, calma = !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
  try { curta = sessionStorage.getItem("prazos-facil:abertura") === "1"; sessionStorage.setItem("prazos-facil:abertura", "1"); } catch (e) { /* sem sessionStorage: sempre completa */ }
  var nome = el.querySelector(".ab-nome"), partes = nome.textContent.split(" ");   // "Fácil" na cor da marca; o texto inteiro fica no HTML (data-marca)
  nome.textContent = partes[0] + " "; var cor = document.createElement("span"); cor.textContent = partes.slice(1).join(" "); nome.appendChild(cor);
  if (curta) el.className = "curta"; else if (calma) el.className = "calma";
  minimo = calma ? ABERTURA.calma : curta ? ABERTURA.curta : ABERTURA.completa;
  function fechar() {
    if (fechada) return; fechada = true;
    el.className += " saindo";
    setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, calma ? 0 : ABERTURA.saida);
  }
  function tentar() {
    if (fechada || !pronto) return;
    var falta = minimo - ((window.performance && performance.now) ? performance.now() - inicio : minimo);
    if (falta > 0) { setTimeout(tentar, falta); return; }
    fechar();
  }
  function pular() { if (pronto) fechar(); }
  el.addEventListener("click", pular); document.addEventListener("keydown", pular);
  setTimeout(function () { if (!fechada && !pronto) el.className += " respira"; }, minimo);
  setTimeout(fechar, ABERTURA.teto);
  window.Abertura = { pronto: function () { pronto = true; tentar(); } };
})();
