// Regra 58 (interface): erro que dá para resolver (código curto, frase que diz o que fazer, registro sem dado pessoal). O corpo é a nota da fábrica do Repositório SoluFácil
// (tools/notas/58.js); mudou só o que o molde pede: os textos vêm do catálogo e a limpeza de documento e telefone vem do perfil do país (Pais.atual().numerosSensiveis).
(function (raiz, fabrica) {
  var X = fabrica(raiz.Idioma || (typeof require === "function" ? require("./idioma.js") : null), raiz.Pais || (typeof require === "function" ? require("./pais.js") : null));
  if (typeof module === "object" && module.exports) module.exports = X;
  else raiz.ErroResolvivel = X;
})(this, function (Idioma, Pais) {
  const t = Idioma.t;
  // Regra 58: código sem 0/O/1/I/L; o registro não leva a mensagem crua nem o cabeçalho da pilha, que é limpa de dado pessoal e segredo; nunca lança, no máximo 5 por minuto; trata o `error` do Supabase; a tela nunca mostra a mensagem técnica.
  const NOME_PADRAO = 'Error';   // texto-tecnico: nome padrão que o navegador dá a todo erro
  const ALFABETO = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';   // 31 símbolos
  function codigoErro() {
    let c = ''; const sorteio = new Uint8Array(16);
    while (c.length < 4) { crypto.getRandomValues(sorteio); for (const x of sorteio) if (x < 248 && c.length < 4) c += ALFABETO[x % 31]; }   // 248 = 31 x 8: sem viés
    return c;
  }
  const CAMPOS = 'access_token|refresh_token|token|apikey|api_key|key|senha|password|passwd|pwd|secret|code', CREDENCIAIS = 'access_token|refresh_token|token|apikey|api_key|senha|password|passwd|pwd|private_key|access_key|secret_key|secret', FRASES = 'senha|password|passwd|secret|segredo';
  const UUID = /(\b[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\b)/i;   // identificador de registro: ajuda o suporte e não é dado pessoal; fica como está
  const luhn = (digitos) => [...digitos].reverse().reduce((s, c, i) => { let n = +c; if (i % 2) { n *= 2; if (n > 9) n -= 9; } return s + n; }, 0) % 10 === 0;
  // Primeiro o que vale para o texto todo (credencial em endereço, token, senha, e-mail com letra de qualquer língua); depois os números, só fora dos UUID.
  const SEGREDOS = [
    [/(^|[^a-z0-9+.-])([a-z][a-z0-9+.-]*:\/\/)[^\s/@?#"']*@/gi, '$1$2[oculto]@'],                  // qualquer protocolo: ftp://usuario:senha@, postgres://
    [/\b(?:sb_secret_|sk_|pk_|rk_|gh[pousr]_|github_pat_|glpat-|xox[a-z]-|whsec_|npm_|sbp_)[\w-]*|\bA[KS]IA[0-9A-Z]{16}\b|\bsk-[\w-]{8,}/gi, '[token]'],     // chave com prefixo conhecido (segurança 12)
    [/(https?:\/\/(?:(?!https?:\/\/)[^\s?#"')])*)[?#][^\s"')]*/g, '$1?[oculto]'],
    [/\b(authorization|proxy-authorization|x-api-key|api-key|apikey|cookie|set-cookie)(["']?\s*[:=]\s*)[^\r\n]*/gi, '$1$2[oculto]'],       // cabeçalho: o valor todo, até o fim da linha
    [/\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{8,}/gi, '[token]'],
    [/\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]*/g, '[token]'],
    [new RegExp('(^|[^\\w.-])([\\w.-]*(?:' + CAMPOS + '))=[^&\\s"\']+', 'gi'), '$1$2=[oculto]'],
    [new RegExp('(\\b(?:' + FRASES + ')\\\\*["\']?\\s*:\\s*)(?!\\\\*["\'])[^\\r\\n"\'}]+', 'gi'), '$1[oculto]'],   // senha: frase com várias palavras (até o fim da linha)
    [new RegExp('(^|[^\\w\\\\-])(\\\\*["\']?[\\w-]*(?:' + CREDENCIAIS + ')\\\\*["\']?\\s*:\\s*)(\\\\*"[^"]*"|\\\\*\'[^\']*\'|[^\\s,;}&"\']+)', 'gi'), '$1$2[oculto]'],   // token: x  e  "password":"x"  e  {\\"senha\\":\\"x\\"}
    [/(^|[^\p{L}\p{N}_.+-])[\p{L}\p{N}_.+-]+(?:@|%40)[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)+/gu, '$1[e-mail]']   // regex-ok: lido à mão; começar só depois de um separador a deixa linear (tests/seguranca2.test.mjs mede)
  ];
  // Documento e telefone do país vêm do perfil (o da empresa antes do cartão, o resto depois).
  const cartao = [/\b(?:\d{4}[ -]?){3}\d{1,7}\b|\b\d{4}[ -]?\d{6}[ -]?\d{5}\b/g, (m) => (luhn(m.replace(/\D/g, '')) ? '[cartão]' : m)];   // texto-tecnico: marca do registro que o suporte lê, não é tela
  const numeros = () => { const p = Pais.atual().numerosSensiveis; return [...p.antes, cartao, ...p.depois, [/[A-Za-z0-9_-]{32,}/g, '[código longo]']]; };   // texto-tecnico: marca do registro que o suporte lê, não é tela
  function limparTexto(t, max) {
    let s = String(t ?? ''); for (const [re, troca] of SEGREDOS) s = s.replace(re, troca);   // limpa tudo e corta depois (cortar antes partia o segredo na borda); linear: cada padrão começa só no começo de uma palavra (^ ou separador)
    s = s.split(UUID).map((parte, i) => (i % 2 ? parte : numeros().reduce((x, [re, troca]) => x.replace(re, troca), parte))).join('');
    return [...s].slice(0, max).join('');
  }
  // A pilha sem o cabeçalho (Chrome; Firefox e Safari já não o trazem): se a mensagem mudou, corta até o primeiro quadro.
  function pilhaSemMensagem(erro) {
    const pilha = String(erro?.stack ?? ''), nome = String(erro?.name ?? NOME_PADRAO), msg = String(erro?.message ?? ''), cab = msg ? nome + ': ' + msg : nome;
    if (pilha.startsWith(cab)) return pilha.slice(cab.length);
    const i = pilha.search(/^ {2,}at /m);
    return i === -1 ? (pilha.startsWith(nome) ? '' : pilha) : pilha.slice(i);
  }
  let janela = [], recentes = new Set(), registrando = false;
  // `enviar(registro)` devolve uma promessa de { error }; sem internet o código sai igual.
  async function registrarErro(erro, tela, { enviar, versao = '', aparelho = '', agora = Date.now() } = {}) {
    const codigo = codigoErro();
    if (registrando) return { codigo, enviado: false };                 // erro dentro do registro de erro: não registra de novo (e sai sem tocar na trava: o `finally` abaixo a soltaria no meio do envio)
    try {
      const tipo = limparTexto(erro?.name ?? NOME_PADRAO, 40), pilha = limparTexto(pilhaSemMensagem(erro), 2000), chave = tela + '|' + tipo + '|' + pilha.slice(0, 200);
      janela = janela.filter((t) => agora - t < 60000);
      if (janela.length >= 5 || recentes.has(chave)) return { codigo, enviado: false };   // 5 por minuto, e o mesmo erro uma vez só
      janela.push(agora); recentes.add(chave); setTimeout(() => recentes.delete(chave), 60000);
      registrando = true;
      const r = await enviar({ codigo, tela: limparTexto(tela, 60), versao: limparTexto(versao, 20), aparelho: limparTexto(aparelho, 200), tipo, pilha });
      return { codigo, enviado: !(r && r.error) };
    } catch (e) { return { codigo, enviado: false }; } finally { registrando = false; }
  }
  // Liga os dois ouvintes globais; devolve quem os desliga.
  function capturarErros(janelaDoNavegador, aoErro) {
    const a = (e) => aoErro(e.error ?? e.message ?? e), b = (e) => aoErro(e.reason ?? {});
    janelaDoNavegador.addEventListener('error', a); janelaDoNavegador.addEventListener('unhandledrejection', b);
    return () => { janelaDoNavegador.removeEventListener('error', a); janelaDoNavegador.removeEventListener('unhandledrejection', b); };
  }
  // A frase da tela; `acao` é o verbo já no idioma ("salvar a ficha"), padrão "salvar".
  function fraseDoErro(erro, acao = t('erro.acao-salvar')) {
    const msg = String(erro?.message ?? ''), cod = String(erro?.code ?? ''), status = Number(erro?.status ?? erro?.statusCode);
    if (erro?.tipo === 'sem-internet' || /Failed to fetch|NetworkError|Load failed/i.test(msg) || (typeof navigator === 'object' && navigator.onLine === false)) return { o_que: t('erro.sem-internet.o-que'), fazer: t('erro.sem-internet.fazer') };
    if (status === 401 || /JWT expired/i.test(msg)) return { o_que: t('erro.venceu.o-que'), fazer: t('erro.venceu.fazer') };
    if (status === 403 || cod === '42501') return { o_que: t('erro.permissao.o-que'), fazer: t('erro.permissao.fazer') };
    if (cod === '23505') return { o_que: t('erro.existe.o-que'), fazer: t('erro.existe.fazer') };
    return { o_que: t('erro.geral.o-que', { acao }), fazer: t('erro.geral.fazer') };
  }
  // "Falar com o suporte": o código, a tela e a versão no assunto e no corpo, sem dado pessoal.
  function linkSuporte(email, codigo, tela, versao) {
    return 'mailto:' + email + '?subject=' + encodeURIComponent(t('erro.suporte-assunto', { codigo })) + '&body=' + encodeURIComponent(t('erro.suporte-corpo', { codigo, tela: limparTexto(tela, 60), versao: limparTexto(versao, 20) }));   // texto-tecnico: esquema de endereço de e-mail do navegador
  }
  return { codigoErro, limparTexto, registrarErro, capturarErros, fraseDoErro, linkSuporte };
});
