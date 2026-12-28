// Ficha com o mais importante no topo (design 47). Onde a descrição da regra e esta nota divergem, vale a nota: o CSS do arquivo de regras põe a fileira de ações em `overflow-x: auto` sem quebra, então numa tela de 320 px a terceira ação ("Novo check-in") fica escondida atrás da borda e só aparece quem rola essa fileira de lado (medido num Chromium de 320 px: a ação termina a 520 px), e o nome da ficha (`h1` numa grade `auto 1fr` sem `min-width: 0` nem quebra de palavra) alarga a página inteira quando é um nome comprido sem espaço (um e-mail, um nome de 70 letras): rolagem de lado na ficha toda. A regra também manda decisões que o código não conferia: "as 2 ou 3 ações mais usadas", "o alerta só quando existe e diz o que fazer", "resolve sem rolar", "blocos com título". `montarFichaD47(doc, { nome, chave, alerta, acoes, blocos })` monta a ficha com `textContent`: nome até 80 letras, até 2 informações-chave de até 40 letras, o alerta opcional com o texto (até 120 letras) e a ação dele, de 1 a 3 ações (`{ texto, href }` com endereço do site, ou `{ texto, aoClicar }`), até 6 blocos com título e linhas `{ rotulo, valor }`; recusa em português o que passa disso. `conferirFichaD47(doc, { altura })` mede a ficha pronta: um só título visível e que cabe na largura; de 1 a 3 ações, cada uma inteira à vista (nenhuma cortada por uma área que rola ou fora da tela) e com 44 px de toque; as ações e o alerta ao alcance da primeira tela (`altura`, a da janela por padrão); o alerta antes das ações e com um caminho que diz o que fazer; e cada bloco com um título (`h2`). O CSS (`design-47.css`, só dentro de `.ficha-d47`) deixa as ações quebrarem de linha, o nome quebrar palavra e as iniciais fazerem o papel da foto. Limites conhecidos: "mais usado primeiro" é decisão de quem conhece o uso e não é medida; a foto (o `img` do avatar) não é montada aqui, só as iniciais; o alerta nasce de um dado do app, então cuidar de quando ele existe é do código que chama.
const ERRO_DOC_D47 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_FICHA_D47 = 'Ficha inválida: passe { nome (até 80 letras), chave? (até 2 textos de até 40 letras), alerta? { texto (até 120 letras), acao? { texto, href } }, acoes ([{ texto (até 24 letras), href ou aoClicar }], de 1 a 3), blocos? (até 6, { titulo, linhas: [{ rotulo, valor }] }) }.';
const docOkD47 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelectorAll === 'function';
const vistoD47 = (el) => { try { const r = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true }) && r.width > 0 && r.height > 0; } catch (e) { return false; } };
const limparD47 = (t) => (typeof t === 'string' ? t.normalize('NFC').replace(/[\p{Cc}\p{Cf}ㅤᅟᅠﾠ⠀͏]/gu, ' ').replace(/\s+/g, ' ').trim() : '');
const cabeD47 = (t, max) => limparD47(t) !== '' && Array.from(limparD47(t)).length <= max;
const nossoD47 = (h) => typeof h === 'string' && h.length > 0 && h.length <= 200 && /^[/#]/.test(h) && !h.startsWith('//') && !/[\p{Cc}\s"'<>\\]/u.test(h);
const nomeD47 = (el) => (el.getAttribute('aria-label') || el.textContent || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 30);
const iniciaisD47 = (n) => { const p = limparD47(n).split(' ').filter(Boolean); return Array.from(p.length > 1 ? p[0][0] + p[p.length - 1][0] : (p[0] || '?').slice(0, 1)).join('').toLocaleUpperCase('pt-BR'); };

function montarFichaD47(doc, dados) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.createElement !== 'function') return { erro: ERRO_DOC_D47 };
    if (dados === null || typeof dados !== 'object' || !cabeD47(dados.nome, 80)) return { erro: ERRO_FICHA_D47 };
    const chave = dados.chave === undefined ? [] : dados.chave, acoes = dados.acoes, blocos = dados.blocos === undefined ? [] : dados.blocos, alerta = dados.alerta;
    if (!Array.isArray(chave) || chave.length > 2 || !chave.every((c) => cabeD47(c, 40))) return { erro: ERRO_FICHA_D47 };
    if (!Array.isArray(acoes) || acoes.length < 1 || acoes.length > 3 || !acoes.every((a) => a !== null && typeof a === 'object' && cabeD47(a.texto, 24) && (a.href === undefined ? true : nossoD47(a.href)) && (a.aoClicar === undefined || typeof a.aoClicar === 'function'))) return { erro: ERRO_FICHA_D47 };
    if (alerta !== undefined && (alerta === null || typeof alerta !== 'object' || !cabeD47(alerta.texto, 120) || (alerta.acao !== undefined && (alerta.acao === null || typeof alerta.acao !== 'object' || !cabeD47(alerta.acao.texto, 40) || !nossoD47(alerta.acao.href))))) return { erro: ERRO_FICHA_D47 };
    if (!Array.isArray(blocos) || blocos.length > 6 || !blocos.every((b) => b !== null && typeof b === 'object' && cabeD47(b.titulo, 40) && Array.isArray(b.linhas) && b.linhas.length <= 12 && b.linhas.every((l) => l !== null && typeof l === 'object' && cabeD47(l.rotulo, 40) && cabeD47(l.valor, 120)))) return { erro: ERRO_FICHA_D47 };
    const fazer = (tag, classe, texto) => { const e = doc.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
    const ficha = fazer('article', 'ficha-d47'), topo = fazer('header', 'topo-d47'), av = fazer('span', 'avatar-d47', iniciaisD47(dados.nome));
    av.setAttribute('aria-hidden', 'true');
    topo.append(av, fazer('h1', '', limparD47(dados.nome)));
    if (chave.length) topo.append(fazer('p', 'chave-d47', chave.map(limparD47).join(' · ')));
    ficha.append(topo);
    if (alerta) {
      const a = fazer('p', 'alerta-d47', limparD47(alerta.texto) + ' ');
      a.setAttribute('role', 'status');
      if (alerta.acao) { const l = fazer('a', '', limparD47(alerta.acao.texto)); l.setAttribute('href', alerta.acao.href); a.append(l); }
      ficha.append(a);
    }
    const lado = fazer('div', 'acoes-d47');
    for (const a of acoes) { const el = a.href ? fazer('a', '', limparD47(a.texto)) : fazer('button', '', limparD47(a.texto)); if (a.href) el.setAttribute('href', a.href); else { el.type = 'button'; if (a.aoClicar) el.addEventListener('click', a.aoClicar); } lado.append(el); }
    ficha.append(lado);
    blocos.forEach((b, i) => {
      const s = fazer('section'), h = fazer('h2', '', limparD47(b.titulo)), dl = fazer('dl');
      h.id = 'ficha-d47-' + i; s.setAttribute('aria-labelledby', h.id);
      for (const l of b.linhas) dl.append(fazer('dt', '', limparD47(l.rotulo)), fazer('dd', '', limparD47(l.valor)));
      s.append(h, dl); ficha.append(s);
    });
    return ficha;
  } catch (e) { return { erro: ERRO_FICHA_D47 }; }
}

// opcoes: { altura: altura da primeira tela, em px }. Devolve a lista de achados ou { erro }.
function conferirFichaD47(doc, opcoes) {
  try {
    if (!docOkD47(doc)) return { erro: ERRO_DOC_D47 };
    const win = doc.defaultView; let altura = win.innerHeight;
    if (opcoes !== undefined) { if (opcoes === null || typeof opcoes !== 'object' || (opcoes.altura !== undefined && (!Number.isFinite(opcoes.altura) || opcoes.altura < 200 || opcoes.altura > 5000))) return { erro: ERRO_DOC_D47 }; if (opcoes.altura !== undefined) altura = opcoes.altura; }
    const ficha = [...doc.querySelectorAll('.ficha-d47, .ficha, [data-ficha]')].find(vistoD47);
    if (!ficha) return ['Não achei a ficha (.ficha-d47, .ficha ou [data-ficha]).'];
    const achados = [], F = ficha.getBoundingClientRect(), vw = win.innerWidth, h1s = [...ficha.querySelectorAll('h1')].filter((h) => vistoD47(h) && h.textContent.trim());
    if (h1s.length !== 1) achados.push('A ficha tem ' + h1s.length + ' nomes (h1); precisa de um.');
    else { const r = h1s[0].getBoundingClientRect(); if (r.right > vw + 0.5 || h1s[0].scrollWidth > h1s[0].clientWidth + 1) achados.push('O nome "' + nomeD47(h1s[0]) + '" passa da largura da tela (' + vw + ' px): o nome comprido não quebra e a ficha rola de lado.'); }
    const acoes = [...ficha.querySelectorAll('.acoes-d47 :is(a, button), .ficha-acoes :is(a, button), [data-acoes] :is(a, button)')].filter(vistoD47);
    if (!acoes.length) achados.push('A ficha não tem ação: ponha de 1 a 3 ações logo abaixo do nome.');
    if (acoes.length > 3) achados.push('A ficha tem ' + acoes.length + ' ações no topo; deixe as 3 mais usadas e mande o resto para os blocos.');
    for (const a of acoes) {
      const r = a.getBoundingClientRect(); let cortada = r.right > vw + 0.5 || r.left < -0.5;
      for (let p = a.parentElement; p && p !== ficha.parentElement && !cortada; p = p.parentElement) { if (win.getComputedStyle(p).overflowX !== 'visible') { const q = p.getBoundingClientRect(); if (r.right > q.right + 0.5 || r.left < q.left - 0.5) cortada = true; } }
      if (cortada) achados.push('A ação "' + nomeD47(a) + '" fica cortada: só aparece quem rola a fileira de lado; deixe as ações quebrarem de linha.');
      if (r.width < 43.5 || r.height < 43.5) achados.push('A ação "' + nomeD47(a) + '" tem ' + Math.round(r.width) + ' × ' + Math.round(r.height) + ' px; o toque pede 44 × 44.');
      if (r.bottom - F.top > altura) achados.push('A ação "' + nomeD47(a) + '" fica abaixo da primeira tela (' + Math.round(r.bottom - F.top) + ' px da ficha contra ' + Math.round(altura) + ' px de altura): a ficha tem de resolver sem rolar.');
    }
    const alerta = [...ficha.querySelectorAll('.alerta-d47, .ficha-alerta, [data-alerta]')].find(vistoD47);
    if (alerta) {
      if (!alerta.querySelector('a[href], button')) achados.push('O alerta "' + nomeD47(alerta) + '" não diz o que fazer: ponha o caminho que resolve ("Atualizar o registro").');
      if (acoes[0] && alerta.getBoundingClientRect().top > acoes[0].getBoundingClientRect().top + 1) achados.push('O alerta aparece depois das ações: ele vem logo abaixo do nome, antes de tudo.');
    }
    for (const s of [...ficha.querySelectorAll('section')].filter(vistoD47)) if (!s.querySelector('h2, h3')) achados.push('Um bloco da ficha não tem título (h2).');
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D47 }; }
}
