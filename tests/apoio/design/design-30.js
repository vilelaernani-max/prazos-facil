// Topo de tela com título e uma ação (design 30). Onde a descrição da regra e esta nota divergem, vale a nota: o CSS do arquivo de regras põe a grade `48px 1fr auto` e o título sempre na coluna 2, e isso falha em dois pontos medidos num Chromium de 320 px: (1) a coluna da ação é `auto`, então uma ação de texto comprido ("Editar cadastro completo do cliente") toma a linha toda e o título fica com 0 px de largura (o nome da tela some); (2) na tela inicial, que não tem Voltar, a coluna de 48 px fica vazia e o título começa 48 px mais para dentro que o resto da página (fora da borda do conteúdo, regra 3). A regra também é de decisão ("no máximo uma ação principal", "o título usa as palavras da pessoa"), que o código não conferia. `montarTopoD30(doc, { titulo, voltar, acao, menu })` monta o topo com flex (o título leva o espaço que sobra e nunca menos que 4 rem, a ação não passa de 55% da largura, e sem Voltar não há coluna vazia), com `textContent`, até 60 letras no título, até 20 na ação e até 8 itens no menu de três pontinhos, e recusa em português o que passa disso. `conferirTopoD30(doc, { inicio })` mede o topo pronto: um só `h1`, visível, com largura de verdade e sem ficar com menos da metade do texto; o Voltar presente fora da tela inicial e ausente nela; no máximo uma ação além do Voltar e do menu; toque de 44 px em cada controle; título que parece nome técnico (`tela_cliente`, `ClienteView`, `Home`) em vez de palavra da pessoa; e o buraco à esquerda do título. Limites conhecidos: a lista de "nome técnico" também pega nome próprio legítimo (WhatsApp, iFood, eSocial, YouTube, "home office"); o topo montado aceita um título de 60 letras que a conferência reprova em 320 e 390 px; a conferência acha o topo por `.topo`, `[data-topo]` ou `header`, o primeiro visível; "palavras da pessoa" é uma regra de texto, medida só pelos nomes técnicos óbvios; o menu de três pontinhos mostra a lista e fecha com Esc e com o clique fora, mas não prende o foco; o recuo da área segura (`env(safe-area-inset-top)`) depende do aparelho e não é medido.
const ERRO_DOC_D30 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_TOPO_D30 = 'Topo inválido: passe { titulo (até 60 letras), voltar (sim ou não), acao?: { texto (até 20 letras), aoClicar? }, menu?: [{ texto, aoClicar? }] (até 8) }.';
const TECNICO_D30 = /^[a-z0-9]+([_.][a-z0-9]+)+$|^(tela|view|page|screen|home|index)\b|^(Home|Index|Screen|Page|View)$|^[A-Z][a-z]+([A-Z][a-z0-9]+)+$|^[a-z]+[A-Z]\w*$/;
const docOkD30 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelector === 'function';
const vistoD30 = (el) => { try { const r = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true }) && r.width > 0 && r.height > 0; } catch (e) { return false; } };
const limparD30 = (t, max) => (typeof t === 'string' ? t.normalize('NFC').replace(/[\p{Cc}\p{Cf}ㅤᅟᅠﾠ⠀͏]/gu, ' ').replace(/\s+/g, ' ').trim() : '');
const nomeD30 = (el) => (el.getAttribute('aria-label') || el.textContent || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 30);

// dados: { titulo, voltar, acao?: { texto, aoClicar? }, menu?: [{ texto, aoClicar? }] }. Devolve o <header class="topo-d30"> ou { erro }.
function montarTopoD30(doc, dados) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.createElement !== 'function') return { erro: ERRO_DOC_D30 };
    if (dados === null || typeof dados !== 'object') return { erro: ERRO_TOPO_D30 };
    const titulo = limparD30(dados.titulo), acao = dados.acao, menu = dados.menu === undefined ? [] : dados.menu;
    if (!titulo || Array.from(titulo).length > 60 || typeof dados.voltar !== 'boolean') return { erro: ERRO_TOPO_D30 };
    if (acao !== undefined && (acao === null || typeof acao !== 'object' || !limparD30(acao.texto) || Array.from(limparD30(acao.texto)).length > 20)) return { erro: ERRO_TOPO_D30 };
    if (!Array.isArray(menu) || menu.length > 8 || menu.some((m) => m === null || typeof m !== 'object' || !limparD30(m.texto) || Array.from(limparD30(m.texto)).length > 40)) return { erro: ERRO_TOPO_D30 };
    const fazer = (tag, classe, texto) => { const e = doc.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
    const botao = (classe, texto, aria, aoClicar) => { const b = fazer('button', classe, texto); b.type = 'button'; if (aria) b.setAttribute('aria-label', aria); if (typeof aoClicar === 'function') b.addEventListener('click', aoClicar); return b; };
    const topo = fazer('header', 'topo-d30');
    if (dados.voltar) { const v = botao('voltar-d30', '‹', 'Voltar'); topo.append(v); }
    topo.append(fazer('h1', 'titulo-d30', titulo));
    const lado = fazer('div', 'acoes-d30');
    if (acao) lado.append(botao('acao-d30', limparD30(acao.texto), '', acao.aoClicar));
    if (menu.length) {
      const lista = fazer('div', 'menu-d30'), mais = botao('mais-d30', '⋮', 'Mais opções');
      lista.setAttribute('role', 'menu'); lista.hidden = true;
      mais.setAttribute('aria-haspopup', 'menu'); mais.setAttribute('aria-expanded', 'false');
      for (const m of menu) { const item = botao('item-d30', limparD30(m.texto), '', m.aoClicar); item.setAttribute('role', 'menuitem'); lista.append(item); }
      const fora = (e) => { if (!topo.contains(e.target)) fechar(); };   // o ouvinte do documento só existe com o menu aberto
      const fechar = () => { lista.hidden = true; mais.setAttribute('aria-expanded', 'false'); doc.removeEventListener('click', fora); };
      mais.addEventListener('click', () => { lista.hidden = !lista.hidden; mais.setAttribute('aria-expanded', String(!lista.hidden)); if (lista.hidden) doc.removeEventListener('click', fora); else doc.addEventListener('click', fora); });
      topo.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !lista.hidden) { fechar(); mais.focus(); } });
      lado.append(mais, lista);
    }
    topo.append(lado);
    return topo;
  } catch (e) { return { erro: ERRO_TOPO_D30 }; }
}

// opcoes: { inicio: verdadeiro na tela inicial (não tem Voltar) }. Devolve a lista de achados ou { erro }.
function conferirTopoD30(doc, opcoes) {
  try {
    if (!docOkD30(doc)) return { erro: ERRO_DOC_D30 };
    let inicio = false;
    if (opcoes !== undefined) { if (opcoes === null || typeof opcoes !== 'object' || (opcoes.inicio !== undefined && typeof opcoes.inicio !== 'boolean')) return { erro: ERRO_DOC_D30 }; inicio = opcoes.inicio === true; }
    const topo = [...doc.querySelectorAll('.topo, [data-topo], header')].find(vistoD30);
    if (!topo) return ['Não achei o topo da tela (.topo ou header).'];
    const achados = [], h1s = [...topo.querySelectorAll('h1')].filter((h) => h.textContent.trim()), T = topo.getBoundingClientRect();
    if (h1s.length !== 1) achados.push('O topo tem ' + h1s.length + ' títulos (h1); precisa de um.');
    else {
      const h = h1s[0], r = h.getBoundingClientRect(), texto = h.textContent.trim();
      if (!vistoD30(h) || r.width < 32) achados.push('O título "' + texto.slice(0, 30) + '" ficou com ' + Math.round(r.width) + ' px de largura: a ação toma o espaço dele e o nome da tela some.');
      else if (h.scrollWidth > h.clientWidth && h.clientWidth / h.scrollWidth < 0.5) achados.push('O título "' + texto.slice(0, 30) + '" mostra só ' + Math.round(100 * h.clientWidth / h.scrollWidth) + '% do texto: deixe o título menor ou a ação mais curta.');
      if (TECNICO_D30.test(texto)) achados.push('O título "' + texto.slice(0, 30) + '" parece nome técnico: use as palavras da pessoa ("Meus clientes").');
      const primeiro = [...topo.children].find(vistoD30);
      if (inicio && !topo.querySelector('[aria-label*=Voltar i]') && r.left - T.left > 32 && primeiro === h) achados.push('Na tela inicial o título começa ' + Math.round(r.left - T.left) + ' px para dentro do topo: sobra um buraco no lugar do Voltar.');
    }
    const voltar = topo.querySelector('[aria-label*=Voltar i]');
    if (inicio && voltar && vistoD30(voltar)) achados.push('A tela inicial não tem Voltar.');
    if (!inicio && !(voltar && vistoD30(voltar))) achados.push('Falta o Voltar à esquerda.');
    const controles = [...topo.querySelectorAll('button, a[href], [role=button]')].filter(vistoD30).filter((c) => !c.closest('[role=menu]'));
    const acoes = controles.filter((c) => c !== voltar && !/mais op/i.test(c.getAttribute('aria-label') || '') && c.getAttribute('aria-haspopup') !== 'menu');
    if (acoes.length > 1) achados.push('O topo tem ' + acoes.length + ' ações (' + acoes.slice(0, 4).map((c) => '"' + nomeD30(c) + '"').join(', ') + '): deixe uma e mande o resto para o menu de três pontinhos.');
    for (const c of controles) { const r = c.getBoundingClientRect(); if (r.width < 43.5 || r.height < 43.5) achados.push('O controle "' + nomeD30(c) + '" do topo tem ' + Math.round(r.width) + ' × ' + Math.round(r.height) + ' px; o toque pede 44 × 44.'); }
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D30 }; }
}
