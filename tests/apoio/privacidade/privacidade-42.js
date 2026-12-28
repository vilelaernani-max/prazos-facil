// Nota da fábrica: antes de procurar, o texto vai para NFKC (o "é" decomposto, as letras de largura total e os dígitos de largura total viram as letras de sempre) e perde as letras invisíveis, como no banco (a observação com o "é" decomposto, com um espaço de largura zero no meio ou com letras de largura total passava sem aviso).
// A lista de invisíveis é a de src/armazenamento.js e a do banco (a mesma nos três lugares).
// Regra 42 de privacidade. Campo de observação: avisa enquanto a pessoa digita, com a mesma lista que o banco usa.
// O padrão do Postgres (\m, \M, \w com acento) vira o equivalente em JS.
function paraRegexJs(padrao) {
  const fonte = padrao.replaceAll('\\m', '(?<![\\p{L}\\p{N}_])').replaceAll('\\M', '(?![\\p{L}\\p{N}_])').replaceAll('\\w', '[\\p{L}\\p{N}_]');
  return new RegExp(fonte, 'iu');
}

async function carregarPalavras(supabase) {
  const { data, error } = await supabase.rpc('palavras_que_avisam');
  return error ? [] : (data ?? []).map((p) => ({ ...p, re: paraRegexJs(p.padrao) }));
}

const INVISIVEL = /[\u0000-\u001F\u007F-\u009F\u00AD\u034F\u0600-\u0605\u061C\u06DD\u070F\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF9-\uFFFC\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}\u{1D173}-\u{1D17A}]/gu;
const NOMES = { saude: 'saúde', religiao: 'religião', politica: 'política', sexualidade: 'vida sexual', documento: 'documento, cartão ou senha' };
function avisoDoCampo(texto, palavras) {
  const limpo = String(texto ?? '').normalize('NFKC').replace(INVISIVEL, '').toLowerCase();
  const achou = palavras.filter((p) => p.re.test(limpo));
  if (!achou.length) return null;
  const bloqueia = achou.some((p) => p.bloqueia);
  const cats = [...new Set(achou.map((p) => NOMES[p.categoria]))];
  return {
    bloqueia,
    mensagem: bloqueia ? 'Não escreva documento, cartão ou senha aqui. Isso não pode ser salvo.'
      : `Isto parece falar de ${cats.join(' e ')}. A observação não é lugar para isso: o dono vai revisar.`,
  };
}

const AJUDA_DO_CAMPO = 'Use para preferências e combinados. Saúde, religião e documentos não entram aqui.';
