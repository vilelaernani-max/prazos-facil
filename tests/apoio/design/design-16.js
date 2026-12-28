// Barra de navegação embaixo (design 16). O arquivo de regras traz só o HTML de dois itens e o CSS; aqui entra o que a regra descreve em palavras: de 3 a 5 destinos, o que passa de 5 vai para um item "Mais" (a tela
// do Mais é do app: a função devolve `noMais` para ela listar), nome curto em todo item (ícone sozinho não vale), um só item atual (`aria-current="page"`, o do `atual`; se o atual está no Mais, é o Mais) e destino
// que só pode ser do próprio app: o `href` do arquivo era `/agenda`, e dado de fora virava `javascript:` ou outro site (só passam `/caminho`, `#/rota` e `https://`, sem espaço, controle nem barra invertida; o resto vira `#/`).
// Texto sempre por `textContent`. O CSS (design-16.css) usa os tokens da família e põe a classe `com-nav-baixo` no `body`. O destino só pode ser do próprio app: `/caminho`, `#/rota` ou um `https://` da mesma origem da página (sem usuário nem
// senha no endereço: `https://qualquer.site` e `https://a:b@site` viravam link); o nome passa pela lista de invisíveis e um nome que só tem invisível não vira item (vinha item sem nome).
const NAV_MAX = 5;
const INVISIVEL_16 = /[\u0000-\u001F\u007F-\u009F\u00AD\u034F\u0600-\u0605\u061C\u06DD\u070F\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF9-\uFFFC\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}\u{1D173}-\u{1D17A}]/gu;
const hrefDaBarra = (h, origem = globalThis.location?.origin) => {
  const s = String(h ?? ''); if (/[\x00-\x20\x7f-\x9f\\]/.test(s)) return '#/';
  if (/^(\/(?![\/\\])|#\/)/.test(s)) return s;
  try { const u = new URL(s); return u.protocol === 'https:' && u.origin === origem && !u.username && !u.password ? s : '#/'; } catch { return '#/'; }
};
const PONTOS = ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'];
// destinos: [{ id, nome, rota, icone: ['M... (caminhos de um SVG 24x24)'] }]. Devolve { barra, noMais }.
function barraDeNavegacao(destinos, { atual, nome = 'Principal', rotuloMais = 'Mais', rotaMais = '#/mais', doc = document } = {}) {
  const lista = (Array.isArray(destinos) ? destinos : []).map((d) => ({ id: d?.id, nome: String(d?.nome ?? '').normalize('NFC').replace(/\s+/g, ' ').replace(INVISIVEL_16, '').trim(), rota: hrefDaBarra(d?.rota), icone: Array.isArray(d?.icone) ? d.icone : PONTOS })).filter((d) => d.nome);
  if (lista.length < 3) throw new Error('a barra de baixo pede de 3 a 5 destinos');
  const sobra = lista.length > NAV_MAX;
  const noMais = sobra ? lista.slice(NAV_MAX - 1) : [];
  const itens = sobra ? [...lista.slice(0, NAV_MAX - 1), { id: '__mais', nome: rotuloMais, rota: hrefDaBarra(rotaMais), icone: PONTOS }] : lista;
  const ativo = itens.find((d) => d.id !== undefined && d.id === atual) || (noMais.some((d) => d.id !== undefined && d.id === atual) ? itens[itens.length - 1] : null);
  const NS = 'http://www.w3.org/2000/svg';
  const barra = doc.createElement('nav'); barra.className = 'nav-baixo'; barra.setAttribute('aria-label', nome);
  for (const d of itens) {
    const a = doc.createElement('a'); a.href = d.rota;
    if (d === ativo) a.setAttribute('aria-current', 'page');
    const ic = doc.createElement('span'); ic.className = 'nav-icone'; ic.setAttribute('aria-hidden', 'true');
    const svg = doc.createElementNS(NS, 'svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('class', 'icone');
    for (const c of d.icone) { const p = doc.createElementNS(NS, 'path'); p.setAttribute('d', String(c)); svg.append(p); }
    ic.append(svg);
    const n = doc.createElement('span'); n.className = 'nav-nome'; n.textContent = d.nome;
    a.append(ic, n); barra.append(a);
  }
  return { barra, noMais };
}
