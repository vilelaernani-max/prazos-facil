// Convite para instalar (regra 22 de interface). Conta os usos, lembra a recusa por 30 dias e só convida quando dá para instalar de verdade:
// o navegador entregou o evento `beforeinstallprompt` (Android e computador) ou é iPhone (dois passos escritos).
// Nunca convida: no primeiro uso, com o app já instalado, dentro de um campo de texto, nem nos 30 dias depois de "Agora não".
// criar() devolve a lógica; convite() e passos() montam os pedaços de tela; iniciar() liga o aviso discreto do próprio app.
(function (raiz) {
  var el = Dom.el;
  var t = raiz.Idioma.t;
  var TRINTA_DIAS = 30 * 864e5;
  var EM_CAMPO = /^(INPUT|TEXTAREA|SELECT)$/;

  function criar(o) {
    o = o || {};
    var prefixo = o.chave || (raiz.PREFIXO_APP || "app") + ":instalar";   // src/versao.js
    var pedido = null, instaladoAgora = false, ouvintes = [];
    var iphone = o.iphone || function () { var n = raiz.navigator; return /iPhone|iPad|iPod/.test(n.userAgent) || (n.platform === "MacIntel" && n.maxTouchPoints > 1); };   // texto-tecnico: nome de plataforma que o navegador informa
    var standalone = o.standalone || function () { return (raiz.matchMedia && raiz.matchMedia("(display-mode: standalone)").matches) || raiz.navigator.standalone === true; };

    function ler(k) { try { return Number(raiz.localStorage.getItem(prefixo + "." + k)) || 0; } catch (e) { return 0; } }
    function gravar(k, v) { try { raiz.localStorage.setItem(prefixo + "." + k, String(v)); } catch (e) { /* sem armazenamento: convida de novo no próximo uso */ } }
    function avisar() { ouvintes.slice().forEach(function (f) { f(); }); }

    function instalado() { return instaladoAgora || standalone(); }
    // Relógio adiantado e depois corrigido deixa a marca no futuro: a recusa passa a valer 30 dias a partir de agora (nem eterna, nem some na hora).
    function dispensado() { var m = ler("dispensouEm"); if (m > Date.now()) { m = Date.now(); gravar("dispensouEm", m); } return m > 0 && Date.now() - m < TRINTA_DIAS; }
    function podeInstalar() { return !instalado() && (!!pedido || iphone()); }
    function deveConvidar() { return podeInstalar() && !dispensado() && ler("usos") >= 2; }
    function contarUso() { gravar("usos", ler("usos") + 1); avisar(); }
    function dispensar() { gravar("dispensouEm", Date.now()); avisar(); }
    function receber(ev) { ev.preventDefault(); pedido = ev; avisar(); }
    function instalou() { instaladoAgora = true; pedido = null; avisar(); }

    // Devolve "accepted", "dismissed" (a pessoa recusou: lembra por 30 dias), "passos" (iPhone: mostrar os dois passos) ou "erro".
    function instalar() {
      if (!pedido) return Promise.resolve("passos");
      var p = pedido; pedido = null; avisar(); // o evento só vale uma vez
      return Promise.resolve().then(function () { return p.prompt(); }).then(function () { return p.userChoice; }).then(function (r) {
        if (r.outcome !== "accepted") dispensar();
        return r.outcome;
      }, function () { return "erro"; });
    }

    function aoMudar(fn) { ouvintes.push(fn); return function () { ouvintes = ouvintes.filter(function (x) { return x !== fn; }); }; }
    if (o.ouvir !== false) {
      raiz.addEventListener("beforeinstallprompt", receber);
      raiz.addEventListener("appinstalled", instalou);
    }
    return { contarUso: contarUso, usos: function () { return ler("usos"); }, instalado: instalado, dispensado: dispensado, podeInstalar: podeInstalar, deveConvidar: deveConvidar,
      instalar: instalar, dispensar: dispensar, receber: receber, instalou: instalou, aoMudar: aoMudar, iphone: iphone };
  }

  function passos() {
    return el("ol", { classe: "passos-instalar" },
      el("li", { texto: t("instalar.passo1") }),
      el("li", { texto: t("instalar.passo2") }));
  }

  // O aviso discreto: "Instalar" e "Agora não". No iPhone, "Instalar" mostra os dois passos no próprio aviso.
  function convite(c) {
    var texto = el("p", { texto: t("instalar.convite") });
    var instalar = el("button", { type: "button", classe: "btn sm primario", texto: t("instalar.instalar") });
    var agoraNao = el("button", { type: "button", classe: "btn sm", texto: t("instalar.agora-nao") });
    var caixa = el("div", { classe: "aviso-versao", role: "region", "data-tela": true, "aria-label": t("instalar.nome") }, texto, el("div", { classe: "acoes" }, instalar, agoraNao));
    instalar.addEventListener("click", function () {
      c.instalar().then(function (r) {
        if (r !== "passos") return;
        texto.replaceWith(passos());
        instalar.remove();
        agoraNao.textContent = t("instalar.entendi");
      });
    });
    agoraNao.addEventListener("click", function () { c.dispensar(); });
    return caixa;
  }

  var app = null;
  // Liga o convite do próprio app: um uso por sessão e o aviso fixo, que some se a pessoa entra num campo.
  function iniciar() {
    app = criar();
    var SESSAO = (raiz.PREFIXO_APP || "app") + ":instalar.sessao";
    try { if (!raiz.sessionStorage.getItem(SESSAO)) { raiz.sessionStorage.setItem(SESSAO, "1"); app.contarUso(); } } catch (e) { /* sem sessionStorage: não conta */ }
    var aviso = null;
    function fechar() { if (aviso) { aviso.remove(); aviso = null; } }
    function atualizar() {
      if (!app.deveConvidar()) { fechar(); return; }
      if (aviso || EM_CAMPO.test((raiz.document.activeElement || {}).tagName || "")) return;
      aviso = convite(app);
      aviso.id = "aviso-instalar";
      raiz.document.body.appendChild(aviso);
    }
    app.aoMudar(atualizar);
    raiz.document.addEventListener("focusin", function (ev) { if (EM_CAMPO.test(ev.target.tagName)) fechar(); });
    atualizar();
    return app;
  }

  raiz.Instalar = { criar: criar, passos: passos, convite: convite, iniciar: iniciar, atual: function () { return app; } };
})(this);
