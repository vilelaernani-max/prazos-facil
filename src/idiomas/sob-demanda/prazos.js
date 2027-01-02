// Textos dos prazos (src/prazos.js), peça sob demanda: baixa junto com ela e entra nos catálogos que já estão na página.
// Mesmas regras de src/idiomas/pt-BR.js (en e es nascem vazios).
(function (raiz, catalogos) {
  if (typeof module === "object" && module.exports) module.exports = catalogos;
  else { Object.keys(catalogos).forEach(function (l) { var c = raiz.Idiomas && raiz.Idiomas[l]; if (c) Object.assign(c, catalogos[l]); }); (raiz.PECAS = raiz.PECAS || {})["src/idiomas/sob-demanda/prazos.js"] = "0.1.1"; }
})(this, {
  "pt-BR": {
  "decisao.prazo": "Prometeram até {data}: cobrar com o protocolo {protocolo}",
  "decisao.prazo-sem-protocolo": "Prometeram até {data}: cobrar a empresa",
  "decisao.garantia": "Garantia {tipo} de {item} acaba em {data}: testar o produto agora",
  "decisao.garantia-servico": "Garantia {tipo} de {item} acaba em {data}: conferir o serviço agora",
  "decisao.garantia-ontem": "Garantia {tipo} de {item} venceu ontem, em {data}",
  "garantia.tipo.legal": "legal",
  "garantia.tipo.contratual": "contratual",
  "garantia.tipo.estendida": "estendida",
  "garantia.item-sem-nome": "um item sem nome"
  },
  en: {
  "decisao.prazo": "",
  "decisao.prazo-sem-protocolo": "",
  "decisao.garantia": "",
  "decisao.garantia-servico": "",
  "decisao.garantia-ontem": "",
  "garantia.tipo.legal": "",
  "garantia.tipo.contratual": "",
  "garantia.tipo.estendida": "",
  "garantia.item-sem-nome": ""
  },
  es: {
  "decisao.prazo": "",
  "decisao.prazo-sem-protocolo": "",
  "decisao.garantia": "",
  "decisao.garantia-servico": "",
  "decisao.garantia-ontem": "",
  "garantia.tipo.legal": "",
  "garantia.tipo.contratual": "",
  "garantia.tipo.estendida": "",
  "garantia.item-sem-nome": ""
  }
});
