// Cores na proporção 60-30-10 (design 1). Onde a descrição da regra e esta nota divergem, vale a nota: o CSS do arquivo de regras só dá os nomes das cores e confia que a conta fecha; a nota confere o que ele não conferia. Em número: (1) `a { color: var(--cor-destaque) }` dentro de um cartão (fundo de apoio) dá 4,26:1 no tema claro, abaixo do piso de 4,5:1 (a cor de destaque só passa sobre o fundo neutro, 4,82:1): `conferirPapeisD1(temas)` mede os cinco pares de cada tema (texto e destaque sobre o fundo e sobre o apoio, e o texto sobre o destaque) e diz qual falhou; (2) o código não mede a proporção, e "se o destaque aparece em tudo, nada se destaca" fica a olho: `medirProporcaoD1(doc, cores)` pinta num mapa de células de 8 px cada fundo opaco da página, na ordem em que o navegador pinta, e conta o quanto da área é fundo, apoio e destaque (a cor de alerta, a foto e o vídeo ficam fora da conta, como pede a regra); `conferirProporcaoD1(doc, cores)` acusa o destaque acima de 15%, o fundo abaixo de 45% e uma cor fora da paleta cobrindo mais de um quarto da tela; (3) o tema escuro do arquivo só vale por `prefers-color-scheme`: quem escolhe o tema no app (`data-theme`) continua com o claro (a nota lê as cores dos dois temas que a tela passar); (4) cor que não é `#rgb`, `#rrggbb` ou `rgb()` devolvia lixo (`NaN`) em vez de `{ erro }`. Cor em `oklch()`, `color-mix()`, `color()` ou `hsl()` é resolvida pelo próprio navegador (num canvas) e entra na conta; a que nem ele lê vira o achado "Não conferido", nunca some. Limites conhecidos: `opacity: 0` não tira o elemento da conta (um destaque invisível de 200 px conta como destaque); a conta é por fundo pintado (borda, texto e ícone não entram: o destaque no texto de um link é pouca área e a regra o permite); fundo com gradiente ou imagem de fundo vira "fora da paleta"; a prova num celular de verdade (brilho, sol) não está aqui.
const ERRO_DOC_D1 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_COR_D1 = 'Cor inválida: use #rgb, #rrggbb ou rgb(r, g, b).';
const ERRO_TEMAS_D1 = 'Passe as cores de cada tema: { claro: { fundo, apoio, destaque, sobreDestaque, texto }, escuro: { ... } }.';
const NOMES_D1 = ['fundo', 'apoio', 'destaque', 'sobreDestaque', 'texto'];
const CELULA_D1 = 8, MAX_ELEMENTOS_D1 = 5000, MAX_CELULAS_D1 = 400000;

function lerCorD1(texto) {
  if (typeof texto !== 'string' || texto.length > 40) return null;
  const t = texto.trim().toLowerCase();
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(t);
  if (m) { const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  m = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:[\s,/]+([\d.]+%?))?\s*\)$/.exec(t);
  if (!m) return null;
  const rgb = [+m[1], +m[2], +m[3]];
  if (rgb.some((v) => v > 255) || (m[4] !== undefined && !/^(1|1\.0+|100%)$/.test(m[4]))) return null;   // cor com transparência não tem contraste certo: não vale
  return rgb;
}
const brilhoD1 = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
function contrasteD1(a, b) {
  const x = lerCorD1(a), y = lerCorD1(b);
  if (!x || !y) return null;
  const [p, q] = [brilhoD1(x), brilhoD1(y)].sort((m, n) => n - m);
  return (p + 0.05) / (q + 0.05);
}
const doisD1 = (n) => n.toFixed(2).replace('.', ',');

// temas: { claro: { fundo, apoio, destaque, sobreDestaque, texto }, escuro: { ... } }. Devolve a lista de achados ou { erro }.
function conferirPapeisD1(temas, minimo) {
  try {
    const piso = minimo === undefined ? 4.5 : minimo;
    if (typeof piso !== 'number' || !(piso >= 3 && piso <= 21)) return { erro: 'O contraste mínimo precisa ser um número de 3 a 21.' };
    if (temas === null || typeof temas !== 'object' || Array.isArray(temas)) return { erro: ERRO_TEMAS_D1 };
    const nomes = Object.keys(temas);
    if (nomes.length < 1 || nomes.length > 4) return { erro: ERRO_TEMAS_D1 };
    const achados = [];
    for (const nome of nomes) {
      const t = temas[nome], rotulo = nome.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 20);
      if (t === null || typeof t !== 'object') return { erro: ERRO_TEMAS_D1 };
      for (const k of NOMES_D1) { if (!lerCorD1(t[k])) return { erro: ERRO_COR_D1 + ' (tema ' + rotulo + ', ' + k + ')' }; }
      const pares = [['texto', 'fundo', 'O texto sobre o fundo'], ['texto', 'apoio', 'O texto sobre o apoio (cartões)'], ['destaque', 'fundo', 'O destaque (link, anel) sobre o fundo'], ['destaque', 'apoio', 'O destaque (link dentro de um cartão) sobre o apoio'], ['sobreDestaque', 'destaque', 'O texto do botão sobre o destaque']];
      for (const [a, b, o] of pares) { const c = contrasteD1(t[a], t[b]); if (c < piso) achados.push('Tema ' + rotulo + ': ' + o + ' dá ' + doisD1(c) + ':1; precisa de ' + doisD1(piso) + ':1.'); }
    }
    return achados;
  } catch (e) { return { erro: ERRO_TEMAS_D1 }; }
}

const docOkD1 = (d) => d !== null && typeof d === 'object' && d.body && d.documentElement && d.defaultView && typeof d.defaultView.getComputedStyle === 'function';
const CANVAS_D1 = new WeakMap();
// Cor calculada pelo navegador como { rgb, a }: rgb() lido direto; oklch(), color-mix(), color() e hsl() o navegador resolve num canvas. Devolve null quando não deu para ler.
function lerCssD1(win, c) {
  const m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+))?\s*\)$/.exec(c);
  if (m) return { rgb: [+m[1], +m[2], +m[3]], a: m[4] === undefined ? 1 : +m[4] };
  try {
    if (!CANVAS_D1.has(win)) CANVAS_D1.set(win, win.document.createElement('canvas').getContext('2d', { willReadFrequently: true }));
    const g = CANVAS_D1.get(win), ler = (base) => { g.fillStyle = base; g.fillStyle = c; g.clearRect(0, 0, 1, 1); g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
    const p = ler('#000000'), q = ler('#ffffff');
    return p.join() === q.join() ? { rgb: p.slice(0, 3), a: p[3] / 255 } : null;   // cor que o navegador recusa dá resultados diferentes sobre preto e sobre branco
  } catch (e) { return null; }
}
const pertoD1 = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= 12;
// cores: { fundo, apoio, destaque, alertas?: [cor, ...] }. Devolve { fundo, apoio, destaque, outra } em % (a cor de alerta e as fotos ficam fora da conta) ou { erro }.
function medirProporcaoD1(doc, cores) {
  try {
    if (!docOkD1(doc)) return { erro: ERRO_DOC_D1 };
    if (cores === null || typeof cores !== 'object') return { erro: ERRO_COR_D1 };
    const alvo = ['fundo', 'apoio', 'destaque'].map((k) => lerCorD1(cores[k]));
    const alertas = (cores.alertas === undefined ? [] : Array.isArray(cores.alertas) ? cores.alertas : null);
    if (alvo.some((c) => !c) || !alertas || alertas.length > 8 || alertas.some((c) => !lerCorD1(c))) return { erro: ERRO_COR_D1 };
    const al = alertas.map(lerCorD1), win = doc.defaultView;
    const caixa = doc.body.getBoundingClientRect(), ox = caixa.left + win.scrollX, oy = caixa.top + win.scrollY;   // a conta é da página (ou do pedaço) que a raiz cobre
    const largura = Math.max(1, Math.min(4000, Math.ceil(caixa.width / CELULA_D1))), altura = Math.max(1, Math.ceil(Math.max(caixa.height, doc.body.scrollHeight) / CELULA_D1));
    if (largura * altura > MAX_CELULAS_D1) return { erro: 'A página é grande demais para medir (acima de ' + MAX_CELULAS_D1 + ' células).' };
    const mapa = new Uint8Array(largura * altura);               // 1 fundo, 2 apoio, 3 destaque, 4 alerta, 5 fora da paleta, 6 foto (fora da conta)
    const classe = (rgb) => (pertoD1(rgb, alvo[0]) ? 1 : pertoD1(rgb, alvo[1]) ? 2 : pertoD1(rgb, alvo[2]) ? 3 : al.some((a) => pertoD1(rgb, a)) ? 4 : 5);
    const base = [doc.documentElement, doc.body].map((e) => lerCssD1(win, win.getComputedStyle(e).backgroundColor)).filter((k) => k && k.a >= 0.95).map((k) => k.rgb).pop();
    mapa.fill(base ? classe(base) : 1);
    const pintar = (el, k) => {
      const r = el.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const x0 = Math.max(0, Math.floor((r.left + win.scrollX - ox) / CELULA_D1)), x1 = Math.min(largura, Math.ceil((r.right + win.scrollX - ox) / CELULA_D1));
      const y0 = Math.max(0, Math.floor((r.top + win.scrollY - oy) / CELULA_D1)), y1 = Math.min(altura, Math.ceil((r.bottom + win.scrollY - oy) / CELULA_D1));
      for (let y = y0; y < y1; y++) mapa.fill(k, y * largura + x0, y * largura + Math.max(x0, x1));
    };
    let lidos = 0, naoLidos = 0;
    for (const el of doc.body.querySelectorAll('*')) {
      if (++lidos > MAX_ELEMENTOS_D1) break;
      if (/^(SCRIPT|STYLE|TEMPLATE|HEAD)$/.test(el.tagName) || !el.checkVisibility({ visibilityProperty: true })) continue;
      if (/^(IMG|VIDEO|CANVAS|IFRAME)$/.test(el.tagName)) { pintar(el, 6); continue; }
      const k = lerCssD1(win, win.getComputedStyle(el).backgroundColor);
      if (!k) { naoLidos++; continue; }
      if (k.a < 0.95) continue;
      pintar(el, classe(k.rgb));
    }
    const n = [0, 0, 0, 0, 0, 0, 0];
    for (let i = 0; i < mapa.length; i++) n[mapa[i]]++;
    const conta = n[1] + n[2] + n[3] + n[5];
    const extra = naoLidos ? { naoLidos } : {};
    if (!conta) return { fundo: 0, apoio: 0, destaque: 0, outra: 0, ...extra };
    return { fundo: Math.round(100 * n[1] / conta), apoio: Math.round(100 * n[2] / conta), destaque: Math.round(100 * n[3] / conta), outra: Math.round(100 * n[5] / conta), ...extra };
  } catch (e) { return { erro: ERRO_DOC_D1 }; }
}
function conferirProporcaoD1(doc, cores) {
  const p = medirProporcaoD1(doc, cores);
  if (p.erro) return p;
  const achados = [];
  if (p.destaque > 15) achados.push('A cor de destaque cobre ' + p.destaque + '% da área (cerca de 10% é o certo): guarde-a para o botão principal e para o que a pessoa deve ver primeiro.');
  if (p.fundo < 45) achados.push('O fundo neutro cobre só ' + p.fundo + '% da área (cerca de 60% é o certo): a tela está carregada de cor.');
  if (p.apoio > 45) achados.push('A cor de apoio cobre ' + p.apoio + '% da área (cerca de 30% é o certo).');
  if (p.outra > 25) achados.push('Cores fora da paleta cobrem ' + p.outra + '% da área: use as três cores da regra.');
  if (p.naoLidos) achados.push('Não conferido: ' + p.naoLidos + ' elemento' + (p.naoLidos === 1 ? '' : 's') + ' com uma cor de fundo que o navegador não soube ler.');
  return achados;
}
