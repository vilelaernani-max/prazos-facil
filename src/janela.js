// Regra 30: janela (<dialog>) que o Voltar fecha. Janela.ligar(dlg) uma vez por janela; Janela.abrir(dlg) no lugar de dlg.showModal().
(function (raiz) {
  var el = raiz.Dom.el;
  var t = raiz.Idioma.t;
  // Ao recarregar com a janela "aberta" no histórico, o estado fica limpo.
  if (raiz.history.state && raiz.history.state.modal) raiz.history.replaceState(Object.assign({}, raiz.history.state, { modal: false }), "");

  const campos = (dlg) => [...dlg.querySelectorAll('input, textarea, select')];   // texto-tecnico: seletor CSS passado ao querySelectorAll
  const mudou = (c) => ['checkbox', 'radio'].includes(c.type) ? c.checked !== c.defaultChecked : c.tagName === 'SELECT' ? [...c.options].some((o) => o.selected !== o.defaultSelected) : c.value !== c.defaultValue;
  const mexidos = new WeakSet();                               // campos em que a pessoa mexeu (evento de input ou change): o que o código preenche sozinho não pergunta
  // Só pergunta se a pessoa mexeu num campo e ele difere do que a página trouxe.
  const escreveu = (dlg) => campos(dlg).some((c) => mexidos.has(c) && mudou(c));
  function zerar(dlg) {                                        // Descartar: a janela reabre limpa
    campos(dlg).forEach((c) => {
      if (['checkbox', 'radio'].includes(c.type)) c.checked = c.defaultChecked;
      else if (c.tagName === 'SELECT') [...c.options].forEach((o) => { o.selected = o.defaultSelected; });
      else c.value = c.defaultValue;
      mexidos.delete(c);
    });
  }

  const abertas = [];                                          // janelas abertas, a de cima por último; cada uma com a sua entrada no histórico (`comEntrada`)
  const comEntrada = new Set();
  let voltas = 0;                                              // history.back() que nós mesmos pedimos: o popstate delas não fecha nada (fechar A e abrir B logo depois não fecha B)
  const esperando = [];                                        // janelas abertas enquanto um Voltar ainda não chegou: a entrada só entra depois
  let responderAtual = null;                                   // a pergunta "Descartar?" aberta agora: responder(false) = continuar escrevendo
  // A janela já fechou: sai da lista e devolve a entrada dela no histórico (uma vez só); o `close` chega tarde, por isso quem fecha ou abre chama isto na hora.
  function liberar(dlg) {
    const i = abertas.indexOf(dlg); if (i !== -1) abertas.splice(i, 1);
    if (comEntrada.delete(dlg)) { voltas++; history.back(); }
  }
  const empurrar = (dlg) => { history.pushState(Object.assign({}, history.state, { modal: true }), ''); comEntrada.add(dlg); };

  function perguntarDescartar(dlg) {
    return new Promise(function (resolve) {
      const foco = campos(dlg).find((c) => c === raiz.document.activeElement) || campos(dlg).find((c) => mexidos.has(c) && mudou(c));
      var continuar = el("button", { type: "button", classe: "btn primario", id: "descartar-continuar", texto: t("janela.continuar") });
      var descartar = el("button", { type: "button", classe: "btn perigo", id: "descartar-sim", texto: t("janela.descartar") });
      var faixa = el("div", { classe: "banner warn", role: "alert", id: "descartar-aviso", "data-tela": true }, el("p", { texto: t("janela.pergunta") }), el("div", { classe: "acoes" }, continuar, descartar));
      function responder(sim) { faixa.remove(); responderAtual = null; resolve(sim); if (!sim && foco) foco.focus(); }   // continuar escrevendo: o foco volta ao campo
      responderAtual = responder;
      continuar.addEventListener("click", function () { responder(false); });
      descartar.addEventListener("click", function () { responder(true); });
      dlg.appendChild(faixa);
      faixa.scrollIntoView({ block: "center" });
      continuar.focus({ preventScroll: true });
    });
  }

  // Janela com o que a pessoa escreveu pergunta "Descartar o que você escreveu?" no Voltar, no Esc e no Fechar; o resto fecha direto.
  // `perguntarDescartar(dlg)` é a pergunta do app (uma faixa na própria janela, nunca confirm()) e devolve uma promessa de true ou false.
  function abrirJanela(dlg) {
    if (dlg.open) return;
    abertas.filter((d) => !d.open).forEach(liberar);               // fechadas por código cujo `close` ainda não chegou
    abertas.push(dlg);
    dlg.showModal();
    var cancelar = dlg.querySelector('[data-perigoso]') && dlg.querySelector('[data-cancelar]');   // molde 0.5.0 (acessibilidade 28): confirmar apagar começa no Cancelar, nunca no botão que apaga
    if (cancelar && !dlg.querySelector('[autofocus]')) cancelar.focus();
    if (voltas > 0) esperando.push(dlg); else empurrar(dlg);
  }
  async function fecharJanela(dlg, viaVoltar) {
    if (responderAtual) {                                      // já está perguntando: o Voltar repõe a entrada que gastou; o Esc de novo é "Continuar escrevendo"
      if (viaVoltar) empurrar(dlg); else responderAtual(false);
      return;
    }
    if (viaVoltar) comEntrada.delete(dlg);                     // o Voltar já gastou a entrada desta janela
    if (escreveu(dlg)) {
      if (viaVoltar) empurrar(dlg);
      const fechou = new Promise((r) => dlg.addEventListener('close', () => r('fechou'), { once: true }));
      const descartar = await Promise.race([perguntarDescartar(dlg), fechou]);
      if (descartar === 'fechou') { dlg.querySelector('#descartar-aviso')?.remove(); responderAtual = null; return; }   // fechada por outro botão ou por código: a pergunta não fica presa nem volta na próxima abertura
      if (!descartar) return;
      zerar(dlg);
    }
    dlg.close(); liberar(dlg);
  }
  function ligarJanela(dlg) {                                   // uma vez por janela
    dlg.addEventListener('cancel', (ev) => { ev.preventDefault(); fecharJanela(dlg); });     // Esc
    dlg.addEventListener('close', () => liberar(dlg));
    const marcar = (ev) => { mexidos.add(ev.target); };
    dlg.addEventListener('input', marcar, true); dlg.addEventListener('change', marcar, true);
  }
  addEventListener('popstate', () => {
    if (voltas > 0) { if (--voltas === 0) esperando.splice(0).forEach((d) => { if (d.open) empurrar(d); }); return; }
    const d = abertas[abertas.length - 1]; if (d) fecharJanela(d, true);
  });
  raiz.Janela = { abrir: abrirJanela, ligar: ligarJanela, fechar: function (dlg) { return fecharJanela(dlg); }, escreveu: escreveu };
})(this);
