// Trazido do Repositório SoluFácil, regra 08 de testes (docs/testes/regras/regra08.mjs), em 02/12/2026.
// Regra 8: test.only esquecido derruba o CI.
// O test.only serve para rodar um caso só enquanto se conserta. Esquecido, ele mente: no Node 22,
// com --test-only no comando (ou no NODE_OPTIONS), só o caso marcado roda e o resto da suíte some
// do placar, verde; no Playwright Test, o .only vale sempre. Sem a opção, o Node roda tudo, mas o
// aviso fica no log e a marca no código. Aqui o CI acusa a marca nos testes e a opção na configuração.
// Uso no CI, na raiz do app: node regra08.mjs

import { readFileSync, readdirSync, existsSync } from 'node:fs';
import path from 'node:path';

const MARCAS = [
  /\b(?:test|it|describe|suite)(?:\.describe)?\.only\s*\(/,
  /\bonly\s*:\s*true\b/,
  /\.runOnly\s*\(\s*true\s*\)/,
];

export function onlyNoCodigo(fonte, arquivo = '') {
  const achados = [];
  fonte.split('\n').forEach((l, i) => {
    const codigo = l.replace(/\/\/.*$/, '');
    if (/^\s*\*/.test(codigo)) return;
    if (MARCAS.some((re) => re.test(codigo))) achados.push({ arquivo, linha: i + 1, motivo: `.only esquecido: ${l.trim().slice(0, 60)}` });
  });
  return achados;
}

// Configuração: --test-only em script, no CI ou no NODE_OPTIONS; Playwright Test sem forbidOnly.
export function onlyNaConfiguracao(arquivos) {
  const achados = [];
  for (const [arquivo, texto] of Object.entries(arquivos)) {
    texto.split('\n').forEach((l, i) => {
      if (/--test-only\b/.test(l)) achados.push({ arquivo, linha: i + 1, motivo: '--test-only roda só os casos marcados e esconde o resto' });
    });
    if (/playwright\.config\.(m?js|ts)$/.test(arquivo) && !/forbidOnly\s*:\s*(!!\s*)?process\.env\.CI|forbidOnly\s*:\s*true/.test(texto)) {
      achados.push({ arquivo, linha: 1, motivo: 'Playwright Test sem forbidOnly: !!process.env.CI deixa o .only passar no CI' });
    }
  }
  return achados;
}

function listar(pasta, filtro, fundo = true) {
  if (!existsSync(pasta)) return [];
  return readdirSync(pasta, { withFileTypes: true }).flatMap((e) => {
    const p = path.join(pasta, e.name);
    if (e.isDirectory()) return fundo ? listar(p, filtro) : [];
    return filtro.test(e.name) ? [p] : [];
  });
}

export function conferirProjeto(raiz) {
  const ler = (p) => readFileSync(p, 'utf8');
  const testes = listar(path.join(raiz, 'tests'), /\.(m?js|ts)$/);
  const config = [
    ...['package.json', 'playwright.config.js', 'playwright.config.mjs', 'playwright.config.ts'].map((f) => path.join(raiz, f)).filter(existsSync),
    ...listar(path.join(raiz, '.github', 'workflows'), /\.ya?ml$/, false),
  ];
  const rel = (p) => path.relative(raiz, p);
  return [
    ...testes.flatMap((p) => onlyNoCodigo(ler(p), rel(p))),
    ...onlyNaConfiguracao(Object.fromEntries(config.map((p) => [rel(p), ler(p)]))),
  ];
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const achados = conferirProjeto(process.argv[2] || process.cwd());
  for (const a of achados) console.log(`${a.arquivo}:${a.linha}  ${a.motivo}`);
  if (!achados.length) console.log('Nenhum .only esquecido.');
  process.exit(achados.length ? 1 : 0);
}
