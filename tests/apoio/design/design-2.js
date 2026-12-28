// Perto é junto, longe é separado (design 2). Onde a descrição da regra e esta nota divergem, vale a nota: o CSS do arquivo de regras põe os números certos (4 px no rótulo, 16 entre campos, 48 em cima do título), mas ninguém mede o que a tela mostra, e a regra se prova pela tela: `conferirProximidadeD2(doc)` mede em pixels, com o navegador, três pares: (1) o rótulo tem de ficar mais perto do campo dele do que do campo de cima; (2) o título tem de ficar mais longe do texto que veio antes do que do texto que ele abre; (3) a legenda tem de ficar mais perto da foto do que da coisa que vem depois. Onde o código do arquivo só parece cumprir: a margem de baixo do título (8 px) perde para a margem de cima do `<p>` (16 px do navegador) quando as duas se fundem, e a tela mostra 16, não 8; só a medida vê isso. Cada achado diz os dois números ("o rótulo de Número fica a 18 px do campo dele e a 12 px do campo de cima"). Página que não é página (`null`, objeto sem `body`) devolve `{ erro }` em português, em vez de `TypeError`, e uma página sem rótulo, título ou figura devolve `[]`. Limites conhecidos: só mede pares de irmãos e campos na ordem do HTML (a ordem visual é a da acessibilidade 23); pares lado a lado (duas colunas) ficam de fora porque o espaço lateral não é o vertical; não vê o espaço de uma imagem de fundo; 1.000 elementos por conferência (o excesso é dito, não calado).
const ERRO_DOC_D2 = 'Não deu para conferir: passe a página (document) já montada.';
const MAX_D2 = 1000;
const docOkD2 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelectorAll === 'function';
const vistoD2 = (el) => { try { const r = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true }) && r.width > 0 && r.height > 0; } catch (e) { return false; } };
const nomeD2 = (el) => (el.textContent || el.id || el.tagName).replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 30);
const pxD2 = (n) => Math.round(n) + ' px';
const MEDIA_D2 = 'img, svg, picture, video, canvas, iframe';

function conferirProximidadeD2(doc) {
  try {
    if (!docOkD2(doc)) return { erro: ERRO_DOC_D2 };
    const achados = [], campos = [...doc.querySelectorAll('input:not([type=hidden]), select, textarea')].filter(vistoD2);
    let lidos = 0;
    for (const rotulo of doc.querySelectorAll('label')) {
      if (++lidos > MAX_D2) { achados.push('conferidos só os primeiros ' + MAX_D2 + ' rótulos'); break; }
      const campo = rotulo.control;
      if (!campo || !vistoD2(rotulo) || !vistoD2(campo)) continue;
      const r = rotulo.getBoundingClientRect(), c = campo.getBoundingClientRect();
      const acima = campos.filter((x) => x !== campo && x.getBoundingClientRect().bottom <= r.top + 1).sort((a, b) => b.getBoundingClientRect().bottom - a.getBoundingClientRect().bottom)[0];
      if (!acima) continue;
      const proprio = c.top - r.bottom, deCima = r.top - acima.getBoundingClientRect().bottom;
      if (proprio >= deCima) achados.push('O rótulo "' + nomeD2(rotulo) + '" fica a ' + pxD2(proprio) + ' do campo dele e a ' + pxD2(deCima) + ' do campo de cima: aproxime o rótulo do próprio campo.');
    }
    lidos = 0;
    for (const t of doc.querySelectorAll('h1, h2, h3, h4, h5, h6')) {
      if (++lidos > MAX_D2) { achados.push('conferidos só os primeiros ' + MAX_D2 + ' títulos'); break; }
      const antes = t.previousElementSibling, depois = t.nextElementSibling;
      if (!antes || !depois || !vistoD2(t) || !vistoD2(antes) || !vistoD2(depois)) continue;
      const r = t.getBoundingClientRect(), emCima = r.top - antes.getBoundingClientRect().bottom, embaixo = depois.getBoundingClientRect().top - r.bottom;
      if (embaixo >= emCima) achados.push('O título "' + nomeD2(t) + '" fica a ' + pxD2(embaixo) + ' do texto que abre e a ' + pxD2(emCima) + ' do que veio antes: afaste de cima e aproxime de baixo.');
    }
    lidos = 0;
    for (const f of doc.querySelectorAll('figure')) {
      if (++lidos > MAX_D2) { achados.push('conferidas só as primeiras ' + MAX_D2 + ' figuras'); break; }
      const legenda = f.querySelector('figcaption'), foto = f.querySelector(MEDIA_D2), depois = f.nextElementSibling;
      if (!legenda || !foto || !depois || !vistoD2(legenda) || !vistoD2(foto) || !vistoD2(depois)) continue;
      const l = legenda.getBoundingClientRect(), junto = l.top - foto.getBoundingClientRect().bottom, longe = depois.getBoundingClientRect().top - l.bottom;
      if (junto >= longe) achados.push('A legenda "' + nomeD2(legenda) + '" fica a ' + pxD2(junto) + ' da foto e a ' + pxD2(longe) + ' do que vem depois: cole a legenda na foto.');
    }
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D2 }; }
}
