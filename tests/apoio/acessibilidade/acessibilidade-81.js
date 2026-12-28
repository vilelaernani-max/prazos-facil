// Ícone que é o único sinal se vê (acessibilidade 81). Onde a descrição da regra e esta nota divergem, vale a nota: `conferirIconesA81(raiz, { minimo, temas })` acha o ícone sem texto ao lado (botão, link, aba, `summary`, rótulo) e o ícone que avisa sozinho, e mede o contraste nos dois temas, como o arquivo de regras, mas o código dele falhava em seis pontos, medidos num Chromium: (1) trocava só `data-tema="claro"` e `"escuro"`, e o app usa `data-theme="light"` e `"dark"`: o tema escuro nunca era medido e um ícone fraco só no escuro passava (os temas agora são opção, `{ atributo, valor, nome }`, com os dois nomes do app como padrão); (2) dependia de `lerCor` e `contraste` da regra 73 soltos no mesmo arquivo, e `oklch()`, `color-mix()` e `hsl()` viravam "Conferir à mão" (agora o navegador resolve qualquer cor num canvas de um pixel); (3) cor semitransparente e `fill-opacity` e `stroke-opacity` do SVG eram ignoradas, e um fundo semitransparente voltava "Conferir à mão" em vez de ser misturado com o que está atrás; (4) `minimo` NaN, 0 ou texto deixava tudo passar em silêncio, e `null` ou um elemento que não é elemento subia com `TypeError`; (5) se a conferência quebrasse no meio, o `data-tema` da página só voltava por causa de um `try/finally` que a nota mantém e testa; (6) gradiente (`url(#g)`), imagem e fundo com `background-image` agora viram "Conferir à mão" em vez de medir o fundo errado. Limites: o fundo de baixo de tudo é branco quando nenhuma caixa pinta (como a tela sem tema); só vê o que o navegador deixa ler (`getComputedStyle`); ícone dentro de `canvas` ou de imagem não se mede. Ainda não provado: alto contraste do Windows, tela no sol, iPhone e Android reais. Depois do ataque da leva 19: (1) a medida espera a cor assentar: depois de trocar o tema, as transições de `color` e `background-color` em curso são terminadas (`getAnimations().finish()`) antes de medir, de modo que o app com `transition` mede o tema novo e não o do começo da transição; (2) botão escondido pelo truque do só-leitor (caixa de 1 px com corte, ou `.screen-reader-text`) não é medido; (3) `atributo` de tema que começa com `on` é recusado. Limites que seguem: ícone-fonte sem classe `*icon*` (fa, bi) com texto conta como texto; emoji como único sinal é lido como texto; tema por atributo diferente de `data-theme` precisa de `temas`; com tema só por `@media (prefers-color-scheme)` a nota mede o tema atual nos dois (não troca o tema do aparelho).
const ERRO_A81 = 'Não deu para conferir: passe um elemento da tela e, se quiser, { minimo (de 1 a 21), temas: [{ atributo, valor, nome }] }.';
const TEMAS_A81 = [{ atributo: 'data-theme', valor: 'light', nome: 'claro' }, { atributo: 'data-theme', valor: 'dark', nome: 'escuro' }];
const ICONE_A81 = 'svg, img, i, [class~="icone"], [class*="icon"], [class*="material-symbols"]';
const FORMA_A81 = 'path, circle, rect, ellipse, line, polyline, polygon, use, text';
const DONO_A81 = 'button, a[href], [role="button"], [role="link"], [role="tab"], summary, label';
const assentarA81 = (doc) => { try { for (const a of doc.getAnimations()) if ('transitionProperty' in a) { try { a.finish(); } catch (e) { /* sem fim */ } } } catch (e) { /* sem animações */ } };   // a cor de uma transição que acabou de começar ainda é a do tema anterior
const fmtA81 = (n) => n.toFixed(2).replace('.', ',');
function corA81(doc, v) {          // qualquer cor do CSS vira [r, g, b, a] pelo navegador; null se ele não entende
  if (!v || v === 'none' || v === 'transparent') return [0, 0, 0, 0];
  const c = doc.createElement('canvas'); c.width = c.height = 1;
  const g = c.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#010203'; g.fillStyle = v;
  if (g.fillStyle === '#010203' && !/#010203|rgb\(1, 2, 3\)/i.test(v)) return null;
  g.clearRect(0, 0, 1, 1); g.fillRect(0, 0, 1, 1);
  const d = g.getImageData(0, 0, 1, 1).data;
  return [d[0], d[1], d[2], d[3] / 255];
}
const lumA81 = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const contrasteA81 = (a, b) => { const [x, y] = [lumA81(a), lumA81(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const sobreA81 = (base, c, alfa) => base.map((v, k) => c[k] * alfa + v * (1 - alfa));
function conferirIconesA81(raiz, opcoes) {
  let doc, html, guardado = [];
  try {
    if (!raiz || raiz.nodeType !== 1 || !raiz.ownerDocument || !raiz.ownerDocument.defaultView) return { erro: ERRO_A81 };
    if (opcoes !== undefined && (opcoes === null || typeof opcoes !== 'object' || Array.isArray(opcoes))) return { erro: ERRO_A81 };
    const minimo = opcoes && opcoes.minimo !== undefined ? opcoes.minimo : 3, temas = opcoes && opcoes.temas !== undefined ? opcoes.temas : TEMAS_A81;
    if (typeof minimo !== 'number' || !Number.isFinite(minimo) || minimo < 1 || minimo > 21) return { erro: ERRO_A81 };
    if (!Array.isArray(temas) || !temas.length || temas.length > 6 || !temas.every((t) => t && typeof t === 'object' && /^(?!on)[a-z][\w-]{0,40}$/i.test(t.atributo) && typeof t.valor === 'string' && t.valor.length < 40)) return { erro: ERRO_A81 };
    doc = raiz.ownerDocument; html = doc.documentElement;
    const win = doc.defaultView, cs = (el, ps) => win.getComputedStyle(el, ps || null);
    const escondido = (el) => { for (let p = el; p && p.nodeType === 1; p = p.parentElement) { const c = cs(p); if (c.display === 'none' || c.visibility === 'hidden' || /(^|\s)(sr-only|visually-hidden|visualmente-escondido|so-leitor|screen-reader-text)(\s|$)/.test(typeof p.className === 'string' ? p.className : '')) return true; if (c.overflow !== 'visible') { const r = p.getBoundingClientRect(); if (r.width <= 1 && r.height <= 1) return true; } } return false; };
    const textoVisivel = (el) => { let t = ''; const w = doc.createTreeWalker(el, win.NodeFilter.SHOW_TEXT); for (let n = w.nextNode(); n; n = w.nextNode()) if (!escondido(n.parentElement) && !n.parentElement.closest(ICONE_A81)) t += n.data; return t.trim(); };
    const nomeDe = (el) => (el.getAttribute('aria-label') || el.getAttribute('title') || (el.querySelector('[title]') && el.querySelector('[title]').getAttribute('title')) || (el.querySelector('img[alt]') && el.querySelector('img[alt]').getAttribute('alt')) || el.tagName.toLowerCase()).trim().slice(0, 60);
    const alvos = () => {
      const lista = [];
      for (const c of raiz.querySelectorAll(DONO_A81)) {
        if (c.disabled || c.getAttribute('aria-disabled') === 'true' || escondido(c) || textoVisivel(c)) continue;
        const ic = c.querySelector(ICONE_A81); if (ic) lista.push([c, ic]);
      }
      for (const ic of raiz.querySelectorAll('[role="img"][aria-label]:not(img), svg[aria-label]')) { const dono = ic.closest(DONO_A81); if (!escondido(ic) && !(dono && raiz.contains(dono))) lista.push([ic, ic]); }
      return lista;
    };
    // [cor do ícone sobre o fundo, fundo] ou null quando não dá para medir
    const medir = (ic) => {
      if (ic.tagName.toLowerCase() === 'img') return null;
      const cadeia = []; for (let p = ic; p && p.nodeType === 1; p = p.parentElement) cadeia.unshift(p);
      let fundo = [255, 255, 255], op = 1; const opDe = new Map();
      for (const p of cadeia) { const o = parseFloat(cs(p).opacity); op *= Number.isFinite(o) ? o : 1; opDe.set(p, op); }
      for (const p of cadeia) {
        const c = cs(p); if (c.backgroundImage && c.backgroundImage !== 'none') return null;
        const b = corA81(doc, c.backgroundColor); if (!b) return null;
        if (b[3] > 0) fundo = sobreA81(fundo, b, b[3] * opDe.get(p));
      }
      const formas = ic.closest('svg') ? [ic, ...ic.querySelectorAll(FORMA_A81)].filter((f) => f.matches(FORMA_A81) || !f.querySelector(FORMA_A81)) : [ic], cores = [];
      for (const f of formas) {
        const c = cs(f), svg = !!f.closest('svg');
        const tinta = svg ? (c.stroke !== 'none' && parseFloat(c.strokeWidth) !== 0 ? [c.stroke, c.strokeOpacity] : [c.fill, c.fillOpacity]) : [c.color, 1];
        const k = corA81(doc, tinta[0]); if (!k) return null;
        let o = opDe.get(ic); for (let q = f; q && q !== ic; q = q.parentElement) o *= parseFloat(cs(q).opacity);
        const alfa = k[3] * (parseFloat(tinta[1]) || 0) * (Number.isFinite(o) ? o : 1);
        if (alfa > 0) cores.push(sobreA81(fundo, k, alfa));
      }
      return cores.length ? { fundo, pior: Math.min(...cores.map((c) => contrasteA81(c, fundo))) } : { fundo, pior: Infinity };
    };
    const notas = new Map();
    guardado = temas.map((t) => [t.atributo, html.getAttribute(t.atributo)]);
    for (const t of temas) {
      html.setAttribute(t.atributo, t.valor); assentarA81(doc);
      for (const [dono, ic] of alvos()) {
        if (!notas.has(dono)) notas.set(dono, { nome: nomeDe(dono), por: [] });
        const m = medir(ic); notas.get(dono).por.push([t.nome || t.valor, m]);
      }
    }
    const erros = [];
    for (const { nome, por } of notas.values()) {
      if (por.some(([, m]) => m === null)) { erros.push('"' + nome + '" (ícone): Conferir à mão (imagem, gradiente ou fundo que não dá para medir aqui)'); continue; }
      const ruins = por.filter(([, m]) => m.pior < minimo);
      if (!ruins.length) continue;
      const onde = ruins.length === por.length && por.length > 1 ? 'nos dois temas' : ruins.map(([t]) => 'no tema ' + t).join(' e ');
      erros.push('"' + nome + '" (ícone): ' + [...new Set(ruins.map(([, m]) => fmtA81(m.pior) + ':1'))].join(' e ') + ' contra o fundo ' + onde + '; precisa de ' + String(minimo).replace('.', ',') + ':1. Use uma cor mais escura no claro e mais clara no escuro');
    }
    return erros;
  } catch (e) { return { erro: ERRO_A81 }; }
  finally { try { for (const [a, v] of guardado) { if (v === null) html.removeAttribute(a); else html.setAttribute(a, v); } } catch (e) { /* a página some junto */ } }
}
