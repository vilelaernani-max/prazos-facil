// Texto que aguenta espaçamento maior sem cortar: a conferência aplica o espaçamento e mede (acessibilidade 20). Onde a descrição da regra e esta nota divergem, vale a nota: `ligarTesteDeEspacamentoA20` segue igual (com a guarda para página sem endereço), mas `conferirEspacamento` do arquivo de regras falhava em três pontos: (1) lia `getComputedStyle(el).height`, que o navegador devolve SEMPRE em pixels (`18px` mesmo com `height: auto`), então toda caixa com texto era acusada e a conferência não separava o certo do errado (numa página limpa, com um `<p>` e um `<button>` sem altura nenhuma, ele acusava os dois); (2) a caixa com altura travada cujo texto está dentro de um filho (`<div style="height:24px"><p>texto comprido</p></div>`) não era vista, porque só contava texto direto (agora vale a caixa de fora, e só a mais de dentro é acusada, sem repetir o achado nos pais); (3) `null` ou página sem corpo subia com `TypeError`; (4) o estilo de teste entrava numa tag `<style>`, que a política de segurança do app (CSP sem `unsafe-inline`) bloqueia, e `ligarTesteDeEspacamento` e a conferência ficavam sem efeito no app de verdade (agora o estilo entra por uma folha montada em código, `adoptedStyleSheets`, que a política deixa passar; nada fica na página depois). Agora a conferência liga o espaçamento do critério 1.4.12 (linha 1,5, letra .12em, palavra .16em, parágrafo 2em), mede cada caixa com texto e acusa quando o que há dentro não cabe mais (`scrollHeight` ou `scrollWidth` maior que a caixa), com o texto da caixa e a causa (altura travada, corte por `overflow` ou `-webkit-line-clamp` sem toque que abra o texto inteiro); depois tira o estilo, em qualquer caso. Depois do ataque da leva 19: (5) texto de selo com `aria-hidden` é medido (quem enxerga o vê, e é quem usa espaçamento maior); o texto só para leitor de tela (`.so-leitor` ou caixa de 1 px com clip), `visibility:hidden`, `text-indent` jogado para fora, o carrossel de itens com `flex:none` e a reticência de uma linha dentro de link ou botão (onde o toque abre o texto) deixam de ser acusados; (6) o estouro na largura diz a largura ("px de texto numa caixa de N px de largura"), não a altura. Limites que seguem: caixa com `overflow:auto` de altura pequena que esconde o texto atrás da rolagem, `html, body { overflow:hidden; height:100% }` cortando a página, texto em iframe e em shadow DOM e o texto de `input` e `select` cortado não são vistos; `?testar-espacamento=nao` liga o teste do mesmo jeito (só a presença do parâmetro conta) e a consulta dentro da rota por `#` não liga. Limites: caixas com rolagem de propósito (`overflow: auto` ou `scroll`) não são acusadas; elemento inline não tem caixa própria (vale a do pai); no máximo 5.000 caixas conferidas, e passar disso vira um aviso, não silêncio. Ainda não provado: a extensão de espaçamento de texto dos navegadores e o Safari do iPhone.
const ESPACAMENTO_A20 = '*:not(svg, svg *) { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important; } p { margin-block-end: 2em !important; }';
const ERRO_DOC_A20 = 'Não deu para conferir: passe a página (document) já montada.';
const MAX_CAIXAS_A20 = 5000;
const ligadosA20 = new WeakSet();
function folhaA20(win) { const f = new win.CSSStyleSheet(); f.replaceSync(ESPACAMENTO_A20); return f; }
function ligarTesteDeEspacamentoA20(doc) {
  try {
    if (doc === null || typeof doc !== 'object' || !doc.location || !doc.defaultView || ligadosA20.has(doc)) return false;
    if (!new URLSearchParams(doc.location.search).has('testar-espacamento')) return false;
    const d = doc.defaultView.document;
    d.adoptedStyleSheets = [...d.adoptedStyleSheets, folhaA20(doc.defaultView)];
    ligadosA20.add(doc);
    return true;
  } catch (e) { return false; }
}
function conferirEspacamentoA20(doc) {
  let folha = null, d = null;
  try {
    if (doc === null || typeof doc !== 'object' || !doc.body || !doc.defaultView) return { erro: ERRO_DOC_A20 };
    const w = doc.defaultView, erros = [];
    d = w.document; folha = folhaA20(w);
    d.adoptedStyleSheets = [...d.adoptedStyleSheets, folha];
    const nome = (el) => (el.id ? '#' + el.id : el.tagName.toLowerCase() + (el.classList.length ? '.' + [...el.classList].slice(0, 3).join('.') : '')).slice(0, 60);
    const achados = [];
    let lidos = 0;
    for (const el of doc.body.querySelectorAll('*')) {
      if (++lidos > MAX_CAIXAS_A20) { erros.push('conferidas só as primeiras ' + MAX_CAIXAS_A20 + ' caixas da página'); break; }
      if (!el.textContent.trim() || el.closest('svg, [hidden], .so-leitor')) continue;   // o texto de selo com aria-hidden segue à vista de quem enxerga: é medido
      const s = w.getComputedStyle(el);
      if (s.display === 'inline' || s.display === 'contents' || s.display === 'none' || s.visibility === 'hidden') continue;
      if ((s.position === 'absolute' || s.position === 'fixed') && el.clientWidth <= 2 && el.clientHeight <= 2) continue;   // texto só para leitor de tela (1 px com clip): ninguém o vê
      if (parseFloat(s.textIndent) <= -999) continue;          // ícone com o texto jogado para fora com text-indent
      if (s.textOverflow === 'ellipsis' && el.closest('a[href], button, [data-abre-inteiro]')) continue;   // a reticência onde o toque abre o texto inteiro vale, como o corte em linhas
      const clamp = s.getPropertyValue('-webkit-line-clamp');
      if (clamp && clamp !== 'none') { if (!el.closest('a[href], button, [data-abre-inteiro]')) erros.push(nome(el) + ': corta em ' + clamp + ' linhas sem toque que abra o texto inteiro'); continue; }
      const rolaY = /auto|scroll/.test(s.overflowY), rolaX = /auto|scroll/.test(s.overflowX);
      const textoProprio = [...el.childNodes].some((n) => n.nodeType === 3 && n.data.trim());   // o corte na largura só vale onde a caixa tem texto seu: o carrossel de itens com flex:none não é texto cortado
      if ((!rolaY && el.scrollHeight > el.clientHeight + 1) || (!rolaX && textoProprio && el.scrollWidth > el.clientWidth + 1)) achados.push(el);
    }
    for (const el of achados) {                                 // só a caixa mais de dentro: as de fora só repetem o achado
      if (achados.some((o) => o !== el && el.contains(o))) continue;
      const largura = el.scrollWidth > el.clientWidth + 1 && el.scrollHeight <= el.clientHeight + 1;
      erros.push(nome(el) + ': com o espaçamento maior o texto não cabe (' + (largura ? el.scrollWidth + ' px de texto numa caixa de ' + el.clientWidth + ' px de largura' : el.scrollHeight + ' px de texto numa caixa de ' + el.clientHeight) + '): use min-height e deixe a caixa crescer');
    }
    return erros;
  } catch (e) { return { erro: ERRO_DOC_A20 }; } finally { if (folha && d) d.adoptedStyleSheets = d.adoptedStyleSheets.filter((f) => f !== folha); }
}
