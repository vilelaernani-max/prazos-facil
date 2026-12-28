(function (raiz, fabrica) {
  var V = fabrica(raiz.Idioma || (typeof require === "function" ? require("./idioma.js") : null));
  if (typeof module === "object" && module.exports) module.exports = V;
  else raiz.VigiarDia = V;
})(this, function (Idioma) {
// Tela de "hoje" que vira o dia sozinha (regra 113). `diaNoFuso`: o dia de uma hora num fuso; `relogioDoServidor`: a diferença para a hora do servidor.
// `vigiarODia({ ...padraoDoDia({ relogio }), aoVirar })` monta o `hoje` certo. A tela chama `desligar()` ao sair; o aviso usa `textoDoAviso`.
function diaNoFuso(ms, fuso) {   // sem `fuso`, o do aparelho (regra do molde: hora local); com `fuso`, o da empresa
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: fuso, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms)).map((x) => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
// `lerServidor()` devolve a hora do servidor. Chame `sincronizar()` ao abrir e ao voltar a internet; sem resposta, vale a última diferença (no começo, zero).
function relogioDoServidor({ lerServidor, aparelho = () => Date.now() }) {
  let diferenca = 0;
  return {
    agora: () => aparelho() + diferenca,
    diferenca: () => diferenca,
    // Resposta ausente (null, "", Date(null), cabeçalho Date faltando), de antes do ano 2000 ou rede que falha: ignora e fica com a última diferença (nunca vira 1970).
    async sincronizar() {
      const antes = aparelho();
      let s; try { const v = await lerServidor(); s = v === null || v === undefined || v === '' ? NaN : Number(v); } catch { return diferenca; }
      if (Number.isFinite(s) && s > 946684800000) diferenca = s - (antes + aparelho()) / 2;
      return diferenca;
    },
  };
}
// A tela de hoje de um app que já tem o relógio: `hoje` no fuso da empresa e com a hora do servidor.
function padraoDoDia({ relogio, fuso }) { return { hoje: () => diaNoFuso(relogio.agora(), fuso) }; }

// Confere o dia a cada minuto, ao voltar à aba e ao voltar a internet. Com formulário aberto não troca a tela: avisa e espera. hoje(): "2026-12-02".
function vigiarODia({ hoje, aoVirar, formularioAberto = () => false, avisar = () => {},
                             agendar = setInterval, parar = clearInterval, janela = globalThis }) {
  let dia = hoje(), pendente = null;
  function conferir() {
    const agora = hoje();
    if (agora === dia) return;
    if (formularioAberto()) {                    // não apaga o que está sendo digitado
      if (pendente !== agora) { pendente = agora; avisar(agora); }
      return;
    }
    const antes = dia; dia = agora; pendente = null;
    aoVirar(agora, antes);
  }
  const relogio = agendar(conferir, 60_000);
  const aoVoltar = () => { if (!janela.document || janela.document.visibilityState !== 'hidden') conferir(); };
  janela.addEventListener?.('visibilitychange', aoVoltar);
  janela.addEventListener?.('focus', conferir);
  janela.addEventListener?.('online', conferir);
  return {
    conferir,
    virarAgora() { pendente = null; const antes = dia; dia = hoje(); if (dia !== antes) aoVirar(dia, antes); },
    desligar() { parar(relogio); janela.removeEventListener?.('visibilitychange', aoVoltar);
                 janela.removeEventListener?.('focus', conferir); janela.removeEventListener?.('online', conferir); },
  };
}
// "Já é 02/12" e não "já é amanhã": quem volta depois de um feriado vê o dia certo.
const textoDoAviso = (diaISO) => Idioma.t('dia.aviso', { dia: `${diaISO.slice(8, 10)}/${diaISO.slice(5, 7)}` });
  return { diaNoFuso, relogioDoServidor, padraoDoDia, vigiarODia, textoDoAviso };
});
