// Erro do campo que diz como acertar, com exemplo (acessibilidade 40). Onde a descrição da regra e esta nota divergem, vale a nota: `explicarErroA40` e `conferirMensagensDeErroA40` seguem o mesmo método, mas o código do arquivo de regras falhava em sete pontos, todos medidos num Chromium: (1) horário, mês e data com hora abaixo do mínimo diziam "O mínimo é NaN." (agora o valor sai no formato da pessoa: 08:00, 01/2026, 01/12/2026 08:00); (2) grupo de opções (radio) obrigatório dizia "Preencha Mensal.", com o nome da opção em vez do nome do grupo (agora "Escolha uma opção em Plano.", pela legend); (3) número fora do passo dizia só "Confira Qtd." (agora "Use um valor de 2 em 2, a partir de 1."); (4) campo sem rótulo, sem nome e sem placeholder dizia "Preencha ." (primeiro caiu no placeholder, no name ou no id: "Preencha z."; depois do ataque da leva 19 nunca mais aparece nome interno: sem rótulo a mensagem diz "este campo"); (5) campo sem id ou sem o lugar `<id>-erro` na página, e `null`, subiam com `TypeError` (agora voltam `{ erro }` em português); (6) a conferência deixava passar "Campo inválido!", "Dado incorreto." e "Invalid value" (só pegava o texto exato "inválido"), e não dizia quando o `aria-describedby` apontava para um id que não existe; (7) `null` na conferência subia com `TypeError`. Depois do ataque da leva 19: (8) a conferência também pega "Número inválido", "Data inválida", "Senha incorreta", "Verifique o campo", "Erro no campo", "Informe um valor válido", "Algo deu errado" e as frases em inglês ("Required field", "Must be a valid email", "Enter a valid email"); (9) o e-mail diz o problema que tem (falta o @, espaço, falta o que vem antes do @, acento ou ç, incompleto depois do @); (10) `data-exemplo` só com espaço vale como ausente, o ponto final do exemplo não dobra, e exemplo que o próprio `pattern` recusa é achado; (11) o rádio sem `fieldset` não pega o rótulo da primeira opção ("Escolha uma opção."); (12) data e hora com segundos saem como 01/12/2026 08:00, e `-0` sai "0"; (13) `customError` é cortado em 200 letras. Limites que seguem: a mensagem de `setCustomValidity` entra como foi escrita (em inglês também; a conferência não olha o que `explicarErro` escreve); `validity.tooShort` só dispara depois que a pessoa digita (valor posto por código com 3 letras volta ""); `semana (`week`) sai como "2026-W05"; `pattern` sem `data-formato` diz "num formato que o app não reconhece" (a regra pede dizer a regra do formato); número gigante (1e21) sai com todos os dígitos; erro em `display:none` passa. Limites: só números, datas e horários têm formato próprio; a frase é em português; no máximo 500 campos com erro e 500 com formato por conferência (passou disso, a última linha diz "Não conferido"). Ainda não provado: a leitura do erro pelo leitor de tela e o balão nativo de cada navegador (a nota desliga o balão com `noValidate` no formulário, que é da interface 6).
const ERRO_CAMPO_A40 = 'Não deu para explicar: passe um campo (input, select ou textarea) que esteja na página.';
const ERRO_DOC_A40 = 'Não deu para conferir: passe a página (document) já montada.';
const MAX_CAMPOS_A40 = 500;
const ehCampoA40 = (c) => { try { return c !== null && typeof c === 'object' && typeof c.getAttribute === 'function' && c.validity !== null && typeof c.validity === 'object' && !!c.ownerDocument && !!c.ownerDocument.getElementById; } catch (e) { return false; } };
const limparA40 = (t) => String(t).normalize('NFC').replace(/[\u200b-\u200d\u2060\ufeff]/g, '').replace(/\s+/g, ' ').trim();
function nomeDoCampoA40(campo) {
  const grupo = campo.type === 'radio' && campo.closest('fieldset') ? campo.closest('fieldset').querySelector('legend') : null;
  const r = grupo || (campo.type === 'radio' ? null : (campo.labels && campo.labels[0]) || null);   // rádio sem legend: o rótulo da primeira opção não é o nome do grupo
  const copia = r ? r.cloneNode(true) : null;
  if (copia) copia.querySelectorAll('input, select, textarea, [aria-hidden="true"], .opcional').forEach((x) => x.remove());
  const t = limparA40((copia ? copia.textContent : '') || campo.getAttribute('aria-label') || campo.placeholder || '').replace(/\*|\(opcional\)/g, '').trim();   // nunca o name nem o id: nome interno não se lê em voz alta
  return t.slice(0, 60);
}
const UM_A40 = { date: 'uma data', time: 'um horário', month: 'um mês', week: 'uma semana', 'datetime-local': 'uma data e hora' };
function valorLegivelA40(campo, v) {
  const m = String(v).match(/^(\d{4})-(\d{2})(?:-(\d{2}))?(?:T(\d{2}:\d{2})(?::\d{2}(?:\.\d+)?)?)?$/);
  if (campo.type === 'date' && m && m[3]) return m[3] + '/' + m[2] + '/' + m[1];
  if (campo.type === 'month' && m && !m[3]) return m[2] + '/' + m[1];
  if (campo.type === 'datetime-local' && m && m[3] && m[4]) return m[3] + '/' + m[2] + '/' + m[1] + ' ' + m[4];
  const n = Number(v);
  if (v === '' || !Number.isFinite(n)) return String(v);
  if ('moeda' in campo.dataset) return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(n + 0);
  return new Intl.NumberFormat('pt-BR').format(n + 0);
}
function mensagemDoCampoA40(campo) {
  try {
    if (!ehCampoA40(campo)) return { erro: ERRO_CAMPO_A40 };
    const v = campo.validity, rot = nomeDoCampoA40(campo), ex = limparA40(campo.dataset.exemplo || '').replace(/\.$/, ''), de = rot || 'este campo', De = rot || 'Este campo';
    const comExemplo = (t) => (ex ? t + ' Exemplo: ' + ex + '.' : t);
    const um = UM_A40[campo.type];
    if (v.valid) return '';
    if (v.valueMissing) return campo.type === 'checkbox' ? 'Marque ' + (rot ? '"' + rot + '"' : 'esta opção') + ' para continuar.' : campo.type === 'radio' ? 'Escolha uma opção' + (rot ? ' em ' + rot : '') + '.' : 'Preencha ' + de + '.';
    if (v.badInput) return comExemplo(De + ' aceita só números.');
    if (v.typeMismatch && campo.type === 'email') return comExemplo(!campo.value.includes('@') ? 'Falta o @ no e-mail.' : /\s/.test(campo.value) ? 'O e-mail não pode ter espaço.' : campo.value.startsWith('@') ? 'Falta o que vem antes do @ no e-mail.' : /[^\x00-\x7f]/.test(campo.value) ? 'O e-mail não aceita acento nem ç.' : 'O e-mail está incompleto depois do @.');
    if (v.typeMismatch) return comExemplo(De + ' está num formato que o app não reconhece.');
    if (v.patternMismatch) return comExemplo(limparA40(campo.dataset.formato || '').replace(/\.$/, '') ? limparA40(campo.dataset.formato).replace(/\.$/, '') + '.' : De + ' está num formato que o app não reconhece.');
    if (v.tooShort) return 'Use pelo menos ' + campo.minLength + ' caracteres (faltam ' + (campo.minLength - campo.value.length) + ').';
    if (v.rangeUnderflow) return um ? 'Escolha ' + um + ' a partir de ' + valorLegivelA40(campo, campo.min) + '.' : 'O mínimo é ' + valorLegivelA40(campo, campo.min) + '.';
    if (v.rangeOverflow) return um ? 'Escolha ' + um + ' até ' + valorLegivelA40(campo, campo.max) + '.' : 'O máximo é ' + valorLegivelA40(campo, campo.max) + '.';
    if (v.stepMismatch && (campo.type === 'number' || campo.type === 'range') && Number(campo.step) > 0) {
      const passo = valorLegivelA40(campo, campo.step), base = Number.isFinite(Number(campo.min)) && campo.min !== '' ? valorLegivelA40(campo, campo.min) : '0';
      return 'Use um valor de ' + passo + ' em ' + passo + ', a partir de ' + base + '.';
    }
    if (v.customError) return limparA40(campo.validationMessage).slice(0, 200);   // a mensagem própria do app (CPF com dígito errado etc.)
    return comExemplo('Confira ' + de + '.');
  } catch (e) { return { erro: ERRO_CAMPO_A40 }; }
}
// Escreve a mensagem no lugar do erro da interface 6 (`<id>-erro`) e liga ao campo. Devolve o texto escrito, ou { erro }.
function explicarErroA40(campo) {
  try {
    if (!ehCampoA40(campo)) return { erro: ERRO_CAMPO_A40 };
    if (!campo.id) return { erro: 'Não deu para explicar: o campo precisa de um id, para o erro ficar ligado a ele.' };
    const id = campo.id + '-erro', caixa = campo.ownerDocument.getElementById(id);
    if (!caixa) return { erro: 'Não deu para explicar: falta na página o lugar do erro (#' + id + ').' };
    const msg = mensagemDoCampoA40(campo);
    if (typeof msg !== 'string') return msg;
    caixa.textContent = msg;
    campo.setAttribute('aria-invalid', msg ? 'true' : 'false');
    const ligados = new Set((campo.getAttribute('aria-describedby') || '').split(' ').filter(Boolean));
    ligados.add(id);
    campo.setAttribute('aria-describedby', [...ligados].join(' '));
    return msg;
  } catch (e) { return { erro: ERRO_CAMPO_A40 }; }
}
// Conferência: erro genérico, erro em inglês, texto que não existe e campo com formato sem exemplo.
const GENERICO_A40 = /^(\S+ ){0,3}(est[áa] )?(inv[aá]lid[oa]s?|incorret[oa]s?|errad[oa]s?)[.!\s]*$|^(erro|error|required|invalid|obrigat[óo]rio)[.!\s]*$|^preencha (este|o) campo[.!\s]*$|^(verifique|confira) (o|este|esse) (campo|valor|dado)[.!\s]*$|^erro (no|neste|nesse) campo[.!\s]*$|^informe um (valor|dado) v[aá]lido[.!\s]*$|please|this field|\b(invalid|required|must be|enter a|field is|the)\b|^$/i;
function conferirMensagensDeErroA40(doc) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.querySelectorAll !== 'function' || typeof doc.getElementById !== 'function') return { erro: ERRO_DOC_A40 };
    const erros = [], nome = (c) => String(c.id || c.name || c.type).slice(0, 30);
    const invalidos = [...doc.querySelectorAll('[aria-invalid="true"]')], formatos = [...doc.querySelectorAll('input[pattern]')];
    for (const c of invalidos.slice(0, MAX_CAMPOS_A40)) {
      const ids = (c.getAttribute('aria-describedby') || '').split(' ').filter(Boolean), faltam = ids.filter((i) => !doc.getElementById(i));
      if (faltam.length) { erros.push(nome(c) + ': o aria-describedby aponta para "' + faltam[0].slice(0, 30) + '", que não existe na página'); continue; }
      // cada id é olhado sozinho (a dica "Novo item" ao lado do erro não pode esconder um "Inválido"); o erro é o que tem erro/error no id ou na classe ou role=alert, sem marca vale cada um
      const els = ids.map((i) => doc.getElementById(i)), marcados = els.filter((e) => /erro|error/i.test(e.id + ' ' + (e.getAttribute('class') || '')) || e.getAttribute('role') === 'alert');
      for (const e of marcados.length ? marcados : els) { const texto = limparA40(e.textContent); if (GENERICO_A40.test(texto)) { erros.push(nome(c) + ': erro "' + texto.slice(0, 40) + '" não diz como acertar'); break; } }
    }
    for (const c of formatos.slice(0, MAX_CAMPOS_A40))
      if (!limparA40(c.dataset.exemplo || '')) erros.push(nome(c) + ': formato (pattern) sem data-exemplo; o erro não terá exemplo');
      else { try { if (!new RegExp('^(?:' + c.getAttribute('pattern') + ')$', 'v').test(limparA40(c.dataset.exemplo))) erros.push(nome(c) + ': o data-exemplo "' + limparA40(c.dataset.exemplo).slice(0, 30) + '" não passa no próprio pattern'); } catch (e) { /* pattern que o navegador não compila: ele mesmo ignora */ } }
    if (invalidos.length > MAX_CAMPOS_A40 || formatos.length > MAX_CAMPOS_A40) erros.push('Não conferido: a página tem mais de ' + MAX_CAMPOS_A40 + ' campos com erro ou com formato; só os ' + MAX_CAMPOS_A40 + ' primeiros de cada tipo foram conferidos');
    return erros;
  } catch (e) { return { erro: ERRO_DOC_A40 }; }
}
