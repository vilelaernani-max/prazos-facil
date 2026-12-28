// Formulário em uma coluna (design 11). Onde a descrição da regra e esta nota divergem, vale a nota: o CSS do arquivo de regras põe a linha do par em `grid-template-columns: 1fr 8ch`, mas o campo de dentro (`.campo input`) não tem `width: 100%` nem `min-width: 0`: o campo do Número leva a largura de um campo comum (cerca de 200 px) e não cabe na coluna de `8ch`, então ele passa por cima do vizinho e da borda da tela (medido num Chromium de 320 px: o campo Número termina a 453 px numa tela de 320, com rolagem de lado). O `.campo-curto input { max-width: 12ch }` também só segura o CEP se o campo ocupa a coluna. Como a regra é de decisão, a nota traz `conferirFormularioD11(doc, { juntos })`: mede no navegador o que a regra manda: o rótulo fica em cima do campo e à vista (não só o texto de exemplo); campos que se sobrepõem ou saem do formulário; mais de dois campos na mesma linha, ou dois que não andam juntos (por padrão andam juntos cidade e estado, data e hora, rua e número, DDD e telefone, nome e sobrenome; a lista é da tela, `juntos: [["cidade","estado"]]` troca); e formulário de mais de 3 campos sem grupos com título (`fieldset` e `legend`). O CSS (`design-11.css`, só dentro de `.form-d11`) põe `min-width: 0` e `width: 100%` nos campos e deixa a linha do par numa coluna só abaixo de 360 px. Limites conhecidos: o rótulo que envolve o campo (`<label>Nome<input></label>`) é acusado de não ficar em cima do campo, e dois pares com nomes parecidos na mesma linha ("Sobrenome" e "Sobrenome da mãe") passam por andarem juntos; a largura do campo ("CEP curto, nome longo") não é conferida, só o CSS dela; o campo de dentro de um componente que o navegador não expõe (shadow DOM) não é visto; 500 campos por formulário.
const ERRO_DOC_D11 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_JUNTOS_D11 = 'Os campos que andam juntos precisam ser uma lista de pares de nomes: [["cidade", "estado"]].';
const JUNTOS_D11 = [['cidade', 'estado'], ['cidade', 'uf'], ['data', 'hora'], ['rua', 'numero'], ['rua', 'número'], ['ddd', 'telefone'], ['ddd', 'celular'], ['nome', 'sobrenome']];
const MAX_D11 = 500;
const docOkD11 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelectorAll === 'function';
const vistoD11 = (el) => { try { const r = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true }) && r.width > 0 && r.height > 0; } catch (e) { return false; } };
const semAcentoD11 = (t) => String(t).normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const chaveD11 = (el) => semAcentoD11((el.id || '') + ' ' + (el.name || '') + ' ' + (el.getAttribute('autocomplete') || '') + ' ' + (el.labels && el.labels[0] ? el.labels[0].textContent : ''));
const nomeD11 = (el) => ((el.labels && el.labels[0] ? el.labels[0].textContent : '') || el.getAttribute('aria-label') || el.getAttribute('placeholder') || el.id || el.name || el.tagName).replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 30);

// opcoes: { juntos: [[a, b], ...] }. Devolve a lista de achados ou { erro }.
function conferirFormularioD11(doc, opcoes) {
  try {
    if (!docOkD11(doc)) return { erro: ERRO_DOC_D11 };
    let juntos = JUNTOS_D11;
    if (opcoes !== undefined) {
      if (opcoes === null || typeof opcoes !== 'object') return { erro: ERRO_JUNTOS_D11 };
      if (opcoes.juntos !== undefined) {
        const j = opcoes.juntos;
        if (!Array.isArray(j) || j.length > 50 || j.some((p) => !Array.isArray(p) || p.length !== 2 || p.some((x) => typeof x !== 'string' || !x.trim() || x.length > 40))) return { erro: ERRO_JUNTOS_D11 };
        juntos = j.map((p) => p.map(semAcentoD11));
      }
    }
    const achados = [], vw = doc.defaultView.innerWidth;
    for (const form of [...doc.querySelectorAll('form')].filter(vistoD11).slice(0, 20)) {
      const campos = [...form.querySelectorAll('input, select, textarea')].filter((c) => !/^(hidden|submit|button|reset|checkbox|radio)$/.test(c.type) && vistoD11(c));
      if (campos.length > MAX_D11) { achados.push('conferidos só os primeiros ' + MAX_D11 + ' campos'); campos.length = MAX_D11; }
      const f = form.getBoundingClientRect();
      for (const c of campos) {
        const r = c.getBoundingClientRect();
        if (!c.labels || !c.labels.length || ![...c.labels].some((l) => l.textContent.trim() && vistoD11(l))) achados.push('O campo "' + nomeD11(c) + '" não tem rótulo à vista: o texto de exemplo some quando a pessoa digita.');
        else { const l = [...c.labels].find((x) => vistoD11(x)).getBoundingClientRect(); if (l.bottom > r.top + 2 || l.top > r.top) achados.push('O rótulo de "' + nomeD11(c) + '" não fica em cima do campo: o rótulo vai em cima, sempre à vista.'); }
        if (r.right > vw + 0.5 || r.left < -0.5) achados.push('O campo "' + nomeD11(c) + '" passa da largura (' + Math.round(r.right) + ' px numa tela de ' + vw + ' px): o formulário fica com rolagem de lado.');
        else if (r.right > f.right + 1) achados.push('O campo "' + nomeD11(c) + '" sai do formulário (termina em ' + Math.round(r.right) + ' px e o formulário em ' + Math.round(f.right) + ' px).');
      }
      for (let i = 0; i < campos.length; i++) for (let k = i + 1; k < campos.length; k++) {
        const a = campos[i].getBoundingClientRect(), b = campos[k].getBoundingClientRect();
        if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1) achados.push('Os campos "' + nomeD11(campos[i]) + '" e "' + nomeD11(campos[k]) + '" se sobrepõem.');
      }
      const linhas = [];
      const mesmaLinha = (a, b) => Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5 * Math.min(a.height, b.height);
      for (const c of campos) { const r = c.getBoundingClientRect(), l = linhas.find((x) => x.campos.some((o) => mesmaLinha(o.getBoundingClientRect(), r))); if (l) l.campos.push(c); else linhas.push({ campos: [c] }); }
      for (const l of linhas) {
        if (l.campos.length < 2) continue;
        const nomes = l.campos.map(nomeD11).map((n) => '"' + n + '"').join(', ');
        if (l.campos.length > 2) achados.push('Três campos ou mais na mesma linha (' + nomes + '): o olho desce reto, campo por campo.');
        else {
          const chaves = l.campos.map(chaveD11);
          if (!juntos.some(([x, y]) => (chaves[0].includes(x) && chaves[1].includes(y)) || (chaves[0].includes(y) && chaves[1].includes(x)))) achados.push('Os campos ' + nomes + ' dividem a linha, mas não andam juntos: só cidade e estado, data e hora e pares assim dividem a linha.');
        }
      }
      if (campos.length > 3 && !form.querySelector('fieldset legend')) achados.push('O formulário tem ' + campos.length + ' campos e nenhum grupo com título: junte os campos relacionados num grupo (fieldset e legend).');
    }
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D11 }; }
}
