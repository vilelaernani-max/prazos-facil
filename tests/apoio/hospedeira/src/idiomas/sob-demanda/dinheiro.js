// Textos das cobranças com valor (src/rotulos-de-dinheiro.js e src/demo-dinheiro.js), peça sob demanda: baixa junto com elas ao tocar no botão da demonstração e entra nos catálogos que já estão na página.
// Mesmas regras de src/idiomas/pt-BR.js (en e es nascem vazios). Os rótulos de dinheiro (`rotulo.*`) são os de src/rotulos-de-dinheiro.js: rótulo novo entra lá e aqui, nunca solto no código de uma saída.
(function (raiz, catalogos) {
  if (typeof module === "object" && module.exports) module.exports = catalogos;
  else { Object.keys(catalogos).forEach(function (l) { var c = raiz.Idiomas && raiz.Idiomas[l]; if (c) Object.assign(c, catalogos[l]); }); (raiz.PECAS = raiz.PECAS || {})["src/idiomas/sob-demanda/dinheiro.js"] = "0.1.0"; }
})(this, {
  "pt-BR": {
    "rotulo.total": "Total",
    "rotulo.pago": "Pago",
    "rotulo.a-receber": "A receber",
    "rotulo.vencido": "Vencido",
    "rotulo.registros": "Registros",
    "dinheiro.titulo": "Cobranças com valor",
    "dinheiro.vazio": "Nenhuma cobrança com valor ainda.",
    "dinheiro.descricao": "Descrição",
    "dinheiro.valor": "Valor (R$)",
    "dinheiro.adicionar": "Adicionar cobrança",
    "dinheiro.adicionada": "Cobrança adicionada.",
    "dinheiro.cobrancas": { "one": "{n} cobrança", "many": "{n} cobranças", "other": "{n} cobranças" },
    "dinheiro.canceladas": { "one": "{n} cancelada não entra", "many": "{n} canceladas não entram", "other": "{n} canceladas não entram" },
    "dinheiro.nota": "{cobrancas}; {canceladas} no total.",
    "dinheiro.erro.descricao": "Escreva a descrição da cobrança.",
    "dinheiro.erro.valor": "Escreva o valor em reais, como 1.250,50.",
    "dinheiro.erro.maximo": "O valor passa do máximo de {max}.",
    "dinheiro.numero": "Nº",
    "dinheiro.situacao": "Situação",
    "dinheiro.vence": "Vence em",
    "dinheiro.situacao.aberto": "Em aberto",
    "dinheiro.situacao.pago": "Quitada",
    "dinheiro.situacao.cancelado": "Cancelada",
    "dinheiro.situacao.vencido": "Em atraso",
    "dinheiro.planilha": "Baixar planilha",
    "dinheiro.planilha-cabecalho": "Descrição;Valor;Situação;Vence em",
    "dinheiro.whatsapp": "Enviar pelo WhatsApp",
    "dinheiro.whatsapp-titulo": "Resumo das cobranças",
    "dinheiro.pdf": "Ver o PDF",
    "dinheiro.pdf-titulo": "Cobranças",
    "dinheiro.pdf-nome": "cobrancas"
  },
  en: {
    "dinheiro.cobrancas": { "one": "", "other": "" }, "dinheiro.canceladas": { "one": "", "other": "" },
    "rotulo.total": "", "rotulo.pago": "", "rotulo.a-receber": "", "rotulo.vencido": "", "rotulo.registros": "",
    "dinheiro.titulo": "", "dinheiro.vazio": "", "dinheiro.descricao": "", "dinheiro.valor": "", "dinheiro.adicionar": "", "dinheiro.erro.descricao": "", "dinheiro.erro.valor": "", "dinheiro.erro.maximo": "", "dinheiro.adicionada": "", "dinheiro.nota": "",
    "dinheiro.numero": "", "dinheiro.situacao": "", "dinheiro.vence": "", "dinheiro.situacao.aberto": "", "dinheiro.situacao.pago": "", "dinheiro.situacao.cancelado": "", "dinheiro.situacao.vencido": "",
    "dinheiro.planilha": "", "dinheiro.planilha-cabecalho": "", "dinheiro.whatsapp": "", "dinheiro.whatsapp-titulo": "", "dinheiro.pdf": "", "dinheiro.pdf-titulo": "", "dinheiro.pdf-nome": ""
  },
  es: {
    "dinheiro.cobrancas": { "one": "", "many": "", "other": "" }, "dinheiro.canceladas": { "one": "", "many": "", "other": "" },
    "rotulo.total": "", "rotulo.pago": "", "rotulo.a-receber": "", "rotulo.vencido": "", "rotulo.registros": "",
    "dinheiro.titulo": "", "dinheiro.vazio": "", "dinheiro.descricao": "", "dinheiro.valor": "", "dinheiro.adicionar": "", "dinheiro.erro.descricao": "", "dinheiro.erro.valor": "", "dinheiro.erro.maximo": "", "dinheiro.adicionada": "", "dinheiro.nota": "",
    "dinheiro.numero": "", "dinheiro.situacao": "", "dinheiro.vence": "", "dinheiro.situacao.aberto": "", "dinheiro.situacao.pago": "", "dinheiro.situacao.cancelado": "", "dinheiro.situacao.vencido": "",
    "dinheiro.planilha": "", "dinheiro.planilha-cabecalho": "", "dinheiro.whatsapp": "", "dinheiro.whatsapp-titulo": "", "dinheiro.pdf": "", "dinheiro.pdf-titulo": "", "dinheiro.pdf-nome": ""
  }
})
