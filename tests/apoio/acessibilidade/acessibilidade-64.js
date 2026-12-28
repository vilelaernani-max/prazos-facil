// Nada de "repita o e-mail": o app mostra o que foi digitado para conferir, e colar sempre funciona (acessibilidade 64). Diferenças para o código do arquivo de regras: (1) o que aparecia em "Vamos usar: ..." era o valor
// como veio: um e-mail colado com espaço duro ou caractere invisível parecia certo na tela e seguia errado para o servidor; agora, ao sair do campo, o valor é limpo (NFC, espaços unicode viram espaço, invisíveis saem, pontas
// aparadas) e o que se mostra é o que será enviado; (2) chamar `mostrarParaConferir` de novo no mesmo campo (a tela redesenhada) criava um segundo parágrafo e repetia o `aria-describedby`: agora devolve o que já existe,
// com a frase nova; (3) o `U+FEFF` (marca de ordem de bytes), que o JavaScript conta como espaço, virava espaço no meio do e-mail em vez de sair; (4) ao limpar, o campo era reescrito sem avisar quem escuta `input` (o formulário seguia com o valor sujo): agora o `input` é disparado;
// (5) letras de largura total (`ａｎａ@x.com`) e outras formas de compatibilidade passam por NFKC; (6) campo de senha não é tocado nem mostrado: a função devolve `null`. A lista de invisíveis é a de src/armazenamento.js. O CSS e a conferência de CI são os do arquivo.
// Uso: `mostrarParaConferir(form.elements.email, { frase: v => `Vamos mandar o recibo para: ${v}` })`.
const INVISIVEL_64 = /[\u0000-\u001F\u007F-\u009F\u00AD\u034F\u0600-\u0605\u061C\u06DD\u070F\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF9-\uFFFC\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}\u{1D173}-\u{1D17A}]/gu;
const valorLimpo = (t) => String(t ?? '').normalize('NFKC').replace(/\uFEFF/g, '').replace(/[\s\u0085]+/g, ' ').replace(INVISIVEL_64, '').trim();
const conferes = new WeakMap();
let contadorConfere = 0;
function mostrarParaConferir(campo, { frase = v => `Vamos usar: ${v}` } = {}) {
  const doc = campo.ownerDocument;
  if (campo.type === 'password') { console.warn('mostrarParaConferir: não use em campo de senha'); return null; }
  const antigo = conferes.get(campo);
  if (antigo) { antigo.frase = frase; antigo.atualizar(); return antigo; }
  if (!campo.id) campo.id = `campo-confere-${++contadorConfere}`;
  const p = doc.createElement('p'); p.className = 'confere'; p.id = `${campo.id}-confere`;
  (campo.closest('.campo') || campo).after(p);
  const ligados = (campo.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  campo.setAttribute('aria-describedby', [...ligados, p.id].join(' '));
  const esta = { frase };
  const atualizar = () => {
    const v = valorLimpo(campo.value);
    p.hidden = !v || !campo.checkValidity();              // com erro, quem fala é a mensagem da regra 40
    p.textContent = p.hidden ? '' : esta.frase(v);
  };
  campo.addEventListener('blur', () => { const v = valorLimpo(campo.value); if (v !== campo.value) { campo.value = v; campo.dispatchEvent(new Event('input', { bubbles: true })); } atualizar(); });   // aparece ao sair do campo, não a cada letra
  campo.addEventListener('input', () => { if (!p.hidden) atualizar(); });   // e acompanha a correção
  esta.atualizar = atualizar; conferes.set(campo, esta);
  atualizar();
  return esta;
}

// No CI: campo que pede para repetir o que já foi digitado, dois campos com o mesmo autocomplete
// no mesmo formulário e campo que bloqueia colar (a senha repetida é da login-e-senha)
const PEDE_REPETIR = /(?:^|[^\p{L}])(?:confirm(?:e|ar|ação|acao)|repita|repetir|digite\s+(?:de\s+)?novo|novamente)(?![\p{L}])/iu;
const DADO_REPETIDO = /(?:^|[^\p{L}])(?:e-?mail|cpf|cnpj|telefone|celular|whats\s?app|conta|chave\s+pix|placa)(?![\p{L}])/iu;
function conferirCamposRepetidos(doc) {
  const win = doc.defaultView, erros = [];
  const escondido = el => { for (let p = el; p && p !== doc.body; p = p.parentElement)
    if (p.hidden || win.getComputedStyle(p).display === 'none') return true; return false; };
  const rotulo = c => (c.labels?.[0]?.textContent || c.getAttribute('aria-label') || c.placeholder || c.name || '').replace(/\s+/g, ' ').trim();
  for (const form of [...doc.querySelectorAll('form'), doc.body]) {          // molde 0.5.0: o campo fora de <form> também (o corpo é o grupo dos que não têm form)
    const vistos = new Map();
    for (const c of form.querySelectorAll('input:not([type=hidden]):not([type=password]), textarea')) {
      if (form === doc.body && c.closest('form')) continue;
      if (c.disabled || escondido(c) || c.closest('[data-repetir-ok]')) continue;
      const r = rotulo(c);
      if (PEDE_REPETIR.test(r) && DADO_REPETIDO.test(r)) erros.push(`"${r}": pede para digitar de novo; mostre o que foi digitado para conferir`);
      const ac = (c.getAttribute('autocomplete') || '').trim().toLowerCase();
      if (ac && !['on', 'off'].includes(ac)) {
        if (vistos.has(ac)) erros.push(`"${r}": mesmo autocomplete "${ac}" de "${vistos.get(ac)}" no mesmo formulário`);
        else vistos.set(ac, r);
      }
    }
  }
  for (const c of doc.querySelectorAll('[onpaste], [ondrop]')) {
    if (escondido(c) || c.closest('[data-repetir-ok]')) continue;
    if (/return\s+false|preventDefault/.test((c.getAttribute('onpaste') || '') + (c.getAttribute('ondrop') || '')))
      erros.push(`"${rotulo(c) || c.tagName.toLowerCase()}": bloqueia colar`);
  }
  return erros;
}