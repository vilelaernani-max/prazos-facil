// Foco que não se perde quando a linha some (acessibilidade 22). Diferenças para o código do arquivo de regras: (1) o botão onde a pessoa estava vinha só de `document.activeElement`: no Safari o botão tocado não recebe
// foco, o `data-acao` não era achado e o foco ia para o primeiro controle da linha de baixo (o "Editar", e não o "Apagar"); agora a opção `origem` (passe `e.target`) vale, e o foco só é lido se estiver dentro da linha;
// (2) o botão da linha vizinha podia estar desativado: `focus()` não faz nada e o foco caía no começo da página; agora só se escolhem controles que aceitam foco e, se nenhum aceitar, vai para a própria linha;
// (3) o Desfazer chamava `insertBefore` com um irmão que já tinha saído da lista e dava erro; agora volta ao fim; (4) `vigiarFocoPerdido` devolve a função que o desliga (cada tela o ligava de novo e nenhum saía);
// (5) o clique duplo (ou o Enter mantido apertado, que repete) apagava duas linhas, porque o botão da linha de baixo sobe para debaixo do dedo e leva o segundo toque: `tirarSemPerderFoco` não faz nada (devolve `null`) para o repetir de tecla
// (ela escuta o `keydown` com `repeat` do documento desde a primeira chamada) e para a linha que acabou de subir para o lugar da que saiu, se o toque vem em menos de 400 ms; apagar outra linha, ou a mesma depois do intervalo, continua valendo, e cada saída tem o seu desfazer (guarde numa pilha: o último que saiu é o primeiro que volta);
// (6) o aviso de lista vazia era o primeiro `.lista-vazia` do pai, que podia ser o de outra lista: agora é o que vem logo depois da lista; (7) `vigiarFocoPerdido` guardava o botão onde a pessoa estava mesmo depois de ela clicar fora (foco no vazio da página), e
// quando o botão sumia mais tarde o foco era roubado para o título: sair do foco por clique zera o que foi guardado.
// Uso: const voltar = tirarSemPerderFoco(linha, { lista, vazio: 'Nenhum lançamento', origem: e.target }); if (voltar) pilha.push({ linha, voltar }); ... e no Desfazer: const u = pilha.pop(); u.voltar(u.linha)
const FOCAVEL = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"]):not([disabled])';
const ultimaSaida = new WeakMap();                                              // lista -> { quando, proxima }: a última linha que saiu e a que subiu para o lugar dela
const repetiu = new WeakMap();                                                  // documento -> quando foi o último repetir de tecla (o clique do Enter mantido não traz `repeat`)
function vigiarRepeticao(doc) { if (!repetiu.has(doc)) { repetiu.set(doc, 0); doc.addEventListener('keydown', e => { if (e.repeat) repetiu.set(doc, Date.now()); }, true); } }
function tirarSemPerderFoco(linha, { lista = linha.parentElement, vazio = 'Lista vazia', origem } = {}) {
  const doc = linha.ownerDocument;
  vigiarRepeticao(doc);
  const u = ultimaSaida.get(lista);
  if (Date.now() - repetiu.get(doc) < 200 || (u && linha === u.proxima && Date.now() - u.quando < 400)) return null;   // tecla mantida apertada, ou o segundo toque do clique duplo na linha que subiu para debaixo do dedo
  const vazioDe = () => (lista.nextElementSibling?.classList.contains('lista-vazia') ? lista.nextElementSibling : null);
  const em = origem && linha.contains(origem) ? origem : (doc.activeElement && linha.contains(doc.activeElement) ? doc.activeElement : null);
  const acao = em?.closest('[data-acao]')?.dataset.acao;                       // o botão onde a pessoa estava
  const linhas = [...lista.children].filter(l => !l.hidden);
  const i = linhas.indexOf(linha), proxima = linhas[i + 1] || linhas[i - 1];
  const depois = linha.nextElementSibling;                                      // para devolver no mesmo lugar
  ultimaSaida.set(lista, { quando: Date.now(), proxima });
  linha.remove();
  let alvo;
  if (proxima) {
    alvo = (acao && proxima.querySelector(`[data-acao="${acao}"]:not([disabled])`)) || proxima.querySelector(FOCAVEL) || proxima;
  } else {                                                                      // era a última: o aviso de lista vazia recebe o foco
    alvo = vazioDe() || Object.assign(doc.createElement('p'), { className: 'lista-vazia', textContent: vazio });
    alvo.hidden = false; if (!alvo.isConnected) lista.after(alvo);
  }
  if (!alvo.matches(FOCAVEL)) alvo.tabIndex = -1;
  alvo.focus();
  // Desfazer: a linha volta no mesmo lugar e o foco volta ao mesmo botão
  return linhaDeVolta => {
    lista.insertBefore(linhaDeVolta, depois && depois.parentNode === lista ? depois : null);
    vazioDe()?.setAttribute('hidden', '');
    ((acao && linhaDeVolta.querySelector(`[data-acao="${acao}"]:not([disabled])`)) || linhaDeVolta.querySelector(FOCAVEL) || linhaDeVolta).focus();
  };
}

// Rede de segurança para o resto do app: se o elemento com foco sumir da tela, o foco vai para o título da tela. Devolve a função que a desliga.
function vigiarFocoPerdido(raiz = document.querySelector('main')) {
  let ultimo = null;
  const guardar = e => { ultimo = e.target; };
  const largar = e => setTimeout(() => { if (e.target.isConnected && ultimo === e.target) ultimo = null; }, 0);   // clicou fora: o foco foi por vontade da pessoa e o elemento continua aí (se sumiu, o Chrome também avisa, mas já desligado)
  raiz.addEventListener('focusin', guardar); raiz.addEventListener('focusout', largar);
  const vigia = new MutationObserver(() => {
    const doc = raiz.ownerDocument;
    if (ultimo && !ultimo.isConnected && (doc.activeElement === doc.body || !doc.activeElement)) {
      const titulo = raiz.querySelector('h1') || raiz;
      if (!titulo.hasAttribute('tabindex')) titulo.tabIndex = -1;
      titulo.focus(); ultimo = titulo;
    }
  });
  vigia.observe(raiz, { childList: true, subtree: true });
  return () => { raiz.removeEventListener('focusin', guardar); raiz.removeEventListener('focusout', largar); vigia.disconnect(); };
}
