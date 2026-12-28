// Trazido do Repositório SoluFácil, regra 92 de testes.
// Regra 92: o app tem um teto de peso, e o CI acusa quando passa. Mede o que o celular baixa de verdade:
// o CASCO do service worker inteiro (o que a instalação baixa) e a página inicial (index.html, o CSS, os
// scripts e as fontes que o CSS pede). Texto conta comprimido em gzip, como o servidor manda; fonte e imagem
// já vêm comprimidas e contam como estão. O teto fica no package.json ("tetoDePeso"), e o resumo diz os
// arquivos mais pesados, para a conversa ser sobre o que cortar.
import { readFileSync, existsSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import path from 'node:path';

export const TETO_PADRAO = { casco: 250 * 1024, paginaInicial: 120 * 1024, texto: 30 * 1024, binario: 60 * 1024 };
const JA_COMPRIMIDO = /\.(woff2?|png|jpe?g|webp|avif|gif|ico|mp3|mp4|zip)$/i;

export const kb = (n) => `${(n / 1024).toFixed(1).replace('.', ',')} KB`;

export function pesoDe(conteudo, nome) {
  const bytes = conteudo.length;
  return { bytes, transferido: JA_COMPRIMIDO.test(nome) ? bytes : gzipSync(conteudo, { level: 9 }).length };
}

// Lista do CASCO do sw.js, ou null quando não dá para ler com segurança (sem a lista, vazia, com spread, concat, crase ou
// nome no lugar do texto): quem chama acusa, em vez de medir 0 KB.
export function cascoDoSw(js) {
  const m = /\b(?:const|let|var)\s+CASCO\s*=\s*\[((?:"[^"\n]*"|'[^'\n]*'|[^\]"'`])*)\]\s*([^\s]?)/.exec(js);
  if (!m || /[.+[]/.test(m[2])) return null;
  const itens = [...m[1].matchAll(/["']([^"']+)["']/g)].map((x) => x[1]);
  const resto = m[1].replace(/\/\/.*$/gm, '').replace(/\/\*[\s\S]*?\*\//g, '').replace(/"[^"\n]*"|'[^'\n]*'|[\s,]/g, '');
  return itens.length && !resto ? itens : null;
}

const local = (ref) => ref && !/^(?:[a-z]+:|\/\/|#)/i.test(ref);
const limpar = (ref) => ref.split(/[?#]/)[0];

// O que a página pede ao abrir: folhas de estilo e scripts.
export function pedidosDaPagina(html) {
  const refs = [];
  for (const m of html.matchAll(/<link\b[^>]*>/gi)) {
    if (/\brel=["']?stylesheet/i.test(m[0])) refs.push(/\bhref=["']?([^"'\s>]+)/i.exec(m[0])?.[1]);
  }
  for (const m of html.matchAll(/<script\b[^>]*\bsrc=["']?([^"'\s>]+)/gi)) refs.push(m[1]);
  return refs.filter(local).map(limpar);
}

export const urlsDoCss = (css) => [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)].map((m) => m[1].trim()).filter(local).map(limpar);

// medida = { casco: [{ arquivo, bytes, transferido }], paginaInicial: [...], faltando: [arquivo], erros: [texto] }
export function pesar(raiz) {
  const faltando = [], erros = [];
  const medir = (rel) => {
    const arq = path.posix.normalize(rel === './' || rel === '' ? 'index.html' : rel.replace(/^\.?\//, ''));
    const p = path.join(raiz, arq);
    if (!existsSync(p)) { faltando.push(arq); return null; }
    return { arquivo: arq, ...pesoDe(readFileSync(p), arq) };
  };
  const unicos = (lista) => [...new Map(lista.filter(Boolean).map((x) => [x.arquivo, x])).values()];
  const sw = path.join(raiz, 'sw.js');
  const lista = existsSync(sw) ? cascoDoSw(readFileSync(sw, 'utf8')) : [];
  if (!lista) erros.push('não consegui ler o CASCO de sw.js (esperado: const CASCO = ["a", "b"], só com textos entre aspas, sem spread nem concat): o peso não foi medido');
  const casco = unicos((lista || []).map(medir));
  const inicial = [medir('index.html')];
  if (inicial[0]) {
    for (const ref of pedidosDaPagina(readFileSync(path.join(raiz, 'index.html'), 'utf8'))) {
      const m = medir(ref);
      inicial.push(m);
      if (m && /\.css$/i.test(ref)) {
        const pasta = path.posix.dirname(m.arquivo);
        for (const u of urlsDoCss(readFileSync(path.join(raiz, m.arquivo), 'utf8'))) inicial.push(medir(path.posix.join(pasta, u)));
      }
    }
  }
  return { casco, paginaInicial: unicos(inicial), faltando: [...new Set(faltando)], erros };
}

const soma = (lista) => lista.reduce((t, x) => t + x.transferido, 0);
const maisPesados = (lista, n = 3) => [...lista].sort((a, b) => b.transferido - a.transferido).slice(0, n).map((x) => `${x.arquivo} ${kb(x.transferido)}`).join(', ');

export function conferirPeso(medida, teto = TETO_PADRAO) {
  const t = { ...TETO_PADRAO, ...teto };
  const problemas = [...(medida.erros || []), ...medida.faltando.map((a) => `"${a}" é pedido e não existe`)];
  const casco = soma(medida.casco), inicial = soma(medida.paginaInicial);
  if (casco > t.casco) problemas.push(`o CASCO baixa ${kb(casco)}, e o teto é ${kb(t.casco)} (mais pesados: ${maisPesados(medida.casco)})`);
  if (inicial > t.paginaInicial) problemas.push(`a página inicial baixa ${kb(inicial)}, e o teto é ${kb(t.paginaInicial)} (mais pesados: ${maisPesados(medida.paginaInicial)})`);
  for (const x of unicosDeTudo(medida)) {
    const binario = JA_COMPRIMIDO.test(x.arquivo);
    const limite = binario ? t.binario : t.texto;
    if (x.transferido > limite) problemas.push(`${x.arquivo} tem ${kb(x.transferido)}${binario ? '' : ' comprimido'}, e o teto por ${binario ? 'imagem ou fonte' : 'arquivo de texto'} é ${kb(limite)}`);
  }
  return problemas;
}
const unicosDeTudo = (m) => [...new Map([...m.casco, ...m.paginaInicial].map((x) => [x.arquivo, x])).values()];

export function resumoDoPeso(medida) {
  return `CASCO: ${kb(soma(medida.casco))} em ${medida.casco.length} arquivos (mais pesados: ${maisPesados(medida.casco)}). `
    + `Página inicial: ${kb(soma(medida.paginaInicial))} em ${medida.paginaInicial.length} arquivos.`;
}

// Para a regra 100: teto do package.json ("tetoDePeso"), ou o padrão.
export function conferirApp(raiz) {
  if (!existsSync(path.join(raiz, 'index.html'))) return { pulado: 'sem index.html' };
  const pacote = existsSync(path.join(raiz, 'package.json')) ? JSON.parse(readFileSync(path.join(raiz, 'package.json'), 'utf8')) : {};
  return conferirPeso(pesar(raiz), pacote.tetoDePeso);
}
