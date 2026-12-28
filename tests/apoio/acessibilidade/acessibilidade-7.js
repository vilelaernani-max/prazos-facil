// Ajuda sempre no mesmo lugar: menu que não cai com item ruim e conferência que não passa em branco (acessibilidade 7). Onde a descrição da regra e esta nota divergem, vale a nota: `montarMenuDaTelaA7` e `conferirAjudaNoMesmoLugarA7` seguem com o mesmo método, mas o código do arquivo de regras falhava em cinco pontos: (1) a lista de telas vazia (`[]`) voltava "nenhum erro", sem ter conferido nada, e `null` subia com `TypeError` (agora volta `{ erro }`, com teto de 300 telas); (2) a Ajuda escondida (`hidden`, `aria-hidden`, `disabled`, `inert`) contava como presente: o leitor de tela e o teclado não chegam nela (agora é achado; o menu fechado não conta como escondido, porque o menu fecha de propósito); (3) duas Ajudas no mesmo menu só eram vistas se a segunda não fosse a última (agora é achado "mais de uma Ajuda"); (4) `montarMenuDaTela(menu, null)` ou um item `null` derrubava o menu da tela inteira, e um item sem função de clique ou sem texto ficava solto (agora o item ruim é pulado, o texto é limpo e cortado em 60 letras, no máximo 12 itens, e um item chamado "Ajuda" não duplica a Ajuda fixa); (5) o endereço da Ajuda era comparado pelo texto do atributo: `#/ajuda` com espaço de sobra ou em outra caixa passava ou falhava sem explicação (agora o texto e o endereço são aparados e a mensagem diz o que veio). O texto do item entra com `textContent`, nunca como HTML. Depois do ataque da leva 19: (6) a Ajuda escondida por CSS (`display:none`, `visibility:hidden`, `opacity:0`, `pointer-events:none`) é achado, e com o menu aberto também a Ajuda jogada para fora da tela, de 1 px ou coberta por outro elemento (medido na página aberta no navegador; o menu fechado de propósito nunca conta); (7) a Ajuda tem de ser `<a href>` (um `div` com a classe não leva o teclado) e não pode ter `tabindex=-1`; (8) a Ajuda tem de ser o último de todos os itens do menu, também de `menuitemcheckbox`, `menuitemradio`, `a[href]` e `button` sem papel. Limites: o menu é o que está em `.topo [role="menu"]`; a ordem "Ajuda por último" vale para o que está no HTML do menu; `montarMenuDaTela` corta o texto em 60 letras e descarta do 13º item em diante SEM avisar (o retorno é só a quantidade montada: compare com o que mandou), e um item com "Ajuda" escrito com letra de outro alfabeto (homóglifo) não é filtrado e duplica a Ajuda. Ainda não provado: o menu aberto com o leitor de tela de verdade.
const AJUDA_A7 = { texto: 'Ajuda', href: '#/ajuda' };
const MAX_ITENS_A7 = 12, MAX_TELAS_A7 = 300, MAX_LETRAS_A7 = 60;
const ERRO_TELAS_A7 = 'Não deu para conferir: passe de 1 a 300 telas, cada uma como { rota: "texto", doc: página }.';
const limparA7 = (t) => (typeof t === 'string' ? t.slice(0, 500).normalize('NFC').replace(/\p{Cc}/gu, ' ').replace(/[\p{Cf}ㅤᅟᅠﾠ⠀͏᠎]/gu, '').replace(/\s+/g, ' ').trim().slice(0, MAX_LETRAS_A7) : '');

function montarMenuDaTelaA7(menu, itensDaTela) {
  try {
    if (menu === null || typeof menu !== 'object' || typeof menu.replaceChildren !== 'function' || !menu.ownerDocument) return { erro: 'Não deu para montar o menu: passe o elemento do menu.' };
    const d = menu.ownerDocument, lista = Array.isArray(itensDaTela) ? itensDaTela : [], novos = [];
    for (const item of lista) {
      if (novos.length >= MAX_ITENS_A7) break;
      if (item === null || typeof item !== 'object' || typeof item.acao !== 'function') continue;
      const texto = limparA7(item.texto);
      if (!texto || texto.toLowerCase() === AJUDA_A7.texto.toLowerCase()) continue;
      const b = d.createElement('button');
      b.type = 'button'; b.setAttribute('role', 'menuitem'); b.textContent = texto; b.onclick = item.acao;
      novos.push(b);
    }
    if (novos.length) { const hr = d.createElement('hr'); hr.setAttribute('role', 'separator'); novos.push(hr); }
    const a = d.createElement('a');
    a.setAttribute('role', 'menuitem'); a.className = 'menu-ajuda'; a.setAttribute('href', AJUDA_A7.href); a.textContent = AJUDA_A7.texto;
    novos.push(a);
    menu.replaceChildren(...novos);
    return novos.filter((n) => n.getAttribute('role') === 'menuitem').length;
  } catch (e) { return { erro: 'Não deu para montar o menu.' }; }
}

// Escondido de propósito (não o menu fechado): o próprio item ou um pai até o menu, por atributo ou por CSS (display, visibility, opacity, pointer-events); com o menu aberto, também a Ajuda jogada para fora da tela, de 1 px ou coberta por outro elemento.
function escondidoA7(el, menu) {
  const w = el.ownerDocument.defaultView;
  for (let p = el; p && p !== menu; p = p.parentElement) {
    if (p.hidden || p.inert || p.getAttribute('aria-hidden') === 'true' || p.disabled || p.getAttribute('aria-disabled') === 'true') return true;
    if (el.isConnected && w) { const s = w.getComputedStyle(p); if (s.display === 'none' || s.visibility === 'hidden' || s.opacity === '0' || s.pointerEvents === 'none') return true; }
  }
  if (el.isConnected && w && menu.checkVisibility && menu.checkVisibility({ checkVisibilityCSS: true })) {
    const r = el.getBoundingClientRect(), q = el.ownerDocument.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    if (r.right <= 0 || r.bottom <= 0 || r.width <= 1 || r.height <= 1) return true;
    if (q && !el.contains(q) && !q.contains(el)) return true;
  }
  return false;
}
function conferirAjudaNoMesmoLugarA7(telas) {
  try {
    if (!Array.isArray(telas) || telas.length < 1 || telas.length > MAX_TELAS_A7) return { erro: ERRO_TELAS_A7 };
    const erros = [];
    for (const t of telas) {
      if (t === null || typeof t !== 'object' || typeof t.rota !== 'string' || t.doc === null || typeof t.doc !== 'object' || typeof t.doc.querySelector !== 'function') return { erro: ERRO_TELAS_A7 };
      const rota = limparA7(t.rota) || '(sem nome)', menu = t.doc.querySelector('.topo [role="menu"]');
      const itens = menu ? [...menu.querySelectorAll('[role="menuitem"], [role="menuitemcheckbox"], [role="menuitemradio"], a[href], button')] : [];
      const ajudas = itens.filter((i) => i.classList.contains('menu-ajuda'));
      if (!ajudas.length) { erros.push(rota + ': sem Ajuda no menu do topo'); continue; }
      if (ajudas.length > 1) erros.push(rota + ': mais de uma Ajuda no menu');
      const ajuda = ajudas[0];
      if (escondidoA7(ajuda, menu)) erros.push(rota + ': a Ajuda está escondida (hidden, aria-hidden, desligada, CSS que a esconde, fora da tela ou coberta)');
      if (ajuda.localName !== 'a' || !ajuda.hasAttribute('href')) erros.push(rota + ': a Ajuda não é um link (<a href>): o teclado não chega nela');
      else if (ajuda.getAttribute('tabindex') === '-1') erros.push(rota + ': a Ajuda está fora do Tab (tabindex -1)');
      if (ajuda !== itens[itens.length - 1]) erros.push(rota + ': a Ajuda não é o último item');
      const texto = limparA7(ajuda.textContent), href = String(ajuda.getAttribute('href') || '').trim();
      if (texto !== AJUDA_A7.texto || href !== AJUDA_A7.href) erros.push(rota + ': a Ajuda mudou de nome ou de endereço ("' + texto + '", ' + limparA7(href) + ')');
    }
    return erros;
  } catch (e) { return { erro: ERRO_TELAS_A7 }; }
}
