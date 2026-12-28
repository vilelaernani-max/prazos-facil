// Todo campo tem rótulo à vista e ligado a ele (acessibilidade 60). Onde a descrição da regra e esta nota divergem, vale a nota: `montarCampoA60` e `conferirRotulosA60` seguem o mesmo método, mas o código do arquivo de regras falhava em oito pontos, medidos num Chromium: (1) um rótulo escondido do jeito comum (`clip: rect(0 0 0 0)` com 1 px, `opacity: 0`, `visibility: hidden` ou jogado para fora da tela com `left: -9999px`) passava como "à vista", porque só a classe `.so-leitor` e o `display: none` eram vistos (agora a conferência mede o rótulo: tamanho, opacidade, visibilidade, posição à esquerda e acima da tela, tamanho zero com corte, `scale(0)`, letra de tamanho 0, cor transparente e `text-indent` negativo); (2) rótulo feito só de espaço invisível (U+200B) era aceito, tanto ao montar quanto ao conferir (agora precisa ter letra ou número); (3) o `nome` com hífen (`data-nascimento`) era recusado, embora seja o comum; (4) `tipo: 'select'` virava `<input type="select">`, ou seja, um campo de texto, sem avisar (agora só os tipos de campo de digitar são aceitos e o resto volta `{ erro }`); (5) `conferirRotulos` sem a função `nomeAcessivel` subia com `TypeError` (agora há um cálculo simples do nome: `aria-labelledby`, `aria-label`, rótulo, `title`); (6) rótulo, exemplo ou ajuda que não é texto, e `null`, subiam com `TypeError` (agora `{ erro }` em português); (7) rótulo gigante (milhares de letras) entrava inteiro (agora o limite é 120 letras); (8) sem limite de campos na conferência (agora 500 campos e 500 rótulos, e a última linha diz "Não conferido" se passar). O que o campo montado usa do app: as classes `campo` e `rotulo`, que já existem; só o cinza do exemplo e o texto de ajuda têm classe própria. Limites: o nome acessível aqui é uma conta simples, não a do leitor de tela; o rótulo de um grupo de rádios (a `legend`) não é conferido por esta nota. Depois do ataque da leva 19: (9) rótulo que envolve `select` ou `textarea` não é mais acusado por causa das opções, e "E-mail" com `aria-label="Email"` passa (o hífen não conta); (10) rótulo só com emoji, `*` ou "(opcional)" é acusado como sem rótulo; (11) `div role=textbox|combobox|searchbox` entra na conferência e rótulo citado por `aria-labelledby` não é "solto"; (12) exemplo igual ao rótulo volta `{ erro }`. Limites que seguem: texto com a mesma cor do fundo e rótulo coberto por outro elemento não são medidos; "Digite seu nome…" como exemplo passa; `obrigatorio` só vale com `true` ("sim" ou 1 deixam o campo opcional, sem aviso); `inputmode` e `autocomplete` aceitam qualquer texto simples; `opcoes` com getter que lança volta a mensagem sobre a página; iframe e shadow DOM não são vistos. Ainda não provado: o que o leitor de tela diz de cada campo.
const ERRO_DOC_A60 = 'Não deu para montar o campo: passe a página (document).';
const ERRO_CONF_A60 = 'Não deu para conferir: passe a página (document) já montada.';
const TIPOS_A60 = ['text', 'email', 'tel', 'url', 'number', 'date', 'time', 'password', 'search', 'textarea'];
const MAX_CAMPOS_A60 = 500, MAX_ROTULO_A60 = 120, MAX_EXEMPLO_A60 = 80, MAX_AJUDA_A60 = 300;
let contadorCampoA60 = 0;
const limpoA60 = (t) => t.normalize('NFC').replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
const docA60 = (d) => { try { return d !== null && typeof d === 'object' && typeof d.createElement === 'function' && typeof d.getElementById === 'function'; } catch (e) { return false; } };
function montarCampoA60(doc, opcoes) {
  try {
    if (!docA60(doc)) return { erro: ERRO_DOC_A60 };
    if (opcoes === null || typeof opcoes !== 'object') return { erro: 'Não deu para montar o campo: passe as opções ({ rotulo, nome, ... }).' };
    const { tipo = 'text', obrigatorio = false, autocomplete = '', inputmode = '' } = opcoes;
    const texto = (v, vazio) => (v === undefined || v === null ? vazio : typeof v === 'string' ? limpoA60(v) : null);
    const rotulo = texto(opcoes.rotulo, ''), exemplo = texto(opcoes.exemplo, ''), ajuda = texto(opcoes.ajuda, ''), nome = opcoes.nome;
    if (rotulo === null || !/[\p{L}\p{N}]/u.test(rotulo)) return { erro: 'Não deu para montar o campo: falta o rótulo (texto com letra ou número), que fica à vista acima do campo.' };
    if (rotulo.length > MAX_ROTULO_A60) return { erro: 'Não deu para montar o campo: o rótulo passa de ' + MAX_ROTULO_A60 + ' letras; rótulo é uma palavra ou duas, o resto vai na ajuda.' };
    if (exemplo && exemplo.toLowerCase().replace(/[….:]/g, '').trim() === rotulo.toLowerCase().replace(/[….:]/g, '').trim()) return { erro: 'Não deu para montar o campo: o exemplo não pode repetir o rótulo; mostre um valor de verdade ("Maria da Silva").' };
    if (typeof nome !== 'string' || !/^[a-z_][a-z0-9_-]{0,59}$/i.test(nome)) return { erro: 'Não deu para montar o campo: nome inválido (letras, números, _ e -, começando por letra).' };
    if (!TIPOS_A60.includes(tipo)) return { erro: 'Não deu para montar o campo: tipo "' + String(tipo).slice(0, 20) + '" não é de digitar (use ' + TIPOS_A60.join(', ') + ').' };
    if (exemplo === null || ajuda === null || exemplo.length > MAX_EXEMPLO_A60 || ajuda.length > MAX_AJUDA_A60) return { erro: 'Não deu para montar o campo: o exemplo e a ajuda são texto (até ' + MAX_EXEMPLO_A60 + ' e ' + MAX_AJUDA_A60 + ' letras).' };
    if (typeof autocomplete !== 'string' || typeof inputmode !== 'string' || !/^[a-z0-9 -]*$/i.test(autocomplete + inputmode)) return { erro: 'Não deu para montar o campo: autocomplete e inputmode são texto simples.' };
    const id = 'campo-' + nome + '-' + (++contadorCampoA60);
    const caixa = doc.createElement('div'); caixa.className = 'campo campo-a60';
    const label = doc.createElement('label'); label.className = 'rotulo'; label.htmlFor = id; label.textContent = rotulo;
    const c = doc.createElement(tipo === 'textarea' ? 'textarea' : 'input');
    if (tipo !== 'textarea') c.type = tipo;
    c.id = id; c.name = nome;
    if (exemplo) c.placeholder = exemplo.endsWith('…') ? exemplo : exemplo + '…';   // exemplo, nunca o nome do campo
    if (obrigatorio === true) c.required = true;
    if (autocomplete) c.setAttribute('autocomplete', autocomplete);
    if (inputmode) c.setAttribute('inputmode', inputmode);
    caixa.append(label, c);
    if (ajuda) {
      const p = doc.createElement('p'); p.className = 'ajuda-a60'; p.id = id + '-ajuda'; p.textContent = ajuda;
      c.setAttribute('aria-describedby', p.id); caixa.append(p);
    }
    return caixa;
  } catch (e) { return { erro: ERRO_DOC_A60 }; }
}

// O nome do campo, numa conta simples: aria-labelledby, aria-label, rótulo, title.
function nomeAcessivelA60(c) {
  const d = c.ownerDocument, ids = (c.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
  const dosIds = ids.map((i) => d.getElementById(i)).filter(Boolean).map((e) => e.textContent).join(' ');
  const rotulos = [...(c.labels || [])].map((l) => { const x = l.cloneNode(true); x.querySelectorAll('input, select, textarea, [aria-hidden="true"]').forEach((y) => y.remove()); return x.textContent; }).join(' ');
  return limpoA60(dosIds || c.getAttribute('aria-label') || rotulos || c.getAttribute('title') || '');
}

// Conferência: campo sem rótulo à vista (só placeholder, só aria-label, rótulo escondido), rótulo solto e nome lido que não contém o rótulo à vista (2.5.3).
function conferirRotulosA60(doc, nomeAcessivel) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.querySelectorAll !== 'function' || !doc.body || !doc.defaultView) return { erro: ERRO_CONF_A60 };
    const win = doc.defaultView, erros = [], nomeDe = typeof nomeAcessivel === 'function' ? nomeAcessivel : nomeAcessivelA60;
    const apagado = (el, proprio) => {                         // some para quem enxerga: não só display none
      const s = win.getComputedStyle(el), r = el.getBoundingClientRect();
      const corta = s.overflowX !== 'visible' || s.overflowY !== 'visible';
      return el.hidden || el.classList.contains('so-leitor') || s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0' || (s.position !== 'static' && r.width <= 1 && r.height <= 1) || (s.position !== 'static' && (r.right <= 0 || r.bottom <= 0)) || /^inset\((50|100)%/.test(s.clipPath || '')
        || (corta && (r.width < 1 || r.height < 1)) || /^matrix\(0, 0, 0, 0/.test(s.transform)
        || (proprio && (parseFloat(s.fontSize) === 0 || /^rgba\(.*, 0\)$/.test(s.color) || (parseFloat(s.textIndent) <= -999 && corta)));   // letra de tamanho 0, cor transparente, texto jogado para fora com text-indent
    };
    const escondido = (el) => { for (let p = el; p && p !== doc.body; p = p.parentElement) if (apagado(p, p === el)) return true; return false; };
    const textoVisivel = (el) => { if (escondido(el)) return ''; const copia = el.cloneNode(true); copia.querySelectorAll('.so-leitor, [hidden], [aria-hidden="true"], input, select, textarea').forEach((x) => x.remove()); return limpoA60(copia.textContent); };
    const limpo = (t) => limpoA60(t).toLowerCase().replace(/\(opcional\)|\*|[:…-]/g, '').replace(/\s+/g, ' ').trim();
    const PULA = ['hidden', 'submit', 'button', 'reset', 'image'];
    const campos = [...doc.querySelectorAll('input, select, textarea, [role="textbox"], [role="combobox"], [role="searchbox"]')], rotulos = [...doc.querySelectorAll('label')];
    const citados = new Set(); doc.querySelectorAll('[aria-labelledby]').forEach((e) => e.getAttribute('aria-labelledby').split(/\s+/).forEach((i) => citados.add(i)));
    for (const c of campos.slice(0, MAX_CAMPOS_A60)) {
      if (PULA.includes(c.type) || escondido(c) || c.closest('[data-rotulo-ok]')) continue;
      const ids = (c.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
      const visivel = [...(c.labels || [])].map(textoVisivel).concat(ids.map((i) => doc.getElementById(i)).filter(Boolean).map(textoVisivel)).filter(Boolean).join(' ');
      const qual = String(c.placeholder || c.getAttribute('aria-label') || c.name || c.id || c.tagName.toLowerCase()).slice(0, 40);
      if (!visivel) {
        const busca = c.type === 'search' || c.closest('[role="search"], search');
        const botao = c.form && [...c.form.querySelectorAll('button, input[type="submit"]')].some((b) => !escondido(b) && (b.textContent.trim() || b.value || b.getAttribute('aria-label')));
        if (busca && botao) continue;                // busca de um campo só, com o botão Buscar ao lado
        erros.push(c.placeholder ? '"' + qual + '": o rótulo é só o placeholder, que some quando a pessoa digita' : '"' + qual + '": campo sem rótulo à vista');
        continue;
      }
      if (!/[\p{L}\p{N}]/u.test(limpo(visivel))) { erros.push('"' + visivel.slice(0, 40) + '": o rótulo à vista não tem letra nem número; campo sem rótulo à vista'); continue; }
      let lido;
      try { lido = nomeDe(c); } catch (e) { lido = null; }
      if (typeof lido !== 'string') { erros.push('"' + visivel.slice(0, 40) + '": não deu para calcular o nome lido do campo'); continue; }
      if (!limpo(lido).includes(limpo(visivel))) erros.push('"' + visivel.slice(0, 40) + '": o leitor diz "' + lido.slice(0, 40) + '", que não contém o rótulo à vista');
    }
    for (const l of rotulos.slice(0, MAX_CAMPOS_A60)) {
      if (escondido(l) || l.closest('[data-rotulo-ok]')) continue;
      if (!l.control && !(l.id && citados.has(l.id))) erros.push('rótulo "' + textoVisivel(l).slice(0, 40) + '" solto: não está ligado a nenhum campo (falta o for com o id do campo)');
    }
    if (campos.length > MAX_CAMPOS_A60 || rotulos.length > MAX_CAMPOS_A60) erros.push('Não conferido: a página tem mais de ' + MAX_CAMPOS_A60 + ' campos ou rótulos; só os ' + MAX_CAMPOS_A60 + ' primeiros de cada tipo foram conferidos');
    return erros;
  } catch (e) { return { erro: ERRO_CONF_A60 }; }
}
