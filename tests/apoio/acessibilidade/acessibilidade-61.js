// Formulário com vários erros mostra no topo o que falta, com um link que leva a cada campo (acessibilidade 61). Diferenças para o código do arquivo de regras: (1) a caixa tinha `aria-labelledby` mas nenhum papel, e o leitor
// de tela ignora o nome de um `div` sem papel: ao receber o foco ele não dizia "Falta corrigir 3 campos"; agora a caixa é `role="group"`; (2) com um erro só o campo ia ao foco sem `scrollIntoView` (o Chrome já o centra, o Safari o deixava colado embaixo, atrás da barra fixa; não dá para provar no Chrome, mas o custo é uma linha); (3) o CSS usava `--erro` e `--foco`, que o app não tem: a caixa ficava sem borda, o link sem cor de erro e o foco da caixa sem
// anel (acessibilidade-61.css usa `--bad` e `--accent`); (4) dois formulários sem `id` davam o mesmo `id` ao título do resumo, e o `aria-labelledby` de um lia o título do outro: agora o `id` do título tem um número próprio. O resto, a conta,
// os links, a aba e a sanfona que abrem, o grupo de rádio e a conferência de CI, é do arquivo.
// Uso, no envio: `const erros = validar(form); if (Object.keys(erros).length) { e.preventDefault(); marcarCampos(erros); resumoDosErros(form, erros); }`, onde `marcarCampos` é a da interface 6 sem o `focus()`.
let contadorResumo = 0;
function resumoDosErros(form, erros, { minimo = 2 } = {}) {
  const doc = form.ownerDocument;
  const itens = Object.entries(erros).map(([nome, mensagem]) => {
    const el = form.elements[nome];
    if (!el) throw new Error('resumoDosErros: o formulário não tem o campo ' + nome);
    const campo = el.length !== undefined && !el.tagName ? el[0] : el;     // grupo de rádio: o primeiro
    const grupo = campo.type === 'radio' || campo.type === 'checkbox' ? campo.closest('fieldset') : null;
    if (!campo.id) campo.id = `campo-${nome}`;
    return { campo, alvo: grupo || campo, mensagem };
  });
  let caixa = form.querySelector(':scope > .resumo-erros');
  if (itens.length < minimo) {                                            // um erro só: a interface 6 leva ao campo
    caixa?.remove();
    if (itens[0]) { itens[0].campo.scrollIntoView?.({ block: 'center' }); itens[0].campo.focus(); }
    return null;
  }
  if (!caixa) {
    caixa = doc.createElement('div'); caixa.className = 'resumo-erros'; caixa.tabIndex = -1; caixa.setAttribute('role', 'group');
    caixa.setAttribute('aria-labelledby', 'resumo-erros-titulo-' + (form.id || 'f' + ++contadorResumo));
    form.prepend(caixa);
  }
  const titulo = doc.createElement('h2'); titulo.id = caixa.getAttribute('aria-labelledby');
  titulo.textContent = `Falta corrigir ${itens.length} campos`;
  const lista = doc.createElement('ul');
  for (const { campo, alvo, mensagem } of itens) {
    const li = doc.createElement('li'), a = doc.createElement('a');
    a.href = '#' + campo.id; a.textContent = mensagem;
    a.addEventListener('click', e => { e.preventDefault(); irAteOCampo(campo); });   // sem trocar a rota do #
    if (alvo !== campo) a.dataset.grupo = '';
    li.append(a); lista.append(li);
  }
  caixa.replaceChildren(titulo, lista);
  caixa.scrollIntoView?.({ block: 'start' });
  caixa.focus();
  return caixa;
}

// Abre o que está fechado em volta do campo (sanfona, aba da regra 19) e põe o foco nele
function irAteOCampo(campo) {
  const doc = campo.ownerDocument;
  for (let p = campo.parentElement; p && p !== doc.body; p = p.parentElement) {
    if (p.tagName === 'DETAILS' && !p.open) p.open = true;
    if (p.getAttribute('role') === 'tabpanel' && p.hidden) doc.querySelector(`[role="tab"][aria-controls="${p.id}"]`)?.click();
  }
  campo.scrollIntoView?.({ block: 'center' });
  campo.focus();
}

// No CI (e no teste de ponta a ponta, depois de enviar vazio): resumo que aponta para campo
// que não existe ou que já está certo, título com a conta errada e formulário com 2+ erros sem resumo
function conferirResumosDeErros(doc) {
  const erros = [];
  for (const form of doc.querySelectorAll('form')) {
    const caixa = form.querySelector('.resumo-erros');
    const invalidos = [...form.querySelectorAll('[aria-invalid="true"]')].filter(c => !c.closest('[hidden]') || c.closest('[role="tabpanel"], details'));
    const nomeForm = form.getAttribute('aria-label') || form.id || 'formulário';
    if (!caixa) { if (invalidos.length >= 2) erros.push(`${nomeForm}: ${invalidos.length} campos com erro e nenhum resumo no topo`); continue; }
    const links = [...caixa.querySelectorAll('a[href^="#"]')];
    const conta = +(caixa.querySelector('h2, h3')?.textContent.match(/\d+/)?.[0] ?? NaN);
    if (conta !== links.length) erros.push(`${nomeForm}: o resumo diz ${conta || '?'} e lista ${links.length}`);
    if (caixa !== form.firstElementChild) erros.push(`${nomeForm}: o resumo não está no topo do formulário`);
    for (const a of links) {
      const alvo = doc.getElementById(a.getAttribute('href').slice(1));
      if (!alvo || !form.contains(alvo)) erros.push(`${nomeForm}: "${a.textContent}" leva a um campo que não existe`);
      else if (alvo.getAttribute('aria-invalid') !== 'true' && !alvo.closest('fieldset')?.querySelector('[aria-invalid="true"]'))
        erros.push(`${nomeForm}: "${a.textContent}" continua no resumo, mas o campo já está certo`);
    }
  }
  return erros;
}