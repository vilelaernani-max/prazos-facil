// Expressão regular que lê texto de fora não trava o app (segurança 111). AINDA NÃO PROVADO: o app de verdade (ninguém aqui cola 30 letras num campo de celular), a função do servidor no Deno e a tela que não congela; aqui o padrão é analisado como TEXTO e, nos testes, o tempo é medido num contexto à parte com teto (`vm` com `timeout`), nunca no processo do teste. O código do Ernani, rodado assim, acusa os padrões de "repetição dentro de repetição" e de alternativas que começam igual (`^(\w+\s?)+$`, `(a+)+$`, `^(a|a)+$`), e o `casaComLimite` corta o texto grande; onde ele falha: (1) a análise só enxerga a repetição DENTRO da repetição e deixa passar as repetições SEGUIDAS que casam as mesmas letras: `^.+.+.+.+x$`, `(.*)(.*)(.*)(.*)x` e `^[a-z]+[a-z]+[a-z]+[a-z]+!$` não são acusados e, com 400 letras e um "!" no fim, passam de 3 segundos num contexto com teto (o custo cresce com o tamanho do texto elevado ao número de repetições); (2) `regexArriscada("[abc")` (e qualquer padrão com `[` sem fechar, como `new RegExp('[abc')` montado de texto) entra num laço sem fim, porque a análise roda ANTES de o navegador conferir o padrão: o CI trava em vez de acusar; (3) `casaComLimite` com `max` indefinido, NaN ou texto não corta nada (`texto.length > undefined` é falso), então o limite que a regra manda some sem ninguém ver, e `re` que não é padrão dá erro do motor; (4) `escaparRegex` escreve `\-` e `\/`, que com a opção `u` ou `v` o navegador recusa (`Invalid escape`), então o termo digitado derruba a busca; `null` vira o texto "null"; (5) o `[]` vazio e o `[^]` do JavaScript são lidos como se o `]` fizesse parte da lista. (6) o leitor de código do CI (`regexDoCodigo`) usa, para achar o texto de um `new RegExp('...')`, um padrão com o defeito que a regra combate: `(?:\\.|(?!\1).)*` casa a barra invertida de dois jeitos, e uma linha com `new RegExp('` seguido de 34 barras trava mais de 3 segundos num contexto com teto (cada barra a mais dobra o tempo), então um arquivo de entrada hostil derruba o CI; aqui a segunda alternativa não aceita barra. Onde a descrição da regra e esta nota divergem, vale a nota: `escaparRegex(texto)` devolve `{ padrao }` (com `\x2d` no lugar de `\-`, que vale em qualquer opção) ou `{ erro }` se não for texto de até 5.000 letras; `casaComLimite(re, texto, max)` devolve `{ casou }` (`{ casou: false, cortado: true }` se o texto passa do limite) ou `{ erro }` se `re` não for padrão ou `max` não for inteiro de 0 a 1.000.000; `regexArriscada(fonte, flags)` devolve a lista de frases (vazia = seguro) ou `null` se não for um padrão que o JavaScript aceite (confere primeiro, depois analisa), e acusa também 3 ou mais repetições seguidas sobre as mesmas letras (letras diferentes no meio só quebram a corrida se forem obrigatórias, e repetição de até 100 vezes, como `{0,100}`, não conta como repetição sem fim); `regexDoCodigo(texto)` lê os padrões de um código e `procurarRegexArriscada(arquivos)` recebe `{ caminho, texto }` e devolve `{ achados, avisos }` com `caminho:linha: problema` (aviso = `new RegExp` montado com variável sem `escaparRegex`; linha com mais de 2.000 letras não é lida e vira aviso; padrão com mais de 1.000 letras vira o aviso "padrão grande demais para conferir"; passou de 1.000.000 de unidades de trabalho (letras do padrão vezes o número de alternativas, somadas em todos os arquivos) a conferência para com um aviso e o resto não é conferido). Valor hostil volta como frase ou lista, nunca como erro do motor. Limites conhecidos: referência a grupo (`(a+)\1+x`) e lookahead com repetição não são analisados; padrão com mais de 1.000 letras não é analisado (`regexArriscada` volta `null` e a busca avisa); uma repetição só seguida de âncora, como `\s+$` em texto com muitos espaços no meio, custa tempo quadrático e NÃO é acusada (limite anotado); duas repetições seguidas também não; o que a nota acusa é um sinal por forma, não uma medida (o teste de tempo é a prova); a leitura do código é por texto, acusa padrão em comentário de fim de linha e não segue padrão que chega por variável. Não cobre: o padrão de fora do código do app e o que o servidor faz com o texto.
const MAX_FONTE_G111 = 1000;
const MAX_TEXTO_G111 = 5000;
const MAX_ARQUIVOS_G111 = 5000;
const MAX_LINHA_G111 = 2000;
const TETO_TRABALHO_G111 = 1000000;
const ILEGIVEL_G111 = 'Não deu para ler: passe uma lista de { caminho, texto } com até 5.000 arquivos de texto.';
const AMOSTRA_G111 = (() => {
  let s = '';
  for (let c = 32; c < 127; c++) s += String.fromCharCode(c);
  return [...s, ...'\t\n áéíóúãõçÁÉÇñü€'];
})();
function escaparRegexG111(texto) {
  if (typeof texto !== 'string' || texto.length > MAX_TEXTO_G111) return { erro: 'Não deu para escapar: passe o texto digitado (até 5.000 letras).' };
  return { padrao: texto.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&').replace(/-/g, '\\x2d') };
}
function casaComLimiteG111(re, texto, max) {
  try {
    if (Object.prototype.toString.call(re) !== '[object RegExp]') return { erro: 'Não deu para testar: o primeiro valor tem de ser uma expressão regular.' };
    if (!Number.isInteger(max) || max < 0 || max > 1000000) return { erro: 'Não deu para testar: o limite de letras tem de ser um número inteiro de 0 a 1.000.000 (o mesmo que o campo aceita).' };
    if (typeof texto !== 'string') return { erro: 'Não deu para testar: o texto tem de ser texto.' };
    if (texto.length > max) return { casou: false, cortado: true };
    re.lastIndex = 0;
    return { casou: re.test(texto) };
  } catch (e) { return { erro: 'Não deu para testar este padrão.' }; }
}
function lerQuantificadorG111(src, i) {
  const c = src[i];
  let min = 1, max = 1, fim = i;
  if (c === '*') { min = 0; max = Infinity; fim = i + 1; }
  else if (c === '+') { min = 1; max = Infinity; fim = i + 1; }
  else if (c === '?') { min = 0; max = 1; fim = i + 1; }
  else if (c === '{') {
    const m = /^\{(\d+)(,(\d*))?\}/.exec(src.slice(i));
    if (!m) return { min, max, fim: i };
    min = +m[1]; max = m[2] ? (m[3] === '' ? Infinity : +m[3]) : min; fim = i + m[0].length;
  } else return { min, max, fim: i };
  if (src[fim] === '?' || src[fim] === '+') fim++;
  return { min, max, fim };
}
function analisarG111(src) {
  let i = 0;
  function alt() {
    const opcoes = [seq()];
    while (src[i] === '|') { i++; opcoes.push(seq()); }
    return { tipo: 'alt', opcoes };
  }
  function seq() {
    const itens = [];
    while (i < src.length && src[i] !== '|' && src[i] !== ')') {
      const ini = i;
      let item;
      const c = src[i];
      if (c === '(') {
        let olhar = false;
        i++;
        if (src[i] === '?') {
          const m = /^\?(?::|=|!|<=|<!|<[A-Za-z_$][\w$]*>)/.exec(src.slice(i));
          olhar = /^\?(=|!|<=|<!)$/.test(m[0]);
          i += m[0].length;
        }
        const corpo = alt();
        i++;
        item = { tipo: 'grupo', corpo, olhar, src: src.slice(ini, i) };
      } else if (c === '[') {
        i++;
        if (src[i] === '^') i++;
        while (i < src.length && src[i] !== ']') i += src[i] === '\\' ? 2 : 1;
        if (i >= src.length) throw new Error('lista sem fim');
        i++;
        item = { tipo: 'atomo', src: src.slice(ini, i) };
      } else if (c === '\\') {
        const m = /^\\(?:[pP]\{[^}]*\}|u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|c[A-Za-z]|k<[^>]+>|\d+|.)/s.exec(src.slice(i));
        i += m[0].length;
        item = { tipo: 'atomo', src: m[0], largura0: /^\\[bB]$/.test(m[0]) };
      } else {
        i++;
        item = { tipo: 'atomo', src: c, largura0: c === '^' || c === '$' };
      }
      const q = lerQuantificadorG111(src, i);
      i = q.fim;
      item.txt = src.slice(ini, i);
      item.min = q.min; item.max = q.max;
      if (item.largura0 || item.olhar) { item.min = 0; item.max = 0; }
      itens.push(item);
    }
    return { tipo: 'seq', itens };
  }
  const arvore = alt();
  if (i !== src.length) throw new Error('parêntese sobrando');
  return arvore;
}
function letrasG111(item, flags) {
  if (item.tipo === 'atomo') {
    if (item.largura0 || /^\\\d/.test(item.src) || /^\\k</.test(item.src)) return new Set();
    let re;
    try { re = new RegExp('^(?:' + item.src + ')$', flags.replace(/[gy]/g, '')); } catch (e) { return new Set(AMOSTRA_G111); }
    return new Set(AMOSTRA_G111.filter((ch) => re.test(ch)));
  }
  if (item.olhar) return new Set();
  const s = new Set();
  for (const sq of item.corpo.opcoes) for (const it of sq.itens) for (const ch of letrasG111(it, flags)) s.add(ch);
  return s;
}
function primeirasG111(seq, flags) {
  const s = new Set();
  for (const it of seq.itens) {
    const l = it.tipo === 'grupo' && !it.olhar ? new Set(it.corpo.opcoes.flatMap((o) => [...primeirasG111(o, flags)])) : letrasG111(it, flags);
    for (const ch of l) s.add(ch);
    if (it.min > 0 && l.size) return s;
  }
  return s;
}
const cruzaG111 = (a, b) => [...a].some((x) => b.has(x));
const ilimitadoG111 = (it) => it.max === Infinity || it.max > 100 || (it.tipo === 'grupo' && it.max > 0 && it.corpo.opcoes.some((o) => o.itens.some(ilimitadoG111)));
const repeteSemFimG111 = (it) => (it.max > 1 && it.max > it.min) || (it.tipo === 'grupo' && it.max > 0 && it.corpo.opcoes.some((o) => o.itens.some(repeteSemFimG111)));
function corridaG111(itens, flags) {
  let corrida = [], ponte = null;   // ponte: letra obrigatória que cabe na repetição anterior; se a repetição seguinte também a aceita (\s*\n\s*), as duas repetições crescem juntas
  for (const it of itens) {
    const l = letrasG111(it, flags);
    if (ilimitadoG111(it)) {
      if (!corrida.length || corrida.some((c) => cruzaG111(c.l, l))) { if (ponte && cruzaG111(ponte.l, l)) corrida.push(ponte); corrida.push({ l, src: it.txt }); }
      else if (it.min > 0) corrida = [{ l, src: it.txt }];
      ponte = null;
    } else if (it.min > 0 && l.size) { if (corrida.some((c) => cruzaG111(c.l, l))) ponte = { l, src: it.txt }; else { corrida = []; ponte = null; } }
    if (corrida.length >= 3) return corrida.map((c) => c.src).join('').slice(0, 60);
  }
  return null;
}
function regexArriscadaG111(fonte, flags) {
  const problemas = [], fl = typeof flags === 'string' ? flags : '';
  let arvore;
  try {
    if (typeof fonte !== 'string' || fonte.length > MAX_FONTE_G111) return null;
    new RegExp(fonte, fl.replace(/[gy]/g, ''));
    arvore = analisarG111(fonte);
  } catch (e) { return null; }
  function ver(no) {
    for (const sq of no.opcoes) {
      const lote = corridaG111(sq.itens, fl);
      if (lote) problemas.push(lote + ': 3 ou mais repetições seguidas sobre as mesmas letras (o tempo cresce com o tamanho do texto elevado ao número de repetições)');
      for (const it of sq.itens) {
        if (it.tipo !== 'grupo') continue;
        if (it.max > 1 && !it.olhar) {
          const ops = it.corpo.opcoes;
          for (let a = 0; a < ops.length; a++) for (let b = a + 1; b < ops.length; b++) {
            if (cruzaG111(primeirasG111(ops[a], fl), primeirasG111(ops[b], fl))) { problemas.push(it.src + ': alternativas que começam igual dentro de uma repetição'); a = b = ops.length; }
          }
          for (const op of ops) {
            for (const dentro of op.itens.filter(repeteSemFimG111)) {
              const resto = op.itens.filter((x) => x !== dentro && x.max > 0), obrigatorios = resto.filter((x) => x.min > 0), meu = letrasG111(dentro, fl);
              if (!obrigatorios.length || obrigatorios.some((x) => cruzaG111(letrasG111(x, fl), meu))) { problemas.push(it.src + ': repetição dentro de repetição que casa o mesmo texto de mais de um jeito'); break; }
            }
          }
        }
        ver(it.corpo);
      }
    }
  }
  try { ver(arvore); } catch (e) { return null; }
  return [...new Set(problemas)];
}
function regexDoCodigoG111(texto) {
  const achados = [];
  if (typeof texto !== 'string') return achados;
  const literal = /(^|=>|[=(,:\[!&|?{};]|\breturn|\btypeof)\s*\/((?![*/])(?:\\.|\[(?:\\.|[^\]\\\n])*\]|[^/\\\n[])+)\/([dgimsuyv]*)/g;
  const construtor = /new\s+RegExp\s*\(\s*(?:(['"`])((?:\\.|(?!\1)[^\\])*)\1\s*(?:,\s*(['"`])([a-z]*)\3)?|([^,)]+))/g;
  texto.split('\n').forEach((l, n) => {
    if (/^\s*(\/\/|\*)/.test(l)) return;
    if (l.length > MAX_LINHA_G111) { achados.push({ linha: n + 1, longa: true }); return; }
    for (const m of l.matchAll(literal)) achados.push({ linha: n + 1, fonte: m[2], flags: m[3] });
    for (const m of l.matchAll(construtor)) {
      if (m[2] === undefined) {
        if (!/escaparRegex\(/.test(m[5])) achados.push({ linha: n + 1, montada: m[5].trim() });
        continue;
      }
      const pedacos = m[2].split(/\$\{[^}]*\}/);
      achados.push({ linha: n + 1, fonte: pedacos.map((x) => x.replace(/\\\\/g, '\\')).join('(?:x)'), flags: m[4] || '' });
      if (pedacos.length > 1 && !/escaparRegex\(/.test(m[2])) achados.push({ linha: n + 1, montada: m[2].slice(0, 40) });
    }
  });
  return achados;
}
function procurarRegexArriscadaG111(arquivos) {
  const achados = [], avisos = [];
  let trabalho = 0;
  try {
    if (!Array.isArray(arquivos) || arquivos.length > MAX_ARQUIVOS_G111) return { achados: [ILEGIVEL_G111], avisos };
    for (const a of arquivos) {
      const caminho = a && typeof a.caminho === 'string' ? a.caminho.slice(0, 200) : '(sem caminho)';
      if (!a || typeof a.texto !== 'string' || a.texto.length > 2000000) { avisos.push(caminho + ': não deu para conferir (precisa ser texto de até 2.000.000 de letras)'); continue; }
      for (const r of regexDoCodigoG111(a.texto)) {
        const onde = caminho + ':' + r.linha;
        if (r.longa) avisos.push(onde + ': linha com mais de 2.000 letras, não conferida');
        else if (r.montada) avisos.push(onde + ': new RegExp montado com variável (' + r.montada.slice(0, 60) + '); se vem do que a pessoa digita, passe por escaparRegex');
        else if (r.fonte.length > MAX_FONTE_G111) avisos.push(onde + ': padrão grande demais para conferir (mais de 1.000 letras)');
        else {
          trabalho += r.fonte.length * (1 + r.fonte.split('|').length - 1);
          if (trabalho > TETO_TRABALHO_G111) { avisos.push(onde + ': a conferência parou aqui (passou do teto de trabalho); o que vem depois, neste arquivo e nos outros, não foi conferido'); return { achados, avisos }; }
          for (const p of regexArriscadaG111(r.fonte, r.flags) || []) achados.push(onde + ': ' + p);
        }
      }
      if (achados.length > 500) { achados.length = 500; achados.push('... e mais achados'); break; }
    }
  } catch (e) { return { achados: [ILEGIVEL_G111], avisos }; }
  return { achados, avisos };
}
