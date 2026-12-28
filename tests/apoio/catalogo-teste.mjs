// Catálogo en de teste, gerado a partir do pt-BR: cada texto vira outro texto (letras trocadas), com prefixo "EN " e 40% mais longo,
// mantendo os {marcadores}. Nenhuma frase do pt-BR sobra, então qualquer texto pt-BR visível na tela é texto que escapou do catálogo.
const FILLER = "lorem ipsum dolor sit amet consectetur adipiscing elit sed do eiusmod tempor ";

function trocarLetras(s) {
  return s.replace(/[a-z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 97 + 1) % 26) + 97))
    .replace(/[A-Z]/g, (c) => String.fromCharCode(((c.charCodeAt(0) - 65 + 1) % 26) + 65))
    .replace(/[À-ſ]/g, "x");
}

export function esticar(valor) {
  const partes = valor.split(/(\{[a-z][a-zA-Z0-9]*\})/);
  const base = "EN " + partes.map((p, i) => (i % 2 ? p : trocarLetras(p))).join("");
  const alvo = Math.ceil(valor.length * 1.4);
  let r = base;
  while (r.length < alvo) r += " " + FILLER.slice(0, alvo - r.length - 1).trimEnd();
  return r;
}

export function gerarCatalogo(ptBR) {
  const saida = {};
  for (const [chave, v] of Object.entries(ptBR)) {
    saida[chave] = typeof v === "string" ? esticar(v) : Object.fromEntries(Object.entries(v).map(([f, s]) => [f, esticar(s)]));
  }
  return saida;
}

// Script no formato dos catálogos de src/idiomas/ (registra em window.Idiomas).
export function comoScript(codigo, catalogo) {
  return 'window.Idiomas = window.Idiomas || {}; window.Idiomas["' + codigo + '"] = ' + JSON.stringify(catalogo) + ";";
}

// Pedaços de texto do pt-BR que não podem aparecer na tela quando o idioma em uso é outro.
export function fragmentosPt(ptBR) {
  const fr = new Set();
  for (const v of Object.values(ptBR)) {
    for (const s of typeof v === "string" ? [v] : Object.values(v)) {
      for (const p of s.split(/\{[a-z][a-zA-Z0-9]*\}/)) { const t = p.trim(); if (t.length >= 4) fr.add(t); }
    }
  }
  return [...fr];
}
