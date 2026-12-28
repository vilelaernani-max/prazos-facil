// Trazido do Repositório SoluFácil, regra 96 de testes (docs/testes/regras/regra96.mjs), em 02/12/2026.
// Regra 96: os links internos do app e do site apontam para algo que existe. Link quebrado não dá erro
// no teste: dá 404 no celular da cliente, ou o ícone que some, ou o atalho do app instalado que abre
// em branco. Aqui uma conferência sem navegador lê as páginas (.html), o CSS, o manifest, o CASCO do
// sw.js e os caminhos escritos no JS, e confere cada caminho interno: o arquivo existe com a grafia
// exata (o GitHub Pages roda em Linux, onde Icone.png e icone.png são arquivos diferentes), a âncora
// #id existe na página de destino, nada começa com "/" (no GitHub Pages o app mora em /nome-do-repo/)
// e nada sai da pasta do app. Endereço de fora (https:, mailto:, tel:) e rota "#/agenda" não entram.
// Uso: node tests/links.mjs [pasta do app]
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

export const PASTAS_FORA = ['node_modules', '.git', 'tests', 'docs', 'coverage'];

// Todos os arquivos do app, com o caminho relativo escrito com "/".
export function listarArquivos(raiz, fora = PASTAS_FORA) {
  const saida = [];
  const andar = (rel) => {
    for (const e of readdirSync(path.join(raiz, rel), { withFileTypes: true })) {
      const r = rel ? `${rel}/${e.name}` : e.name;
      if (e.isDirectory()) { if (!fora.includes(e.name)) andar(r); } else saida.push(r);
    }
  };
  andar('');
  return saida;
}

const linhaDe = (texto, indice) => texto.slice(0, indice).split('\n').length;
const seguro = (s) => { try { return decodeURIComponent(s); } catch { return s; } };
const DE_FORA = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i; // https:, mailto:, tel:, data:, blob:, //cdn

// Resolve um caminho escrito num arquivo e diz o que há de errado com ele (ou null).
function checar(caminho, base, ctx) {
  const bruto = caminho.trim();
  if (!bruto || DE_FORA.test(bruto) || bruto.includes('${')) return null;
  if (bruto.startsWith('/')) return `"${bruto}" começa com "/": no GitHub Pages o app fica em /nome-do-repo/, e isso aponta para fora dele; use caminho relativo`;
  const [semAncora, ...resto] = bruto.split('#');
  const ancora = resto.join('#');
  const [parte] = semAncora.split('?');
  let decod;
  try { decod = decodeURI(parte); } catch { return `"${bruto}" tem um % que não é código válido`; }
  let alvo = parte === '' ? ctx.pagina : path.posix.normalize(path.posix.join(base, decod));
  if (alvo === '.' || alvo.endsWith('/') || parte.endsWith('/')) alvo = path.posix.join(alvo === '.' ? '' : alvo, 'index.html');
  if (alvo.startsWith('..')) return `"${bruto}" sai da pasta do app`;
  if (!ctx.existe.has(alvo)) {
    const parecido = ctx.porMinusculo.get(alvo.toLowerCase());
    return parecido
      ? `"${bruto}" não existe com essa grafia (o arquivo é ${parecido}); no GitHub Pages maiúscula e minúscula contam`
      : `"${bruto}" não existe (procurei ${alvo})`;
  }
  if (ancora && !ancora.startsWith('/') && alvo.endsWith('.html') && !ctx.ids(alvo).has(seguro(ancora))) {
    return `"${bruto}": a página ${alvo} não tem id="${ancora}"`;
  }
  return null;
}

// arquivos: { 'index.html': '...', 'site/precos.html': '...', 'icones/a.png': null, ... } (null = binário)
export function conferirLinks(arquivos) {
  const nomes = Object.keys(arquivos);
  const existe = new Set(nomes);
  const porMinusculo = new Map(nomes.map((n) => [n.toLowerCase(), n]));
  const cacheIds = new Map();
  const ids = (pagina) => {
    if (!cacheIds.has(pagina)) {
      const t = arquivos[pagina] || '';
      cacheIds.set(pagina, new Set([...t.matchAll(/\s(?:id|name)\s*=\s*["']([^"']+)["']/g)].map((m) => m[1])));
    }
    return cacheIds.get(pagina);
  };
  const problemas = [];
  const anotar = (arquivo, texto, indice, caminho, base, pagina = arquivo) => {
    const p = checar(caminho, base, { existe, porMinusculo, ids, pagina });
    if (p) problemas.push(`${arquivo}:${linhaDe(texto, indice)}  ${p}`);
  };
  const pasta = (f) => { const d = path.posix.dirname(f); return d === '.' ? '' : d; };

  for (const f of nomes) {
    const texto = arquivos[f];
    if (typeof texto !== 'string') continue;
    if (f.endsWith('.html')) {
      for (const m of texto.matchAll(/\s(href|src|poster|action|srcset)\s*=\s*(?:(["'])(.*?)\2|([^\s"'>]+))/gis)) {
        const valor = m[3] ?? m[4];
        const valores = m[1].toLowerCase() === 'srcset' ? valor.split(',').map((s) => s.trim().split(/\s+/)[0]) : [valor];
        for (const v of valores) anotar(f, texto, m.index, v, pasta(f));
      }
    } else if (f.endsWith('.css')) {
      for (const m of texto.matchAll(/@import\s+(["'])([^"']+)\1/g)) anotar(f, texto, m.index, m[2], pasta(f));
      for (const m of texto.matchAll(/url\(\s*(["']?)([^"')]+)\1\s*\)/g)) anotar(f, texto, m.index, m[2], pasta(f));
    } else if (f.endsWith('.webmanifest') || f === 'manifest.json') {
      let man;
      try { man = JSON.parse(texto); } catch { problemas.push(`${f}:1  o manifest não é JSON válido`); continue; }
      const linha = (v) => Math.max(0, texto.indexOf(JSON.stringify(v)));
      const campos = [['start_url', man.start_url], ['scope', man.scope],
        ...(man.icons || []).map((i) => ['icons', i.src]),
        ...(man.screenshots || []).map((i) => ['screenshots', i.src]),
        ...(man.shortcuts || []).flatMap((s) => [['shortcuts', s.url], ...(s.icons || []).map((i) => ['shortcuts', i.src])])];
      for (const [, v] of campos) if (typeof v === 'string') anotar(f, texto, linha(v), v, pasta(f), 'index.html');
      // O start_url tem que ficar dentro do scope, senão o navegador ignora o scope.
      if (typeof man.start_url === 'string' && typeof man.scope === 'string') {
        const norm = (p) => path.posix.normalize(path.posix.join(pasta(f), p)).replace(/^\.\/?/, '');
        const s = norm(man.scope), u = norm(man.start_url.split(/[?#]/)[0]);
        const dentro = s === '' || (u + '/').startsWith(s.replace(/\/?$/, '/'));
        if (!dentro) problemas.push(`${f}:${linhaDe(texto, linha(man.start_url))}  start_url "${man.start_url}" fica fora do scope "${man.scope}"`);
      }
    } else if (/\.(m?js)$/.test(f)) {
      // CASCO do service worker: cada entrada, com a grafia exata.
      const casco = /CASCO\s*=\s*\[([^\]]*)\]/.exec(texto);
      if (casco) {
        for (const m of casco[1].matchAll(/(["'`])([^"'`]+)\1/g)) anotar(f, texto, casco.index + 1 + m.index, m[2], pasta(f), 'index.html');
      }
      // import relativo ao próprio arquivo; os demais são relativos à página (a raiz do app).
      for (const m of texto.matchAll(/\b(?:import\s*(?:[^'"`;]*?from\s*)?|export\s[^'"`;]*?from\s*|import\(\s*)(["'])(\.{0,2}\/[^"']+)\1/g)) anotar(f, texto, m.index, m[2], pasta(f));
      for (const m of texto.matchAll(/new URL\(\s*(["'])(\.{1,2}\/[^"']+)\1\s*,\s*import\.meta\.url/g)) anotar(f, texto, m.index, m[2], pasta(f));
      for (const m of texto.matchAll(/\b(?:serviceWorker\.register|new (?:Shared)?Worker|importScripts|location\.assign|location\.replace)\(\s*(["'])([^"']+)\1/g)) anotar(f, texto, m.index, m[2], '', 'index.html');
      for (const m of texto.matchAll(/\b(?:fetch\(|location\.href\s*=)\s*(["'])([^"']+\.(?:json|html|js|css|webmanifest|png|svg|webp|woff2?))\1/g)) anotar(f, texto, m.index, m[2], '', 'index.html');
    }
  }
  return problemas;
}

// Lê a pasta do app: texto para o que se confere, null para o resto (imagem, fonte).
export function lerApp(raiz, fora = PASTAS_FORA) {
  const texto = /\.(html|css|webmanifest|json|m?js)$/;
  return Object.fromEntries(listarArquivos(raiz, fora).map((f) => [f, texto.test(f) ? readFileSync(path.join(raiz, f), 'utf8') : null]));
}

// Para a regra 100.
export function conferirApp(raiz) {
  if (!existsSync(path.join(raiz, 'index.html'))) return { pulado: 'sem index.html' };
  return conferirLinks(lerApp(raiz));
}

if (process.argv[1] && import.meta.url === `file://${process.argv[1]}`) {
  const r = conferirApp(process.argv[2] || process.cwd());
  const lista = Array.isArray(r) ? r : [];
  for (const p of lista) console.log(p);
  console.log(r.pulado ? `pulado: ${r.pulado}` : lista.length ? `${lista.length} link(s) quebrado(s).` : 'Todos os links internos apontam para algo que existe.');
  process.exit(lista.length ? 1 : 0);
}
