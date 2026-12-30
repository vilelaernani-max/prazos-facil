// Textos da ponte de arquivos do Android (src/arquivo-nativo.js), peça sob demanda: en e es nascem vazios, como em src/idiomas/pt-BR.js.
(function (raiz, catalogos) {
  if (typeof module === "object" && module.exports) module.exports = catalogos;
  else { Object.keys(catalogos).forEach(function (l) { var c = raiz.Idiomas && raiz.Idiomas[l]; if (c) Object.assign(c, catalogos[l]); }); (raiz.PECAS = raiz.PECAS || {})["src/idiomas/sob-demanda/arquivo-nativo.js"] = "0.1.1"; }
})(this, {
  "pt-BR": {
  "nativo.erro-arquivo": "Não foi possível preparar o arquivo para guardar ou compartilhar. Tente de novo.",
  "nativo.erro-espaco": "Não há espaço livre neste aparelho para preparar o arquivo. Libere espaço e tente de novo.",
  "nativo.salvar": "Salvar ou compartilhar",
  "nativo.pdf": "Toque em Salvar ou compartilhar e, na folha do Android, escolha onde guardar: Arquivos, o Drive ou o WhatsApp.",
  "nativo.agenda": "Arquivo de agenda pronto. Abra-o no app da sua agenda para guardar."
  },
  "en": {
  "nativo.erro-arquivo": "",
  "nativo.erro-espaco": "",
  "nativo.salvar": "",
  "nativo.pdf": "",
  "nativo.agenda": ""
  },
  "es": {
  "nativo.erro-arquivo": "",
  "nativo.erro-espaco": "",
  "nativo.salvar": "",
  "nativo.pdf": "",
  "nativo.agenda": ""
  }
});
