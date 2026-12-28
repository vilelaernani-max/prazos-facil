// O caminho do olho, em F ou em Z (design 5). Onde a descrição da regra e esta nota divergem, vale a nota: a regra é de olho ("mostre a peça por 5 segundos"), e o código do arquivo só dá o esqueleto do Z; a nota põe duas conferências que se medem. (1) `conferirCaminhoD5(doc, { raiz })` confere o Z de verdade: o título no alto à esquerda, o apoio no alto à direita, a imagem no meio e a ação principal embaixo à direita, onde o Z termina; confere também que a ordem do HTML é a ordem em que a tela se lê (o `order` e o `row-reverse` trocam a tela e o leitor de tela segue o HTML) e que o título não passa da coluna dele. O esqueleto do arquivo de regras falhava em dois pontos medidos num Chromium de 320 px: (a) o link da ação (`.acao`, com a classe `btn-principal` que não existe no arquivo) ficava com 25 px de altura, abaixo do toque de 44 px; (b) um título de uma palavra só ("NOMEDOAPPMUITOLONGO", sem hífen onde quebrar) alargava a peça: as colunas `1fr` não encolhem abaixo da palavra e a página ia a 519 px num celular de 320 px, com rolagem lateral (agora a coluna encolhe e o título quebra a palavra). (2) `conferirComecoD5(textos)` confere o F: a palavra que importa vai no começo; acusa o texto que abre com artigo e frase longa sem o assunto antes dos dois-pontos ("O pet Thor está com a vacina vencida") e diz como virar "Vacina vencida: Thor". Limites conhecidos: o "5 segundos com uma pessoa" não se mede (é a prova de verdade, num celular); o Z só vale para peça de pouco texto e a conferência escolhe o modo pelo que o `raiz` tem (título, imagem e ação); a ordem de leitura compara os blocos filhos diretos da raiz.
const ERRO_DOC_D5 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_TEXTOS_D5 = 'Passe de 1 a 200 textos (cada um com até 500 letras).';
const ARTIGO_D5 = /^(o|a|os|as|um|uma|uns|umas|há|existe|existem|foi|foram)\s/i;
const docOkD5 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelector === 'function' && typeof d.createRange === 'function';
const vistoD5 = (el) => { try { return el.checkVisibility({ visibilityProperty: true }) && el.getBoundingClientRect().width > 0; } catch (e) { return false; } };

// opcoes: { raiz: seletor (padrão ".capa-z"), alvo: altura mínima do toque em px (padrão 44) }. Devolve a lista de achados ou { erro }.
function conferirCaminhoD5(doc, opcoes) {
  try {
    if (!docOkD5(doc)) return { erro: ERRO_DOC_D5 };
    let seletor = '.capa-z', alvo = 44;
    if (opcoes !== undefined) {
      if (opcoes === null || typeof opcoes !== 'object') return { erro: ERRO_DOC_D5 };
      if (opcoes.raiz !== undefined) { if (typeof opcoes.raiz !== 'string' || opcoes.raiz.length > 80) return { erro: ERRO_DOC_D5 }; seletor = opcoes.raiz; }
      if (opcoes.alvo !== undefined) { if (!Number.isInteger(opcoes.alvo) || opcoes.alvo < 24 || opcoes.alvo > 96) return { erro: 'O toque mínimo precisa ser um número inteiro de 24 a 96 px.' }; alvo = opcoes.alvo; }
    }
    let raiz;
    try { raiz = doc.querySelector(seletor); } catch (e) { return { erro: 'O seletor da raiz não é válido.' }; }
    if (!raiz || !vistoD5(raiz)) return ['Não achei a peça (' + seletor + ') na página.'];
    const achados = [], R = raiz.getBoundingClientRect();
    const meioX = R.left + R.width / 2;
    const titulo = raiz.querySelector('h1, h2, [data-z=titulo]'), apoio = raiz.querySelector('[data-z=apoio], .apoio'), imagem = raiz.querySelector('img, svg, video, [data-z=imagem]'), acao = raiz.querySelector('[data-z=acao], .acao, a.btn, button');
    const umaColuna = titulo && acao && vistoD5(titulo) && vistoD5(acao) && Math.abs(titulo.getBoundingClientRect().left - acao.getBoundingClientRect().left) < 8;   // tela estreita: o Z vira uma coluna, na mesma ordem
    if (!titulo || !vistoD5(titulo)) achados.push('Falta o título no alto à esquerda.');
    else {
      const t = titulo.getBoundingClientRect();
      if ((!umaColuna && t.left > meioX) || t.top > R.top + R.height / 3) achados.push('O título não está no alto à esquerda: o olho começa ali.');
      const f = doc.createRange(); f.selectNodeContents(titulo);
      const texto = f.getBoundingClientRect();
      if (texto.right > t.right + 1) achados.push('O título passa da coluna dele em ' + Math.round(texto.right - t.right) + ' px e se escreve por cima do vizinho: deixe a palavra quebrar.');
    }
    if (doc.documentElement.scrollWidth > doc.defaultView.innerWidth) achados.push('A peça alarga a página para ' + doc.documentElement.scrollWidth + ' px numa tela de ' + doc.defaultView.innerWidth + ' px: deixe a palavra comprida quebrar (min-width: 0 e overflow-wrap).');
    if (!umaColuna && apoio && vistoD5(apoio) && apoio.getBoundingClientRect().left + apoio.getBoundingClientRect().width / 2 < meioX) achados.push('O apoio não está no alto à direita.');
    if (!acao || !vistoD5(acao)) achados.push('Falta a ação principal no fim do Z.');
    else {
      const a = acao.getBoundingClientRect(), baixoDaImagem = !imagem || !vistoD5(imagem) || a.top >= imagem.getBoundingClientRect().bottom - 1;
      if ((!umaColuna && a.left + a.width / 2 < R.left + R.width / 2) || !baixoDaImagem) achados.push('A ação principal não está embaixo à direita, onde o Z termina.');
      if (a.height < alvo - 0.5) achados.push('A ação principal tem ' + Math.round(a.height) + ' px de altura; o toque pede ' + alvo + ' px.');
    }
    const filhos = [...raiz.children].filter(vistoD5).filter((e) => !/^(SCRIPT|STYLE)$/.test(e.tagName));
    for (let i = 1; i < filhos.length; i++) {
      const a = filhos[i - 1].getBoundingClientRect(), b = filhos[i].getBoundingClientRect();
      if (b.bottom <= a.top + 1 || (b.top < a.top - 1 && b.left < a.left)) { achados.push('A ordem do HTML não é a da tela: "' + (filhos[i].textContent || filhos[i].tagName).replace(/\s+/g, ' ').trim().slice(0, 30) + '" vem depois no código e aparece antes; o leitor de tela segue o HTML.'); break; }
    }
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D5 }; }
}

// textos: lista de frases (avisos, itens de lista). Devolve a lista de achados ou { erro }.
function conferirComecoD5(textos) {
  try {
    if (!Array.isArray(textos) || textos.length < 1 || textos.length > 200) return { erro: ERRO_TEXTOS_D5 };
    const achados = [];
    for (let i = 0; i < textos.length; i++) {
      if (typeof textos[i] !== 'string' || textos[i].length > 500) return { erro: ERRO_TEXTOS_D5 };
      const t = textos[i].normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim();
      if (!t) { achados.push('O texto ' + (i + 1) + ' está vazio.'); continue; }
      const assunto = t.indexOf(':');
      if (assunto > 0 && assunto <= 30) continue;
      if (ARTIGO_D5.test(t) && t.length > 30) achados.push('"' + t.slice(0, 40) + (t.length > 40 ? '…' : '') + '" abre com "' + t.split(' ')[0] + '": ponha a palavra que importa no começo (por exemplo, "Vacina vencida: Thor").');
      else if (assunto < 0 && t.length > 60) achados.push('"' + t.slice(0, 40) + '…" é uma frase longa sem o assunto no começo: abra com a palavra que importa e dois-pontos.');
    }
    return achados;
  } catch (e) { return { erro: ERRO_TEXTOS_D5 }; }
}
