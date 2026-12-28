// O que a pessoa digita na busca não fica guardado (privacidade 50). Diferenças para o código do arquivo de regras (o SQL roda como está, provado em tests/referencia9.test.mjs): (1) o termo ia como veio: com letra
// invisível no meio ou acento solto, a busca não achava o que a pessoa via; agora o termo vira NFC, sem invisíveis e com um espaço só, e não passa de 100 letras (o limite do banco); (2) quem digita rápido recebia a resposta
// do termo antigo por cima da do novo (a rede responde fora de ordem): `criarBuscador` devolve `null` para a resposta que já foi superada; (3) o link antigo com o termo no endereço só era limpo se o termo estivesse em `?q=`:
// este app (e todo PWA com rota por `#/`) usa `#/clientes?q=ana`, e `Q=` com maiúscula também passava; agora limpa nos dois lugares e sem olhar a caixa da letra; (4) o conferidor do CI deixava passar o termo em `.or(`
// com modelo de texto (`.or(\`nome.ilike.%${t}%\`)`), em `fetch('/buscar?q=' + t)`, em `history.pushState`/`replaceState` e em `rpc` com parênteses dentro dos argumentos (`.rpc('x', { termo: t.trim() }, { get: true })`
// parava no primeiro `)`), e acusava o que estava só em comentário; agora acha esses casos e ignora comentário.
const ESPACOS_BUSCA = new RegExp('[\\t\\n\\v\\f\\r \\u0085\\u00a0\\u1680\\u2000-\\u200a\\u2028\\u2029\\u202f\\u205f\\u3000]', 'g');
const INVISIVEIS_BUSCA = new RegExp('[\\u0000-\\u001f\\u007f-\\u009f\\u00ad\\u034f\\u0600-\\u0605\\u061c\\u06dd\\u070f\\u115f\\u1160\\u17b4\\u17b5\\u180b-\\u180f\\u200b-\\u200f\\u202a-\\u202e\\u2060-\\u206f\\u2800\\u3164\\ufe00-\\ufe0f\\ufeff\\uffa0\\ufff9-\\ufffc\\u{e0000}-\\u{e007f}\\u{e0100}-\\u{e01ef}]', 'gu');
// Espaço de qualquer tipo vira espaço (antes de tirar os invisíveis, senão "Ana<tab>Souza" vira "AnaSouza"); o corte em 100 conta letras inteiras
const limparTermo = (t) => [...String(t ?? '').replace(ESPACOS_BUSCA, ' ').replace(INVISIVEIS_BUSCA, '').normalize('NFC').replace(/ +/g, ' ').trim()].slice(0, 100).join('').trim();

async function buscar(supabase, termo) {
  const t = limparTermo(termo);
  if (t.length < 2) return [];
  // rpc manda os argumentos no corpo (POST); com { get: true } o termo iria para os registros de acesso
  const { data, error } = await supabase.rpc('buscar_clientes', { termo: t });
  if (error) throw error;
  return data;
}

// Quem digita rápido: a resposta de um termo já superado vira `null` e a tela a ignora
function criarBuscador(supabase) {
  let ultima = 0;
  return async (termo) => { const minha = ++ultima; try { const r = await buscar(supabase, termo); return minha === ultima ? r : null; } catch (e) { if (minha === ultima) throw e; return null; } };     // a resposta superada nunca rejeita
}

// "Buscas recentes" só na memória da página: somem ao fechar, nunca vão para o disco nem para o servidor
function criarRecentes(maximo = 5) {
  let lista = [];
  return {
    lembrar(t) { const v = limparTermo(t); if (v.length >= 2) lista = [v, ...lista.filter((x) => x !== v)].slice(0, maximo); },
    ver() { return [...lista]; },
    esquecer() { lista = []; },
  };
}

// Se alguém abriu um link antigo com o termo no endereço (`?q=`, `#q=` ou, nas rotas por `#/`, `#/clientes?q=`), o termo sai do endereço (e do histórico daquela entrada). O resto do endereço fica como veio.
const NOMES_DE_TERMO = ['q', 'busca', 'termo', 'search', 'query', 'pesquisa', 's', 'filtro', 'nome', 'cpf', 'email', 'telefone', 'texto', 'palavra', 'keyword'];
function tirarTermoDoEndereco(loc = globalThis.location, hist = globalThis.history, nomes = NOMES_DE_TERMO) {
  const url = new URL(loc.href);
  const decodificar = (s) => { try { return decodeURIComponent(s.replace(/\+/g, ' ')); } catch { return s; } };
  let termo = null;
  const tirar = (bruto) => bruto.split('&').filter((par) => {
    const i = par.indexOf('='), nome = decodificar(i === -1 ? par : par.slice(0, i)).replace(/\[\]$/, '').toLowerCase();
    if (!par || !nomes.includes(nome)) return true;
    termo ??= decodificar(i === -1 ? '' : par.slice(i + 1)); return false;
  }).join('&');
  const busca = tirar(url.search.slice(1));
  let hash = url.hash;
  const h = hash.indexOf('?'), dentro = h !== -1 ? h + 1 : /^#[^/?]*=/.test(hash) ? 1 : -1;
  if (dentro !== -1) { const resto = tirar(hash.slice(dentro)); hash = hash.slice(0, h !== -1 ? h : 1) + (resto ? (h !== -1 ? '?' : '') + resto : ''); if (hash === '#') hash = ''; }
  if (termo === null) return null;
  hist.replaceState(hist.state, '', url.pathname + (busca ? '?' + busca : '') + hash);
  return termo;
}

// Para o CI: termo da busca no endereço da chamada, no endereço da página ou guardado no aparelho
function buscaGuardadaNoCodigo(fonte) {
  const regras = [
    [/\.(ilike|like|textSearch|match)\(\s*['"`]\w+['"`]\s*,(?!\s*['"`][^'"`$]*['"`]\s*\))/, 'filtro montado com o termo vai no endereço da chamada'],
    [/\.or\([^\n]*(\$\{|['"`]\s*\+)|\.filter\(\s*['"`]\w+['"`]\s*,\s*['"`]i?like['"`]\s*,(?!\s*['"`][^'"`$]*['"`]\s*\))/, 'filtro montado com o termo (.or, .filter) vai no endereço da chamada'],
    [/\.rpc\(.*\{\s*get\s*:\s*true/, 'rpc com get: true manda o termo no endereço'],
    [/fetch\(\s*[^)\n]*[?&](q|busca|termo|search|pesquisa|query|s|filtro|nome|cpf|email|telefone)=/i, 'termo de busca no endereço de uma chamada fetch'],
    [/(localStorage|sessionStorage|indexedDB|idb)\W[^\n]*(busca|recentes|termo|search|query)/i, 'termo de busca guardado no aparelho'],
    [/searchParams\.(set|append)\(\s*['"`](q|busca|termo|search|pesquisa|query|s|filtro)['"`]|location\.(search|hash)\s*=[^\n]*(busca|termo|search|query|q=)|history\.(pushState|replaceState)\([^\n]*[?&#](q|busca|termo|search|pesquisa|query|s|filtro)=/i, 'termo de busca no endereço da página'],
  ];
  const achados = [];
  // Chamada quebrada em várias linhas: enquanto os parênteses da linha não fecham, junta as seguintes (até 3) com espaço; só vale o achado que começa na linha de cima.
  const linhas = fonte.split('\n').map((l) => (/^\s*(\/\/|\*|\/\*)/.test(l) ? '' : l)), saldo = (t) => (t.match(/[([{]/g) || []).length - (t.match(/[)\]}]/g) || []).length;
  linhas.forEach((linha, i) => {
    let janela = linha, j = i;
    while (saldo(janela) > 0 && j < i + 3 && j + 1 < linhas.length) janela += ' ' + linhas[++j];
    janela = janela.replace(/\s+/g, ' ');
    const ate = linha.replace(/\s+/g, ' ').length;
    for (const [re, problema] of regras) { const m = re.exec(janela); if (m && m.index < ate) achados.push({ linha: i + 1, problema }); }
  });
  return achados;
}
