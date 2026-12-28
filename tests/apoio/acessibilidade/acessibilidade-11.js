// Títulos que servem de índice da tela: conferência que vê o que a pessoa vê (acessibilidade 11). Onde a descrição da regra e esta nota divergem, vale a nota: `ajustarNiveisA11` e `conferirTitulosA11` seguem com o mesmo método, mas o código do arquivo de regras falhava em seis pontos: (1) título escondido por CSS (`display:none`) contava como título e dava "2 títulos de nível 1" numa tela que mostra um só (agora só conta o que o navegador mostra); (2) título cujo nome vem de `aria-label` ou do `alt` de uma imagem era acusado de "vazio", e título com texto só dentro de um `<span hidden>` passava como cheio (agora vale o nome que o leitor de tela lê); (3) `role="heading"` com `aria-level` fora de 1 a 6 ou que não é número (`"abc"`, `7`) virava `NaN` e passava em silêncio (agora é achado); (4) a tela que começa em `h2`, antes de qualquer `h1`, passava (agora o primeiro título tem de ser o `h1`); (5) `null` ou página sem corpo subia com `TypeError`, tanto na conferência quanto no ajuste dos níveis (agora volta `{ erro }`); (6) o ajuste trocava o elemento por um novo e o foco que estava no título se perdia (agora o foco volta ao título novo). Depois do ataque da leva 19: (7) ATENÇÃO, efeito do ajuste que NÃO some: trocar `h2` por `h3` exige criar outro elemento (a tag não muda no lugar), então os ouvintes de evento ligados ao título (`addEventListener`, `onclick`) e qualquer referência de JavaScript ao elemento antigo se perdem; atributos, filhos e foco são mantidos. Quem precisa de clique no título deve ligá-lo no pai (delegação) ou depois do ajuste; (8) o ajuste não mexe em `h1`, `button`, `a`, `input`, `select`, `textarea`, `summary` nem `role="button"` com `data-titulo` (o botão não some e o `h1` da tela não é rebaixado), e a conferência (não o ajuste) diz "Não conferido" quando corta; (9) título só com espaço invisível (U+200B) é vazio, nome por `aria-labelledby` vale, `h1` dentro de `div role=main` é aceito e título com `inert` não conta. Limites que seguem: o ajuste devolve só o número de títulos trocados, então os que passam de 2.000 ficam sem ajuste e sem aviso (a conferência avisa); o ajuste vale só dentro de `section` e `article`; sem `data-titulo` nada muda; `<h3 aria-level="2">` é lido pelo nível da tag (o `aria-level` de título nativo é ignorado); títulos em iframe e em shadow DOM não são vistos; título só de emoji conta como cheio. Ainda não provado: a lista de títulos no leitor de tela de verdade.
const ERRO_DOC_A11 = 'Não deu para conferir: passe a página (document) já montada.';
const MAX_TITULOS_A11 = 2000;
const visivelA11 = (el) => { try { return el.checkVisibility({ checkVisibilityCSS: true }) && !el.closest('[hidden], [inert], [aria-hidden="true"]'); } catch (e) { return !el.closest('[hidden], [inert], [aria-hidden="true"]'); } };
function ajustarNiveisA11(raiz) {
  try {
    if (raiz === null || typeof raiz !== 'object' || typeof raiz.querySelectorAll !== 'function' || !raiz.ownerDocument) return { erro: ERRO_DOC_A11 };
    const d = raiz.ownerDocument, titulos = [...raiz.querySelectorAll('[data-titulo]:not(h1, button, a, input, select, textarea, summary, [role="button"])')].slice(0, MAX_TITULOS_A11);
    let trocados = 0;
    for (const t of titulos) {
      let nivel = 2;
      for (let p = t.parentElement; p && p !== raiz; p = p.parentElement) if (p.tagName === 'SECTION' || p.tagName === 'ARTICLE') nivel++;
      const sec = t.closest('section, article');
      if (sec && sec.querySelector('[data-titulo]') === t) nivel--;
      nivel = Math.min(6, Math.max(2, nivel));
      if (t.tagName === 'H' + nivel) continue;
      const novo = d.createElement('h' + nivel), tinhaFoco = d.activeElement === t;
      for (const a of t.attributes) novo.setAttribute(a.name, a.value);
      novo.append(...t.childNodes);
      t.replaceWith(novo);
      if (tinhaFoco) novo.focus();
      trocados++;
    }
    return trocados;
  } catch (e) { return { erro: ERRO_DOC_A11 }; }
}
const limpoA11 = (s) => String(s).replace(/\p{Cf}/gu, '').trim();
const nomeA11 = (t) => limpoA11((t.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map((i) => (t.ownerDocument.getElementById(i) || { textContent: '' }).textContent).join(' ')) || limpoA11(t.getAttribute('aria-label') || '') || limpoA11(t.innerText || '') || limpoA11([...t.querySelectorAll('img[alt]')].map((i) => i.getAttribute('alt')).join(''));
function conferirTitulosA11(doc, tela) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.querySelectorAll !== 'function' || !doc.body) return { erro: ERRO_DOC_A11 };
    const onde = String(tela === undefined ? doc.title || '(sem título)' : tela).replace(/[\p{Cc}\p{Cf}]/gu, '').slice(0, 60), erros = [];
    const todos = [...doc.querySelectorAll('h1,h2,h3,h4,h5,h6,[role="heading"]')], ts = todos.slice(0, MAX_TITULOS_A11).filter(visivelA11);
    const nivel = (t) => {
      if (t.getAttribute('role') !== 'heading') return Number(t.tagName[1]);
      const bruto = t.getAttribute('aria-level');
      if (bruto === null) return 2;
      const n = /^\s*\d+\s*$/.test(bruto) ? Number(bruto) : NaN;
      if (!(n >= 1 && n <= 6)) { erros.push(onde + ': aria-level "' + String(bruto).slice(0, 10) + '" não é um número de 1 a 6'); return 2; }
      return n;
    };
    const niveis = ts.map(nivel), h1 = ts.filter((t, i) => niveis[i] === 1);
    if (h1.length !== 1) erros.push(onde + ': ' + h1.length + ' títulos de nível 1 (deve ser 1)');
    if (h1.some((t) => !t.closest('main, [role="main"]'))) erros.push(onde + ': h1 fora do main (a marca do topo não é título)');
    if (ts.length && niveis[0] !== 1) erros.push(onde + ': a tela começa em h' + niveis[0] + ': o primeiro título é o h1');
    let anterior = 0;
    ts.forEach((t, i) => {
      const n = niveis[i], texto = nomeA11(t);
      if (!texto) erros.push(onde + ': título h' + n + ' vazio');
      if (anterior && n > anterior + 1) erros.push(onde + ': pula de h' + anterior + ' para h' + n + ' em "' + texto.slice(0, 40) + '"');
      anterior = n;
    });
    if (todos.length > MAX_TITULOS_A11) erros.push(onde + ': Não conferido: a tela tem ' + todos.length + ' títulos; só os ' + MAX_TITULOS_A11 + ' primeiros foram conferidos');
    return erros;
  } catch (e) { return { erro: ERRO_DOC_A11 }; }
}
