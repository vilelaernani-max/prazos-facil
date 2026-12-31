// Regra 60 (interface): campo com limite que conta as letras (nota da fábrica, tools/notas/60.js; textos no catálogo) e, desde a 0.13.0, o limite do dinheiro.
(function (raiz, fabrica) {
  var X = fabrica(raiz.Idioma || (typeof require === "function" ? require("./idioma.js") : null), raiz.LimparTexto || (typeof require === "function" ? require("./limpar-texto.js") : null));
  if (typeof module === "object" && module.exports) module.exports = X;
  else raiz.Limite = X;
})(this, function (Idioma, LimparTexto) {
  const t = Idioma.t;
  // Dinheiro: o maior valor que qualquer campo, importação, restauração, exportação e saída aceita, em centavos (R$ 999.999,99). Uma constante só; ninguém escreve este número em outro lugar.
  const VALOR_MAXIMO = 99999999;
  // Campo com limite que conta as letras (regra 60): code points do texto limpo (NFC), a mesma conta da gravação e do banco.
  // Emoji simples conta 1; "❤️", bandeira e família contam pelos pedaços. "Salvar" com aria-disabled não bloqueia o clique: o clique é barrado de verdade.
  const contar = LimparTexto.contar;
  function estadoDoLimite(texto, max, opcoes) {
    const n = contar(texto, opcoes), faixa = n > max ? 'passou' : n === max ? 'cheio' : n >= max * 0.9 ? 'quase' : n >= max * 0.8 ? 'perto' : 'normal';
    return {
      n, passou: n > max, faixa, mostrar: faixa !== 'normal',   // o contador só aparece depois de 80%
      texto: n > max ? t('limite.a-mais', { n: n - max }) : t('limite.de', { n, max }),
      aviso: { normal: '', perto: t('limite.faltam', { n: max - n }), quase: t('limite.faltam', { n: max - n }), cheio: t('limite.cheio'), passou: t('limite.passou', { n: n - max }) }[faixa]
    };
  }
  function ligarLimite({ campo, contador, aviso, salvar, max, umaLinha }) {
    const o = { umaLinha: umaLinha !== false };
    let faixa = 'normal';
    const atualizar = () => {
      const e = estadoDoLimite(campo.value, max, o);
      contador.hidden = !e.mostrar; contador.textContent = e.texto;
      campo.setAttribute('aria-invalid', String(e.passou)); salvar.setAttribute('aria-disabled', String(e.passou));
      if (e.faixa !== faixa) { faixa = e.faixa; aviso.textContent = e.aviso; }   // `aviso` é o role="status"; o contador visível fica de fora do leitor (aria-hidden)
      return e;
    };
    const barrar = (ev) => { if (estadoDoLimite(campo.value, max, o).passou) { ev.preventDefault(); ev.stopImmediatePropagation(); campo.focus(); } };
    campo.addEventListener('input', atualizar); salvar.addEventListener('click', barrar, true);
    atualizar();
    return { atualizar, desligar: () => { campo.removeEventListener('input', atualizar); salvar.removeEventListener('click', barrar, true); } };
  }
  return { contar, estadoDoLimite, ligarLimite, VALOR_MAXIMO };
});
