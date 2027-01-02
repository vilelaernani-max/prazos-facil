// Parte de app.js (a porta única).
(function (raiz, fabrica) {
  var M = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = M;
  else raiz.AppExportar = M;
})(this, function (raiz) {
  function exportar(APP, t, mostrar, progresso, mostrarFim, btnSenha, blocoExportar, btnExportar, fecharBloco, gerar, marcarBackup, pecas, pecaPronta, E) {
    function fecharSenha() { btnSenha.setAttribute("aria-pressed", "false"); fecharBloco(blocoExportar); }
    // Entrega o arquivo pronto: na web o download de sempre; no Android empacotado a ponte escreve no cache e abre a folha de compartilhar (src/arquivo-nativo.js, peça sob demanda).
    // Devolve "feito" ou "cancelado" (a pessoa fechou a folha: nada a avisar); erro vira Error com a frase da tela.
    function entregar(blob, nome) {
      if (E.NATIVO) return pecas(["src/idiomas/sob-demanda/arquivo-nativo.js", "src/arquivo-nativo.js"]).then(function (r) { return pecaPronta(r) ? ArquivoNativo.salvar(blob, nome) : "cancelado"; });
      var url = URL.createObjectURL(blob), a = document.createElement("a");
      a.href = url;
      a.download = nome;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
      return Promise.resolve("feito");
    }
    E.exportando = false;
    function exportar() {
      if (E.exportando) return Promise.resolve();
      E.exportando = true;
      var espera = 0;
      return gerar().then(function (r) {
        if (!r) return;
        var cifrar = r.cifrado;
        return entregar(new Blob([r.texto], { type: "application/json" }), APP + "-backup-" + Datas.hojeLocal() + (cifrar ? "-com-senha" : "") + ".json").then(function (fim) {
          progresso("exportar", "");
          if (fim === "cancelado") return mostrarFim("");   // fechou a folha: tira o "Protegendo…" e não diz mais nada
          marcarBackup(); espera = 800;   // toque duplo: um arquivo só
          mostrarFim(t(cifrar ? "backup.exportado-senha" : "backup.exportado"));
          if (cifrar) fecharSenha();
        });
      }).catch(function (e) { progresso("exportar", ""); mostrar(e.message || t("backup.erro-exportar"), true); })
        .then(function () { setTimeout(function () { E.exportando = false; }, espera); btnExportar.disabled = false; if (document.activeElement === document.body) btnExportar.focus({ preventScroll: true }); });
    }
    function soltar(r) { progresso("exportar", ""); mostrarFim(""); btnExportar.disabled = false; return r; }
    return { fecharSenha: fecharSenha, entregar: entregar, exportar: exportar, soltar: soltar };
  }
  return { exportar: exportar };
});
