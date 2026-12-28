// O tipo de escolha certo para cada número de opções (design 42). Onde a descrição da regra e esta nota divergem, vale a nota: a regra diz "de seis a uns quinze" e "acima disso" sem dizer onde está a linha (a nota põe: de 2 a 5 à vista, de 6 a 15 numa lista que abre, de 16 em diante um campo que filtra), e não diz o que fazer com uma opção só (não é escolha: a nota recusa). O CSS dos botões lado a lado (`.segmentos`, `inline-flex` sem quebra) faz 5 opções de nome comprido ("Cartão de crédito", "Cartão de débito") passarem da tela de 320 px e criarem rolagem de lado (medido: a fileira passa de 600 px), e o texto da opção não quebra palavra comprida. `escolherTipoD42(quantidade, { liga })` devolve `interruptor` (ligar e desligar uma coisa só), `segmentos`, `lista` ou `busca`, e recusa com `{ erro }` em português quantidade que não é inteiro de 2 a 100.000. `montarEscolhaD42(doc, { nome, rotulo, opcoes, marcada, liga })` monta o controle certo com `textContent`: botões lado a lado em `fieldset` com `legend`, a mais comum (`marcada`, ou a primeira) já marcada; `select` de rótulo ligado; campo de busca com `datalist`; e o interruptor (`role="switch"`). `conferirEscolhaD42(doc)` olha a tela pronta: grupo de bolinhas com mais de 5 opções, `select` com até 5 (ou com mais de 15 sem filtro), campo de busca com poucas opções, "Sim"/"Não" em bolinhas que pedem um interruptor, opção única, grupo sem `legend`, campo sem rótulo, toque de 44 px e controle que passa da largura da tela. O CSS (`design-42.css`, só dentro de `.segmentos-d42`) deixa os botões quebrarem de linha e a palavra comprida quebrar. Limites conhecidos: o `datalist` dos celulares mostra a lista do jeito do sistema (conferir no aparelho); "ordem pelo uso" é decisão da tela e não é medida; 2000 opções no máximo por controle.
const ERRO_DOC_D42 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_QTD_D42 = 'Quantidade inválida: passe o número de opções (inteiro de 2 a 100.000) ou { liga: true } para ligar e desligar uma coisa.';
const ERRO_ESC_D42 = 'Escolha inválida: passe { nome (letras, números, - e _), rotulo (até 80 letras), opcoes: [{ valor, texto }] (de 2 a 2000, valores diferentes, texto até 60 letras), marcada? (um dos valores) } ou { nome, rotulo, liga: true }.';
const docOkD42 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelectorAll === 'function';
const vistoD42 = (el) => { try { const r = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true }) && r.width > 0 && r.height > 0; } catch (e) { return false; } };
const limparD42 = (t) => (typeof t === 'string' ? t.normalize('NFC').replace(/[\p{Cc}\p{Cf}ㅤᅟᅠﾠ⠀͏]/gu, ' ').replace(/\s+/g, ' ').trim() : '');
const nomeD42 = (el) => ((el.labels && el.labels[0] ? el.labels[0].textContent : '') || el.getAttribute('aria-label') || el.name || el.id || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 30);

function escolherTipoD42(quantidade, opcoes) {
  try {
    if (opcoes !== undefined && (opcoes === null || typeof opcoes !== 'object' || (opcoes.liga !== undefined && typeof opcoes.liga !== 'boolean'))) return { erro: ERRO_QTD_D42 };
    if (opcoes && opcoes.liga === true) return 'interruptor';
    if (!Number.isInteger(quantidade) || quantidade < 2 || quantidade > 100000) return { erro: ERRO_QTD_D42 };
    return quantidade <= 5 ? 'segmentos' : quantidade <= 15 ? 'lista' : 'busca';
  } catch (e) { return { erro: ERRO_QTD_D42 }; }
}

function montarEscolhaD42(doc, dados) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.createElement !== 'function') return { erro: ERRO_DOC_D42 };
    if (dados === null || typeof dados !== 'object' || typeof dados.nome !== 'string' || !/^[A-Za-z0-9_-]{1,40}$/.test(dados.nome)) return { erro: ERRO_ESC_D42 };
    const rotulo = limparD42(dados.rotulo), nome = dados.nome, liga = dados.liga === true;
    if (!rotulo || Array.from(rotulo).length > 80) return { erro: ERRO_ESC_D42 };
    const fazer = (tag, classe, texto) => { const e = doc.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
    if (liga) { const l = fazer('label', 'interruptor-d42'), i = fazer('input'); i.type = 'checkbox'; i.name = nome; i.setAttribute('role', 'switch'); l.append(i, fazer('span', '', rotulo)); return l; }
    const lista = dados.opcoes;
    if (!Array.isArray(lista) || lista.length < 2 || lista.length > 2000) return { erro: ERRO_ESC_D42 };
    const ops = lista.map((o) => (o !== null && typeof o === 'object' && typeof o.valor === 'string' && o.valor.length > 0 && o.valor.length <= 60 && limparD42(o.texto) && Array.from(limparD42(o.texto)).length <= 60 ? { valor: o.valor, texto: limparD42(o.texto) } : null));
    if (ops.some((o) => o === null) || new Set(ops.map((o) => o.valor)).size !== ops.length) return { erro: ERRO_ESC_D42 };
    const marcada = dados.marcada === undefined ? ops[0].valor : dados.marcada;
    if (typeof marcada !== 'string' || !ops.some((o) => o.valor === marcada)) return { erro: ERRO_ESC_D42 };
    const tipo = escolherTipoD42(ops.length), id = 'escolha-d42-' + nome;
    if (tipo === 'segmentos') {
      const f = fazer('fieldset', 'escolha-d42'), g = fazer('div', 'segmentos-d42');
      f.append(fazer('legend', '', rotulo), g);
      for (const o of ops) { const l = fazer('label'), i = fazer('input'); i.type = 'radio'; i.name = nome; i.value = o.valor; i.checked = o.valor === marcada; l.append(i, fazer('span', '', o.texto)); g.append(l); }
      return f;
    }
    const caixa = fazer('div', 'escolha-d42'), l = fazer('label', '', rotulo); l.setAttribute('for', id);
    if (tipo === 'lista') {
      const s = fazer('select'); s.id = id; s.name = nome;
      for (const o of ops) { const op = fazer('option', '', o.texto); op.value = o.valor; op.selected = o.valor === marcada; s.append(op); }
      caixa.append(l, s);
    } else {
      const i = fazer('input'), d = fazer('datalist'); i.id = id; i.name = nome; i.type = 'search'; i.setAttribute('list', id + '-opcoes'); i.setAttribute('autocomplete', 'off'); d.id = id + '-opcoes';
      for (const o of ops) { const op = fazer('option'); op.value = o.texto; d.append(op); }
      caixa.append(l, i, d);
    }
    return caixa;
  } catch (e) { return { erro: ERRO_ESC_D42 }; }
}

// Devolve a lista de achados ou { erro }.
function conferirEscolhaD42(doc) {
  try {
    if (!docOkD42(doc)) return { erro: ERRO_DOC_D42 };
    const achados = [], vw = doc.defaultView.innerWidth, grupos = new Map();
    const alvo44 = (el, nome) => { const r = el.getBoundingClientRect(); if (r.height < 43.5 || r.width < 43.5) achados.push('A opção "' + nome + '" tem ' + Math.round(r.width) + ' × ' + Math.round(r.height) + ' px; o toque pede 44 × 44.'); };
    for (const r of [...doc.querySelectorAll('input[type=radio]')].slice(0, 2000)) { const k = r.name + '|' + (r.form ? [...doc.querySelectorAll('form')].indexOf(r.form) : -1); (grupos.get(k) || grupos.set(k, []).get(k)).push(r); }
    for (const rs of grupos.values()) {
      const vistos = rs.filter((r) => vistoD42(r) || (r.labels[0] && vistoD42(r.labels[0])));
      if (!vistos.length) continue;
      const nome = (vistos[0].closest('fieldset')?.querySelector('legend')?.textContent || vistos[0].name || 'grupo').trim().slice(0, 30);
      if (vistos.length < 2) achados.push('O grupo "' + nome + '" tem uma opção só: com uma opção não há o que escolher.');
      if (vistos.length > 5) achados.push('O grupo "' + nome + '" mostra ' + vistos.length + ' opções de uma vez; acima de 5 use uma lista que abre.');
      if (vistos.length === 2 && vistos.every((r) => /^(sim|n[aã]o|ligado|desligado|ativo|inativo)$/i.test(r.labels[0] ? r.labels[0].textContent.trim() : ''))) achados.push('O grupo "' + nome + '" é de sim ou não: ligar e desligar uma coisa só é um interruptor.');
      if (!vistos[0].closest('fieldset')?.querySelector('legend')) achados.push('O grupo "' + nome + '" não tem legend: sem ela quem usa leitor de tela não sabe o que está escolhendo.');
      for (const r of vistos) alvo44(r.labels[0] || r, (r.labels[0] ? r.labels[0].textContent : r.value).trim().slice(0, 30));
    }
    for (const s of [...doc.querySelectorAll('select')].filter(vistoD42).slice(0, 200)) {
      const n = [...s.options].filter((o) => o.value !== '' && !o.disabled).length;
      if (n && n <= 5) achados.push('A lista "' + nomeD42(s) + '" abre para escolher entre ' + n + ' opções; de 2 a 5 elas ficam à vista.');
      if (n > 15) achados.push('A lista "' + nomeD42(s) + '" abre com ' + n + ' opções; acima de 15 use um campo que filtra enquanto se digita.');
      if (![...s.labels].some((x) => x.textContent.trim()) && !s.getAttribute('aria-label')) achados.push('A lista "' + nomeD42(s) + '" não tem rótulo.');
      alvo44(s, nomeD42(s));
    }
    for (const i of [...doc.querySelectorAll('input[list]')].filter(vistoD42).slice(0, 200)) {
      const d = doc.getElementById(i.getAttribute('list')), n = d ? d.options.length : 0;
      if (d && n && n <= 15) achados.push('O campo "' + nomeD42(i) + '" filtra entre ' + n + ' opções; até 15 uma lista que abre basta.');
      if (![...i.labels].some((x) => x.textContent.trim()) && !i.getAttribute('aria-label')) achados.push('O campo "' + nomeD42(i) + '" não tem rótulo.');
    }
    for (const s of [...doc.querySelectorAll('input[role=switch]')].filter((x) => vistoD42(x) || (x.labels[0] && vistoD42(x.labels[0]))).slice(0, 200)) { if (![...s.labels].some((x) => x.textContent.trim()) && !s.getAttribute('aria-label')) achados.push('O interruptor não tem nome.'); else alvo44(s.labels[0] || s, nomeD42(s)); }
    const raizes = [...doc.querySelectorAll('.segmentos-d42, .segmentos, fieldset')].filter(vistoD42);
    for (const g of raizes) if (g.scrollWidth > g.clientWidth + 1 || g.getBoundingClientRect().right > vw + 0.5) achados.push('As opções de "' + (g.closest('fieldset')?.querySelector('legend')?.textContent || 'um grupo').trim().slice(0, 30) + '" passam da largura do espaço que têm: deixe as opções quebrarem de linha.');
    return [...new Set(achados)];
  } catch (e) { return { erro: ERRO_DOC_D42 }; }
}
