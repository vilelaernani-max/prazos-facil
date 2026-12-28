// Barras presas nunca tomam mais de um terço da tela (acessibilidade 70). Onde a descrição da regra e esta nota divergem, vale a nota: `barrasPresasA70`, `alturaPresaA70`, `soltarBarrasComZoomA70` e `conferirBarrasFixasA70` seguem o mesmo método, mas o código do arquivo de regras falhava em sete pontos, medidos num Chromium: (1) uma gaveta fechada com `transform: translateX(-100%)`, fora da tela, contava como barra presa de 100% da altura (900 px numa tela de 844) e soltava todas as barras o tempo todo (agora o que está fora da tela dos lados não conta); (2) um menu lateral fixo (trilho) de 60 px de largura também contava a altura inteira (agora só conta barra que cobre ao menos metade da largura da tela); (3) duas barras uma sobre a outra somavam 200 px onde ocupam 100 (agora a conta é do espaço ocupado, sem repetir); (4) a conferência da casca que tem a altura da tela (`height: 100vh` com `overflow: hidden`) nunca achava nada, porque o navegador devolve a altura sempre em `px`, nunca em `vh` (agora a conta é pela medida: altura igual à da tela e conteúdo maior que ela); (5) `limite` com NaN, zero ou maior que 1 fazia a vigia nunca soltar, em silêncio (agora é erro); (6) ligar a vigia duas vezes deixava dois ouvintes de `resize` (agora a segunda troca a primeira); (7) `null` subia com `TypeError`, e uma exceção no meio da conferência deixava a classe `barras-soltas` ligada para sempre (agora volta `{ erro }` e a classe é restaurada). Limites: mede só o que o navegador pinta agora, na janela de agora; barra `sticky` só conta quando está grudada na borda; a vigia só mede ao abrir e a cada `resize` (o zoom do navegador dispara o `resize`), não quando uma barra nova aparece. Ainda não provado: zoom de 400% de verdade no Safari e no Chrome do celular, teclado aberto e rotação (a nota lê `innerHeight`, que muda nesses casos, mas o teste aqui só o muda pelo tamanho da janela). Depois do ataque da leva 19: (1) a vigia também olha o estilo da raiz e o que muda no corpo (filho novo, `style`, `class`, `hidden`), no máximo uma medida a cada 100 ms, além do `resize`: letra grande feita mudando o `font-size` da raiz depois de carregar, ou barra que chega depois de ligar a vigia, solta as barras como o zoom do navegador solta; `parar()` também desliga esse olhar; (2) na demonstração, quando as barras cabem em um terço da tela, a lista não repete que “continuam presas com zoom” (só a casca de altura fixa, que vale em qualquer caso). Limites que seguem: barra com `opacity:0`, `clip-path:inset(100%)`, `content-visibility:hidden` ou `pointer-events:none` conta como presa (conservador: pode soltar o app sem necessidade); o olhar de 100 ms não vê mudança que só vem de folha de estilo trocada ou de `@media`, que o `resize` ou a próxima medida pegam.
const ERRO_DOC_A70 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_LIMITE_A70 = 'Não deu para medir: o limite é um número maior que 0 e até 1 (um terço é 0,33).';
const FORA_DA_CONTA_A70 = 'dialog, .pular, .so-leitor, [hidden], [data-fixa-ok], [aria-live], [role="status"], [role="alert"]';
const docA70 = (d) => { try { return d !== null && typeof d === 'object' && typeof d.querySelectorAll === 'function' && !!d.body && !!d.documentElement && !!d.defaultView && typeof d.defaultView.getComputedStyle === 'function'; } catch (e) { return false; } };
const vigiasA70 = new WeakMap();

function escondidoA70(el, win) {
  for (let e = el; e && e.nodeType === 1; e = e.parentElement) {
    const cs = win.getComputedStyle(e);
    if (cs.display === 'none' || cs.visibility === 'hidden') return true;
  }
  return false;
}
function nomeDaBarraA70(el) {
  const classe = (el.getAttribute('class') || '').split(/\s+/).filter((c) => c && c !== 'barras-soltas')[0];
  return el.tagName.toLowerCase() + (el.id ? '#' + el.id : '') + (classe ? '.' + classe : '');
}

// Barras que estão presas agora: fixed, sticky grudado na borda, ou marcadas com data-fixa. O que está fora da tela, dos lados, não está presando nada.
function barrasPresasA70(doc) {
  try {
    if (doc === undefined) doc = document;
    if (!docA70(doc)) return { erro: ERRO_DOC_A70 };
    const win = doc.defaultView, H = win.innerHeight, L = win.innerWidth, achadas = [];
    const soltas = doc.documentElement.classList.contains('barras-soltas');
    for (const el of doc.body.querySelectorAll('*')) {
      if (el.closest(FORA_DA_CONTA_A70) || achadas.some((a) => a.contains(el))) continue;
      const cs = win.getComputedStyle(el), pos = cs.position || 'static';
      if (pos === 'static' && (!el.hasAttribute('data-fixa') || soltas)) continue;
      if (escondidoA70(el, win)) continue;
      const r = el.getBoundingClientRect();
      if (r.height <= 0 || r.bottom <= 0 || r.top >= H || r.right <= 0 || r.left >= L) continue;
      let presa = pos === 'fixed' || pos === 'static';
      if (pos === 'sticky') {
        const cima = parseFloat(cs.top), baixo = parseFloat(cs.bottom);
        presa = (!isNaN(cima) && r.top <= cima + 1) || (!isNaN(baixo) && r.bottom >= H - baixo - 1);
      }
      if (presa) achadas.push(el);
    }
    return achadas;
  } catch (e) { return { erro: ERRO_DOC_A70 }; }
}

// O espaço da tela que as barras ocupam: só as que cobrem metade da largura ou mais, e sem contar duas vezes onde uma está sobre a outra.
function alturaPresaA70(doc) {
  try {
    if (doc === undefined) doc = document;
    const barras = barrasPresasA70(doc);
    if (!Array.isArray(barras)) return barras;
    const win = doc.defaultView, H = win.innerHeight, L = win.innerWidth;
    const faixas = barras.map((el) => el.getBoundingClientRect()).filter((r) => r.width >= L / 2).map((r) => [Math.max(r.top, 0), Math.min(r.bottom, H)]).sort((a, b) => a[0] - b[0]);
    let soma = 0, fim = -Infinity;
    for (const [de, ate] of faixas) { if (ate <= fim) continue; soma += ate - Math.max(de, fim); fim = ate; }
    return soma;
  } catch (e) { return { erro: ERRO_DOC_A70 }; }
}

// Mede sem mexer na página: quanto as barras ocupam, de quanto é a tela, e se passa do limite.
function medirBarrasA70(doc, limite) {
  try {
    if (doc === undefined) doc = document;
    if (limite === undefined) limite = 1 / 3;
    if (typeof limite !== 'number' || !(limite > 0 && limite <= 1)) return { erro: ERRO_LIMITE_A70 };
    const altura = alturaPresaA70(doc);
    if (typeof altura !== 'number') return altura;
    const tela = doc.defaultView.innerHeight;
    return { altura: Math.round(altura), tela, passou: altura > tela * limite, barras: barrasPresasA70(doc).map(nomeDaBarraA70) };
  } catch (e) { return { erro: ERRO_DOC_A70 }; }
}

// Liga a vigia: mede ao abrir e a cada mudança de tamanho (o zoom do navegador muda o innerHeight). Ligar de novo troca a vigia antiga.
function soltarBarrasComZoomA70(opcoes) {
  try {
    if (opcoes === undefined) opcoes = {};
    if (opcoes === null || typeof opcoes !== 'object') return { erro: ERRO_DOC_A70 };
    const limite = opcoes.limite === undefined ? 1 / 3 : opcoes.limite, doc = opcoes.doc === undefined ? document : opcoes.doc;
    if (typeof limite !== 'number' || !(limite > 0 && limite <= 1)) return { erro: ERRO_LIMITE_A70 };
    if (!docA70(doc)) return { erro: ERRO_DOC_A70 };
    const win = doc.defaultView, html = doc.documentElement;
    if (typeof win.requestAnimationFrame !== 'function' || typeof win.addEventListener !== 'function') return { erro: ERRO_DOC_A70 };
    if (vigiasA70.has(win)) vigiasA70.get(win).parar();
    function medir() {
      html.classList.remove('barras-soltas');
      const m = medirBarrasA70(doc, limite);
      if (m.erro) return false;
      if (m.passou) {
        html.classList.add('barras-soltas');
        const sobra = medirBarrasA70(doc, limite);
        if (sobra.passou) console.warn('Regra 70: continuam presas com zoom:', sobra.barras.join(', '));
        return true;
      }
      return false;
    }
    const aoMudar = () => win.requestAnimationFrame(medir);
    win.addEventListener('resize', aoMudar);
    // Letra grande não dispara resize e barra que chega depois também não: olha o estilo da raiz e o que muda no corpo, no máximo uma medida a cada 100 ms.
    let espera = 0;
    const depois = () => { if (!espera) espera = win.setTimeout(() => { espera = 0; medir(); }, 100); };
    const olhos = typeof win.MutationObserver === 'function' ? new win.MutationObserver(depois) : null;
    if (olhos) { olhos.observe(html, { attributes: true, attributeFilter: ['style'] }); olhos.observe(doc.body, { attributes: true, attributeFilter: ['style', 'class', 'hidden'], childList: true, subtree: true }); }
    const vigia = { medir, parar: () => { win.removeEventListener('resize', aoMudar); if (olhos) olhos.disconnect(); win.clearTimeout(espera); } };
    vigiasA70.set(win, vigia);
    medir();
    return vigia;
  } catch (e) { return { erro: ERRO_DOC_A70 }; }
}

function rolaPorDentroA70(el, win) {
  for (let e = el.parentElement; e && e !== el.ownerDocument.body; e = e.parentElement) {
    const cs = win.getComputedStyle(e);
    if ([cs.overflow, cs.overflowX, cs.overflowY].some((v) => /auto|scroll|hidden|clip/.test(v))) return true;
  }
  return false;
}

// Conferência: tudo o que fica preso na tela precisa soltar com html.barras-soltas, e a casca do app com a altura da tela precisa virar página.
function conferirBarrasFixasA70(doc) {
  let html = null, ja = true;
  try {
    if (doc === undefined) doc = document;
    if (!docA70(doc)) return { erro: ERRO_DOC_A70 };
    const win = doc.defaultView, problemas = [], H = win.innerHeight;
    html = doc.documentElement; ja = html.classList.contains('barras-soltas');
    const presas = [], todos = [html, doc.body, ...doc.body.querySelectorAll('*')];
    for (const el of todos) {
      if (el !== html && el !== doc.body && (el.closest(FORA_DA_CONTA_A70) || escondidoA70(el, win))) continue;
      const cs = win.getComputedStyle(el), r = el.getBoundingClientRect();
      if ((cs.position === 'fixed' && r.right > 0 && r.left < win.innerWidth) || (cs.position === 'sticky' && !rolaPorDentroA70(el, win))) presas.push(el);
    }
    html.classList.add('barras-soltas');
    for (const el of presas) {
      const p = win.getComputedStyle(el).position;
      if (p === 'fixed' || p === 'sticky') problemas.push(nomeDaBarraA70(el) + ': continua presa na tela com zoom grande (' + p + ')');
    }
    for (const el of todos) {                                 // casca: tem a altura da tela e o conteúdo é maior que ela
      if (el !== html && el !== doc.body && (el.closest(FORA_DA_CONTA_A70) || escondidoA70(el, win))) continue;
      const cs = win.getComputedStyle(el), r = el.getBoundingClientRect();
      if (Math.abs(r.height - H) <= 2 && [cs.overflow, cs.overflowY].some((v) => /hidden|clip|auto|scroll/.test(v)) && el.scrollHeight > el.clientHeight + 1)
        problemas.push(nomeDaBarraA70(el) + ': casca com a altura da tela e conteúdo maior que ela, sem deixar a página rolar; com zoom, o conteúdo vira uma janelinha');
    }
    return problemas;
  } catch (e) { return { erro: ERRO_DOC_A70 }; }
  finally { if (html && !ja) html.classList.remove('barras-soltas'); }
}
