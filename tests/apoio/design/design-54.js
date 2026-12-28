// Ícone que vem com o nome escrito (design 54). Onde a descrição da regra e esta nota divergem, vale a nota: o HTML do arquivo de regras aponta para `<use href="#i-inicio">` sem trazer o desenho (o `symbol` mora em outro arquivo), e um `use` que não acha o desenho aparece vazio, sem erro nenhum: o botão fica com a palavra e sem ícone, ou só com o ícone invisível e nome nenhum; e o CSS da barra de baixo põe o nome em 12 px sem deixar a aba encolher (`min-width: 0`) nem quebrar a palavra, então com 6 abas numa tela de 320 px uma palavra como "Configurações" passa por cima da aba do lado (medido: o nome tem 80 px numa aba de 53). A regra também é de decisão ("ícone sozinho só onde todo mundo entende", "todas as abas com nome sempre à vista"), que o código não conferia. `conferirIconesD54(doc, { raiz })` mede a tela: para cada botão, link ou aba que tem desenho (`svg`, `img`, `i`), vê o nome que está à vista de verdade (descontando o que é escondido por `display`, `visibility`, `clip`, letra de 0 px ou fora da tela); sem nome à vista, só passam busca, fechar, apagar e voltar (pelo `aria-label`), e dentro de `nav` nenhuma aba pode ficar sem nome; com nome à vista, a letra de 12 px ou mais, o nome inteiro dentro da aba e a palavra que não cabe sem quebrar no meio (acusa a palavra e pede para encurtar); o `use` que aponta para um desenho que não existe; toque de 44 px. O CSS (`design-54.css`, só dentro de `.barra-d54`) deixa a aba encolher e quebrar palavra comprida, com letra de 12 px. Limites conhecidos: o emoji como ícone é outra regra (A3); "o ícone é entendido por todo mundo" é decisão de quem conhece o público e a lista de quatro vem da regra; o desenho de um `img` (um arquivo) não é aberto para ver se tem conteúdo.
const ERRO_DOC_D54 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_OPC_D54 = 'Opções inválidas: { raiz?: seletor do pedaço da tela a conferir }.';
const SOZINHO_D54 = /^(buscar|pesquisar|procurar|fechar|apagar|excluir|remover|voltar|lupa)$/;
const docOkD54 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelectorAll === 'function' && typeof d.createRange === 'function';
const vistoD54 = (el) => { try { const r = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true }) && r.width > 0 && r.height > 0; } catch (e) { return false; } };
const semAcentoD54 = (t) => String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
const nomeD54 = (el) => (el.getAttribute('aria-label') || el.textContent || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 30);

// Texto que a pessoa vê de verdade dentro do controle: os nós de texto cujo pai desenha, tem letra e não está recortado nem fora da tela.
function textosD54(doc, el, win) {
  const andar = doc.createTreeWalker(el, 4), achados = [];
  let no;
  while ((no = andar.nextNode())) {
    if (!no.data.trim() || no.parentElement.closest('svg, title')) continue;
    const p = no.parentElement, cs = win.getComputedStyle(p), r = p.getBoundingClientRect();
    if (!vistoD54(p) || parseFloat(cs.fontSize) < 1 || cs.opacity === '0' || cs.visibility !== 'visible') continue;
    if (r.width <= 1 || r.height <= 1 || r.right < 0 || r.bottom < 0 || /rect\(\s*0(px)?[ ,]+0(px)?[ ,]+0(px)?[ ,]+0(px)?\s*\)|inset\(\s*50%/.test(cs.clip + cs.clipPath) || cs.textIndent.startsWith('-')) continue;
    achados.push({ no, p, cs, r });
  }
  return achados;
}

// opcoes: { raiz: seletor do pedaço a conferir }. Devolve a lista de achados ou { erro }.
function conferirIconesD54(doc, opcoes) {
  try {
    if (!docOkD54(doc)) return { erro: ERRO_DOC_D54 };
    let raiz = doc.body;
    if (opcoes !== undefined) {
      if (opcoes === null || typeof opcoes !== 'object' || (opcoes.raiz !== undefined && (typeof opcoes.raiz !== 'string' || !opcoes.raiz.trim() || opcoes.raiz.length > 80))) return { erro: ERRO_OPC_D54 };
      if (opcoes.raiz !== undefined) { raiz = doc.querySelector(opcoes.raiz); if (!raiz) return ['Não achei o pedaço da tela (' + opcoes.raiz + ').']; }
    }
    const win = doc.defaultView, achados = [], vw = win.innerWidth;
    for (const c of [...raiz.querySelectorAll('button, a[href], [role=button], [role=tab]')].filter(vistoD54).slice(0, 300)) {
      const desenho = c.querySelector('svg, img, i, [data-icone]');
      if (!desenho) continue;
      const nome = nomeD54(c), aria = semAcentoD54(c.getAttribute('aria-label') || ''), vistos = textosD54(doc, c, win), r = c.getBoundingClientRect(), emNav = !!c.closest('nav');
      for (const u of c.querySelectorAll('use')) {
        const ref = (u.getAttribute('href') || u.getAttribute('xlink:href') || '').trim();
        if (/^#./.test(ref) && !doc.getElementById(ref.slice(1))) achados.push('O ícone ' + ref.slice(0, 30) + ' de "' + nome + '" aponta para um desenho que não existe: o ícone aparece vazio.');
      }
      if (!vistos.length) {
        if (!(c.getAttribute('aria-label') || c.getAttribute('title') || c.textContent.trim())) achados.push('O botão só tem um desenho e nenhum nome (nem aria-label): ninguém sabe o que ele faz.');
        else if (emNav) achados.push('A aba "' + nome + '" está sem o nome à vista: na barra de navegação todas as abas mostram o nome, sempre.');
        else if (!SOZINHO_D54.test(aria)) achados.push('O ícone "' + nome + '" está sozinho: escreva a palavra ao lado (só busca, fechar, apagar e voltar ficam sem palavra).');
      } else {
        for (const v of vistos) {
          const px = parseFloat(v.cs.fontSize), palavras = v.no.data.trim().split(/\s+/);
          if (px < 11.95) { achados.push('O nome "' + nome + '" está em ' + Math.round(px * 10) / 10 + ' px; o mínimo é 12 px.'); break; }
          if (v.p.scrollWidth > v.p.clientWidth + 1 || v.r.right > r.right + 1 || v.r.left < r.left - 1 || v.r.right > vw + 0.5) { achados.push('O nome "' + nome + '" passa da aba (' + Math.round(v.r.width) + ' px numa aba de ' + Math.round(r.width) + '): encurte a palavra, nunca a esconda.'); break; }
          const rg = doc.createRange();
          for (const pal of palavras) {
            const i = v.no.data.indexOf(pal); if (i < 0) continue;
            rg.setStart(v.no, i); rg.setEnd(v.no, i + pal.length);
            if (new Set([...rg.getClientRects()].map((q) => Math.round(q.top))).size > 1) { achados.push('A palavra "' + pal.slice(0, 20) + '" de "' + nome + '" quebra no meio por falta de lugar: encurte a palavra.'); break; }
          }
        }
        if (r.width < 43.5 || r.height < 43.5) achados.push('O botão "' + nome + '" tem ' + Math.round(r.width) + ' × ' + Math.round(r.height) + ' px; o toque pede 44 × 44.');
      }
    }
    return [...new Set(achados)];
  } catch (e) { return { erro: ERRO_DOC_D54 }; }
}
