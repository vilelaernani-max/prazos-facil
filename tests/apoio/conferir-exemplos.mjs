// Trazido do Repositório SoluFácil, regra 24 de testes.
// Regra 24: cada arquivo de exemplo da pasta de testes tem motivo escrito e alguém que o usa.
// A pasta de arquivos de exemplo cresce e ninguém sabe mais o que é "teste2.json", se ainda serve, ou
// se pode apagar. Dois arquivos iguais testam a mesma coisa, um arquivo de 5 MB deixa o clone lento, e
// o arquivo que nenhum teste lê fica verde para sempre sem provar nada. Aqui o LEIAME.md da pasta tem uma
// linha por arquivo (ou por subpasta, terminada em /), com o motivo. O conferidor do CI acusa, com o
// caminho: arquivo sem linha no LEIAME, motivo vago, linha de arquivo que não existe, arquivo que nenhum
// teste cita pelo nome, arquivo grande sem dizer por quê e dois arquivos com o mesmo conteúdo.
// No molde: tests/fixtures/LEIAME.md e tests/apoio/conferir-exemplos.mjs.
// Formato da linha: - `clientes-excel.csv`: planilha do Excel do Windows, para o importador (regra 22)
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import path from 'node:path';

const VAGOS = /^(teste|exemplo|arquivo|dados|fixture|mock|temp|tmp|novo|outro)( de teste| de exemplo)?\.?$/i;
const LINHA = /^\s*[-*]\s+`?([^`:]+?)`?\s*:\s*(.*)$/;

export function lerLeiame(texto) {
  const entradas = new Map();
  for (const l of texto.split('\n')) {
    const m = LINHA.exec(l);
    if (m) entradas.set(m[1].trim(), m[2].trim());
  }
  return entradas;
}

// arquivos: [{ caminho (relativo à pasta), bytes }]; leiame: texto do LEIAME.md; testes: [{ caminho, texto }].
export function conferirExemplos({ arquivos, leiame, testes, maxBytes = 200 * 1024 }) {
  const problemas = [];
  const entradas = lerLeiame(leiame);
  const pastas = [...entradas.keys()].filter((k) => k.endsWith('/'));
  const cobertura = (c) => (entradas.has(c) ? c : pastas.find((p) => c.startsWith(p)));
  const citado = (nome) => testes.some((t) => t.texto.includes(nome));
  const somas = new Map();
  for (const { caminho, bytes } of arquivos) {
    if (caminho === 'LEIAME.md') continue;
    const chave = cobertura(caminho);
    if (!chave) { problemas.push(`${caminho}: sem motivo no LEIAME.md`); continue; }
    const motivo = entradas.get(chave);
    if (chave === caminho) {
      if (motivo.length < 15 || VAGOS.test(motivo)) problemas.push(`${caminho}: motivo vago ("${motivo}"); diga o que ele prova e para qual teste`);
      if (!citado(path.basename(caminho))) problemas.push(`${caminho}: nenhum teste cita "${path.basename(caminho)}"; se ninguém usa, apague`);
    }
    if (bytes.length > maxBytes && !/grande:/i.test(motivo)) problemas.push(`${caminho}: tem ${Math.round(bytes.length / 1024)} kB, acima de ${Math.round(maxBytes / 1024)} kB; gere no teste (regras 22 e 23) ou escreva "grande: por quê" no motivo`);
    const soma = createHash('sha256').update(bytes).digest('hex');
    if (somas.has(soma)) problemas.push(`${caminho}: igual a ${somas.get(soma)}; fique com um só`);
    else somas.set(soma, caminho);
  }
  const existentes = new Set(arquivos.map((a) => a.caminho));
  for (const [chave, motivo] of entradas) {
    if (chave.endsWith('/')) {
      if (![...existentes].some((c) => c.startsWith(chave))) problemas.push(`LEIAME.md cita a pasta ${chave}, que está vazia ou não existe`);
      else if (!citado(chave.replace(/\/$/, ''))) problemas.push(`${chave}: nenhum teste cita a pasta "${chave.replace(/\/$/, '')}"`);
      if (motivo.length < 15 || VAGOS.test(motivo)) problemas.push(`${chave}: motivo vago ("${motivo}")`);
    } else if (!existentes.has(chave)) problemas.push(`LEIAME.md cita ${chave}, que não existe`);
  }
  return problemas;
}

// Lê do disco: a pasta de exemplos e os arquivos de teste (*.test.mjs, *.e2e.mjs e os de apoio).
export function lerDoDisco(pastaExemplos, pastaTestes) {
  const listar = (raiz, sub = '') => readdirSync(path.join(raiz, sub)).flatMap((n) => {
    const rel = path.posix.join(sub, n);
    return statSync(path.join(raiz, rel)).isDirectory() ? (n === 'node_modules' ? [] : listar(raiz, rel)) : [rel];
  });
  const arquivos = listar(pastaExemplos).map((c) => ({ caminho: c, bytes: readFileSync(path.join(pastaExemplos, c)) }));
  const leiame = arquivos.find((a) => a.caminho === 'LEIAME.md')?.bytes.toString('utf8') ?? '';
  const dentro = path.resolve(pastaExemplos);
  const testes = listar(pastaTestes)
    .filter((c) => /\.m?js$/.test(c) && !path.resolve(pastaTestes, c).startsWith(dentro + path.sep))
    .map((c) => ({ caminho: c, texto: readFileSync(path.join(pastaTestes, c), 'utf8') }));
  return { arquivos, leiame, testes };
}
