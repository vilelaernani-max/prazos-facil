// Carrega no navegador as conferências de acessibilidade da leva 4 (notas da fábrica do Repositório SoluFácil, copiadas sem mudança em tests/apoio/acessibilidade/).
// Cada nota entra isolada (os nomes de topo de uma não colidem com os de outra) e fica em window.__a11y["<número>"]; a chamada é por texto (`chamar`), que o CSP da página não bloqueia
// (o Playwright avalia pelo protocolo do navegador, não por <script>).
import { readFileSync } from "node:fs";

const PASTA = new URL("./", import.meta.url);
export const codigoDaNota = (n) => readFileSync(new URL("acessibilidade-" + n + ".js", PASTA), "utf8");

// Nomes de topo (function, const, let, class) de uma nota, para expô-los em window.__a11y.
export function nomesDeTopo(texto) {
  const nomes = new Set();
  for (const l of texto.split("\n")) {
    let r;
    if ((r = /^(?:async\s+)?function\*?\s+(\w+)/.exec(l)) || (r = /^(?:const|let|var|class)\s+(\w+)/.exec(l))) nomes.add(r[1]);
  }
  return [...nomes];
}

// O texto que carrega a nota n isolada (serve para `pagina.evaluate` e, na leva 4b, para `addInitScript`: a vigia de cliques da 54 tem de ligar ANTES dos scripts do app).
export function textoDeCarga(n) {
  const codigo = codigoDaNota(n);
  return `(function(){\n${codigo}\n;window.__a11y = window.__a11y || {}; window.__a11y[${JSON.stringify(String(n))}] = { ${nomesDeTopo(codigo).join(", ")} };\n})()`;
}
export async function carregar(pagina, ...notas) {
  for (const n of notas) await pagina.evaluate(textoDeCarga(n));
}
// chamar(pagina, 11, "conferirTitulosA11(document)")  ->  resultado da conferência
export const chamar = (pagina, n, expr) => pagina.evaluate(`(function(){ const { ${nomesDeTopo(codigoDaNota(n)).join(", ")} } = window.__a11y[${JSON.stringify(String(n))}]; return (${expr}); })()`);
