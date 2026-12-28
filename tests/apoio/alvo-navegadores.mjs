// A lista do que o alvo de navegadores da família (Safari 15) não tem; lida por tests/navegadores.test.mjs (src/ e sw.js) e por tests/leva4b5b.test.mjs (as notas que o app copia para src/).
const FORA_DO_ALVO = [
  [/\(\?<[=!]/, "lookbehind em expressão regular (Safari 16.4)"],
  [/\.(at|findLast|findLastIndex|toSorted|toReversed|toSpliced|with)(?:\?\.)?\s*\(/, "método de lista do Safari 15.4 ou 16"],
  [/\.(union|intersection|difference|symmetricDifference|isSubsetOf|isSupersetOf|isDisjointFrom)(?:\?\.)?\s*\(/, "método de Set do Safari 17"],
  [/\bAbortSignal\.(timeout|any)\(/, "AbortSignal.timeout ou any (Safari 16)"],
  [/new RegExp\([^)]*,\s*["'`][a-z]*v[a-z]*["'`]\s*\)/, "expressão regular com a marca v (Safari 17)"],
  [/\bstructuredClone\(/, "structuredClone (Safari 15.4)"],
  [/\bObject\.hasOwn\(/, "Object.hasOwn (Safari 15.4)"],
  [/\bArray\.fromAsync\(|\bgroupBy\(|\bwithResolvers\(/, "API nova demais"]
];
export function acusarFora(fonte) {
  const codigo = fonte.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "$1");
  return codigo.split("\n").flatMap((l, i) => FORA_DO_ALVO.filter(([re]) => re.test(l)).map(([, motivo]) => `linha ${i + 1}: ${motivo}: ${l.trim().slice(0, 90)}`));
}
