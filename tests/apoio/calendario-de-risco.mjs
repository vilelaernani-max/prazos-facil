// Trazido do Repositório SoluFácil, regra 18 de testes.
// Regra 18: datas de risco num calendário só: 29 de fevereiro, virada do ano, meia-noite e fim de mês.
// Cada teste de data que escolhe as suas datas escolhe "15 de março ao meio-dia", e o erro de data
// mora nas pontas: 31 de janeiro mais um mês, 29 de fevereiro no ano seguinte, 21h em Brasília (que já
// é o dia seguinte em UTC), a meia-noite que não existiu no horário de verão. Aqui fica o calendário
// único das pontas, cada data com o motivo, e uma função que roda a conferência do teste em todas as
// datas e horas de risco, dizendo qual quebrou e por quê. O calendário se confere sozinho: data que não
// existe, data repetida, motivo vazio ou tipo de risco faltando derrubam o teste.
// No molde: tests/apoio/calendario-de-risco.mjs (os geradores da regra 28 puxam DIAS_DE_RISCO daqui).

export const CALENDARIO_DE_RISCO = [
  { dia: '2000-02-29', tipo: 'bissexto', porque: '2000 é bissexto (divisível por 400), e a conta "de 100 em 100 não é" erra' },
  { dia: '2024-02-29', tipo: 'bissexto', porque: '29 de fevereiro: lembrete anual e mensalidade do dia 29' },
  { dia: '2028-02-29', tipo: 'bissexto', porque: 'o próximo 29 de fevereiro, para prazo que passa do ano' },
  { dia: '2025-02-28', tipo: 'fevereiro', porque: 'último dia de fevereiro em ano comum' },
  { dia: '2026-01-31', tipo: 'fim de mês', porque: '31 de janeiro mais um mês não pode virar 3 de março' },
  { dia: '2026-03-31', tipo: 'fim de mês', porque: '31 de março mais um mês cai em abril, que tem 30' },
  { dia: '2026-04-30', tipo: 'fim de mês', porque: 'mês de 30 dias: o "dia 31" não existe' },
  { dia: '2026-12-28', tipo: 'virada do ano', porque: 'semana que começa num ano e termina no outro' },
  { dia: '2026-12-31', tipo: 'virada do ano', porque: 'último dia do ano: "amanhã" é do ano seguinte' },
  { dia: '2027-01-01', tipo: 'virada do ano', porque: 'primeiro dia do ano: "ontem" é do ano anterior' },
  { dia: '2018-11-04', tipo: 'horário de verão', porque: 'em São Paulo a meia-noite não existiu (o relógio pulou para 1h) e o dia teve 23 horas' },
  { dia: '2019-02-16', tipo: 'horário de verão', porque: 'em São Paulo o dia teve 25 horas: das 23h às 23h59 duas vezes' },
];
export const TIPOS_OBRIGATORIOS = ['bissexto', 'fevereiro', 'fim de mês', 'virada do ano', 'horário de verão'];

export const HORAS_DE_RISCO = [
  { hora: '00:00', porque: 'meia-noite: já é o dia novo' },
  { hora: '00:01', porque: 'logo depois da meia-noite' },
  { hora: '21:00', porque: 'em Brasília, 21h já é o dia seguinte em UTC' },
  { hora: '23:59', porque: 'último minuto do dia' },
];

// Para testar a recusa: o campo de data, a importação e o backup não podem aceitar estes.
export const DIAS_QUE_NAO_EXISTEM = ['2027-02-29', '2100-02-29', '2026-02-30', '2026-04-31', '2026-13-01', '2026-00-10', '2026-06-00'];

// Só os dias, para quem quer a lista simples (geradores da regra 28).
export const DIAS_DE_RISCO = CALENDARIO_DE_RISCO.map((c) => c.dia);

export function diaExiste(dia) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dia);
  if (!m) return false;
  const [a, me, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const t = new Date(Date.UTC(a, me - 1, d));
  return t.getUTCFullYear() === a && t.getUTCMonth() === me - 1 && t.getUTCDate() === d;
}

// Data e hora no fuso do aparelho, montadas pelos números (nunca por texto, que o Date lê como UTC).
export function emHoraLocal(dia, hora) {
  const [a, me, d] = dia.split('-').map(Number);
  const [h, mi] = hora.split(':').map(Number);
  return new Date(a, me - 1, d, h, mi);
}

// O calendário se confere: devolve a lista de problemas.
export function conferirCalendario({ calendario = CALENDARIO_DE_RISCO, naoExistem = DIAS_QUE_NAO_EXISTEM } = {}) {
  const problemas = [];
  const vistos = new Set();
  for (const c of calendario) {
    if (!diaExiste(c.dia)) problemas.push(`${c.dia}: esta data não existe no calendário`);
    if (vistos.has(c.dia)) problemas.push(`${c.dia}: está repetida`);
    vistos.add(c.dia);
    if (!c.porque || c.porque.trim().length < 10) problemas.push(`${c.dia}: falta escrever o motivo`);
  }
  for (const tipo of TIPOS_OBRIGATORIOS) {
    if (!calendario.some((c) => c.tipo === tipo)) problemas.push(`falta data de risco do tipo "${tipo}"`);
  }
  for (const dia of naoExistem) if (diaExiste(dia)) problemas.push(`${dia}: está em "não existem", mas existe`);
  return problemas;
}

// Roda conferir({ dia, hora, quando }) em cada data e hora de risco; quando é o Date em hora local.
// Devolve as falhas, cada uma com a data, a hora e os dois motivos.
export async function rodarNasDatasDeRisco(conferir, { calendario = CALENDARIO_DE_RISCO, horas = HORAS_DE_RISCO } = {}) {
  const falhas = [];
  for (const c of calendario) {
    for (const h of horas) {
      try {
        await conferir({ dia: c.dia, hora: h.hora, quando: emHoraLocal(c.dia, h.hora) });
      } catch (e) {
        falhas.push(`${c.dia} ${h.hora} (${c.porque}; ${h.porque}): ${String(e?.message || e).split('\n')[0]}`);
      }
    }
  }
  return falhas;
}
