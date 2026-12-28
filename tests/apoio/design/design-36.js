// Modo escuro feito de verdade (design 36). Onde a descrição da regra e esta nota divergem, vale a nota. O script do `<head>` do arquivo de regras (`localStorage.getItem('tema')` direto) cai com `SecurityError` quando o armazenamento está bloqueado (Safari em aba privada, cookies desligados) e deixa a página sem tema e com erro no console; e um valor guardado que não é `claro` nem `escuro` (um "<b>", um "Escuro ") vira atributo do `html` do mesmo jeito. O CSS do exemplo só troca quatro cores: a borda, o texto de apoio e as demais cores ficam as do claro no escuro (nem existem no exemplo, e quem usa `var(--borda)` fica sem borda), e o verde `#1B8A4B` da família dá 4,39:1 no branco quando é usado como texto de link (abaixo de 4,5:1; medido). `lerTemaD36(armazem)` devolve só `claro` ou `escuro` (o padrão é claro) e nunca lança; `guardarTemaD36(armazem, tema)` guarda só esses dois valores e diz se deu; `aplicarTemaD36(doc, armazem)` lê e põe o atributo `data-tema` no `html`, com o valor explícito nos dois temas. `conferirTemaD36(doc, { raiz, atributo, tokens })` põe cada tema na raiz (por padrão o `html` e `data-tema`), lê as cores que o navegador pinta e confere o que a regra manda: fundo que não é preto puro nem texto branco puro no escuro, cartão mais claro que o fundo, texto, texto de apoio e destaque com 4,5:1 sobre o fundo e sobre o cartão nos dois temas, destaque menos saturado no escuro, `color-scheme: dark` no escuro, e cada cor que não muda entre os dois temas (esqueceu de trocar) ou que nem existe. Devolve os achados e tira o atributo de volta como estava. Limites conhecidos: cor com transparência é medida sem o fundo por baixo (e acusada); a regra "impressão e PDF saem no claro" depende do `@media screen` do CSS e não é medida aqui; foto e logo nos dois temas são conferência a olho.
const ERRO_DOC_D36 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_OPC_D36 = 'Opções inválidas: { raiz?: seletor, atributo?: nome do atributo, tokens?: { fundo, superficie, texto, suave, primaria, borda } com nomes como "--fundo" }.';
const TEMAS_D36 = ['claro', 'escuro'];
const VALOR_DO_ATRIBUTO_D36 = { claro: 'light', escuro: 'dark' }; // molde: src/tema.js põe data-theme="light" ou "dark" (única mudança na nota: o nome do valor do atributo)
const TOKENS_D36 = { fundo: '--fundo', superficie: '--superficie', texto: '--texto', suave: '--texto-suave', primaria: '--primaria', borda: '--borda' };
const OBRIGATORIOS_D36 = ['fundo', 'superficie', 'texto', 'primaria'];
const NOMES_D36 = { fundo: 'o fundo', superficie: 'o cartão', texto: 'o texto', suave: 'o texto de apoio', primaria: 'o destaque', borda: 'a borda' };
const docOkD36 = (d) => d !== null && typeof d === 'object' && d.body && d.documentElement && d.defaultView && typeof d.querySelector === 'function' && typeof d.createElement === 'function';
const armazemD36 = (a) => a !== null && typeof a === 'object' && typeof a.getItem === 'function';
const luzD36 = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const razaoD36 = (a, b) => { const [x, y] = [luzD36(a), luzD36(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
const numD36 = (n) => n.toFixed(2).replace('.', ',');
const hslSD36 = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => v / 255), mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2; return mx === mn ? 0 : (mx - mn) / (1 - Math.abs(2 * l - 1)); };

function lerTemaD36(armazem) {
  try { if (!armazemD36(armazem)) return 'claro'; const t = armazem.getItem('tema'); return t === 'escuro' ? 'escuro' : 'claro'; } catch (e) { return 'claro'; }
}
function guardarTemaD36(armazem, tema) {
  try { if (!armazemD36(armazem) || typeof armazem.setItem !== 'function' || !TEMAS_D36.includes(tema)) return false; armazem.setItem('tema', tema); return true; } catch (e) { return false; }
}
function aplicarTemaD36(doc, armazem) {
  try {
    if (doc === null || typeof doc !== 'object' || !doc.documentElement || typeof doc.documentElement.setAttribute !== 'function') return { erro: ERRO_DOC_D36 };
    const tema = lerTemaD36(armazem); doc.documentElement.setAttribute('data-tema', tema); return tema;
  } catch (e) { return { erro: ERRO_DOC_D36 }; }
}

// opcoes: { raiz, atributo, tokens }. Devolve a lista de achados ou { erro }.
function conferirTemaD36(doc, opcoes) {
  let alvo = null, tinha = null, atributo = 'data-tema';
  try {
    if (!docOkD36(doc)) return { erro: ERRO_DOC_D36 };
    let tokens = TOKENS_D36, seletor = null;
    if (opcoes !== undefined) {
      if (opcoes === null || typeof opcoes !== 'object') return { erro: ERRO_OPC_D36 };
      if (opcoes.raiz !== undefined) { if (typeof opcoes.raiz !== 'string' || !opcoes.raiz.trim() || opcoes.raiz.length > 80) return { erro: ERRO_OPC_D36 }; seletor = opcoes.raiz; }
      if (opcoes.atributo !== undefined) { if (typeof opcoes.atributo !== 'string' || !/^[a-z][a-z0-9-]{0,30}$/.test(opcoes.atributo)) return { erro: ERRO_OPC_D36 }; atributo = opcoes.atributo; }
      if (opcoes.tokens !== undefined) {
        const t = opcoes.tokens;
        if (t === null || typeof t !== 'object' || Object.keys(t).some((k) => !(k in TOKENS_D36) || typeof t[k] !== 'string' || !/^--[\w-]{1,40}$/.test(t[k]))) return { erro: ERRO_OPC_D36 };
        tokens = { ...TOKENS_D36, ...t };
      }
    }
    alvo = seletor ? doc.querySelector(seletor) : doc.documentElement;
    if (!alvo) return ['Não achei a raiz do tema (' + seletor + ').'];
    tinha = alvo.getAttribute(atributo);
    const win = doc.defaultView, achados = [], lidos = {}, ausentes = new Set();
    for (const tema of TEMAS_D36) {
      alvo.setAttribute(atributo, VALOR_DO_ATRIBUTO_D36[tema]);
      const cs = win.getComputedStyle(alvo), cores = {};
      for (const [k, nome] of Object.entries(tokens)) {
        if (cs.getPropertyValue(nome).trim() === '') { ausentes.add(k); continue; }
        const sonda = doc.createElement('span'); sonda.style.setProperty('color', 'var(' + nome + ')'); alvo.append(sonda);
        const m = win.getComputedStyle(sonda).color.match(/[\d.]+/g); sonda.remove();
        if (m) { cores[k] = m.map(Number); if (m.length > 3 && Number(m[3]) < 1 && !achados.some((a) => a.includes(nome + ' tem'))) achados.push('A cor ' + nome + ' tem transparência: medi sem o fundo por baixo.'); }
      }
      lidos[tema] = { cores, esquema: cs.colorScheme };
    }
    for (const k of Object.keys(tokens)) if (ausentes.has(k)) achados.push('A cor ' + tokens[k] + ' (' + NOMES_D36[k] + ') não existe em um dos temas: quem usa ' + tokens[k] + ' fica sem cor' + (OBRIGATORIOS_D36.includes(k) ? ' e esta conferência não vale' : '') + '.');
    for (const tema of TEMAS_D36) {
      const c = lidos[tema].cores;
      const par = (a, b, min, o) => { if (c[a] && c[b] && razaoD36(c[a], c[b]) < min) achados.push('Tema ' + tema + ': ' + NOMES_D36[a] + ' sobre ' + NOMES_D36[b] + ' dá ' + numD36(razaoD36(c[a], c[b])) + ':1; precisa de ' + numD36(min) + ':1.'); };
      for (const k of ['texto', 'suave', 'primaria']) { par(k, 'fundo', 4.5); par(k, 'superficie', 4.5); }
      if (tema === 'escuro') {
        if (c.fundo && c.fundo.slice(0, 3).every((v) => v <= 2)) achados.push('Tema escuro: o fundo é preto puro; use um cinza bem escuro (como #121212).');
        if (c.texto && c.texto.slice(0, 3).every((v) => v >= 253)) achados.push('Tema escuro: o texto é branco puro; use um branco suave (como #E6E6E6).');
        if (c.fundo && c.superficie && luzD36(c.superficie) <= luzD36(c.fundo)) achados.push('Tema escuro: o cartão não fica mais claro que o fundo; o que está por cima sobe um tom em vez de usar sombra.');
        if (!/dark/.test(lidos.escuro.esquema)) achados.push('Tema escuro: falta color-scheme: dark; campos, menus e barras de rolagem continuam claros.');
      } else if (/dark/.test(lidos.claro.esquema)) achados.push('Tema claro: o color-scheme é escuro.');
    }
    for (const k of Object.keys(tokens)) {
      const a = lidos.claro.cores[k], b = lidos.escuro.cores[k];
      if (a && b && a.slice(0, 3).join() === b.slice(0, 3).join()) achados.push('A cor ' + tokens[k] + ' (' + NOMES_D36[k] + ') é a mesma nos dois temas: esqueceu de trocar no escuro.');
    }
    const pc = lidos.claro.cores.primaria, pe = lidos.escuro.cores.primaria;
    if (pc && pe && pc.slice(0, 3).join() !== pe.slice(0, 3).join() && hslSD36(pe) >= hslSD36(pc)) achados.push('O destaque do escuro não é menos saturado que o do claro: deixe a cor um pouco mais suave à noite.');
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D36 }; } finally { try { if (alvo) { if (tinha === null) alvo.removeAttribute(atributo); else alvo.setAttribute(atributo, tinha); } } catch (e) { /* a raiz some junto com a conferência */ } }
}
