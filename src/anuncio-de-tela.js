// Regra 2 (acessibilidade): AnuncioDeTela. O corpo é a nota da fábrica do Repositório SoluFácil (tools/notas/acessibilidade-2.js) sem mudança de lógica. Prova: tests/acessibilidade-pecas.test.mjs e tests/e2e/leva4.e2e.mjs.
(function (raiz, fabrica) {
  var X = fabrica();
  if (typeof module === "object" && module.exports) module.exports = X;
  else raiz.AnuncioDeTela = X;
})(this, function () {
// Troca de tela que o leitor de tela percebe (acessibilidade 2): o foco vai ao h1 da tela nova, o título da aba muda e o Voltar devolve o foco ao link tocado (nota da fábrica: tools/notas/acessibilidade-2.js).
// Uso: const tela = criarAnuncioDeTela({ nomeDoApp }); no fim do desenho de cada tela: tela.anunciarTela(); botão que navega pelo código: tela.guardarFoco() antes.
function criarAnuncioDeTela({ nomeDoApp = '', principal = (doc) => doc.querySelector('main'), doc = document, janela = window } = {}) {
  let primeiraTela = true;
  // Antes de sair da tela, guarda no histórico quem tinha o foco (ou o link que foi tocado, quando o navegador não dá foco ao toque)
  let tocado = null, tocadoEm = 0;  // botão tocado (o Safari não dá foco)
  function guardarFoco(e) {
    const link = e?.target?.closest?.('a[href^="#/"], a[id]');
    const quem = link || (tocado?.isConnected && Date.now() - tocadoEm < 1000 ? tocado : doc.activeElement?.id ? doc.activeElement : null);
    const id = quem ? quem.id : null, href = link && !link.id ? link.getAttribute('href') : null;   // link sem id: vale o href, não o campo que tinha o foco
    janela.history.replaceState({ ...janela.history.state, foco: id || null, focoHref: href }, '');   // sem id nem href: limpa a ida antiga
  }
  const aoClicar = (e) => {
    const alvo = e.target.closest?.('button[id], a[id]');
    if (alvo) { tocado = alvo; tocadoEm = Date.now(); }
    if (e.target.closest?.('a[href^="#/"]')) guardarFoco(e);
  };
  doc.addEventListener('click', aoClicar, true);
  // No fim do mostrarTela, depois de desenhar a tela nova
  function anunciarTela() {
    const main = principal(doc);
    // o título da aba vem do catálogo de rotas (privacidade 51), nunca do h1: na ficha, o h1 é o nome do cliente
    const titulo = String(doc.querySelector('[data-titulo]')?.dataset.titulo ?? '').replace(/\s+/g, ' ').trim();
    doc.title = [titulo, nomeDoApp].filter(Boolean).join(' · ');
    if (primeiraTela) { primeiraTela = false; return; }   // na abertura, o leitor já lê a página
    const id = janela.history.state?.foco, href = janela.history.state?.focoHref;
    const deVolta = (id && doc.getElementById(id)) || (href && [...doc.querySelectorAll('a[href]')].find((a) => a.getAttribute('href') === href));
    if (deVolta) { deVolta.focus(); if (doc.activeElement === deVolta) return; }   // Voltar: o foco volta ao item tocado
    const h1 = main?.querySelector('h1');
    if (!h1) return;
    h1.tabIndex = -1;
    h1.focus();                                            // tela nova (ou item que não está mais à vista): o leitor lê o título
  }
  return { anunciarTela, guardarFoco, parar() { doc.removeEventListener('click', aoClicar, true); } };
}
  return { criarAnuncioDeTela };
});
