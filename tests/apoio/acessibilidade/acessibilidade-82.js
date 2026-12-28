// Autocomplete certo, de quem é o dado (acessibilidade 82). Onde a descrição da regra e esta nota divergem, vale a nota: `conferirAutocompleteA82(raiz)` devolve `{ erros, conferir }` como o arquivo de regras, mas o código dele falhava em seis pontos, medidos num Chromium: (1) o rótulo era achado com `querySelector('label[for="' + id + '"]')`: um id com aspa ou barra (`a"b`) quebrava com SyntaxError e a conferência inteira morria (agora o rótulo vem de `campo.labels`, que é o que o navegador usa); (2) "Código de segurança do cartão" e "CVV do cartão" casavam com `cartao` antes de `cvv` e eram acusados por ter o `cc-csc` certo (falso alarme que mandava trocar por `cc-number`); (3) em dado de outra pessoa só se acusava o autocomplete pessoal conhecido: `autocomplete="on"`, vazio, `nope` e `nickname` passavam, e o navegador preenchia o campo com os dados de quem usa o app (agora só `off` vale); (4) campo `type="email"` ou `type="tel"` com rótulo vago ("Contato") não ganhava o autocomplete; (5) `data-dados` com erro de digitação (`da pessoa`) pedia "diga de quem é o dado" (como se faltasse) em vez de dizer que o valor não existe, e só para campo com propósito conhecido; (6) `null` ou um elemento que não é elemento subia com `TypeError`, e uma tela com mais de 2000 campos não tinha limite. Limites: só vê o rótulo (texto do `label`, `aria-label`, `aria-labelledby`, depois `name` e `id`), não o placeholder; o propósito vem do texto em português; CPF e documento não têm autocomplete padrão e ficam de fora. Ainda não provado: o preenchimento automático de verdade no Chrome, Safari e Samsung Internet com dados guardados, e o gerenciador de senhas. Depois do ataque da leva 19: “Nome e sobrenome” pede `name` (e não `family-name`); “Data de nascimento do filho” e “Cidade de nascimento” não pedem `bday` nem `address-level2` (a data só vale quando o rótulo é “nascimento” ou “data de nascimento”), mas num bloco `de-outra-pessoa` “nascimento” segue pedindo `off`. Limites que seguem: campo sem rótulo e só com dica (placeholder) passa; `name="postal_code"` sem rótulo passa (só o nome “cep” é lido); “Estado/UF” e “Nome do cliente” não são reconhecidos; `aria-labelledby` que aponta para id que não existe deixa o campo sem rótulo e ele passa.
const ERRO_A82 = 'Não deu para conferir: passe um elemento da tela (um formulário ou a página).';
const MAX_CAMPOS_A82 = 2000;
const PROPOSITOS_A82 = [
  [/\b(nome do titular|nome impresso|nome no cartao)\b/, ['cc-name']],
  [/\b(cvv|cvc|codigo de seguranca)\b/, ['cc-csc']],
  [/\b(numero do cartao|cartao de credito|cartao)\b(?! (de|do) (ponto|vale|visita|fidelidade|acesso|sus|vacina))/, ['cc-number']],
  [/\bnome e sobrenome\b/, ['name']],
  [/\bsobrenome\b/, ['family-name']],
  [/\bprimeiro nome\b/, ['given-name']],
  [/^(seu )?nome( completo)?$/, ['name']],
  [/\be-?mail\b/, ['email']],
  [/\b(celular|telefone|whatsapp)\b/, ['tel', 'tel-national']],
  [/\bcep\b/, ['postal-code']],
  [/\b(rua|logradouro|endereco)\b/, ['address-line1', 'street-address']],
  [/\bcomplemento\b/, ['address-line2']],
  [/\bbairro\b/, ['address-level3']],
  [/\b(cidade|municipio)\b(?! (de|do) nascimento)/, ['address-level2']],
  [/^(estado|uf)$/, ['address-level1']],
  [/^(sua |seu )?(data de )?nascimento$/, ['bday']],
  [/\b(razao social|nome da empresa)\b/, ['organization']]
];
const VALIDADE_A82 = [/^validade( do cartao)?$/, ['cc-exp']];
const CAMPOS_A82 = 'input:not([type="hidden"]):not([type="submit"]):not([type="button"]):not([type="reset"]):not([type="checkbox"]):not([type="radio"]):not([type="file"]):not([type="password"]), select, textarea';
function conferirAutocompleteA82(raiz) {
  try {
    if (!raiz || raiz.nodeType !== 1 || !raiz.ownerDocument || typeof raiz.querySelectorAll !== 'function') return { erro: ERRO_A82 };
    const doc = raiz.ownerDocument, campos = raiz.querySelectorAll(CAMPOS_A82);
    const limpar = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
    const rotulo = (c) => {
      const ids = (c.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean);
      if (ids.length) return ids.map((id) => (doc.getElementById(id) || {}).textContent || '').join(' ');
      if (c.getAttribute('aria-label')) return c.getAttribute('aria-label');
      const l = c.labels && c.labels[0];
      if (l) { const copia = l.cloneNode(true); copia.querySelectorAll('input, select, textarea, .so-leitor, .sr-only').forEach((x) => x.remove()); return copia.textContent; }
      return (c.name || c.id || '').replace(/[_-]+/g, ' ');
    };
    const proposito = (c, texto) => {
      if (VALIDADE_A82[0].test(texto)) {
        const form = c.form || c.closest('form') || raiz;
        return [...form.querySelectorAll(CAMPOS_A82)].some((o) => { const x = limpar(rotulo(o)); return !VALIDADE_A82[0].test(x) && (proposito(o, x) || [])[0] === 'cc-number'; }) ? VALIDADE_A82[1] : null;
      }
      if (/^(observa\w*|obs|descri\w*|situa\w*|anota\w*|coment\w*)\b/.test(texto)) return null;   // texto livre sobre o dado ("Observação sobre a rua") não é o dado
      for (const [re, tokens] of PROPOSITOS_A82) if (re.test(texto)) return tokens;
      return null;
    };
    const erros = [], conferir = [];
    if (campos.length > MAX_CAMPOS_A82) return { erros: [], conferir: ['Não conferido: a tela tem mais de ' + MAX_CAMPOS_A82 + ' campos; confira por partes'] };
    for (const c of campos) {
      const titulo = rotulo(c).replace(/\s+/g, ' ').replace(/[\s*:]+$/, '').trim(), texto = limpar(titulo);
      let tokens = proposito(c, texto);
      if (!tokens && c.type === 'email') tokens = ['email'];
      if (!tokens && c.type === 'tel') tokens = ['tel', 'tel-national'];
      const valor = limpar(c.getAttribute('autocomplete')), campo = valor.split(' ').filter(Boolean).pop() || '';
      const donoEl = c.closest('[data-dados]'), dono = donoEl ? donoEl.getAttribute('data-dados') : null;
      const quem = '"' + titulo + '" (' + c.tagName.toLowerCase() + (c.id ? '#' + c.id : '') + ')';
      if (dono === 'de-outra-pessoa') {
        if (!tokens && !/\b(nome|nascimento)\b/.test(texto)) continue;
        if (!c.hasAttribute('autocomplete')) erros.push(quem + ': dado de outra pessoa sem autocomplete; ponha autocomplete="off" para o navegador não preencher com os dados de quem usa o app');
        else if (valor !== 'off') erros.push(quem + ': dado de outra pessoa com autocomplete="' + valor + '"; o navegador preencheria com os dados de quem usa o app. Use autocomplete="off"');
      } else if (dono === 'da-pessoa') {
        if (!tokens) continue;
        if (!valor) erros.push(quem + ': falta autocomplete="' + tokens[0] + '"');
        else if (!tokens.includes(campo)) erros.push(quem + ': tem autocomplete="' + valor + '"; use "' + tokens[0] + '"');
      } else if (dono !== null) conferir.push(quem + ': data-dados="' + String(dono).slice(0, 30) + '" não existe; use "da-pessoa" ou "de-outra-pessoa"');
      else if (tokens) conferir.push(quem + ': diga de quem é o dado com data-dados="da-pessoa" ou "de-outra-pessoa" no formulário');
    }
    return { erros, conferir };
  } catch (e) { return { erro: ERRO_A82 }; }
}
