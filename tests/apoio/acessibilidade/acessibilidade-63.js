// Instrução que se entende sem ver a cor, o lado ou a forma (acessibilidade 63). Onde a descrição da regra e esta nota divergem, vale a nota: `citarControleA63` e `conferirInstrucoesA63` seguem o mesmo método, mas o código do arquivo de regras falhava em seis pontos, medidos num Chromium: (1) só lia texto dentro de `p`, `li`, `label` e poucos outros: "Toque no botão verde." num `div`, num `span` solto, num `dialog` ou depois de um parágrafo irmão passava em silêncio (agora cada bloco é lido pelo texto que é dele, sem o dos blocos de dentro, e `div`, `section`, `dialog` e `main` entram); (2) o texto que sobra num item de lista que tem outra lista dentro (`<li>Toque no botão verde<ul>...`) nunca era lido, porque o bloco com filho era pulado inteiro (agora lê só o que é dele); (3) o nome citado só era conferido depois de "toque", "clique", "aperte", "pressione", "use", "escolha" e "abra": "Selecione “Salvar tudo”." com um botão chamado Salvar passava (agora entram selecione, marque, desmarque, ative, desative e acione); (4) nome citado em Unicode decomposto ("Cafe" + acento solto) era acusado como inexistente mesmo igual na tela (agora tudo vira NFC e sem caracteres invisíveis antes de comparar); (5) um controle com `visibility: hidden` contava como "está na tela" (agora não); (6) `citarControle` devolvia aspas dentro de aspas (“Salvar “rascunho””) e “on” para uma caixa de marcar sem texto, e `null` subia com `TypeError` (agora aspas de dentro viram ‘ ’, caixa de marcar usa o rótulo e `null` volta `{ erro }`). Limites: só português; a lista de cores, formas e lados é a da regra; o texto de `aria-label`, `title` e `alt` não é lido; no máximo 5000 blocos (passou disso, a última linha diz "Não conferido") e 200 achados. Ainda não provado: como o leitor de tela diz a frase citada. Depois do ataque da leva 19: `<code>` dentro de um `<p>` (“o botão verde”, citado como código) não é mais acusado, como o `<code>` que é o próprio bloco. Limites que seguem: só os blocos de BLOCOS_A63 são lidos (texto solto no `body`, em `span` solto, em shadow DOM ou em iframe não é visto); “botão de baixo”, “seta para cima”, “X no canto”, “engrenagem” e “três pontinhos” sem a palavra do lado não são acusados; `citarControle` devolve o emoji de um botão só de ícone (use `aria-label` e a regra 33).
const CORES_A63 = 'verdes?|vermelh[oa]s?|azul|azuis|amarel[oa]s?|laranjas?|cinzas?|rox[oa]s?|rosas?|pret[oa]s?|brancos?|brancas?';
const COISAS_A63 = 'bot(?:ão|ões)|ícones?|campos?|links?|bolinhas?|círculos?|setas?|itens?|linhas?|faixas?|textos?|palavras?|caixas?|quadrados?|etiquetas?|menu';
const SENSORIAL_A63 = [
  new RegExp('(?:^|[^\\p{L}])(?:' + COISAS_A63 + ')\\s+(?:\\p{L}+\\s+)?(?:em\\s+|de\\s+cor\\s+)?(?:' + CORES_A63 + ')(?![\\p{L}])', 'iu'),         // botão verde, campos marcados em vermelho
  new RegExp('(?:^|[^\\p{L}])(?:está|estão|aparecem?|ficam?|marcad[oa]s?|destacad[oa]s?)\\s+em\\s+(?:' + CORES_A63 + ')(?![\\p{L}])', 'iu'),  // o que está em vermelho
  new RegExp('(?:^|[^\\p{L}])(?:' + COISAS_A63 + ')\\s+(?:\\p{L}+\\s+)?(?:(?:à|a|na|no|do|da|ao)\\s+(?:direita|esquerda|lado|canto|topo|rodapé)|abaixo|acima)(?![\\p{L}])', 'iu'),
  new RegExp('(?:^|[^\\p{L}])(?:ícone|botão|símbolo)\\s+(?:redondo|quadrado|(?:de|do|da|com\\s+(?:o|a|um|uma))\\s+(?:lápis|lixeira|engrenagem|lupa|casinha|três\\s+pontinhos|mais|\\+|x|estrela|coração|seta|olho))(?![\\p{L}])', 'iu')
];
const ACAO_A63 = /(?:^|[^\p{L}])(?:toque|toca|clique|clica|aperte|pressione|use|escolha|abra|selecione|marque|desmarque|ative|desative|acione)(?![\p{L}])/iu;
const ASPAS_A63 = /[“"«]([^”"»]+)[”"»]/g;
const BLOCOS_A63 = 'p, li, label, legend, h1, h2, h3, h4, h5, h6, td, th, dd, dt, figcaption, caption, small, summary, div, section, article, aside, header, footer, main, nav, dialog, blockquote, [role="alert"], [role="status"], .ajuda';
const CONTROLES_A63 = 'button, a[href], [role="button"], [role="tab"], [role="menuitem"], summary, label, legend, input[type="submit"], input[type="button"]';
const MAX_BLOCOS_A63 = 5000, MAX_ACHADOS_A63 = 200;
const ERRO_DOC_A63 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_EL_A63 = 'Não deu para citar: passe o botão, o link ou o campo (um elemento da página).';
const limparA63 = (s) => s.normalize('NFC').replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
const normalizarA63 = (s) => limparA63(s).replace(/[….:!?]+$/u, '').trim().toLowerCase();

// Para escrever a instrução com o nome à vista do próprio botão: se o botão mudar de nome, a instrução muda junto.
function citarControleA63(el) {
  try {
    if (el === null || typeof el !== 'object' || el.nodeType !== 1 || typeof el.cloneNode !== 'function') return { erro: ERRO_EL_A63 };
    const copia = el.cloneNode(true); copia.querySelectorAll('[aria-hidden="true"], .so-leitor').forEach((x) => x.remove());
    const botao = el.tagName === 'INPUT' && ['submit', 'button', 'reset'].includes(el.type);
    const rotulo = el.tagName === 'INPUT' && !botao && el.labels && el.labels[0] ? el.labels[0].textContent : '';
    const texto = limparA63(botao ? el.value : rotulo || (el.tagName === 'INPUT' ? '' : copia.textContent)).replace(/[“”«»"]/g, '\'');
    if (!texto) return { erro: 'Não deu para citar: o controle não tem nome à vista; dê um texto a ele (design 54) antes de citar.' };
    return '“' + texto + '”';
  } catch (e) { return { erro: ERRO_EL_A63 }; }
}

// Conferência: frase que só aponta pela cor, pelo lado ou pela forma, e nome citado que não existe na tela.
function conferirInstrucoesA63(doc) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.querySelectorAll !== 'function' || !doc.defaultView || !doc.documentElement) return { erro: ERRO_DOC_A63 };
    const win = doc.defaultView, erros = [];
    const escondido = (el) => { if (win.getComputedStyle(el).visibility === 'hidden') return true; for (let p = el; p && p !== doc.documentElement; p = p.parentElement) if (p.hidden || p.getAttribute('aria-hidden') === 'true' || win.getComputedStyle(p).display === 'none') return true; return false; };
    const nomesNaTela = new Set();
    for (const c of [...doc.querySelectorAll(CONTROLES_A63)].slice(0, MAX_BLOCOS_A63)) {
      if (escondido(c)) continue;
      const copia = c.cloneNode(true); copia.querySelectorAll('[aria-hidden="true"], .so-leitor, input, select, textarea').forEach((x) => x.remove());
      for (const n of [c.tagName === 'INPUT' ? c.value : copia.textContent, c.getAttribute('aria-label')]) if (n && normalizarA63(n)) nomesNaTela.add(normalizarA63(n));
    }
    const blocos = [...doc.querySelectorAll(BLOCOS_A63)];
    for (const b of blocos.slice(0, MAX_BLOCOS_A63)) {
      if (erros.length >= MAX_ACHADOS_A63) break;
      if (escondido(b) || b.closest('[data-instrucao-ok], pre, code')) continue;
      const proprio = b.cloneNode(true);
      proprio.querySelectorAll(BLOCOS_A63 + ', script, style, template, code, pre').forEach((x) => x.remove());   // o texto dos blocos de dentro é lido por eles
      const texto = limparA63(proprio.textContent);
      const donos = (sel) => [...b.querySelectorAll(sel)].filter((x) => x.closest(BLOCOS_A63) === b);
      const destaques = donos('strong, b, kbd').map((x) => normalizarA63(x.textContent)).filter(Boolean);
      const emQ = donos('q').map((x) => normalizarA63(x.textContent)).filter(Boolean);   // o <q> põe as aspas pelo CSS
      for (const frase of texto.split(/(?<=[.!?])\s+/)) {
        const citados = [...[...frase.matchAll(ASPAS_A63)].map((m) => normalizarA63(m[1])), ...emQ.filter((q) => normalizarA63(frase).includes(q))];
        const destacados = destaques.filter((d) => normalizarA63(frase).includes(d) && nomesNaTela.has(d));   // negrito só vale se for o nome de um controle
        const legenda = !ACAO_A63.test(frase) && /^(?:a|o|as|os)\s+(?:linhas?|faixas?|barras?|bolinhas?|círculos?)\s+\p{L}+\s+(?:é|são)\s/iu.test(frase.trim());   // legenda de gráfico ("A linha verde é o seu saldo.") descreve, não manda tocar
        const sensorial = !legenda && SENSORIAL_A63.some((r) => r.test(frase));
        if (sensorial && !citados.length && !destacados.length) erros.push('"' + frase.trim().slice(0, 80) + '": aponta só pela cor, pelo lado ou pela forma; diga o nome do controle');
        if (ACAO_A63.test(frase) && citados.length)   // nome de status entre aspas (“Pago”) pode ficar sob data-instrucao-ok
          for (const n of citados) if (!nomesNaTela.has(n)) erros.push('"' + frase.trim().slice(0, 80) + '": cita “' + n.slice(0, 40) + '”, mas a tela não tem controle com esse nome');
      }
    }
    const fim = erros.slice(0, MAX_ACHADOS_A63);
    if (blocos.length > MAX_BLOCOS_A63) fim.push('Não conferido: a página tem ' + blocos.length + ' blocos de texto; só os ' + MAX_BLOCOS_A63 + ' primeiros foram lidos');
    return fim;
  } catch (e) { return { erro: ERRO_DOC_A63 }; }
}
