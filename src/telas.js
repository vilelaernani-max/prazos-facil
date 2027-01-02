// Telas do Prazos Fácil, parte comum: rotas por # (#/chamados, #/item/<id>), menu de cima, avisos com Desfazer, peças de formulário e as telas Início, Mais, Plano, Ajuda e Meus dados.
// Chamados e itens ficam em src/tela-chamados.js e src/tela-itens.js, que se registram aqui (Telas.registrar). Peça sob demanda: baixa junto com o app na abertura (src/app.js), fora da página inicial.
(function (raiz, fabrica) {
  var T = fabrica(raiz);
  raiz.Telas = T;
  (raiz.PECAS = raiz.PECAS || {})["src/telas.js"] = "0.1.1";
})(this, function (raiz) {
  var t = raiz.Idioma.t, el = raiz.Dom.el, doc = raiz.document, $ = function (id) { return doc.getElementById(id); };
  var T = { rotas: [], atual: null, ordem: 0, depois: [] };

  // O plano na hora: no Android lê o registro guardado de novo (uma aba velha não grava o 6º item depois de o plano acabar); fora dele vale o que o app diz.
  function plano() { return raiz.Plano && raiz.Plano.nivel ? raiz.Plano.nivel() : (raiz.AppMolde && raiz.AppMolde.plano) || "gratis"; }
  function hoje() { return raiz.Datas.hojeLocal(); }
  function falar(texto) { if (raiz.AvisoFalado) raiz.AvisoFalado.avisar(texto); }
  function dataTela(iso) { return raiz.Formatos.data(new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))); }
  function dataDoInstante(ms) { return raiz.Datas.hojeLocal(new Date(ms)); }
  function norm(s) { return String(s === undefined || s === null ? "" : s).normalize("NFD").replace(/\p{M}/gu, "").toLowerCase(); }

  // ---------- rotas ----------
  T.registrar = function (expressao, nome, montar) { T.rotas.push({ re: expressao, nome: nome, montar: montar }); };
  T.ir = function (destino) { if (raiz.Guarda && raiz.Guarda.pedirSaida(function () { raiz.location.hash = destino; })) return; raiz.location.hash = destino; };

  function achar(hash) {
    for (var i = 0; i < T.rotas.length; i++) { var m = T.rotas[i].re.exec(hash); if (m) return { rota: T.rotas[i], params: m.slice(1).map(function (p) { if (p === undefined) return p; try { return decodeURIComponent(p); } catch (e) { return p; } }) }; }
    return null;
  }
  var SECOES = ["sec-backup", "sec-aparelho", "sec-aparencia"];
  function mostrarSecoes(lista) { SECOES.forEach(function (id) { $(id).hidden = lista.indexOf(id) === -1; }); }

  // Relógio fora de 1900 a 2199: as contas de prazo não existem; as telas que dependem da data dizem isso em vez de quebrar.
  var SEM_DATA = ["mais", "backup", "plano", "ajuda", "dados"];
  function relogioOk() { var a = /^(\d{4})-/.exec(hoje()); return !!a && +a[1] >= 1900 && +a[1] <= 2199; }
  function desenhar() {
    var minha = ++T.ordem, hash = raiz.location.hash || "#/", ach = achar(hash) || achar("#/");
    if (T.atual && T.atual.destruir) { try { T.atual.destruir(); } catch (e) { /* tela que não fecha direito não prende a seguinte */ } }
    T.atual = null;
    if (T.avisoPassa && T.avisoIdade++ >= 1) limparAviso();   // o aviso (de "salvou" ou "Desfazer") vale na tela para onde a pessoa foi e some na seguinte
    Promise.resolve().then(function () { return relogioOk() || SEM_DATA.indexOf(ach.rota.nome) !== -1 ? ach.rota.montar(ach.params, T) : { titulo: "app.titulo", nav: "", no: el("p", { classe: "banner bad", role: "alert", texto: t("relogio.fora", { data: hoje() }) }) }; }).then(function (d) {
      if (minha !== T.ordem) { if (d && d.destruir) d.destruir(); return; }
      T.atual = d; apagando = false;
      $("t-tela").textContent = t(d.titulo);
      $("t-tela").setAttribute("data-titulo", t(d.titulo));
      Array.prototype.forEach.call(doc.querySelectorAll(".nav a"), function (a) { if (a.getAttribute("data-nav") === d.nav) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
      mostrarSecoes(d.mostrar || []);
      var onde = $("tela");
      onde.textContent = "";
      if (d.no) onde.appendChild(d.no);
      doc.documentElement.setAttribute("data-tela-atual", ach.rota.nome);
      raiz.AppMolde.tela.anunciarTela();
      raiz.scrollTo(0, 0);
      doc.documentElement.setAttribute("data-pronto", "1");
      if (d.depois) d.depois();
    }, function (e) {
      if (minha !== T.ordem) return;
      $("tela").textContent = "";
      $("tela").appendChild(el("p", { classe: "banner bad", role: "alert", texto: (e && e.message) || t("telas.erro-abrir") }));
      doc.documentElement.setAttribute("data-pronto", "1");
    });
  }

  T.aoMudar = function (fn) {
    function ouvir() { if (T.atual && T.atual.refazer === fn) fn(); }
    ["dados-mudaram", "dados-de-outra-aba", "dia-virou"].forEach(function (n) { doc.addEventListener(n, ouvir); });
    return function () { ["dados-mudaram", "dados-de-outra-aba", "dia-virou"].forEach(function (n) { doc.removeEventListener(n, ouvir); }); };
  };

  // ---------- avisos e Desfazer ----------
  function limparAviso() { var a = $("avisos-tela"); a.textContent = ""; T.avisoPassa = false; }
  function verAviso() { var r = $("avisos-tela").getBoundingClientRect(); if (r.top < 0 || r.bottom > raiz.innerHeight) $("avisos-tela").scrollIntoView({ block: "center" }); }   // quem apagou no fim da página precisa ver o Desfazer
  function focoNoAviso() { var b = $("btn-desfazer") || $("avisos-tela").firstChild; if (b && (!doc.activeElement || doc.activeElement === doc.body)) b.focus({ preventScroll: true }); }   // a tela se refez e o botão tocado sumiu: o foco não fica solto
  T.avisar = function (texto, opcoes) {
    var a = $("avisos-tela"), o = opcoes || {};
    a.textContent = "";
    var caixa = el("div", { classe: "banner ok", "data-tela": "", tabindex: "-1" }, el("p", { texto: texto }));
    var acoes = el("div", { classe: "acoes" });
    if (o.desfazer) {
      var d = el("button", { type: "button", classe: "btn sm", id: "btn-desfazer", texto: t("desfazer.botao") });
      d.addEventListener("click", function () {
        d.disabled = true;
        Promise.resolve().then(o.desfazer).then(function (msg) { apagando = false; T.avisar(msg || t("desfazer.feito")); var refaz = (T.atual && T.atual.refazer) || o.depois; return Promise.resolve(refaz && refaz()).then(focoNoAviso); }, function (e) { d.disabled = false; a.appendChild(el("p", { classe: "erro", role: "alert", texto: (e && e.message) || t("desfazer.erro") })); verAviso(); });
      });
      acoes.appendChild(d);
    }
    if (o.desfazer) acoes.appendChild(el("button", { type: "button", classe: "btn sm", id: "btn-fechar-aviso", texto: t("comum.fechar"), onclick: limparAviso }));
    if (acoes.children.length) caixa.appendChild(acoes);
    a.appendChild(caixa);
    T.avisoPassa = true; T.avisoIdade = 0;
    verAviso();
    falar(texto);
  };
  // Um apagar por vez: o segundo toque seguido no mesmo lugar é ignorado (devolve false; tela nova ou Desfazer soltam a trava), senão "já tinha sido apagado" tomaria o lugar do Desfazer.
  var apagando = false;
  T.apagarComDesfazer = function (o) {
    if (apagando) return Promise.resolve(false);
    apagando = true;
    return Promise.resolve().then(o.apagar).then(function (copia) {
      if (!copia) { if (!$("btn-desfazer")) T.avisar(t("desfazer.ja-apagado")); return o.refazer && o.refazer(); }
      T.avisar(o.texto, { desfazer: function () { return raiz.Dados.desfazer(copia, { plano: plano() }).then(function () { raiz.document.dispatchEvent(new raiz.CustomEvent("dados-gravados")); return o.textoDesfeito; }); }, depois: o.refazer });
      raiz.document.dispatchEvent(new raiz.CustomEvent("dados-gravados"));
      if (o.refazer) return Promise.resolve(o.refazer()).then(focoNoAviso);
    }).then(function () { return true; }, function (e) { T.avisar(""); $("avisos-tela").textContent = ""; $("avisos-tela").appendChild(el("p", { classe: "banner bad", role: "alert", texto: (e && e.message) || t("apagar.erro") })); verAviso(); return false; }).then(function (r) { raiz.setTimeout(function () { apagando = false; }, 500); return r; });
  };

  // ---------- peças de formulário ----------
  var AUTO = {
    livre: { spellcheck: "true", autocorrect: "on", autocapitalize: "sentences", autocomplete: "off" },
    nome: { spellcheck: "false", autocorrect: "off", autocapitalize: "words", autocomplete: "off" },
    codigo: { spellcheck: "false", autocorrect: "off", autocapitalize: "off", autocomplete: "off" }
  };
  T.campo = function (o) {
    var id = "f-" + o.nome, ids = [o.dica ? id + "-dica" : "", id + "-erro"].filter(Boolean).join(" "), a = Object.assign({ id: id, name: o.nome, "aria-invalid": "false", "aria-describedby": ids }, o.tag === "select" ? {} : AUTO[o.auto || "livre"], o.atributos || {});
    if (o.obrigatorio) a["aria-required"] = "true";
    var ctl;
    if (o.tag === "textarea") { a.rows = o.linhas || 4; ctl = el("textarea", a); ctl.value = o.valor || ""; }
    else if (o.tag === "select") { ctl = el("select", a, (o.opcoes || []).map(function (op) { return el("option", { value: op[0], texto: op[1] }); })); ctl.value = o.valor === undefined || o.valor === null ? "" : String(o.valor); }
    else { a.type = o.tipo || "text"; ctl = el("input", a); ctl.value = o.valor || ""; }
    var erro = el("p", { classe: "erro", id: id + "-erro", role: "alert" });
    var no = el("div", { classe: "campo", "data-campo": o.nome },
      el("label", { classe: "rotulo", for: id, texto: o.rotulo + (o.obrigatorio ? " " + t("form.obrigatorio") : "") }), ctl,
      o.dica ? el("p", { classe: "dica", id: id + "-dica", texto: o.dica }) : null, erro);
    function mostrar(msg) { ctl.setAttribute("aria-invalid", "true"); erro.textContent = msg; ctl.scrollIntoView({ block: "center" }); ctl.focus({ preventScroll: true }); }
    function limpar() { ctl.setAttribute("aria-invalid", "false"); erro.textContent = ""; }
    ctl.addEventListener("input", limpar);
    ctl.addEventListener("change", limpar);
    return { no: no, ctl: ctl, erro: mostrar, limpar: limpar, id: id };
  };
  // Data digitada pela metade: o navegador entrega "" (igual a em branco), mas marca badInput. Mostra o erro no campo e devolve true.
  T.pelaMetade = function (c) { return !!(c.ctl.validity && c.ctl.validity.badInput); };
  T.recusarMetade = function (c) { if (!T.pelaMetade(c)) return false; c.erro(t("form.data-metade")); return true; };
  // Pergunta de duas respostas dentro do formulário. o: { onde, id, texto, sim: [id, rótulo], nao: [id, rótulo], aoResponder(sim) }.
  T.perguntar = function (o) {
    function botao(par, classe, v) { return el("button", { type: "button", classe: classe, id: par[0], texto: par[1], onclick: function () { q.remove(); o.aoResponder(v); } }); }
    var sim = botao(o.sim, "btn primario sm", true), q = el("div", { classe: "banner warn", id: o.id, role: "alert" }, el("p", { texto: o.texto }), el("div", { classe: "acoes" }, sim, botao(o.nao, "btn sm", false)));
    o.onde.appendChild(q); q.scrollIntoView({ block: "center" }); sim.focus({ preventScroll: true });
  };
  // O rascunho voltou: diz isso na tela, não só ao leitor.
  T.avisarRascunho = function (form) { form.insertBefore(el("p", { classe: "banner ok", id: "rascunho-recuperado", texto: t("rascunho.recuperado") }), form.firstChild); falar(t("rascunho.recuperado")); };
  // O erro da gravação vai para o campo que o motivo cita (o resto, para `padrao`).
  T.campoDoErro = function (f, e, padrao) { var d = (e && e.detalhe) || ""; return f[Object.keys(f).filter(function (k) { return new RegExp("\\b" + k + "\\b").test(d); })[0]] || padrao; };
  T.selo = function (texto, cor) { return el("span", { classe: "selo " + (cor || "accent"), texto: texto }); };
  T.par = function (rotulo, valor) { return valor === undefined || valor === null || valor === "" ? null : el("div", null, el("dt", { texto: rotulo }), el("dd", { texto: valor })); };
  var CANAL = { telefone: "canal.telefone", whatsapp: "canal.whatsapp", email: "canal.email", chat: "canal.chat", presencial: "canal.presencial", site: "canal.site", app: "canal.app", outro: "canal.outro" };
  var TIPO_GARANTIA = { legal: "garantia.tipo.legal", contratual: "garantia.tipo.contratual", estendida: "garantia.tipo.estendida" };
  T.canal = function (c) { return CANAL[c] ? t(CANAL[c]) : ""; };
  T.tipoGarantia = function (tipo) { return TIPO_GARANTIA[tipo] ? t(TIPO_GARANTIA[tipo]) : ""; };
  T.baixarTexto = function (nome, texto, tipo) { return raiz.AppMolde.entregar(new raiz.Blob([texto], { type: tipo + ";charset=utf-8" }), nome); };   // web: download; Android: folha de compartilhar (src/arquivo-nativo.js)
  T.botaoAgenda = function (ev, rotuloExtra) {
    if (ev.data < hoje()) return null;   // o dia já passou: não há o que pôr na agenda
    var b = el("button", { type: "button", classe: "btn sm", texto: t("agenda.botao"), "aria-label": t("agenda.botao") + (rotuloExtra ? ": " + rotuloExtra : ""), "data-acao": "agenda" });
    b.addEventListener("click", function () {
      b.disabled = true;
      raiz.AppMolde.carregar(["src/ics.js"]).then(function (ok) {
        if (!ok) { b.disabled = false; return; }
        var feito;
        try { feito = T.baixarTexto(raiz.Ics.nomeDoArquivo(ev.tipo, ev.data), raiz.Ics.evento({ id: ev.id, titulo: ev.titulo, descricao: ev.descricao, data: ev.data, antes: ev.antes, agora: Date.now() }), "text/calendar"); }
        catch (e) { feito = Promise.reject(e); }
        feito.then(function (fim) {
          if (fim === "cancelado") return;
          var m = t(raiz.AppMolde.nativo ? "nativo.agenda" : "agenda.baixado"); raiz.AvisoPerto.avisar(b, m); falar(m);
        }, function (e) { raiz.AvisoPerto.avisar(b, raiz.AppMolde.nativo && e && e.message ? e.message : t("agenda.erro"), { tipo: "erro" }); }).then(function () { b.disabled = false; });
      });
    });
    return b;
  };
  T.agendaDoChamado = function (c) {
    return { tipo: "chamado", id: c.id, data: c.prazo, titulo: c.empresa ? t("agenda.chamado.titulo", { empresa: c.empresa }) : t("agenda.chamado.titulo-sem"),
      descricao: (c.protocolo ? t("agenda.chamado.protocolo", { protocolo: c.protocolo }) : t("agenda.chamado.sem-protocolo")) + " " + t("agenda.chamado.corpo") + (c.orientacao ? " " + t("agenda.chamado.orientacao", { texto: c.orientacao }) : "") };
  };
  // Lembrete antes do fim: 30 dias, ou 7, ou 1; o primeiro que ainda não passou. No último dia o evento é o próprio lembrete.
  T.agendaDaGarantia = function (item, g) {
    var tipo = T.tipoGarantia(g.tipo), faltam = raiz.Prazos.diasEntreDatas(hoje(), g.fim);
    return { tipo: "garantia", antes: [30, 7, 1].filter(function (n) { return n < faltam; })[0], id: item.id + "-" + (g.id || g.tipo), data: g.fim, titulo: t("agenda.garantia.titulo", { tipo: tipo, item: item.texto }),
      descricao: t("agenda.garantia.corpo", { tipo: tipo, item: item.texto }) + (g.quem ? " " + t("agenda.garantia.quem", { quem: g.quem }) : "") };
  };

  // Dossiê em PDF (src/dossie.js, peça sob demanda): só o plano pago abre; no grátis o botão mostra o convite, sem preço. `escopo` é uma função (a lista pode mudar).
  T.botaoDossie = function (escopo, rotulo) {
    var b = el("button", { type: "button", classe: "btn", "data-acao": "dossie", texto: t(rotulo) });
    b.addEventListener("click", function () {
      if (plano() !== "pago") { raiz.AvisoPerto.avisar(b, t("dossie.convite")); falar(t("dossie.convite")); return; }
      raiz.AppMolde.carregar(["src/idiomas/sob-demanda/dossie.js", "src/dossie.js"]).then(function (ok) { if (ok) raiz.Dossie.abrir(b, escopo()); });
    });
    return b;
  };
  T.limiteDoPlano = function () { return raiz.Dados.situacao(plano()); };

  // ---------- decisões vistas (vão no backup: src/app.js, `gerar`) ----------
  const CHAVE_VISTAS = "prazos-facil:decisoes-vistas";   // texto-tecnico: chave do aparelho (docs/guardado-no-aparelho.json); apaga com "Apagar tudo"
  function lerVistas() { try { var v = JSON.parse(raiz.localStorage.getItem(CHAVE_VISTAS)); return Array.isArray(v) ? v.filter(function (x) { return typeof x === "string"; }) : []; } catch (e) { return []; } }
  function gravarVistas(l) { try { raiz.localStorage.setItem(CHAVE_VISTAS, JSON.stringify(l)); return true; } catch (e) { return false; } }
  T.vistas = { ler: lerVistas, prazo: function (c) { return lerVistas().indexOf(["prazo", c.id, c.prazo].join(":")) !== -1; }, marcar: function (k) { var l = lerVistas(); if (l.indexOf(k) === -1) l.push(k); return gravarVistas(l); }, tirar: function (k) { return gravarVistas(lerVistas().filter(function (x) { return x !== k; })); } };

  // ---------- Início ----------
  function dadosTodos() { return Promise.all([raiz.Dados.listarItens(), raiz.Dados.listarGarantias(), raiz.Dados.listarChamados()]).then(function (r) { return { itens: r[0], garantias: r[1], chamados: r[2] }; }); }
  T.dadosTodos = dadosTodos;

  function cartaoDecisao(d, dados, linha) {   // linha: uma garantia dentro do cartão do item (sem caixa própria e sem "Abrir")
    var chamado = d.chamadoId !== undefined ? dados.chamados.filter(function (c) { return c.id === d.chamadoId; })[0] : null;
    var item = dados.itens.filter(function (i) { return i.id === (chamado ? chamado.itemId : d.itemId); })[0];
    var sub = chamado ? [chamado.empresa, item && item.texto].filter(Boolean).join(" · ") : "";
    var hoje0 = hoje(), atrasado = d.data < hoje0;
    var abrir = el("a", { classe: "btn sm", href: chamado ? "#/chamado/" + encodeURIComponent(chamado.id) : "#/item/" + encodeURIComponent(d.itemId), texto: chamado ? t("decisao.abrir-chamado") : t("decisao.abrir-item"), "aria-label": (chamado ? t("decisao.abrir-chamado") : t("decisao.abrir-item")) + ": " + (sub || (item ? item.texto : "")) });   // link-ok: rota do app com id do banco codificado
    var visto = el("button", { type: "button", classe: "btn sm", "data-acao": "resolvi", texto: t("decisao.resolvi"), "aria-label": t("decisao.resolvi") + ": " + d.texto });
    var ag = chamado ? T.agendaDoChamado(chamado) : null;
    var garantia = !chamado && item ? (raiz.Prazos.garantiasDoItem(raiz.Prazos.paraCalculo(item, dados.garantias)).filter(function (g) { return d.garantiaId ? g.id === d.garantiaId : g.tipo === d.garantia && g.fim === d.data; })[0]) : null;
    var botaoAgenda = chamado ? T.botaoAgenda(ag, sub) : garantia ? T.botaoAgenda(T.agendaDaGarantia(item, garantia), item.texto) : null;
    var li = el("li", { classe: linha ? "item" : "item v-cartao", "data-decisao": d.chave },
      el("p", { classe: linha ? "item-texto" : "cartao-titulo", texto: linha ? t(d.venceuOntem ? "decisao.garantia-linha-ontem" : "decisao.garantia-linha", { tipo: T.tipoGarantia(d.garantia), data: dataTela(d.data) }) : d.texto }),
      sub ? el("p", { classe: "dica", texto: sub }) : null,
      el("div", { classe: "horario-selos" }, T.selo(d.tipo === "prazo" ? t("decisao.selo-prazo") : t("decisao.selo-garantia"), d.tipo === "prazo" ? "warn" : "accent"), atrasado ? T.selo(t("decisao.selo-passou"), "bad") : d.data === hoje0 ? T.selo(t("decisao.selo-hoje"), "warn") : null),
      el("div", { classe: "acoes" }, linha ? null : abrir, botaoAgenda, visto));
    visto.addEventListener("click", function () {
      if (!T.vistas.marcar(d.chave)) { raiz.AvisoPerto.avisar(visto, t("decisao.erro-guardar"), { tipo: "erro" }); return; }
      T.avisar(t("decisao.marcada"), { desfazer: function () { T.vistas.tirar(d.chave); return t("decisao.desmarcada"); }, depois: T.atual && T.atual.refazer });
      Promise.resolve(T.atual && T.atual.refazer && T.atual.refazer()).then(function () {   // o foco só depois de a tela se refazer: antes, o botão focado sumiria com a lista velha
        var prox = $("tela").querySelector('[data-acao="resolvi"]') || $("registrar-chamado");
        if (prox) prox.focus({ preventScroll: true });
      });
    });
    return li;
  }

  // Várias garantias do mesmo item acabando juntas: um cartão só, com a data de cada uma e o "Já resolvi" de cada uma.
  function cartaoGrupo(ds, dados) {
    var item = dados.itens.filter(function (i) { return i.id === ds[0].itemId; })[0], nome = item ? item.texto : t("garantia.item-sem-nome"), ontem = ds.every(function (d) { return d.venceuOntem; });   // todas venceram ontem: nada a testar
    return el("li", { classe: "item v-cartao", "data-grupo": ds[0].itemId },
      el("p", { classe: "cartao-titulo", texto: t(item && item.tipo === "servico" ? (ontem ? "decisao.grupo-servico-ontem" : "decisao.grupo-servico") : (ontem ? "decisao.grupo-ontem" : "decisao.grupo"), { item: nome }) }),
      el("ul", { classe: "lista" }, ds.map(function (d) { return cartaoDecisao(d, dados, true); })),
      el("div", { classe: "acoes" }, el("a", { classe: "btn sm", href: "#/item/" + encodeURIComponent(ds[0].itemId), texto: t("decisao.abrir-item"), "aria-label": t("decisao.abrir-item") + ": " + nome })));   // link-ok: rota do app com id do banco codificado
  }

  function montarInicio() {
    var raizTela = el("div"), cont = el("div");
    var ctx = { refazer: null };
    function pintar() {
      return dadosTodos().then(function (dados) {
        var vistas = T.vistas.ler();
        var decisoes = raiz.Prazos.decisoesDosRegistros(dados.itens, dados.garantias, dados.chamados, hoje()).filter(function (d) { return vistas.indexOf(d.chave) === -1; });
        var vazio = dados.itens.length === 0 && dados.chamados.length === 0;
        cont.textContent = "";
        if (vazio) {
          cont.appendChild(el("section", { classe: "card", "aria-labelledby": "t-vazio" }, el("h2", { id: "t-vazio", texto: t("inicio.vazio.titulo") }), el("p", { texto: t("inicio.vazio.texto") }),
            el("div", { classe: "acoes" }, el("a", { classe: "btn primario grande", id: "registrar-chamado", href: "#/chamado/novo", texto: t("inicio.primeiro") }))));
          return;
        }
        cont.appendChild(el("div", { classe: "acoes" }, el("a", { classe: "btn primario grande", id: "registrar-chamado", href: "#/chamado/novo", texto: t("inicio.registrar") })));
        var sec = el("section", { classe: "card", "aria-labelledby": "t-decisoes" }, el("h2", { id: "t-decisoes", texto: t("inicio.decisoes") }));
        if (decisoes.length === 0) sec.appendChild(el("p", { classe: "vazio", id: "sem-decisoes", texto: t("inicio.sem-decisoes") }));
        else {
          var grupos = {};
          decisoes.forEach(function (d) { if (d.tipo === "garantia") (grupos[d.itemId] = grupos[d.itemId] || []).push(d); });
          sec.appendChild(el("ul", { classe: "lista", id: "lista-decisoes" }, decisoes.map(function (d) {
            var g = d.tipo === "garantia" && grupos[d.itemId];
            return !g || g.length < 2 ? cartaoDecisao(d, dados) : g.feito ? null : (g.feito = true, cartaoGrupo(g, dados));
          }).filter(Boolean)));
        }
        cont.appendChild(sec);
      });
    }
    ctx.refazer = pintar;
    raizTela.appendChild(cont);
    var solta = T.aoMudar(pintar);
    return pintar().then(function () { return { titulo: "inicio.titulo", nav: "inicio", no: raizTela, refazer: pintar, destruir: solta }; });
  }

  // ---------- Mais, Plano, Ajuda, Meus dados ----------
  function menuLinha(href, titulo, dica) { return raiz.ItemMenu.montar({ href: href, titulo: titulo, dica: dica }); }   // link-ok: só rotas fixas do app (#/mais, #/backup...)
  function montarMais() {
    var ul = el("ul", { classe: "menu-lista" }, menuLinha("#/plano", t("mais.plano"), t("mais.plano-dica")), menuLinha("#/backup", t("mais.backup"), t("mais.backup-dica")), menuLinha("#/meus-dados", t("mais.dados"), t("mais.dados-dica")), menuLinha("#/ajuda", t("mais.ajuda"), t("mais.ajuda-dica")));
    return { titulo: "mais.titulo", nav: "mais", mostrar: ["sec-aparencia"], no: el("section", { classe: "card", "aria-labelledby": "t-menu" }, el("h2", { id: "t-menu", texto: t("mais.menu") }), ul) };
  }
  function montarBackup() { return { titulo: "backup.titulo", nav: "mais", mostrar: ["sec-backup", "sec-aparelho"], no: null }; }

  function montarPlano() {
    var cont = el("div");
    if (raiz.TelaPlano) raiz.TelaPlano.esquecer();   // a frase da visita anterior (erro, "Conferindo...") não volta
    function pintar() {
      return T.limiteDoPlano().then(function (s) {
        var pago = plano() === "pago";
        cont.textContent = "";
        cont.appendChild(raiz.Resumo.montar({ id: "plano-itens", titulo: t("plano.itens-titulo"), valor: { numero: s.itens }, detalhe: pago ? t("plano.itens-pago") : t("plano.itens-gratis", { max: s.limite }) }).elemento);
        cont.appendChild(el("section", { classe: "card", "aria-labelledby": "t-plano-atual" }, el("h2", { id: "t-plano-atual", texto: pago ? t("plano.pago") : t("plano.gratis") }),
          el("p", { texto: t("plano.chamados-livres") }), el("p", { texto: pago ? t("plano.pago-texto") : t("plano.gratis-texto", { max: s.limite }) })));
        if (!pago) cont.appendChild(el("section", { classe: "card", "aria-labelledby": "t-plano-pago" }, el("h2", { id: "t-plano-pago", texto: t("plano.pago") }), el("p", { texto: t("plano.pago-oferta") }),
          el("ul", { classe: "passos-instalar" }, ["plano.pago-1", "plano.pago-2"].map(function (k) { return el("li", { texto: t(k) }); })), el("p", { classe: "dica", id: "plano-drive", texto: t("plano.drive-futuro") }), raiz.TelaPlano ? null : el("p", { classe: "dica", id: "plano-sem-preco", texto: t("plano.sem-preco") })));
        if (raiz.TelaPlano) cont.appendChild(raiz.TelaPlano.montar());
      });
    }
    var solta = T.aoMudar(pintar);
    return pintar().then(function () { return { titulo: "plano.titulo", nav: "mais", no: cont, refazer: pintar, destruir: solta }; });
  }

  function montarAjuda() {
    var no = el("div"), contato = el("section", { classe: "card", "aria-labelledby": "t-aj-contato" }, el("h2", { id: "t-aj-contato", texto: t("ajuda.contato") }), el("p", null, t("ajuda.contato-texto") + " ", el("a", { href: "mailto:contato.prazosfacil@gruposolufacil.com.br", texto: "contato.prazosfacil@gruposolufacil.com.br" })));
    return raiz.AppMolde.carregar(["src/idiomas/sob-demanda/ajuda.js", "src/ajuda.js"]).then(function (ok) {   // peça sob demanda: se falhar, o aviso já foi dado e o contato continua na tela
      if (ok) no.appendChild(raiz.Ajuda.montar());
      no.appendChild(contato);
      return { titulo: "ajuda.titulo", nav: "mais", no: no };
    });
  }

  function montarDados() {
    var no = el("div"), assinatura = null;
    function contar() {
      return raiz.Armazenamento.contarTudo().then(function (c) {
        resumo.textContent = c.total === 0 ? t("dados.nada") : t("dados.resumo", { itens: t("itens.contagem", { n: c.itens }), garantias: t("garantias.contagem", { n: c.garantias }), chamados: t("chamados.contagem", { n: c.chamados }), comprovantes: t("comprovantes.contagem", { n: c.comprovantes }) });
        apagar.disabled = c.total === 0;
      });
    }
    var resumo = el("p", { id: "dados-resumo", role: "status" }), apagar = el("button", { type: "button", classe: "btn perigo", id: "btn-apagar-tudo", texto: t("dados.apagar-tudo") });
    var exportar = el("button", { type: "button", classe: "btn", id: "btn-exportar-dados", texto: t("dados.baixar"), onclick: function () { raiz.AppMolde.exportar(); } });
    var acoes = el("div", { classe: "acoes" }, exportar, apagar);
    no.appendChild(el("section", { classe: "card", "aria-labelledby": "t-dados" }, el("h2", { id: "t-dados", texto: t("dados.titulo") }), el("p", { texto: t("dados.onde") }), el("p", { texto: t("dados.drive") }), resumo, acoes,
      el("p", { classe: "dica", texto: t("dados.baixar-dica") }), el("p", { classe: "dica", texto: t("dados.apagar-item") }), el("p", { classe: "dica", texto: t("dados.aviso-apagar") }),
      el("ul", { classe: "menu-lista" }, raiz.ItemMenu.montar({ href: "./docs/juridico/politica-de-privacidade.html", titulo: t("dados.politica") }))));   // link-ok: rota fixa do app
    raiz.Apagar.ligar({
      botao: apagar, local: acoes, exigir: t("apagar.palavra"), exportar: function () { raiz.AppMolde.exportar(); },
      descrever: function () {
        return raiz.Dados.assinatura().then(function (a) {
          assinatura = a;
          return raiz.Armazenamento.contarTudo().then(function (c) {
            if (c.total === 0) throw new Error(t("itens.nada-apagar"));
            return t("dados.descricao-apagar", { itens: t("itens.contagem", { n: c.itens }), garantias: t("garantias.contagem", { n: c.garantias }), chamados: t("chamados.contagem", { n: c.chamados }), comprovantes: t("comprovantes.contagem", { n: c.comprovantes }) });
          });
        });
      },
      apagar: function () { return raiz.Dados.apagarTudo(assinatura); },
      aoApagar: function (n) {
        var pago = plano() === "pago";
        try {
          raiz.localStorage.removeItem(CHAVE_VISTAS); raiz.localStorage.removeItem("prazos-facil:plano"); raiz.localStorage.removeItem("prazos-facil:drive:ultimo");
          Object.keys(raiz.localStorage).forEach(function (k) { if (/^prazos-facil:(rascunho|backup):/.test(k)) raiz.localStorage.removeItem(k); });   // texto-tecnico: chaves do aparelho (docs/guardado-no-aparelho.json)
        } catch (e) { /* sem armazenamento: nada a apagar */ }
        raiz.document.dispatchEvent(new raiz.CustomEvent("dados-mudaram")); T.avisar(t("dados.apagado", { registros: t("registros.contagem", { n: n }) })); contar();
        // Assinante sem internet: a Play só confirma de novo quando houver conexão. Diz isso em vez de cair calado no grátis.
        if (raiz.Plano && raiz.Plano.conferir) raiz.Plano.conferir().then(function (r) { if (pago && !(r && r.ok)) T.avisar(t("dados.apagado", { registros: t("registros.contagem", { n: n }) }) + " " + t("dados.apagado-plano")); });
      }
    });
    return contar().then(function () { return { titulo: "dados.titulo-tela", nav: "mais", no: no }; });
  }

  // ---------- início ----------
  T.iniciar = function () {
    T.registrar(/^#\/?$/, "inicio", montarInicio);
    T.registrar(/^#\/mais$/, "mais", montarMais);
    T.registrar(/^#\/backup$/, "backup", montarBackup);
    T.registrar(/^#\/plano$/, "plano", montarPlano);
    T.registrar(/^#\/ajuda$/, "ajuda", montarAjuda);
    T.registrar(/^#\/meus-dados$/, "dados", montarDados);
    T.depois.forEach(function (f) { f(T); });
    raiz.addEventListener("hashchange", desenhar);
    desenhar();
  };
  T.aoIniciar = function (f) { T.depois.push(f); };
  T.util = { plano: plano, hoje: hoje, dataTela: dataTela, dataDoInstante: dataDoInstante, norm: norm, falar: falar };
  return T;
});
