// Regra 13 (interface): aviso de versão nova. Quando o service worker novo fica esperando, aparece "Versão nova pronta" com o botão
// "Atualizar". O botão manda SKIP_WAITING e a página recarrega uma vez só, no controllerchange, e só na aba que pediu
// (nunca sozinha; com texto digitado e não salvo, pergunta antes: a Guarda de saída). Primeira instalação não mostra aviso nem recarrega.
// Se outra aba já ativou a versão nova (nada mais esperando), o toque em "Atualizar" só recarrega esta aba. A página também procura versão nova ao abrir e ao voltar à aba (0.10.0).
// O sw.js do molde precisa responder à mensagem SKIP_WAITING e não pode chamar skipWaiting() sozinho na instalação.
(function (raiz) {
  var ID = "aviso-versao";
  var t = raiz.Idioma.t;

  function aviso(aoAtualizar) {
    var b = Dom.el("button", { type: "button", classe: "btn sm primario", texto: t("atualizacao.atualizar") });
    // Texto digitado e não salvo: pergunta antes (a Guarda mostra "Sair sem salvar?"); quem escolhe continuar escrevendo não perde nada e o botão segue ativo.
    function atualizar() { b.disabled = true; aoAtualizar(); }
    b.addEventListener("click", function () { if (raiz.Guarda && raiz.Guarda.pedirSaida && raiz.Guarda.pedirSaida(atualizar)) return; atualizar(); });
    return Dom.el("div", { classe: "aviso-versao", role: "region", "data-tela": true, "aria-label": t("atualizacao.pronta") }, Dom.el("p", { texto: t("atualizacao.pronta") }), b);
  }

  function mostrar(aoAtualizar) {
    if (raiz.document.getElementById(ID)) return;
    var a = aviso(aoAtualizar);
    a.id = ID;
    raiz.document.body.appendChild(a);
    if (raiz.AvisoFalado) raiz.AvisoFalado.avisar(t("atualizacao.pronta")); // quem fala é a região viva; o bloco é região
  }

  function iniciar(reg) {
    if (!reg) return;
    var sw = raiz.navigator.serviceWorker, pediu = false, recarregou = false;
    function pronto() {
      if (!reg.waiting || !sw.controller) return;
      mostrar(function () {
        // Só o que está esperando agora decide: um controllerchange antigo (o clients.claim da primeira instalação) não pode pular o SKIP_WAITING e recarregar a versão velha.
        if (!reg.waiting) { recarregou = true; raiz.location.reload(); return; } // outra aba já ativou a versão nova
        pediu = true; reg.waiting.postMessage("SKIP_WAITING");
      });
    }
    pronto();
    // Procura versão nova ao abrir e toda vez que a aba volta a ficar visível: app aberto há dias não espera uma navegação. Sem rede, a falha é silenciosa.
    function procurar() { if (typeof reg.update === "function") reg.update().catch(function () { /* sem rede agora: tenta de novo na próxima vez */ }); }
    procurar();
    if (raiz.document.addEventListener) raiz.document.addEventListener("visibilitychange", function () { if (raiz.document.visibilityState === "visible") procurar(); });
    reg.addEventListener("updatefound", function () {
      var novo = reg.installing;
      if (novo) novo.addEventListener("statechange", function () { if (novo.state === "installed") pronto(); });
    });
    sw.addEventListener("controllerchange", function () {
      if (!pediu || recarregou) return;
      recarregou = true;
      raiz.location.reload();
    });
  }

  raiz.Atualizacao = { ID: ID, aviso: aviso, mostrar: mostrar, iniciar: iniciar };
})(this);
