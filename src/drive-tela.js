// Seção "Backup no Drive" da tela Backup (T-9, CA-18), peça sob demanda. No plano grátis só o convite, sem preço; no pago, ligar, enviar, ver as cópias, restaurar e desconectar.
// O texto de cada erro fica junto dos botões (role=alert), nunca num aviso que some. Nada aqui fala com o Google sem a pessoa tocar: o convite e o estado são só desenho.
(function (raiz) {
  var t = raiz.Idioma.t, el = raiz.Dom.el, D = raiz.Drive, ID = "drive-secao";
  var estado = { msg: "", erro: false, copias: null, ocupado: "", foco: "", entrando: false };

  function quando(ms) { return raiz.Formatos.dataHora(new Date(ms)); }
  function plano() { return raiz.AppMolde && raiz.AppMolde.plano; }
  function texto(e) { return e && e.drive ? e.message : t("drive.erro.geral"); }

  function desenhar(s) {
    s.textContent = "";
    s.appendChild(el("h3", { id: "t-drive", texto: t("drive.titulo") }));
    if (!D.configurado()) { s.appendChild(el("p", { classe: "dica", id: "drive-sem-config", texto: t("drive.sem-config") })); return; }   // antes do convite: não se vende o que ainda não funciona
    if (plano() !== "pago") {
      s.appendChild(el("p", { classe: "dica", id: "drive-convite", texto: t("drive.convite") }));
      s.appendChild(el("div", { classe: "acoes" }, el("a", { classe: "btn sm", href: "#/plano", texto: t("drive.ver-plano") })));
      return;
    }
    var ocupado = !!estado.ocupado, acoes = el("div", { classe: "acoes" });
    if (!D.ligado()) {
      s.appendChild(el("p", { classe: "dica", texto: t("drive.explica") }));
      acoes.appendChild(el("button", { type: "button", classe: "btn primario", id: "btn-drive-ligar", disabled: ocupado, texto: t("drive.ligar"), onclick: ligar }));
    } else {
      var dias = D.ultimo();
      s.appendChild(el("p", { classe: "dica", id: "drive-ultimo", texto: dias === null ? t("drive.nunca") : t("drive.ultimo", { n: dias }) }));
      s.appendChild(el("p", { classe: "dica", texto: t("drive.senha-dica") }));
      acoes.appendChild(el("button", { type: "button", classe: "btn primario", id: "btn-drive-enviar", disabled: ocupado, texto: t("drive.enviar"), onclick: enviar }));
      acoes.appendChild(el("button", { type: "button", classe: "btn", id: "btn-drive-listar", disabled: ocupado, texto: t("drive.listar"), onclick: listar }));
      acoes.appendChild(el("button", { type: "button", classe: "btn", id: "btn-drive-desconectar", disabled: ocupado && !estado.entrando, texto: t("drive.desconectar"), onclick: desconectar }));
    }
    if (estado.entrando) acoes.appendChild(el("button", { type: "button", classe: "btn", id: "btn-drive-cancelar", texto: t("drive.cancelar-entrada"), onclick: function () { D.cancelarEntrada(); } }));
    s.appendChild(acoes);
    var aviso = el("p", { id: "drive-aviso", classe: estado.msg ? "banner " + (estado.erro ? "bad" : "ok") : "", role: estado.erro ? "alert" : "status", texto: estado.msg });
    if (!estado.msg) aviso.removeAttribute("class");
    s.appendChild(aviso);
    if (estado.copias) {
      s.appendChild(el("p", { classe: "dica", id: "drive-lista-titulo", texto: estado.copias.length ? t("drive.lista-titulo") : t("drive.lista-vazia") }));
      if (estado.copias.length) s.appendChild(el("ul", { classe: "menu-lista", id: "drive-lista" }, estado.copias.map(function (c, i) {
        var q = quando(c.em);
        return el("li", { classe: "item" }, el("p", { classe: "item-texto", texto: t(c.cifrado ? "drive.copia-senha" : "drive.copia", { quando: q }) }),
          el("div", { classe: "acoes" }, el("button", { type: "button", classe: "btn", "data-copia": String(i), disabled: ocupado, "aria-label": t("drive.restaurar-de", { quando: q }), texto: t("drive.restaurar"), onclick: function () { restaurar(c); } })));
      })));
    }
    if (estado.foco && !estado.ocupado) { var f = s.querySelector("#" + estado.foco); if (f && !f.disabled) f.focus({ preventScroll: true }); estado.foco = ""; }
    if (estado.erro && estado.msg) aviso.scrollIntoView({ block: "center" });
  }
  function refazer() { var s = raiz.document.getElementById(ID); if (s) desenhar(s); }
  function dizer(msg, erro, foco) { estado.msg = msg || ""; estado.erro = !!erro; if (foco) estado.foco = foco; refazer(); }

  var vez = 0;   // desconectar durante o login: a resposta do que estava em curso não fala por cima de "Desconectado"
  // Roda uma ação do Drive: marca ocupado, mostra o andamento e traduz a falha em frase (nunca o que o Google mandou).
  function rodar(nome, andamento, foco, f) {
    if (estado.ocupado) return Promise.resolve();
    var minha = vez;
    estado.ocupado = nome; dizer(andamento, false);
    return Promise.resolve().then(f).then(function (fim) { if (minha !== vez) return; estado.ocupado = ""; estado.entrando = false; refazer(); return fim; }, function (e) { if (minha !== vez) return; estado.ocupado = ""; estado.entrando = false; dizer(texto(e), true, foco); });
  }
  function ligar() {   // o login abre dentro do toque (a janela só abre assim); nada do app é lido antes
    estado.entrando = true;
    var p = D.ligar();
    return rodar("ligar", t("drive.aguardando"), "btn-drive-ligar", function () { return p; }).then(function () { if (D.ligado()) dizer(t("drive.ligado"), false, "btn-drive-enviar"); });
  }
  function enviar() {
    var entrou = D.temToken() ? Promise.resolve() : (estado.entrando = true, D.entrar());   // o login vem ANTES de gerar a cópia: a janela só abre dentro do toque
    return rodar("enviar", D.temToken() ? t("drive.enviando") : t("drive.aguardando"), "btn-drive-enviar", function () {
      return entrou.then(function () {
        estado.entrando = false; dizer(t("drive.enviando"), false);
        return raiz.Armazenamento.contar();
      }).then(function (c) {
        if (c.total === 0) { var v = new Error(t("drive.vazio")); v.drive = true; throw v; }   // cópia vazia tomaria a vaga de uma boa
        return raiz.AppMolde.gerarBackup();
      }).then(function (r) {
        if (!r) { estado.ocupado = ""; dizer("", false); return; }   // senha com erro: o campo já mostra o motivo e tem o foco
        return D.enviar(r.texto, { cifrado: r.cifrado }).then(function () { raiz.AppMolde.marcarBackup(); if (r.cifrado) raiz.AppMolde.fecharSenha(); estado.copias = null; dizer(t("drive.enviado"), false, "btn-drive-enviar"); });
      });
    });
  }
  function listar() {
    var entrou = D.temToken() ? Promise.resolve() : (estado.entrando = true, D.entrar());
    return rodar("listar", t("drive.lendo"), "btn-drive-listar", function () {
      return entrou.then(function () { estado.entrando = false; return D.listar(); }).then(function (l) { estado.copias = l; dizer("", false, "btn-drive-listar"); });
    });
  }
  function restaurar(c) {
    var entrou = D.temToken() ? Promise.resolve() : (estado.entrando = true, D.entrar());
    return rodar("restaurar", t("drive.baixando"), "", function () {
      return entrou.then(function () { estado.entrando = false; return D.baixar(c.id); }).then(function (txt) { dizer("", false); raiz.AppMolde.restaurarTexto(txt); });
    });
  }
  function desconectar() { vez++; D.desconectar(); estado.copias = null; estado.ocupado = ""; estado.entrando = false; dizer(t("drive.desligado"), false, "btn-drive-ligar"); }

  raiz.DriveTela = {
    montar: function (pai) {
      var s = raiz.document.getElementById(ID);
      if (!s) { s = el("div", { id: ID, classe: "item", "aria-labelledby": "t-drive" }); pai.appendChild(s); }
      desenhar(s);
      return s;
    }
  };
  (raiz.PECAS = raiz.PECAS || {})["src/drive-tela.js"] = "0.1.1";
})(this);
