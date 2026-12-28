// Tela que funciona no tablet e com o celular deitado (design 71). Onde a descrição da regra e esta nota divergem, vale a nota: o CSS do arquivo de regras põe `height: 100dvh` na peça de lista e detalhe, mas o topo do app fica fora dela, então no tablet a página inteira passa da altura da janela (100 dvh + o topo de 56 px) e aparece uma rolagem a mais, a da página, por cima das duas rolagens das colunas (medido num Chromium de 1024 × 768: a página tem 824 px de altura); e o JavaScript do exemplo segura todo clique no item: o Ctrl, o Cmd, o botão do meio e o Shift (abrir em outra aba) também são tomados e abrem o detalhe na mesma tela, e como não existe `popstate` o botão Voltar do navegador muda o endereço e deixa o detalhe do item antigo na tela, sem marcar qual item está aberto. `ligarListaDetalheD71(raiz, { abrir, janela })` faz o que o exemplo queria: só toma o clique simples com a tela larga (900 px ou mais), deixa passar clique com tecla e a tela estreita, não repete o item que já está aberto, marca `aria-current` no item aberto, grava o item no histórico (`pushState`) e abre de novo o item certo no Voltar e no Avançar; devolve `{ desligar, atual }`. `conferirTabletD71(doc)` mede a tela na largura em que está: a 900 px ou mais, a lista e o detalhe lado a lado (lista de 280 a 480 px), cada coluna rolando por conta própria e a página inteira sem rolagem a mais; sempre, sem rolagem de lado; e com a janela baixa (500 px ou menos, celular deitado) as barras fixas do topo e de baixo somando no máximo 35% da altura, e a ação principal (`[data-principal]`, `.btn.primario`) à vista e sem barra por cima. `conferirManifestoD71(texto)` lê o manifesto e acusa `orientation` travada (a rotação só se trava numa tela que só faz sentido de um jeito, como a assinatura). Limites conhecidos: o teclado de verdade aberto, o aparelho girando e o tablet físico não são medidos aqui (a janela baixa do Chromium faz o papel do celular deitado e do teclado aberto); a barra do sistema do iPhone e o `env(safe-area-inset)` dependem do aparelho.
const ERRO_DOC_D71 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_LIGAR_D71 = 'Passe o elemento da lista e { abrir: função que recebe o id do item } (e, se quiser, a janela).';
const ERRO_MANIFESTO_D71 = 'Passe o texto do manifesto (JSON, até 50.000 letras).';
const docOkD71 = (d) => d !== null && typeof d === 'object' && d.body && d.documentElement && d.defaultView && typeof d.querySelectorAll === 'function' && typeof d.elementFromPoint === 'function';
const vistoD71 = (el) => { try { const r = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true }) && r.width > 0 && r.height > 0; } catch (e) { return false; } };
const nomeD71 = (el) => (el.getAttribute('aria-label') || el.textContent || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 30);

function ligarListaDetalheD71(raiz, opcoes) {
  try {
    if (raiz === null || typeof raiz !== 'object' || typeof raiz.addEventListener !== 'function' || typeof raiz.querySelectorAll !== 'function' || typeof raiz.contains !== 'function') return { erro: ERRO_LIGAR_D71 };
    if (opcoes === null || typeof opcoes !== 'object' || typeof opcoes.abrir !== 'function') return { erro: ERRO_LIGAR_D71 };
    const win = opcoes.janela === undefined ? raiz.ownerDocument.defaultView : opcoes.janela;
    if (win === null || typeof win !== 'object' || typeof win.matchMedia !== 'function' || typeof win.addEventListener !== 'function' || !win.history || typeof win.history.pushState !== 'function') return { erro: ERRO_LIGAR_D71 };
    let atual = null;
    const marcar = (id) => { for (const a of raiz.querySelectorAll('a[data-id]')) { if (a.dataset.id === id) a.setAttribute('aria-current', 'true'); else a.removeAttribute('aria-current'); } };
    const mostrar = (id) => { atual = id; marcar(id); opcoes.abrir(id); };
    const aoClicar = (e) => {
      const a = e.target && typeof e.target.closest === 'function' ? e.target.closest('a[data-id]') : null;
      if (!a || !raiz.contains(a) || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      if (!win.matchMedia('(min-width: 900px)').matches) return;
      const id = a.dataset.id;
      if (typeof id !== 'string' || !id || id.length > 100) return;
      e.preventDefault();
      if (id === atual) return;
      win.history.pushState({ lista: id }, '', a.href);
      mostrar(id);
    };
    const aoVoltar = (e) => { const id = e && e.state && typeof e.state.lista === 'string' ? e.state.lista : null; if (id) mostrar(id); else { atual = null; marcar(null); } };
    raiz.addEventListener('click', aoClicar); win.addEventListener('popstate', aoVoltar);
    return { desligar: () => { raiz.removeEventListener('click', aoClicar); win.removeEventListener('popstate', aoVoltar); }, atual: () => atual };
  } catch (e) { return { erro: ERRO_LIGAR_D71 }; }
}

// Devolve a lista de achados ou { erro }.
function conferirTabletD71(doc) {
  try {
    if (!docOkD71(doc)) return { erro: ERRO_DOC_D71 };
    const win = doc.defaultView, vw = win.innerWidth, vh = win.innerHeight, de = doc.documentElement, achados = [];
    const peca = [...doc.querySelectorAll('.par-d71, .lista-e-detalhe, [data-lista-detalhe]')].find(vistoD71);
    if (de.scrollWidth > vw + 1) achados.push('A página rola de lado (' + de.scrollWidth + ' px numa janela de ' + vw + ' px).');
    if (peca && vw >= 900) {
      const lista = peca.querySelector('.lista-d71, .lista'), det = peca.querySelector('.detalhe-d71, .detalhe');
      if (!lista || !det || !vistoD71(lista) || !vistoD71(det)) achados.push('Com ' + vw + ' px de largura a lista e o detalhe precisam aparecer juntos (.lista e .detalhe dentro da peça).');
      else {
        const L = lista.getBoundingClientRect(), D = det.getBoundingClientRect();
        if (L.right > D.left + 1 || Math.abs(L.top - D.top) > 4) achados.push('Com ' + vw + ' px de largura a lista e o detalhe não ficam lado a lado.');
        else if (L.width < 280 || L.width > 480) achados.push('A lista tem ' + Math.round(L.width) + ' px; o certo é de 280 a 480.');
        for (const [c, nome] of [[lista, 'A lista'], [det, 'O detalhe']]) if (!/^(auto|scroll)$/.test(win.getComputedStyle(c).overflowY)) achados.push(nome + ' não rola por conta própria (overflow-y: auto): com muito conteúdo ele passa da janela.');
      }
      if (de.scrollHeight > vh + 1) achados.push('A página inteira rola ' + (de.scrollHeight - vh) + ' px além das duas colunas (a página tem ' + de.scrollHeight + ' px numa janela de ' + vh + '): a peça usa a altura da janela inteira e o topo fica de fora; use a altura que sobra.');
    }
    if (vh <= 500) {
      // molde 0.5.0: `.barra-fixa` (a barra de ação do molde) também é barra
      const barras = [...doc.querySelectorAll('.topo, .barra-baixo, .barra-fixa, [data-barra]')].filter((b) => vistoD71(b) && /^(fixed|sticky)$/.test(win.getComputedStyle(b).position));
      const soma = barras.reduce((s, b) => s + b.getBoundingClientRect().height, 0);
      if (soma > 0.35 * vh) achados.push('As barras fixas ocupam ' + Math.round(soma) + ' px de uma janela de ' + vh + ' (mais de 35%): com o celular deitado sobra pouco conteúdo.');
      const y0 = win.scrollY, x0 = win.scrollX;
      for (const b of [...doc.querySelectorAll('[data-principal], .btn.primario, button.primario')].filter(vistoD71).slice(0, 5)) {
        b.scrollIntoView({ block: 'center' });
        const r = b.getBoundingClientRect(), topo = doc.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (!topo || (topo !== b && !b.contains(topo))) achados.push('A ação "' + nomeD71(b) + '" fica escondida atrás de ' + (topo ? 'outro elemento (' + topo.tagName.toLowerCase() + ')' : 'nada') + ' com a janela de ' + vh + ' px de altura.');
      }
      win.scrollTo(x0, y0);
    }
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D71 }; }
}

function conferirManifestoD71(texto) {
  try {
    if (typeof texto !== 'string' || texto.length > 50000) return { erro: ERRO_MANIFESTO_D71 };
    let m; try { m = JSON.parse(texto); } catch (e) { return ['O manifesto não é um JSON válido.']; }
    if (m === null || typeof m !== 'object' || Array.isArray(m)) return ['O manifesto precisa ser um objeto JSON.'];
    return typeof m.orientation === 'string' && /^(portrait|landscape)/.test(m.orientation) ? ['O manifesto trava a rotação ("orientation": "' + m.orientation.slice(0, 20) + '"): tire; só uma tela que só faz sentido de um jeito (a assinatura) trava a rotação, e isso se faz na tela.'] : [];
  } catch (e) { return { erro: ERRO_MANIFESTO_D71 }; }
}
