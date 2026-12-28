// Campo obrigatório dito em palavras: a marcação e a conferência passam a dizer a mesma coisa (acessibilidade 21). Onde a descrição da regra e esta nota divergem, vale a nota: `marcarObrigatoriosA21` e `conferirObrigatoriosA21` seguem com o mesmo método, mas o código do arquivo de regras falhava em seis pontos (e o ataque da leva 19 achou mais cinco, no fim): (1) formulário em que TODOS os campos são obrigatórios não recebia marca nenhuma, e a própria conferência acusava "o rótulo não diz" de cada um (a marcação e a conferência discordavam; agora o formulário ganha a frase "Todos os campos são obrigatórios." e a conferência a aceita); (2) campo sem rótulo (só `placeholder`) era pulado pelos dois em silêncio (agora a marcação devolve a lista dos campos sem rótulo e a conferência acusa cada um); (3) página sem nenhum `<form>`, com os campos soltos, voltava "tudo certo" (agora conferem-se os campos do corpo da página); (4) `aria-required` sem o `required` não recebia a marca (agora vale); (5) um grupo de rádio obrigatório era acusado uma vez por opção, com o nome da opção ("M") em vez do nome do grupo (agora o grupo conta uma vez só e o nome vem da `legend`); (6) `null` ou objeto que não é formulário subia com `TypeError`. O `*` segue escondido do leitor de tela com `aria-hidden`. Depois do ataque da leva 19: (7) a legenda "Campos com * são obrigatórios." só vale como o texto inteiro de um elemento à vista (um "CPF obrigatório" num `small`, uma legenda escondida ou a frase trocada não a substituem), e `*` ou "(opcional)" com `display:none`, `visibility:hidden` ou `opacity:0` não contam; (8) formulário de UM campo só (busca, e-mail para receber o link) não recebe marca nenhuma, como manda a regra, e a conferência não cobra o "obrigatório" dele; (9) no modo "(opcional)", todo campo não obrigatório precisa dizer "(opcional)", não só um; (10) passar de 500 campos é dito (`naoMarcados` na marcação, linha "Não conferido" na conferência); (11) rádio com `aria-required` só na segunda opção conta o grupo como obrigatório. ATENÇÃO, efeito colateral que continua: `marcarObrigatorios` põe `noValidate` no formulário; sem a validação própria da interface 6, o navegador deixa de barrar campo `required` vazio e o formulário aceita o envio. Limites: só a primeira etiqueta (`label`) de cada campo é marcada; a frase de legenda é em português; no máximo 500 campos por formulário. Ainda não provado: o aviso de campo obrigatório no leitor de tela de verdade.
const ERRO_FORM_A21 = 'Não deu para marcar: passe um formulário (form).';
const ERRO_DOC_A21 = 'Não deu para conferir: passe a página (document) já montada.';
const MAX_CAMPOS_A21 = 500;
const IGNORADOS_A21 = ['hidden', 'submit', 'button', 'reset', 'image'];
const FRASE_ASTERISCO_A21 = 'Campos com * são obrigatórios.', FRASE_TODOS_A21 = 'Todos os campos são obrigatórios.';
const obrigatorioA21 = (c) => c.required || c.getAttribute('aria-required') === 'true';
// Um item por campo; rádio com o mesmo nome vira um item só, com o rótulo da legend do grupo.
function camposA21(raiz) {
  const itens = [], grupos = new Set();
  for (const c of [...raiz.querySelectorAll('input, select, textarea')].slice(0, MAX_CAMPOS_A21)) {
    if (IGNORADOS_A21.includes(c.type) || c.disabled) continue;
    if (c.type === 'radio' && c.name) { if (grupos.has(c.name)) { if (obrigatorioA21(c)) itens.find((i) => i.grupo === c.name).obrig = true; continue; } grupos.add(c.name); }
    const legenda = c.type === 'radio' && c.closest('fieldset') ? c.closest('fieldset').querySelector('legend') : null;
    const rotulo = legenda || (c.labels && c.labels[0]) || null;
    itens.push({ campo: c, rotulo, grupo: c.type === 'radio' ? c.name : null, obrig: obrigatorioA21(c) });
  }
  return itens;
}
const OPCOES_A21 = { checkVisibilityCSS: true, visibilityProperty: true, opacityProperty: true };
const aVistaA21 = (el) => !el || !el.isConnected || (!el.closest('[hidden]') && el.checkVisibility(OPCOES_A21));
// O texto que a pessoa vê: sem o que está com display none, visibility hidden ou opacity 0 (o aria-hidden não esconde de quem enxerga).
function textoVistoA21(el) {
  const andar = el.ownerDocument.createTreeWalker(el, 4); let t = '';
  for (let n; (n = andar.nextNode());) if (aVistaA21(n.parentElement)) t += n.data;
  return t;
}
// A frase de legenda só vale se for o texto inteiro de um elemento à vista (e não uma palavra solta num rótulo ou num aviso).
const comFraseA21 = (bloco, frase) => [...bloco.querySelectorAll('*')].some((e) => !e.closest('label') && aVistaA21(e) && textoVistoA21(e).replace(/\s+/g, ' ').trim().toLowerCase() === frase.toLowerCase());
const nomeDoA21 = (t) => t.replace(/[*\s]+$|\(opcional\)/gi, '').replace(/\s+/g, ' ').trim().slice(0, 40);
function marcarObrigatoriosA21(form) {
  try {
    if (form === null || typeof form !== 'object' || typeof form.querySelectorAll !== 'function' || !form.ownerDocument) return { erro: ERRO_FORM_A21 };
    const d = form.ownerDocument;
    const itens = camposA21(form);
    if (itens.length < 2) return { marcados: 0, semRotulo: [] };    // formulário de um campo só (busca, e-mail para receber o link): a regra manda não marcar nada
    form.noValidate = true;                                  // o erro em português é da interface 6, não o balão do navegador (efeito calado: sem a validação própria, o navegador deixa de barrar campo required vazio)
    form.querySelectorAll('.marca-obrigatorio, .marca-opcional, .legenda-obrigatorio').forEach((m) => m.remove());   // pode rodar de novo
    const semRotulo = itens.filter((i) => !i.rotulo).map((i) => i.campo.name || i.campo.id || i.campo.type);
    const comRotulo = itens.filter((i) => i.rotulo), obrig = comRotulo.filter((i) => i.obrig);
    const porOpcional = obrig.length >= comRotulo.length / 2;
    const todos = obrig.length > 0 && obrig.length === comRotulo.length;
    const marca = (classe, texto, escondida) => { const m = d.createElement('span'); m.className = classe; m.textContent = texto; if (escondida) m.setAttribute('aria-hidden', 'true'); return m; };
    for (const i of comRotulo) {
      if (porOpcional && !i.obrig) i.rotulo.append(marca('marca-opcional', ' (opcional)', false));
      else if (!porOpcional && !todos && i.obrig) i.rotulo.append(marca('marca-obrigatorio', ' *', true));
    }
    const frase = todos ? FRASE_TODOS_A21 : (!porOpcional && obrig.length ? FRASE_ASTERISCO_A21 : '');
    if (frase) { const p = d.createElement('p'); p.className = 'legenda-obrigatorio'; p.textContent = frase; form.prepend(p); }
    const total = form.querySelectorAll('input, select, textarea').length;
    return { marcados: comRotulo.length, semRotulo, ...(total > MAX_CAMPOS_A21 ? { naoMarcados: total - MAX_CAMPOS_A21 } : {}) };
  } catch (e) { return { erro: ERRO_FORM_A21 }; }
}
function conferirObrigatoriosA21(doc) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.querySelectorAll !== 'function' || !doc.body) return { erro: ERRO_DOC_A21 };
    const erros = [], forms = [...doc.querySelectorAll('form')], blocos = forms.length ? forms : [doc.body];
    blocos.forEach((bloco, n) => {
      const onde = String(bloco.getAttribute('aria-label') || bloco.id || (forms.length ? 'form ' + (n + 1) : 'página')).slice(0, 40);
      const itens = camposA21(bloco);
      if (bloco.querySelectorAll('input, select, textarea').length > MAX_CAMPOS_A21) erros.push(onde + ': Não conferido: o formulário tem mais de ' + MAX_CAMPOS_A21 + ' campos; só os ' + MAX_CAMPOS_A21 + ' primeiros foram conferidos');
      const vistos = new Map(itens.filter((i) => i.rotulo).map((i) => [i, textoVistoA21(i.rotulo)]));
      const usaOpcional = [...vistos.values()].some((t) => /\(opcional\)/i.test(t));
      const temLegenda = comFraseA21(bloco, FRASE_ASTERISCO_A21), todosDito = comFraseA21(bloco, FRASE_TODOS_A21);
      const todosObrig = itens.length > 0 && itens.every((i) => i.obrig);
      const porOpcional = itens.filter((i) => i.obrig).length >= itens.length / 2;
      for (const i of itens) {
        const c = i.campo;
        if (!i.rotulo) { erros.push(onde + ': o campo "' + String(c.name || c.id || c.type).slice(0, 30) + '" não tem rótulo (placeholder não é rótulo)'); continue; }
        const t = vistos.get(i), nome = nomeDoA21(t), temAst = t.includes('*');
        if (i.obrig && !temAst && !/obrigat/i.test(t) && !usaOpcional && !(todosObrig && todosDito) && !(forms.length && itens.length < 2)) erros.push(onde + ': "' + nome + '" é obrigatório e o rótulo não diz');
        if (!i.obrig && usaOpcional && porOpcional && !/\(opcional\)/i.test(t) && !temAst) erros.push(onde + ': "' + nome + '" não diz que é opcional (o formulário usa "(opcional)")');
        if (!i.obrig && temAst) erros.push(onde + ': "' + nome + '" tem * mas não é required');
        if (i.obrig && /\(opcional\)/i.test(t)) erros.push(onde + ': "' + nome + '" diz opcional mas é required');
        if (temAst && [i.rotulo, ...i.rotulo.querySelectorAll('*')].some((el) => [...el.childNodes].some((x) => x.nodeType === 3 && x.textContent.includes('*')) && !el.closest('[aria-hidden="true"]')))
          erros.push(onde + ': o * de "' + nome + '" é lido em voz alta (falta aria-hidden)');
      }
      if ([...vistos.values()].some((t) => t.includes('*')) && !temLegenda) erros.push(onde + ': usa * sem a legenda "' + FRASE_ASTERISCO_A21 + '"');
    });
    return erros;
  } catch (e) { return { erro: ERRO_DOC_A21 }; }
}
