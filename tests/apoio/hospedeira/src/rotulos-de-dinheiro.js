// Rótulos de dinheiro (0.13.0, padrão "saídas iguais"): UMA linha por número que aparece em mais de uma saída (tela, CSV, WhatsApp, PDF): { rotulo (chave do catálogo), tipo, calcula, saidas }.
// Tela e geradores só chamam `calcula` (nunca somam por conta própria); tests/saidas-iguais.test.mjs gera todas as saídas do mesmo cenário e confere que o número de cada rótulo é o mesmo. Rótulo novo sem linha aqui reprova.
// Peça sob demanda (docs/REGRAS-NO-MOLDE.md). Valores em centavos; `agora` (ms) vem de fora, nunca do relógio. App novo: troque as linhas de ROTULOS e `ehCobranca`/`conta`; o resto não muda.
(function (raiz, fabrica) {
  var R = fabrica(raiz.Idioma || require("./idioma.js"), raiz.Datas || require("./datas.js"), raiz.Formatos || require("./formatos.js"));
  if (typeof module === "object" && module.exports) module.exports = R;
  else { raiz.RotulosDeDinheiro = R; (raiz.PECAS = raiz.PECAS || {})["src/rotulos-de-dinheiro.js"] = "0.1.1"; }   // peça sob demanda: versão e registro no fim (src/app.js confere)
})(this, function (Idioma, Datas, Formatos) {
  var t = Idioma.t;
  // Node (testes): os textos entram nos catálogos como entram no navegador.
  if (typeof module === "object" && module.exports) {
    var textos = require("./idiomas/sob-demanda/dinheiro.js");
    Object.keys(textos).forEach(function (l) { if (Idioma.catalogos[l]) Object.assign(Idioma.catalogos[l], textos[l]); });
  }
  var TODAS = ["tela", "csv", "whatsapp", "pdf"];

  // PONTOS DO APP: o que é um registro de dinheiro, qual situação conta, quando está vencido.
  function ehCobranca(r) { return typeof r.valor === "number"; }                                  // item sem valor não é cobrança
  function situacao(r) { return r.situacao || "aberto"; }
  function conta(r) { return situacao(r) === "pago" || situacao(r) === "aberto"; }                // cancelado e removido não entram em nenhuma soma
  function vencido(r, agora) { return situacao(r) === "aberto" && !!r.vence && r.vence < Datas.hojeLocal(new Date(agora)); }
  function soma(lista, ok) { return lista.filter(ok).reduce(function (s, r) { return s + r.valor; }, 0); }

  var ROTULOS = [
    { rotulo: "rotulo.total", tipo: "dinheiro", saidas: TODAS, calcula: function (l) { return soma(l, conta); } },
    { rotulo: "rotulo.pago", tipo: "dinheiro", saidas: TODAS, calcula: function (l) { return soma(l, function (r) { return situacao(r) === "pago"; }); } },
    { rotulo: "rotulo.a-receber", tipo: "dinheiro", saidas: TODAS, calcula: function (l) { return soma(l, function (r) { return situacao(r) === "aberto"; }); } },
    { rotulo: "rotulo.vencido", tipo: "dinheiro", saidas: ["tela", "csv", "whatsapp"], calcula: function (l, agora) { return soma(l, function (r) { return vencido(r, agora); }); } },
    { rotulo: "rotulo.registros", tipo: "contagem", saidas: ["tela", "csv"], calcula: function (l) { return l.filter(conta).length; } }
  ];

  // [{ rotulo, nome, tipo, valor (centavos ou contagem), texto }] dos rótulos que a `saida` mostra, a partir dos itens do banco.
  function linhas(itens, agora, saida) {
    var l = itens.filter(ehCobranca);
    return ROTULOS.filter(function (r) { return r.saidas.indexOf(saida) !== -1; }).map(function (r) {
      var v = r.calcula(l, agora);
      return { rotulo: r.rotulo, nome: t(r.rotulo), tipo: r.tipo, valor: v, texto: r.tipo === "dinheiro" ? reais(v) : String(v) };
    });
  }
  function reais(centavos) { return Formatos.moeda(centavos / 100); }
  function numero(centavos) { return Formatos.numero(centavos / 100, { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

  return { ROTULOS: ROTULOS, linhas: linhas, ehCobranca: ehCobranca, situacao: situacao, vencido: vencido, reais: reais, numero: numero };
});
