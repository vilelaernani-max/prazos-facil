// A ordem do HTML é a ordem da tela: a conferência compara a ordem do Tab com a ordem em que se vê (acessibilidade 23). Onde a descrição da regra e esta nota divergem, vale a nota: `conferirOrdemA23` segue com o mesmo nome, mas o código do arquivo de regras falhava em dois pontos: (1) só olhava `order`, `*-reverse`, `dense` e `tabindex` positivo, e a ordem também se embaralha com `flex-wrap: wrap-reverse` e com `grid-template-areas` ou `grid-row`/`grid-column` que põem o segundo item antes do primeiro: esses passavam sem aviso (agora a conferência MEDE: pega cada controle que recebe o Tab, na ordem do HTML, e acusa o par em que o seguinte aparece antes do anterior na tela, na direção de leitura do texto; o `tabindex` positivo segue acusado); (2) `null` ou página sem corpo subia com `TypeError` (agora volta `{ erro }`). `foraDeOrdemA23` é a decisão sozinha, sobre dois retângulos, para testar sem navegador. Limites: controles `position: fixed` ou `absolute` ficam fora da comparação (o topo fixo vem do HTML onde estiver); Depois do ataque da leva 19: colunas de verdade (menu lateral e conteúdo em flex, `columns`, grid por coluna) não são mais acusadas: terminar uma coluna e começar a outra, mais acima e inteira à direita (à esquerda em texto da direita para a esquerda), é a ordem certa; botão com `visibility:hidden` e o que está dentro de `fieldset disabled` não recebem o Tab e saem da conta. Limites que seguem: o controle com ancestral `position:absolute` ou `fixed` sai da comparação (dois botões absolutos com o topo trocado passam), `contenteditable` e `iframe` não entram na lista de controles, e uma ordem trocada por `order` que põe o item deslocado inteiro à direita do anterior vira "coluna" e passa (use `data-ordem-visual-ok` só quando for de propósito); quando a coluna é só visual e o achado é falso, isenta-se com `data-ordem-visual-ok` e o motivo escrito; no máximo 2.000 controles (passar disso vira um aviso, não silêncio). Ainda não provado: o Tab de verdade no iPhone e no TalkBack.
const ERRO_DOC_A23 = 'Não deu para conferir: passe a página (document) já montada.';
const FOCAVEL_A23 = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]';
const MAX_CONTROLES_A23 = 2000;
// b vem depois de a na leitura? Abaixo vale; na mesma linha vale se estiver do lado certo (esquerda para direita, ou o inverso em texto da direita para a esquerda).
function foraDeOrdemA23(a, b, rtl) {
  try {
    const ok = (r) => r && [r.top, r.bottom, r.left, r.right].every(Number.isFinite);
    if (!ok(a) || !ok(b)) return false;
    if (b.top >= a.bottom - 1) return false;
    const mesmaLinha = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
    if (!mesmaLinha) return true;
    return rtl ? b.right > a.right + 1 : b.left < a.left - 1;
  } catch (e) { return false; }
}
// a e b estão em colunas lado a lado (menu lateral e conteúdo, columns, grid por coluna)? Dois filhos do mesmo pai, b inteiro depois de a na direção da leitura: terminar uma coluna e começar a outra, mais acima, é a ordem certa.
function emColunasA23(a, b, rtl) {
  let c = a.parentElement;
  while (c && !c.contains(b)) c = c.parentElement;
  if (!c) return false;
  let ca = a, cb = b;
  while (ca.parentElement !== c) ca = ca.parentElement;
  while (cb.parentElement !== c) cb = cb.parentElement;
  const ra = ca.getBoundingClientRect(), rb = cb.getBoundingClientRect();
  return rtl ? rb.right <= ra.left + 1 : rb.left >= ra.right - 1;
}
function conferirOrdemA23(doc) {
  try {
    if (doc === null || typeof doc !== 'object' || !doc.body || !doc.defaultView) return { erro: ERRO_DOC_A23 };
    const w = doc.defaultView, erros = [];
    const nome = (el) => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.classList.length ? '.' + [...el.classList].slice(0, 3).join('.') : '')).slice(0, 60);
    const brutos = [...doc.querySelectorAll(FOCAVEL_A23)];
    if (brutos.length > MAX_CONTROLES_A23) erros.push('conferidos só os primeiros ' + MAX_CONTROLES_A23 + ' controles da página');
    const todos = brutos.slice(0, MAX_CONTROLES_A23).filter((el) => !el.closest('[hidden], [inert], [data-ordem-visual-ok]') && !el.matches(':disabled') && el.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true }));
    todos.filter((el) => el.tabIndex > 0).forEach((el) => erros.push(nome(el) + ': tabindex="' + String(el.getAttribute('tabindex')).slice(0, 10) + '" passa na frente de tudo (use 0 ou -1)'));
    const da = (el) => { for (let p = el; p; p = p.parentElement) { const pos = w.getComputedStyle(p).position; if (pos === 'fixed' || pos === 'absolute') return false; } return true; };
    const fluxo = todos.filter((el) => el.tabIndex >= 0 && da(el));
    for (let i = 1; i < fluxo.length; i++) {
      const a = fluxo[i - 1], b = fluxo[i], rtl = w.getComputedStyle(a).direction === 'rtl';
      if (foraDeOrdemA23(a.getBoundingClientRect(), b.getBoundingClientRect(), rtl) && !emColunasA23(a, b, rtl)) erros.push(nome(b) + ': aparece na tela antes de ' + nome(a) + ', mas o Tab passa nele depois (mude a ordem do HTML, não o CSS)');
    }
    return erros;
  } catch (e) { return { erro: ERRO_DOC_A23 }; }
}
