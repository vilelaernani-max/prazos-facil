// Parte de plano.js (a porta única).
(function (raiz, fabrica) {
  var M = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = M;
  else { raiz.PlanoLoja = M; (raiz.PECAS = raiz.PECAS || {})["src/plano-loja.js"] = "0.1.1"; }   // peça sob demanda: versão e registro no fim (src/app.js confere)
})(this, function (raiz) {
  function fazer(ehAndroidEm, ASSINATURA, PERIODO, ler, armazenamento, seguro, D, X, comTempo, falhaDaPeca) {
  // A peça `capacitor-plugin-cdv-purchase`: window.CdvPurchase.store (carregada por carregarPeca só no Android; ver docs/android.md).
    // Devolve o objeto { consultar, comprar, restaurar, gerenciar, aoAprovar } ou null (sem a peça: o app segue com o estado guardado).
    function criarLoja(r) {
      var CP = r.CdvPurchase;
      if (!ehAndroidEm(r) || !CP || !CP.store) return null;
      var store = CP.store, plataforma = CP.Platform.GOOGLE_PLAY, pronto = null, aprovados = [], esperaCompra = null, ouvindo = false, confirmando = 0;
      var plugin = r.Capacitor && r.Capacitor.Plugins && r.Capacitor.Plugins.PurchasePlugin, escutaPlugin = false, esperandoResposta = [];

      function nossa(tr) { return !!tr && Array.isArray(tr.products) && tr.products.some(function (p) { return p.id === ASSINATURA; }); }
      function produto() { return store.get(ASSINATURA, plataforma); }
      function fase(offer) { var f = offer.pricingPhases || []; return f[f.length - 1]; }
      // Oferta de LANÇAMENTO (preço menor por alguns ciclos e depois o cheio) primeiro: é o preço que a pessoa vai pagar hoje (docs/precos.json). Oferta com fase grátis nunca (pediria cartão: o plano grátis do app já faz esse papel).
      // Sem lançamento, a oferta sem promoção (menos fases).
      function semGratis(o) { return (o.pricingPhases || []).every(function (f) { return f.priceMicros > 0; }); }
      function lancamento(o) { var f = o.pricingPhases || []; return f.length > 1 && f[0].priceMicros > 0 && f[0].priceMicros < f[f.length - 1].priceMicros; }
      function ofertaDo(plano) {
        var p = produto(), lista = p ? p.offers || [] : [];
        var certas = lista.filter(function (o) { var f = fase(o); return f && f.billingPeriod === PERIODO[plano] && semGratis(o); });
        return certas.filter(lancamento)[0] || certas.sort(function (a, b) { return (a.pricingPhases || []).length - (b.pricingPhases || []).length; })[0] || null;
      }
      function leituraPrecos() {
        var saida = {};
        ["mensal", "anual"].forEach(function (pl) {
          var o = ofertaDo(pl), f = o && (lancamento(o) ? o.pricingPhases[0] : fase(o));
          if (f && f.price && f.priceMicros > 0) {
            saida[pl] = { texto: f.price, micros: f.priceMicros, moeda: f.currency || "" };
            if (lancamento(o)) saida[pl].depois = fase(o).price;   // o preço cheio que vale depois do lançamento
          }
        });
        return saida;
      }
      // O que a Play diz que esta conta tem: a compra confirmada (e não pendente) do nosso produto.
      function estadoIs(tr, nome) { var TS = CP.TransactionState || {}; return !!tr.state && (tr.state === TS[nome] || tr.state === nome.toLowerCase()); }
      // Na Google Play uma compra PENDENTE aparece na peça como INITIATED (ou isPending): é "Pagamento em análise", não assinatura.
      function emAnalise(tr) { return tr.isPending === true || estadoIs(tr, "INITIATED") || estadoIs(tr, "REQUESTED"); }
      // Cancelada ou expirada pela peça, ou com a data de fim já passada, não é assinatura ativa.
      function encerrada(tr) {
        if (tr.isBillingRetryPeriod === true && !estadoIs(tr, "CANCELLED") && !estadoIs(tr, "EXPIRED")) return false;   // carência: a Play tenta cobrar de novo; a data de fim já passou, mas o plano segue (até o fim + GRACA_ATE, em situacao)
        if (tr.isExpired === true || estadoIs(tr, "CANCELLED") || estadoIs(tr, "EXPIRED")) return true;
        var fim = tr.expirationDate ? new Date(tr.expirationDate).getTime() : NaN;
        return !isNaN(fim) && fim < Date.now();
      }
      // O ciclo (mensal ou anual) de uma transação, pela oferta em que foi comprada (vale também para a oferta de lançamento: o que vem antes do "@" é o plano base).
      function cicloDe(tr) {
        var oferta = tr.products && tr.products[0] && tr.products[0].offerId, achado;
        if (oferta) ["mensal", "anual"].forEach(function (pl) { var o = ofertaDo(pl); if (o && (o.id === oferta || String(oferta).split("@")[0] === String(o.id).split("@")[0])) achado = pl; });
        return achado;
      }
      // Quem já assina o OUTRO ciclo: a Play recebe o token da assinatura antiga para SUBSTITUIR (sem ele a conta já "tem" o produto, código 7, e nada troca). Anual vale já; mensal só no fim do período pago.
      function trocaDe(plano) {
        var token = null;
        (store.localReceipts || []).forEach(function (rc) {
          (rc.transactions || []).forEach(function (tr) {
            if (!nossa(tr) || emAnalise(tr) || encerrada(tr)) return;
            var guardado = ler(armazenamento()), viva = guardado && guardado.play && guardado.play.estado !== "nenhuma" ? guardado.play.plano : undefined;
            var ciclo = cicloDe(tr) || viva, tk = (tr.nativePurchase && tr.nativePurchase.purchaseToken) || rc.purchaseToken;
            if ((!ciclo || ciclo !== plano) && tk) token = tk;   // ciclo desconhecido (a transação local da peça não traz a oferta, celular novo): manda o token mesmo assim; sem ele a Play responde "já assina" (código 7) e nada troca
          });
        });
        return token ? { googlePlay: { oldPurchaseToken: token, replacementMode: plano === "anual" ? "IMMEDIATE_WITH_TIME_PRORATION" : "DEFERRED" } } : undefined;
      }
      function lerAssinatura() {
        var achada = null, pendente = false;
        (store.localReceipts || []).forEach(function (rc) {
          (rc.transactions || []).forEach(function (tr) {
            if (!nossa(tr)) return;
            if (emAnalise(tr)) { pendente = true; return; }
            if (encerrada(tr)) return;
            if (!achada || (tr.purchaseDate && achada.purchaseDate && tr.purchaseDate > achada.purchaseDate)) achada = tr;
          });
        });
        var p = produto();
        if (!achada && !(p && p.owned)) return pendente ? { estado: "nenhuma", pendente: true } : { estado: "nenhuma" };
        var saida = { estado: achada && achada.isBillingRetryPeriod === true ? "carencia" : "ativo" };
        if (achada && achada.expirationDate) { var ate = seguro(function () { return D.hojeLocal(new Date(achada.expirationDate)); }, null); if (ate) saida.ate = ate; }
        var ciclo = achada && cicloDe(achada);
        if (ciclo) saida.plano = ciclo;
        return saida;
      }
      function avisarPendente() { aprovados.forEach(function (f) { f({ pendente: true }); }); if (esperaCompra) esperaCompra({ resultado: "pendente" }); }
      // finish() não espera o acknowledge nem rejeita: a compra só está confirmada quando a peça marcou a transação como finalizada (ou ela já vinha confirmada).
      function confirmada(tr) {
        return new Promise(function (ok) {
          var t0 = Date.now();
          (function ver() {
            if (tr.isAcknowledged === true || estadoIs(tr, "FINISHED")) return ok(true);
            if (Date.now() - t0 > X.esperas.ack) return ok(false);
            setTimeout(ver, 100);
          })();
        });
      }
      function iniciar() {
        if (pronto) return pronto;
        if (!ouvindo) {   // uma vez só: se o initialize falhar e a próxima tentativa recomeçar, os ouvintes não se repetem (o acknowledge não pode sair duas vezes)
          ouvindo = true;
          // O Java do plugin devolve getPurchases() na hora e manda as compras DEPOIS, pelo evento setPurchases (se a consulta da Play falhar, nunca manda nada).
          // Quem confere espera este evento: sem ele não há resposta da Play, e ausência de resposta nunca é "nenhuma assinatura". Registrado antes do initialize
          // para rodar depois do ouvinte da peça (o setTimeout 0 deixa os recibos já lidos pela peça).
          if (plugin && typeof plugin.addListener === "function") {
            escutaPlugin = true;
            seguro(function () {
              var h = plugin.addListener("setPurchases", function () { setTimeout(function () { esperandoResposta.splice(0).forEach(function (f) { f(); }); }, 0); });
              if (h && typeof h.then === "function") h.then(null, function () { escutaPlugin = false; });
            });
          }
          store.register([{ id: ASSINATURA, type: CP.ProductType.PAID_SUBSCRIPTION, platform: plataforma }]);
          // Compra aprovada: confirma (acknowledge) à Play com finish() e só avisa o app quando a confirmação terminou. Pendente não confirma nada.
          store.when().approved(function (tr) {
            if (!nossa(tr)) return;
            if (tr.isPending) { avisarPendente(); return; }
            confirmando++;   // a aprovação chegou: o prazo de espera do evento não responde "iniciada" enquanto o acknowledge termina
            Promise.race([Promise.resolve(tr.finish()), new Promise(function (rs) { setTimeout(rs, X.esperas.ack); })]).then(function () { return confirmada(tr); }, function () { return false; }).then(function (confirmou) {
              confirmando--;
              if (!confirmou) { var feita = lerAssinatura(); if (esperaCompra) esperaCompra(feita.estado !== "nenhuma" ? { resultado: "erro", confirmacao: true, comprada: true, ate: feita.ate, plano: feita.plano } : { resultado: "erro", confirmacao: true }); return; }   // comprou, mas a confirmação não terminou: a Play a repete na próxima abertura
              var a = lerAssinatura(); a.estado = "ativo";
              aprovados.forEach(function (f) { f(a); });
              if (esperaCompra) esperaCompra({ resultado: "aprovada", ate: a.ate, plano: a.plano });
            });
          });
          // Na Google Play a compra PENDENTE chega pelo evento initiated (nunca por approved).
          if (store.when().initiated) store.when().initiated(function (tr) { if (nossa(tr) && tr.isPending === true) avisarPendente(); });
        }
        // initialize devolve a lista de erros (STORE_BLOCKED, consulta das compras que falhou...) em vez de lançar: erro aqui NUNCA vira "nenhuma assinatura".
        // Produto que ainda não está publicado na Play (INVALID_PRODUCT_ID) não é falha da conferência: só não há preço nem compra dele.
        pronto = comTempo(Promise.resolve(store.initialize([plataforma])).then(function (erros) {
          if (falhaDaPeca(erros, CP.ErrorCode && CP.ErrorCode.INVALID_PRODUCT_ID)) throw new Error("a Google Play devolveu erro");   // texto-tecnico: erro interno que a tela nunca mostra
          return store.update ? store.update() : null;
        }), X.TEMPO_PLAY);
        pronto.then(null, function () { pronto = null; });   // falhou ou demorou: a próxima tentativa começa de novo
        return pronto;
      }
      // Pergunta à Play de novo e DEVOLVE o erro (o initialize da peça engole o do getPurchases: sem isto, falha de rede viraria "nenhuma assinatura").
      function proximaResposta() {
        return new Promise(function (ok, nok) {
          var timer = setTimeout(function () { var i = esperandoResposta.indexOf(chegou); if (i !== -1) esperandoResposta.splice(i, 1); nok(new Error("a Google Play não mandou as compras")); }, X.esperas.consulta);   // texto-tecnico: erro interno que a tela nunca mostra
          function chegou() { clearTimeout(timer); ok(); }
          esperandoResposta.push(chegou);
        });
      }
      function atualizar() {
        var chegou = escutaPlugin ? proximaResposta() : null;   // criada ANTES de perguntar: a resposta pode chegar antes de restorePurchases voltar
        if (chegou) chegou.then(null, function () { /* tratada abaixo */ });
        return Promise.resolve(store.restorePurchases()).then(function (erro) {
          if (falhaDaPeca(erro)) throw new Error("a Google Play devolveu erro");   // texto-tecnico: erro interno que a tela nunca mostra
          return chegou;   // só segue quando a Play mandou as compras (vazias ou não); sem evento no prazo, rejeita: "não consegui conferir"
        }).then(function () {
          var a = lerAssinatura(); a.precos = leituraPrecos(); return a;
        });
      }
      return {
        consultar: function () { return iniciar().then(atualizar); },
        comprar: function (plano) {
          return iniciar().then(function () {
            var oferta = ofertaDo(plano);
            if (!oferta) return { resultado: "erro" };
            return new Promise(function (ok) {
              var minha = esperaCompra = function (res) { esperaCompra = null; ok(res); };
              var troca = trocaDe(plano);
              Promise.resolve(troca ? store.order(oferta, troca) : store.order(oferta)).then(function (err) {
                // A folha da Play fechou sem erro: a aprovação (ou a pendência) chega pela peça logo depois; espera o evento antes de dizer "iniciada".
                if (!err) { setTimeout(function () { if (esperaCompra === minha && !confirmando) minha({ resultado: "iniciada" }); }, X.esperas.evento); return; }
                // Cancelar na folha chega como USER_CANCELED, código "1" (texto, o Java do plugin); a peça usa PAYMENT_CANCELLED. Código 7 = ITEM_ALREADY_OWNED.
                var cod = Number(err.code), cancelou = cod === 1 || cod === (CP.ErrorCode && CP.ErrorCode.PAYMENT_CANCELLED), jaTem = cod === 7;
                if (esperaCompra) { var g = esperaCompra; esperaCompra = null; g({ resultado: cancelou ? "cancelada" : jaTem ? "jatem" : "erro" }); }
              }, function () { if (esperaCompra) { var h = esperaCompra; esperaCompra = null; h({ resultado: "erro" }); } });
            });
          });
        },
        restaurar: function () { return iniciar().then(atualizar); },
        gerenciar: function () { return Promise.resolve(store.manageSubscriptions(plataforma)); },
        aoAprovar: function (f) { aprovados.push(f); }
      };
    }
    return { criarLoja: criarLoja };
  }
  return { fazer: fazer };
});
