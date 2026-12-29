// Textos do dossiê em PDF (src/dossie.js), peça sob demanda: en e es nascem vazios, como em src/idiomas/pt-BR.js.
(function (raiz, catalogos) {
  if (typeof module === "object" && module.exports) module.exports = catalogos;
  else { Object.keys(catalogos).forEach(function (l) { var c = raiz.Idiomas && raiz.Idiomas[l]; if (c) Object.assign(c, catalogos[l]); }); (raiz.PECAS = raiz.PECAS || {})["src/idiomas/sob-demanda/dossie.js"] = "0.1.0"; }
})(this, {
  "pt-BR": {
  "dossie.titulo-item": "Dossiê do item: {nome}",
  "dossie.titulo-chamados": "Dossiê de chamados",
  "dossie.rascunho": "Rascunho: não é aconselhamento jurídico. Os prazos da garantia legal são um cálculo do app: confirme com um advogado.",
  "dossie.gerado": "Gerado em {data}",
  "dossie.dados": "Dados do item",
  "dossie.garantias": "Garantias",
  "dossie.garantia": "Garantia {tipo}: de {inicio} até {fim}.",
  "dossie.garantia-quem": "Oferecida por {quem}.",
  "dossie.sem-garantia": "Nenhuma garantia registrada.",
  "dossie.comprovantes": "Comprovantes guardados",
  "dossie.sem-comprovante": "Nenhum comprovante guardado.",
  "dossie.do-chamado": "do chamado de {data}",
  "nativo.pdf": "Salvar o PDF: disponível na versão web por enquanto. Aqui você pode ler a prévia.",
  "dossie.chamados": "Linha do tempo dos chamados ({n})",
  "dossie.sem-chamado": "Nenhum chamado.",
  "dossie.item": "Item",
  "dossie.pagina": "Página {n} de {total}",
  "dossie.arquivo": "dossie-chamados",
  "dossie.arquivo-item": "dossie-{nome}"
  },
  "en": {
  "dossie.titulo-item": "",
  "dossie.titulo-chamados": "",
  "dossie.rascunho": "",
  "dossie.gerado": "",
  "dossie.dados": "",
  "dossie.garantias": "",
  "dossie.garantia": "",
  "dossie.garantia-quem": "",
  "dossie.sem-garantia": "",
  "dossie.comprovantes": "",
  "dossie.sem-comprovante": "",
  "dossie.do-chamado": "",
  "nativo.pdf": "",
  "dossie.chamados": "",
  "dossie.sem-chamado": "",
  "dossie.item": "",
  "dossie.pagina": "",
  "dossie.arquivo": "",
  "dossie.arquivo-item": ""
  },
  "es": {
  "dossie.titulo-item": "",
  "dossie.titulo-chamados": "",
  "dossie.rascunho": "",
  "dossie.gerado": "",
  "dossie.dados": "",
  "dossie.garantias": "",
  "dossie.garantia": "",
  "dossie.garantia-quem": "",
  "dossie.sem-garantia": "",
  "dossie.comprovantes": "",
  "dossie.sem-comprovante": "",
  "dossie.do-chamado": "",
  "nativo.pdf": "",
  "dossie.chamados": "",
  "dossie.sem-chamado": "",
  "dossie.item": "",
  "dossie.pagina": "",
  "dossie.arquivo": "",
  "dossie.arquivo-item": ""
  }
});
