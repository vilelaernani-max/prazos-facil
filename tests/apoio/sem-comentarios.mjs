// Leitura simples de JavaScript para as conferências dos testes (regras 9 e 13).
// lerCodigo devolve { codigo, emString }: codigo é a fonte com os comentários trocados por espaços (as quebras de
// linha ficam, e o tamanho é o mesmo); emString[i] é 1 quando o caractere i está dentro de aspas ou crase.
// Limites: não reconhece literal de expressão regular com aspas dentro (/'/) nem o que há dentro de ${...} de uma crase
// (a crase inteira conta como texto).
export function lerCodigo(fonte) {
  const n = fonte.length, emString = new Uint8Array(n);
  let codigo = '', i = 0;
  while (i < n) {
    const c = fonte[i], d = fonte[i + 1];
    if (c === '/' && d === '/') { while (i < n && fonte[i] !== '\n') { codigo += ' '; i++; } continue; }
    if (c === '/' && d === '*') {
      codigo += '  '; i += 2;
      while (i < n && !(fonte[i] === '*' && fonte[i + 1] === '/')) { codigo += fonte[i] === '\n' ? '\n' : ' '; i++; }
      if (i < n) { codigo += '  '; i += 2; }
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      codigo += c; emString[i++] = 1;
      while (i < n && fonte[i] !== c) {
        if (fonte[i] === '\\' && i + 1 < n) { codigo += fonte[i] + fonte[i + 1]; emString[i] = emString[i + 1] = 1; i += 2; continue; }
        if (c !== '`' && fonte[i] === '\n') break;
        codigo += fonte[i]; emString[i++] = 1;
      }
      if (i < n && fonte[i] === c) { codigo += c; emString[i++] = 1; }
      continue;
    }
    codigo += c; i++;
  }
  return { codigo, emString };
}

// Fim do trecho que começa em `de`: o primeiro fecha-colchete sem par ou o ";" no nível zero (texto das aspas não conta).
export function fimDoTrecho({ codigo, emString }, de) {
  let nivel = 0;
  for (let j = de; j < codigo.length; j++) {
    if (emString[j]) continue;
    const c = codigo[j];
    if (c === '(' || c === '[' || c === '{') nivel++;
    else if (c === ')' || c === ']' || c === '}') { if (--nivel < 0) return j; }
    else if (c === ';' && nivel === 0) return j;
  }
  return codigo.length;
}

// O mesmo para um arquivo qualquer do app: HTML perde o <!-- --> e o resto passa por lerCodigo (os comentários viram espaços; o texto entre aspas fica).
export function semComentarios(texto, caminho = '') {
  return /\.html?$/i.test(caminho) ? texto.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ' ')) : lerCodigo(texto).codigo;
}
