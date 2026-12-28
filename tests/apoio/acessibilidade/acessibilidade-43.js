// Painel fechado sai do Tab e do leitor, mesmo com animação (acessibilidade 43). Onde a descrição da regra e esta nota divergem, vale a nota: `abrirPainelA43`, `fecharPainelA43` e `conferirEscondidosNoTabA43` seguem o mesmo método, mas o código do arquivo de regras falhava em oito pontos, medidos num Chromium: (1) o fim da animação de um FILHO (um botão que muda de cor) escondia o painel inteiro aos 30 ms de uma animação de 500 ms (agora só vale o fim do próprio painel); (2) a conferência não via gaveta fechada com `transform: translateX(-100%)`, com `translate: -100%` nem com `left: -100%`, justamente os jeitos mais comuns, porque o navegador devolve `matrix(...)` e não o texto `translateX` (agora mede onde o painel está na tela); (3) um painel com `hidden` mas com `display: flex` no CSS continuava visível e passava (agora a conferência acusa o `hidden` que não esconde); (4) foco dentro de `aria-hidden="true"` era pulado em silêncio, e é o pior caso: some para o leitor e o Tab ainda entra (agora é acusado); (5) `tabindex="-2"` era acusado, embora não receba o Tab; (6) `summary`, `contenteditable` e `iframe` escondidos não eram vistos; (7) `null` ou painel que não é elemento subia com `TypeError` (agora `{ erro }`); (8) `esperaMs` absurdo (NaN, negativo, infinito) deixava o painel sem esconder ou escondia na hora (agora vale de 0 a 5000 ms). Depois do ataque da leva 19: (9) o fechamento por CSS mais comum de sanfona passa a ser visto: altura ou largura 0 com `overflow` cortando, `grid-template-rows: 0fr` com `overflow: hidden` no filho, `transform: scale(0)`, `clip-path: inset(50%)` ou mais e `clip: rect(0,0,0,0)`; (10) caixa de seleção, interruptor e envio de arquivo feitos com `input` invisível dentro do rótulo (`opacity:0`) e o link `.pular-a1` não são mais acusados; (11) `fecharPainel` sem o botão procura o `[aria-controls]` do painel (pelo `id`) para devolver o foco, e `opcoes` que lança ou não é objeto usa a espera padrão em vez do erro "passe o painel". Limites que seguem: o painel `position:absolute` jogado para baixo da tela (`top:200%`) não é visto; `opacity:0.001` passa; `hidden="until-found"` não é conferido (de propósito); sem botão e sem `aria-controls` o foco que estava no painel fica no `body`; com duas propriedades em transição (uma curta e uma longa), o painel esconde no primeiro `transitionend`, cortando a mais longa. Limites: a posição é medida na tela agora, então a conferência vale para o estado da página no momento em que roda; o foco volta ao botão só se ele existir; o painel animado só some depois do fim da própria transição ou do prazo. Ainda não provado: o que o leitor de tela anuncia ao abrir e fechar (VoiceOver, TalkBack, NVDA).
const ERRO_PAINEL_A43 = 'Não deu para mexer no painel: passe o painel (um elemento da página).';
const ERRO_BOTAO_A43 = 'Não deu para mexer no painel: o botão, se houver, precisa ser um elemento da página.';
const ERRO_DOC_A43 = 'Não deu para conferir: passe a página (document) já montada.';
const FOCAVEL_A43 = 'a[href], button, input:not([type="hidden"]), select, textarea, summary, iframe, [contenteditable]:not([contenteditable="false"]), [tabindex]:not([tabindex^="-"])';
const MAX_ACHADOS_A43 = 200;
const elementoA43 = (e) => { try { return e !== null && typeof e === 'object' && e.nodeType === 1 && typeof e.getAttribute === 'function' && !!e.ownerDocument && !!e.ownerDocument.defaultView; } catch (er) { return false; } };
function abrirPainelA43(painel, botao) {
  try {
    if (!elementoA43(painel)) return { erro: ERRO_PAINEL_A43 };
    if (botao !== null && botao !== undefined && !elementoA43(botao)) return { erro: ERRO_BOTAO_A43 };
    painel.hidden = false;
    painel.removeAttribute('inert');
    void painel.offsetHeight;                 // deixa a animação de abrir acontecer
    painel.classList.add('aberto');
    if (botao) botao.setAttribute('aria-expanded', 'true');
    return { aberto: true };
  } catch (e) { return { erro: ERRO_PAINEL_A43 }; }
}
function fecharPainelA43(painel, botao, opcoes) {
  try {
    if (!elementoA43(painel)) return { erro: ERRO_PAINEL_A43 };
    if (botao !== null && botao !== undefined && !elementoA43(botao)) return { erro: ERRO_BOTAO_A43 };
    let pedido; try { pedido = opcoes && typeof opcoes === 'object' ? Number(opcoes.esperaMs) : 400; } catch (er) { pedido = NaN; }   // opcoes que lança ou que não é número: usa a espera padrão
    const esperaMs = Number.isFinite(pedido) ? Math.min(Math.max(pedido, 0), 5000) : 400;
    const d = painel.ownerDocument, w = d.defaultView;
    if (!botao && painel.id) botao = d.querySelector('[aria-controls="' + painel.id.replace(/["\\]/g, '\\$&') + '"]');   // sem o botão na mão: o que controla este painel recebe o foco de volta
    painel.classList.remove('aberto');
    painel.setAttribute('inert', '');         // já sai do Tab e do leitor enquanto anima
    if (botao) botao.setAttribute('aria-expanded', 'false');
    if (botao && painel.contains(d.activeElement)) botao.focus();   // o foco não fica preso num painel fechado
    const aoFim = (e) => { if (e.target === painel) esconder(); };   // o fim da animação de um filho não conta
    const esconder = () => { painel.removeEventListener('transitionend', aoFim); if (!painel.classList.contains('aberto')) painel.hidden = true; };
    if (w.matchMedia('(prefers-reduced-motion: reduce)').matches) esconder();
    else {
      painel.addEventListener('transitionend', aoFim);
      w.setTimeout(esconder, esperaMs);       // sem transição (ou se o evento não vier), esconde mesmo assim
    }
    return { aberto: false };
  } catch (e) { return { erro: ERRO_PAINEL_A43 }; }
}

// Conferência: tudo que o Tab ainda visita dentro de algo que a tela esconde, medido como o navegador pinta agora.
function conferirEscondidosNoTabA43(doc) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.querySelectorAll !== 'function' || !doc.body || !doc.defaultView) return { erro: ERRO_DOC_A43 };
    const w = doc.defaultView, erros = [], L = w.innerWidth, A = w.innerHeight;
    const nome = (f) => String(f.getAttribute('aria-label') || f.textContent || f.tagName).replace(/\s+/g, ' ').trim().slice(0, 40);
    const cls = (el) => (el.className && typeof el.className === 'string' && el.className.trim() ? '.' + el.className.trim().split(/\s+/)[0] : el.tagName.toLowerCase());
    for (const h of doc.querySelectorAll('[hidden]')) {
      if (erros.length >= MAX_ACHADOS_A43) break;
      const d = w.getComputedStyle(h).display;
      if (d !== 'none' && h.getAttribute('hidden') !== 'until-found') erros.push(cls(h) + ': tem hidden mas o CSS põe display: ' + d + ' por cima, então continua à vista e no Tab (ponha [hidden] { display: none !important })');
    }
    const escondeEmCss = (el) => {
      const s = w.getComputedStyle(el), r = el.getBoundingClientRect();
      if (s.opacity === '0' || (s.clipPath && /^inset\((5\d|[6-9]\d|100)%\)|^inset\(100%/.test(s.clipPath)) || /^rect\(0(px)?, 0(px)?, 0(px)?, 0(px)?\)$/.test(s.clip) || /^matrix\(0, 0, 0, 0/.test(s.transform)) return true;
      if ((r.width < 1 || r.height < 1) && (s.overflowX !== 'visible' || s.overflowY !== 'visible') && s.display !== 'contents') return true;   // altura, largura ou grade em 0 com o conteúdo cortado
      const solto = s.position === 'fixed' || s.position === 'absolute' || s.transform !== 'none' || (s.translate && s.translate !== 'none');
      if (!solto || r.width <= 0 || r.height <= 0) return false;
      return r.right <= 0 || r.left >= L || (s.position === 'fixed' && (r.bottom <= 0 || r.top >= A));
    };
    const some = (f) => { for (let el = f; el && el.nodeType === 1; el = el.parentElement) { const s = w.getComputedStyle(el); if (s.display === 'none' || (el === f && s.visibility === 'hidden')) return true; } return false; };
    for (const f of doc.querySelectorAll(FOCAVEL_A43)) {
      if (erros.length >= MAX_ACHADOS_A43) break;
      if (f.disabled || String(f.getAttribute('tabindex')).startsWith('-') || f.closest('[inert]') || f.matches('.pular, .pular-a1, .so-leitor') || some(f) || w.getComputedStyle(f).visibility === 'hidden') continue;
      const lido = f.closest('[aria-hidden="true"]');
      if (lido) { erros.push('"' + nome(f) + '": está dentro de ' + cls(lido) + ' com aria-hidden, o leitor não o vê e o Tab ainda entra (use inert)'); continue; }
      const caixa = f.matches('input[type="checkbox"], input[type="radio"], input[type="file"]') && f.labels && f.labels.length > 0;   // caixa, interruptor e envio de arquivo feitos com o input invisível dentro do rótulo: o rótulo mostra o foco
      for (let el = f; el && el !== doc.body; el = el.parentElement) {
        if (caixa && el === f) continue;
        if (escondeEmCss(el)) { erros.push('"' + nome(f) + '": está em ' + cls(el) + ' fechado pelo CSS, mas o Tab ainda visita (use inert e hidden)'); break; }
      }
    }
    return erros;
  } catch (e) { return { erro: ERRO_DOC_A43 }; }
}
