// Carrega no navegador as conferências de design da leva 5 (notas da fábrica do Repositório SoluFácil, copiadas sem mudança em tests/apoio/design/).
// Cada nota entra isolada (os nomes de topo de uma não colidem com os de outra) e fica em window.__design["<número>"]; a chamada é por texto (`chamar`), que o CSP da página não bloqueia
// (o Playwright avalia pelo protocolo do navegador, não por <script>).
import { readFileSync } from "node:fs";

const PASTA = new URL("./", import.meta.url);
export const codigoDaNota = (n) => readFileSync(new URL("design-" + n + ".js", PASTA), "utf8");

// Nomes de topo (function, const, let, class) de uma nota, para expô-los em window.__design.
export function nomesDeTopo(texto) {
  const nomes = new Set();
  for (const l of texto.split("\n")) {
    let r;
    if ((r = /^(?:async\s+)?function\*?\s+(\w+)/.exec(l)) || (r = /^(?:const|let|var|class)\s+(\w+)/.exec(l))) nomes.add(r[1]);
  }
  return [...nomes];
}

export async function carregar(pagina, ...notas) {
  for (const n of notas) {
    const codigo = codigoDaNota(n);
    await pagina.evaluate(`(function(){\n${codigo}\n;window.__design = window.__design || {}; window.__design[${JSON.stringify(String(n))}] = { ${nomesDeTopo(codigo).join(", ")} };\n})()`);
  }
}
// chamar(pagina, 11, "conferirTitulosA11(document)")  ->  resultado da conferência
export const chamar = (pagina, n, expr) => pagina.evaluate(`(function(){ const { ${nomesDeTopo(codigoDaNota(n)).join(", ")} } = window.__design[${JSON.stringify(String(n))}]; return (${expr}); })()`);
