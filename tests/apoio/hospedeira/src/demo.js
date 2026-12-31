// Tela de demonstração do molde: lista de itens que exercita as peças (barra fixa, guarda de saída, duas abas,
// apagar em dois passos). Apague este arquivo (e a seção "Itens" do index.html) ao criar o app; as peças ficam.
(function () {
  var t = Idioma.t;
  var campo = document.getElementById("item-texto");
  var form = document.getElementById("form-item");
  var erroTexto = document.getElementById("erro-texto");
  var statusItens = document.getElementById("status-itens");
  var lista = document.getElementById("lista-itens");
  var modo = document.getElementById("modo-item");
  var btnNovo = document.getElementById("btn-novo");
  var recarregar = Dom.el("button", { type: "button", classe: "btn sm", id: "recarregar-item", texto: t("comum.recarregar"), hidden: true });   // aparece com o erro de "mudou em outra aba"
  erroTexto.after(recarregar);

  var editando = null; // { id, esperado (o item lido) } do item aberto; null = item novo
  var guarda = Guarda.observar(form);
  var barra = Barra.montar({ rotulo: t("item.salvar"), form: "form-item", id: "salvar-item", nome: t("itens.barra-nome") });
  // Regra 4: o texto de um item novo fica guardado no aparelho e volta depois de recarregar. Regra 60: contador depois de 80% do limite, sem cortar o que foi escrito.
  // Regra 112: texto colado chega limpo (sem invisível, espaço duro nem acento solto).
  var rascunho = Rascunho.ligar(form, { chave: "item-novo", ativo: function () { return editando === null; }, aoRecuperar: function () { dizer(t("rascunho.recuperado")); } });
  LimparTexto.limparAoColar(campo);

  window.AppMolde.barra = barra;

  function dizer(t) { statusItens.textContent = t; }
  var avisoCheio = "";

  // Erro de campo: marca o campo, escreve a mensagem junto dele, traz à vista (entre o topo e a barra) e dá foco.
  function erroNoCampo(msg) {
    campo.setAttribute("aria-invalid", "true");
    erroTexto.textContent = msg;
    campo.scrollIntoView({ block: "center" });
    campo.focus({ preventScroll: true });
  }
  function limparErro() { campo.setAttribute("aria-invalid", "false"); erroTexto.textContent = ""; recarregar.hidden = true; }
  campo.addEventListener("input", limparErro);
  var limite = Limite.ligarLimite({ campo: campo, contador: document.getElementById("contador-limite"), aviso: document.getElementById("aviso-limite"), salvar: barra.botao, max: Armazenamento.MAX_TEXTO });

  document.addEventListener("dados-gravados", renderizar);   // outro escritor (as cobranças) gravou: a lista se refaz, sem fechar a edição
  function gravou() { document.dispatchEvent(new CustomEvent("dados-gravados")); }   // lembrete de backup; não é "dados-mudaram", que fecha a edição
  function novoItem() {
    editando = null;
    campo.value = "";
    limparErro();
    limite.atualizar();
    modo.textContent = t("item.novo");
    btnNovo.hidden = true;
    guarda.limpar();
    rascunho.apagar();
  }

  function manter() { editando = null; modo.textContent = t("item.novo-mantido"); btnNovo.hidden = true; }   // o texto digitado fica como item novo

  function abrirEdicao(id) {
    Armazenamento.lerItem(id).then(function (it) {
      if (!it) {
        var m = editando && editando.id === id;
        if (m) { manter(); limparErro(); }
        dizer(t(m ? "armazenamento.apagado-mantido" : "armazenamento.apagado-outra-aba")); return renderizar();
      }
      editando = { id: it.id, esperado: it };
      campo.value = it.texto;
      limparErro();
      limite.atualizar();
      rascunho.apagar();
      modo.textContent = t("item.editando");
      btnNovo.hidden = false;
      guarda.limpar();
      campo.focus();
    }).catch(function (e) { dizer(e.message); });
  }

  // Regra 5: o segundo toque enquanto grava é ignorado (Envio.travar); o botão mostra "Salvando…" e avisa o leitor de tela.
  var gravar = Envio.travar(function () {
    var texto = Armazenamento.normalizarTexto(campo.value);
    if (!texto && !/[^\s]/.test(campo.value)) { erroNoCampo(t("item.erro.vazio")); return; }
    if (!Armazenamento.temGlifo(texto)) { erroNoCampo(t("item.erro.sem-glifo")); return; }
    if (Limite.contar(texto) > Armazenamento.MAX_TEXTO) { erroNoCampo(t("item.erro.longo", { max: Armazenamento.MAX_TEXTO })); return; }
    barra.desabilitar(true);
    barra.botao.setAttribute("aria-busy", "true");
    barra.rotular(t("item.salvando"));
    dizer(t("item.salvando"));
    limparErro();
    var ficha = guarda.iniciarGravacao();
    var carimboAntes = rascunho.carimbo();   // o rascunho que existia ao começar a gravar
    var entrada = { texto: texto };
    if (editando) entrada.id = editando.id;
    return Armazenamento.salvarItem(entrada, { esperado: editando ? editando.esperado : null }).then(function (salvo) {
      gravou();
      if (guarda.concluirGravacao(ficha)) {
        novoItem();
        AvisoPerto.avisar(barra.botao, t("item.salvo"));   // acessibilidade 74: o "Item salvo." também aparece ao lado do Salvar, à vista de quem usa lupa
        dizer(t("item.salvo"));
      } else {
        // Digitou durante a gravação: o que foi gravado é o texto antigo; o novo ainda não está no banco.
        rascunho.apagar(carimboAntes);   // o rascunho velho (do texto que acabou de ser gravado) sai; o que foi escrito durante a gravação fica
        editando = { id: salvo.id, esperado: salvo };
        modo.textContent = t("item.editando");
        btnNovo.hidden = false;
        AvisoPerto.avisar(barra.botao, t("item.salvo"));
        dizer(t("item.salvo-digitando"));
      }
      // Regra 15: depois da primeira gravação de verdade, pede ao navegador que guarde os dados de vez (uma vez só).
      Persistencia.pedirUmaVez().then(function (ok) {
        if (ok === false) window.AppMolde.mostrar(t("persistencia.negado"));
        window.AppMolde.lerGuardado();
      });
      return renderizar();
    }).catch(function (e) {
      // Erro fica junto do campo, o texto digitado continua aqui e nada foi perdido.
      dizer("");
      erroNoCampo(e && e.message ? e.message : t("item.erro.salvar"));
      if (e && e.mudouEmOutraAba) { recarregar.hidden = false; renderizar(); }
    }).then(function () {
      barra.desabilitar(false);
      barra.botao.removeAttribute("aria-busy");
      barra.rotular(t("item.salvar"));
    });
  });
  form.addEventListener("submit", function (ev) { ev.preventDefault(); gravar(); });

  recarregar.addEventListener("click", function () { if (editando) abrirEdicao(editando.id); else novoItem(); });   // traz a versão guardada; o texto digitado é trocado só agora, por escolha
  btnNovo.addEventListener("click", function () {
    if (Guarda.pedirSaida(novoItem)) return;
    novoItem();
  });

  function linha(it) {
    var li = document.createElement("li");
    li.className = "item";
    li.setAttribute("data-id", it.id);
    var texto = document.createElement("p");
    texto.className = "item-texto";
    texto.textContent = it.texto;
    var acoes = document.createElement("div");
    acoes.className = "acoes";
    var ed = document.createElement("button");
    ed.type = "button"; ed.className = "btn sm"; ed.textContent = t("item.editar");
    ed.addEventListener("click", function () {
      if (Guarda.pedirSaida(function () { abrirEdicao(it.id); })) return;
      abrirEdicao(it.id);
    });
    var ap = document.createElement("button");
    ap.type = "button"; ap.className = "btn sm perigo"; ap.textContent = t("item.apagar");
    acoes.appendChild(ed); acoes.appendChild(ap);
    li.appendChild(texto); li.appendChild(acoes);
    var esperado = null;
    Apagar.ligar({
      botao: ap,
      local: acoes,
      descrever: function () {
        return Armazenamento.lerItem(it.id).then(function (atual) {
          if (!atual) throw new Error(t("item.ja-apagado"));
          esperado = atual;
          return t("item.descricao-apagar", { texto: atual.texto });
        });
      },
      apagar: function () { return Armazenamento.apagarItem(it.id, { esperado: esperado }); },
      aoApagar: function () {
        gravou();
        if (editando && editando.id === it.id) novoItem();
        dizer(t("item.apagado"));
        renderizar();
      },
      exportar: function () { window.AppMolde.exportar(); }
    });
    return li;
  }

  function renderizar() {
    return Armazenamento.listarItens().then(function (itens) {
      lista.textContent = "";
      itens.forEach(function (it) { lista.appendChild(linha(it)); });
      document.getElementById("vazio-itens").hidden = itens.length > 0;
      document.getElementById("btn-apagar-tudo").hidden = itens.length === 0;
      var cheio = itens.length >= Armazenamento.MAX_ITENS * 0.9 ? t("item.quase-cheio", { n: itens.length, max: Armazenamento.MAX_ITENS }) : "";   // avisa antes de o backup recusar, sem apagar o "Item salvo."
      var fala = (statusItens.textContent.replace(avisoCheio, "").trim() + " " + cheio).trim();
      avisoCheio = cheio;
      if (fala !== statusItens.textContent) dizer(fala);
    }).catch(function (e) { dizer(e.message); });
  }

  var assinatura = null;
  Apagar.ligar({
    botao: document.getElementById("btn-apagar-tudo"),
    descrever: function () {
      return Armazenamento.contarTudo().then(function (c) {
        if (c.itens === 0) throw new Error(t("itens.nada-apagar"));
        assinatura = c.assinatura;
        return t("itens.descricao-apagar-tudo", { itens: t("itens.contagem", { n: c.itens }) });
      });
    },
    apagar: function () { return Armazenamento.apagarTudo({ esperado: assinatura }); },
    aoApagar: function (n) { gravou(); novoItem(); dizer(t("itens.tudo-apagado", { itens: t("itens.contagem", { n: n }) })); renderizar(); },
    exportar: function () { window.AppMolde.exportar(); },
    exigir: t("apagar.palavra")
  });

  // Restaurar/apagar tudo mudou o banco. Se há texto digitado e não salvo, ele fica (e a guarda continua valendo);
  // só o item aberto para edição perde o vínculo, porque o `esperado` dele já não vale.
  document.addEventListener("dados-mudaram", function () {
    if (guarda.sujo()) manter(); else novoItem();
    renderizar();
  });
  renderizar().then(function () {
    rascunho.recuperar();
    if (location.hash === "#item-texto") campo.focus(); // atalho do ícone: "Novo item" (manifest.webmanifest)
    document.documentElement.setAttribute("data-pronto", "1");
  });
})();
