// Texto corrido com largura boa de ler (design 38). Onde a descrição da regra e esta nota divergem, vale a nota. O CSS do arquivo de regras mede a coluna em `ch` uma vez, no contêiner (`.texto`): um parágrafo com letra menor (uma nota de rodapé em 0,75 rem) ou maior dentro dele leva a coluna do contêiner e sai com 87 letras por linha (ou 40), fora das 45 a 75 da regra (medido num Chromium de 1280 px); e uma palavra que não quebra (um endereço de site colado no texto) passa da coluna e da tela, com rolagem de lado, porque a coluna do meio é fixa e o item não tem `overflow-wrap`. `conferirLeituraD38(doc, { raiz, minimo, maximo })` mede o texto de verdade: em cada parágrafo, item de lista e citação com 3 linhas ou mais, conta as letras de cada linha pelo desenho do navegador (sem contar os espaços; a mediana das linhas cheias, sem a última), acusa mais de 75 ou, quando a coluna é menor que o espaço que sobra, menos de 45 (num celular de 320 px a coluna é o que a tela deixa, cerca de 38, e isso não é defeito); confere o espaço entre linhas de 1,5 a 1,7 e se algum bloco passa da largura da tela. Fora da conta ficam o que tem a classe `largo`, tabela, imagem, `pre` e o que está escondido. O CSS (`design-38.css`, só dentro de `.texto-d38`) põe o `ch` no próprio bloco (cada um com a letra dele), centraliza com margem automática, quebra palavra comprida e deixa o `.largo` passar até 1100 px. Limites conhecidos: a conta usa o texto das primeiras 3000 letras de cada bloco; um texto em fonte com largura muito diferente entre as letras (tabular, monoespaçada) varia a conta; e-mail e PDF seguem a mesma conta, mas a medida do PDF é a página A4 de verdade.
const ERRO_DOC_D38 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_OPC_D38 = 'Opções inválidas: { raiz?: seletor, minimo?: inteiro de 20 a 80, maximo?: inteiro de 50 a 120 }.';
const MAX_BLOCOS_D38 = 200, MAX_LETRAS_D38 = 3000;
const docOkD38 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelectorAll === 'function' && typeof d.createRange === 'function' && typeof d.createTreeWalker === 'function';
const vistoD38 = (el) => { try { const r = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true }) && r.width > 0 && r.height > 0; } catch (e) { return false; } };
const nomeD38 = (el) => el.textContent.replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 24);

// Letras por linha de um bloco, pelo desenho: agrupa as caixas de cada letra pela altura.
function linhasD38(doc, el) {
  const r = doc.createRange(), andar = doc.createTreeWalker(el, 4), linhas = [];
  let n = 0, no;
  while ((no = andar.nextNode()) && n < MAX_LETRAS_D38) {
    const t = no.data;
    for (let i = 0; i < t.length && n < MAX_LETRAS_D38; i++, n++) {
      if (/\s/.test(t[i])) continue;
      r.setStart(no, i); r.setEnd(no, i + 1);
      const c = r.getClientRects()[0];
      if (!c || c.width === 0) continue;
      const l = linhas.find((x) => Math.abs(x.topo - c.top) < c.height / 2);
      if (l) l.letras++; else linhas.push({ topo: c.top, letras: 1 });
    }
  }
  return linhas.map((l) => l.letras);
}

// opcoes: { raiz: seletor do texto, minimo: 45, maximo: 75 }. Devolve a lista de achados ou { erro }.
function conferirLeituraD38(doc, opcoes) {
  try {
    if (!docOkD38(doc)) return { erro: ERRO_DOC_D38 };
    let minimo = 45, maximo = 75, seletor = '.texto-d38, .texto, [data-texto]';
    if (opcoes !== undefined) {
      if (opcoes === null || typeof opcoes !== 'object') return { erro: ERRO_OPC_D38 };
      if (opcoes.minimo !== undefined) { if (!Number.isInteger(opcoes.minimo) || opcoes.minimo < 20 || opcoes.minimo > 80) return { erro: ERRO_OPC_D38 }; minimo = opcoes.minimo; }
      if (opcoes.maximo !== undefined) { if (!Number.isInteger(opcoes.maximo) || opcoes.maximo < 50 || opcoes.maximo > 120) return { erro: ERRO_OPC_D38 }; maximo = opcoes.maximo; }
      if (opcoes.raiz !== undefined) { if (typeof opcoes.raiz !== 'string' || !opcoes.raiz.trim() || opcoes.raiz.length > 80) return { erro: ERRO_OPC_D38 }; seletor = opcoes.raiz; }
    }
    const raiz = [...doc.querySelectorAll(seletor)].find(vistoD38);
    if (!raiz) return ['Não achei o texto (' + seletor + ').'];
    const win = doc.defaultView, vw = win.innerWidth, R = raiz.getBoundingClientRect(), achados = [];
    const blocos = [...raiz.querySelectorAll('p, li, blockquote')].filter((b) => vistoD38(b) && !b.closest('.largo, table, pre, figure'));
    if (blocos.length > MAX_BLOCOS_D38) achados.push('conferidos só os primeiros ' + MAX_BLOCOS_D38 + ' blocos de texto');
    for (const b of blocos.slice(0, MAX_BLOCOS_D38)) {
      const cs = win.getComputedStyle(b), r = b.getBoundingClientRect(), fonte = parseFloat(cs.fontSize), altura = cs.lineHeight === 'normal' ? 1.2 : parseFloat(cs.lineHeight) / fonte;
      if (r.right > vw + 0.5 || r.left < -0.5 || b.scrollWidth > b.clientWidth + 1) achados.push('O bloco "' + nomeD38(b) + '" passa da largura do espaço que tem: uma palavra ou endereço não quebra.');
      const linhas = linhasD38(doc, b);
      if (linhas.length < 3) continue;
      const cheias = linhas.slice(0, -1).sort((x, y) => x - y), med = cheias[Math.floor(cheias.length / 2)];
      if (med > maximo) achados.push('O bloco "' + nomeD38(b) + '" tem ' + med + ' letras por linha; o certo é de ' + minimo + ' a ' + maximo + ' (perto de 65): estreite a coluna.');
      else if (med < minimo && (R.width - r.width) > 0.25 * r.width) achados.push('O bloco "' + nomeD38(b) + '" tem só ' + med + ' letras por linha com espaço de sobra na tela; o certo é de ' + minimo + ' a ' + maximo + ': alargue a coluna.');
      if (altura < 1.45 || altura > 1.75) achados.push('O bloco "' + nomeD38(b) + '" tem espaço entre linhas de ' + altura.toFixed(2).replace('.', ',') + '; o certo é de 1,5 a 1,7.');
    }
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D38 }; }
}
