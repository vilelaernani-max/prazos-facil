// O cursor não pula sozinho (acessibilidade 89). Onde a descrição da regra e esta nota divergem, vale a nota: `conferirCamposPartidosA89`, `juntarCamposPartidosA89` e `conferirPuloDeFocoA89` seguem a regra, mas o código do arquivo de regras falhava em seis pontos, medidos num Chromium: (1) o grupo das caixinhas era o pai de cada campo: data com cada caixa dentro do seu `<label>` ou `<div>` virava vários grupos de uma caixa só e a conferência devolvia lista vazia (agora sobe até o primeiro nível que tem duas caixas); (2) o pulo de foco feito com `setTimeout(..., 60)` passava, porque a conferência esperava um ciclo só (agora espera 150 ms depois da última tecla); (3) campo escondido por CSS (`display: none`) era acusado de "pular para fora do campo", porque não recebia foco; (4) depois do teste o valor voltava ao que era, mas sem o evento `input`, e o app ficava com o texto de teste ("111") no estado e a tela com o valor antigo (agora o evento é disparado e o foco volta ao campo que estava com ele, em vez de `blur()`); (5) juntar sem `legend` nem `aria-label` criava o campo com rótulo vazio, em silêncio, e dois grupos sem id ganhavam o mesmo id `-unico` (agora vira `{ erro }` pedindo o rótulo, e o id é único); (6) `null` ou algo que não é elemento subia com `TypeError` nas três funções, e uma tela com centenas de campos não tinha limite (agora 50 campos no teste de foco e 3000 nos grupos, com aviso "Não conferido"). Limites: o teste de foco digita de verdade no campo da tela (eventos `keydown`, `input` e `keyup`) e devolve o valor; um campo que grava sozinho a cada `input` grava duas vezes (o texto de teste e o de volta); não digita em `email`, `date` e parecidos; não pega pulo que só acontece com a tecla real do aparelho. Ainda não provado: teclado de iPhone e Android (o "Ir" do teclado, colar o telefone inteiro), leitor de tela. Depois do ataque da leva 19: (1) o campo único herda `required` (de qualquer caixa), a dica (`placeholder`, juntando a das caixas) e o `aria-describedby` (do grupo e das caixas), porque as caixas viram `hidden` e não validam mais; (2) o grupo some de verdade mesmo quando o CSS do app dá `display` a ele (`hidden` mais `display:none !important`), e a `<legend>` não fica repetindo o rótulo; (3) o que a pessoa vê é o que vai: ao digitar ou colar, o texto do campo único é refeito com o que cabe nas caixas (sem sinais, sem o que sobra, dígitos de largura total viram dígitos comuns, separados pelo `data-separador`); o cursor vai para o fim se o texto muda; (4) `conferirPuloDeFoco` roda uma de cada vez: se for chamada de novo enquanto roda (toque duplo), a segunda espera a primeira acabar, e o resultado é o mesmo do toque simples. Limites que seguem: o salto de foco que só acontece em `beforeinput` (digitação de verdade) ou depois de mais de 150 ms pode ser atribuído a outro campo ou passar; dois campos curtos de assuntos diferentes no mesmo `fieldset` com `aria-label` (Idade e UF) são acusados como partidos; caixas sem `maxlength` não contam; letras com acento são descartadas do campo único (as caixas só aceitam letras de a a z e dígitos).
const ERRO_A89 = 'Não deu para conferir: passe o elemento da tela (um grupo, um formulário ou a página).';
const DE_DIGITAR_A89 = /^(text|tel|number|password|search)$/;
const MAX_GRUPOS_A89 = 3000, MAX_TESTE_A89 = 50, ESPERA_A89 = 150;
const elA89 = (x) => !!x && x.nodeType === 1 && !!x.ownerDocument && typeof x.querySelectorAll === 'function';
const nomeA89 = (c) => (((c.labels && c.labels[0] && c.labels[0].textContent) || c.getAttribute('aria-label') || c.id || c.name || '?') + '').replace(/\s+/g, ' ').trim().slice(0, 60);
const caixinhasA89 = (grupo) => [...grupo.querySelectorAll('input')].filter((c) => DE_DIGITAR_A89.test(c.type) && c.maxLength > 0);
const comRotuloA89 = (p) => [...p.labels].some((l) => l.textContent.trim() !== '');
const partidoA89 = (partes) => partes.length > 1 && partes.some((p) => p.maxLength <= 4) && partes.filter(comRotuloA89).length <= 1;
function grupoDeA89(c) {
  const g = c.closest('fieldset, [role=group]');
  if (g) return g;
  for (let el = c.parentElement; el && el.tagName !== 'BODY' && el.tagName !== 'FORM' && el.tagName !== 'HTML'; el = el.parentElement) if (caixinhasA89(el).length >= 2) return el;
  return c.parentElement;
}
function conferirCamposPartidosA89(raiz) {
  try {
    if (!elA89(raiz)) return { erro: ERRO_A89 };
    const entradas = raiz.querySelectorAll('input'), erros = [], vistos = new Set();
    if (entradas.length > MAX_GRUPOS_A89) return ['Não conferido: a tela tem mais de ' + MAX_GRUPOS_A89 + ' campos; confira por partes'];
    for (const c of entradas) {
      const grupo = grupoDeA89(c);
      if (!grupo || vistos.has(grupo)) continue;
      vistos.add(grupo);
      const partes = caixinhasA89(grupo);
      if (!partidoA89(partes)) continue;
      const leg = grupo.querySelector('legend'), nome = ((leg && leg.textContent) || grupo.getAttribute('aria-label') || nomeA89(partes[0])).replace(/\s+/g, ' ').trim().slice(0, 60);
      erros.push(nome + ': partido em ' + partes.length + ' caixinhas; use um campo só');
    }
    return erros;
  } catch (e) { return { erro: ERRO_A89 }; }
}
// Troca as caixinhas por um campo só; as caixas viram campos escondidos com os mesmos nomes. Devolve o campo, null (não é partido) ou { erro }.
function juntarCamposPartidosA89(grupo) {
  try {
    if (!elA89(grupo)) return { erro: ERRO_A89 };
    const partes = caixinhasA89(grupo);
    if (!partidoA89(partes)) return null;
    const doc = grupo.ownerDocument, leg = grupo.querySelector('legend');
    const texto = ((leg && leg.textContent) || grupo.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
    if (!texto) return { erro: 'Não deu para juntar: o grupo precisa de um legend ou de um aria-label, que vira o rótulo do campo.' };
    const campo = doc.createElement('input'), base = (grupo.id || partes[0].id || 'campo') + '-unico';
    let id = base, n = 1; while (doc.getElementById(id)) id = base + '-' + (++n);
    campo.id = id;
    campo.type = partes.every((p) => p.type === 'tel') ? 'tel' : 'text';
    if (partes.every((p) => p.inputMode === 'numeric' || p.type === 'tel' || p.type === 'number')) campo.inputMode = 'numeric';
    if (grupo.dataset.autocomplete) campo.setAttribute('autocomplete', grupo.dataset.autocomplete);
    const rotulo = doc.createElement('label'); rotulo.htmlFor = campo.id; rotulo.textContent = texto;
    const sep = grupo.dataset.separador !== undefined ? grupo.dataset.separador : ' ';
    campo.value = partes.map((p) => p.value).filter(Boolean).join(sep);
    const tamanhos = partes.map((p) => p.maxLength);
    if (partes.some((p) => p.required)) campo.required = true;   // a validação vai para o campo que a pessoa vê; as caixas viram hidden e não validam
    const dica = partes.map((p) => p.getAttribute('placeholder')).filter(Boolean).join(sep); if (dica) campo.placeholder = dica;
    const descr = [...new Set([grupo, ...partes].flatMap((x) => (x.getAttribute('aria-describedby') || '').split(/\s+/)).filter(Boolean))].join(' '); if (descr) campo.setAttribute('aria-describedby', descr);
    const escondidos = partes.map((p) => { const h = doc.createElement('input'); h.type = 'hidden'; h.name = p.name; h.id = p.id; h.value = p.value; p.replaceWith(h); return h; });
    grupo.hidden = true; grupo.style.setProperty('display', 'none', 'important');   // `hidden` perde para um `display` do CSS do app
    grupo.before(rotulo, campo);
    campo.addEventListener('input', () => {
      let resto = campo.value.normalize('NFKC').replace(/[^0-9a-z]/gi, '');   // o que se vê é o que vai: sem o que sobra, sem sinais, largura total vira normal
      const partes2 = tamanhos.map((tam, i) => { const parte = resto.slice(0, tam); resto = resto.slice(tam); escondidos[i].value = parte; return parte; });
      const visto = partes2.filter(Boolean).join(sep);
      if (campo.value !== visto) campo.value = visto;
    });
    return campo;
  } catch (e) { return { erro: ERRO_A89 }; }
}
// Digita em cada campo até encher e acusa o foco que saiu sozinho (inclusive o que sai depois de um tempo). O valor e o foco voltam ao que eram.
let filaA89 = Promise.resolve();
function conferirPuloDeFocoA89(raiz) {   // uma conferência de cada vez: duas ao mesmo tempo viam o foco uma da outra (a segunda espera a primeira)
  const feita = filaA89.then(() => correrPuloDeFocoA89(raiz));
  filaA89 = feita.then(() => {}, () => {});
  return feita;
}
async function correrPuloDeFocoA89(raiz) {
  try {
    if (!elA89(raiz)) return { erro: ERRO_A89 };
    const doc = raiz.ownerDocument, win = doc.defaultView, erros = [];
    const todos = [...raiz.querySelectorAll('input, textarea')].filter((c) => (c.tagName === 'TEXTAREA' || DE_DIGITAR_A89.test(c.type)) && !c.disabled && !c.readOnly && !c.closest('[hidden]') && c.getClientRects().length > 0);
    if (todos.length > MAX_TESTE_A89) erros.push('Não conferido: a tela tem ' + todos.length + ' campos; só os primeiros ' + MAX_TESTE_A89 + ' foram testados');
    const quem = doc.activeElement;
    for (const c of todos.slice(0, MAX_TESTE_A89)) {
      const antes = c.value, n = c.maxLength > 0 ? Math.min(c.maxLength, 40) : 12;
      c.focus();
      if (doc.activeElement !== c) { erros.push('Não conferido: ' + nomeA89(c) + ' não recebeu o foco'); continue; }
      c.value = '';
      for (let i = 0; i < n && doc.activeElement === c; i++) {
        c.dispatchEvent(new win.KeyboardEvent('keydown', { key: '1', bubbles: true }));
        c.value += '1';
        c.dispatchEvent(new win.Event('input', { bubbles: true }));
        c.dispatchEvent(new win.KeyboardEvent('keyup', { key: '1', bubbles: true }));
        await new Promise((r) => win.setTimeout(r, 0));
      }
      await new Promise((r) => win.setTimeout(r, ESPERA_A89));
      const foi = doc.activeElement;
      if (foi !== c) erros.push(nomeA89(c) + ': ao digitar, o foco pulou sozinho para ' + (foi === doc.body || !foi ? 'fora do campo' : nomeA89(foi)));
      c.value = antes; c.dispatchEvent(new win.Event('input', { bubbles: true }));
    }
    if (quem && quem !== doc.body && typeof quem.focus === 'function') quem.focus(); else if (doc.activeElement && doc.activeElement.blur) doc.activeElement.blur();
    return erros;
  } catch (e) { return { erro: ERRO_A89 }; }
}
