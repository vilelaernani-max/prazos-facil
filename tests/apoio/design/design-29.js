// Recurso novo que se apresenta sozinho (design 29). Diferenças para o código do arquivo de regras: (1) `localStorage` lido na carga com `JSON.parse` solto: um valor quebrado (ou `null`, ou uma lista) derrubava o script
// inteiro, e sem armazenamento (aba privada, cota cheia) o `setItem` lançava erro ao marcar como visto: agora o que não dá para ler vale "nada visto" e o que não dá para gravar fica só na memória; (2) os ids moravam num objeto
// comum: o id `constructor` ou `toString` já "estava visto" e o selo nunca aparecia; agora é um objeto sem protótipo; (3) a conta de 14 dias usava `Date.parse('2026-11-20')`, que é meia-noite UTC (21h do dia 19 no Brasil):
// o selo sumia 3 horas antes; agora o dia do lançamento é um dia de calendário no fuso da conta (São Paulo se não houver ou se o navegador não o conhece, em vez de erro) e o selo vale até o começo do 14º dia depois, achado pelo primeiro instante em que o dia no fuso já é o dia pedido (a conta de `meia-noite UTC menos o deslocamento` errava uma hora nas viradas de horário que caem à meia-noite); (4) data de lançamento no futuro mostrava o
// selo antes da hora; (5) "no máximo um selo por tela" não era garantido em código: `selo()` entrega um só por tela (`novaTela()` zera a conta). O texto é sempre por `textContent`.
const CHAVE_VISTOS = 'novos-vistos', DIAS_DO_SELO = 14;
const FUSO_PADRAO = 'America/Sao_Paulo';
const fusoValido = (fuso) => { try { new Intl.DateTimeFormat('en-CA', { timeZone: fuso }); return fuso; } catch { return FUSO_PADRAO; } };   // fuso que o navegador não conhece: vale São Paulo, não erro
const diaDoCalendarioNoFuso = (ms, fuso) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms)).map((x) => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day); };
// O começo do dia "AAAA-MM-DD" no fuso, em milissegundos: o primeiro instante cujo dia no fuso já é esse (ou depois, se o dia não existiu, como em Samoa em 30/12/2011); NaN se a data não existe no calendário.
// Não se soma `deslocamento` ao meia-noite UTC: onde a virada do horário de verão cai à meia-noite (São Paulo em 2018, Havana, Santiago) o dia começa à 01:00 e a conta errava uma hora.
function comecoDoDia(ymd, fuso = FUSO_PADRAO) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd)); if (!m) return NaN;
  const u = Date.UTC(+m[1], +m[2] - 1, +m[3]); if (new Date(u).getUTCMonth() !== +m[2] - 1) return NaN;
  fuso = fusoValido(fuso);
  let ini = u - 27 * 3600e3, fim = u + 27 * 3600e3;   // nenhum fuso passa de 14 h para um lado nem para o outro, e o salto de uma virada cabe nos 27
  while (fim - ini > 1) { const meio = Math.floor((ini + fim) / 2); if (diaDoCalendarioNoFuso(meio, fuso) >= u) fim = meio; else ini = meio; }
  return fim;
}
const maisDias = (ymd, n) => { const [a, m, d] = ymd.split('-').map(Number); const f = new Date(Date.UTC(a, m - 1, d + n)), dois = (x) => String(x).padStart(2, '0'); return `${f.getUTCFullYear()}-${dois(f.getUTCMonth() + 1)}-${dois(f.getUTCDate())}`; };
function guardaDoNavegador() { try { return globalThis.localStorage || null; } catch { return null; } }
function criarNovidades({ guarda = guardaDoNavegador(), agora = () => Date.now(), fuso = FUSO_PADRAO, doc = globalThis.document } = {}) {
  fuso = fusoValido(fuso);
  let naTela = 0;
  const memoria = Object.create(null);
  const lerVistos = () => {
    const v = Object.assign(Object.create(null), memoria);
    try { const o = JSON.parse(guarda?.getItem(CHAVE_VISTOS) || '{}'); if (o && typeof o === 'object' && !Array.isArray(o)) for (const [k, t] of Object.entries(o)) if (Number.isFinite(t)) v[k] = t; } catch { /* valor quebrado: nada visto */ }
    return v;
  };
  // lancadoEm: o dia do lançamento, "AAAA-MM-DD" (o dia no fuso da conta).
  function mostrar(id, lancadoEm) {
    const ini = comecoDoDia(lancadoEm, fuso); if (Number.isNaN(ini)) return false;
    const fim = comecoDoDia(maisDias(lancadoEm, DIAS_DO_SELO), fuso), t = agora();
    return !lerVistos()[id] && t >= ini && t < fim;
  }
  function marcarVisto(id) {
    memoria[id] = agora();
    try { const v = lerVistos(); v[id] = memoria[id]; guarda?.setItem(CHAVE_VISTOS, JSON.stringify({ ...v })); } catch { /* sem armazenamento: vale até fechar a página */ }
  }
  function novaTela() { naTela = 0; }
  // O selo (ou null): um só por tela, e nenhum se já viu ou passou de 14 dias.
  function selo(id, lancadoEm) {
    if (naTela >= 1 || !mostrar(id, lancadoEm)) return null;
    naTela++;
    const s = doc.createElement('span'); s.className = 'selo-novo'; s.dataset.novo = id; s.textContent = 'Novo';
    return s;
  }
  // Ao usar o recurso: o selo some (e não volta).
  function aoUsar(botao, id) {
    botao.addEventListener('click', () => { marcarVisto(id); for (const s of doc.querySelectorAll('.selo-novo')) if (s.dataset.novo === id) s.remove(); }, { once: true });
  }
  return { mostrar, marcarVisto, selo, novaTela, aoUsar };
}
