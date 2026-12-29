// Ponte de arquivos do Android empacotado (Capacitor): escreve o arquivo pronto (backup, PDF, agenda) na pasta de cache do app e abre a folha de compartilhar do Android,
// onde a pessoa escolhe "Salvar em Arquivos", o Drive ou o WhatsApp. Peça sob demanda (lista TARDIO): só o Android a baixa; na web o download de sempre fica em src/app.js.
// Só fala com os plugins oficiais @capacitor/filesystem e @capacitor/share (docs/android.md). Nada é escrito até a pessoa tocar no botão: quem chama é sempre um toque.
(function (raiz, fabrica) {
  var X = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = X;
  else { raiz.ArquivoNativo = X; (raiz.PECAS = raiz.PECAS || {})["src/arquivo-nativo.js"] = "0.1.0"; }   // peça sob demanda: versão e registro no fim (src/app.js confere)
})(this, function (raizPadrao) {
  var PASTA = "compartilhar", PEDACO = 0x8000;

  function criar(raiz) {
    function t(c) { return raiz.Idioma.t(c); }
    function plugin(nome) { var p = raiz.Capacitor && raiz.Capacitor.Plugins && raiz.Capacitor.Plugins[nome]; if (!p) throw new Error(t("nativo.erro-arquivo")); return p; }
    function base64(bytes) {   // em pedaços: String.fromCharCode com tudo de uma vez estoura a pilha em arquivo grande
      var s = "";
      for (var i = 0; i < bytes.length; i += PEDACO) s += String.fromCharCode.apply(null, bytes.subarray(i, i + PEDACO));
      return raiz.btoa(s);
    }
    function semBarras(nome) { return String(nome).replace(/[\\/]+/g, "-").replace(/^\.+/, ""); }
    // Devolve "feito" (a pessoa escolheu para onde vai o arquivo) ou "cancelado" (fechou a folha: sem aviso). Erro de verdade vira Error com a frase da tela.
    function salvar(blob, nome, titulo) {
      var fs, sh;
      try { fs = plugin("Filesystem"); sh = plugin("Share"); } catch (e) { return Promise.reject(e); }   // texto-tecnico: nomes dos plugins do Capacitor
      var caminho = PASTA + "/" + semBarras(nome);
      return Promise.resolve(fs.rmdir({ path: PASTA, directory: "CACHE", recursive: true })).catch(function () { /* primeira vez: não há pasta */ })   // fica só o último arquivo no cache
        .then(function () { return blob.arrayBuffer(); })
        .then(function (b) { return fs.writeFile({ path: caminho, data: base64(new Uint8Array(b)), directory: "CACHE", recursive: true }); })
        .then(function (r) { return sh.share({ title: titulo || nome, files: [r.uri], dialogTitle: titulo || nome }); })
        .then(function () { return "feito"; }, function (e) {
          var m = String((e && e.message) || e);
          if (/cancel/i.test(m)) return "cancelado";   // texto-tecnico: "Share canceled" do plugin; fechar a folha não é erro
          throw new Error(t(/ENOSPC|no space|space left|sem espa/i.test(m) ? "nativo.erro-espaco" : "nativo.erro-arquivo"));
        });
    }
    return { salvar: salvar, criar: criar, PASTA: PASTA };
  }
  return criar(raizPadrao);
});
