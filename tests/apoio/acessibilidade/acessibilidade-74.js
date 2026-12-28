// A resposta aparece onde a pessoa tocou (acessibilidade 74). Diferenças para o código do arquivo de regras: (1) o CSS usava --texto e --erro, que o app não tem: o "Não salvou" saía da mesma cor do "Salvo" (só o ⚠ os separava)
// e o aviso de erro não se destacava; agora --ink e --bad (acessibilidade-74.css); (2) o texto comprido (120 letras sem espaço, ou uma frase de erro) passava da largura da tela e do que a lupa mostra: o aviso agora quebra
// (`max-width: 100%` e `overflow-wrap: anywhere`); (3) o texto passa por `String` e o tipo desconhecido vale `ok` (um `tipo` errado deixava a palavra "undefined" ou o ícone trocado). O relógio que para com o mouse ou o foco, o
// "Salvo" que sai quando a pessoa mexe de novo no formulário, o erro que fica até a próxima tentativa, o `aria-hidden` (quem fala é o aviso da acessibilidade 3) e a conferência da lupa são os do arquivo.
// Regra 74: "Salvo", "Copiado", "Adicionado" e "Não salvou" aparecem ao lado do botão tocado,
// e não só num aviso no canto, que quem usa lupa ou zoom grande não vê.
// O aviso falado continua sendo o da regra 3; este é o que se vê, por isso fica aria-hidden.

function avisarPerto(botao, texto, { tipo = 'ok', dura = 8000 } = {}) {
  const doc = botao.ownerDocument, win = doc.defaultView;
  let aviso = botao.nextElementSibling;
  if (!aviso || !aviso.classList.contains('aviso-perto')) {
    aviso = doc.createElement('span');
    aviso.className = 'aviso-perto';
    aviso.setAttribute('aria-hidden', 'true');      // a regra 3 já fala; aqui é para ver
    botao.insertAdjacentElement('afterend', aviso);  // fora do botão: não muda o nome dele
  }
  const r = aviso._perto || (aviso._perto = { relogio: 0, resta: 0, desde: 0, pausas: new Set() });
  win.clearTimeout(r.relogio);
  tipo = tipo === 'erro' ? 'erro' : 'ok';
  aviso.dataset.tipo = tipo;
  aviso.textContent = (tipo === 'erro' ? '⚠ ' : '✓ ') + String(texto ?? '');   // sinal e palavra, nunca só a cor
  aviso.hidden = false;

  // o erro fica até a próxima tentativa; o "Salvo" some depois de dura, com o relógio parado
  // enquanto o mouse ou o foco estão no botão ou no aviso, e com o app em segundo plano
  r.esconder = () => { aviso.hidden = true; };
  r.correr = () => { if (r.pausas.size || tipo === 'erro') return; r.desde = Date.now(); r.relogio = win.setTimeout(r.esconder, r.resta); };
  r.pausar = motivo => { r.pausas.add(motivo); win.clearTimeout(r.relogio); if (r.desde) r.resta -= Date.now() - r.desde; r.desde = 0; };
  r.soltar = motivo => { if (r.pausas.delete(motivo)) r.correr(); };
  r.resta = dura; r.desde = 0;

  if (!r.ligado) {
    r.ligado = true;
    for (const el of [botao, aviso]) {
      const m = 'mouse:' + (el === botao ? 'b' : 'a');
      el.addEventListener('pointerenter', () => r.pausar(m));
      el.addEventListener('pointerleave', () => r.soltar(m));
    }
    botao.addEventListener('focus', () => r.pausar('foco'));
    botao.addEventListener('blur', () => r.soltar('foco'));
    doc.addEventListener('visibilitychange', () => doc.hidden ? r.pausar('fundo') : r.soltar('fundo'));
    // mexeu de novo no formulário: o "Salvo" de antes já não vale
    const form = botao.form || botao.closest('form');
    if (form) form.addEventListener('input', () => { if (aviso.dataset.tipo === 'ok') r.esconder(); });
  }
  // o foco de agora vale; um foco antigo sem blur (botão desativado no Chrome) não trava o relógio
  if (doc.activeElement === botao) r.pausas.add('foco'); else r.pausas.delete('foco');
  r.correr();
  return aviso;
}

// Para o teste de ponta a ponta (Playwright etc.), depois do clique: o aviso cabe inteiro
// na área que a lupa mostra em volta do botão (tela de 1280 x 800 em 400%: 320 x 200 px).
function conferirAvisoPerto(botao, aviso, { largura = 320, altura = 200 } = {}) {
  const win = botao.ownerDocument.defaultView;
  const nome = (botao.textContent || botao.getAttribute('aria-label') || '').trim();
  const dito = aviso ? (aviso.textContent || '').trim() : '';
  if (!aviso || aviso.hidden || !dito) return [`${nome}: nenhum aviso apareceu perto do botão`];
  const b = botao.getBoundingClientRect(), a = aviso.getBoundingClientRect();
  if (!a.width || !a.height) return [`${nome}: o aviso "${dito}" não aparece (tamanho zero)`];
  const erros = [];
  const cx = b.left + b.width / 2, cy = b.top + b.height / 2;
  const caixa = { esq: cx - largura / 2, dir: cx + largura / 2, cima: cy - altura / 2, baixo: cy + altura / 2 };
  const fora = Math.max(caixa.esq - a.left, a.right - caixa.dir, caixa.cima - a.top, a.bottom - caixa.baixo);
  if (fora > 0) erros.push(`${nome}: o aviso "${dito}" fica ${Math.round(fora)} px fora da área da lupa em volta do botão; use avisarPerto`);
  if (a.left < 0 || a.top < 0 || a.right > win.innerWidth || a.bottom > win.innerHeight)
    erros.push(`${nome}: o aviso "${dito}" sai da tela`);
  return erros;
}


