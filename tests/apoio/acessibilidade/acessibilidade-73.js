// Campo preenchido pelo navegador (autofill) legível nos dois temas (acessibilidade 73). Onde a descrição da regra e esta nota divergem, vale a nota: `conferirCampoPreenchidoA73` segue o mesmo método (lê o texto do CSS, sem navegador), mas o código do arquivo de regras falhava em sete pontos, medidos num Chromium: (1) a primeira regra depois de `@import` ou `@charset` era engolida: um CSS que começa por `@charset "utf-8";` e tem a regra do autofill logo em seguida voltava "tudo certo", sem ler a regra; (2) o tema escuro só era reconhecido por `[data-tema="escuro"]`, e o app usa `data-theme="dark"`: as cores do escuro valiam também para o claro (a última escrita ganhava) e o claro nunca era medido; (3) uma chave `{` dentro de um texto entre aspas (`content: "{"`) fazia o resto do CSS sumir sem aviso; (4) CSS aninhado (`&`) e chave sem fechar eram lidos errado ou ignorados em silêncio (agora viram linha "Não conferido"); (5) `minimo` com NaN, texto ou fora de 1 a 21 deixava a conferência passar sempre; (6) `null` e texto que não é CSS subiam com `TypeError`; (7) CSS enorme não tinha limite (agora 200000 letras). Os nomes dos atributos de tema são opção (`temas`). Limites: só lê regra por regra (sem aninhamento); só cores em #hex, rgb()/rgba(), white e black (o resto vira "Conferir à mão"); mede o texto do CSS, não a tela. Ainda não provado: o preenchimento automático de verdade (o navegador só o mostra com dados guardados, num aparelho real: Chrome e Safari no iPhone e no Android). Depois do ataque da leva 19: o tema escuro agora é lido também quando a regra é só `[data-theme=dark]{...}` (sem `html` nem `:root`), `body[data-theme=dark]` e por classe (`html.dark`, `body.dark`, `.dark .campo`; os nomes são os de `temas.escuro` e `temas.claro`); tema declarado por outro atributo (`[data-mode=dark]`) não é lido, e a conferência devolve “Não conferido” dizendo qual atributo não leu (passe-o em `temas.atributos`). Limites que seguem: regra só em `:-webkit-autofill:focus` ou `:hover` sem a regra base passa limpa; a especificidade é ignorada (vale a última regra escrita); `box-shadow` sem `inset` e regra dentro de `@media print` são ignorados. Além disso, o atributo de `temas.atributos` precisa ser um nome de atributo (letras, números, hífen), senão a conferência recusa.
const ERRO_A73 = 'Não deu para conferir: passe o texto do CSS (até 200000 letras) e, se quiser, { minimo (de 1 a 21), temas }.';
const TEMAS_PADRAO_A73 = { atributos: ['data-tema', 'data-theme'], escuro: ['escuro', 'dark'], claro: ['claro', 'light'] };
const MAX_CSS_A73 = 200000;
const limpoA73 = (t) => t.replace(/\s+/g, ' ').trim();
// Primeiro caractere de `alvos` a partir de i que não está entre aspas nem dentro de parênteses (url(data:...;base64) tem ; e / dentro).
function acharA73(t, i, alvos) {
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
function fecharA73(t, abre) {
  let nivel = 1, j = abre + 1;
  for (;;) {
    const k = acharA73(t, j, ['{', '}']);
    if (k < 0) return -1;
    nivel += t[k] === '{' ? 1 : -1;
    if (nivel === 0) return k;
    j = k + 1;
  }
}
// separa por vírgula ou espaço fora de parênteses e de aspas
function partesA73(v, sep) {
  const out = []; let ini = 0;
  for (let k = acharA73(v, 0, [sep]); k >= 0; k = acharA73(v, ini, [sep])) { out.push(v.slice(ini, k).trim()); ini = k + 1; }
  out.push(v.slice(ini).trim());
  return out;
}
// Lê o CSS: regras com seletor, declarações e o tema (claro, escuro ou nenhum). Devolve { regras, avisos }; o que não dá para ler vira aviso.
function lerCssA73(css, T) {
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
      const fim = acharA73(t, i, ['{', ';', '}']);
      if (fim < 0) { if (t.slice(i).trim()) avisos.push('Não conferido: sobrou CSS que não deu para ler perto de "' + limpoA73(t.slice(i)).slice(0, 40) + '"'); break; }
      if (t[fim] !== '{') { i = fim + 1; continue; }              // @import e @charset (sem bloco) e sobras
      const prel = limpoA73(t.slice(i, fim)), fecha = fecharA73(t, fim);
      if (fecha < 0) { avisos.push('Não conferido: chave sem fechar perto de "' + prel.slice(0, 40) + '"; o resto do CSS não foi lido'); break; }
      const corpo = t.slice(fim + 1, fecha); i = fecha + 1;
      if (/^@media/i.test(prel)) {
        const m = prel.slice(6);
        if (/^\s*print\s*$/.test(m)) continue;
        andar(corpo, { tema: /prefers-color-scheme\s*:\s*dark/.test(m) ? 'escuro' : /prefers-color-scheme\s*:\s*light/.test(m) ? 'claro' : ctx.tema });
      } else if (/^@(supports|layer|container)/i.test(prel)) andar(corpo, ctx);
      else if (prel.startsWith('@')) continue;
      else if (acharA73(corpo, 0, ['{']) >= 0) avisos.push('Não conferido: CSS aninhado em "' + prel.slice(0, 40) + '"; a nota lê só regra por regra');
      else {
        const decl = new Map();
        for (const d of partesA73(corpo, ';')) {
          const k = acharA73(d, 0, [':']);
          if (k < 0) continue;
          decl.set(d.slice(0, k).trim().toLowerCase(), d.slice(k + 1).replace(/!important/i, '').trim());
        }
        for (const s of partesA73(prel, ',')) {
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
function lerCorA73(v) {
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
function luminanciaA73([r, g, b]) {
  const c = (x) => { x /= 255; return x <= 0.04045 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; };
  return 0.2126 * c(r) + 0.7152 * c(g) + 0.0722 * c(b);
}
function contrasteA73(a, b) {
  const [x, y] = [luminanciaA73(a), luminanciaA73(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
}
// as variáveis da raiz num tema, e como trocar var(--x) pelo valor
function variaveisA73(regras, tema) {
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
function opcoesA73(opcoes, padrao) {
  const o = opcoes === undefined ? {} : opcoes;
  if (o === null || typeof o !== 'object') return null;
  const minimo = o.minimo === undefined ? padrao : o.minimo;
  if (typeof minimo !== 'number' || !(minimo >= 1 && minimo <= 21)) return null;
  const T = o.temas === undefined ? TEMAS_PADRAO_A73 : o.temas;
  if (T === null || typeof T !== 'object' || ![T.atributos, T.escuro, T.claro].every((l) => Array.isArray(l) && l.every((x) => typeof x === 'string'))) return null;
  if (Array.isArray(T.atributos) && !T.atributos.every((x) => /^[a-z][\w-]{0,40}$/i.test(x))) return null;
  return { ...o, minimo, T };
}
const AUTOFILL_A73 = /:(-webkit-)?autofill(?![\w-])/;
const CAMPO_A73 = /(^|[\s>+~(,])(input|textarea|select)(?![\w-])|\.campo(?![\w-])/;
const camadaInsetA73 = (v) => partesA73(v, ',').find((c) => /\binset\b/.test(c)) || '';
// pior contraste quando o fundo é transparente: misturado sobre branco e sobre preto
function piorContrasteA73(texto, fundo) {
  const sobre = (base) => fundo.slice(0, 3).map((c, k) => c * fundo[3] + base[k] * (1 - fundo[3]));
  if (texto[3] < 1) return null;
  return Math.min(contrasteA73(texto, sobre([255, 255, 255])), contrasteA73(texto, sobre([0, 0, 0])));
}
function conferirCampoPreenchidoA73(css, opcoes) {
  try {
    const o = opcoesA73(opcoes, 4.5);
    if (typeof css !== 'string' || !css.trim() || css.length > MAX_CSS_A73 || !o) return { erro: ERRO_A73 };
    const { regras, avisos } = lerCssA73(css, o.T), erros = [];
    const temEscuro = regras.some((r) => r.tema), temas = temEscuro ? ['claro', 'escuro'] : ['claro'];
    const doTema = (tema, filtro) => { const m = new Map(); for (const r of regras) if (filtro(r) && (r.tema === null || r.tema === tema)) for (const [k, v] of r.decl) m.set(k, v); return m; };
    const autofill = regras.filter((r) => AUTOFILL_A73.test(r.seletor));
    const preencheTexto = regras.some((r) => !AUTOFILL_A73.test(r.seletor) && CAMPO_A73.test(r.seletor) && r.decl.has('-webkit-text-fill-color'));
    if (!autofill.length) {
      if (temEscuro) erros.push('Sem regra para o campo preenchido pelo navegador: no tema escuro o preenchimento automático vira um retângulo na cor do navegador; ponha a regra :-webkit-autofill');
      else if (preencheTexto) erros.push('Os campos usam -webkit-text-fill-color e não há regra :-webkit-autofill: no campo preenchido pelo navegador o texto fica sobre o fundo dele e pode sumir');
      return erros.concat(avisos);
    }
    for (const tema of temas) {
      const { resolver } = variaveisA73(regras, tema);
      const d = doTema(tema, (r) => AUTOFILL_A73.test(r.seletor));
      const nome = temEscuro ? 'Tema ' + tema + ': ' : '';
      const sombra = d.get('box-shadow') || '', pinta = /\binset\b/.test(sombra), texto = d.get('-webkit-text-fill-color');
      if (!pinta && (d.has('background') || d.has('background-color'))) erros.push(nome + 'o fundo do campo preenchido usa background, que o navegador ignora; pinte com box-shadow: 0 0 0 1000px <cor> inset');
      if (temEscuro && !pinta && !d.has('background') && !d.has('background-color')) erros.push(nome + 'o campo preenchido fica com o fundo do navegador, que não segue o tema; pinte com box-shadow: 0 0 0 1000px <cor> inset');
      if (pinta && !texto) erros.push(nome + 'o campo preenchido ganha fundo próprio mas o texto fica na cor do navegador; ponha -webkit-text-fill-color');
      if (!texto && preencheTexto) erros.push(nome + 'os campos usam -webkit-text-fill-color e a regra :-webkit-autofill não; o texto preenchido pode sumir no fundo do navegador');
      if (texto && /^transparent$/i.test(texto.trim())) erros.push(nome + 'o texto do campo preenchido está transparente: a pessoa não vê o que o navegador pôs');
      if (texto && !d.has('caret-color')) erros.push(nome + 'o campo preenchido troca a cor do texto mas não a do cursor de digitação (caret-color), que pode sumir no fundo');
      if (pinta && texto && !/^transparent$/i.test(texto.trim())) {
        const corTexto = lerCorA73(resolver(texto)), corSombra = camadaInsetA73(resolver(sombra));
        const corFundo = lerCorA73(partesA73(corSombra, ' ').filter((x) => x && x !== 'inset' && !/^-?[\d.]+([a-z]+)?$/i.test(x)).join(' '));
        const r = corTexto && corFundo && piorContrasteA73(corTexto, corFundo);
        if (!r) erros.push('Conferir à mão: ' + nome + 'não deu para medir o contraste do campo preenchido (' + String(resolver(texto)).slice(0, 40) + ' sobre ' + corSombra.slice(0, 40) + ')');
        else if (r < o.minimo) erros.push(nome + 'texto do campo preenchido com contraste ' + r.toFixed(2).replace('.', ',') + ':1 sobre o fundo; precisa de ' + String(o.minimo).replace('.', ',') + ':1');
      }
    }
    return erros.concat(avisos);
  } catch (e) { return { erro: ERRO_A73 }; }
}
