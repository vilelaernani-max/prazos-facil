// Campo que recusa uma tecla diz o que recusou (acessibilidade 86). Diferenças para o código do arquivo de regras: (1) `aceita` com a marca `g` (`/[0-9]/g`, como todo mundo escreve) guarda estado no `test`: o campo
// aceitava e recusava o mesmo dígito de forma alternada; agora a marca sai; (2) o espaço duro e os caracteres invisíveis de um número colado (o "(11) 99876‑5432" do WhatsApp) saíam com o aviso `" " não entra`, com a
// citação em volta de um caractere que não se vê: agora o aviso diz "espaço" para qualquer espaço e "caractere invisível" para os que não têm forma; (3) campo sem `id` dividia o mesmo aviso `-recusa` com os outros: agora
// ganha um `id`; (4) durante a digitação por teclado de sugestões (Android, `isComposing`) o campo era reescrito no meio da composição e o teclado travava: a conta espera o fim da composição; (5) o CSS usava `--atencao`
// com a cor de reserva #8a5a00, que no tema escuro fica com 2:1: agora `--warn` (acessibilidade-86.css); (6) a conferência de CI só aceita aviso que está à vista. O que o arquivo já fazia (filtrar ao digitar, colar e ao
// abrir com o campo preenchido, o cursor depois do que valeu, `role="status"`, o aviso que fica até a próxima tecla que vale) é igual. Mais: (7) `setSelectionRange` lança erro em campo `type="email"` e `type="number"`, e o erro cortava a função antes do aviso (aviso vazio): agora a posição do cursor é tentada e, se o campo não a aceita, fica como está;
// (8) dígitos de largura total (`１２３`) e árabe-índicos (`١٢٣`) eram recusados como "não números": agora passam por NFKC e os dígitos árabe-índicos viram os comuns antes da conta.
const INVISIVEL_86 = /[\u0000-\u001F\u007F-\u009F\u00AD\u034F\u0600-\u0605\u061C\u06DD\u070F\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF9-\uFFFC\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}\u{1D173}-\u{1D17A}]/u;
let contadorRecusa = 0;
function filtrarCampo(campo, { aceita = /[0-9]/, oQue = 'números' } = {}) {
  const doc = campo.ownerDocument;
  if (!campo.id) campo.id = `campo-recusa-${++contadorRecusa}`;
  let aviso = doc.getElementById(`${campo.id}-recusa`);
  if (!aviso) {
    aviso = doc.createElement('p'); aviso.id = `${campo.id}-recusa`; aviso.className = 'aviso-recusa';
    aviso.setAttribute('role', 'status');
    campo.after(aviso);
  }
  const ligados = (campo.getAttribute('aria-describedby') || '').split(/\s+/).filter(Boolean);
  if (!ligados.includes(aviso.id)) campo.setAttribute('aria-describedby', [...ligados, aviso.id].join(' '));
  const regra = new RegExp(aceita.source, aceita.flags.replace(/[gy]/g, ''));
  const vale = ch => regra.test(ch);
  const nome = ch => /\s/.test(ch) || ch === '\u0085' ? 'espaço' : INVISIVEL_86.test(ch) ? 'caractere invisível' : `"${ch}"`;
  const comuns = s => s.normalize('NFKC').replace(/[\u0660-\u0669\u06F0-\u06F9]/g, d => String.fromCharCode(48 + (d.charCodeAt(0) & 15)));   // largura total e árabe-índicos viram os dígitos comuns
  const limpar = () => {
    const bruto = campo.value, pos = campo.selectionStart ?? bruto.length;
    const v = comuns(bruto), fora = [...v].filter(ch => !vale(ch)), limpo = [...v].filter(vale).join('');
    if (limpo !== bruto) {
      const antes = [...comuns(bruto.slice(0, pos))].filter(vale).length;   // o cursor fica depois do que valeu
      campo.value = limpo;
      if (doc.activeElement === campo) try { campo.setSelectionRange(antes, antes); } catch { /* email e number não aceitam */ }
    }
    if (!fora.length) { aviso.textContent = ''; return; }
    const ch = nome(fora[0]);
    aviso.textContent = fora.length === 1 ? `${ch} não entra: este campo aceita só ${oQue}.`
      : `Tiramos ${fora.length} caracteres que não são ${oQue}.`;
  };
  campo.addEventListener('input', e => { if (!e.isComposing) limpar(); });
  campo.addEventListener('compositionend', limpar);
  limpar();                                                           // o que veio preenchido também é conferido
  return aviso;
}

function conferirFiltrosCalados(raiz) {
  const doc = raiz.ownerDocument || raiz, win = doc.defaultView, erros = [];
  const campos = raiz.querySelectorAll('input:not([type]), input[type=text], input[type=tel], input[type=search], textarea');
  for (const c of campos) {
    if (c.disabled || c.readOnly || c.closest('[hidden]')) continue;
    const antes = c.value;
    c.value = antes + 'q'; c.dispatchEvent(new win.Event('input', { bubbles: true }));
    const engoliu = !c.value.toLowerCase().includes('q');
    const avisos = (c.getAttribute('aria-describedby') || '').split(/\s+/).map(i => doc.getElementById(i))
      .filter(a => a && !a.hidden && a.textContent.trim() && a.checkVisibility?.() !== false);
    if (engoliu && !avisos.length) erros.push(`${c.tagName.toLowerCase()}#${c.id || c.name}: apagou a letra sem avisar; use filtrarCampo`);
    c.value = antes; c.dispatchEvent(new win.Event('input', { bubbles: true }));
  }
  return erros;
}
