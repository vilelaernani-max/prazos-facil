// Tela de ajustes em grupos que se acham (design 48). Onde a descrição da regra e esta nota divergem, vale a nota: no CSS do arquivo de regras a linha é `display: flex; justify-content: space-between` sem `min-width: 0` nem quebra de palavra, então um valor comprido ("Último em 28/11 às 22h", um e-mail de 60 letras sem espaço) empurra a linha para fora da tela e a tela de ajustes rola de lado (medido num Chromium de 320 px), e a linha de 52 px não cresce quando o nome ou o valor quebra em duas linhas (o texto encosta na borda). A regra também é de decisão, que o código não conferia: "poucos grupos com título", "o valor atual à direita", "sem botão Salvar", "o que é perigoso fica sozinho no fim", "a versão por último". `montarAjustesD48(doc, { grupos, versao })` monta a tela com `textContent`: de 1 a 7 grupos `{ id, titulo, linhas, perigo? }` com até 12 linhas `{ texto, valor?, href?, liga?: { marcada, aoMudar } }`; só o grupo marcado `perigo` (e só o último) aceita as linhas de Sair e Apagar; a versão (até 20 letras) vai por último em letra pequena; o interruptor é `input` com `role="switch"` dentro de `label`. `conferirAjustesD48(doc)` mede a tela pronta: de 1 a 7 grupos, cada um com título (`h2`) ligado por `aria-labelledby` a um id que existe; linha de 44 px ou mais e valor encostado à direita; texto que passa da linha ou da tela; botão "Salvar" (ligar e desligar salva sozinho); interruptor sem `role="switch"` ou sem nome; linha de Sair, Apagar ou Excluir fora do último grupo, ou o último grupo com outra coisa; a cor do grupo perigoso com 4,5:1 sobre o fundo dele; e a versão depois de tudo. O CSS (`design-48.css`, só dentro de `.ajustes-d48`) põe o `min-width: 0` e a quebra de palavra no nome e no valor, e a linha cresce com o texto. Limites conhecidos: "valor atual" que a tela mostra errado é do código que chama; "opção com várias escolhas abre uma tela própria" é do roteamento e não é medido; o aviso antes de Apagar a conta é regra à parte.
const ERRO_DOC_D48 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_TELA_D48 = 'Ajustes inválidos: passe { grupos: de 1 a 7 de { id (letras e números), titulo (até 40 letras), linhas (até 12 de { texto (até 60 letras), valor? (até 80), href? (do site), liga? { marcada, aoMudar? } }), perigo? (só o último) }, versao? (até 20 letras) }.';
const PERIGO_D48 = /^(sair|apagar|excluir|encerrar|deletar|remover) /i;
const docOkD48 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelectorAll === 'function';
const vistoD48 = (el) => { try { const r = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true }) && r.width > 0 && r.height > 0; } catch (e) { return false; } };
const limparD48 = (t) => (typeof t === 'string' ? t.normalize('NFC').replace(/[\p{Cc}\p{Cf}ㅤᅟᅠﾠ⠀͏]/gu, ' ').replace(/\s+/g, ' ').trim() : '');
const cabeD48 = (t, max) => limparD48(t) !== '' && Array.from(limparD48(t)).length <= max;
const nossoD48 = (h) => typeof h === 'string' && h.length > 0 && h.length <= 200 && /^[/#]/.test(h) && !h.startsWith('//') && !/[\p{Cc}\s"'<>\\]/u.test(h);
const nomeD48 = (el) => (el.textContent || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 30);
const corD48 = (s) => (s.match(/[\d.]+/g) || []).map(Number);
const luzD48 = (c) => { const [r, g, b] = c.slice(0, 3).map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
function fundoD48(el, win) { for (let p = el; p; p = p.parentElement) { const c = corD48(win.getComputedStyle(p).backgroundColor); if (c.length === 3 || (c.length === 4 && c[3] > 0.99)) return c; } return [255, 255, 255]; }

function montarAjustesD48(doc, dados) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.createElement !== 'function') return { erro: ERRO_DOC_D48 };
    if (dados === null || typeof dados !== 'object' || !Array.isArray(dados.grupos) || dados.grupos.length < 1 || dados.grupos.length > 7) return { erro: ERRO_TELA_D48 };
    if (dados.versao !== undefined && !cabeD48(dados.versao, 20)) return { erro: ERRO_TELA_D48 };
    const ids = new Set();
    for (const [i, g] of dados.grupos.entries()) {
      if (g === null || typeof g !== 'object' || typeof g.id !== 'string' || !/^[A-Za-z0-9]{1,30}$/.test(g.id) || ids.has(g.id) || !cabeD48(g.titulo, 40) || !Array.isArray(g.linhas) || g.linhas.length < 1 || g.linhas.length > 12) return { erro: ERRO_TELA_D48 };
      ids.add(g.id);
      if (g.perigo !== undefined && (typeof g.perigo !== 'boolean' || (g.perigo && i !== dados.grupos.length - 1))) return { erro: ERRO_TELA_D48 };
      for (const l of g.linhas) {
        if (l === null || typeof l !== 'object' || !cabeD48(l.texto, 60) || (l.valor !== undefined && !cabeD48(l.valor, 80)) || (l.href !== undefined && !nossoD48(l.href)) || (l.liga !== undefined && (l.liga === null || typeof l.liga !== 'object' || typeof l.liga.marcada !== 'boolean' || (l.liga.aoMudar !== undefined && typeof l.liga.aoMudar !== 'function')))) return { erro: ERRO_TELA_D48 };
        if (PERIGO_D48.test(limparD48(l.texto) + ' ') !== (g.perigo === true) && PERIGO_D48.test(limparD48(l.texto) + ' ')) return { erro: ERRO_TELA_D48 };
      }
    }
    const fazer = (tag, classe, texto) => { const e = doc.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
    const raiz = fazer('div', 'ajustes-d48');
    for (const g of dados.grupos) {
      const s = fazer('section', g.perigo ? 'perigo-d48' : ''), h = fazer('h2', '', limparD48(g.titulo)), ul = fazer('ul');
      h.id = 'ajustes-d48-' + g.id; s.setAttribute('aria-labelledby', h.id);
      for (const l of g.linhas) {
        const li = fazer('li'), nome = fazer('span', 'nome-d48', limparD48(l.texto)), valor = l.valor === undefined ? null : fazer('span', 'valor-d48', limparD48(l.valor));
        let linha;
        if (l.liga) { linha = fazer('label'); const i = fazer('input'); i.type = 'checkbox'; i.setAttribute('role', 'switch'); i.checked = l.liga.marcada; if (l.liga.aoMudar) i.addEventListener('change', () => l.liga.aoMudar(i.checked)); linha.append(nome, i); }
        else { linha = fazer(l.href ? 'a' : 'button'); if (l.href) linha.setAttribute('href', l.href); else linha.type = 'button'; linha.append(nome); if (valor) linha.append(valor); }
        li.append(linha); ul.append(li);
      }
      s.append(h, ul); raiz.append(s);
    }
    if (dados.versao !== undefined) raiz.append(fazer('p', 'versao-d48', limparD48(dados.versao)));
    return raiz;
  } catch (e) { return { erro: ERRO_TELA_D48 }; }
}

// Devolve a lista de achados ou { erro }.
function conferirAjustesD48(doc) {
  try {
    if (!docOkD48(doc)) return { erro: ERRO_DOC_D48 };
    const raizes = [...doc.querySelectorAll('.ajustes-d48, .ajustes, [data-ajustes]')].filter(vistoD48);
    if (!raizes.length) return ['Não achei a tela de ajustes (.ajustes-d48, .ajustes ou [data-ajustes]).'];
    const raiz = raizes[0].matches('section') ? raizes[0].parentElement : raizes[0];
    const win = doc.defaultView, vw = win.innerWidth, achados = [], grupos = [...new Set(raizes.flatMap((r) => (r.matches('section') ? [r] : [...r.querySelectorAll('section')])))].filter(vistoD48).slice(0, 50);
    const R = raiz.getBoundingClientRect();
    if (grupos.length < 1 || grupos.length > 7) achados.push('A tela tem ' + grupos.length + ' grupos; o certo são poucos (de 1 a 7) com título claro.');
    for (const g of grupos) {
      const h = g.querySelector('h2'), nomeG = h ? h.textContent.trim().slice(0, 30) : 'sem título';
      if (!h) achados.push('Um grupo não tem título (h2).');
      else if (g.getAttribute('aria-labelledby') !== h.id || !h.id || !doc.getElementById(h.id)) achados.push('O grupo "' + nomeG + '" não está ligado ao título por aria-labelledby: quem usa leitor de tela não ouve o nome do grupo.');
      for (const l of [...g.querySelectorAll('li > :is(a, label, button)')].filter(vistoD48).slice(0, 100)) {
        const r = l.getBoundingClientRect(), v = l.querySelector('.valor-d48, .valor');
        if (r.height < 43.5) achados.push('A linha "' + nomeD48(l) + '" tem ' + Math.round(r.height) + ' px de altura; o toque pede 44.');
        if (r.right > vw + 0.5 || l.scrollWidth > l.clientWidth + 1 || [...l.querySelectorAll('*')].some((e) => e.getBoundingClientRect().right > r.right + 0.5)) achados.push('A linha "' + nomeD48(l) + '" passa da largura do espaço que tem: o valor comprido não quebra.');
        else if (v && vistoD48(v) && r.right - v.getBoundingClientRect().right > 24) achados.push('O valor de "' + nomeD48(l.firstElementChild || l) + '" não fica à direita da linha.');
        const sw = l.querySelector('input[type=checkbox]');
        if (sw && sw.getAttribute('role') !== 'switch') achados.push('O liga e desliga "' + nomeD48(l) + '" não tem role="switch": quem usa leitor de tela ouve uma caixa de marcar.');
        if (sw && ![...sw.labels].some((x) => x.textContent.trim()) && !sw.getAttribute('aria-label')) achados.push('O interruptor não tem nome.');
      }
    }
    for (const b of [...raiz.querySelectorAll('button, [role=button], input[type=submit]')].filter(vistoD48)) if (/\bsalvar\b/i.test(b.textContent + ' ' + (b.value || ''))) achados.push('A tela tem o botão "' + nomeD48(b) + '": liga e desliga muda na hora e salva sozinho, sem botão Salvar.');
    const ultimo = grupos[grupos.length - 1];
    for (const g of grupos) {
      const linhas = [...g.querySelectorAll('li > :is(a, label, button)')], perigosas = linhas.filter((l) => PERIGO_D48.test(l.textContent.trim() + ' ') || l.matches('.perigo, .perigo-d48 *'));
      if (g !== ultimo && perigosas.length) achados.push('A linha "' + nomeD48(perigosas[0]) + '" está num grupo do meio: Sair e Apagar ficam sozinhos no fim, para ninguém tocar por engano.');
      if (g === ultimo && perigosas.length && perigosas.length < linhas.length) achados.push('O último grupo mistura Sair ou Apagar com outras opções: deixe o que é perigoso sozinho.');
      if (g === ultimo && perigosas.length) for (const l of perigosas) { const c = corD48(win.getComputedStyle(l).color), f = fundoD48(l, win), [a, b] = [luzD48(c), luzD48(f)].sort((x, y) => y - x); if ((a + 0.05) / (b + 0.05) < 4.5) achados.push('A linha "' + nomeD48(l) + '" dá ' + ((a + 0.05) / (b + 0.05)).toFixed(2).replace('.', ',') + ':1 de contraste; precisa de 4,5:1.'); }
    }
    const versao = [...raiz.querySelectorAll('p, small, footer')].filter(vistoD48).find((x) => /vers[ãa]o\s*[\d.]/i.test(x.textContent));
    if (!versao) achados.push('Falta a versão do app no fim, em letra pequena.');
    else if (versao.getBoundingClientRect().top < (ultimo ? ultimo.getBoundingClientRect().bottom : R.top)) achados.push('A versão aparece antes do último grupo: ela vai por último.');
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D48 }; }
}
