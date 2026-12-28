// Os eventos de uso do app não levam dado pessoal (privacidade 49), lado do app. Diferenças para o código do arquivo de regras (o SQL tem a sua nota, em privacidade-49.sql): (1) `registrarEvento` esperava a
// resposta do servidor sem prazo: sem internet, quem faz `await registrarEvento(...)` antes de abrir a tela ficava parado, o contrário de "nunca trava a tela"; agora a espera é de 3 s e o evento se perde sem barulho;
// (2) uma forma que o app não conhece (a lista nova do banco com uma forma a mais, ou `toString`) derrubava a tela com "não é uma função" ou, pior, deixava passar qualquer valor (`FORMA.toString` existe em todo objeto): agora
// forma desconhecida não entra na lista e a propriedade é descartada; (3) o conferidor do CI procurava a palavra inteira (`\bnome\b`), então `nome_do_cliente`, `telefoneCliente`, `userEmail` e `cpfDoTutor` passavam, e
// justamente esses são os nomes que a lista do banco barra; agora a palavra pode vir dentro do nome, e linha de comentário não conta; (4) o conferidor só olhava até o primeiro `)`: uma chamada com `trim()` ou
// `String(x)` dentro escondia o resto; agora lê a chamada inteira, com os parênteses de dentro.
// Segunda rodada: (5) o `número` aceitava 123.45678909 (um CPF com ponto) e o `código` aceitava qualquer palavra minúscula (`maria_da_silva`, `cpf12345678909`) quando a lista não trazia os valores: agora o número é inteiro (até 10000, como o banco) e o código SÓ vale se a
// lista dele traz os valores permitidos (sem lista, nada sai: o banco faz a mesma conta); (6) o conferidor do CI olha também `.name`, `phone`, `mail`, `address`, `birth`, `id`, `location`, `document.title`/`URL`/`referrer`, as chamadas `plausible(`, `fbq(`, `trackEvent(`, `logEvent(`, `dataLayer.push(`, qualquer `posthog.`/`mixpanel.`/`amplitude.`
// e, se o último argumento é só um nome de variável, o que essa variável recebeu (`const`, `let` ou `var` no mesmo arquivo). Limite conhecido: dado que passa por mais de uma variável, por outro arquivo ou por uma função não é visto: o conferidor ajuda, não prova.
// Antes de aplicar o SQL: ele usa o esquema `interno` e o papel `ci_conferencia` das regras 25 e 26 (a lista do que não é dado pessoal e o painel do CI); aplique essas antes.
const FORMA = {
  numero: (v) => Number.isInteger(v) && Math.abs(v) <= 10000,
  codigo: (v, valores) => typeof v === 'string' && /^[a-z][a-z0-9_]{0,40}$/.test(v) && Array.isArray(valores) && valores.includes(v),     // código sem lista de valores não sai
  sim_nao: (v) => typeof v === 'boolean',
};

async function carregarEventos(supabase) {
  const { data, error } = await supabase.rpc('eventos_permitidos');
  if (error) throw error;
  const lista = new Map();
  for (const { evento, chave, forma, valores } of data ?? []) {
    if (!lista.has(evento)) lista.set(evento, new Map());
    if (chave && Object.hasOwn(FORMA, forma)) lista.get(evento).set(chave, { forma, valores });
  }
  return lista;
}

// Descarta no aparelho o que não pode ir; evento fora da lista nem sai
function limparEvento(evento, propriedades, lista) {
  const permitidas = lista.get(evento);
  if (!permitidas) return null;
  const limpo = {};
  for (const [k, v] of Object.entries(propriedades ?? {})) {
    const p = permitidas.get(k);
    if (p && FORMA[p.forma](v, p.valores)) limpo[k] = v;
  }
  return limpo;
}

// Nunca trava a tela: evento é bom de ter, não obrigatório
async function registrarEvento(supabase, evento, propriedades, lista, prazo = 3000) {
  const limpo = limparEvento(evento, propriedades, lista);
  if (!limpo) return false;
  try {
    const { error } = await Promise.race([supabase.rpc('registrar_evento', { p_evento: evento, p_propriedades: limpo }), new Promise((_, nao) => setTimeout(() => nao(new Error('sem resposta')), prazo))]);
    return !error;
  } catch { return false; }
}

// Para o CI: chamada de evento ou de ferramenta de métrica que passa dado da pessoa ou o endereço da página
function eventoComDadoPessoalNoCodigo(fonte) {
  const achados = [];
  const texto = fonte.split('\n').map((l) => (/^\s*(\/\/|\*|\/\*)/.test(l) ? '' : l)).join('\n');
  const abertura = /\b(registrarEvento|track|trackEvent|logEvent|gtag|ga|fbq|plausible|dataLayer\.push|analytics\.\w+|posthog\.\w+|mixpanel\.\w+|amplitude\.\w+)\s*\(/g;
  const dado = /e-?mail|mail|nome|\.name\b|fone|phone|telefone|celular|whatsapp|cpf|cnpj|address|birth|nascimento|endereco|\bu?id\b|user\.\w+|usuario\.\w+|userId|usuarioId|cliente\.\w+|location|document\.(title|URL|referrer)|\.value\b/i;
  const chamadas = [];
  for (const m of texto.matchAll(abertura)) {
    let fundo = 1, i = m.index + m[0].length;
    while (i < texto.length && fundo > 0) { if (texto[i] === '(') fundo++; else if (texto[i] === ')') fundo--; i++; }
    chamadas.push({ chamada: m[1], trecho: m[0].slice(0, 80), args: texto.slice(m.index + m[0].length, i - 1) });
  }
  for (const c of chamadas) {
    const ultimo = c.args.split(',').at(-1).trim();     // `registrarEvento(s, 'a', p)`: olha também o que `p` recebeu (`const p = ...;` no mesmo arquivo)
    const definicao = /^[A-Za-z_$][\w$]*$/.test(ultimo) ? texto.match(new RegExp('(?:const|let|var)\\s+' + ultimo.replace(/\$/g, '\\$') + '\\s*=[^;]*;?')) : null;
    if (dado.test(c.args) || (definicao && dado.test(definicao[0]))) achados.push({ chamada: c.chamada, trecho: c.trecho });
  }
  return achados;
}
