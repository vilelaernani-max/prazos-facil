// O contorno do campo tem 3:1 contra o fundo da tela e do cartão, nos dois temas (acessibilidade 75). Onde a descrição da regra e esta nota divergem, vale a nota: `conferirBordaDosCamposA75` segue o mesmo método (lê o texto do CSS, sem navegador, com a mesma leitura de CSS da nota 73), mas o código do arquivo de regras falhava em seis pontos, medidos num Chromium: (1) os nomes de fundo padrão (`--fundo`, `--superficie`) não existem no app (`--bg`, `--surface`): um nome que não existe era pulado em silêncio e o CSS inteiro voltava "tudo certo" sem medir nada (agora a conferência usa os que existem e, se não achar nenhum, ou se um nome pedido não existir, diz "Não conferido"); (2) o tema escuro só era visto por `[data-tema="escuro"]`, não pelo `data-theme="dark"` do app: as cores do escuro valiam também para o claro e um claro com borda fraca passava (agora os dois nomes valem, e são opção); (3) a primeira regra depois de `@import` ou `@charset` sumia, e uma chave dentro de um texto entre aspas fazia o resto do CSS sumir (agora a leitura respeita aspas e parênteses); (4) CSS aninhado e chave sem fechar passavam em silêncio (agora viram "Não conferido"); (5) `minimo` com NaN dava "precisa de NaN:1" ou deixava tudo passar (agora é erro); (6) `null` e CSS que não é texto subiam com `TypeError`. Limites: só regra por regra (sem aninhamento); só cores em #hex, rgb()/rgba(), white e black (o resto vira "Conferir à mão"); o contorno só é medido contra fundos chapados; foco fica de fora (outra regra). Ainda não provado: o contraste do contorno como o leitor de tela e o modo de alto contraste do Windows o mostram. Depois do ataque da leva 19: o tema escuro agora é lido também quando a regra é só `[data-theme=dark]{...}`, `body[data-theme=dark]` e por classe (`html.dark`, `body.dark`, `.dark input`); tema por outro atributo (`[data-mode=dark]`) devolve “Não conferido” com o nome do atributo; o contorno escrito só em partes (`border-color`, ou `border-width`, `border-style` e `border-color`) é medido como o `border`. Limites que seguem: só `border` e `border-bottom` com largura entram na conta de largura e estilo (`border-bottom-color` sozinho, `outline` e `box-shadow` com desfoque não); `.form-control`, `[class*=input]` e `.is-invalid` não são vistos como campo (só `input`, `select`, `textarea` e `.campo`/`.input`). Além disso, o atributo de `temas.atributos` precisa ser um nome de atributo (letras, números, hífen), senão a conferência recusa.
const ERRO_A75 = 'Não deu para conferir: passe o texto do CSS (até 200000 letras) e, se quiser, { fundos (nomes de variável, como "--bg"), minimo (de 1 a 21), temas }.';
const FUNDOS_PADRAO_A75 = ['--bg', '--surface', '--fundo', '--superficie'];
const TEMAS_PADRAO_A75 = { atributos: ['data-tema', 'data-theme'], escuro: ['escuro', 'dark'], claro: ['claro', 'light'] };
const MAX_CSS_A75 = 200000;
const limpoA75 = (t) => t.replace(/\s+/g, ' ').trim();
// Primeiro caractere de `alvos` a partir de i que não está entre aspas nem dentro de parênteses (url(data:...;base64) tem ; e / dentro).
function acharA75(t, i, alvos) {
  let aspa = '', paren = 0;
  for (; i < t.length; i++) {
    const c = t[i];
    if (aspa) { if (c === '\\') i++; else if (c === aspa) aspa = ''; continue; }
    if (c === '"' || c === "'") aspa = c;
    else if (c === '(') paren++;
    else if (c === ')') paren = Math.max(0, paren - 1);
    else if (!paren && alvos.includes(c)) return i;
  }
  return -1;
}
function fecharA75(t, abre) {
  let nivel = 1, j = abre + 1;
  for (;;) {
    const k = acharA75(t, j, ['{', '}']);
    if (k < 0) return -1;
    nivel += t[k] === '{' ? 1 : -1;
    if (nivel === 0) return k;
    j = k + 1;
  }
}
// separa por vírgula ou espaço fora de parênteses e de aspas
function partesA75(v, sep) {
  const out = []; let ini = 0;
  for (let k = acharA75(v, 0, [sep]); k >= 0; k = acharA75(v, ini, [sep])) { out.push(v.slice(ini, k).trim()); ini = k + 1; }
  out.push(v.slice(ini).trim());
  return out;
}
// Lê o CSS: regras com seletor, declarações e o tema (claro, escuro ou nenhum). Devolve { regras, avisos }; o que não dá para ler vira aviso.
function lerCssA75(css, T) {
  const regras = [], avisos = [], texto = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const temaDoSeletor = (s) => {
    const limpo = s.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '');
    for (const a of T.atributos) for (const m of limpo.matchAll(new RegExp('\\[\\s*' + a + '\\s*=\\s*["\']?([\\w-]+)["\']?\\s*\\]', 'g'))) {
      if (T.escuro.includes(m[1])) return 'escuro';
      if (T.claro.includes(m[1])) return 'claro';
    }
    const c = limpo.match(/^\s*(?:html|body|:root)?(?:\[[^\]]*\])*\.([\w-]+)(?![\w-])/);   // tema por classe: html.dark, body.dark, .dark .campo
    if (c && T.escuro.includes(c[1])) return 'escuro';
    if (c && T.claro.includes(c[1])) return 'claro';
    return null;
  };
  const semTema = (s) => s.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '').replace(/\[[^\]]*\]/g, '').replace(/\.([\w-]+)/g, (m, c) => T.escuro.includes(c) || T.claro.includes(c) ? '' : m).trim();
  const avisados = new Set();
  const outroAtributo = (s) => {   // tema declarado por um atributo que não está na lista: não lido, e avisa
    for (const m of s.matchAll(/\[\s*([\w-]+)\s*=\s*["']?([\w-]+)["']?\s*\]/g)) if (!T.atributos.includes(m[1]) && (T.escuro.includes(m[2]) || T.claro.includes(m[2])) && !avisados.has(m[1])) { avisados.add(m[1]); avisos.push('Não conferido: o tema vem de [' + m[1] + '=' + m[2] + '], que não está em { temas: { atributos } }; esse atributo não foi lido (diga o nome dele nas opções)'); }
  };
  const andar = (t, ctx) => {
    let i = 0;
    while (i < t.length) {
      const fim = acharA75(t, i, ['{', ';', '}']);
      if (fim < 0) { if (t.slice(i).trim()) avisos.push('Não conferido: sobrou CSS que não deu para ler perto de "' + limpoA75(t.slice(i)).slice(0, 40) + '"'); break; }
      if (t[fim] !== '{') { i = fim + 1; continue; }              // @import e @charset (sem bloco) e sobras
      const prel = limpoA75(t.slice(i, fim)), fecha = fecharA75(t, fim);
      if (fecha < 0) { avisos.push('Não conferido: chave sem fechar perto de "' + prel.slice(0, 40) + '"; o resto do CSS não foi lido'); break; }
      const corpo = t.slice(fim + 1, fecha); i = fecha + 1;
      if (/^@media/i.test(prel)) {
        const m = prel.slice(6);
        if (/^\s*print\s*$/.test(m)) continue;
        andar(corpo, { tema: /prefers-color-scheme\s*:\s*dark/.test(m) ? 'escuro' : /prefers-color-scheme\s*:\s*light/.test(m) ? 'claro' : ctx.tema });
      } else if (/^@(supports|layer|container)/i.test(prel)) andar(corpo, ctx);
      else if (prel.startsWith('@')) continue;
      else if (acharA75(corpo, 0, ['{']) >= 0) avisos.push('Não conferido: CSS aninhado em "' + prel.slice(0, 40) + '"; a nota lê só regra por regra');
      else {
        const decl = new Map();
        for (const d of partesA75(corpo, ';')) {
          const k = acharA75(d, 0, [':']);
          if (k < 0) continue;
          decl.set(d.slice(0, k).trim().toLowerCase(), d.slice(k + 1).replace(/!important/i, '').trim());
        }
        for (const s of partesA75(prel, ',')) {
          outroAtributo(s);
          const doSeletor = temaDoSeletor(s), resto = semTema(s);
          regras.push({ seletor: s, decl, tema: doSeletor || ctx.tema, raiz: /^(:root|html|body)$/.test(resto) || (resto === '' && !!doSeletor) });
        }
      }
    }
  };
  andar(texto, { tema: null });
  return { regras, avisos };
}
function lerCorA75(v) {
  v = (v || '').trim().toLowerCase();
  let m = v.match(/^#([0-9a-f]{3,8})$/);
  if (m) {
    let h = m[1];
    if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
    if (h.length !== 6 && h.length !== 8) return null;
    return [0, 2, 4].map((k) => parseInt(h.slice(k, k + 2), 16)).concat(h.length === 8 ? parseInt(h.slice(6), 16) / 255 : 1);
  }
  m = v.match(/^rgba?\(\s*([\d.]+)[\s,]+([\d.]+)[\s,]+([\d.]+)(?:\s*[,/]\s*([\d.]+%?))?\s*\)$/);
  if (m) {
    const a = m[4] === undefined ? 1 : m[4].endsWith('%') ? parseFloat(m[4]) / 100 : parseFloat(m[4]);
    return [+m[1], +m[2], +m[3], a];
  }
  if (v === 'white') return [255, 255, 255, 1];
  if (v === 'black') return [0, 0, 0, 1];
  return null;
}
function luminanciaA75([r, g, b]) {
  const c = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
}
function contrasteA75(a, b) {
  const [x, y] = [luminanciaA75(a), luminanciaA75(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
// as variáveis da raiz num tema, e como trocar var(--x) pelo valor
function variaveisA75(regras, tema) {
  const vars = new Map();
  for (const r of regras) if ((r.tema === null || r.tema === tema) && r.raiz) for (const [k, v] of r.decl) vars.set(k, v);
  const resolver = (v, n = 0) => {
    if (v == null || n > 10) return v;
    return v.replace(/var\(\s*(--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\)[^()]*)*))?\)/g, (_, nome, reserva) => {
      const x = vars.has(nome) ? vars.get(nome) : reserva;
      return x == null ? 'SEM-VALOR' : resolver(x.trim(), n + 1);
    });
  };
  return { vars, resolver };
}
function opcoesA75(opcoes, padrao) {
  const o = opcoes === undefined ? {} : opcoes;
  if (o === null || typeof o !== 'object') return null;
  const minimo = o.minimo === undefined ? padrao : o.minimo;
  if (typeof minimo !== 'number' || !(minimo >= 1 && minimo <= 21)) return null;
  const T = o.temas === undefined ? TEMAS_PADRAO_A75 : o.temas;
  if (T === null || typeof T !== 'object' || ![T.atributos, T.escuro, T.claro].every((l) => Array.isArray(l) && l.every((x) => typeof x === 'string'))) return null;
  if (Array.isArray(T.atributos) && !T.atributos.every((x) => /^[a-z][\w-]{0,40}$/i.test(x))) return null;
  return { ...o, minimo, T };
}
const NAO_E_CAMPO_A75 = /\[type=["']?(checkbox|radio|range|color|file|hidden|submit|button|reset|image)["']?\]/;
function conferirBordaDosCamposA75(css, opcoes) {
  try {
    const o = opcoesA75(opcoes, 3), pedidos = o && o.fundos !== undefined ? o.fundos : null;
    if (typeof css !== 'string' || !css.trim() || css.length > MAX_CSS_A75 || !o || (pedidos !== null && (!Array.isArray(pedidos) || !pedidos.length || !pedidos.every((f) => /^--[\w-]+$/.test(f))))) return { erro: ERRO_A75 };
    const { regras, avisos } = lerCssA75(css, o.T), semNot = (s) => s.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, '');
    const ehCampo = (s) => /(^|[\s>+~(,.])(input|select|textarea)(?![\w-])/.test(semNot(s).replace(/:is\(/g, ' ('))
      && !NAO_E_CAMPO_A75.test(semNot(s)) && !/::/.test(s)
      && !/:(focus|focus-visible|focus-within|disabled|read-only|-webkit-autofill|autofill)\b|\[(disabled|readonly)\]/.test(semNot(s));
    const estado = (s) => /\[aria-invalid=["']?true["']?\]|:(user-)?invalid\b/.test(semNot(s)) ? 'erro' : /:hover\b/.test(semNot(s)) ? 'hover' : 'parado';
    const campos = regras.filter((r) => ehCampo(r.seletor)), doisTemas = regras.some((r) => r.tema), erros = [];
    const NOME = { parado: 'Campo', hover: 'Campo com o mouse em cima', erro: 'Campo com erro' };
    const fmt = (n) => n.toFixed(2).replace('.', ','), min = String(o.minimo).replace('.', ',');
    for (const tema of doisTemas ? ['claro', 'escuro'] : ['claro']) {
      const vale = (r) => r.tema === null || r.tema === tema, { vars, resolver } = variaveisA75(regras, tema), pre = doisTemas ? 'Tema ' + tema + ': ' : '';
      const fundos = pedidos || FUNDOS_PADRAO_A75.filter((f) => vars.has(f));
      if (!fundos.length) { erros.push('Não conferido: ' + pre + 'nenhum dos fundos (' + FUNDOS_PADRAO_A75.join(', ') + ') existe no CSS; diga quais são em { fundos }'); continue; }
      for (const f of fundos) if (!vars.has(f)) erros.push('Não conferido: ' + pre + 'o fundo ' + f + ' não existe no CSS');
      for (const est of ['parado', 'hover', 'erro']) {
        const d = new Map();
        // primeiro o campo parado, depois o estado (que pesa mais no CSS), cada um na ordem do arquivo
        const daVez = [...campos.filter((r) => estado(r.seletor) === 'parado'), ...campos.filter((r) => estado(r.seletor) === est)];
        for (const r of daVez) if (vale(r)) for (const [k, v] of r.decl) {
          if (k === 'border' || k === 'border-bottom') { d.delete('border-color'); d.delete('border-width'); d.delete('border-style'); }
          if (k === 'border') d.delete('border-bottom');
          d.set(k, v);
        }
        if (est !== 'parado' && !campos.some((r) => vale(r) && estado(r.seletor) === est)) continue;
        // o contorno: borda inteira, linha de baixo ou sombra de 1 px; senão, o fundo do campo
        let corBorda = null, temBorda = false, declarou = false;
        for (const k of ['border', 'border-bottom']) if (d.has(k)) {
          declarou = true;
          const v = resolver(d.get(k)).toLowerCase();
          if (/\b(none|hidden)\b/.test(v)) continue;
          const toks = partesA75(v, ' ').filter(Boolean), larg = toks.find((x) => /^[\d.]+(px|rem|em)?$/.test(x));
          if (larg && parseFloat(larg) === 0) continue;
          temBorda = true; corBorda = toks.filter((x) => !/^[\d.]+(px|rem|em)?$/.test(x) && !/^(solid|dashed|dotted|double|groove|ridge|inset|outset)$/.test(x)).join(' ') || null;
        }
        if (d.has('border-color')) { corBorda = resolver(d.get('border-color')).trim().split(/\s+(?![^(]*\))/).pop(); if (!declarou) temBorda = true; declarou = true; }   // só a cor: a borda do navegador, na cor escrita
        if (d.has('border-style') && /none|hidden/.test(d.get('border-style'))) temBorda = false;
        if (d.has('border-width') && /^0(px)?$/.test(d.get('border-width').trim())) temBorda = false;
        // sombra que desenha um contorno: sem desfoque e com espalhamento (0 0 0 1px cor); sombra suave não conta
        const anel = (c) => { const n = partesA75(c, ' ').filter((x) => /^-?[\d.]+(px)?$/.test(x)).map(parseFloat); return n.length === 4 && n[2] === 0 && n[3] > 0; };
        const sombra = d.has('box-shadow') ? partesA75(resolver(d.get('box-shadow')), ',').find(anel) : null;
        if (!temBorda && sombra) { temBorda = true; corBorda = partesA75(sombra, ' ').filter((x) => x !== 'inset' && !/^-?[\d.]+(px)?$/.test(x)).join(' '); }
        const fundoCampo = d.get('background-color') || d.get('background'), corCampo = fundoCampo ? lerCorA75(resolver(fundoCampo)) : null;
        if (!temBorda && !declarou && !fundoCampo) continue;               // borda do navegador, que já passa
        for (const nomeFundo of fundos) {
          if (!vars.has(nomeFundo)) continue;
          const valorFundo = resolver(vars.get(nomeFundo)), corFundo = lerCorA75(valorFundo), opaco = (c) => c && c[3] >= 1;
          const rBorda = temBorda && opaco(lerCorA75(corBorda)) && opaco(corFundo) ? contrasteA75(lerCorA75(corBorda), corFundo) : null;
          const rCampo = opaco(corCampo) && opaco(corFundo) ? contrasteA75(corCampo, corFundo) : null;
          if ((rBorda ?? 0) >= o.minimo || (rCampo ?? 0) >= o.minimo) continue;
          if (temBorda && rBorda === null || !opaco(corFundo)) erros.push('Conferir à mão: ' + pre + NOME[est] + ': não deu para medir o contorno (' + String(corBorda).slice(0, 40) + ') sobre ' + nomeFundo + ' (' + String(valorFundo).slice(0, 40) + ')');
          else if (temBorda) erros.push(pre + NOME[est] + ': o contorno (' + corBorda + ') sobre ' + nomeFundo + ' (' + valorFundo + ') dá ' + fmt(rBorda) + ':1; precisa de ' + min + ':1');
          else if (rCampo !== null) erros.push(pre + NOME[est] + ': sem borda, o fundo do campo (' + resolver(fundoCampo) + ') sobre ' + nomeFundo + ' (' + valorFundo + ') dá ' + fmt(rCampo) + ':1; precisa de ' + min + ':1 ou de uma borda');
          else erros.push(pre + NOME[est] + ': sem borda e sem fundo próprio, o campo some sobre ' + nomeFundo + '; ponha uma borda de ' + min + ':1');
        }
      }
    }
    return erros.concat(avisos);
  } catch (e) { return { erro: ERRO_A75 }; }
}
