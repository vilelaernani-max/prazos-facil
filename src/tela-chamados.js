// Telas de chamado (T-4): linha do tempo com busca, formulário de novo chamado e edição, prazo prometido (data ou dias úteis) e comprovantes do chamado.
// Peça sob demanda, carregada com src/telas.js. Chamado nunca é limitado (CA-10); sem item ele fica avulso (CA-1) e se liga depois (CA-8).
(function (raiz) {
  var t = raiz.Idioma.t, el = raiz.Dom.el, doc = raiz.document, $ = function (id) { return doc.getElementById(id); };
  var T = raiz.Telas, U = T.util;
  var A = raiz.Armazenamento;

  // ---------- cartão do chamado ----------
  function cartao(c, itensPorId, hoje) {
    var item = c.itemId ? itensPorId[c.itemId] : null, sit = c.prazo ? raiz.Prazos.situacao(c.prazo, hoje) : null;
    var dl = el("dl", { classe: "cartao-campos" }, T.par(t("chamado.quando"), raiz.Formatos.dataHora(new Date(c.instante))), T.par(t("chamado.canal"), T.canal(c.canal)), T.par(t("chamado.com"), c.com), T.par(t("chamado.prazo"), c.prazo ? U.dataTela(c.prazo) : ""));
    return el("li", { classe: "item v-cartao", "data-chamado": c.id },
      el("div", { classe: "cartao-topo" }, el("p", { classe: "cartao-titulo", texto: c.empresa || t("chamado.sem-empresa") }), c.protocolo ? el("p", { classe: "cartao-num cartao-quebra", texto: c.protocolo }) : null),
      el("div", { classe: "horario-selos" }, item ? T.selo(item.texto, "ok") : T.selo(t("chamado.avulso"), "accent"), sit && T.vistas.prazo(c) ? T.selo(t("chamado.resolvido"), "ok") : sit && sit.estado === "vencido" ? T.selo(t("chamado.prazo-passou"), "bad") : null),
      dl, el("p", { classe: "chamado-disse", texto: c.disse }),
      el("div", { classe: "acoes" }, el("a", { classe: "btn sm", href: "#/chamado/" + encodeURIComponent(c.id), texto: t("chamado.abrir"), "aria-label": t("chamado.abrir") + ": " + (c.empresa || t("chamado.sem-empresa")) + (c.protocolo ? " " + c.protocolo : "") }), c.prazo ? T.botaoAgenda(T.agendaDoChamado(c), c.empresa || c.protocolo || "") : null));   // link-ok: rota do app com id do banco codificado
  }
  T.cartaoChamado = cartao;

  function textoBusca(c, item) { return U.norm([c.empresa, c.protocolo, c.com, c.disse, c.orientacao, item && item.texto, T.canal(c.canal)].join(" ")); }

  // ---------- Chamados: linha do tempo e busca ----------
  function montarLista() {
    var no = el("div"), busca = T.campo({ nome: "busca", rotulo: t("chamados.buscar"), tipo: "search", auto: "livre", atributos: { enterkeyhint: "search", autocapitalize: "off" } });
    var visiveis = [], contagem = el("p", { classe: "dica", id: "chamados-contagem", role: "status" }), ul = el("ul", { classe: "lista", id: "lista-chamados" }), todos = [], itens = {};
    function pintar() {
      var q = U.norm(busca.ctl.value).trim().split(/\s+/).filter(Boolean);
      var achados = todos.filter(function (c) { var tx = textoBusca(c, itens[c.itemId]); return q.every(function (p) { return tx.indexOf(p) !== -1; }); });
      ul.textContent = ""; visiveis = achados.map(function (c) { return c.id; });
      var h = U.hoje();
      achados.forEach(function (c) { ul.appendChild(cartao(c, itens, h)); });
      contagem.textContent = todos.length === 0 ? t("chamados.vazio") : q.length ? t("chamados.achados", { n: achados.length }) : t("chamados.contagem", { n: todos.length });
    }
    function carregar() { return Promise.all([raiz.Dados.listarChamados(), raiz.Dados.listarItens()]).then(function (r) { todos = r[0]; itens = {}; r[1].forEach(function (i) { itens[i.id] = i; }); pintar(); }); }
    busca.ctl.addEventListener("input", pintar);
    no.appendChild(el("div", { classe: "acoes" }, el("a", { classe: "btn primario grande", id: "registrar-chamado", href: "#/chamado/novo", texto: t("inicio.registrar") })));
    no.appendChild(el("section", { classe: "card", "aria-labelledby": "t-linha" }, el("h2", { id: "t-linha", texto: t("chamados.linha") }), busca.no, contagem, ul, el("div", { classe: "acoes" }, T.botaoDossie(function () { return { chamados: visiveis }; }, "dossie.botao-chamados"))));
    var solta = T.aoMudar(carregar);
    return carregar().then(function () { return { titulo: "chamados.titulo", nav: "chamados", no: no, refazer: carregar, destruir: solta }; });
  }

  // ---------- prazo prometido (CA-3) ----------
  function lerPrazo(modo, dataTxt, diasTxt, base) {
    if (modo === "nenhum") return { valor: null };
    if (modo === "data") {
      if (!dataTxt) return { erro: t("prazo.erro.sem-data"), campo: "data" };
      var d = raiz.Prazos.prazoPrometido(base, { data: dataTxt });
      if (d === null || !A.dataOk(d)) return { erro: t("prazo.erro.data", { base: U.dataTela(base) }), campo: "data" };
      return { valor: d };
    }
    var n = /^\d{1,4}$/.test(String(diasTxt).trim()) ? +diasTxt : NaN;
    var u = isNaN(n) || n < 1 ? null : raiz.Prazos.prazoPrometido(base, { diasUteis: n });
    if (u === null || !A.dataOk(u)) return { erro: t("prazo.erro.dias"), campo: "dias" };
    return { valor: u, dias: n };
  }
  T.lerPrazo = lerPrazo;

  // "Quando foi o contato" (datetime-local, hora local): em branco vale o agora (ou o instante já gravado, ao editar); preenchido vale como instante E como base do prazo em dias úteis.
  function doCampo(txt, agora) {
    var m = /^(\d{4}-\d\d-\d\d)T(\d\d):(\d\d)$/.exec(txt);
    if (!m || !A.dataOk(m[1]) || +m[2] > 23 || +m[3] > 59) return null;
    var ms = new Date(+m[1].slice(0, 4), +m[1].slice(5, 7) - 1, +m[1].slice(8), +m[2], +m[3]).getTime();
    return ms > agora + 60000 ? null : ms;
  }
  function paraCampo(ms) { var d = new Date(ms), x = function (n) { return (n < 10 ? "0" : "") + n; }; return raiz.Datas.hojeLocal(d) + "T" + x(d.getHours()) + ":" + x(d.getMinutes()); }

  // ---------- formulário ----------
  function montarForm(params, rota) {
    var id = rota === "novo" ? null : params[0], itemInicial = rota === "novo" ? params[0] : null;
    return Promise.all([id ? raiz.Dados.listarChamados().then(function (l) { return l.filter(function (c) { return c.id === id; })[0] || null; }) : Promise.resolve(null), raiz.Dados.listarItens()]).then(function (r) {
      var reg = r[0], itens = r[1];
      if (id && !reg) throw new Error(t("chamado.nao-achei"));
      return construir(reg, itens, itemInicial);
    });
  }

  function construir(reg, itens, itemInicial) {
    var novo = !reg, esperado = reg, destruidos = [];
    var form = el("form", { id: "form-chamado", novalidate: "" }), no = el("div");
    var f = {
      empresa: T.campo({ nome: "empresa", rotulo: t("chamado.empresa"), auto: "nome", valor: reg && reg.empresa }),
      protocolo: T.campo({ nome: "protocolo", rotulo: t("chamado.protocolo"), auto: "codigo", valor: reg && reg.protocolo }),
      disse: T.campo({ nome: "disse", rotulo: t("chamado.disse"), tag: "textarea", obrigatorio: true, linhas: 4, valor: reg && reg.disse, dica: t("chamado.disse-dica") }),
      canal: T.campo({ nome: "canal", rotulo: t("chamado.canal"), tag: "select", valor: reg && reg.canal, opcoes: [["", t("chamado.canal-nenhum")]].concat(A.CANAIS.map(function (c) { return [c, T.canal(c)]; })) }),
      com: T.campo({ nome: "com", rotulo: t("chamado.com"), auto: "nome", valor: reg && reg.com }),
      orientacao: T.campo({ nome: "orientacao", rotulo: t("chamado.orientacao"), tag: "textarea", linhas: 3, valor: reg && reg.orientacao }),
      itemId: T.campo({ nome: "itemId", rotulo: t("chamado.item"), tag: "select", valor: (reg && reg.itemId) || itemInicial || "", opcoes: [["", t("chamado.item-nenhum")]].concat(itens.map(function (i) { return [i.id, i.texto]; })) }),
      contato: T.campo({ nome: "contato", rotulo: t("chamado.contato"), tipo: "datetime-local", auto: "codigo", valor: reg && paraCampo(reg.instante), dica: t(novo ? "chamado.contato-dica" : "chamado.contato-dica-editar") }),
      modo: T.campo({ nome: "modo", rotulo: t("prazo.como"), tag: "select", valor: reg && reg.prazo ? "data" : "nenhum", opcoes: [["nenhum", t("prazo.nenhum")], ["data", t("prazo.data")], ["dias", t("prazo.dias")]] }),
      data: T.campo({ nome: "data", rotulo: t("prazo.rotulo-data"), tipo: "date", auto: "codigo", valor: reg && reg.prazo, atributos: { min: A.MIN_DATA, max: A.MAX_DATA } }),
      dias: T.campo({ nome: "dias", rotulo: t("prazo.rotulo-dias"), tipo: "text", auto: "codigo", atributos: { inputmode: "numeric" }, dica: t("prazo.dias-dica") })
    };
    var previa = el("p", { classe: "banner ok", id: "prazo-previa", role: "status", hidden: true });
    function modo() { return f.modo.ctl.value; }
    // O instante do contato e a base do prazo saem do mesmo valor (um só `agora` por leitura): formulário aberto antes da meia-noite não desencontra os dois.
    function contato(agora) {
      var txt = f.contato.ctl.value.trim();
      if (T.pelaMetade(f.contato)) return { erro: t("form.data-metade") };
      if (!txt) return { ms: novo ? agora : reg.instante };
      if (reg && txt === paraCampo(reg.instante)) return { ms: reg.instante };
      var ms = doCampo(txt, agora);
      return ms === null ? { erro: t("chamado.erro.contato") } : { ms: ms };
    }
    function atualizarPrazo() {
      var m = modo();
      f.data.no.hidden = m !== "data"; f.dias.no.hidden = m !== "dias";
      previa.hidden = true; previa.textContent = "";
      if (m === "dias" && f.dias.ctl.value.trim()) {
        var c = contato(Date.now()), p = c.erro ? {} : lerPrazo("dias", "", f.dias.ctl.value, U.dataDoInstante(c.ms));
        previa.className = "banner " + (c.erro ? "warn" : "ok");
        if (c.erro) { previa.textContent = t("chamado.contato") + ": " + c.erro; previa.hidden = false; }   // sem o dia do contato não há de onde contar
        else if (p.valor) { var txt = t(p.dias === 1 ? "prazo.previa-um" : "prazo.previa", { n: p.dias, data: U.dataTela(p.valor) }); previa.textContent = txt; previa.hidden = false; }
      }
    }
    ["modo", "dias", "data", "contato"].forEach(function (k) { f[k].ctl.addEventListener("input", atualizarPrazo); f[k].ctl.addEventListener("change", atualizarPrazo); });
    f.contato.ctl.addEventListener("blur", atualizarPrazo);   // data pela metade não avisa por input nem change
    atualizarPrazo();
    var mais = raiz.Blocos.montar({ id: "chamado-mais", titulo: t("chamado.mais"), contagem: 0, conteudo: el("div", null, f.canal.no, f.com.no, f.orientacao.no, f.itemId.no, f.contato.no, f.modo.no, f.data.no, f.dias.no, previa) });
    var resumoMais = mais.elemento.querySelector("summary"); resumoMais.textContent = t("chamado.mais");
    if (reg && (reg.canal || reg.com || reg.orientacao || reg.prazo || reg.itemId) || itemInicial) mais.elemento.open = true;
    var pergunta = el("div");
    form.appendChild(f.empresa.no); form.appendChild(f.protocolo.no); form.appendChild(f.disse.no); form.appendChild(mais.elemento); form.appendChild(pergunta);
    var recarregar = el("button", { type: "button", classe: "btn sm", id: "recarregar-chamado", texto: t("comum.recarregar"), hidden: true });
    f.disse.no.appendChild(recarregar);
    var titulo = el("h2", { id: "t-form-chamado", texto: novo ? t("chamado.novo") : t("chamado.editar") });
    no.appendChild(el("section", { classe: "card", "aria-labelledby": "t-form-chamado" }, titulo, form));

    function temDetalhe() { return [f.canal, f.com, f.orientacao, f.contato].some(function (c) { return c.ctl.value.trim(); }) || modo() !== "nenhum" || f.itemId.ctl.value !== (itemInicial || ""); }
    // Um rascunho por ponto de partida: o do "Registrar chamado deste item" fica com o item dele e não aparece no chamado de outro.
    var rascunho = raiz.Rascunho.ligar(form, { chave: "chamado-novo" + (itemInicial ? ":" + itemInicial : ""), ativo: function () { return novo; }, soMudado: true, aoRecuperar: function () { T.avisarRascunho(form); atualizarPrazo(); if (temDetalhe()) mais.elemento.open = true; } });
    var guarda = raiz.Guarda.observar(form, { aoSair: function () { if (novo) rascunho.apagar(); } });
    raiz.LimparTexto.limparAoColar(f.disse.ctl);
    var barra = raiz.Barra.montar({ rotulo: t("chamado.salvar"), form: "form-chamado", id: "salvar-chamado", nome: t("form.barra-nome") });
    var avisoLimite = el("p", { classe: "so-leitor", role: "status" }), contador = el("p", { classe: "contador-limite", "aria-hidden": "true", hidden: true });
    var lim = raiz.Limite.ligarLimite({ campo: f.disse.ctl, contador: contador, aviso: avisoLimite, salvar: barra.botao, max: A.MAX.disse, umaLinha: false });
    f.disse.no.insertBefore(contador, f.disse.no.querySelector(".dica")); f.disse.no.appendChild(avisoLimite);

    var tamanho = function (campo, max, chave) { if (raiz.LimparTexto.contar(campo.ctl.value, { umaLinha: chave !== "disse" && chave !== "orientacao" }) > max) { campo.erro(t("chamado.erro.longo", { max: max })); return false; } return true; };
    function ler() {
      var v = {}, limpo = function (c, uma) { return raiz.LimparTexto.limparTexto(c.ctl.value, { umaLinha: uma }); };
      v.disse = limpo(f.disse, false);
      if (!v.disse || !raiz.Armazenamento.temGlifo(v.disse)) { f.disse.erro(t("chamado.erro.disse")); return null; }
      if (!tamanho(f.disse, A.MAX.disse, "disse") || !tamanho(f.protocolo, A.MAX.protocolo, "protocolo") || !tamanho(f.empresa, A.MAX.empresa, "empresa") || !tamanho(f.com, A.MAX.com, "com") || !tamanho(f.orientacao, A.MAX.orientacao, "orientacao")) return null;
      var agora = Date.now(), co = contato(agora);
      if (co.erro) { mais.elemento.open = true; f.contato.erro(co.erro); return null; }
      if (modo() === "data" && T.pelaMetade(f.data)) { mais.elemento.open = true; T.recusarMetade(f.data); return null; }
      var p = lerPrazo(modo(), f.data.ctl.value, f.dias.ctl.value, U.dataDoInstante(co.ms));
      if (p.erro) { mais.elemento.open = true; f[p.campo].erro(p.erro); return null; }
      v.empresa = limpo(f.empresa, true); v.protocolo = limpo(f.protocolo, true); v.com = limpo(f.com, true); v.orientacao = limpo(f.orientacao, false);
      v.canal = f.canal.ctl.value || null; v.prazo = p.valor; v.instante = co.ms; v.itemId = f.itemId.ctl.value || null;
      return v;
    }
    // Corrigiu o dia do contato e deixou o prazo como estava: se ele caía certinho em N dias úteis do dia antigo, pergunta se a conta acompanha.
    var respondida = "";
    function perguntarPrazo() {
      var co = contato(Date.now());
      if (novo || !reg.prazo || co.erro || modo() !== "data" || f.data.ctl.value !== reg.prazo) return false;
      var antes = U.dataDoInstante(reg.instante), depois = U.dataDoInstante(co.ms), n = antes === depois ? null : raiz.Prazos.uteisEntre(antes, reg.prazo), certo = n && raiz.Prazos.diasUteisA(depois, n);
      if (!certo || certo === reg.prazo) return false;
      var texto = t("prazo.pergunta", { antes: U.dataTela(antes), depois: U.dataTela(depois), n: n, prazo: U.dataTela(reg.prazo), novo: U.dataTela(certo) });
      if (respondida === texto) return false;
      T.perguntar({ onde: pergunta, id: "pergunta-prazo", texto: texto, sim: ["prazo-acompanha", t("prazo.pergunta-sim", { data: U.dataTela(certo) })], nao: ["prazo-mantem", t("prazo.pergunta-nao", { data: U.dataTela(reg.prazo) })],
        aoResponder: function (sim) { respondida = texto; if (sim) { f.data.ctl.value = certo; f.data.limpar(); } gravar(); } });
      return true;
    }
    var gravar = raiz.Envio.travar(function () {
      recarregar.hidden = true; pergunta.textContent = "";
      if (perguntarPrazo()) return;
      var v = ler();
      if (!v) return;
      barra.desabilitar(true); barra.botao.setAttribute("aria-busy", "true");
      var ficha = guarda.iniciarGravacao();
      var p = novo ? raiz.Dados.criarChamado(semNulos(v)) : raiz.Dados.editarChamado(reg.id, v, { esperado: esperado });
      return p.then(function (salvo) {
        document.dispatchEvent(new CustomEvent("dados-gravados"));
        var msg = t(novo ? "chamado.salvo" : "chamado.salvo-edicao") + (salvo.prazo ? " " + t("prazo.salvo", { data: U.dataTela(salvo.prazo) }) : "");
        if (guarda.concluirGravacao(ficha)) guarda.limpar();
        rascunho.apagar();
        novo = false; reg = esperado = salvo; titulo.textContent = t("chamado.editar");   // digitou durante a gravação e ficou na tela: salvar de novo edita este, não cria outro
        T.avisar(msg);
        T.ir(v.itemId ? "#/item/" + encodeURIComponent(v.itemId) : "#/chamados");
      }).catch(function (e) {
        T.campoDoErro(f, e, f.disse).erro(e && e.message ? e.message : t("chamado.erro.salvar"));
        if (e && e.mudouEmOutraAba) recarregar.hidden = false;
      }).then(function () { barra.desabilitar(false); barra.botao.removeAttribute("aria-busy"); });
    });
    form.addEventListener("submit", function (ev) { ev.preventDefault(); gravar(); });
    recarregar.addEventListener("click", function () {
      function recarregarTudo() { guarda.limpar(); raiz.location.reload(); }
      if (novo) return recarregarTudo();
      raiz.Dados.listarChamados().then(function (todos) {
        if (todos.some(function (c) { return c.id === reg.id; })) return recarregarTudo();
        novo = true; esperado = null; recarregar.hidden = true; f.disse.limpar();
        titulo.textContent = t("chamado.novo"); T.avisar(t("chamado.apagado-mantido")); f.disse.ctl.focus();
      }, recarregarTudo);
    });

    if (!novo) {
      var extras = el("div");
      if (reg.prazo) extras.appendChild(el("div", { classe: "acoes" }, T.botaoAgenda(T.agendaDoChamado(reg), reg.empresa || reg.protocolo || "")));
      var apagar = el("button", { type: "button", classe: "btn perigo", id: "apagar-chamado", texto: t("chamado.apagar") });
      apagar.addEventListener("click", function () {
        guarda.limpar();
        T.apagarComDesfazer({ texto: t("chamado.apagado"), textoDesfeito: t("chamado.desfeito"), apagar: function () { return raiz.Dados.apagarChamado(reg.id, { esperado: esperado }); } }).then(function (ok) { if (ok) T.ir(reg.itemId ? "#/item/" + encodeURIComponent(reg.itemId) : "#/chamados"); });
      });
      extras.appendChild(el("div", { classe: "acoes" }, apagar));
      no.appendChild(el("section", { classe: "card", "aria-labelledby": "t-comp-ch" }, el("h2", { id: "t-comp-ch", texto: t("comprovantes.titulo") }), T.blocoComprovantes({ chamadoId: reg.id }, destruidos)));
      no.appendChild(el("section", { classe: "card" }, extras));
    } else no.appendChild(el("p", { classe: "dica", texto: t("chamado.anexo-depois") }));

    var focoIni = novo ? f.empresa.ctl : null;
    return { titulo: novo ? "chamado.titulo-novo" : "chamado.titulo-editar", nav: "chamados", no: no, depois: function () { rascunho.recuperar(); if (focoIni && raiz.location.hash !== "") focoIni.focus({ preventScroll: true }); },
      destruir: function () { guarda.destruir(); barra.destruir(); destruidos.forEach(function (d) { d(); }); } };
  }
  function semNulos(v) { var o = {}; Object.keys(v).forEach(function (k) { if (v[k] !== null && v[k] !== "") o[k] = v[k]; }); return o; }

  T.aoIniciar(function (T) {
    T.registrar(/^#\/chamados$/, "chamados", montarLista);
    T.registrar(/^#\/chamado\/novo(?:\/([^/]+))?$/, "chamado-novo", function (p) { return montarForm(p, "novo"); });
    T.registrar(/^#\/chamado\/([^/]+)$/, "chamado", function (p) { return montarForm(p, "editar"); });
  });
  (raiz.PECAS = raiz.PECAS || {})["src/tela-chamados.js"] = "0.1.1";
})(this);
