(function (raiz, fabrica) {
  var L = fabrica();
  if (typeof module === "object" && module.exports) module.exports = L;
  else raiz.LimparTexto = L;
})(this, function () {
// Texto colado que chega limpo (regra 112, nota da fábrica do Repositório SoluFácil). Diferenças para o arquivo de regras: o acento separado só junta DEPOIS de tirar os invisíveis; o juntor de emoji (U+200D) fica
// depois do seletor e do tom de pele; U+061C sai e NEL, U+2028 e U+2029 contam como quebra; colar em campo de e-mail ou número (sem cursor) entra do jeito do navegador e é limpo depois; `valoresLimpos` não leva caixa desmarcada, campo desativado nem botão, e junta em lista os campos de mesmo nome ou com [].
// A mesma lista de invisíveis de src/armazenamento.js (a do banco), com uma só diferença: as quebras de linha e o tab (U+0009 a U+000D, U+0085, U+2028 e U+2029) não saem, viram quebra ou espaço mais abaixo;
// e o juntor de emoji (U+200D), o seletor de emoji (U+FE0F) e as letras-etiqueta da bandeira (U+E0020 a U+E007F) só saem quando não fazem parte de um emoji (tirarJuntorSolto).
const INVISIVEIS = /[\u0000-\u0008\u000E-\u001F\u007F-\u0084\u0086-\u009F\u00AD\u034F\u0600-\u0605\u061C\u06DD\u070F\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B\u200E\u200F\u202A-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0E\uFEFF\uFFA0\uFFF9-\uFFFC\u{E0000}-\u{E001F}\u{E0080}-\u{E01EF}\u{1D173}-\u{1D17A}\p{Surrogate}]/gu;
const ESPACOS = /[\u00A0\u1680\u2000-\u200A\u202F\u205F\u3000]/g;
const QUEBRAS = /\r\n?|[\u0085\u2028\u2029\u000B\u000C]/g;
const EMOJI = /\p{Extended_Pictographic}/u;
const COLA = /[\uFE0F\u{1F3FB}-\u{1F3FF}]/u;   // seletor de emoji e tom de pele: ficam entre o emoji e o juntor
const JUNTA_LETRAS = /[\p{Script=Devanagari}\p{Script=Bengali}\p{Script=Gujarati}\p{Script=Gurmukhi}\p{Script=Tamil}\p{Script=Telugu}\p{Script=Kannada}\p{Script=Malayalam}\p{Script=Arabic}]/u;   // escritas em que o juntor (U+200C e U+200D) faz parte da palavra (hindi, persa); no meio de letras latinas continua saindo
const ETIQUETA = /[\u{E0020}-\u{E007F}]/u;   // as letras escondidas da bandeira (Inglaterra, Escócia): só valem logo depois da bandeira preta

// O U+200D junta emoji (família, profissão, bandeira) e o U+FE0F pede o desenho de emoji: só ficam quando estão num emoji. A letra-etiqueta só fica na bandeira (🏴 + etiquetas).
function tirarJuntorSolto(s) {
  const c = [...s];
  return c.filter((ch, i) => {
    if (ch === '\uFE0F') return i > 0 && (EMOJI.test(c[i - 1]) || /^[0-9#*]$/.test(c[i - 1]));
    if (ETIQUETA.test(ch)) { let a = i - 1; while (a >= 0 && ETIQUETA.test(c[a])) a--; return a >= 0 && c[a] === '\u{1F3F4}'; }
    if (ch === '\u200C' || ch === '\u200D') { if (JUNTA_LETRAS.test(c[i - 1] ?? '') && JUNTA_LETRAS.test(c[i + 1] ?? '')) return true; }
    if (ch !== '\u200D') return ch !== '\u200C';
    let a = i - 1; while (a >= 0 && COLA.test(c[a])) a--;
    return a >= 0 && EMOJI.test(c[a]) && EMOJI.test(c[i + 1] ?? '');
  }).join('');
}

// umaLinha: nome, e-mail, telefone, código. Senão (observação), mantém as quebras de linha.
function limparTexto(texto, { umaLinha = true } = {}) {
  let s = tirarJuntorSolto(String(texto ?? '').replace(INVISIVEIS, '').replace(ESPACOS, ' ')).normalize('NFC');
  s = s.replace(QUEBRAS, '\n').replace(/\t/g, ' ');
  if (umaLinha) return s.replace(/\n/g, ' ').replace(/ {2,}/g, ' ').trim();
  return s.split('\n').map((l) => l.replace(/(\S) {2,}/g, '$1 ').trimEnd()).join('\n')   // o recuo do começo fica
    .replace(/\n{3,}/g, '\n\n').trim();
}

// Na tela: limpa ao colar (o texto já entra certo, no lugar do cursor) e de novo antes de salvar,
// porque ditado, preenchimento automático e teclado do celular também trazem esses caracteres.
// Senha nunca passa por aqui: ela é exatamente o que a pessoa digitou.
function limparAoColar(campo) {
  if (campo.type === 'password' || campo.dataset?.semLimpeza != null) return;
  const umaLinha = campo.tagName !== 'TEXTAREA';
  campo.addEventListener('paste', (e) => {
    if (campo.readOnly || campo.disabled) return;                  // o navegador não deixa colar aqui: nada a limpar
    const colado = e.clipboardData?.getData('text/plain');
    if (colado == null || campo.selectionStart == null) return;   // e-mail e número não têm cursor: o `input` abaixo limpa depois
    const limpo = limparTexto(colado, { umaLinha });
    if (limpo === colado) return;
    e.preventDefault();
    const cabe = campo.maxLength > 0 ? Math.max(0, campo.maxLength - (campo.value.length - (campo.selectionEnd - campo.selectionStart))) : Infinity;   // maxlength conta como o navegador conta (unidades UTF-16)
    let entra = limpo.slice(0, cabe); if (entra.length < limpo.length && /[\uD800-\uDBFF]$/.test(entra)) entra = entra.slice(0, -1);
    campo.setRangeText(entra, campo.selectionStart, campo.selectionEnd, 'end');
    campo.dispatchEvent(new Event('input', { bubbles: true }));
  });
  campo.addEventListener('input', (e) => {
    if (campo.selectionStart != null || e.inputType !== 'insertFromPaste') return;
    const limpo = limparTexto(campo.value, { umaLinha });
    if (limpo !== campo.value) campo.value = limpo;
  });
}

// Quantas letras (code points) tem o texto depois de limpo. É a conta do contador da tela (src/limite.js) e da validação de gravação (src/armazenamento.js): a mesma, para os dois dizerem sim ou não juntos.
// Conta code points, não grafemas: é o que o `char_length` do Postgres conta num CHECK de banco, e a tela nunca pode aceitar o que o banco recusa.
const contar = (texto, { umaLinha = true } = {}) => [...limparTexto(texto, { umaLinha })].length;   // umaLinha: false nos campos de várias linhas (a gravação os limpa assim)

function valoresLimpos(form) {
  const dados = {};
  for (const c of form.elements) {
    if (!c.name || c.disabled || ['password', 'file', 'button', 'submit', 'reset', 'image', 'fieldset', 'output'].includes(c.type)) continue;
    if ((c.type === 'checkbox' || c.type === 'radio') && !c.checked) continue;
    const v = c.dataset?.semLimpeza != null ? c.value : limparTexto(c.value, { umaLinha: c.tagName !== 'TEXTAREA' });
    if (c.name in dados) dados[c.name] = [].concat(dados[c.name], v);
    else dados[c.name] = c.name.endsWith('[]') ? [v] : v;
  }
  return dados;
}
  return { limparTexto, tirarJuntorSolto, contar, limparAoColar, valoresLimpos };
});
