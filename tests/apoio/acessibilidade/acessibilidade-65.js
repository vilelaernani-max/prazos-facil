// Preço, horário, telefone e aviso em texto, nunca só dentro de uma imagem (acessibilidade 65). Onde a descrição da regra e esta nota divergem, vale a nota: `montarBannerA65` e `conferirTextoEmImagemA65` seguem o mesmo método, mas o código do arquivo de regras falhava em oito pontos, medidos num Chromium: (1) imagem de banner sem nenhum texto passava como "tem texto em volta" quando estava dentro de uma `section` ou `article` com qualquer outro texto da página (agora só vale o texto do próprio `figure`, `.capa`, link ou item de lista em que a imagem está); (2) "só 10 reais hoje" no `alt` não era visto como preço (agora "reais" também é preço); (3) imagem de fundo do CSS com nome de banner e sem texto dentro nunca era olhada (agora é); (4) `montarBanner` aceitava `javascript:` como endereço do botão (agora só http, https, mailto e tel, ou endereço relativo); (5) `acao` sem `link`, ou ao contrário, jogava o botão fora sem avisar (agora volta `{ erro }`); (6) sem `imagem` a figura pedia o endereço `/undefined` ao servidor (agora é erro); (7) `null`, título que não é texto e título de milhares de letras subiam com `TypeError` ou entravam inteiros (agora `{ erro }`, limite de 120 letras no título e 300 no detalhe); (8) a conferência de `null` subia com `TypeError`. Limites: a conferência lê o `alt`, o nome do arquivo e o texto em volta; ela NÃO lê o que está desenhado dentro da imagem, então imagem com `alt` vazio e nome comum (foto1.png) com preço desenhado passa; para isso o nome do arquivo precisa dizer o que é, ou a imagem entra com `data-texto-em-imagem-ok` depois de olhada à mão. No máximo 500 imagens e 2000 elementos (para imagem de fundo) por conferência; passou disso, a última linha diz "Não conferido". Ainda não provado: o zoom e o contraste do texto sobre fotos reais, e a leitura em leitor de tela. Depois do ataque da leva 19: (1) o destaque em `div` ou `section` com o título ao lado da imagem (`<div class="hero"><img alt=""><h2>…</h2></div>`) não é mais acusado como “sem texto no mesmo bloco”: vale o texto do pai ou do avô da imagem, até o `main` ou o `body`; (2) o telefone precisa estar solto de outros números (“Pedido 123456789012” não é telefone); (3) o texto do destaque fica sobre uma faixa preta de 75% e não mais sobre um degradê que começava transparente: o branco passa de 10:1 mesmo sobre foto toda branca (antes, 1,8:1 sobre foto bege). Limites que seguem (baixos): o preço do `alt` vale se aparecer em qualquer texto visível da página, mesmo de outra coisa (“Frete a partir de R$ 29,90”), em texto com `opacity:0` ou fora da tela; nomes como `bannerhome.png`, `data-src`, `<source srcset>`, fundo em `::before`, shadow DOM e iframe não são vistos; “50 por cento”, “US$ 10” e “10 euros” no `alt` não são tokens.
const ERRO_DOC_A65 = 'Não deu para montar: passe a página (document).';
const ERRO_CONF_A65 = 'Não deu para conferir: passe a página (document) já montada.';
const MAX_TITULO_A65 = 120, MAX_DETALHE_A65 = 300, MAX_IMAGENS_A65 = 500, MAX_ELEMENTOS_A65 = 2000;
const TOKENS_A65 = [
  /R\$\s?\d{1,3}(?:\.\d{3})*(?:,\d{2})?/g,            // preço
  /\d+(?:,\d{2})?\s?reais?(?![\p{L}])/giu,             // preço por extenso
  /\d{1,3}(?:,\d+)?\s?%/g,                            // desconto
  /(?<![\d/])\d{1,2}(?::\d{2}|h\d{0,2})(?![\d/])/g,   // horário: 8h, 18h30, 9:00
  /(?<!\d)\(?\d{2}\)?\s?9?\d{4}-?\d{4}(?!\d)/g,                    // telefone
  /(?<!\d)\d{1,2}\/\d{1,2}(?:\/\d{2,4})?(?!\d)/g,     // data
  /[\w.+-]+@[\w-]+\.[\w.]+/g,                         // e-mail
];
const NOME_DE_BANNER_A65 = /(?:^|[\/_.-])(?:banner|promo\w*|tabela|precos?|preços?|horarios?|horários?|cardapio|cardápio|flyer|panfleto|print|screenshot|captura)(?=[_.\-\d]|$)/i;
const semA65 = (s) => s.replace(/\s+/g, '').toLowerCase();
const tokensDeA65 = (texto) => [...new Set(TOKENS_A65.flatMap((r) => texto.match(r) || []))];
const limpoA65 = (t) => t.normalize('NFC').replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
// Só endereço de gente: http, https, mailto, tel ou relativo. `javascript:` e `data:` de texto ficam de fora.
function enderecoOkA65(doc, valor, protocolos) {
  try { return protocolos.includes(new URL(valor, doc.baseURI).protocol); } catch (e) { return false; }
}

// Monta o destaque da design 9 com a imagem só de fundo (alt="") e o texto em HTML por cima.
function montarBannerA65(doc, opcoes) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.createElement !== 'function' || typeof doc.baseURI !== 'string') return { erro: ERRO_DOC_A65 };
    if (opcoes === null || typeof opcoes !== 'object') return { erro: 'Não deu para montar: passe as opções ({ imagem, titulo, ... }).' };
    const { imagem, titulo, detalhe = '', acao = '', link = '' } = opcoes;
    for (const [nome, v] of [['titulo', titulo], ['detalhe', detalhe], ['acao', acao], ['link', link]]) if (typeof v !== 'string') return { erro: 'Não deu para montar: ' + nome + ' é texto.' };
    const t = limpoA65(titulo), d = limpoA65(detalhe), a = limpoA65(acao);
    if (!t) return { erro: 'Não deu para montar: o título vai em texto, não na imagem; escreva o título.' };
    if (t.length > MAX_TITULO_A65 || d.length > MAX_DETALHE_A65) return { erro: 'Não deu para montar: o título passa de ' + MAX_TITULO_A65 + ' letras ou o detalhe de ' + MAX_DETALHE_A65 + '.' };
    if (typeof imagem !== 'string' || !imagem.trim() || !enderecoOkA65(doc, imagem, ['http:', 'https:', 'blob:', 'data:']) || /^data:(?!image\/)/i.test(imagem.trim())) return { erro: 'Não deu para montar: falta o endereço da imagem (http, https ou uma imagem embutida).' };
    if (Boolean(a) !== Boolean(link.trim())) return { erro: 'Não deu para montar: o texto do botão e o endereço dele vão juntos; faltou um dos dois.' };
    if (a && !enderecoOkA65(doc, link.trim(), ['http:', 'https:', 'mailto:', 'tel:'])) return { erro: 'Não deu para montar: o endereço do botão precisa ser http, https, mailto, tel ou um endereço do app.' };
    const caixa = doc.createElement('section'); caixa.className = 'capa-a65';
    const img = doc.createElement('img'); img.src = imagem.trim(); img.alt = ''; img.setAttribute('aria-hidden', 'true');
    const texto = doc.createElement('div'); texto.className = 'texto-a65';
    const h = doc.createElement('h2'); h.textContent = t; texto.append(h);
    if (d) { const p = doc.createElement('p'); p.textContent = d; texto.append(p); }
    if (a) { const l = doc.createElement('a'); l.href = link.trim(); l.className = 'botao-a65'; l.textContent = a; texto.append(l); }
    caixa.append(img, texto);
    return caixa;
  } catch (e) { return { erro: ERRO_DOC_A65 }; }
}

// Conferência: imagem cujo alt traz preço, horário, telefone, data ou e-mail que não aparece em texto na tela; alt comprido demais; e imagem com nome de banner ou tabela sem texto dentro do mesmo bloco.
function conferirTextoEmImagemA65(doc) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.querySelectorAll !== 'function' || !doc.body || !doc.defaultView) return { erro: ERRO_CONF_A65 };
    const win = doc.defaultView, erros = [];
    const escondido = (el) => { for (let p = el; p && p !== doc.body; p = p.parentElement) if (win.getComputedStyle(p).display === 'none' || win.getComputedStyle(p).visibility === 'hidden') return true; return false; };
    const partes = [], tw = doc.createTreeWalker(doc.body, win.NodeFilter.SHOW_TEXT);
    for (let n; (n = tw.nextNode());) if (!escondido(n.parentElement)) partes.push(n.data); // script e style já são display: none
    const textoDaTela = semA65(partes.join(' '));
    const textoSem = (el) => { const c = el.cloneNode(true); c.querySelectorAll('img, [role="img"], script, style, template').forEach((x) => x.remove()); return c.textContent.trim(); };
    const textoEmVolta = (img) => { const caixa = img.closest('figure, .capa, .capa-a65, a[href], li, button'); if (caixa) return textoSem(caixa); for (let p = img.parentElement, i = 0; p && i < 2 && !p.matches('body, main'); p = p.parentElement, i++) if (textoSem(p)) return textoSem(p); return ''; };   // div ou section de destaque: o texto ao lado vale, no pai ou no avô
    const liberado = (el) => el.closest('[data-texto-em-imagem-ok], a[href] .logo') || /(?:^|\s)(?:logo|logotipo|marca)(?:\s|$)/i.test(el.getAttribute('class') || '');
    const imagens = [...doc.querySelectorAll('img, [role="img"][aria-label]')];
    for (const img of imagens.slice(0, MAX_IMAGENS_A65)) {
      if (escondido(img) || liberado(img)) continue;
      const alt = limpoA65(img.getAttribute('alt') ?? img.getAttribute('aria-label') ?? '');
      const arquivo = (img.getAttribute('src') || '').split('?')[0].split('/').pop();
      const quem = alt ? '"' + alt.slice(0, 40) + (alt.length > 40 ? '…' : '') + '"' : arquivo.slice(0, 40) || 'imagem';
      const so = tokensDeA65(alt).filter((tk) => !textoDaTela.includes(semA65(tk)));
      if (so.length) erros.push(quem + ': ' + so.map((x) => '"' + x + '"').join(', ') + ' só aparece dentro da imagem; escreva em texto');
      else if (alt.split(' ').length > 15) erros.push(quem + ': alt com ' + alt.split(' ').length + ' palavras; texto desse tamanho vai na tela, não na imagem');
      else if (NOME_DE_BANNER_A65.test(arquivo) && !textoEmVolta(img)) erros.push(quem + ': nome de banner ou tabela e nenhum texto no mesmo bloco; o texto deve estar em HTML');
    }
    const todos = [...doc.body.querySelectorAll('*')];
    for (const el of todos.slice(0, MAX_ELEMENTOS_A65)) {
      const fundo = win.getComputedStyle(el).backgroundImage, m = /url\(["']?([^"')]+)/.exec(fundo || '');
      if (!m || escondido(el) || liberado(el) || el.textContent.trim()) continue;
      if (NOME_DE_BANNER_A65.test(m[1].split('?')[0].split('/').pop())) erros.push(m[1].split('/').pop().slice(0, 40) + ': imagem de fundo com nome de banner ou tabela e nenhum texto dentro; o texto deve estar em HTML');
    }
    if (imagens.length > MAX_IMAGENS_A65) erros.push('Não conferido: a página tem ' + imagens.length + ' imagens; só as ' + MAX_IMAGENS_A65 + ' primeiras foram conferidas');
    if (todos.length > MAX_ELEMENTOS_A65) erros.push('Não conferido: a página tem ' + todos.length + ' elementos; as imagens de fundo dos que passam de ' + MAX_ELEMENTOS_A65 + ' não foram olhadas');
    return erros;
  } catch (e) { return { erro: ERRO_CONF_A65 }; }
}
