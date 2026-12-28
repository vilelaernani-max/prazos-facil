// Ícone da aba: favicon em SVG que aparece na aba clara e na escura (design 110). Onde a descrição da regra e esta nota divergem, vale a nota; o código do arquivo de regras foi rodado e falha em seis pontos. (1) `faviconSvg` deixa a cor do escuro igual à do claro quando a pessoa não dá `corEscura`, e o quadrado azul-marinho de uma marca some na aba escura (`#0B1A2B` sobre a aba `#202124` dá 1,1:1); e nada confere o símbolo branco sobre a cor (o amarelo `#F2C14E` com símbolo branco dá 1,6:1: o desenho some dentro do quadrado). A nota recusa, com a conta, uma cor que some na aba clara (o próprio amarelo dá 1,3:1 contra `#DEE1E6`) e pede um tom mais escuro da marca. (2) `faviconSvg` e `tagsDoHead` colocam o texto recebido direto dentro do SVG e do HTML: um `traco` com aspas e `<script>` ou um endereço com `"` viram marcação (medido: o SVG gerado passa a ter um `script`). (3) `conferirFaviconSvg` procura `viewBox="..."` só com aspas duplas e espaços: `viewBox='0 0 32 32'` ou `0,0,32,32` é acusado de "sem viewBox"; a espessura do traço só é lida quando está em `stroke-width="..."`, então um traço fino escrito em `style` ou em CSS passa; e qualquer `rect` conta como fundo, até um de 2 px. (4) `conferirHead` só lê `rel="icon"` com aspas duplas e `href` terminado em `.svg"`: `rel='icon'` e `favicon.svg?v=3` são acusados de "falta o favicon". (5) `icoDePng` escreve 32 no cabeçalho sem olhar o PNG: um PNG de 512 px vira um `.ico` que mente o tamanho. (6) `lerIco` lança `RangeError` com arquivo curto ou com a conta de imagens maior que o arquivo. A nota troca as buscas por texto por um leitor de verdade (`DOMParser`), escapa o que entra no SVG (só letras de caminho e cores `#rrggbb` entram), escolhe sozinha o tom do escuro e a cor do símbolo que se leem, e devolve `{ erro }` em português para valor ruim. `faviconSvgD110`, `conferirFaviconSvgD110(svg)`, `icoDePngD110(png, lado)`, `lerIcoD110(bytes)`, `tagsDoHeadD110({ svg, ico })` e `conferirHeadD110(html)`. A nota NÃO troca o logo nem o ícone da família: só gera e confere um favicon de exemplo a partir do traço e da cor dados; nada é gravado no app (marca só com o sim do Ernani). Limites conhecidos: o contraste usa as abas padrão do Chrome (`#FFFFFF` e `#DEE1E6` no claro, `#202124` e `#35363A` no escuro) e 3:1 como piso de elemento gráfico; o navegador de verdade desenha o ícone com a janela dele (conferir a olho numa aba clara e numa escura); o PNG dentro do `.ico` não é decodificado, só o cabeçalho dele é lido.
const ERRO_SVG_D110 = 'Favicon inválido: passe { traco (só letras de caminho, números e sinais, até 1500), cor (#rgb ou #rrggbb), corEscura? , simbolo? , espessura? (de 3 a 8) }.';
const ERRO_TEXTO_D110 = 'Passe o texto do SVG ou do HTML (até 20.000 letras para o SVG).';
const ERRO_ICO_D110 = 'Passe um PNG (Uint8Array) quadrado do tamanho pedido (16, 32, 48 ou 64) e menor que 200 KB.';
const ERRO_HEAD_D110 = 'Passe { svg, ico } com endereços do próprio app que terminam em .svg e .ico (por exemplo "/favicon.svg").';
const ABAS_CLARAS_D110 = ['#ffffff', '#dee1e6'], ABAS_ESCURAS_D110 = ['#202124', '#35363a'];
const corD110 = (t) => { if (typeof t !== 'string') return null; const s = t.trim().toLowerCase(); return /^#[0-9a-f]{3}$/.test(s) ? '#' + [...s.slice(1)].map((c) => c + c).join('') : /^#[0-9a-f]{6}$/.test(s) ? s : null; };
const luzD110 = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0); };
const razaoD110 = (a, b) => { const [p, q] = [luzD110(a), luzD110(b)].sort((x, y) => y - x); return (p + 0.05) / (q + 0.05); };
const numD110 = (n) => n.toFixed(1).replace('.', ',');
const misturaD110 = (h, k) => { const n = parseInt(h.slice(1), 16); return '#' + [n >> 16, (n >> 8) & 255, n & 255].map((v) => Math.round(v + (255 - v) * k).toString(16).padStart(2, '0')).join(''); };
const melhorSimboloD110 = (fundo) => (razaoD110('#ffffff', fundo) >= razaoD110('#111111', fundo) ? '#ffffff' : '#111111');

function faviconSvgD110(dados) {
  try {
    if (dados === null || typeof dados !== 'object' || typeof dados.traco !== 'string' || dados.traco.length > 1500 || !/^[MmLlHhVvCcSsQqTtAaZz0-9\s.,+-]+$/.test(dados.traco) || !dados.traco.trim()) return { erro: ERRO_SVG_D110 };
    const cor = corD110(dados.cor), espessura = dados.espessura === undefined ? 3 : dados.espessura;
    if (!cor || typeof espessura !== 'number' || !Number.isFinite(espessura) || espessura < 3 || espessura > 8) return { erro: ERRO_SVG_D110 };
    const piorClara = Math.min(...ABAS_CLARAS_D110.map((a) => razaoD110(cor, a)));
    if (piorClara < 3) return { erro: 'A cor ' + cor.toUpperCase() + ' dá só ' + numD110(piorClara) + ':1 na aba clara; o quadrado some (o mínimo é 3:1). Use um tom mais escuro da marca.' };
    let corEscura = dados.corEscura === undefined ? null : corD110(dados.corEscura), simbolo = dados.simbolo === undefined ? null : corD110(dados.simbolo);
    if ((dados.corEscura !== undefined && !corEscura) || (dados.simbolo !== undefined && !simbolo)) return { erro: ERRO_SVG_D110 };
    if (!corEscura) { corEscura = cor; for (let k = 0.08; k <= 1 && ABAS_ESCURAS_D110.some((a) => razaoD110(corEscura, a) < 3); k += 0.08) corEscura = misturaD110(cor, k); }
    if (simbolo && razaoD110(simbolo, cor) < 3) return { erro: 'O símbolo ' + simbolo.toUpperCase() + ' sobre ' + cor.toUpperCase() + ' dá só ' + numD110(razaoD110(simbolo, cor)) + ':1; o desenho some no quadrado (o mínimo é 3:1). Use ' + melhorSimboloD110(cor).toUpperCase() + '.' };
    simbolo = simbolo || melhorSimboloD110(cor);
    const simboloEscuro = razaoD110(simbolo, corEscura) >= 3 ? simbolo : melhorSimboloD110(corEscura);
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><style>.f{fill:' + cor + '}.s{stroke:' + simbolo + '}@media (prefers-color-scheme: dark){.f{fill:' + corEscura + '}.s{stroke:' + simboloEscuro + '}}</style><rect class="f" width="32" height="32" rx="7"/><path class="s" d="' + dados.traco.trim() + '" fill="none" stroke-width="' + espessura + '" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  } catch (e) { return { erro: ERRO_SVG_D110 }; }
}

// Cores e traços do SVG, lidos do documento de verdade: atributo, `style` do elemento e regras de classe (dentro e fora do @media escuro).
function regrasD110(estilo) {
  const claro = {}, escuro = {};
  const ler = (txt, alvo) => { for (const m of txt.matchAll(/\.([\w-]+)\s*\{([^{}]*)\}/g)) alvo[m[1]] = { ...(alvo[m[1]] || {}), ...Object.fromEntries(m[2].split(';').map((d) => d.split(':').map((x) => x.trim())).filter((d) => d.length === 2)) }; };
  const fora = estilo.replace(/@media[^{]*\{((?:[^{}]*\{[^{}]*\})*)\s*\}/g, (todo, dentro) => { if (/prefers-color-scheme:\s*dark/.test(todo)) ler(dentro, escuro); return ''; });
  ler(fora, claro);
  return { claro, escuro };
}
function propD110(el, nome, regras) {
  const doStyle = (el.getAttribute('style') || '').split(';').map((d) => d.split(':').map((x) => x.trim())).find((d) => d[0] === nome);
  if (doStyle) return doStyle[1];
  for (const c of (el.getAttribute('class') || '').split(/\s+/)) if (regras[c] && regras[c][nome] !== undefined) return regras[c][nome];
  return el.getAttribute(nome);
}

// Devolve a lista de problemas (vazia = passou) ou { erro }.
function conferirFaviconSvgD110(svg) {
  try {
    if (typeof svg !== 'string' || svg.length > 20000 || typeof DOMParser !== 'function') return { erro: ERRO_TEXTO_D110 };
    const doc = new DOMParser().parseFromString(svg, 'image/svg+xml'), raiz = doc.documentElement, p = [];
    if (doc.querySelector('parsererror') || !raiz || raiz.localName !== 'svg') return ['O SVG não abre: o texto não é um SVG bem formado.'];
    const vb = (raiz.getAttribute('viewBox') || '').trim().split(/[\s,]+/).map(Number);
    if (vb.length !== 4 || vb.some((n) => !Number.isFinite(n))) p.push('sem viewBox');
    else if (vb[2] !== vb[3] || vb[2] <= 0) p.push('viewBox não é quadrado: o navegador achata o ícone');
    if (doc.querySelector('text')) p.push('tem <text>: converta em curvas (a aba não tem a fonte do app)');
    const estilo = [...doc.querySelectorAll('style')].map((s) => s.textContent).join('\n');
    if (doc.querySelector('image, foreignObject') || [...doc.querySelectorAll('use')].some((u) => /^(https?:)?\/\//i.test(u.getAttribute('href') || u.getAttribute('xlink:href') || '')) || /@import|url\(\s*['"]?(https?:)?\/\//i.test(estilo + (svg.match(/style="[^"]*"/g) || []).join(' '))) p.push('puxa algo de fora: a aba não carrega');
    if (doc.querySelector('script') || [...doc.querySelectorAll('*')].some((e) => [...e.attributes].some((a) => /^on/i.test(a.name)))) p.push('tem script');
    const lado = vb.length === 4 && vb[2] > 0 ? vb[2] : null, R = regrasD110(estilo);
    const cobre = (e) => { const f = (a, t) => { const v = e.getAttribute(a) || ''; return /%$/.test(v) ? parseFloat(v) / 100 >= 0.9 : lado ? parseFloat(v) / t >= 0.9 : false; }; return f('width', lado) && f('height', lado); };
    const fundo = [...doc.querySelectorAll('rect')].find(cobre);
    if (!fundo && !/prefers-color-scheme:\s*dark/.test(estilo)) p.push('sem fundo próprio e sem cor para o modo escuro: some na aba escura');
    if (lado) for (const e of doc.querySelectorAll('*')) { const sw = propD110(e, 'stroke-width', R.claro); if (sw !== null && sw !== undefined && parseFloat(sw) * 16 / lado < 1.5) { p.push('traço de ' + numD110(parseFloat(sw) * 16 / lado) + ' px a 16 px: abaixo de 1,5 px some'); break; } }
    if (fundo) {
      const traco = [...doc.querySelectorAll('path, line, polyline, circle, rect')].find((e) => e !== fundo && propD110(e, 'stroke', R.claro) && propD110(e, 'stroke', R.claro) !== 'none');
      const temas = [['clara', R.claro, ABAS_CLARAS_D110], ['escura', { ...R.claro, ...Object.fromEntries(Object.keys(R.escuro).map((k) => [k, { ...(R.claro[k] || {}), ...R.escuro[k] }])) }, ABAS_ESCURAS_D110]];
      for (const [nome, regras, abas] of temas) {
        const f = corD110(propD110(fundo, 'fill', regras) || ''), s = traco ? corD110(propD110(traco, 'stroke', regras) || '') : null;
        if (f) { const pior = Math.min(...abas.map((a) => razaoD110(f, a))); if (pior < 3) p.push('o quadrado quase some na aba ' + nome + ' (' + numD110(pior) + ':1 contra ' + abas[razaoD110(f, abas[0]) < razaoD110(f, abas[1]) ? 0 : 1].toUpperCase() + '; o mínimo é 3:1): troque o tom da cor' + (nome === 'escura' ? ' no modo escuro' : '')); if (s && razaoD110(s, f) < 3) p.push('o símbolo quase some no quadrado da aba ' + nome + ' (' + numD110(razaoD110(s, f)) + ':1; o mínimo é 3:1)'); }
      }
    }
    if (new TextEncoder().encode(svg).length > 2048) p.push('acima de 2 KB: o ícone da aba é desenhado de novo a cada aba');
    return p;
  } catch (e) { return { erro: ERRO_TEXTO_D110 }; }
}

function icoDePngD110(png, lado) {
  try {
    const L = lado === undefined ? 32 : lado;
    if (![16, 32, 48, 64].includes(L) || !(png instanceof Uint8Array) || png.length < 33 || png.length > 200000) return { erro: ERRO_ICO_D110 };
    const v = new DataView(png.buffer, png.byteOffset, png.byteLength);
    if (v.getUint32(0) !== 0x89504e47 || v.getUint32(4) !== 0x0d0a1a0a || v.getUint32(16) !== L || v.getUint32(20) !== L) return { erro: ERRO_ICO_D110 };
    const h = new DataView(new ArrayBuffer(22));
    h.setUint16(2, 1, true); h.setUint16(4, 1, true); h.setUint8(6, L); h.setUint8(7, L); h.setUint16(10, 1, true); h.setUint16(12, 32, true); h.setUint32(14, png.length, true); h.setUint32(18, 22, true);
    const saida = new Uint8Array(22 + png.length); saida.set(new Uint8Array(h.buffer), 0); saida.set(png, 22);
    return saida;
  } catch (e) { return { erro: ERRO_ICO_D110 }; }
}
function lerIcoD110(bytes) {
  try {
    if (!(bytes instanceof Uint8Array) || bytes.length < 6) return { erro: ERRO_ICO_D110 };
    const v = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength), n = v.getUint16(4, true);
    if (v.getUint16(0, true) !== 0 || v.getUint16(2, true) !== 1 || n < 1 || n > 64 || 6 + n * 16 > bytes.length) return { erro: ERRO_ICO_D110 };
    const itens = [];
    for (let i = 0; i < n; i++) {
      const o = 6 + i * 16, tam = v.getUint32(o + 8, true), ini = v.getUint32(o + 12, true);
      if (ini + tam > bytes.length || tam < 8) return { erro: ERRO_ICO_D110 };
      itens.push({ lado: v.getUint8(o) || 256, png: bytes[ini] === 0x89 && bytes[ini + 1] === 0x50, bytes: tam });
    }
    return itens;
  } catch (e) { return { erro: ERRO_ICO_D110 }; }
}

function tagsDoHeadD110(opcoes) {
  try {
    const o = opcoes === undefined ? {} : opcoes;
    if (o === null || typeof o !== 'object') return { erro: ERRO_HEAD_D110 };
    const svg = o.svg === undefined ? '/favicon.svg' : o.svg, ico = o.ico === undefined ? '/favicon.ico' : o.ico;
    const bom = (h, ext) => typeof h === 'string' && h.length <= 120 && /^\/[A-Za-z0-9._-]+(\/[A-Za-z0-9._-]+)*$/.test(h) && h.endsWith(ext) && !h.includes('..');
    if (!bom(svg, '.svg') || !bom(ico, '.ico')) return { erro: ERRO_HEAD_D110 };
    return '<link rel="icon" href="' + ico + '" sizes="32x32">\n<link rel="icon" href="' + svg + '" type="image/svg+xml">';
  } catch (e) { return { erro: ERRO_HEAD_D110 }; }
}

function conferirHeadD110(html) {
  try {
    if (typeof html !== 'string' || html.length > 500000 || typeof DOMParser !== 'function') return { erro: ERRO_TEXTO_D110 };
    const p = [], doc = new DOMParser().parseFromString(html, 'text/html');
    const links = [...doc.querySelectorAll('link[rel]')].filter((l) => /(^|\s)icon(\s|$)/i.test(l.getAttribute('rel'))).slice(0, 50);
    const cam = (l) => (l.getAttribute('href') || '').split(/[?#]/)[0].toLowerCase();
    const svg = links.find((l) => /svg/i.test(l.getAttribute('type') || '') || cam(l).endsWith('.svg')), ico = links.find((l) => cam(l).endsWith('.ico'));
    if (!svg) p.push('falta o favicon.svg');
    if (!ico) p.push('falta o favicon.ico de 32 px');
    if (ico && !/(^|\s)32x32(\s|$)/i.test(ico.getAttribute('sizes') || '')) p.push('o .ico sem sizes="32x32" faz o Chrome usar o .ico no lugar do SVG');
    if (links.some((l) => /(^|\s)shortcut(\s|$)/i.test(l.getAttribute('rel')))) p.push('rel="shortcut icon" é do tempo do IE: use rel="icon"');
    if (links.some((l) => /^\s*(https?:)?\/\//i.test(l.getAttribute('href') || ''))) p.push('ícone vindo de outro endereço: a aba fica vazia sem internet e entrega a visita a terceiros');
    if (links.filter((l) => cam(l).endsWith('.png')).length > 1) p.push('vários PNG de ícone no <head>: os tamanhos grandes são do manifesto (pacote da marca)');
    return p;
  } catch (e) { return { erro: ERRO_TEXTO_D110 }; }
}
