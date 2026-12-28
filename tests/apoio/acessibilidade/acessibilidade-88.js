// O Enter num campo faz o que o botão principal diz (acessibilidade 88). Onde a descrição da regra e esta nota divergem, vale a nota: `botaoPadraoA88`, `arrumarBotoesDoFormularioA88` e `conferirEnterDosFormulariosA88` seguem a regra, mas o código do arquivo de regras falhava em quatro pontos, medidos num Chromium: (1) `type` escrito errado (`type="foo"`, `type="botao"`, ` submit`) vira "enviar" no navegador e não era acusado nem corrigido, a não ser que o nome do botão fosse "Cancelar", "Mostrar" e parecidos; (2) conferir passando o próprio `<form>` devolvia lista vazia, em silêncio (só procurava formulários DENTRO da raiz); (3) `null` ou um elemento que não é formulário subia com `TypeError` nas três funções; (4) sem limite: uma tela com mais de 500 formulários não é lida (agora avisa "Não conferido"). Limites: o nome do botão é lido de `aria-label`, do texto ou do `value`; nome em outra língua cai na regra de `data-principal`; só vê o que está no documento (formulário em iframe ou em shadow DOM fica de fora). Ainda não provado: a tecla "Ir" ou "Enviar" do teclado do celular (iPhone e Android), leitor de tela. Depois do ataque da leva 19: (1) `botaoPadrao` e `arrumarBotoes` leem também o formulário que ainda não foi posto na página (`document.createElement("form")`); (2) botão de enviar dentro de `<fieldset disabled>` é acusado como desativado. Limites que seguem: a lista de nomes ruins para o botão que o Enter aperta é curta e começa pela primeira palavra (“✕ Cancelar”, “Descartar”, “Desfazer”, “Editar”, “Ocultar”, “Anterior” passam); formulário em shadow DOM não é visto; o botão único `<button>Salvar</button>` sem `type` é acusado de propósito (a regra pede o `type` escrito).
const ERRO_A88 = 'Não deu para conferir: passe o formulário (ou a página que o contém).';
const MAX_FORMS_A88 = 500;
const BLOQUEIA_ENTER_A88 = /^(text|search|url|tel|email|password|date|month|week|time|datetime-local|number)$/;
const ACAO_RUIM_A88 = /^(cancelar|voltar|excluir|apagar|remover|limpar|fechar|sair|mostrar|adicionar)\b/i;
const TIPOS_BOTAO_A88 = ['submit', 'button', 'reset'];
const semAcentoA88 = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const ehFormA88 = (f) => !!f && f.nodeType === 1 && f.tagName === 'FORM' && !!f.ownerDocument;
function ehDeEnviarA88(el) {
  if (el.tagName === 'BUTTON') return el.type === 'submit';
  return el.tagName === 'INPUT' && (el.type === 'submit' || el.type === 'image');
}
const nomeA88 = (el) => (el.getAttribute('aria-label') || el.textContent || el.value || el.alt || '').replace(/\s+/g, ' ').trim().slice(0, 80);
const tipoRuimA88 = (el) => el.tagName === 'BUTTON' && el.hasAttribute('type') && !TIPOS_BOTAO_A88.includes(el.getAttribute('type').toLowerCase());
// botões e campos de cada formulário, na ordem do HTML, até os de fora com form="id"
function porFormA88(doc) {
  const m = new Map();
  for (const el of doc.querySelectorAll('button, input')) { if (!el.form) continue; if (!m.has(el.form)) m.set(el.form, []); m.get(el.form).push(el); }
  return m;
}
const doFormA88 = (form) => (form.isConnected ? porFormA88(form.ownerDocument).get(form) : [...form.elements].filter((el) => el.matches('button, input'))) || [];   // formulário ainda fora da página: os controles dele
function botaoPadraoA88(form) {
  try {
    if (!ehFormA88(form)) return { erro: ERRO_A88 };
    return doFormA88(form).find(ehDeEnviarA88) || null;
  } catch (e) { return { erro: ERRO_A88 }; }
}
// O [data-principal] vira o de enviar; todo botão sem type ou com type errado vira type="button". Devolve os botões mudados.
function arrumarBotoesDoFormularioA88(form) {
  try {
    if (!ehFormA88(form)) return { erro: ERRO_A88 };
    const els = doFormA88(form), principal = els.find((el) => el.hasAttribute('data-principal') && el.tagName === 'BUTTON');
    if (principal) principal.setAttribute('type', 'submit');
    const temEnviar = els.some((el) => el.hasAttribute('type') && !tipoRuimA88(el) && ehDeEnviarA88(el));
    if (!temEnviar) return [];
    const mudados = els.filter((el) => el.tagName === 'BUTTON' && (!el.hasAttribute('type') || tipoRuimA88(el)));
    for (const b of mudados) b.setAttribute('type', 'button');
    return mudados;
  } catch (e) { return { erro: ERRO_A88 }; }
}
function conferirEnterDosFormulariosA88(raiz) {
  try {
    if (!raiz || raiz.nodeType !== 1 || !raiz.ownerDocument || typeof raiz.querySelectorAll !== 'function') return { erro: ERRO_A88 };
    const forms = (raiz.tagName === 'FORM' ? [raiz] : []).concat([...raiz.querySelectorAll('form')]);
    if (forms.length > MAX_FORMS_A88) return ['Não conferido: a tela tem mais de ' + MAX_FORMS_A88 + ' formulários; confira por partes'];
    const todos = porFormA88(raiz.ownerDocument), erros = [];
    for (const form of forms) {
      const nome = 'form#' + (form.id || form.getAttribute('name') || form.getAttribute('aria-label') || '?'), els = todos.get(form) || [];
      for (const b of els.filter((el) => el.tagName === 'BUTTON' && !el.hasAttribute('type'))) erros.push(nome + ': o botão "' + nomeA88(b) + '" não tem type e conta como enviar; ponha type="button" ou type="submit"');
      for (const b of els.filter(tipoRuimA88)) erros.push(nome + ': o botão "' + nomeA88(b) + '" tem type="' + String(b.getAttribute('type')).slice(0, 20) + '", que o navegador lê como enviar; ponha type="button" ou type="submit"');
      const padrao = els.find(ehDeEnviarA88), campos = els.filter((el) => el.tagName === 'INPUT' && BLOQUEIA_ENTER_A88.test(el.type));
      if (!padrao) { if (campos.length > 1) erros.push(nome + ': sem botão de enviar, o Enter não faz nada; o Salvar tem de ser type="submit"'); continue; }
      const principal = els.find((el) => el.hasAttribute('data-principal')), nomePadrao = nomeA88(padrao);
      if (principal && principal !== padrao) erros.push(nome + ': o Enter aperta "' + nomePadrao + '", não "' + nomeA88(principal) + '"');
      else if (!principal && ACAO_RUIM_A88.test(semAcentoA88(nomePadrao))) erros.push(nome + ': o Enter aperta "' + nomePadrao + '"; esse botão tem de ser type="button"');
      if (padrao.disabled || padrao.closest('fieldset[disabled]')) erros.push(nome + ': "' + nomePadrao + '" está com disabled e o Enter não faz nada; use a trava da regra 47');
    }
    return erros;
  } catch (e) { return { erro: ERRO_A88 }; }
}
