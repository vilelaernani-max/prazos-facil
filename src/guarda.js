// Guarda de saída: avisa antes de perder o que foi digitado e não foi salvo.
//  - Formulário marcado como sujo ao editar (input/change).
//  - Navegação pelo hash (hashchange): o aviso aparece NA PÁGINA (nunca confirm() nativo); a navegação só segue se o
//    usuário escolher "Sair sem salvar". Este arquivo precisa carregar ANTES do roteador do app: o hashchange barrado
//    não chega aos ouvintes registrados depois (stopImmediatePropagation).
//  - Fechar a aba / recarregar: beforeunload.
//  - Roteador que navega por conta própria chama Guarda.pedirSaida(destino) antes de mudar de tela.
//  - Gravação: iniciarGravacao() devolve uma ficha; concluirGravacao(ficha) só limpa o "sujo" se NADA foi digitado
//    durante a gravação (o que foi digitado depois ainda não está no banco e continua protegido).
// A parte pura (estado) também roda no Node para teste.
(function (raiz, fabrica) {
  var G = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = G;
  else raiz.Guarda = G;
})(this, function (raiz) {
  // ---------- estado puro ----------
  function criarEstado() {
    var sujo = false, edicoes = 0;
    return {
      editou: function () { sujo = true; edicoes++; },
      sujo: function () { return sujo; },
      iniciarGravacao: function () { return { edicoes: edicoes }; },
      // true = ficou limpo; false = houve digitação durante a gravação e continua sujo.
      concluirGravacao: function (ficha) {
        if (!ficha || ficha.edicoes !== edicoes) { sujo = true; return false; }
        sujo = false;
        return true;
      },
      limpar: function () { sujo = false; }
    };
  }

  var G = { criarEstado: criarEstado };
  var doc = raiz.document;
  if (!doc || !raiz.addEventListener) return G;
  var t = raiz.Idioma.t;

  var ativos = [];
  var ultimoHash = raiz.location.hash;
  var liberando = false;

  function algumSujo() { for (var i = 0; i < ativos.length; i++) if (ativos[i].sujo()) return ativos[i]; return null; }

  function hashDe(url) { try { return new URL(url).hash; } catch (e) { return ""; } }

  // Tenta sair: devolve true se barrou (aviso na página), false se pode seguir.
  function pedirSaida(destino) {
    var c = algumSujo();
    if (!c || liberando) return false;
    c._pedir(destino);
    return true;
  }

  function irPara(destino) {
    if (typeof destino === "function") { liberando = true; try { destino(); } finally { liberando = false; } return; }
    if (destino === raiz.location.hash) return; // mesma URL: não há hashchange para destravar
    liberando = true; // destrava no próprio hashchange (abaixo); o prazo evita ficar preso se o evento não vier
    raiz.setTimeout(function () { liberando = false; }, 1000);
    raiz.location.hash = destino;
  }

  raiz.addEventListener("hashchange", function (ev) {
    if (liberando) { liberando = false; ultimoHash = raiz.location.hash; return; }
    var c = algumSujo();
    if (!c) { ultimoHash = raiz.location.hash; return; }
    ev.stopImmediatePropagation();
    var destino = hashDe(ev.newURL);
    // Volta a URL para a tela atual sem disparar nova navegação (replaceState não gera hashchange).
    raiz.history.replaceState(raiz.history.state, "", raiz.location.pathname + raiz.location.search + ultimoHash);
    c._pedir(destino);
  });

  raiz.addEventListener("beforeunload", function (ev) {
    if (algumSujo()) { ev.preventDefault(); ev.returnValue = ""; }
  });

  function botao(rotulo, id, classe, aoClicar) {
    var b = doc.createElement("button");
    b.type = "button"; b.className = classe; b.id = id; b.textContent = rotulo;
    b.addEventListener("click", aoClicar);
    return b;
  }

  // Observa um formulário. opcoes.onde: elemento antes do qual o aviso entra (padrão: o próprio formulário). opcoes.aoSair: roda em "Sair sem salvar" (ex.: jogar o rascunho fora).
  G.observar = function (form, opcoes) {
    opcoes = opcoes || {};
    var estado = criarEstado();
    var destinoPendente = null;
    var aviso = doc.createElement("div");
    aviso.className = "banner warn";
    aviso.setAttribute("role", "alert");
    aviso.tabIndex = -1;
    aviso.hidden = true;
    aviso.id = opcoes.idAviso || "aviso-sair";
    aviso.setAttribute("data-tela", "");
    var p = doc.createElement("p");
    p.textContent = opcoes.texto || t("guarda.aviso");
    var acoes = doc.createElement("div");
    acoes.className = "acoes";
    var continuar = botao(t("guarda.continuar"), aviso.id + "-continuar", "btn primario", function () {
      aviso.hidden = true; destinoPendente = null;
      var alvo = form.querySelector("input:not([type=hidden]), textarea, select"); // texto-tecnico: seletor CSS passado ao querySelector
      if (alvo) alvo.focus({ preventScroll: true });
    });
    var sair = botao(t("guarda.sair"), aviso.id + "-sair", "btn", function () {
      var d = destinoPendente;
      estado.limpar(); aviso.hidden = true; destinoPendente = null;
      if (opcoes.aoSair) opcoes.aoSair();
      if (d !== null) irPara(d);
    });
    acoes.appendChild(continuar); acoes.appendChild(sair);
    aviso.appendChild(p); aviso.appendChild(acoes);
    var ref = opcoes.onde || form;
    ref.parentNode.insertBefore(aviso, ref);

    function marcar() { estado.editou(); }
    form.addEventListener("input", marcar);
    form.addEventListener("change", marcar);

    var ctrl = {
      aviso: aviso,
      sujo: estado.sujo,
      limpar: function () { estado.limpar(); aviso.hidden = true; destinoPendente = null; },
      iniciarGravacao: estado.iniciarGravacao,
      concluirGravacao: function (ficha) {
        var limpo = estado.concluirGravacao(ficha);
        if (limpo) { aviso.hidden = true; destinoPendente = null; }
        return limpo;
      },
      _pedir: function (destino) {
        destinoPendente = destino;
        aviso.hidden = false;
        aviso.scrollIntoView({ block: "center" });
        continuar.focus({ preventScroll: true });
      },
      destruir: function () {
        form.removeEventListener("input", marcar);
        form.removeEventListener("change", marcar);
        aviso.remove();
        var i = ativos.indexOf(ctrl);
        if (i !== -1) ativos.splice(i, 1);
      }
    };
    ativos.push(ctrl);
    return ctrl;
  };

  G.pedirSaida = pedirSaida;
  G.temTrabalho = function () { return !!algumSujo(); };   // há texto digitado e não salvo (a virada do dia espera em vez de mexer na tela)
  G.irPara = irPara;
  return G;
});
