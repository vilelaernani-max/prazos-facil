// Trazido do Repositório SoluFácil, regra 9 de testes.
// Regra 9: nada fica pulado sem motivo e prazo. skip, todo e quarentena levam data e dono, e o CI
// acusa o vencido.
// Caso pulado "só até consertar" fica pulado para sempre, e a funcionalidade quebra sem ninguém ver.
// Aqui todo pulo diz o motivo, quem cuida e até quando: pular('motivo', { dono, ate }). Enquanto vale,
// o caso fica pulado; vencido, o caso volta a rodar sozinho. A quarentena é para caso instável: ele
// roda, mas a falha não derruba a suíte (vira todo do node:test) até a data; depois, derruba.
// Prazo máximo: 60 dias. Uso no CI: node regra09.mjs tests/*.test.mjs

import { readFileSync } from 'node:fs';
import { lerCodigo, fimDoTrecho } from './sem-comentarios.mjs';

export const PRAZO_MAXIMO_DIAS = 60;
const DIA = /^\d{4}-\d{2}-\d{2}$/;
const hojeLocal = (d = new Date()) => [d.getFullYear(), String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-'); // relógio-livre: a data de hoje é o padrão; os testes passam a sua
const diaUTC = (s) => Date.UTC(Number(s.slice(0, 4)), Number(s.slice(5, 7)) - 1, Number(s.slice(8, 10)));
const diasEntre = (a, b) => Math.round((diaUTC(b) - diaUTC(a)) / 86400000);

function marca(motivo, { dono, ate } = {}) {
  if (!String(motivo || '').trim()) throw new Error('pulo sem motivo: diga por que o caso não roda');
  if (!String(dono || '').trim()) throw new Error(`pulo sem dono: "${motivo}"`);
  if (!DIA.test(String(ate))) throw new Error(`pulo sem prazo (AAAA-MM-DD): "${motivo}"`);
  return `${motivo} (dono: ${dono}, até ${ate})`;
}

// Para o { skip } do node:test. Vencido, devolve false e o caso volta a rodar.
export function pular(motivo, { dono, ate, hoje = hojeLocal() } = {}) {
  const texto = marca(motivo, { dono, ate });
  return hoje > ate ? false : texto;
}

// Opções para o caso instável: roda sempre; até a data, a falha vira "todo" e não derruba a suíte.
export function quarentena(motivo, { dono, ate, hoje = hojeLocal() } = {}) {
  const texto = marca(`quarentena: ${motivo}`, { dono, ate });
  return hoje > ate ? {} : { todo: texto };
}

// Conferência do CI: todo skip ou todo tem motivo, dono e prazo de até 60 dias, e não está vencido.
// O prazo só vale como chamada de pular(...) ou quarentena(...) em código, com ate: 'AAAA-MM-DD', dentro do mesmo trecho do pulo:
// texto de comentário ou de string não vale. Formas reconhecidas: .skip( e .todo(, ["skip"], skip: (com ou sem aspas na chave),
// { skip } e quarentena(.
// Limites: pulo montado por variável, spread ou texto concatenado (const opcoes = { skip: true }; test("x", opcoes, ...),
// ["sk" + "ip"]) não é visto, e um pular( fora do trecho que não é do pulo não é distinguido em trecho sem ";" no fim.
const FORMAS = [/\.\s*(?:skip|todo)\s*\(/g, /\[\s*["'](?:skip|todo)["']\s*\]/g, /\b(?:skip|todo)\s*:/g, /["'](?:skip|todo)["']\s*:/g, /[{,]\s*(?:skip|todo)\s*(?=[,}])/g, /\bquarentena\s*\(/g];
const dataReal = (s) => DIA.test(s) && new Date(diaUTC(s)).toISOString().slice(0, 10) === s;

function chamadasComPrazo({ codigo, emString }, de, ate) {
  const datas = [];
  for (const m of codigo.slice(de, ate).matchAll(/\b(?:pular|quarentena)\s*\(/g)) {
    const ini = de + m.index;
    if (emString[ini]) continue;
    const abre = ini + m[0].length - 1;
    const fim = fimDoTrecho({ codigo, emString }, abre + 1);
    const d = /\bate\s*:\s*(["'])([^"']*)\1/.exec(codigo.slice(abre, fim));
    if (d) datas.push(d[2]);
  }
  return datas;
}

export function pulosSemPrazo(fonte, arquivo = '', { hoje = hojeLocal() } = {}) {
  const lido = lerCodigo(fonte), { codigo, emString } = lido;
  const achados = [], vistas = new Set();
  for (const forma of FORMAS) {
    for (const m of codigo.matchAll(forma)) {
      const chaveEmTexto = /^["']/.test(m[0]);
      if (chaveEmTexto ? (m.index > 0 && emString[m.index - 1]) : emString[m.index + m[0].search(/\S/)]) continue;
      const de = m.index + m[0].search(/skip|todo|quarentena/);
      const linha = fonte.slice(0, m.index).split('\n').length;
      if (vistas.has(linha)) continue;
      vistas.add(linha);
      const datas = chamadasComPrazo(lido, de, fimDoTrecho(lido, de));
      const ate = datas.find(dataReal);
      if (!ate) achados.push({ arquivo, linha, motivo: datas.length ? `data do pulo inválida ("${datas[0]}")` : "pulo sem motivo, dono e prazo: use pular('motivo', { dono, ate: 'AAAA-MM-DD' })" });
      else if (hoje > ate) achados.push({ arquivo, linha, motivo: `pulo vencido em ${ate}: conserte, apague ou combine novo prazo` });
      else if (diasEntre(hoje, ate) > PRAZO_MAXIMO_DIAS) achados.push({ arquivo, linha, motivo: `prazo de ${diasEntre(hoje, ate)} dias passa do máximo de ${PRAZO_MAXIMO_DIAS}` });
    }
  }
  return achados.sort((a, b) => a.linha - b.linha);
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const achados = process.argv.slice(2).flatMap((f) => pulosSemPrazo(readFileSync(f, 'utf8'), f));
  for (const a of achados) console.log(`${a.arquivo}:${a.linha}  ${a.motivo}`);
  process.exit(achados.length ? 1 : 0);
}
