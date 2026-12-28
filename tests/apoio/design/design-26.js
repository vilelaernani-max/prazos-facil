// Página que não pula ao carregar (design 26). Onde a descrição da regra e esta nota divergem, vale a nota: o CSS do arquivo de regras reserva `min-height: 48px` para a área do aviso, mas um aviso de duas linhas passa disso e empurra o botão que a pessoa ia tocar (medido num Chromium de 320 px: o botão desce 6 px quando o aviso chega); a regra pede "aviso novo entra sem empurrar", e a altura certa depende do texto e da largura. Como esta é uma regra de máquina, a nota traz a peça e a medida. `reservarEspacoD26(el, largura, altura)` põe `width` e `height` (números inteiros de 1 a 10.000) na imagem, no vídeo ou no iframe, para o navegador reservar o espaço antes de a foto chegar (o `height: auto` do CSS faz a proporção); `conferirReservasD26(doc)` acha a imagem, o vídeo ou o iframe sem `width` e `height` e sem `aspect-ratio` e a área de aviso ou de lista (`[data-reserva]`) sem altura mínima; `medirPuloD26(doc, { alvos, acao })` é a medida: guarda o lugar dos elementos que a pessoa vai tocar, roda a ação que faz o conteúdo chegar (um aviso, uma imagem, uma lista), espera o navegador desenhar e diz o que mudou de lugar ("o botão Agendar desceu 14 px"). O mesmo vale para a fonte da marca: o código do arquivo tem `size-adjust` e `ascent-override` para a fonte de reserva, e a medida pega a troca de fonte se ela empurrar o botão. Limites conhecidos: a medida vale para o aparelho e a rede em que roda (a internet lenta de verdade e o Lighthouse com CLS menor que 0,1 não estão aqui); só vê elementos visíveis e no máximo 20 alvos; espera de 50 a 3.000 ms (padrão 300); a ação tem 10 s para terminar (`limite`, de 100 a 60.000 ms): passou disso a medida volta com erro em vez de ficar esperando.
const ERRO_DOC_D26 = 'Não deu para medir: passe a página (document) já montada.';
const ERRO_TAMANHO_D26 = 'Largura e altura precisam ser números inteiros de 1 a 10.000.';
const ERRO_ALVOS_D26 = 'Passe de 1 a 20 alvos (seletores) e uma ação (função).';
const MEDIA_D26 = 'img, video, iframe';
const docOkD26 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelectorAll === 'function';
const vistoD26 = (el) => { try { const r = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true }) && r.width > 0; } catch (e) { return false; } };
const nomeD26 = (el) => (el.textContent || el.getAttribute('alt') || el.id || el.tagName).replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 30);

function reservarEspacoD26(el, largura, altura) {
  try {
    if (el === null || typeof el !== 'object' || !/^(IMG|VIDEO|IFRAME)$/.test(el.tagName)) return { erro: 'Passe uma imagem, um vídeo ou um iframe.' };
    for (const v of [largura, altura]) if (!Number.isInteger(v) || v < 1 || v > 10000) return { erro: ERRO_TAMANHO_D26 };
    el.setAttribute('width', String(largura)); el.setAttribute('height', String(altura));
    return true;
  } catch (e) { return { erro: ERRO_TAMANHO_D26 }; }
}

// Devolve a lista de achados ou { erro }.
function conferirReservasD26(doc) {
  try {
    if (!docOkD26(doc)) return { erro: ERRO_DOC_D26 };
    const win = doc.defaultView, achados = [];
    for (const m of [...doc.querySelectorAll(MEDIA_D26)].slice(0, 500)) {
      if (m.closest('[hidden]')) continue;
      const tem = (a) => /^\d+(\.\d+)?$/.test((m.getAttribute(a) || '').trim()) && parseFloat(m.getAttribute(a)) > 0;
      if (!(tem('width') && tem('height')) && /^auto( 0 \/ 0)?$/.test(win.getComputedStyle(m).aspectRatio)) achados.push('"' + ((m.getAttribute('alt') || '').trim() || (m.getAttribute('src') || '').replace(/^(data|blob):.*/, '').split('/').pop() || m.tagName.toLowerCase()).slice(0, 40) + '" não reserva o espaço: ponha width e height na tag (ou aspect-ratio no CSS), senão a página pula quando ele chega.');
    }
    for (const a of [...doc.querySelectorAll('[data-reserva]')].slice(0, 100)) {
      if (!(parseFloat(win.getComputedStyle(a).minHeight) > 0)) achados.push('A área "' + (a.id || a.getAttribute('data-reserva') || a.tagName.toLowerCase()).slice(0, 30) + '" recebe conteúdo depois e não tem altura mínima: o que está embaixo desce quando o conteúdo chega.');
    }
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D26 }; }
}

// opcoes: { alvos: [seletor, ...], acao: função (pode ser assíncrona), espera: ms }. Devolve a lista do que mudou de lugar, ou { erro }.
async function medirPuloD26(doc, opcoes) {
  try {
    if (!docOkD26(doc)) return { erro: ERRO_DOC_D26 };
    if (opcoes === null || typeof opcoes !== 'object' || !Array.isArray(opcoes.alvos) || opcoes.alvos.length < 1 || opcoes.alvos.length > 20 || typeof opcoes.acao !== 'function' || opcoes.alvos.some((s) => typeof s !== 'string' || s.length > 80)) return { erro: ERRO_ALVOS_D26 };
    const espera = opcoes.espera === undefined ? 300 : opcoes.espera;
    if (!Number.isInteger(espera) || espera < 50 || espera > 3000) return { erro: 'A espera precisa ser um número inteiro de 50 a 3000 ms.' };
    let alvos;
    try { alvos = opcoes.alvos.flatMap((s) => [...doc.querySelectorAll(s)]).filter(vistoD26).slice(0, 20); } catch (e) { return { erro: 'Um dos seletores não é válido.' }; }
    const antes = alvos.map((a) => { const r = a.getBoundingClientRect(); return [r.top + doc.defaultView.scrollY, r.left + doc.defaultView.scrollX]; });
    const limite = opcoes.limite === undefined ? 10000 : opcoes.limite;
    if (!Number.isInteger(limite) || limite < 100 || limite > 60000) return { erro: 'O limite de tempo precisa ser um número inteiro de 100 a 60000 ms.' };
    let relogio;
    try { await Promise.race([opcoes.acao(), new Promise((ok, no) => { relogio = doc.defaultView.setTimeout(() => no(new Error('tempo')), limite); })]); }
    catch (e) { if (e && e.message === 'tempo') return { erro: 'Não deu para medir: a ação passou de ' + String(Math.round(limite / 100) / 10).replace('.', ',') + ' s sem terminar.' }; throw e; }
    finally { doc.defaultView.clearTimeout(relogio); }
    await new Promise((ok) => doc.defaultView.setTimeout(ok, espera));
    const achados = [];
    alvos.forEach((a, i) => {
      if (!a.isConnected) { achados.push('"' + nomeD26(a) + '" saiu da página enquanto o conteúdo chegava.'); return; }
      const r = a.getBoundingClientRect(), dy = r.top + doc.defaultView.scrollY - antes[i][0], dx = r.left + doc.defaultView.scrollX - antes[i][1];
      if (Math.abs(dy) > 1 || Math.abs(dx) > 1) achados.push('"' + nomeD26(a) + '" ' + (Math.abs(dy) >= Math.abs(dx) ? (dy > 0 ? 'desceu ' : 'subiu ') + Math.round(Math.abs(dy)) : (dx > 0 ? 'foi para a direita ' : 'foi para a esquerda ') + Math.round(Math.abs(dx))) + ' px quando o conteúdo chegou.');
    });
    return achados;
  } catch (e) { return { erro: 'Não deu para medir: a ação falhou.' }; }
}
