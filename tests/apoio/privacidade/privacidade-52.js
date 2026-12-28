// O aparelho esquece o dado pessoal ao sair da conta (privacidade 52). Diferenças para o código do arquivo de regras (o SQL da lista roda como está, provado em tests/referencia9.test.mjs): (1) o `deleteDatabase` de um banco que
// a própria página ainda tem aberto fica "bloqueado", e o código tratava o bloqueio como sucesso: o banco local seguia no aparelho, a marca `limpeza_pendente` saía e a saída "terminava"; agora a página fecha os próprios
// bancos antes (`fecharBancos`), espera o apagar só alguns segundos e, se o banco ficou, conta como pendente e a marca fica para a abertura seguinte; (2) `signOut` e `desinscrever` sem internet podem não responder nunca, e
// a limpeza esperava por eles: agora cada um tem prazo (3 s) e a limpeza segue; (3) navegador sem `BroadcastChannel` (Safari antigo) quebrava a saída antes de apagar qualquer coisa; agora só deixa de avisar as outras abas;
// (4) sem `caches` (página sem HTTPS) ou sem `indexedDB` a limpeza dava falha para sempre; agora não há o que apagar; (5) dois toques em "Sair" rodavam duas limpezas e dois `irPara`: a segunda chamada devolve a primeira;
// (6) o conferidor do CI deixava passar `localStorage['x'] = ...`, `localStorage.x = ...`, `document.cookie = ...` e `openDB(...)` (a biblioteca idb), e acusava como achado o código que está só num comentário.
// Segunda rodada: (7) `localStorage.setItem('limpeza_pendente')` ficava fora de qualquer `try`: com o armazenamento cheio (QuotaExceededError) a saída rejeitava ANTES de sair do login, apagar e ir ao login; agora a marca é tentada, e se não couber a saída segue
// (apaga primeiro, e só depois de apagar tenta marcar de novo se algo ficou); (8) a chave com `*` não casava quebra de linha nem U+2028 (`.` do padrão): `cliente:Ana\nSouza` ficava no aparelho; agora casa tudo; (9) navegador sem `indexedDB.databases()` (o padrão com `*` não tem como ser listado)
// não apagava nada e a marca saía como se tivesse dado certo: agora conta como pendente e a marca fica; (10) o conferidor do CI também vê `setItem (...)` com espaço, `?.setItem`, `Object.assign(localStorage, ...)`, `window['localStorage']`, a cópia do armazenamento numa variável (`const s = localStorage`) e `new Dexie(...)`. Limite
// conhecido: o conferidor é uma busca no texto: nome que passa por várias variáveis, por outro arquivo ou por uma função, e `navigator.serviceWorker.register`, ele não vê; por isso o resultado "confira à mão" existe e a lista do banco continua sendo a fonte.
// Antes de aplicar o SQL da lista (`public.guardado_no_aparelho()`): ele usa o esquema `interno` e o papel `ci_conferencia` das regras 25 e 26; aplique essas antes.
// Uso: await sairDaConta({ supabase, guardados, desinscrever, fecharBancos: () => banco.close(), irPara }); na abertura: terminarLimpezaPendente(guardados); em cada aba: ouvirSaidaEmOutraAba(() => { banco.close(); irPara('/entrar'); }).
// A lista `guardados` é a de `public.guardado_no_aparelho()`, levada junto com o app na publicação.
const comoPadrao = (chave) => new RegExp('^' + chave.split('*').map((p) => p.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[\\s\\S]*') + '$');     // `*` casa qualquer coisa, inclusive quebra de linha
const casa = (chave, nome) => comoPadrao(chave).test(nome);
const comPrazo = (promessa, ms) => Promise.race([Promise.resolve(promessa), new Promise((_, nao) => setTimeout(() => nao(new Error('sem resposta')), ms))]);

function esperar(pedido, ms) {
  return new Promise((ok) => {
    let t;
    pedido.onsuccess = () => { clearTimeout(t); ok('apagado'); };
    pedido.onerror = () => { clearTimeout(t); ok('falhou'); };
    pedido.onblocked = () => { t = setTimeout(() => ok('pendente'), ms); };     // outra conexão aberta: o navegador apaga quando ela fechar, mas aqui ainda não saiu
  });
}

// Apaga do aparelho tudo o que a lista marca para sair. Devolve o que saiu, o que falhou e o que ficou pendente, sem parar no primeiro erro.
async function limparAparelho(guardados, a = globalThis, { espera = 3000 } = {}) {
  const apagados = [], falhas = [], pendentes = [];
  for (const g of guardados.filter((x) => x.apaga_ao_sair)) {
    try {
      if (g.lugar === 'localstorage' || g.lugar === 'sessionstorage') {
        const s = g.lugar === 'localstorage' ? a.localStorage : a.sessionStorage;
        const nomes = [];
        for (let i = 0; i < s.length; i++) if (casa(g.chave, s.key(i))) nomes.push(s.key(i));
        for (const n of nomes) { s.removeItem(n); apagados.push(`${g.lugar}:${n}`); }
      } else if (g.lugar === 'indexeddb' && a.indexedDB) {
        if (g.chave.includes('*') && !a.indexedDB.databases) { pendentes.push(`indexeddb:${g.chave} (este navegador não lista os bancos)`); continue; }     // sem lista não há como achar o que apagar: a marca fica
        const nomes = g.chave.includes('*')
          ? ((await a.indexedDB.databases()) ?? []).map((d) => d.name).filter((n) => casa(g.chave, n))
          : [g.chave];
        for (const n of nomes) {
          const r = await esperar(a.indexedDB.deleteDatabase(n), espera);
          (r === 'apagado' ? apagados : r === 'pendente' ? pendentes : falhas).push(`indexeddb:${n}`);
        }
      } else if (g.lugar === 'cache' && a.caches) {
        for (const n of (await a.caches.keys()).filter((n) => casa(g.chave, n))) { await a.caches.delete(n); apagados.push(`cache:${n}`); }
      }
    } catch (e) { falhas.push(`${g.lugar}:${g.chave} (${e.message})`); }
  }
  return { apagados, falhas, pendentes };
}

let saindo = null;
// Sair da conta: marca a saída, desliga as notificações, sai do login neste aparelho, avisa as outras abas, fecha os bancos desta página,
// apaga pela lista e só então tira a marca (se nada ficou) e vai para o login.
function sairDaConta({ supabase, guardados, desinscrever, fecharBancos, irPara, a = globalThis, prazo = 3000, espera = 3000 }) {
  saindo ??= (async () => {
    const marcar = () => { try { a.localStorage.setItem('limpeza_pendente', '1'); } catch { /* armazenamento cheio: a marca não cabe agora; apaga mesmo assim */ } };
    marcar();
    try { await comPrazo(desinscrever?.(), prazo); } catch { /* sem internet: a inscrição vence sozinha no servidor */ }
    try { await comPrazo(supabase.auth.signOut({ scope: 'local' }), prazo); } catch { /* sem internet: o token local sai pela lista */ }
    try { const canal = new a.BroadcastChannel('conta'); canal.postMessage('saiu'); canal.close(); } catch { /* sem canal: as outras abas ficam como estão */ }
    try { await fecharBancos?.(); } catch { /* o banco pode já estar fechado */ }
    const resultado = await limparAparelho(guardados, a, { espera });
    if (resultado.falhas.length === 0 && resultado.pendentes.length === 0) a.localStorage.removeItem('limpeza_pendente');
    else marcar();     // depois de apagar há espaço: se algo ficou, a marca tem de existir
    irPara?.('/entrar');
    return resultado;
  })().finally(() => { saindo = null; });
  return saindo;
}

// Na abertura do app, antes de ler qualquer dado local: se a última saída não terminou (aba fechada no meio, bateria acabou), termina agora.
async function terminarLimpezaPendente(guardados, a = globalThis, opcoes) {
  if (a.localStorage.getItem('limpeza_pendente') !== '1') return false;
  const r = await limparAparelho(guardados, a, opcoes);
  if (r.falhas.length === 0 && r.pendentes.length === 0) a.localStorage.removeItem('limpeza_pendente');
  return true;
}

// Em cada aba: quando outra aba sai da conta, esta fecha o banco local, limpa a memória e vai para o login.
function ouvirSaidaEmOutraAba(fecharTudo, a = globalThis) {
  let canal; try { canal = new a.BroadcastChannel('conta'); } catch { return () => {}; }
  canal.onmessage = (e) => { if (e.data === 'saiu') fecharTudo(); };
  return () => canal.close();
}

// No CI: o código não guarda no aparelho nada que não esteja na lista. Resolve const NOME = 'texto' e troca ${...} por *. Linha de comentário não conta.
function guardadoForaDoCatalogo(fonte, guardados) {
  const consts = Object.fromEntries([...fonte.matchAll(/const\s+([A-Za-z_$][\w$]*)\s*=\s*(['"`])([^'"`]*)\2/g)].map((m) => [m[1], m[3]]));
  const achar = [
    [/(localStorage|sessionStorage)\s*\??\.\s*setItem\s*\(\s*([^,)]+)/g, (m) => m[1].toLowerCase()],
    [/(localStorage|sessionStorage)\[\s*([^\]]+?)\s*\]\s*=(?!=)/g, (m) => m[1].toLowerCase()],
    [/(localStorage|sessionStorage)\.([A-Za-z_$][\w$]*)\s*=(?!=)/g, (m) => m[1].toLowerCase(), true],
    [/indexedDB\s*\??\.\s*open\s*\(\s*([^,)]+)/g, () => 'indexeddb'],
    [/\bopenDB\(\s*([^,)]+)/g, () => 'indexeddb'],
    [/\bnew\s+Dexie\(\s*([^,)]+)/g, () => 'indexeddb'],
    [/caches\s*\??\.\s*open\s*\(\s*([^,)]+)/g, () => 'cache'],
    [/(?<![\w$.])(?!(?:localStorage|sessionStorage)\b)[A-Za-z_$][\w$]*\s*\??\.\s*setItem\s*\(\s*([^,)]+)/g, () => 'localstorage'],   // `guardar.setItem(...)`: o armazenamento com outro nome; o lugar é o localStorage até alguém dizer o contrário (o catálogo diz)
    [/\bcookieStore\s*\??\.\s*set\s*\(/g, () => 'cookie', null, 'cookie (cookieStore): o aparelho não esquece sozinho; confira à mão'],
    [/document\.cookie\s*=(?!=)/g, () => 'cookie', null, 'cookie: o aparelho não esquece sozinho; confira à mão'],
    [/Object\.assign\(\s*(?:(?:window|self|globalThis)\.)?(localStorage|sessionStorage)\b/g, (m) => m[1].toLowerCase(), null, 'escrita em bloco (Object.assign): confira à mão'],
    [/\[\s*['"`](localStorage|sessionStorage)['"`]\s*\]/g, (m) => m[1].toLowerCase(), null, 'acesso por colchetes ao armazenamento: confira à mão'],
    [/(?<![=!<>])=\s*(?:(?:window|self|globalThis)\.)?(localStorage|sessionStorage)\s*(?=[;,)]|$)/g, (m) => m[1].toLowerCase(), null, 'cópia do armazenamento numa variável: confira à mão'],
  ];
  const problemas = [];
  // Chamada quebrada em várias linhas: enquanto os parênteses da linha não fecham, junta as seguintes (até 3) com espaço; só vale o achado que começa na linha de cima.
  const linhas = fonte.split('\n').map((l) => (/^\s*(\/\/|\*|\/\*)/.test(l) ? '' : l)), saldo = (t) => (t.match(/[([{]/g) || []).length - (t.match(/[)\]}]/g) || []).length;
  linhas.forEach((original, i) => {
    let linha = original, j = i;
    while (saldo(linha) > 0 && j < i + 3 && j + 1 < linhas.length) linha += ' ' + linhas[++j];
    linha = linha.replace(/\s+/g, ' ');
    const ate = original.replace(/\s+/g, ' ').length;
    for (const [re, lugarDe, porPropriedade, aviso] of achar) {
      for (const m of linha.matchAll(re)) {
        if (m.index >= ate) continue;
        const lugar = lugarDe(m);
        if (aviso) { problemas.push({ linha: i + 1, lugar, chave: m[0].replace(/\s*=$/, '').trim(), problema: aviso }); continue; }
        const arg = porPropriedade ? JSON.stringify(m[2]) : m[m.length - 1].trim();
        const lit = arg.match(/^(['"`])(.*)\1$/);
        const nome = lit ? lit[2].replace(/\$\{[^}]*\}/g, '*') : consts[arg];
        if (nome === undefined) { problemas.push({ linha: i + 1, lugar, chave: arg, problema: 'nome montado: confira à mão' }); continue; }
        if (!guardados.some((g) => g.lugar === lugar && casa(g.chave, nome))) problemas.push({ linha: i + 1, lugar, chave: nome, problema: 'fora da lista do que fica no aparelho' });
      }
    }
  });
  return problemas;
}
