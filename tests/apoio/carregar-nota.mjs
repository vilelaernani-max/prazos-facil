// Carrega no Node uma nota da fábrica do Repositório SoluFácil (tests/apoio/seguranca/ e tests/apoio/privacidade/, copiadas sem mudança de lógica).
// Cada nota entra isolada (os nomes de topo de uma não colidem com os de outra): devolve um objeto com tudo o que a nota declara no topo (function, const, let, class).
// `semSufixo` devolve os mesmos nomes sem o sufixo da nota (conferirCabecalhosG1 vira conferirCabecalhos), que é como o Repositório as chama.
import { readFileSync } from "node:fs";

export const caminhoDaNota = (area, n) => new URL("./" + area + "/" + area + "-" + n + ".js", import.meta.url);
export const codigoDaNota = (area, n) => readFileSync(caminhoDaNota(area, n), "utf8");

export function nomesDeTopo(texto) {
  const nomes = new Set();
  for (const l of texto.split("\n")) {
    let r;
    if ((r = /^(?:async\s+)?function\*?\s+(\w+)/.exec(l)) || (r = /^(?:const|let|var|class)\s+(\w+)/.exec(l))) nomes.add(r[1]);
  }
  return [...nomes];
}

// `trocas` = [[de, para]]: cada troca tem de achar o trecho no texto da nota (mutante plantado na cópia em memória, nunca no arquivo).
export function nota(area, n, trocas = []) {
  let c = codigoDaNota(area, n);
  for (const [de, para] of trocas) {
    if (!c.includes(de)) throw new Error("a âncora da troca não está na nota " + area + "-" + n + ": " + de);
    c = c.replace(de, para);
  }
  return new Function(c + "\nreturn { " + nomesDeTopo(c).join(", ") + " };")();
}

export const semSufixo = (m) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k.replace(/[A-Z]\d+$/, ""), v]));
