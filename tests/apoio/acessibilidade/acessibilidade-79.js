// Letra mínima de 12 px (acessibilidade 79). Onde a descrição da regra e esta nota divergem, vale a nota: `conferirLetraMinimaA79(raiz, { minimo })` mede no navegador, como o arquivo de regras, mas o código dele falhava em seis pontos, medidos num Chromium: (1) texto de gráfico SVG com `viewBox` usava só a largura (300 de 100 dava escala 3), mas o desenho se ajusta pelo menor dos dois lados: 10 px de letra que na tela são 10 viraram "30 px" e passaram; agora a escala vem da matriz real do desenho (`getScreenCTM`); (2) campo (`input`, `textarea`, `select`) com `placeholder` ou valor em 9 px não era lido, porque não é nó de texto; (3) texto que vem do CSS (`::before` e `::after` com `content`) não era lido; (4) `zoom` do CSS era ignorado: 13 px com `zoom: .5` são 6,5 px na tela e passavam; (5) `minimo` NaN, 0 ou texto deixava tudo passar em silêncio, e `null` ou um elemento que não é elemento subia com `TypeError`; (6) a conta de `rem`, `em`, `vw`, `clamp` e `calc` com `Function` era código dobrado: o navegador já entrega o tamanho em px, então a nota usa só `getComputedStyle` (e não roda `Function`). Limites: mede a tela de agora (para valer em 320 px, abra a tela com a janela de 320 px, como faz a prova de tela); não vê texto dentro de imagem nem de `canvas`; a letra do sistema (tamanho do texto do aparelho) só vale se o aparelho a passar ao navegador. A regra de CSS do arquivo de regras (`max(0.75rem, 12px)`) não entra no app: mudaria componentes que já estão prontos. Ainda não provado: a letra grande do sistema no iPhone e no Android, texto de gráfico em aparelho real. Depois do ataque da leva 19: (1) o texto de dica (placeholder) é medido pelo tamanho do `::placeholder`, não pelo do campo (`::placeholder{font-size:10px}` num campo de 16 px é acusado); (2) texto escondido por caixa de 1 px com corte (o truque do só-leitor, com qualquer nome de classe), por `content-visibility:hidden`, por `<details>` fechado ou o `.screen-reader-text` não é mais acusado, e o texto que é só letra invisível (U+200B) também não. Limites que seguem: `::first-letter`, `::marker`, `font-variant: small-caps` e shadow DOM e iframe não são medidos; a largura em `vw` é a da janela de agora.
const ERRO_A79 = 'Não deu para conferir: passe um elemento da tela e, se quiser, { minimo } (um número de 1 a 100).';
const MAX_NOS_A79 = 20000;
const fmtA79 = (n) => (Math.round(n * 10) / 10).toString().replace('.', ',');
function escalaA79(el, win) {
  let k = 1;
  for (let p = el; p && p.nodeType === 1; p = p.parentElement) {
    const c = win.getComputedStyle(p);
    if (c.transform && c.transform !== 'none') { const m = new win.DOMMatrix(c.transform); k *= Math.hypot(m.c, m.d) || 0; }
    if (c.scale && c.scale !== 'none') { const s = c.scale.trim().split(/\s+/).map(Number); k *= (s[1] ?? s[0]) || 0; }
    const z = parseFloat(c.zoom); if (z > 0 && z !== 1) k *= z;
  }
  return k;
}
function escondidoA79(el, win) {
  for (let p = el; p && p.nodeType === 1; p = p.parentElement) {
    const c = win.getComputedStyle(p);
    if (c.display === 'none' || c.visibility === 'hidden') return true;
    if (/(^|\s)(sr-only|visually-hidden|visualmente-escondido|so-leitor|screen-reader-text)(\s|$)/.test(typeof p.className === 'string' ? p.className : '')) return true;
    if (c.contentVisibility === 'hidden' || (p.parentElement && p.parentElement.tagName === 'DETAILS' && !p.parentElement.open && p.tagName !== 'SUMMARY')) return true;   // <details> fechado e content-visibility
    if (c.overflow !== 'visible') { const r = p.getBoundingClientRect(); if (r.width <= 1 && r.height <= 1) return true; }   // caixa de 1 px que corta o texto (o truque do só-leitor)
  }
  return false;
}
function conferirLetraMinimaA79(raiz, opcoes) {
  try {
    if (!raiz || raiz.nodeType !== 1 || !raiz.ownerDocument || !raiz.ownerDocument.defaultView) return { erro: ERRO_A79 };
    if (opcoes !== undefined && (opcoes === null || typeof opcoes !== 'object' || Array.isArray(opcoes))) return { erro: ERRO_A79 };
    const minimo = opcoes && opcoes.minimo !== undefined ? opcoes.minimo : 12;
    if (typeof minimo !== 'number' || !Number.isFinite(minimo) || minimo < 1 || minimo > 100) return { erro: ERRO_A79 };
    const doc = raiz.ownerDocument, win = doc.defaultView, erros = [], vistos = new Set();
    let nos = 0;
    const nome = (el) => el.tagName.toLowerCase() + (el.classList && el.classList.length ? '.' + [...el.classList].join('.') : '');
    const mede = (el, texto, pseudo) => {
      const fs = parseFloat(win.getComputedStyle(el, pseudo || null).fontSize);
      let k = escalaA79(el, win);
      if (el.ownerSVGElement && typeof el.getScreenCTM === 'function') { const m = el.getScreenCTM(); k = m ? Math.hypot(m.c, m.d) : k; }
      const onde = '"' + texto.replace(/\s+/g, ' ').trim().slice(0, 30) + '" (' + nome(el) + (pseudo || '') + ')';
      if (!Number.isFinite(fs) || !Number.isFinite(k)) { erros.push(onde + ': Conferir à mão (o tamanho da letra não dá para medir aqui)'); return; }
      const px = fs * k;
      if (px < minimo - 0.05) erros.push(onde + ': ' + fmtA79(px) + ' px; o mínimo é ' + fmtA79(minimo) + ' px. Use max(0.75rem, 12px)');
    };
    const pula = (el) => !el || el.closest('script, style, noscript, template, title, [data-letra-ok]') || escondidoA79(el, win);
    const andar = doc.createTreeWalker(raiz, win.NodeFilter.SHOW_TEXT);
    for (let n = andar.nextNode(); n; n = andar.nextNode()) {
      const el = n.parentElement;
      if (!n.data.replace(/[\u200b-\u200d\u2060\ufeff]/g, '').trim() || !el || vistos.has(el)) continue;
      if (++nos > MAX_NOS_A79) { erros.push('Não conferido: a tela tem mais de ' + MAX_NOS_A79 + ' textos; confira por partes'); break; }
      if (pula(el)) continue;
      vistos.add(el); mede(el, n.data);
    }
    for (const el of raiz.querySelectorAll('input, textarea, select, *')) {
      if (++nos > MAX_NOS_A79) break;
      if (el.matches('input, textarea, select') && !/^(checkbox|radio|hidden|file|range|color|image)$/.test(el.type) && !pula(el)) {
        const texto = el.value || el.getAttribute('placeholder') || '';
        if (texto.trim() && !vistos.has(el)) { vistos.add(el); mede(el, texto, el.value ? undefined : '::placeholder'); }
      }
      for (const ps of ['::before', '::after']) {
        const c = win.getComputedStyle(el, ps).content;
        if (c && c !== 'none' && c !== 'normal' && c !== '""' && !pula(el)) mede(el, c.replace(/^["']|["']$/g, ''), ps);
      }
    }
    return erros;
  } catch (e) { return { erro: ERRO_A79 }; }
}
