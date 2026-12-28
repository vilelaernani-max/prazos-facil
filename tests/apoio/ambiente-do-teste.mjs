// Trazido do Repositório SoluFácil, regra 15 de testes.
// Regra 15: o ambiente do teste é conferido no começo: versão do Node, fuso, idioma e versão das
// ferramentas de teste.
// Teste que passa por sorte do ambiente engana. Com TZ=America/Sao_Paul (letra faltando) o Node não
// reclama: roda em UTC e a suíte de datas fica verde onde devia ficar vermelha. Node montado sem os
// dados de idioma formata R$ em inglês. E a semente do fast-check só repete a mesma sequência com a
// mesma versão do fast-check. Aqui, antes do primeiro teste, tudo isso é conferido, e o erro diz o
// que está errado e como arrumar.
// Uso no CI, antes do npm test:  node regra15.mjs [pasta do projeto]
// Ou no começo da suíte:         import { exigirAmbiente } from './regra15.mjs'; exigirAmbiente();

import { readFileSync, existsSync } from 'node:fs';
import path from 'node:path';

const lerJson = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);

// Versão do Node pedida pelo projeto: .nvmrc ou engines.node. Aceita "22", "22.x", "v22.11.0",
// "^22", "~22.11" (major igual) e ">=22" (major igual ou maior).
export function nodeAceito(pedido, versao) {
  const m = /^\s*(>=)?\s*[v^~]?(\d+)/.exec(String(pedido));
  if (!m) return null;
  const major = Number(String(versao).replace(/^v/, '').split('.')[0]);
  return m[1] ? major >= Number(m[2]) : major === Number(m[2]);
}

// O fuso pedido em TZ foi mesmo aplicado? TZ com erro de digitação vira UTC em silêncio.
export function conferirFuso({ env = process.env, intl = Intl, aceitos = null } = {}) {
  const tz = env.TZ;
  if (!tz) return ['TZ não definido: o teste usa o fuso da máquina. Ponha TZ=America/Sao_Paulo (ou o fuso da matriz da regra 1)'];
  const aplicado = new intl.DateTimeFormat().resolvedOptions().timeZone;
  if (aplicado !== tz) return [`TZ=${tz} não foi aplicado (o Node está em ${aplicado ?? 'UTC, por não reconhecer o nome'}): confira a grafia, ex.: America/Sao_Paulo`];
  if (aceitos && !aceitos.includes(tz)) return [`TZ=${tz} fora dos fusos combinados: ${aceitos.join(', ')}`];
  return [];
}

// O Node tem os dados de português? Sem eles, o Intl cai no inglês sem avisar.
export function conferirIdioma({ intl = Intl } = {}) {
  const real = new intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(1234.5).replace(/\s/g, ' ');
  const mes = new intl.DateTimeFormat('pt-BR', { month: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2026, 0, 15)));
  const problemas = [];
  if (intl.NumberFormat.supportedLocalesOf(['pt-BR']).length === 0) problemas.push('o Node não tem o idioma pt-BR (montado com small-icu): use o Node oficial, que vem com todos os idiomas');
  if (real !== 'R$ 1.234,50') problemas.push(`R$ 1.234,50 saiu como "${real}": os dados de idioma do Node estão incompletos`);
  if (mes !== 'janeiro') problemas.push(`o mês 1 saiu como "${mes}" em vez de "janeiro"`);
  return problemas;
}

// Ferramentas de teste com versão exata, travada no lockfile e igual à instalada.
export function conferirFerramentas(raiz) {
  const pacote = lerJson(path.join(raiz, 'package.json'));
  if (!pacote) return [`sem package.json em ${raiz}`];
  const deps = { ...pacote.dependencies, ...pacote.devDependencies };
  const nomes = Object.keys(deps);
  if (nomes.length === 0) return [];
  const problemas = [];
  const trava = lerJson(path.join(raiz, 'package-lock.json'));
  if (!trava) problemas.push('sem package-lock.json: rode npm install uma vez e ponha o arquivo no Git (segurança 6)');
  for (const nome of nomes) {
    const pedido = deps[nome];
    if (!/^\d+\.\d+\.\d+(?:-[\w.]+)?$/.test(pedido)) { problemas.push(`${nome} pede "${pedido}": use a versão exata (sem ^ ou ~), para a semente repetir igual`); continue; }
    const travada = trava?.packages?.[`node_modules/${nome}`]?.version;
    if (trava && travada !== pedido) problemas.push(`${nome}: package.json pede ${pedido} e o package-lock.json trava ${travada ?? 'nada'}: rode npm install`);
    const instalada = lerJson(path.join(raiz, 'node_modules', nome, 'package.json'))?.version;
    // Não instalada ainda não é versão errada: o CI roda `npm test` (só Node) antes de instalar o Playwright.
    if (instalada !== undefined && instalada !== pedido) problemas.push(`${nome}: instalado ${instalada}, pedido ${pedido}: rode npm ci`);
  }
  return problemas;
}

export function conferirNode(raiz, versao = process.versions.node) {
  const nvmrc = path.join(raiz, '.nvmrc');
  const pedido = existsSync(nvmrc) ? readFileSync(nvmrc, 'utf8').trim() : lerJson(path.join(raiz, 'package.json'))?.engines?.node;
  if (!pedido) return ['versão do Node não declarada: ponha "engines": { "node": "22.x" } no package.json ou um .nvmrc'];
  const ok = nodeAceito(pedido, versao);
  if (ok === null) return [`não entendi a versão do Node pedida: "${pedido}"`];
  return ok ? [] : [`Node ${versao} rodando, o projeto pede ${pedido}`];
}

export function conferirAmbiente({ raiz = process.cwd(), env = process.env, intl = Intl, versao = process.versions.node, fusos = null } = {}) {
  return [...conferirNode(raiz, versao), ...conferirFuso({ env, intl, aceitos: fusos }), ...conferirIdioma({ intl }), ...conferirFerramentas(raiz)];
}

export function exigirAmbiente(opcoes) {
  const problemas = conferirAmbiente(opcoes);
  if (problemas.length) throw new Error(`ambiente do teste fora do combinado:\n- ${problemas.join('\n- ')}`);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const raiz = path.resolve(process.argv[2] || '.');
  const problemas = conferirAmbiente({ raiz, fusos: process.env.FUSOS_ACEITOS?.split(',') ?? null });
  if (problemas.length) { console.log(`ambiente do teste fora do combinado:\n- ${problemas.join('\n- ')}`); process.exit(1); }
  console.log(`ambiente ok: Node ${process.versions.node}, TZ=${process.env.TZ}, pt-BR`);
}
