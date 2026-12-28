// Janela que começa no lugar certo e devolve o foco para onde faz sentido (acessibilidade 28). Diferenças para o código do arquivo de regras: (1) o clique duplo no botão que abre chamava `showModal()` numa janela já aberta (em navegadores mais antigos dava
// `InvalidStateError`) e cada chamada punha um ouvinte de `close` a mais): agora a segunda chamada não faz nada; (2) `origem = document.activeElement` era lido depois de a janela abrir e, no Safari, o botão tocado não recebe foco:
// o foco voltava para o corpo da página e o leitor recomeçava do topo; agora vale o foco de antes de abrir ou, sem ele, o último botão tocado (`ligarAbridores()` uma vez ao abrir o app); (3) `conferirJanelas` olhava `dataset.focoNoTitulo`, que é vazio quando o atributo vem sem valor: a janela marcada certa ainda era acusada; agora vale `hasAttribute`; (4) o destino escondido (`hidden`, `inert`
// ou fora da tela) ou que não pega foco cai no vizinho (`voltarPara`) e depois no título da tela, e o foco só conta se pegou. No exemplo de uso do arquivo, o vizinho era achado depois de `linha.remove()` (já sem irmãos): ache-o antes de abrir. O resto, o texto da regra, o `conferirJanelas` e a ordem do foco inicial, é do arquivo. Mais: (5) a janela aberta sozinha (um aviso que chega, um temporizador) devolvia o foco ao último botão tocado muito antes, sem relação com ela: o último toque só vale por 3 s;
// (6) uma janela sem título e sem campo deixava o navegador pôr o foco no primeiro botão, que pode ser o que apaga: agora o foco vai ao primeiro controle que não é perigoso e, não havendo, à própria janela.
// Uso: ligarAbridores() ao abrir o app; abrirComFoco(janela, { voltarPara }) no clique do botão (o `origem` é achado sozinho; passe `origem` só se souber).
let ultimoAbridor = null, ultimoToque = 0;
function ligarAbridores(doc = document) {
  const f = (e) => { const c = e.target.closest?.('button, a[href], [role="button"], summary, input, [tabindex]'); if (c) { ultimoAbridor = c; ultimoToque = Date.now(); } };
  doc.addEventListener('click', f, true);
  return () => doc.removeEventListener('click', f, true);
}
function abrirComFoco(dlg, { origem, voltarPara } = {}) {
  const doc = dlg.ownerDocument;
  if (dlg.open) return false;                                               // clique duplo: a janela já está aberta
  const ativo = doc.activeElement;
  origem ??= ativo && ativo !== doc.body && !dlg.contains(ativo) ? ativo : (Date.now() - ultimoToque < 3000 ? ultimoAbridor : null);
  dlg.showModal();
  const alvo =
    dlg.querySelector('[autofocus]') ||                                   // quem abriu já escolheu
    (dlg.querySelector('[data-perigoso]') && dlg.querySelector('[data-cancelar]')) || // confirmação de apagar: começa no Cancelar
    dlg.querySelector('input:not([type=hidden]):not([disabled]), select:not([disabled]), textarea:not([disabled])') || // formulário: 1º campo
    titulo(dlg) ||                                                         // só leitura: começa no título, não no X
    dlg.querySelector('button:not([disabled]):not([data-perigoso]), a[href], [tabindex]:not([tabindex="-1"])') || Object.assign(dlg, { tabIndex: -1 });   // sem título nem campo: nunca o botão que apaga
  alvo.focus();
  dlg.addEventListener('close', () => {                                   // fecha por botão, Esc ou Voltar (interface 30)
    for (const d of [origem, voltarPara?.(), titulo(doc.querySelector('main'))]) {
      if (!d?.isConnected || d.closest('[hidden], [inert]') || d.checkVisibility?.() === false) continue;
      d.focus(); if (doc.activeElement === d) return;                      // só conta se o foco pegou
    }
  }, { once: true });
  return true;
}
function titulo(caixa) {
  const h = caixa?.querySelector('h1, h2, h3');
  if (h && !h.hasAttribute('tabindex')) h.tabIndex = -1;
  return h;
}

// CI: confere as janelas da tela
function conferirJanelas(doc) {
  const erros = [];
  const nome = (el) => el.id ? '#' + el.id : el.className || el.tagName.toLowerCase();
  const FOCAVEL = 'a[href], button:not([disabled]), input:not([type=hidden]):not([disabled]), select, textarea, [tabindex]:not([tabindex="-1"])';
  doc.querySelectorAll('[role="dialog"]:not(dialog), [role="alertdialog"]:not(dialog)').forEach((el) =>
    erros.push(`${nome(el)}: janela feita à mão; use <dialog> com showModal()`));
  doc.querySelectorAll('dialog').forEach((d) => {
    const ids = (d.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
    const temNome = (d.getAttribute('aria-label') || '').trim() || ids.some((id) => doc.getElementById(id)?.textContent.trim());
    if (!temNome) erros.push(`${nome(d)}: janela sem nome (aria-labelledby no título)`);
    const perigoso = d.querySelector('[data-perigoso]');
    if (perigoso?.hasAttribute('autofocus')) erros.push(`${nome(d)}: foco começa no botão que apaga`);
    if (perigoso && !d.querySelector('[data-cancelar]')) erros.push(`${nome(d)}: confirmação sem botão marcado data-cancelar`);
    const cancelar = d.querySelector('[data-cancelar]');           // molde 0.5.0: Cancelar desligado ou escondido não recebe o foco, que ficaria no botão que apaga
    if (perigoso && cancelar && (cancelar.disabled || cancelar.closest('[hidden]'))) erros.push(`${nome(d)}: o Cancelar está desligado ou escondido; o foco ficaria no botão que apaga`);
    if (perigoso && !(d.getAttribute('aria-describedby') || '').split(/\s+/).some((id) => doc.getElementById(id)?.textContent.trim()))
      erros.push(`${nome(d)}: a pergunta da confirmação não está em aria-describedby`);
    const primeiro = d.querySelector(FOCAVEL);
    const ehFechar = primeiro && (primeiro.hasAttribute('data-fechar') || /^fechar/i.test(primeiro.getAttribute('aria-label') || primeiro.textContent.trim()));
    if (ehFechar && !d.querySelector('[autofocus]') && !d.hasAttribute('data-foco-no-titulo') && !d.querySelector('[data-cancelar]') && !d.querySelector('input, select, textarea'))
      erros.push(`${nome(d)}: o primeiro foco é o Fechar; marque data-foco-no-titulo ou ponha autofocus`);
  });
  return erros;
}