// Texto cortado com reticências sempre tem onde ser lido inteiro, no toque e no teclado (acessibilidade 69). Diferenças para o código do arquivo de regras: (1) o CSS usava `--foco`, que o app não tem: a declaração toda caía e o texto
// abrível ficava SEM anel de foco no teclado (a regra `[data-abre-inteiro]:focus-visible` apagava o anel da família); agora `var(--accent)`; (2) um trecho cortado com um link dentro virava `role="button"` com um link dentro (dois
// controles em um, e o toque no link também abria o texto): quem tem controle dentro não é tornado abrível; (3) soltar o mouse depois de selecionar o texto para copiar abria e fechava o texto: com texto selecionado, o clique
// não alterna. (4) o texto que só passa a ser cortado depois da chamada (a pessoa gira o celular, aumenta o zoom, abre a aba ou a sanfona) ficava cortado e sem como abrir: cada texto que coube é observado e vira abrível quando deixa de caber;
// (5) o cabeçalho (`h1` a `h6`) cortado virava `role="button"` e deixava de ser título para o leitor: agora o botão fica dentro do cabeçalho. O resto, os três tamanhos de corte, `aria-expanded`, Enter e espaço, o `title` que sai e a conferência de CI, é do arquivo.
// Uso: `abrirCortados(document.querySelector('main'))` depois de montar a lista. Chamar de novo não duplica.
const observadorDeCortes = new WeakMap();                           // documento -> o ResizeObserver dos textos que ainda cabem
function olharCorte(el) {                                           // true quando acaba de virar abrível
  if (el.closest('a[href], button') || el.hasAttribute('data-abre-inteiro') || el.querySelector('a[href], button, input, select, textarea, [tabindex]')) return false;
  const doc = el.ownerDocument;
  if (el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight) {   // coube hoje: observa, porque com giro, zoom ou aba aberta pode deixar de caber
    if (!observadorDeCortes.has(doc)) observadorDeCortes.set(doc, new doc.defaultView.ResizeObserver((lista) => { for (const x of lista) olharCorte(x.target); }));
    observadorDeCortes.get(doc).observe(el); return false;
  }
  observadorDeCortes.get(doc)?.unobserve(el);
  const titulo = /^H[1-6]$/.test(el.tagName);
  const botao = titulo ? Object.assign(doc.createElement('button'), { type: 'button', className: 'corta-botao' }) : el;   // o título continua título: o botão fica dentro dele
  if (titulo) { botao.append(...el.childNodes); el.append(botao); } else { el.tabIndex = 0; el.setAttribute('role', 'button'); }
  el.setAttribute('data-abre-inteiro', ''); botao.setAttribute('aria-expanded', 'false');
  el.removeAttribute('title');                                      // o texto inteiro aparece na tela, não num balão de mouse
  const alternar = () => botao.setAttribute('aria-expanded', String(el.classList.toggle('inteiro')));
  el.addEventListener('click', () => { if (doc.getSelection()?.toString()) return; alternar(); });
  if (!titulo) el.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(); } });
  return true;
}
function abrirCortados(raiz, seletor = '.corta, .corta-2') {
  let n = 0;
  for (const el of raiz.querySelectorAll(seletor)) if (olharCorte(el)) n++;
  return n;
}

// No CI: corte com reticências (ou em linhas) em botão, rótulo, legenda, cabeçalho de tabela, erro e preço, que
// nunca podem cortar, nem quando cabem hoje (com zoom deixam de caber); e corte em qualquer outro lugar sem link
// para a ficha e sem abrir inteiro (title não vale), a não ser que a medida da tela mostre que coube
const NUNCA_CORTA = 'button, label, legend, th, summary, [role="button"]:not([data-abre-inteiro]), .erro, [role="alert"], .preco, .valor';
function conferirCortes(doc) {
  const win = doc.defaultView, erros = [];
  const escondido = el => { for (let p = el; p && p !== doc.body; p = p.parentElement) {
    const s = win.getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden') return true; } return false; };
  const cortado = el => { const s = win.getComputedStyle(el);
    return (s.textOverflow === 'ellipsis' && /hidden|clip/.test(s.overflow || s.overflowX))
      || /^\d+$/.test(s.getPropertyValue('-webkit-line-clamp') || s.getPropertyValue('line-clamp') || ''); };
  for (const el of doc.body.querySelectorAll('*')) {
    if (!el.textContent.trim() || !cortado(el) || escondido(el) || el.closest('[data-corte-ok]')) continue;
    const texto = `"${el.textContent.replace(/\s+/g, ' ').trim().slice(0, 30)}"`;
    if (el.closest(NUNCA_CORTA)) erros.push(`${texto}: botão, rótulo, título de coluna, erro e preço não se cortam; deixe quebrar a linha`);
    else if (el.clientWidth > 0 && el.scrollWidth <= el.clientWidth && el.scrollHeight <= el.clientHeight) continue; // medido e coube
    else if (!el.closest('a[href]') && !el.hasAttribute('data-abre-inteiro'))
      erros.push(`${texto}: cortado sem link para a ficha e sem abrir inteiro${el.title ? ' (o title só o mouse vê)' : ''}`);
  }
  return erros;
}