// Trazido do Repositório SoluFácil, regra 13 de testes.
// Regra 13: cada módulo de src tem seu arquivo de teste, e o CI acusa o módulo sem teste.
// Módulo novo entra sem teste porque "é pequeno", e é ali que o erro aparece três versões depois.
// Aqui o CI lista os arquivos de src/ e procura, nos testes, quem usa cada um pelo caminho, em código:
// import, import(), require, new URL('../src/x.js', import.meta.url) ou a leitura do arquivo (readFileSync, join,
// resolve...). Menção em comentário ou em texto solto (lista, mensagem) não conta. Módulo que ninguém usa é
// acusado. A exceção é escrita em tests/sem-teste.json, com o motivo e o arquivo de teste (*.test.mjs ou *.e2e.mjs,
// fora de tests/apoio/) que cobre o módulo de outro jeito (o e2e, por exemplo); exceção que sobra (o módulo ganhou
// teste ou sumiu) também é acusada. Limite: o teste só precisa usar o módulo, não conferir o que ele faz.
// Uso no CI, na raiz do app: node regra13.mjs

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';
import { lerCodigo } from './sem-comentarios.mjs';

const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

export function modulosSemTeste({ modulos, testes, excecoes = {}, existe = () => true }) {
  const achados = [];
  const CHAMADAS = /^(?:import|require|URL|readFileSync|readFile|ler|existsSync|join|resolve|createRequire|pathToFileURL)$/;
  const usadoEm = ({ codigo }, mod) => {
    const re = new RegExp(`(?:^|[/'"\`])src/${escapar(mod)}['"\`]`, 'gm');
    for (const m of codigo.matchAll(re)) {
      const aberta = /['"`]/.test(m[0][0]) ? m.index : Math.max(...['"', "'", '`'].map((q) => codigo.lastIndexOf(q, m.index)));
      const antes = codigo.slice(0, aberta);
      if (/\b(?:from|import)\s*$/.test(antes)) return true;
      let nivel = 0, i = antes.length - 1;
      for (; i >= 0; i--) { if (antes[i] === ')') nivel++; else if (antes[i] === '(' && nivel-- === 0) break; }
      if (i >= 0 && CHAMADAS.test(/([\w$]+)\s*$/.exec(antes.slice(0, i))?.[1] ?? '')) return true;
    }
    return false;
  };
  const lidos = testes.map((t) => lerCodigo(t.texto));
  const importado = (mod) => lidos.some((l) => usadoEm(l, mod));
  for (const mod of modulos) {
    const coberto = importado(mod);
    const motivo = excecoes[`src/${mod}`];
    if (coberto && motivo !== undefined) achados.push({ modulo: `src/${mod}`, motivo: 'exceção sobrando: o módulo já tem teste, tire de tests/sem-teste.json' });
    else if (!coberto && motivo === undefined) achados.push({ modulo: `src/${mod}`, motivo: 'nenhum teste importa este módulo: crie tests/' + mod.replace(/\.js$/, '.test.mjs') + ' ou escreva a exceção' });
    else if (!coberto) {
      const citado = /\btests\/(?!apoio\/)[\w./-]+\.(?:test|e2e)\.m?js\b/.exec(String(motivo))?.[0];
      if (!citado) achados.push({ modulo: `src/${mod}`, motivo: 'exceção sem o arquivo de teste que cobre o módulo (um *.test.mjs ou *.e2e.mjs fora de tests/apoio/, ex.: "coberto por tests/e2e/telas.e2e.mjs")' });
      else if (!existe(citado)) achados.push({ modulo: `src/${mod}`, motivo: `exceção cita ${citado}, que não existe` });
    }
  }
  for (const chave of Object.keys(excecoes)) {
    if (!modulos.includes(chave.replace(/^src\//, ''))) achados.push({ modulo: chave, motivo: 'exceção sobrando: o módulo não existe mais' });
  }
  return achados;
}

function listar(pasta, filtro, base = pasta) {
  if (!existsSync(pasta)) return [];
  return readdirSync(pasta, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(pasta, e.name);
    if (e.isDirectory()) return listar(p, filtro, base);
    return filtro.test(e.name) ? [path.relative(base, p).split(path.sep).join('/')] : [];
  });
}

export function conferirProjeto(raiz) {
  const modulos = listar(path.join(raiz, 'src'), /\.m?js$/);
  const testes = listar(path.join(raiz, 'tests'), /\.m?js$/).map((t) => ({ caminho: t, texto: readFileSync(path.join(raiz, 'tests', t), 'utf8') }));
  const arq = path.join(raiz, 'tests', 'sem-teste.json');
  const excecoes = existsSync(arq) ? JSON.parse(readFileSync(arq, 'utf8')) : {};
  return modulosSemTeste({ modulos, testes, excecoes, existe: (p) => existsSync(path.join(raiz, p)) });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const achados = conferirProjeto(process.argv[2] || process.cwd());
  for (const a of achados) console.log(`${a.modulo}  ${a.motivo}`);
  if (!achados.length) console.log('Todo módulo de src tem teste (ou exceção com motivo).');
  process.exit(achados.length ? 1 : 0);
}
