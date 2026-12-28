// Cor com significado fixo (design 22). Onde a descrição da regra e esta nota divergem, vale a nota: o CSS do arquivo de regras define as quatro cores só para `prefers-color-scheme: dark`; no app o tema se escolhe por `data-theme` (e vale mesmo com o aparelho no claro), então quem põe o escuro à mão fica com as quatro cores do claro sobre fundo escuro. Os pares do arquivo também ficam abaixo da meta de 5:1 do projeto no verde do claro (`#1E7D45` sobre `#E6F4EC`, medido: 4,54:1; passa do piso de 4,5:1 por pouco), e o amarelo do próprio app no tema claro (`#A05D00` sobre `#FAEEDA`) dá 4,51:1: acima do piso, abaixo da meta de 5:1 (a demonstração mostra isso por padrão; o token do app não muda, e subir para a meta é decisão do dono). O azul de informação é da nota: o app não tem azul (o `--accent` dele é verde, a cor da marca, e usá-lo como informação é o que a conferência 2 acusa), então o CSS da nota traz o azul só dentro de `.aviso.info`, nos dois temas. O código não traz nada que prove que a cor tem sentido fixo: a nota traz três conferências. (1) `conferirParesD22(temas)` mede as quatro cores, tom forte sobre tom claro, nos dois temas, contra 5:1 (um valor menor vale como `minimo`). (2) `conferirUsoD22(doc, cores)` acha na tela o elemento que usa a cor de um sentido sem ser aviso daquele sentido: um título em vermelho, um enfeite em verde, a cor da marca igual à de erro (passando `marca`). (3) `conferirAvisosD22(doc)` olha cada `.aviso`: sem ícone e sem palavra a cor diz sozinha (nunca só a cor), e a palavra tem de combinar com a cor ("Atrasado" num aviso verde é contradição); `sentidoDaPalavraD22(texto)` diz o sentido de uma palavra de status (Pago e Em dia são verde; Vence amanhã é amarelo; Atrasado e Erro são vermelho; Novo e Dica são azul). Cor em `oklch()`, `color-mix()`, `color()` ou `hsl()` na tela é resolvida pelo próprio navegador (num canvas) e entra na conta; a que nem ele lê vira o achado "Não conferido". Limites conhecidos: a palavra do aviso é lida sem negação nem ordem ("Não pago" e "Pagamento não enviado" saem como a palavra de acerto, então um aviso vermelho com elas é acusado de contradição sem ser); a conta de cor é por igualdade (até 12 pontos de diferença em soma); a lista de palavras é a das telas de pagamento e de prazo (palavra que ela não conhece fica sem sentido, e não é acusada); gradiente e imagem não entram; 3.000 elementos por conferência.
const ERRO_DOC_D22 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_COR_D22 = 'Cor inválida: use #rgb, #rrggbb ou rgb(r, g, b).';
const ERRO_TEMAS_D22 = 'Passe os temas: { claro: { ok: { forte, fundo }, atencao: {...}, erro: {...}, info: {...} }, escuro: {...} }.';
const SENTIDOS_D22 = ['ok', 'atencao', 'erro', 'info'];
const PALAVRAS_D22 = [['erro', /\b(atrasad[oa]s?|erro|falh(?:ou|a)|recusad[oa]s?|vencid[oa]s?|inv[aá]lid[oa]s?|apagar|excluir|negad[oa]s?)\b/i], ['atencao', /\b(vence(?:\s+(?:hoje|amanh[ãa]|em\s+\d+\s+dias?))?|aten[çc][ãa]o|pendente|quase|aguardando|confira)\b/i], ['ok', /\b(pag[oa]s?|em\s+dia|conclu[ií]d[oa]s?|salv[oa]s?|certo|enviad[oa]s?|confirmad[oa]s?|feito)\b/i], ['info', /\b(novo|nova|dica|saiba|aviso|sobre|ajuda)\b/i]];
const MAX_D22 = 3000;
function lerCorD22(texto) {
  if (typeof texto !== 'string' || texto.length > 40) return null;
  const t = texto.trim().toLowerCase();
  let m = /^#([0-9a-f]{3}|[0-9a-f]{6})$/.exec(t);
  if (m) { const h = m[1].length === 3 ? m[1].replace(/./g, '$&$&') : m[1]; return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); }
  m = /^rgba?\(\s*(\d{1,3})[\s,]+(\d{1,3})[\s,]+(\d{1,3})(?:[\s,/]+([\d.]+))?\s*\)$/.exec(t);
  if (!m || +m[1] > 255 || +m[2] > 255 || +m[3] > 255 || (m[4] !== undefined && !/^(1|1\.0+|100%)$/.test(m[4]))) return null;   // cor com transparência não tem contraste certo: não vale
  return [+m[1], +m[2], +m[3]];
}
const CANVAS_D22 = new WeakMap();
// Cor calculada pelo navegador: lerCorD22 para #hex e rgb(); oklch(), color-mix(), color() e hsl() o navegador resolve num canvas. Devolve [r, g, b], 0 (com transparência: não vale) ou null (nem o navegador leu).
function lerCssD22(win, c) {
  const p = lerCorD22(c);
  if (p) return p;
  if (typeof c === 'string' && /^rgba?\(/i.test(c.trim())) return 0;
  try {
    if (!CANVAS_D22.has(win)) CANVAS_D22.set(win, win.document.createElement('canvas').getContext('2d', { willReadFrequently: true }));
    const g = CANVAS_D22.get(win), ler = (base) => { g.fillStyle = base; g.fillStyle = c; g.clearRect(0, 0, 1, 1); g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
    const a = ler('#000000'), b = ler('#ffffff');
    return a.join() !== b.join() ? null : a[3] < 242 ? 0 : a.slice(0, 3);
  } catch (e) { return null; }
}
const brilhoD22 = (c) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const razaoD22 = (a, b) => { const [p, q] = [brilhoD22(a), brilhoD22(b)].sort((m, n) => n - m); return (p + 0.05) / (q + 0.05); };
const pertoD22 = (a, b) => Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) + Math.abs(a[2] - b[2]) <= 12;
const docOkD22 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelectorAll === 'function';
const nomeD22 = (el) => (el.textContent || el.tagName).replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().replace(/^[^\p{L}\p{N}]+/u, '').slice(0, 30);
const SENTIDO_PT_D22 = { ok: 'verde', atencao: 'amarelo', erro: 'vermelho', info: 'azul' };

// temas: { claro: { ok: { forte, fundo }, atencao, erro, info }, escuro: {...} }; minimo (padrão 5). Devolve a lista de achados ou { erro }.
function conferirParesD22(temas, minimo) {
  try {
    const piso = minimo === undefined ? 5 : minimo;
    if (typeof piso !== 'number' || !(piso >= 3 && piso <= 21)) return { erro: 'O contraste mínimo precisa ser um número de 3 a 21.' };
    if (temas === null || typeof temas !== 'object' || Array.isArray(temas)) return { erro: ERRO_TEMAS_D22 };
    const nomes = Object.keys(temas);
    if (nomes.length < 1 || nomes.length > 4) return { erro: ERRO_TEMAS_D22 };
    const achados = [];
    for (const nome of nomes) {
      const t = temas[nome];
      if (t === null || typeof t !== 'object') return { erro: ERRO_TEMAS_D22 };
      for (const s of SENTIDOS_D22) {
        const par = t[s];
        if (par === null || typeof par !== 'object') return { erro: ERRO_TEMAS_D22 };
        const f = lerCorD22(par.forte), g = lerCorD22(par.fundo);
        if (!f || !g) return { erro: ERRO_COR_D22 + ' (' + nome.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 20) + ', ' + s + ')' };
        const c = razaoD22(f, g);
        if (c < piso) achados.push('Tema ' + nome.replace(/[^\p{L}\p{N} _-]/gu, '').slice(0, 20) + ': o ' + SENTIDO_PT_D22[s] + ' (' + s + ') dá ' + c.toFixed(2).replace('.', ',') + ':1 entre o tom forte e o claro; a meta é ' + String(piso).replace('.', ',') + ':1.');
      }
    }
    return achados;
  } catch (e) { return { erro: ERRO_TEMAS_D22 }; }
}

// cores: { ok, atencao, erro, info (cores fortes do tema em uso), marca? }. Devolve a lista de achados ou { erro }.
function conferirUsoD22(doc, cores) {
  try {
    if (!docOkD22(doc)) return { erro: ERRO_DOC_D22 };
    if (cores === null || typeof cores !== 'object') return { erro: ERRO_COR_D22 };
    const sentidos = SENTIDOS_D22.map((s) => [s, lerCorD22(cores[s])]);
    if (sentidos.some(([, c]) => !c)) return { erro: ERRO_COR_D22 };
    const achados = [], win = doc.defaultView;
    if (cores.marca !== undefined) {
      const m = lerCorD22(cores.marca);
      if (!m) return { erro: ERRO_COR_D22 };
      for (const [s, c] of sentidos) if (pertoD22(m, c)) achados.push('A cor da marca é a mesma do ' + SENTIDO_PT_D22[s] + ' de aviso: a cor de sentido não serve de cor da marca.');
    }
    let lidos = 0, naoLidos = 0;
    for (const el of doc.body.querySelectorAll('*')) {
      if (++lidos > MAX_D22) { achados.push('conferidos só os primeiros ' + MAX_D22 + ' elementos'); break; }
      if (/^(SCRIPT|STYLE|TEMPLATE|SVG|PATH|USE)$/i.test(el.tagName) || !el.checkVisibility({ visibilityProperty: true }) || el.closest('.aviso, [data-sentido]')) continue;
      const cs = win.getComputedStyle(el), usadas = [];
      if (el.childNodes.length && [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) usadas.push(['texto', lerCssD22(win, cs.color)]);
      usadas.push(['fundo', lerCssD22(win, cs.backgroundColor)]);
      if (parseFloat(cs.borderTopWidth) > 0) usadas.push(['borda', lerCssD22(win, cs.borderTopColor)]);
      for (const [onde, cor] of usadas) {
        if (cor === null) { naoLidos++; continue; }
        if (!cor) continue;
        const hit = sentidos.find(([, c]) => pertoD22(cor, c));
        if (hit) { achados.push('"' + nomeD22(el) + '" (' + el.tagName.toLowerCase() + ') usa o ' + SENTIDO_PT_D22[hit[0]] + ' de aviso no ' + onde + ' sem ser um aviso de ' + hit[0] + ': a cor de sentido não serve de enfeite.'); break; }
      }
    }
    if (naoLidos) achados.push('Não conferido: ' + naoLidos + ' cor' + (naoLidos === 1 ? '' : 'es') + ' que o navegador não soube ler.');
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D22 }; }
}

function sentidoDaPalavraD22(texto) {
  if (typeof texto !== 'string' || texto.length > 500) return null;
  const t = texto.normalize('NFC');
  const hit = PALAVRAS_D22.find(([, re]) => re.test(t));
  return hit ? hit[0] : null;
}

// Cada `.aviso` leva a cor (classe ok, atencao, erro ou info), um ícone e uma palavra que combina com a cor. Devolve a lista de achados ou { erro }.
function conferirAvisosD22(doc) {
  try {
    if (!docOkD22(doc)) return { erro: ERRO_DOC_D22 };
    const achados = [];
    for (const a of [...doc.querySelectorAll('.aviso')].filter((e) => e.checkVisibility({ visibilityProperty: true })).slice(0, 200)) {
      const sentido = SENTIDOS_D22.find((s) => a.classList.contains(s)), texto = (a.textContent || '').replace(/\s+/g, ' ').trim();
      if (!sentido) { achados.push('O aviso "' + nomeD22(a) + '" não tem cor de sentido (ok, atencao, erro ou info).'); continue; }
      if (!a.querySelector('svg, img, [data-icone], .icone')) achados.push('O aviso "' + nomeD22(a) + '" não tem ícone: só a cor diz o que ele é.');
      if (!/\p{L}/u.test(texto)) achados.push('O aviso de ' + sentido + ' não tem palavra: só a cor diz o que ele é.');
      else { const dito = sentidoDaPalavraD22(texto); if (dito && dito !== sentido) achados.push('O aviso "' + nomeD22(a) + '" está no ' + SENTIDO_PT_D22[sentido] + ' (' + sentido + '), mas a palavra diz ' + dito + ': a cor e a palavra se contradizem.'); }
    }
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D22 }; }
}
