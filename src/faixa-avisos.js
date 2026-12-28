// Faixa de avisos no topo da tela: avisos novos com "Marcar como visto" (ação principal, cheio) e "Ler e responder" (sem preenchimento); os dois dizem o nome do item. Some quando não há aviso.
// Uso: var f = FaixaAvisos.montar({ id: "avisos", ler: function () { return Promise.resolve([{ id: 1, nome: "Rex", texto: "Chega às 14h", href: "#/mensagens" /* rotuloVisto e rotuloLer trocam o texto dos botões */ }]); }, marcarVisto: function (aviso) { return grava(aviso.id); }, haNovidade: function () { return selo > 0; } });
// pai.prepend(f.elemento); f.atualizar(true). atualizar() só relê quando há o que mostrar: faixa aberta (para poder tirar o visto) ou haNovidade() verdadeiro (sem haNovidade lê sempre); atualizar(true) lê sempre.
// Depois de marcar visto o foco vai para o título (ou o h1) e o leitor de tela ouve o aviso. Texto por textContent; resposta velha não vence a nova.
(function (raiz) {
  var t = raiz.Idioma.t;
  var el = raiz.Dom.el;

  var TEMPO = 15000;   // marcarVisto que não responde em 15 s volta como falha (o botão não fica preso)

  function cheio(v) { return typeof v === "string" && v.trim() !== ""; }
  function falar(texto, opcoes) { if (raiz.AvisoFalado) raiz.AvisoFalado.avisar(texto, opcoes); }

  function normalizar(lista) {
    var r = [], vistos = [];
    (Array.isArray(lista) ? lista : []).forEach(function (a) {
      if (!a || typeof a !== "object" || !((typeof a.id === "string" && a.id !== "") || (typeof a.id === "number" && isFinite(a.id))) || !cheio(a.nome)) return;
      if (vistos.indexOf(String(a.id)) >= 0) return;   // id repetido: vale o primeiro
      vistos.push(String(a.id));
      r.push({ id: a.id, nome: a.nome, texto: typeof a.texto === "string" ? a.texto : "", rotuloVisto: cheio(a.rotuloVisto) ? a.rotuloVisto : "", rotuloLer: cheio(a.rotuloLer) ? a.rotuloLer : "", aoLer: typeof a.aoLer === "function" ? a.aoLer : null, href: raiz.Dom.endereco(a.href) ? a.href : "" }); // link-ok: só #, /, ./ e https:// (Dom.endereco)
    });
    return r;
  }

  function montar(d) {
    var id = d && d.id;
    if (typeof id !== "string" || !/^[a-z0-9-]{1,40}$/.test(id)) throw new RangeError("faixa-avisos:id-invalido");
    var titulo = el("h2", { id: "faixa-t-" + id, classe: "faixa-titulo", tabindex: "-1" });
    var lista = el("ul", { classe: "lista" });
    var erro = el("p", { classe: "erro", role: "alert" });
    var s = el("section", { classe: "faixa-avisos", "aria-labelledby": "faixa-t-" + id, hidden: true }, titulo, lista, erro);
    var avisos = [], desenhado = "", leitura = 0, carregou = false, pendentes = [], erroDe = null;

    function h1() { var h = raiz.document.querySelector("h1"); if (h) h.tabIndex = -1; return h; }
    function achar(chave, acao) {
      var lis = lista.children;
      for (var i = 0; i < lis.length; i++) if (lis[i].getAttribute("data-id") === chave) return lis[i].querySelector("[data-acao=" + acao + "]");
      return null;
    }

    function desenhar() {
      var assinatura = JSON.stringify(avisos);
      if (assinatura === desenhado) return;   // mesma lista: o foco nos botões fica
      desenhado = assinatura;
      var ativo = raiz.document.activeElement, dentro = lista.contains(ativo), foco = dentro ? ativo.closest("li").getAttribute("data-id") + "|" + ativo.getAttribute("data-acao") : "";
      lista.textContent = "";
      avisos.forEach(function (a) {
        var chave = String(a.id);
        var visto = el("button", { type: "button", classe: a.aoLer ? "btn sm" : "btn primario sm", "data-acao": "visto", texto: a.rotuloVisto || t("avisos.visto"), "aria-label": a.rotuloVisto ? a.rotuloVisto + ": " + a.nome : t("avisos.visto-de", { nome: a.nome }) });
        visto.disabled = pendentes.indexOf(chave) >= 0;   // marcarVisto em andamento: o botão novo também fica desligado
        visto.addEventListener("click", function () { marcar(a, visto); });
        var rl = { classe: a.aoLer ? "btn primario sm" : "btn sm", "data-acao": "ler", texto: a.rotuloLer || t("avisos.ler"), "aria-label": a.rotuloLer ? a.rotuloLer + ": " + a.nome : t("avisos.ler-de", { nome: a.nome }) };
        if (a.aoLer) { rl.type = "button"; rl.onclick = a.aoLer; } else rl.href = a.href; // link-ok: só #, /, ./ e https:// (Dom.endereco)
        var ler = a.aoLer || a.href ? el(a.aoLer ? "button" : "a", rl) : null;
        lista.appendChild(el("li", { classe: "item", "data-id": chave, "data-tela": "" },   // cada aviso é uma tela à parte para a regra de um botão cheio só (como o aviso do Apagar)
          el("p", { classe: "faixa-nome", texto: a.nome }),
          a.texto ? el("p", { classe: "dica faixa-texto", texto: a.texto }) : null,
          el("div", { classe: "acoes" }, visto, ler)));
      });
      titulo.textContent = d.titulo ? d.titulo(avisos.length) : t("avisos.titulo", { n: avisos.length });
      s.hidden = avisos.length === 0;
      if (erroDe !== null && !achar(erroDe, "visto")) { erro.textContent = ""; erroDe = null; }   // o aviso do erro sumiu: o erro sai junto
      if (!dentro) return;
      var par = foco.split("|"), novo = achar(par[0], par[1]) || achar(par[0], "visto");
      var alvo = novo && !novo.disabled ? novo : s.hidden ? h1() : titulo;   // o elemento sumiu: título da peça (ou o h1 se ela sumiu), nunca o body
      if (alvo) alvo.focus();
    }

    function marcar(a, botao) {
      var chave = String(a.id), fim = false, timer;
      if (pendentes.indexOf(chave) >= 0) return;   // já está sendo marcado: o clique repetido é ignorado
      pendentes.push(chave);
      botao.disabled = true;
      erro.textContent = ""; erroDe = null;
      function livre() { var i = pendentes.indexOf(chave); if (i >= 0) pendentes.splice(i, 1); }
      function falhou() {
        if (fim) return;
        fim = true; clearTimeout(timer); livre();
        var b = achar(chave, "visto");
        if (!b) {   // o aviso já saiu da lista (outro aparelho): não há erro a dizer; se o foco se perdeu com o botão, vai para o título
          var ativo = raiz.document.activeElement;
          if (!ativo || ativo === raiz.document.body) { var alvo = s.hidden ? h1() : titulo; if (alvo) alvo.focus(); }
          return;
        }
        b.disabled = false;
        erro.textContent = t("avisos.erro-visto"); erroDe = chave;
        if (!erro.getClientRects().length) falar(t("avisos.erro-visto"), { urgente: true });   // peça escondida por quem a usa: o aviso sonoro não depende da tela
        b.focus();
      }
      timer = setTimeout(falhou, TEMPO);
      Promise.resolve().then(function () { return d.marcarVisto(a); }).then(function () {
        clearTimeout(timer); livre(); fim = true;
        leitura++;   // leitura em andamento não traz o aviso de volta
        avisos = avisos.filter(function (x) { return String(x.id) !== chave; });
        desenhar();
        falar(t("avisos.marcado"));
        var alvo = s.hidden ? h1() : titulo;
        if (alvo) alvo.focus();
      }, falhou);
    }

    function atualizar(forcar) {
      var le;
      try { le = !!forcar || avisos.length > 0 || !d.haNovidade || !!d.haNovidade(); } catch (e) { return Promise.resolve(false); }
      if (!le) return Promise.resolve(false);
      var minha = ++leitura;
      return Promise.resolve().then(function () { return d.ler(); }).then(function (novos) {
        if (minha !== leitura) return false;   // resposta velha
        novos = normalizar(novos);
        var antes = avisos.map(function (x) { return x.id; });
        var chegaram = novos.filter(function (x) { return antes.indexOf(x.id) === -1; }).length;
        avisos = novos;
        desenhar();
        if (carregou && chegaram) falar(t("avisos.novos", { n: chegaram }));
        carregou = true;
        return true;
      }, function () { return false; });   // falha ao ler: fica o que está na tela
    }

    return { elemento: s, atualizar: atualizar };
  }

  raiz.FaixaAvisos = { montar: montar };
})(this);
