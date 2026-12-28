// Trazido do Repositório SoluFácil, regra 02 de testes (docs/testes/regras/regra02.mjs), em 02/12/2026.
// Regra 2: data e hora paradas no teste. O relógio é fixado em cada caso, nunca o de agora.
// Teste que usa o relógio de verdade passa hoje e quebra no dia 31, na virada do ano ou às 23h50,
// e ninguém consegue repetir a falha. Aqui cada caso diz a hora em que acontece, em hora local
// ("2026-12-01 23:50"), e o node:test devolve o relógio de verdade sozinho no fim do caso.
// Uso no teste: const relogio = pararRelogio(t, '2026-12-01 23:50');  relogio.avancar(15);
// Uso no CI:    node regra02.mjs tests/*.test.mjs   (acusa relógio solto e data só com dia)

import { readFileSync } from 'node:fs';

// "AAAA-MM-DD" ou "AAAA-MM-DD HH:MM[:SS]" em hora LOCAL. Recusa data que não existe (30/02) e
// hora que o fuso pulou (horário de verão antigo: 04/11/2018 0h em São Paulo virou 1h).
export function horaLocal(texto) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(String(texto));
  if (!m) throw new Error(`hora em formato desconhecido: "${texto}" (use "AAAA-MM-DD HH:MM")`);
  const [ano, mes, dia, h = 0, min = 0, s = 0] = m.slice(1).map((v) => (v === undefined ? undefined : Number(v)));
  const d = new Date(ano, mes - 1, dia, h, min, s);
  const volta = [d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds()];
  if (volta.join() !== [ano, mes, dia, h, min, s].join()) {
    throw new Error(`"${texto}" não existe neste fuso (${Intl.DateTimeFormat().resolvedOptions().timeZone}): data inválida ou hora pulada`);
  }
  return d;
}

// Para o relógio do caso t na hora dada. apis extras (setTimeout, setInterval) servem à regra 3.
export function pararRelogio(t, texto, { apis = [] } = {}) {
  const inicio = horaLocal(texto);
  t.mock.timers.enable({ apis: ['Date', ...apis], now: inicio.getTime() });
  return {
    inicio,
    agora: () => new Date(),
    avancar(minutos) { t.mock.timers.tick(minutos * 60000); return new Date(); },
  };
}

// Conferência do CI: em cada caso (test/it), usar o agora sem parar o relógio é acusado.
// Data só com dia entre aspas é acusada sempre: new Date('2026-12-01') é meia-noite em UTC,
// e em São Paulo vira 30/11 às 21h. Exceção escrita na linha: // relógio-livre: motivo
const AGORA = /new Date\b(?!\s*\(\s*[^\s)])|(?<![\w.])Date\s*\(\s*\)|Date\.now\s*\(\s*\)|new Intl\.DateTimeFormat\([^)]*\)\.format\(\s*\)/;
const SO_DIA = /new Date\(\s*['"`]\d{4}-\d{2}(?:-\d{2})?['"`]\s*\)|Date\.parse\(\s*['"`]\d{4}-\d{2}-\d{2}['"`]\s*\)/;
const PARA = /pararRelogio\(|mock\.timers\.enable\([^)]*['"]Date['"]/;
const semComentario = (l) => l.replace(/^\s*\/\/.*$/, '').replace(/\s\/\/(?!.*relógio-livre).*$/, '');
const INICIO_DE_CASO = /^\s*(?:test|it)(?:\.\w+)?\s*\(|^\s*(?:beforeEach)\s*\(/;

export function relogioSolto(fonte, arquivo = '') {
  const linhas = fonte.split('\n');
  const blocos = [];
  let atual = { inicio: 0, linhas: [] };
  linhas.forEach((l, i) => {
    if (INICIO_DE_CASO.test(l)) { blocos.push(atual); atual = { inicio: i, linhas: [] }; }
    atual.linhas.push(l);
  });
  blocos.push(atual);
  const paradoEmTodos = blocos.some((b) => /^\s*beforeEach\s*\(/.test(b.linhas[0] || '') && b.linhas.some((l) => PARA.test(semComentario(l))));
  const achados = [];
  for (const b of blocos) {
    const parado = paradoEmTodos || b.linhas.some((l) => PARA.test(semComentario(l)));
    b.linhas.forEach((l, j) => {
      if (/relógio-livre:/.test(l)) return;
      l = semComentario(l);
      const linha = b.inicio + j + 1;
      if (SO_DIA.test(l)) achados.push({ arquivo, linha, motivo: 'data só com dia vira o dia anterior em São Paulo: use horaLocal("AAAA-MM-DD HH:MM")' });
      else if (AGORA.test(l) && !parado) achados.push({ arquivo, linha, motivo: 'usa o relógio de agora: pare o relógio com pararRelogio(t, "AAAA-MM-DD HH:MM")' });
    });
  }
  return achados;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const achados = process.argv.slice(2).flatMap((f) => relogioSolto(readFileSync(f, 'utf8'), f));
  for (const a of achados) console.log(`${a.arquivo}:${a.linha}  ${a.motivo}`);
  process.exit(achados.length ? 1 : 0);
}
