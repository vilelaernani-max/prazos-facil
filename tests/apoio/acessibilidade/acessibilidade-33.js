// A mesma ação tem o mesmo nome e o mesmo ícone em todo o app: vocabulário conferido, sem passar em branco (acessibilidade 33). Onde a descrição da regra e esta nota divergem, vale a nota: `rotuloA33` e `conferirNomesIguaisA33` seguem com o mesmo método, mas o código do arquivo de regras falhava em seis pontos: (1) `rotulo("xx")`, de uma ação que não existe, subia com `TypeError` do motor, e `rotulo("__proto__")` devolvia o texto "undefined" para o botão (agora a ação que não está no vocabulário próprio dá um erro em português que diz qual é, e só vale chave que o vocabulário tem de verdade); (2) a lista de telas vazia voltava "tudo certo" sem ter aberto tela nenhuma, e `null` subia com `TypeError` (agora volta `{ erro }`, com teto de 300 telas); (3) o ícone só era conferido entre ações diferentes: a MESMA ação com ícones diferentes em duas telas (lixeira numa, X na outra) passava, e a regra pede o mesmo nome E o mesmo ícone (agora é achado), e o `xlink:href` dos ícones antigos também é lido; (4) um vocabulário com a mesma palavra em duas ações, ou fora do formato, era engolido pelo `Map` sem aviso (agora volta `{ erro }`); (5) "Alterar senha" era acusado como se fosse "Editar" (agora a lista `excecoes` guarda os nomes próprios que valem como estão, comparados inteiros, sem acento nem caixa); (6) botão `hidden` contava como uso. `decidirNomesA33` é a decisão sozinha, sobre a lista de usos `{ rota, nome, icone }`, para testar sem navegador. Depois do ataque da leva 19: (7) a primeira palavra agora é a primeira palavra de verdade, sem ícone, pontuação nem invisível na frente ou colados ("🗑️ Excluir", "Excluir…", "Excluir?"); (8) o nome é o nome acessível (`aria-labelledby`, `aria-label`, o `value` só de `input` de botão, o texto à vista sem `svg` nem `aria-hidden`, o `alt` das imagens e por fim o `title`), e `value` de `<button>` não é nome; `input type=button` e `reset` entram; (9) botão ou link sem nome nenhum é acusado, não passa em silêncio; (10) `excecoes` vale também para o começo do nome ("tirar foto" cobre "Tirar foto do imóvel"), aceita um texto só e recusa o que não é lista nem texto; (11) botão com `display:none` ou `aria-hidden` não conta como uso. Limites: só a primeira palavra do nome vale (como na regra), então "Tirar foto", "Gravar áudio" e "Criar conta" são acusados até entrarem em `excecoes`; o ícone vem de `use href`, `xlink:href` e `data-icone` (imagem `img src` e ícone de CSS não são lidos), e dois ícones que significam a mesma coisa (X em Fechar e em Cancelar) saem como "ações diferentes"; o complemento de `rotulo` que não é texto (número, `null`) é ignorado sem aviso; no máximo 300 telas e 20.000 botões por tela, e o que passa disso não é conferido. Ainda não provado: o nome lido pelo leitor de tela de verdade.
const VOCABULARIO_A33 = { apagar: ['Apagar', 'excluir', 'deletar', 'eliminar'], remover: ['Remover', 'tirar'], salvar: ['Salvar', 'gravar', 'guardar'], editar: ['Editar', 'alterar', 'modificar'], novo: ['Novo', 'nova', 'adicionar', 'criar', 'incluir', 'cadastrar'], buscar: ['Buscar', 'pesquisar', 'procurar'], baixar: ['Baixar', 'download'], enviar: ['Enviar', 'mandar'] };
const ERRO_TELAS_A33 = 'Não deu para conferir: passe de 1 a 300 telas, cada uma como { rota: "texto", doc: página }.';
const ERRO_VOCAB_A33 = 'Não deu para conferir: o vocabulário é { acao: ["Palavra do app", "palavra proibida", ...] }, sem a mesma palavra em duas ações.';
const MAX_TELAS_A33 = 300, MAX_BOTOES_A33 = 20000;
const semA33 = (s) => String(s).normalize('NFD').replace(/\u200b/g, ' ').replace(/[\p{Diacritic}\p{Cf}]/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
// A primeira palavra de verdade: letras e números, sem ícone, pontuação nem invisível na frente ou colados ("🗑️ Excluir", "Excluir…").
const palavraA33 = (completo) => (completo.match(/[\p{L}\p{N}]+/u) || [''])[0];
// O nome que o leitor de tela diz: aria-labelledby, aria-label, value de input (botão não usa value), o texto à vista (sem svg nem aria-hidden, com o alt das imagens) e por último o title.
function nomeA33(el) {
  const raiz = el.getRootNode(), porId = (i) => (raiz.querySelector ? raiz.querySelector('[id="' + i.replace(/["\\]/g, '\\$&') + '"]') : null);
  const ref = (el.getAttribute('aria-labelledby') || '').split(/\s+/).filter(Boolean).map(porId).filter(Boolean).map((x) => x.textContent).join(' ').trim();
  const dentro = (n) => (n.nodeType === 3 ? n.data : n.nodeType !== 1 || n.hidden || n.getAttribute('aria-hidden') === 'true' || /^(svg|script|style)$/i.test(n.localName) ? '' : n.localName === 'img' ? n.getAttribute('alt') || '' : [...n.childNodes].map(dentro).join(' '));
  const valor = el.localName === 'input' && /^(button|submit|reset)$/i.test(el.type) ? el.getAttribute('value') : '';
  return (ref || (el.getAttribute('aria-label') || '').trim() || (valor || '').trim() || dentro(el).replace(/\s+/g, ' ').trim() || (el.getAttribute('title') || '').trim()).slice(0, 200);
}
function vocabOkA33(v) {
  try {
    if (v === null || typeof v !== 'object' || Array.isArray(v)) return false;
    const chaves = Object.keys(v), vistas = new Set();
    if (chaves.length < 1 || chaves.length > 50) return false;
    for (const k of chaves) {
      if (!Array.isArray(v[k]) || v[k].length < 1 || v[k].length > 30) return false;
      for (const p of v[k]) { if (typeof p !== 'string' || !semA33(p) || /\s/.test(semA33(p)) || vistas.has(semA33(p))) return false; vistas.add(semA33(p)); }
    }
    return true;
  } catch (e) { return false; }
}
// No código: o rótulo sempre sai daqui. rotuloA33('apagar', 'Maria') -> "Apagar Maria"
function rotuloA33(acao, resto, vocab) {
  const v = vocab === undefined ? VOCABULARIO_A33 : vocab;
  if (!vocabOkA33(v) || typeof acao !== 'string' || !Object.prototype.hasOwnProperty.call(v, acao)) throw new Error('A ação "' + (typeof acao === 'string' ? acao.replace(/[\p{Cc}\p{Cf}]/gu, '').slice(0, 30) : typeof acao) + '" não está no vocabulário de nomes do app.');
  const r = typeof resto === 'string' ? [...resto.replace(/\s+/g, ' ').trim()].slice(0, 120).join('') : '';
  return (v[acao][0] + ' ' + r).trim();
}
// A decisão: usos = [{ rota, nome, icone }]. Devolve a lista de achados.
function decidirNomesA33(usos, vocab, excecoes) {
  try {
  if (!Array.isArray(usos) || !vocabOkA33(vocab)) return { erro: ERRO_VOCAB_A33 };
  const grupoDe = new Map(), porAcao = new Map(), iconesPorAcao = new Map(), iconesPorIcone = new Map(), erros = [];
  const ex = [...(Array.isArray(excecoes) ? excecoes : [])].filter((e) => typeof e === 'string').map(semA33).filter(Boolean);
  for (const [acao, palavras] of Object.entries(vocab)) for (const p of palavras) grupoDe.set(semA33(p), acao);
  const anotar = (mapa, k, valor, rota) => { if (!mapa.has(k)) mapa.set(k, new Map()); const m = mapa.get(k); if (!m.has(valor)) m.set(valor, new Set()); m.get(valor).add(rota); };
  for (const uso of usos) {
    if (uso === null || typeof uso !== 'object') continue;
    const { rota, nome, icone } = uso;
    const completo = semA33(nome), primeira = palavraA33(completo), canon = (a) => semA33(vocab[a][0]);
    if (ex.some((e) => completo === e || completo.startsWith(e + ' '))) continue;
    const acao = grupoDe.get(primeira);
    if (acao) anotar(porAcao, acao, /^nov[ao]$/.test(primeira) && /^nov[ao]$/.test(canon(acao)) ? canon(acao) : primeira, rota);
    if (icone && primeira) { anotar(iconesPorIcone, icone, acao || primeira, rota); if (acao) anotar(iconesPorAcao, acao, icone, rota); }
  }
  const lista = (m) => [...m].map(([p, rotas]) => '"' + String(p).slice(0, 30) + '" em ' + [...rotas].slice(0, 5).join(', ')).join('; ');
  for (const [acao, m] of porAcao) if ([...m.keys()].some((p) => p !== semA33(vocab[acao][0]))) erros.push(acao + ': use só "' + vocab[acao][0] + '" (' + lista(m) + ')');
  for (const [icone, m] of iconesPorIcone) if (m.size > 1) erros.push('ícone ' + String(icone).slice(0, 30) + ' com ações diferentes (' + lista(m) + ')');
  for (const [acao, m] of iconesPorAcao) if (m.size > 1) erros.push(acao + ': a mesma ação com ícones diferentes (' + lista(m) + ')');
  return erros;
  } catch (e) { return { erro: ERRO_VOCAB_A33 }; }
}
function conferirNomesIguaisA33(telas, vocab, excecoes) {
  try {
    const v = vocab === undefined ? VOCABULARIO_A33 : vocab;
    if (!vocabOkA33(v)) return { erro: ERRO_VOCAB_A33 };
    if (!Array.isArray(telas) || telas.length < 1 || telas.length > MAX_TELAS_A33) return { erro: ERRO_TELAS_A33 };
    const usos = [];
    for (const t of telas) {
      if (t === null || typeof t !== 'object' || typeof t.rota !== 'string' || t.doc === null || typeof t.doc !== 'object' || typeof t.doc.querySelectorAll !== 'function') return { erro: ERRO_TELAS_A33 };
      for (const el of [...t.doc.querySelectorAll('button, a[href], [role="button"], [role="menuitem"], input[type="submit"], input[type="button"], input[type="reset"]')].slice(0, MAX_BOTOES_A33)) {
        if (el.closest('[hidden], [aria-hidden="true"]') || (el.isConnected && el.checkVisibility && !el.checkVisibility())) continue;
        const nome = nomeA33(el);
        const uso = el.querySelector('use'), ref = uso ? (uso.getAttribute('href') || uso.getAttribute('xlink:href')) : null;
        const icone = ref || (el.querySelector('[data-icone]') ? el.querySelector('[data-icone]').dataset.icone : null) || el.dataset.icone || null;
        usos.push({ rota: t.rota.slice(0, 40), nome, icone });
      }
    }
    if (excecoes !== undefined && excecoes !== null && typeof excecoes !== 'string' && !Array.isArray(excecoes)) return { erro: ERRO_VOCAB_A33 };
    const achados = decidirNomesA33(usos, v, typeof excecoes === 'string' ? [excecoes] : excecoes);
    if (!Array.isArray(achados)) return achados;
    const semNome = usos.filter((u) => !u.nome).map((u) => u.rota);
    if (semNome.length) achados.push('botão ou link sem nome (nem texto, nem aria-label, nem alt, nem title) em ' + [...new Set(semNome)].slice(0, 5).join(', '));
    return achados;
  } catch (e) { return { erro: ERRO_TELAS_A33 }; }
}
