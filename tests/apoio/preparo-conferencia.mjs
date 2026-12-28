// Trazido do Repositório SoluFácil, regra 7 de testes.
// Preparo da regra 7 (node --import): quem importa assert ou node:test recebe a versão contada.
// Não junte com o preparo da regra 5 na mesma execução: os dois trocam o node:test.
import { register } from 'node:module';
import { instalarRequire } from './contar-conferencias.mjs';

instalarRequire();

const REGRA = new URL('./contar-conferencias.mjs', import.meta.url).href;
const ganchos = `
import { createRequire } from 'node:module';
const REGRA = JSON.stringify(${JSON.stringify(REGRA)});
const exigir = createRequire(${JSON.stringify(REGRA)});
const TROCA = { 'node:assert': 'assert', assert: 'assert', 'node:assert/strict': 'assert/strict', 'assert/strict': 'assert/strict', 'node:test': 'test', test: 'test' };
export async function resolve(especificador, contexto, proximo) {
  if (TROCA[especificador] && !String(contexto.parentURL).startsWith('conferido:')) return { url: 'conferido:' + TROCA[especificador], shortCircuit: true };
  return proximo(especificador, contexto);
}
export async function load(url, contexto, proximo) {
  if (!url.startsWith('conferido:')) return proximo(url, contexto);
  const nome = url.slice('conferido:'.length);
  let fonte;
  if (nome === 'test') {
    fonte = "import * as real from 'node:test'; import { embrulharTeste } from " + REGRA + ";" +
      "export * from 'node:test'; const e = embrulharTeste(real); export const test = e.test, it = e.it; export default e.test;";
  } else {
    const nomes = Object.keys(exigir(nome)).filter((k) => /^[A-Za-z]\\w*$/.test(k));
    fonte = "import real from 'node:" + nome + "'; import { contar } from " + REGRA + ";" +
      "const c = contar(real); export default c;" + nomes.map((k) => "export const " + k + " = c." + k + ";").join('');
  }
  return { format: 'module', source: fonte, shortCircuit: true };
}`;
register('data:text/javascript,' + encodeURIComponent(ganchos));
