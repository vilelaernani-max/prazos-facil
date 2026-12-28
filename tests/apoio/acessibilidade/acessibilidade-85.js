// Erro que vem do servidor aparece no campo certo, em português (acessibilidade 85). Diferenças para o código do arquivo de regras: (1) `form.elements.namedItem('plano')` num grupo de rádio devolve uma lista, e `campo.after`
// dava erro (a tela travava no erro do servidor): vale a primeira opção; (2) o campo escondido (aba fechada, passo que não aparece) passava na conta do campo: a mensagem ficava onde ninguém vê e o foco não ia a lugar nenhum;
// agora, campo que não está à vista vai para a caixa geral, como a regra diz; (3) o formulário sem `[data-erro-geral]` perdia o erro calado (só o CI avisava): a caixa é criada no topo, com `role="alert"`; (4) o CSS usava `--erro` com cor de reserva clara (#b3261e): no tema escuro a mensagem ficava abaixo de 4,5:1; agora `--bad`.
// O que o arquivo já fazia (ler o código e o nome da regra do banco, a mensagem no campo com `aria-describedby`, `aria-invalid`, foco e rolagem, manter o que foi digitado, sair só quando o valor muda, "sem conexão",
// nunca o texto técnico, e a conferência do mapa) fica igual. Mais: (5) o mesmo erro duas vezes seguidas (a pessoa aperta Enter de novo) trocava o texto da caixa geral num só ciclo e o leitor de tela não via mudança, e a caixa criada
// já com o texto também não era lida: o texto volta depois de 50 ms (como na acessibilidade 3) quando é igual ao que estava ou quando a caixa acaba de nascer; (6) Enter no campo que já tinha o foco: o foco não se move, a mensagem fica só
// no `aria-describedby` e o leitor não diz nada: agora uma região escondida (`[data-erro-falado]`) diz a mensagem.
const SEM_REDE = 'Sem conexão. O que você digitou está guardado; tente de novo quando a internet voltar.';
const TECNICO = /\b(duplicate|violates|constraint|null value|relation|column|key|PGRST|JWT|undefined|error)\b/i;

function chaveDoErro(erro) {
  const m = String(erro?.message ?? '');
  if (/failed to fetch|networkerror|load failed/i.test(m)) return '_sem_rede';   // erro de código não vira "sem internet"
  if (['23505', '23514', '23503'].includes(erro?.code)) return (m.match(/constraint "([^"]+)"/) || [])[1];   // sem o nome: cai no _geral
  if (erro?.code === '23502') return (m.match(/column "([^"]+)"/) || [])[1];
  return erro?.code ?? '_geral';                         // erros do login do Supabase já vêm com code (weak_password)
}

function limparErroDoServidor(campo) {
  const id = campo.dataset.erroServidor; if (!id) return;
  campo.ownerDocument.getElementById(id)?.remove();
  const resto = (campo.getAttribute('aria-describedby') || '').split(/\s+/).filter(i => i && i !== id);
  if (resto.length) campo.setAttribute('aria-describedby', resto.join(' ')); else campo.removeAttribute('aria-describedby');
  campo.setAttribute('aria-invalid', 'false');
  delete campo.dataset.erroServidor; delete campo.dataset.recusado;
}

const aVista = (el) => !el.closest('[hidden], [inert]') && el.checkVisibility?.() !== false;

function dizerDepois(el, texto) {                        // limpa e escreve 50 ms depois: o mesmo aviso duas vezes é lido duas vezes
  clearTimeout(el._dizer); el.textContent = '';
  el._dizer = setTimeout(() => { el.textContent = texto; }, 50);
}

function mostrarErroDoServidor(form, erro, mapa = {}) {
  const doc = form.ownerDocument;
  for (const c of form.querySelectorAll('[data-erro-servidor]')) limparErroDoServidor(c);
  let geral = form.querySelector('[data-erro-geral]');
  const nasceu = !geral;
  if (nasceu) { geral = doc.createElement('div'); geral.setAttribute('data-erro-geral', ''); geral.setAttribute('role', 'alert'); form.prepend(geral); }
  const anterior = geral.textContent;
  clearTimeout(geral._dizer); geral.textContent = '';
  const chave = chaveDoErro(erro), entrada = mapa[chave];
  const achado = Array.isArray(entrada) ? form.elements.namedItem(entrada[0]) : null;
  const campo = achado && achado.length !== undefined && !achado.tagName ? achado[0] : achado;      // grupo de rádio: a primeira opção
  if (campo && !campo.disabled && campo.type !== 'hidden' && aVista(campo)) {
    const msg = doc.createElement('p'); msg.className = 'erro-campo';
    msg.id = `${campo.id || campo.name}-erro-servidor`; msg.textContent = entrada[1];
    campo.after(msg);
    campo.setAttribute('aria-describedby', [campo.getAttribute('aria-describedby'), msg.id].filter(Boolean).join(' '));
    campo.setAttribute('aria-invalid', 'true');
    campo.dataset.erroServidor = msg.id; campo.dataset.recusado = campo.value;   // sai quando ela mudar o valor
    const jaTinhaFoco = doc.activeElement === campo;
    campo.focus(); campo.scrollIntoView?.({ block: 'center' });
    if (jaTinhaFoco) {                                 // o foco não se move: a mensagem só estava no aria-describedby, e o leitor não diria nada
      let falado = form.querySelector('[data-erro-falado]');
      if (!falado) { falado = doc.createElement('div'); falado.setAttribute('data-erro-falado', ''); falado.setAttribute('role', 'status'); form.append(falado); }
      dizerDepois(falado, entrada[1]);
    }
    return { campo: entrada[0] };
  }
  const texto = chave === '_sem_rede' ? (mapa._sem_rede ?? SEM_REDE)
    : typeof entrada === 'string' ? entrada
    : (mapa._geral ?? 'Não deu para salvar agora. O que você digitou está guardado; tente de novo.');
  if (nasceu || anterior === texto) dizerDepois(geral, texto); else geral.textContent = texto;
  geral.tabIndex = -1; geral.focus(); geral.scrollIntoView?.({ block: 'nearest' });
  return { geral: texto };
}

function ligarErrosDoServidor(form) {                    // uma vez por formulário
  form.addEventListener('input', e => {
    const c = e.target; if (c.dataset?.erroServidor && c.value !== c.dataset.recusado) limparErroDoServidor(c);
  });
}

function conferirMapaDeErros(form, mapa) {
  const erros = [];
  for (const [chave, v] of Object.entries(mapa)) {
    const texto = Array.isArray(v) ? v[1] : v;
    if (Array.isArray(v) && !form.elements.namedItem(v[0])) erros.push(`${chave}: o formulário não tem o campo "${v[0]}"`);
    if (!texto || TECNICO.test(texto)) erros.push(`${chave}: o texto "${texto ?? ''}" não é para a pessoa; diga o que houve e como acertar`);
  }
  if (!form.querySelector('[data-erro-geral]')) erros.push('formulário sem [data-erro-geral] no topo para o erro que não é de um campo');
  return erros;
}
