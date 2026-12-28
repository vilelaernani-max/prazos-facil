// Tons da cor da marca tirados de uma cor só (design 105). Onde a descrição da regra e esta nota divergem, vale a nota; o texto do arquivo de regras foi rodado de verdade sobre 4.096 cores e falha em quatro pontos. (1) Os pares são conferidos só sobre o branco e sobre `#121212`, mas a escala nasce para ser usada em faixa suave e em cartão: o texto de link do tema claro dá menos de 4,5:1 sobre a faixa suave em 29% das cores (por exemplo `#557a52` sobre `#f1f7f0`: 4,89 no branco e 4,497 na faixa), e o texto do tema escuro é o tom mais escuro que ainda passa em `#121212`, então sobre o cartão `#1E1E1E` e a janela `#2A2A2A` da regra 36 falha em 40% e 93% das cores. (2) `paraCss` acende o escuro pelo sistema (`prefers-color-scheme: dark`), contra a regra 36 e a decisão do Ernani de 03/12/2026: o escuro só vale quando a pessoa escolhe. (3) A cor da marca é lida com `parseInt(hex.slice(1), 16)` sem conferir nada: `#fff` e `#ABC` viram um azul qualquer, `#1b8a4b80` vira vermelho e `#12345g` vira outra cor, em silêncio; e `null` ou número dá `TypeError`. (4) Uma cor quase cinza lança erro em vez de devolver `{ erro }`. `lerCorD105(texto)` aceita só `#rgb` e `#rrggbb` e devolve a cor em minúsculas ou `null`; `tonsDaMarcaD105(marca, { fundosClaros, fundosEscuros })` faz a mesma conta em OKLCH do arquivo de regras (dez tons, a cor exata no degrau mais perto, o botão que desce um tom quando nenhuma letra passa) e escolhe o texto, o link e a borda que passam sobre TODOS os fundos dados (por padrão o branco e a faixa suave no claro; `#121212`, `#1E1E1E`, `#2A2A2A` e a faixa suave no escuro); devolve `{ erro }` em português para cor ruim; `contrasteD105(a, b)` devolve a razão ou `null`; `conferirD105(resultado, opcoes)` confere os pares sobre cada fundo; `paraCssD105(resultado)` gera as variáveis só com `data-tema="escuro"` e só na tela. A nota NÃO troca a cor da marca: ela só gera e confere tons a partir de uma cor dada. Limites conhecidos: a conta fica na gama do sRGB (tom muito vivo perde força); cores de aviso (22) e de categoria ficam fora da escala; o contraste de texto sobre foto não é conferido.
const ERRO_COR_D105 = 'Cor inválida: escreva a cor da marca como #rgb ou #rrggbb (por exemplo #1B8A4B).';
const ERRO_CINZA_D105 = 'A cor da marca é quase cinza: os tons sairiam cinzas; escolha a cor de destaque da marca.';
const ERRO_OPC_D105 = 'Opções inválidas: { fundosClaros?: lista de até 6 cores #rrggbb, fundosEscuros?: lista de até 6 cores #rrggbb }.';
const ERRO_RES_D105 = 'Passe o resultado de tonsDaMarca (com claro, escuro e tons).';
const BRANCO_D105 = '#ffffff', TINTA_D105 = '#111111', FUNDOS_CLAROS_D105 = ['#ffffff'], FUNDOS_ESCUROS_D105 = ['#121212', '#1e1e1e', '#2a2a2a'];
const DEGRAUS_D105 = { 50: [0.97, 0.15], 100: [0.94, 0.3], 200: [0.88, 0.55], 300: [0.8, 0.8], 400: [0.71, 0.95], 500: [0.62, 1], 600: [0.54, 1], 700: [0.46, 1], 800: [0.38, 0.85], 900: [0.3, 0.7] };
const canalD105 = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const voltaD105 = (c) => Math.round(255 * Math.min(1, Math.max(0, c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055)));
const linearD105 = (hex) => { const n = parseInt(hex.slice(1), 16); return [canalD105(n >> 16), canalD105((n >> 8) & 255), canalD105(n & 255)]; };
const hexD105 = (rgb) => '#' + rgb.map((c) => voltaD105(c).toString(16).padStart(2, '0')).join('');
function lerCorD105(texto) {
  if (typeof texto !== 'string') return null;
  const t = texto.trim().toLowerCase();
  if (/^#[0-9a-f]{3}$/.test(t)) return '#' + [...t.slice(1)].map((c) => c + c).join('');
  return /^#[0-9a-f]{6}$/.test(t) ? t : null;
}
function paraOklchD105(cor) {
  const [r, g, b] = linearD105(cor);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return { L: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, C: Math.hypot(A, B), h: Math.atan2(B, A) };
}
function deOklchD105(L, C, h) {
  const A = C * Math.cos(h), B = C * Math.sin(h), l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
const cabeD105 = (rgb) => rgb.every((c) => c >= -1e-4 && c <= 1 + 1e-4);
function tomD105(L, C, h) {
  if (cabeD105(deOklchD105(L, C, h))) return hexD105(deOklchD105(L, C, h));
  let lo = 0, hi = C;
  for (let i = 0; i < 30; i++) { const mid = (lo + hi) / 2; if (cabeD105(deOklchD105(L, mid, h))) lo = mid; else hi = mid; }
  return hexD105(deOklchD105(L, lo, h));
}
const luzD105 = (c) => { const [r, g, b] = linearD105(c); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
function contrasteD105(a, b) {
  const x = lerCorD105(a), y = lerCorD105(b);
  if (!x || !y) return null;
  const [p, q] = [luzD105(x), luzD105(y)].sort((m, n) => n - m);
  return (p + 0.05) / (q + 0.05);
}
const listaD105 = (l, padrao) => (l === undefined ? padrao : Array.isArray(l) && l.length >= 1 && l.length <= 6 && l.every((c) => lerCorD105(c)) ? l.map(lerCorD105) : null);

// opcoes: { fundosClaros, fundosEscuros }. Devolve { tons, perto, claro, escuro, fundos } ou { erro }.
function tonsDaMarcaD105(marca, opcoes) {
  try {
    const cor = lerCorD105(marca);
    if (!cor) return { erro: ERRO_COR_D105 };
    if (opcoes !== undefined && (opcoes === null || typeof opcoes !== 'object')) return { erro: ERRO_OPC_D105 };
    const fc = listaD105(opcoes && opcoes.fundosClaros, FUNDOS_CLAROS_D105), fe = listaD105(opcoes && opcoes.fundosEscuros, FUNDOS_ESCUROS_D105);
    if (!fc || !fe) return { erro: ERRO_OPC_D105 };
    const { L, C, h } = paraOklchD105(cor);
    if (C < 0.02) return { erro: ERRO_CINZA_D105 };
    const tons = {};
    for (const [d, [l, f]] of Object.entries(DEGRAUS_D105)) tons[d] = tomD105(l, C * f, h);
    const perto = Object.keys(DEGRAUS_D105).reduce((a, d) => (Math.abs(DEGRAUS_D105[d][0] - L) < Math.abs(DEGRAUS_D105[a][0] - L) ? d : a));
    tons[perto] = cor;
    const ordem = Object.keys(DEGRAUS_D105), lista = ordem.map((d) => tons[d]), passa = (a, b, min = 4.5) => contrasteD105(a, b) >= min;
    const suaveEscuro = tomD105(0.27, C * 0.35, h), sobreClaro = [...fc, tons[50]], sobreEscuro = [...fe, suaveEscuro];
    const todos = (t, fundos, min) => fundos.every((f) => passa(t, f, min));
    const texto = lista.find((t) => todos(t, sobreClaro, 4.5)), textoEscuro = [...lista].reverse().find((t) => todos(t, sobreEscuro, 4.5));
    let botao = cor, botaoTexto = passa(BRANCO_D105, cor) ? BRANCO_D105 : passa(TINTA_D105, cor) ? TINTA_D105 : null;
    if (!botaoTexto) { botao = lista.slice(ordem.indexOf(perto)).find((t) => passa(BRANCO_D105, t)); botaoTexto = BRANCO_D105; }
    const borda = lista.find((t) => todos(t, sobreClaro, 3)), bordaEscura = [...lista].reverse().find((t) => todos(t, sobreEscuro, 3));
    const botaoEscuro = ['300', '400', '200'].map((d) => tons[d]).find((t) => passa(TINTA_D105, t));
    return { tons, perto, fundos: { claros: fc, escuros: fe },
      claro: { texto, botao, botaoTexto, suave: tons[50], suaveTexto: tons[800], borda },
      escuro: { texto: textoEscuro, botao: botaoEscuro, botaoTexto: TINTA_D105, suave: suaveEscuro, suaveTexto: tons[100], borda: bordaEscura } };
  } catch (e) { return { erro: ERRO_COR_D105 }; }
}

// Confere os pares: texto 4,5 sobre cada fundo e a faixa suave, borda 3. Devolve a lista de pares { nome, a, b, contraste, ok } ou { erro }.
function conferirD105(r) {
  try {
    if (r === null || typeof r !== 'object' || r.erro || !r.claro || !r.escuro || !r.fundos) return { erro: ERRO_RES_D105 };
    const { claro, escuro, fundos } = r, pares = [];
    for (const f of fundos.claros) pares.push(['texto sobre ' + f, claro.texto, f, 4.5], ['borda sobre ' + f, claro.borda, f, 3]);
    pares.push(['texto na faixa suave', claro.texto, claro.suave, 4.5], ['borda na faixa suave', claro.borda, claro.suave, 3], ['botão', claro.botaoTexto, claro.botao, 4.5], ['faixa suave', claro.suaveTexto, claro.suave, 4.5]);
    for (const f of fundos.escuros) pares.push(['texto sobre ' + f, escuro.texto, f, 4.5], ['borda sobre ' + f, escuro.borda, f, 3]);
    pares.push(['texto na faixa suave escura', escuro.texto, escuro.suave, 4.5], ['botão no escuro', escuro.botaoTexto, escuro.botao, 4.5], ['faixa suave no escuro', escuro.suaveTexto, escuro.suave, 4.5]);
    return pares.map(([nome, a, b, min]) => { const c = contrasteD105(a, b); return { nome, a, b, contraste: c === null ? null : +c.toFixed(2), ok: c !== null && c >= min }; });
  } catch (e) { return { erro: ERRO_RES_D105 }; }
}

// O escuro só vale quando a pessoa escolhe (data-tema="escuro"), nunca pelo sistema, e só na tela.
function paraCssD105(r) {
  try {
    if (r === null || typeof r !== 'object' || r.erro || !r.claro || !r.escuro || !r.tons) return { erro: ERRO_RES_D105 };
    const campos = ['texto', 'botao', 'botaoTexto', 'suave', 'suaveTexto', 'borda'];
    if (![r.claro, r.escuro].every((o) => o !== null && typeof o === 'object' && campos.every((k) => typeof o[k] === 'string' && /^#[0-9a-f]{6}$/i.test(o[k]))) || !Object.values(r.tons).every((c) => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))) return { erro: 'Nenhum tom da cor passa em todos os fundos: o resultado não tem todos os tons. Mude a cor ou os fundos.' };   // sem tom que passe, o campo vem vazio: nunca escrever "undefined" no CSS
    const v = (o) => '--marca-texto: ' + o.texto + '; --marca-botao: ' + o.botao + '; --marca-botao-texto: ' + o.botaoTexto + '; --marca-suave: ' + o.suave + '; --marca-suave-texto: ' + o.suaveTexto + '; --marca-borda: ' + o.borda + ';';
    return ':root { ' + Object.entries(r.tons).map(([d, c]) => '--marca-' + d + ': ' + c + ';').join(' ') + '\n  ' + v(r.claro) + ' }\n@media screen { :root[data-tema="escuro"] { ' + v(r.escuro) + ' } }\n';
  } catch (e) { return { erro: ERRO_RES_D105 }; }
}
