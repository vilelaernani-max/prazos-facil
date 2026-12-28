// Trazido do Repositório SoluFácil, regra 20 de testes.
// Regra 20: texto formatado pelo Intl é conferido sem o espaço invisível.
// O Intl em pt-BR escreve "R$ 1.234,50" com um espaço duro (U+00A0) depois do R$, e "1,5 mi" também.
// Outras versões do ICU já trocaram o espaço da hora em inglês por um espaço fino (U+202F). O teste que
// escreve 'R$ 1.234,50' com espaço comum falha sem motivo visível; quem copia a saída do console para
// o teste leva o espaço duro escondido, e o teste quebra na próxima versão do Node. Aqui a conferência
// da tela troca só esses espaços invisíveis por espaço comum dos dois lados e compara o resto exato
// (sem espaço nenhum continua errado). A falha mostra cada invisível pelo código. Um conferidor do CI
// acusa o espaço invisível colado dentro de um arquivo de teste, com arquivo, linha e coluna.
// No molde: tests/apoio/texto-da-tela.mjs.

// Espaços que o Intl usa: duro, fino sem quebra, fino e de número.
export const ESPACOS_DO_INTL = /[\u00A0\u202F\u2009\u2007]/g;
// Invisíveis que não podem ficar colados num arquivo de teste (escreva \u00A0 por extenso): os de
// formatação (Cf, como U+200B e U+FEFF), os espaços que não são o comum e os "preenchimentos" sem desenho.
const INVISIVEIS_NO_CODIGO = /(?! )[\p{Cf}\p{Zs}\p{Zl}\p{Zp}\uFE00-\uFE0F\u180B-\u180D\u180F\u034F\u115F\u1160\u2800\u3164\uFFA0]/gu;

export const semEspacoInvisivel = (texto) => String(texto).replace(ESPACOS_DO_INTL, ' ');

export const mostrarInvisiveis = (texto) => String(texto).replace(INVISIVEIS_NO_CODIGO,
  (c) => `[U+${c.codePointAt(0).toString(16).toUpperCase().padStart(4, '0')}]`);

// Confere o texto como a pessoa vê. Lança erro com os dois lados à vista quando difere.
export function igualNaTela(recebido, esperado, oQue = 'texto') {
  if (semEspacoInvisivel(recebido) === semEspacoInvisivel(esperado)) return true;
  const e = new Error(`${oQue} diferente na tela:\n  recebido: "${mostrarInvisiveis(recebido)}"\n  esperado: "${mostrarInvisiveis(esperado)}"`);
  e.code = 'ERR_ASSERTION';
  throw e;
}

// arquivos: [{ caminho, texto }]. Devolve "arquivo:linha:coluna: ..." para cada invisível colado.
export function invisivelColadoNosTestes(arquivos) {
  const achados = [];
  for (const { caminho, texto } of arquivos) {
    if (!/\.(test|spec|e2e)\.m?js$/.test(caminho)) continue;
    texto.split('\n').forEach((linha, i) => {
      for (const m of linha.matchAll(INVISIVEIS_NO_CODIGO)) {
        const cod = mostrarInvisiveis(m[0]).slice(1, -1);
        achados.push(`${caminho}:${i + 1}:${m.index + 1}: ${cod} colado no texto; escreva \\u${cod.slice(2)} ou use igualNaTela`);
      }
    });
  }
  return achados;
}
