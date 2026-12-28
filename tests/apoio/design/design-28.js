// Imagem nítida em qualquer tela (design 28). Onde a descrição da regra e esta nota divergem, vale a nota: o código do arquivo põe `sizes="(max-width: 600px) 100vw, 400px"` numa foto que o CSS estica a `width: 100%`, e o `sizes` é a promessa do tamanho em que a foto aparece: quando a promessa é menor que a verdade o navegador escolhe o arquivo pequeno e o estica (medido num Chromium de 1.000 px de coluna: o navegador escolheu o arquivo de 800 px para uma foto que aparece com 1.000 px, e ela fica borrada; num celular de 2 pontos por pixel pede 2.000 px e é pior; o `naturalWidth` dessa foto diz 400, que é o tamanho prometido pelo `sizes` e não os pontos do arquivo). Como esta é uma regra de máquina, a nota traz a peça e a medida. `montarFotoD28(doc, dados)` monta a `<img>` com `src`, `srcset` de largura (`foto-800.webp 800w, foto-1600.webp 1600w`), `sizes`, `width`, `height` e `alt`, tudo por atributo (nunca HTML), e recusa em português o que quebra o `srcset` (vírgula ou espaço no nome, endereço com `javascript:`, `..`, largura fora de 100 a 8.000 ou fora de ordem, `sizes` com símbolo estranho); `conferirNitidezD28(doc, { densidade })` mede cada imagem do jeito que a pessoa vê: o arquivo que o navegador escolheu (a largura dele vem do descritor `w` do `srcset`, porque o `naturalWidth` devolve o tamanho prometido pelo `sizes`) tem de ter pelo menos a largura da foto na tela vezes a densidade da tela (com 10% de folga), `srcset` de largura sem `sizes` é acusado (o navegador supõe a tela inteira), logo e ícone em PNG, JPG ou WebP são acusados (vão em SVG) e SVG sem `viewBox` ou com largura fixa também. Limites conhecidos: o nome do arquivo com "icone" dentro de outra palavra ("silicone-800.png") é acusado de logo em imagem de pontos; o navegador escolhe pelo `sizes` e pela densidade do aparelho em que roda; para outra densidade a nota diz se mesmo o maior arquivo da lista cobre o que ela pede; o PDF (150 a 300 pontos por polegada no tamanho impresso) não é medido aqui; a foto que ainda não carregou é dita ("não carregou"), não medida; 200 imagens por conferência.
const ERRO_DOC_D28 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_FOTO_D28 = 'Foto inválida: passe { base, ext, larguras: [800, 1600], largura, altura, alt, sizes }; a base é um caminho sem espaço, vírgula nem endereço de fora.';
const MAX_D28 = 200;
const docOkD28 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelectorAll === 'function';
const nomeD28 = (el) => ((el.getAttribute('alt') || '').trim() || (el.getAttribute('src') || el.tagName).replace(/^(data|blob):.*/, 'imagem').split('/').pop()).slice(0, 40);
const enderecoD28 = (doc, u) => { try { return new URL(u, doc.baseURI).href; } catch (e) { return u; } };
const vistoD28 = (el) => { try { return el.checkVisibility({ visibilityProperty: true }) && el.getBoundingClientRect().width > 0; } catch (e) { return false; } };

// dados: { base: "img/foto", ext: "webp", larguras: [800, 1600], largura, altura, alt, sizes, classe? }. Devolve a <img> ou { erro }.
function montarFotoD28(doc, dados) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.createElement !== 'function') return { erro: ERRO_DOC_D28 };
    if (dados === null || typeof dados !== 'object') return { erro: ERRO_FOTO_D28 };
    const { base, ext, larguras, largura, altura, alt, sizes } = dados;
    if (typeof base !== 'string' || !/^[\w./-]{1,100}$/.test(base) || /(^|\/)\.\.?(\/|$)|\/\/|^\//.test(base) || typeof ext !== 'string' || !/^(webp|jpg|jpeg|png|avif)$/.test(ext)) return { erro: ERRO_FOTO_D28 };
    if (!Array.isArray(larguras) || larguras.length < 1 || larguras.length > 6 || larguras.some((w, i) => !Number.isInteger(w) || w < 100 || w > 8000 || (i && w <= larguras[i - 1]))) return { erro: ERRO_FOTO_D28 };
    for (const v of [largura, altura]) if (!Number.isInteger(v) || v < 1 || v > 10000) return { erro: ERRO_FOTO_D28 };
    if (typeof alt !== 'string' || alt.length > 200 || (alt.trim() === '' && dados.decorativa !== true)) return { erro: 'Diga em poucas palavras o que a foto mostra (alt), ou marque a foto como decorativa.' };
    if (typeof sizes !== 'string' || !/^[\w%(),:.\s-]{1,200}$/.test(sizes)) return { erro: ERRO_FOTO_D28 };
    const img = doc.createElement('img'), arquivo = (w) => base + '-' + w + '.' + ext;
    img.setAttribute('src', arquivo(larguras[0]));
    img.setAttribute('srcset', larguras.map((w) => arquivo(w) + ' ' + w + 'w').join(', '));
    img.setAttribute('sizes', sizes.trim());
    img.setAttribute('width', String(largura)); img.setAttribute('height', String(altura));
    img.setAttribute('alt', alt.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim());
    img.className = 'foto';
    return img;
  } catch (e) { return { erro: ERRO_FOTO_D28 }; }
}

// opcoes: { densidade } (número de 1 a 4; padrão: a da tela em que roda). Devolve a lista de achados ou { erro }.
function conferirNitidezD28(doc, opcoes) {
  try {
    if (!docOkD28(doc)) return { erro: ERRO_DOC_D28 };
    const win = doc.defaultView, real = win.devicePixelRatio || 1;
    let dens = real;
    if (opcoes !== undefined) {
      if (opcoes === null || typeof opcoes !== 'object') return { erro: 'A densidade precisa ser um número de 1 a 4.' };
      if (opcoes.densidade !== undefined) { if (typeof opcoes.densidade !== 'number' || !(opcoes.densidade >= 1 && opcoes.densidade <= 4)) return { erro: 'A densidade precisa ser um número de 1 a 4.' }; dens = opcoes.densidade; }
    }
    const achados = [];
    for (const img of [...doc.querySelectorAll('img')].filter(vistoD28).slice(0, MAX_D28)) {
      const nome = nomeD28(img), vista = img.getBoundingClientRect().width, srcset = img.getAttribute('srcset') || '', sufixo = /\.(svg)(\?|#|$)/i.test(img.currentSrc || img.getAttribute('src') || '');
      const marca = /logo|icone|ícone|icon/i.test(img.className + ' ' + (img.id || '') + ' ' + (img.getAttribute('src') || ''));
      if (marca && !sufixo && !/^data:image\/svg/.test(img.getAttribute('src') || '')) achados.push('"' + nome + '" é um logo ou ícone em imagem de pontos: use SVG, que fica nítido em qualquer tamanho.');
      if (/\d\s*w\b/.test(srcset) && !img.hasAttribute('sizes')) achados.push('"' + nome + '" tem srcset de largura e não tem sizes: o navegador supõe que a foto ocupa a tela inteira.');
      if (sufixo) continue;
      if (!img.complete || !img.naturalWidth) { achados.push('"' + nome + '" ainda não carregou: não deu para medir.'); continue; }
      const precisa = Math.ceil(vista * dens);
      const candidatos = [...srcset.matchAll(/(\S+)\s+(\d+)w\b/g)].map((m) => [m[1], +m[2]]), escolhido = candidatos.find((c) => enderecoD28(doc, c[0]) === enderecoD28(doc, img.currentSrc));   // currentSrc vem absoluto e o srcset pode vir relativo: os dois contra a base da página
      let tem = escolhido ? escolhido[1] : img.naturalWidth, onde = 'o arquivo que o navegador escolheu';   // com srcset de largura o naturalWidth devolve o tamanho prometido pelo sizes, não os pontos do arquivo
      if (Math.abs(dens - real) > 0.01) { tem = candidatos.length ? Math.max(...candidatos.map((c) => c[1])) : img.naturalWidth; onde = candidatos.length ? 'o maior arquivo da lista' : 'o único arquivo'; }
      if (tem < precisa * 0.9) achados.push('"' + nome + '" aparece com ' + Math.round(vista) + ' px e, numa tela de ' + String(dens).replace('.', ',') + ' ponto' + (dens === 1 ? '' : 's') + ' por pixel, pede ' + precisa + ' px; ' + onde + ' tem ' + tem + ' px: a foto fica borrada (confira o sizes).');
    }
    for (const s of [...doc.querySelectorAll('svg[role=img], a.logo svg, .logo svg')].slice(0, 50)) {
      if (!s.hasAttribute('viewBox')) achados.push('Um SVG de logo não tem viewBox: sem ele a imagem não escala.');
      else if (s.hasAttribute('width') && s.hasAttribute('height') && !s.closest('[data-largura-fixa]')) achados.push('Um SVG de logo tem largura e altura fixas na tag: deixe o tamanho para o CSS.');
    }
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D28 }; }
}
