// Uma borda só para alinhar (design 3). Onde a descrição da regra e esta nota divergem, vale a nota: o CSS do arquivo de regras põe `text-align: start` em `p, li, h1, h2, h3, figcaption` e `end` na coluna de números, mas (1) o título de coluna `<th>` vem centralizado do navegador e o seletor não o cobre: numa tabela de valores o número fica à direita e o título da coluna no meio (medido: `th` com `text-align: center`); (2) a classe `coluna-num` é posta à mão, e uma coluna de valores sem ela fica à esquerda sem ninguém notar; (3) nada confere o que a regra manda ("cada bloco tem uma ou duas bordas, nunca cinco"; "texto corrido nunca vai centralizado nem justificado na tela"). `conferirBordasD3(doc)` mede no navegador: texto de mais de duas linhas centralizado ou justificado; coluna de números que não alinha à direita, e o título dela com outro alinhamento que os números; e quantas bordas esquerdas diferentes um bloco tem (a borda de um texto é onde a primeira letra começa, não o canto da caixa). `marcarColunasNumericasD3(tabela)` acha as colunas de valores (R$, %, números com vírgula ou ponto) e põe `coluna-num` nelas, no título também, sem mexer no texto. O CSS (`.tabela-d3`) cobre `th`. Limites conhecidos: o número "alinha" pela borda da caixa da célula (o `font-variant-numeric: tabular-nums` é do CSS); coluna só com números sem vírgula, como "12", não é tomada por valor (poderia ser um código); o texto justificado do PDF impresso (`@media print`) não é medido aqui; 1.000 elementos por conferência.
const ERRO_DOC_D3 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_TABELA_D3 = 'Passe uma tabela (elemento table) já montada.';
const MAX_D3 = 1000;
const NUMERO_D3 = /^[\s\-−+]*(?:R\$\s*)?\d(?:[\d.]|\s+(?=[\d.,]))*(?:,\d+)?\s*(?:%|R\$|mil|mi|kg|g|m|km)?$/;   // espaço só entra seguido de dígito, ponto ou vírgula: a mesma lista de antes, em tempo linear
const docOkD3 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelectorAll === 'function' && typeof d.createRange === 'function';
const vistoD3 = (el) => { try { return el.checkVisibility({ visibilityProperty: true }) && el.getBoundingClientRect().width > 0; } catch (e) { return false; } };
const nomeD3 = (el) => (el.textContent || el.tagName).replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 30);
const ehNumeroD3 = (t) => /\d/.test(t) && NUMERO_D3.test(t.trim()) && (/[,]|R\$|%/.test(t) || /\d\.\d{3}/.test(t));
const alinhaFimD3 = (cs) => cs.textAlign === 'right' || cs.textAlign === 'end';

function linhasD3(doc, el) {
  const faixa = doc.createRange(); faixa.selectNodeContents(el);
  return new Set([...faixa.getClientRects()].map((r) => Math.round(r.top / 4))).size;
}
function bordaDoTextoD3(doc, el) {
  const andar = doc.createTreeWalker(el, 4);
  for (let n; (n = andar.nextNode());) {
    if (!n.textContent.trim()) continue;
    const f = doc.createRange(); f.selectNodeContents(n);
    const r = f.getClientRects()[0];
    if (r) return r.left;
  }
  return el.getBoundingClientRect().left;
}

// Devolve a lista de achados ou { erro }.
function conferirBordasD3(doc) {
  try {
    if (!docOkD3(doc)) return { erro: ERRO_DOC_D3 };
    const win = doc.defaultView, achados = [];
    let lidos = 0;
    for (const el of doc.querySelectorAll('p, li, h1, h2, h3, h4, figcaption, dd, blockquote, td')) {
      if (++lidos > MAX_D3) { achados.push('conferidos só os primeiros ' + MAX_D3 + ' blocos de texto'); break; }
      if (!vistoD3(el) || !el.textContent.trim()) continue;
      const a = win.getComputedStyle(el).textAlign;
      if ((a === 'center' || a === 'justify') && linhasD3(doc, el) > 2) achados.push('"' + nomeD3(el) + '": texto de mais de duas linhas ' + (a === 'center' ? 'centralizado' : 'justificado') + ' na tela; alinhe à esquerda (centralizar só vale para uma ou duas linhas soltas).');
    }
    for (const tabela of [...doc.querySelectorAll('table')].filter(vistoD3).slice(0, 50)) {
      const linhas = [...tabela.rows].filter(vistoD3).slice(0, 500), colunas = Math.max(0, ...linhas.map((l) => l.cells.length));
      for (let c = 0; c < colunas; c++) {
        const corpo = linhas.map((l) => l.cells[c]).filter((x) => x && x.tagName === 'TD' && x.textContent.trim());
        if (corpo.length < 2 || !corpo.every((x) => ehNumeroD3(x.textContent))) continue;
        const titulo = linhas.map((l) => l.cells[c]).find((x) => x && x.tagName === 'TH'), nome = titulo ? nomeD3(titulo) : 'coluna ' + (c + 1);
        if (corpo.some((x) => !alinhaFimD3(win.getComputedStyle(x)))) achados.push('Coluna "' + nome + '": os números não alinham à direita; as vírgulas não ficam uma embaixo da outra.');
        else if (titulo && !alinhaFimD3(win.getComputedStyle(titulo))) achados.push('Coluna "' + nome + '": o título fica ' + (win.getComputedStyle(titulo).textAlign === 'center' ? 'no meio' : 'à esquerda') + ' e os números à direita; alinhe o título como os números.');
      }
    }
    for (const bloco of [...doc.querySelectorAll('main, article, section, form, .cartao, .card')].filter(vistoD3).slice(0, 100)) {
      const bordas = [];
      for (const f of [...bloco.children].filter(vistoD3).slice(0, 200)) {
        if (/^(TABLE|SCRIPT|STYLE)$/.test(f.tagName)) continue;
        const a = win.getComputedStyle(f).textAlign, texto = /^(P|H[1-6]|LI|FIGCAPTION|LABEL)$/.test(f.tagName);   // o botão e o campo vêm com texto centralizado do navegador: a borda deles é a da caixa
        if (texto && (a === 'center' || a === 'justify') && linhasD3(doc, f) <= 2) continue;
        const x = texto ? bordaDoTextoD3(doc, f) : f.getBoundingClientRect().left;
        if (!bordas.some((b) => Math.abs(b - x) <= 2)) bordas.push(x);
      }
      if (bordas.length > 2) achados.push('Um bloco tem ' + bordas.length + ' bordas esquerdas diferentes (' + bordas.map((b) => Math.round(b)).sort((m, n) => m - n).join(', ') + ' px): faça título, texto, lista e botão começarem na mesma linha.');
    }
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D3 }; }
}

// Põe a classe coluna-num nas colunas de valores (células e título). Devolve quantas colunas marcou, ou { erro }.
function marcarColunasNumericasD3(tabela) {
  try {
    if (tabela === null || typeof tabela !== 'object' || tabela.tagName !== 'TABLE' || !tabela.rows) return { erro: ERRO_TABELA_D3 };
    const linhas = [...tabela.rows].slice(0, 500), colunas = Math.min(50, Math.max(0, ...linhas.map((l) => l.cells.length)));
    let marcadas = 0;
    for (let c = 0; c < colunas; c++) {
      const corpo = linhas.map((l) => l.cells[c]).filter((x) => x && x.tagName === 'TD' && x.textContent.trim());
      if (corpo.length < 2 || !corpo.every((x) => ehNumeroD3(x.textContent))) continue;
      linhas.forEach((l) => { if (l.cells[c]) l.cells[c].classList.add('coluna-num'); });
      marcadas++;
    }
    return marcadas;
  } catch (e) { return { erro: ERRO_TABELA_D3 }; }
}
