// Parte de app.js (a porta única).
(function (raiz, fabrica) {
  var M = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = M;
  else raiz.AppRestaurar = M;
})(this, function (raiz) {
  function restaurar(APP, t, mostrar, progresso, mostrarFim, $, blocoAbrir, senhaAbrir, erroNoCampo, fecharBloco, pecas, pecaPronta, continuar, pedirSenha, E) {
    // Cancelar ou trocar de arquivo invalida a tentativa: a resposta tardia é descartada.
    var tentativa = 0;
    function descartarSenha() { tentativa++; progresso("abrir", ""); E.textoPendente = null; $("btn-abrir-senha").disabled = false; fecharBloco(blocoAbrir); }
    // Restaurar e Conferir dividem leitura e senha: `destino` recebe o backup aberto, `origem` recebe o foco de volta.
    var destino = continuar; E.origem = $("btn-restaurar");
    function cancelarSenha() { var restaurando = destino === continuar; descartarSenha(); mostrarFim(restaurando ? t("backup.cancelado") : ""); E.origem.focus(); }
    function abrirComSenha() {
      var btn = $("btn-abrir-senha");
      if (E.textoPendente === null || btn.disabled) return;
      var minha = ++tentativa;
      btn.disabled = true; progresso("abrir", t("backup.abrindo")); senhaAbrir.focus({ preventScroll: true });
      Backup.importarCifrado(E.textoPendente, senhaAbrir.value, { app: APP }).then(function (r) {
        if (minha !== tentativa) return;
        btn.disabled = false; progresso("abrir", ""); mostrarFim("");
        if (r.senhaErrada) { erroNoCampo(senhaAbrir, t("backup.recusado", { erro: r.erro })); senhaAbrir.select(); return; }
        E.textoPendente = null; fecharBloco(blocoAbrir);
        destino(r);
      }).catch(function () {
        if (minha !== tentativa) return;
        btn.disabled = false; progresso("abrir", "");
        mostrar(t("backup.erro-restaurar"), true);
      });
    }
    $("btn-abrir-senha").addEventListener("click", abrirComSenha);
    $("btn-cancelar-senha").addEventListener("click", cancelarSenha);
    // Esc vale no documento todo enquanto o bloco está à vista.
    document.addEventListener("keydown", function (ev) {
      if (ev.key === "Escape" && !blocoAbrir.hidden) cancelarSenha();
      else if (ev.key === "Enter" && ev.target === senhaAbrir) { ev.preventDefault(); abrirComSenha(); }
    });

    var leituras = 0; // só a última leitura de arquivo vale
    function restaurar(arquivo, lista, quem, de) {
      if (!arquivo) return;
      if ($("confirmar-restauro")) $("confirmar-restauro").remove();
      if (window.BackupConferir) BackupConferir.fechar();
      descartarSenha();
      destino = quem || continuar; E.origem = de || $("btn-restaurar");
      var minhaLeitura = ++leituras;
      mostrarFim("");
      if (arquivo.size > Backup.LIMITE_BYTES) { mostrar(t("backup.recusado", { erro: t("backup.erro.grande") }), true); return; }
      var leitor = new FileReader();
      var aviso = "peca" + minhaLeitura;
      progresso(aviso, t("backup.carregando"));
      pecas(lista).then(function (r) {
        progresso(aviso, "");
        if (minhaLeitura !== leituras) return;
        mostrarFim("");
        if (pecaPronta(r)) leitor.readAsText(arquivo);
      });
      leitor.onerror = function () { if (minhaLeitura === leituras) mostrar(t("backup.erro-ler"), true); };
      leitor.onload = function () {
        if (minhaLeitura !== leituras) return;
        try {
          var texto = String(leitor.result), r = Backup.importar(texto, { app: APP });
          if (r.cifrado) pedirSenha(texto); else destino(r);
        } catch (e) { mostrar(t("backup.recusado", { erro: t("backup.erro.invalido") }), true); }
      };
    }
    return { restaurar: restaurar };
  }
  return { restaurar: restaurar };
});
