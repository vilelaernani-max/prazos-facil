// Regiões da página que o leitor de tela lista e deixa pular: conferência que vê o que está na tela (acessibilidade 36). Onde a descrição da regra e esta nota divergem, vale a nota: `conferirRegioesA36` segue com o mesmo método, mas o código do arquivo de regras falhava em cinco pontos: (1) dois menus com o MESMO nome ("Principal" e "principal", ou os dois "Principal") passavam, e o leitor lista duas regiões iguais (agora o nome é comparado sem caixa nem acento); (2) um `main` que existe mas está escondido por CSS (`display:none`) contava como o main da tela, e o leitor ficava sem região principal (agora o main precisa estar visível); (3) menu `hidden` contava para a regra "mais de um menu precisa de nome" (agora só conta o que aparece); (4) a regra que dá nome à conferência, "tudo o que a pessoa vê está dentro de uma região", não era conferida: texto ou controle solto fora de qualquer região some da lista do leitor (agora `conteudoSoltoA36` acusa até 5, com o texto de cada um, e o link Pular e o que tem `data-fora-de-regiao-ok` ficam de fora); (5) `null` ou objeto que não é página subia com `TypeError` (agora volta `{ erro }`). Limites: o tipo "topo", "menu", "rodapé" e "lateral" feito com `div` só é achado pela classe (`topo`, `cabecalho`, `rodape`, `menu`, `nav-baixo`, `barra-baixo`, `lateral`); o nome da região é o `aria-label` ou o texto do `aria-labelledby`; no máximo 20.000 elementos olhados. Depois do ataque da leva 19: (6) "Rodapé" (precomposto) escapava do `\b` do JavaScript e agora é achado como "Navegação" e "Cabeçalho" (o nome é comparado sem acento); (7) passar de 20.000 trechos de texto devolve o aviso "não conferido" em vez de `[]`; (8) `input`, `select`, `textarea` e imagem com `alt` soltos fora de região também são achados (antes só texto); (9) `aria-labelledby` com mais de um id, texto solto só de invisível, menu com `visibility:hidden` e nomes que só diferem por invisível passam a ser tratados como a pessoa e o leitor veem; `div.menu` dentro de `nav`, `header`, `footer` ou `aside` não é mais acusado. (10) Texto dentro de região viva (`role="status"`, `alert`, `log` ou `aria-live`) não é mais acusado como "fora de região" (o leitor fala o que entra nela; o botão, link ou campo dentro dela continua acusado). Limites que seguem: `header` dentro de `article` conta como região (não é `banner`), `div role="region"` ou `dialog` sem nome conta como região, classes fora da lista (`header`, `menu-lateral`, `section.topo`) e nomes em inglês ("Navigation") não são pegos, e iframe e shadow DOM não são vistos. Ainda não provado: a lista de regiões no leitor de tela de verdade.
const ERRO_DOC_A36 = 'Não deu para conferir: passe a página (document) já montada.';
const PAPEL_A36 = { topo: 'header', cabecalho: 'header', rodape: 'footer', menu: 'nav', 'nav-baixo': 'nav', 'barra-baixo': 'nav', lateral: 'aside' };
const REGIAO_A36 = 'header, nav, main, aside, footer, search, dialog, form[aria-label], form[aria-labelledby], section[aria-label], section[aria-labelledby], [role="banner"], [role="navigation"], [role="main"], [role="complementary"], [role="contentinfo"], [role="search"], [role="region"], [role="form"], [role="dialog"], [role="alertdialog"]';
const semA36 = (s) => String(s).normalize('NFD').replace(/[\p{Diacritic}\p{Cf}]/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
const mostraA36 = (el) => { try { return el.checkVisibility({ checkVisibilityCSS: true, visibilityProperty: true }) && !el.closest('[hidden], [aria-hidden="true"]'); } catch (e) { return false; } };
// A região (ou o main) em volta só vale se estiver dentro do corpo conferido: a página pode ser só um pedaço de outra.
const dentroA36 = (doc, el, sel) => { const r = el.closest(sel); return !!r && doc.body.contains(r); };
// Região viva (role status, alert, log ou aria-live): o leitor fala o que entra nela, então o texto dela não é "solto"; o controle dentro dela (botão, link, campo) continua precisando de uma região.
const VIVA_A36 = '[role="status"], [role="alert"], [role="log"], [aria-live]:not([aria-live="off"])', CONTROLE_A36 = 'button, a[href], input, select, textarea, summary, [role="button"]';
const curtoA36 = (t) => String(t).replace(/[\p{Cc}\p{Cf}]/gu, '').slice(0, 40);
function conferirRegioesA36(doc) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.querySelectorAll !== 'function' || typeof doc.getElementById !== 'function' || !doc.body) return { erro: ERRO_DOC_A36 };
    const erros = [];
    const nome = (el) => (el.getAttribute('aria-label') || (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map((i) => (doc.getElementById(i) || { textContent: '' }).textContent).join(' ') || '').trim();
    const mains = [...doc.querySelectorAll('main, [role="main"]')];
    if (mains.length !== 1) erros.push(mains.length + ' main na página (contando telas escondidas): deixe um só e troque o conteúdo dentro dele');
    else if (!mostraA36(mains[0])) erros.push('o main está escondido: o leitor de tela fica sem a região principal');
    doc.querySelectorAll('div[class], span[class]').forEach((el) => {
      if (el.hasAttribute('role') || dentroA36(doc, el, 'main, dialog, header, nav, footer, aside, [role="menu"]')) return;
      const c = [...el.classList].find((k) => Object.prototype.hasOwnProperty.call(PAPEL_A36, k));
      if (c) erros.push('div.' + curtoA36(c) + ': use <' + PAPEL_A36[c] + '> para virar região que o leitor lista');
    });
    const navs = [...doc.querySelectorAll('nav, [role="navigation"]')].filter(mostraA36);
    if (navs.length > 1) {
      navs.filter((n) => !nome(n)).forEach(() => erros.push('nav sem nome numa página com mais de um menu (aria-label "Principal", "Seções da ficha")'));
      const vistos = new Set();
      for (const n of navs) { const k = semA36(nome(n)); if (k && vistos.has(k)) erros.push('dois menus com o mesmo nome: "' + curtoA36(nome(n)) + '"'); vistos.add(k); }
    }
    doc.querySelectorAll('header, nav, main, aside, footer, form[role="search"], search, [role="region"], section[aria-label]').forEach((el) => {
      const n = nome(el);
      if (/\b(navegacao|regiao|cabecalho|rodape)\b/.test(semA36(n))) erros.push('"' + curtoA36(n) + '": o leitor já diz o tipo da região; deixe só o que a distingue ("Principal")');
    });
    doc.querySelectorAll('input[type="search"]').forEach((i) => {
      if (!i.closest('search, [role="search"]')) erros.push('busca "' + curtoA36((i.labels && i.labels[0] ? i.labels[0].textContent.trim() : '') || i.name) + '" fora de form role="search"');
    });
    return erros;
  } catch (e) { return { erro: ERRO_DOC_A36 }; }
}
// Texto ou controle fora de qualquer região: o leitor de tela não lista nem deixa pular.
function conteudoSoltoA36(doc) {
  try {
    if (doc === null || typeof doc !== 'object' || !doc.body || typeof doc.createTreeWalker !== 'function') return { erro: ERRO_DOC_A36 };
    const soltos = [], vistos = new Set();
    const solto = (el, texto) => el && !vistos.has(el) && !el.closest('a.pular, a.pular-a1, [data-fora-de-regiao-ok]') && !(texto && el.closest(VIVA_A36) && !el.closest(CONTROLE_A36)) && !dentroA36(doc, el, REGIAO_A36) && mostraA36(el);
    const andar = doc.createTreeWalker(doc.body, doc.defaultView.NodeFilter.SHOW_TEXT);
    let lidos = 0, cortou = false;
    for (let n; (n = andar.nextNode());) {
      if (++lidos > 20000) { cortou = true; break; }
      const el = n.parentElement;
      if (!curtoA36(n.textContent).trim() || !solto(el, true)) continue;
      vistos.add(el); soltos.push(el);
    }
    for (const el of [...doc.body.querySelectorAll('input:not([type="hidden"]), select, textarea, img[alt]:not([alt=""])')].slice(0, 20000)) { let pai = el.parentElement; while (pai && !vistos.has(pai)) pai = pai.parentElement; if (!pai && solto(el)) { vistos.add(el); soltos.push(el); } }
    const erros = soltos.slice(0, 5).map((el) => 'fora de qualquer região: <' + el.tagName.toLowerCase() + '> "' + curtoA36(el.textContent.trim() || el.getAttribute('alt') || el.getAttribute('aria-label') || el.name || '') + '"');
    if (soltos.length > 5) erros.push('e mais ' + (soltos.length - 5) + ' trechos fora de região');
    if (cortou) erros.push('não conferido: a página tem mais de 20.000 trechos de texto; só os 20.000 primeiros foram olhados');
    return erros;
  } catch (e) { return { erro: ERRO_DOC_A36 }; }
}
