// Link leva, botão faz (acessibilidade 54). Onde a descrição da regra e esta nota divergem, vale a nota: `vigiarCliquesA54` e `conferirCliquesA54` seguem o mesmo método, mas o código do arquivo de regras falhava em seis pontos, medidos num Chromium: (1) sem a vigia ligada (ou com o clique ligado antes dela) a conferência devolvia lista vazia, como se estivesse tudo certo (agora a primeira linha diz "Não conferido: a vigia não estava ligada"); (2) `div.onclick = função`, o jeito mais comum no JavaScript simples, não passa pelo `addEventListener` e não era visto (agora a conferência olha `onclick`, `onmousedown`, `onpointerdown`, `onpointerup`, `onmouseup`, `ontouchend` e `ondblclick` de cada elemento); (3) `<div role="button" tabindex="0">` que só ouve o clique passava, mas Enter e Espaço não fazem nada (agora é acusado, a menos que ele ou um pai ouça a tecla); (4) `href="#!"` e `href=""` não eram vistos como "link que não leva a lugar nenhum"; (5) ligar a vigia duas vezes embrulhava o `addEventListener` duas vezes (agora liga uma vez só por janela); (6) `null` na conferência ou na vigia subia com `TypeError` (agora `{ erro }`). A lista de elementos vigiados é podada dos que saíram da página quando passa de 5000. Limites: a vigia só vê o que for ligado depois dela (por isso o aviso do ponto 1); `onclick` e ouvinte de teclado só são vistos no próprio elemento e nos pais até o corpo da página; no máximo 5000 elementos (passou disso, uma linha diz "Não conferido") e 200 achados; só `role="button"` é cobrado de tabindex (opção de caixa de listagem usa `aria-activedescendant`). Depois do ataque da leva 19: (7) o toque por `touchend`, `pointerup`, `mouseup` e `dblclick` (ouvinte ou propriedade) também conta como clique; (8) ouvinte de clique no `document`, `window` ou `body` (delegação) vira a linha "Não conferido", e elemento com `data-acao` ou `data-action` que não é botão nem link é acusado; (9) `<a role="button" href>`, `<a aria-current>` e `<a name>` deixam de ser acusados, e `role="button"` com `tabindex="-1"` passa a ser; (10) `href` com espaço, tab ou `&#9;` em volta ou no meio (" #", " javascript:void(0)") é visto como o navegador vê; (11) `vigiarCliques` devolve `{ ligada, desligar }`: `desligar()` devolve o `addEventListener` original, esvazia as listas e a conferência volta a dizer "não conferido"; a poda das listas deixou de rodar a cada ouvinte. Limites que seguem: ouvinte tirado com `removeEventListener` ou por `AbortSignal` continua contando, `div` clicável dentro de shadow DOM não é visto, e um `keydown` de qualquer pai cobre o botão que não responde a Enter e Espaço (de propósito). A vigia é só para desenvolvimento e CI: guarda os alvos na memória até `desligar()`. Ainda não provado: o que o leitor de tela anuncia para um div com role.
const ERRO_DOC_A54 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_JANELA_A54 = 'Não deu para vigiar: passe a janela (window) da página.';
const NATIVOS_A54 = 'a[href], button, input, select, textarea, summary, label, [contenteditable="true"]';
const PAPEIS_A54 = '[role="button"], [role="link"], [role="checkbox"], [role="radio"], [role="switch"], [role="tab"], [role="menuitem"], [role="option"], [role="slider"]';
const MAX_ELEMENTOS_A54 = 5000, MAX_ACHADOS_A54 = 200;
const clicaveisA54 = new Set(), tecladosA54 = new Set(), vigiadasA54 = new WeakMap(), delegadasA54 = new WeakSet();
const CLIQUES_A54 = ['click', 'pointerdown', 'mousedown', 'pointerup', 'mouseup', 'touchend', 'dblclick'], PROPS_A54 = ['onclick', 'onmousedown', 'onpointerdown', 'onpointerup', 'onmouseup', 'ontouchend', 'ondblclick'], TECLAS_A54 = ['keydown', 'keyup', 'keypress'];
function janelaA54(w) { try { return w !== null && typeof w === 'object' && !!w.EventTarget && !!w.EventTarget.prototype && typeof w.EventTarget.prototype.addEventListener === 'function'; } catch (e) { return false; } }

// Só em desenvolvimento e no teste do CI: anota quem recebe ouvinte de clique e de tecla. Liga uma vez só por janela.
function vigiarCliquesA54(w) {
  try {
    if (w === undefined) w = window;
    if (!janelaA54(w)) return { erro: ERRO_JANELA_A54 };
    if (vigiadasA54.has(w)) return { ligada: true, desligar: vigiadasA54.get(w) };
    const original = w.EventTarget.prototype.addEventListener;
    let ativa = true, poda = MAX_ELEMENTOS_A54;
    const envolvido = function (tipo, ...resto) {
      if (ativa && CLIQUES_A54.includes(tipo)) {
        clicaveisA54.add(this);
        try { const d = this.ownerDocument || this.document || this; if (this === w || this === d || this === d.body || this === d.documentElement) delegadasA54.add(w); } catch (e) { /* alvo estranho: não conta como delegação */ }
        if (clicaveisA54.size > poda) { for (const e of clicaveisA54) if (e.isConnected === false) clicaveisA54.delete(e); poda = Math.max(MAX_ELEMENTOS_A54, clicaveisA54.size * 2); }   // poda de tempos em tempos, não a cada ouvinte
      } else if (ativa && TECLAS_A54.includes(tipo)) tecladosA54.add(this);
      return original.call(this, tipo, ...resto);
    };
    w.EventTarget.prototype.addEventListener = envolvido;
    const desligar = () => { ativa = false; if (w.EventTarget.prototype.addEventListener === envolvido) w.EventTarget.prototype.addEventListener = original; vigiadasA54.delete(w); delegadasA54.delete(w); clicaveisA54.clear(); tecladosA54.clear(); };
    vigiadasA54.set(w, desligar);
    return { ligada: true, desligar };
  } catch (e) { return { erro: ERRO_JANELA_A54 }; }
}

function conferirCliquesA54(doc) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.querySelectorAll !== 'function' || !doc.body || !doc.defaultView) return { erro: ERRO_DOC_A54 };
    const erros = [];
    if (!vigiadasA54.has(doc.defaultView)) erros.push('Não conferido: a vigia de cliques não estava ligada quando a tela foi montada; botão feito com div e ouvinte não aparece aqui (chame vigiarCliques antes de montar a tela)');
    const nome = (el) => '<' + el.tagName.toLowerCase() + (el.id ? ' id=' + el.id : '') + '> "' + String(el.textContent.trim() || el.getAttribute('alt') || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').slice(0, 30) + '"';
    if (delegadasA54.has(doc.defaultView)) erros.push('Não conferido: há ouvinte de clique no document, no window ou no body (delegação); só os elementos com data-acao ou data-action são cobrados, o resto que ele atende não é visto');
    const temClique = (el) => clicaveisA54.has(el) || PROPS_A54.some((p) => typeof el[p] === 'function') || el.hasAttribute('onclick');
    for (const a of doc.querySelectorAll('a:not([href])'))
      if (temClique(a) || (a.textContent.trim() && !a.hasAttribute('name') && !a.hasAttribute('aria-current'))) erros.push(nome(a) + ': link sem href não recebe o Tab; se faz algo, é <button type="button">');
    for (const a of doc.querySelectorAll('a[href]')) {
      const h = a.getAttribute('href').replace(/[\u0000-\u0020]/g, '').toLowerCase();   // o navegador ignora espaço e tab em volta e no meio do esquema
      if (h === '#' || h === '#!' || h === '' || h.startsWith('javascript:')) erros.push(nome(a) + ': link que não leva a lugar nenhum; se faz algo, é <button type="button">');
    }
    for (const el of doc.querySelectorAll('[role="button"]:not(button, input, summary, a[href]):is(:not([tabindex]), [tabindex^="-"])'))
      erros.push(nome(el) + ': role="button" sem tabindex (ou com tabindex negativo) não recebe o Tab; troque por <button>');
    const todos = [...doc.body.querySelectorAll('*')];
    const candidatos = new Set([...clicaveisA54, ...todos.slice(0, MAX_ELEMENTOS_A54).filter((e) => temClique(e) || e.hasAttribute('data-acao') || e.hasAttribute('data-action'))]);
    const tecla = (el) => { for (let e = el; e && e !== doc.body && e !== doc.documentElement; e = e.parentElement) if (tecladosA54.has(e) || typeof e.onkeydown === 'function' || typeof e.onkeyup === 'function' || typeof e.onkeypress === 'function') return true; return false; };
    for (const el of candidatos) {
      if (el.nodeType !== 1 || !doc.body.contains(el) || el.matches('a, html, body, ' + NATIVOS_A54)) continue;
      if (el.querySelector(NATIVOS_A54 + ', ' + PAPEIS_A54)) continue;                  // delegação: o clique cai num botão ou link de dentro
      if (el.matches(PAPEIS_A54)) { if (!tecla(el)) erros.push(nome(el) + ': tem role mas só responde ao clique; Enter e Espaço não fazem nada (ouça a tecla ou troque por <button>)'); continue; }
      erros.push(nome(el) + ': recebe clique mas não é botão nem link; o teclado e o leitor de tela não chegam');
    }
    const fim = erros.slice(0, MAX_ACHADOS_A54);
    if (todos.length > MAX_ELEMENTOS_A54) fim.push('Não conferido: a página tem ' + todos.length + ' elementos; o onclick por propriedade dos que passam de ' + MAX_ELEMENTOS_A54 + ' não foi olhado');
    return fim;
  } catch (e) { return { erro: ERRO_DOC_A54 }; }
}
