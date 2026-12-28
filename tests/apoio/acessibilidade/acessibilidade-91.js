// O Esc fecha só o que está por cima (acessibilidade 91). Diferenças para o código do arquivo de regras: (1) o abridor (quem recebe o foco de volta) era o `document.activeElement` do momento de `abrirCamada`, e o uso
// do arquivo chama depois de abrir: o foco já estava dentro da janela, o abridor virava um controle da própria janela e o foco ia para o começo da página; agora o abridor é o foco de antes de abrir ou, sem ele, o último botão tocado
// (a pilha escuta o clique na captura; chame `ligarEsc()` uma vez ao abrir o app); (2) o Esc que desfaz uma composição de teclado (`isComposing`) fechava a camada junto; (3) `ligarEsc()` põe a pilha para escutar desde a abertura do app
// (nada mais); (4) uma camada escondida por CSS (`display: none` numa classe) continuava na pilha como aberta: o Esc "fechava" a camada fantasma e o diálogo embaixo não saía; agora `aberta()` olha também o que o navegador mostra. O resto, a pilha, o Esc nativo da <dialog> barrado quando ela não é a de cima, o foco ao vizinho quando o abridor sumiu e `conferirEsc`, é do arquivo.
// Regra 91: o Esc fecha só o que está por cima. Menu de três pontinhos dentro da janela de editar, sugestões do campo
// dentro da folha de baixo, seletor de data dentro do formulário em janela: cada parte costuma ter o seu "Esc fecha"
// no documento, e um Esc fecha tudo de uma vez. A pessoa queria só fechar o menu e perde a janela com o que digitou;
// e o foco cai no começo da página, longe de onde ela estava. Aqui cada camada aberta entra numa pilha: um Esc fecha
// a de cima e devolve o foco a quem a abriu; o próximo Esc fecha a de baixo.
//
// abrirCamada(el, { abridor, fechar }) → põe na pilha o que acabou de abrir (o abridor é quem recebe o foco de volta)
// fecharCamada(el)                     → fecha esta e as que foram abertas por cima dela, e devolve o foco
// conferirEsc(doc)                     → no CI: com as camadas abertas, aperta um Esc e acusa se fechou mais de uma,
//                                        nenhuma, a errada, ou se o foco se perdeu

const ultimo = (lista) => lista[lista.length - 1];          // molde 0.5.0: no lugar de lista.at(-1), que o Safari 15.4 não tem no alvo do molde (a conta é a mesma)
const pilhas = new WeakMap();
const toques = new WeakMap();                              // o último controle tocado em cada documento
const TOCAVEL = 'button, a[href], [role="button"], [role="menuitem"], summary, input, [tabindex]';
const CAMADA = 'dialog, [role="dialog"], [role="alertdialog"], [role="menu"], [role="listbox"]';

function aberta(el) {
  if (!el.isConnected || el.hidden || el.closest('[hidden]')) return false;
  if (el.closest('dialog:not([open])')) return false;      // ela mesma, se for dialog fechado, ou dentro de um
  return el.checkVisibility?.() !== false;                 // escondida por CSS (display: none) também não conta
}

function pilhaDe(doc) {
  if (pilhas.has(doc)) return pilhas.get(doc);
  const pilha = [];
  pilhas.set(doc, pilha);
  doc.addEventListener('click', ev => { const c = ev.target.closest?.(TOCAVEL); if (c) toques.set(doc, c); }, true);
  doc.addEventListener('keydown', ev => {                   // na captura: roda antes do "Esc fecha" de cada parte
    if (ev.key !== 'Escape' || ev.isComposing) return;
    while (pilha.length && !aberta(ultimo(pilha).el)) pilha.pop();   // fechada por outro caminho: sai da pilha
    if (!pilha.length) return;
    ev.preventDefault(); ev.stopImmediatePropagation();
    fecharCamada(ultimo(pilha).el);
  }, true);
  doc.addEventListener('cancel', ev => {                    // o Esc nativo da <dialog> só vale se ela for a de cima
    const topo = ultimo(pilha.filter(c => aberta(c.el)));
    if (topo && topo.el !== ev.target) ev.preventDefault();
  }, true);
  return pilha;
}

function fecharPadrao(el, abridor) {
  if (el.tagName === 'DIALOG') el.close(); else el.hidden = true;
  if (abridor?.hasAttribute('aria-expanded')) abridor.setAttribute('aria-expanded', 'false');
}

function abrirCamada(el, { abridor, fechar = fecharPadrao } = {}) {
  const doc = el.ownerDocument, pilha = pilhaDe(doc), ativo = doc.activeElement;
  abridor ??= ativo && ativo !== doc.body && !el.contains(ativo) ? ativo : toques.get(doc);
  const ja = pilha.findIndex(c => c.el === el); if (ja >= 0) pilha.splice(ja, 1);
  pilha.push({ el, abridor, fechar });
}

function fecharCamada(el) {
  const doc = el.ownerDocument, pilha = pilhaDe(doc);
  const i = pilha.findIndex(c => c.el === el); if (i < 0) return false;
  const saem = pilha.splice(i);                             // ela e as que estão por cima, da de cima para baixo
  for (const c of saem.reverse()) c.fechar(c.el, c.abridor);
  const { abridor } = ultimo(saem);
  if (abridor?.isConnected && aberta(abridor)) abridor.focus();
  else {
    const baixo = ultimo(pilha.filter(c => aberta(c.el)))?.el;
    const alvo = baixo?.querySelector('button, [href], input, select, textarea, [tabindex]') || baixo;
    if (alvo) alvo.focus(); else doc.activeElement?.blur?.();   // nada abaixo: o foco sai do que fechou e fica na página
  }
  return true;
}

function nomeDaCamada(el) {
  const doc = el.ownerDocument;
  const por = el.getAttribute('aria-labelledby');
  return (el.getAttribute('aria-label') || (por && doc.getElementById(por)?.textContent) || el.id || el.tagName.toLowerCase()).trim();
}

function conferirEsc(doc) {
  const abertas = () => [...doc.querySelectorAll(CAMADA)].filter(aberta);
  const antes = abertas(); if (!antes.length) return [];
  const foco = doc.activeElement;
  const comFoco = antes.filter(c => c.contains(foco));
  const topo = comFoco.length ? ultimo(comFoco) : ultimo(antes);  // a mais funda com o foco; sem foco, a última
  (foco || doc.body).dispatchEvent(new doc.defaultView.KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  const fechadas = antes.filter(c => !abertas().includes(c));
  const erros = [];
  if (!fechadas.length) erros.push(`o Esc não fechou ${nomeDaCamada(topo)}`);
  else if (fechadas.length > 1) erros.push(`o Esc fechou ${fechadas.length} de uma vez (${fechadas.map(nomeDaCamada).join(', ')}); feche só ${nomeDaCamada(topo)}`);
  else if (fechadas[0] !== topo) erros.push(`o Esc fechou ${nomeDaCamada(fechadas[0])} em vez de ${nomeDaCamada(topo)}`);
  const agora = doc.activeElement;                          // só conta se o foco estava numa camada antes do Esc
  if (fechadas.length && comFoco.length && (!agora || agora === doc.body || fechadas.some(c => c.contains(agora))))
    erros.push(`depois do Esc, o foco se perdeu (foi para ${agora && agora !== doc.body ? 'dentro do que fechou' : 'o começo da página'})`);
  return erros;
}


// Uma vez ao abrir o app: a pilha passa a escutar o Esc e o último toque antes de qualquer camada abrir.
function ligarEsc(doc = document) { pilhaDe(doc); }
