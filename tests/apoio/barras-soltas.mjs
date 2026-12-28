// Acessibilidade 70 (leva 4b), parte que se lê do texto do CSS: toda barra presa na tela (position fixed ou sticky) tem uma regra `html.barras-soltas ... { position: static }` que a solta
// com zoom grande ou letra grande (quem põe a classe é `soltarBarrasComZoomA70`, nota em tests/apoio/acessibilidade/, ou o zoom que deixa a tela baixa).
// Só olha seletor de uma peça só (`.classe`, `#id`, `nav.topo`, `.a.b`); `.barra .botao`, `header` sem classe, `:is(.a, .b)` na regra da barra e coisa dentro de barra não contam; `@media print`, `!important` e a ordem das regras também não são olhados. Um app sem barra presa passa vazio: nada aqui exige o texto do molde.
// vírgula só separa seletor fora de parênteses (`:is(.a, .b)` é um seletor só)
const dividir = (t) => { const o = []; let n = 0, ini = 0; for (let i = 0; i < t.length; i++) { if (t[i] === "(") n++; else if (t[i] === ")") n--; else if (t[i] === "," && !n) { o.push(t.slice(ini, i)); ini = i + 1; } } o.push(t.slice(ini)); return o; };
export function conferirBarrasSoltasNoCss(css) {
  const limpo = String(css).replace(/\/\*[\s\S]*?\*\//g, "");
  const regras = [];
  for (const m of limpo.matchAll(/([^{}@][^{}]*)\{([^{}]*)\}/g)) regras.push({ seletores: dividir(m[1]).map((s) => s.trim().replace(/\s+/g, " ")).filter(Boolean), corpo: m[2] });
  const presas = new Set();
  for (const r of regras) if (/(?:^|;)\s*position\s*:\s*(?:-webkit-)?(?:fixed|sticky)\b/i.test(r.corpo)) for (const s of r.seletores) if (/^[a-z]*(?:[.#][\w-]+)+$/i.test(s)) presas.add(s);
  const soltas = regras.filter((r) => /position\s*:\s*static/i.test(r.corpo) && r.seletores.some((s) => /(?:html|:root)\.barras-soltas/.test(s)));
  const achados = [];
  for (const p of presas) if (!soltas.some((r) => r.seletores.some((s) => /(?:html|:root)\.barras-soltas/.test(s) && new RegExp("(?<![\\w-])" + p.replace(/[.#]/g, "\\$&") + "(?![\\w-]|[.#\\[:])").test(s)))) achados.push(`${p}: fica presa na tela com zoom grande; falta "html.barras-soltas ${p} { position: static }"`);
  return achados;
}
