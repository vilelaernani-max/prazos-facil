// Telas de item (T-5): lista recolhida por tipo com contagem, cadastro de Compra e Serviço, tela do item (garantia legal calculada, contratual e estendida digitadas, comprovantes, linha do tempo) e o limite de 5 itens do plano grátis.
// Peça sob demanda, carregada com src/telas.js. A foto do comprovante é redesenhada num quadro de até 1600 px: isso reduz o arquivo e tira a localização e os outros dados escondidos (EXIF).
(function (raiz) {
  var t = raiz.Idioma.t, el = raiz.Dom.el, doc = raiz.document;
  var T = raiz.Telas, U = T.util, A = raiz.Armazenamento;
  var LADO_MAX = 1600;

  function todasGarantias(item, garantias) { return raiz.Prazos.garantiasDoItem(raiz.Prazos.paraCalculo(item, garantias)); }
  function tipoNome(g) { return T.tipoGarantia(g.tipo); }
  // Um selo por garantia em vigor (a que acaba primeiro na frente); sem nenhuma, a que ainda vai começar; senão, se faltam dados para calcular a legal, diz isso em vez de "sem garantia".
  function selosDeGarantia(item, garantias, hoje) {
    var todas = todasGarantias(item, garantias), gs = todas.filter(function (g) { return g.fim >= hoje; }).sort(function (a, b) { return a.fim < b.fim ? -1 : a.fim > b.fim ? 1 : 0; });
    var valem = gs.filter(function (g) { return g.inicio <= hoje; }), selos = valem.map(function (g) {
      var s = raiz.Prazos.situacao(g.fim, hoje);
      return T.selo(t("item.garantia-ate", { tipo: tipoNome(g), data: U.dataTela(g.fim) }), s.estado === "perto" || s.estado === "hoje" ? "warn" : "ok");
    });
    if (selos.length) return selos;
    selos = gs.map(function (g) { return T.selo(t("item.garantia-comeca", { tipo: tipoNome(g), data: U.dataTela(g.inicio) }), "accent"); });
    if (!todas.some(function (g) { return g.tipo === "legal"; })) selos.push(T.selo(t("item.garantia-faltam-dados"), "warn"));
    return selos.length ? selos : [T.selo(t("item.sem-garantia"), "accent")];
  }

  // ---------- lista ----------
  function montarLista() {
    var no = el("div"), cont = el("div");
    function pintar() {
      return Promise.all([T.dadosTodos(), T.limiteDoPlano()]).then(function (r) {
        var dados = r[0], s = r[1], hoje = U.hoje();
        cont.textContent = "";
        cont.appendChild(el("div", { classe: "acoes" }, el("a", { classe: "btn primario grande", id: "novo-item", href: "#/item/novo", texto: t("itens.cadastrar") })));
        cont.appendChild(raiz.Resumo.montar({ id: "itens-resumo", titulo: t("plano.itens-titulo"), valor: { numero: s.itens }, detalhe: s.limite === null ? t("plano.itens-pago") : t("plano.itens-gratis", { max: s.limite }) }).elemento);
        if (!s.podeCadastrar) cont.appendChild(avisoLimite(s.limite));
        var ordem = new Intl.Collator(raiz.Idioma.localidade());
        if (!dados.itens.length) { cont.appendChild(el("p", { classe: "vazio", id: "itens-vazio", texto: t("itens.vazio") })); return; }
        [["compra", "itens.compras"], ["servico", "itens.servicos"], ["sem-tipo", "itens.sem-tipo"]].forEach(function (par) {
          var lista = dados.itens.filter(function (i) { return (i.tipo || "sem-tipo") === par[0]; }).sort(function (a, b) { return ordem.compare(a.texto, b.texto); });
          if (par[0] === "sem-tipo" && !lista.length) return;   // só existe em item que veio de backup antigo
          var ul = el("ul", { classe: "lista" }, lista.map(function (i) { return cartaoItem(i, dados, hoje); }));
          var b = raiz.Blocos.montar({ id: "itens-" + par[0], titulo: t(par[1]), contagem: lista.length, conteudo: ul });
          cont.appendChild(b.elemento);
        });
      });
    }
    function cartaoItem(i, dados, hoje) {
      var n = dados.chamados.filter(function (c) { return c.itemId === i.id; }).length;
      return el("li", { classe: "item v-cartao", "data-item": i.id },
        el("div", { classe: "cartao-topo" }, el("p", { classe: "cartao-titulo", texto: i.texto }), i.valor !== undefined ? el("p", { classe: "cartao-num", texto: raiz.Formatos.moeda(i.valor / 100) }) : null),
        el("div", { classe: "horario-selos" }, selosDeGarantia(i, dados.garantias, hoje), n ? T.selo(t("chamados.contagem", { n: n }), "accent") : null),
        i.loja ? el("p", { classe: "dica", texto: i.loja }) : null,
        el("div", { classe: "acoes" }, el("a", { classe: "btn sm", href: "#/item/" + encodeURIComponent(i.id), texto: t("item.abrir"), "aria-label": t("item.abrir") + ": " + i.texto })));   // link-ok: rota do app com id do banco codificado
    }
    no.appendChild(cont);
    var solta = T.aoMudar(pintar);
    return pintar().then(function () { return { titulo: "itens.titulo", nav: "itens", no: no, refazer: pintar, destruir: solta }; });
  }
  function avisoLimite(max, digitou) {   // digitou: apareceu ao salvar, com o formulário preenchido
    return el("div", { classe: "banner warn", id: "aviso-limite-plano", role: "alert" }, el("p", { texto: t(digitou ? "plano.limite-aviso" : "plano.limite-lista", { max: max }) }), el("div", { classe: "acoes" }, el("a", { classe: "btn sm", href: "#/plano", texto: t("plano.ver") })));
  }

  // ---------- comprovantes (item e chamado) ----------
  // Redesenha a imagem num canvas e grava JPEG novo: sai sem EXIF, GPS e miniatura (e menor, até 1600 px). Prova em tests/e2e/telas-prazos.e2e.mjs.
  function FotoSemMetadados(arquivo) {
    return raiz.createImageBitmap(arquivo, { imageOrientation: "from-image" }).then(function (bm) {
      var k = Math.min(1, LADO_MAX / Math.max(bm.width, bm.height)), c = doc.createElement("canvas");
      c.width = Math.max(1, Math.round(bm.width * k)); c.height = Math.max(1, Math.round(bm.height * k));
      var g = c.getContext("2d");
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(bm, 0, 0, c.width, c.height);
      if (bm.close) bm.close();
      return new Promise(function (ok) { c.toBlob(ok, "image/jpeg", 0.82); });
    }).then(function (b) { if (!b) throw new Error("vazio"); return b.arrayBuffer(); }).then(function (buf) { return new Uint8Array(buf); });
  }
  function nomeDoArquivo(nome, ext) {
    var base = raiz.LimparTexto.limparTexto(String(nome || "").replace(/\.[A-Za-z0-9]{1,5}$/, ""), { umaLinha: true });
    base = Array.from(base).slice(0, 90).join("").trim();
    return (base && A.temGlifo(base) ? base : t("comprovantes.nome-padrao")) + ext;
  }
  function tamanhoTexto(b) { return b >= 1048576 ? raiz.Formatos.numero(b / 1048576, { maximumFractionDigits: 1 }) + " MB" : raiz.Formatos.numero(Math.max(1, Math.round(b / 1024))) + " KB"; }

  T.blocoComprovantes = function (dono, destruidos) {
    var no = el("div"), ul = el("ul", { classe: "lista", id: "lista-comprovantes" }), erro = el("p", { classe: "erro", id: "erro-comprovante", role: "alert" }), urls = [];
    var campo = T.campo({ nome: "arquivo", rotulo: t("comprovantes.adicionar"), tipo: "file", dica: t("comprovantes.dica"), atributos: { accept: "image/*,application/pdf", autocomplete: "off" } });
    var vazio = el("p", { classe: "vazio", id: "comprovantes-vazio", texto: t("comprovantes.vazio") });
    var peso = el("p", { classe: "banner warn", id: "aviso-peso-comprovantes", role: "status", hidden: true });
    function avisarPeso() {
      A.pesoComprovantes().then(function (b) { b = raiz.Backup.comSenha(b); peso.hidden = !raiz.Backup.pertoDoTeto(b); peso.textContent = peso.hidden ? "" : t("backup.aviso-grande", { mb: Math.ceil(b / 1048576) }); }, function () { peso.hidden = true; });
    }
    // Web: o link do arquivo guardado (URL de Blob gerada aqui). Android empacotado: o link de Blob não abre; o botão passa o arquivo à folha de compartilhar, onde "Abrir com" e Arquivos estão.
    function abrir(c, url) {
      var rotulo = t("comprovantes.abrir"), aria = rotulo + ": " + c.nome;
      if (!raiz.AppMolde.nativo) return el("a", { classe: "btn sm", href: url, target: "_blank", rel: "noopener", texto: rotulo, "aria-label": aria });   // link-ok: URL de Blob gerada aqui
      var b = el("button", { type: "button", classe: "btn sm", texto: rotulo, "aria-label": aria });
      b.addEventListener("click", function () {
        b.disabled = true;
        raiz.AppMolde.entregar(new raiz.Blob([raiz.Dados.bytesDoComprovante(c)], { type: c.tipo }), c.nome).catch(function (e) { raiz.AvisoPerto.avisar(b, e.message, { tipo: "erro" }); }).then(function () { b.disabled = false; });
      });
      return b;
    }
    function soltar() { urls.forEach(function (u) { raiz.URL.revokeObjectURL(u); }); urls = []; }
    function pintar() {
      return raiz.Dados.listarComprovantes(dono).then(function (lista) {
        soltar(); ul.textContent = ""; vazio.hidden = lista.length > 0;
        lista.sort(function (a, b) { return a.criadoEm - b.criadoEm; }).forEach(function (c) {
          var url = raiz.URL.createObjectURL(new raiz.Blob([raiz.Dados.bytesDoComprovante(c)], { type: c.tipo }));
          urls.push(url);
          var ap = el("button", { type: "button", classe: "btn sm perigo", "data-acao": "apagar-comprovante", texto: t("comprovantes.apagar"), "aria-label": t("comprovantes.apagar") + ": " + c.nome });
          ap.addEventListener("click", function () {
            T.apagarComDesfazer({ texto: t("comprovantes.apagado", { nome: c.nome }), textoDesfeito: t("comprovantes.desfeito"), apagar: function () { return raiz.Dados.apagarComprovante(c.id, { esperado: c }); }, refazer: pintar });
          });
          ul.appendChild(el("li", { classe: "item v-cartao", "data-comprovante": c.id },
            c.tipo === "application/pdf" ? null : el("img", { classe: "miniatura", src: url, alt: t("comprovantes.alt", { nome: c.nome }) }),
            el("p", { classe: "cartao-titulo", texto: c.nome }), el("p", { classe: "dica", texto: (c.tipo === "application/pdf" ? "PDF" : t("comprovantes.foto")) + " · " + tamanhoTexto(c.bytes) }),
            el("div", { classe: "acoes" }, abrir(c, url), ap)));
        });
        avisarPeso();
      });
    }
    campo.ctl.addEventListener("change", function () {
      var arq = campo.ctl.files[0];
      erro.textContent = "";
      if (!arq) return;
      var pdf = arq.type === "application/pdf" || (!arq.type && /\.pdf$/i.test(arq.name)), img = /^image\//.test(arq.type);
      function falhou(msg) { campo.ctl.value = ""; erro.textContent = msg; erro.scrollIntoView({ block: "center" }); }
      if (!pdf && !img) return falhou(t("comprovantes.erro.tipo"));
      if (pdf && arq.size > A.MAX_COMPROVANTE_BYTES) return falhou(t("comprovantes.erro.grande", { max: A.MAX_COMPROVANTE_BYTES / 1048576 }));
      campo.ctl.disabled = true;
      var bytes = pdf ? arq.arrayBuffer().then(function (b) { return new Uint8Array(b); }) : FotoSemMetadados(arq).catch(function () { throw new Error(t("comprovantes.erro.imagem")); });
      bytes.then(function (u8) {
        // Passou do que o backup aceita (50 MB, com folga para o resto dos dados): recusa aqui, com a conta, em vez de deixar para o Exportar.
        return A.pesoComprovantes().then(function (b) {
          if (b + Math.ceil(u8.length / 3) * 4 > raiz.Backup.LIMITE_BYTES - 1048576) throw new Error(t("comprovantes.erro.teto"));
          return raiz.Dados.criarComprovante(Object.assign({ tipo: pdf ? "application/pdf" : "image/jpeg", nome: nomeDoArquivo(arq.name, pdf ? ".pdf" : ".jpg"), conteudo: u8 }, dono));
        });
      }).then(function () { document.dispatchEvent(new CustomEvent("dados-gravados")); T.util.falar(t("comprovantes.salvo")); return pintar(); })
        .catch(function (e) { erro.textContent = (e && e.message) || t("comprovantes.erro.salvar"); })
        .then(function () { campo.ctl.disabled = false; campo.ctl.value = ""; });
    });
    no.appendChild(vazio); no.appendChild(peso); no.appendChild(ul); no.appendChild(campo.no); no.appendChild(erro);
    destruidos.push(soltar);
    pintar();
    return no;
  };

  // ---------- formulário do item ----------
  function montarForm(params, rota) {
    var id = rota === "novo" ? null : params[0];
    return Promise.all([id ? raiz.Dados.lerItem(id) : Promise.resolve(null), T.limiteDoPlano(), raiz.AppMolde.carregar(["src/valor.js"])]).then(function (r) {
      if (id && !r[0]) throw new Error(t("item.nao-achei"));
      if (!r[2]) throw new Error(t("telas.erro-abrir"));
      return construir(r[0], r[1]);
    });
  }
  function construir(reg, situacao) {
    var novo = !reg, esperado = reg, V = raiz.Valor;
    var form = el("form", { id: "form-item", novalidate: "" }), no = el("div");
    var f = {
      tipo: T.campo({ nome: "tipo", rotulo: t("item.tipo"), tag: "select", valor: (reg && reg.tipo) || "compra", opcoes: [["compra", t("item.tipo-compra")], ["servico", t("item.tipo-servico")]] }),
      texto: T.campo({ nome: "texto", rotulo: t("item.nome"), auto: "nome", obrigatorio: true, valor: reg && reg.texto, dica: t("item.nome-dica") }),
      loja: T.campo({ nome: "loja", rotulo: t("item.loja"), auto: "nome", valor: reg && reg.loja }),
      dataCompra: T.campo({ nome: "dataCompra", rotulo: t("item.data-compra"), tipo: "date", auto: "codigo", valor: reg && reg.dataCompra, atributos: { min: A.MIN_DATA, max: A.MAX_DATA } }),
      dataRecebimento: T.campo({ nome: "dataRecebimento", rotulo: t("item.data-recebimento"), tipo: "date", auto: "codigo", valor: reg && reg.dataRecebimento, dica: t("item.data-recebimento-dica"), atributos: { min: A.MIN_DATA, max: A.MAX_DATA } }),
      duravel: T.campo({ nome: "duravel", rotulo: t("item.duravel"), tag: "select", valor: reg && typeof reg.duravel === "boolean" ? (reg.duravel ? "sim" : "nao") : "", dica: t("item.duravel-dica"), opcoes: [["", t("item.duravel-escolha")], ["sim", t("item.duravel-sim")], ["nao", t("item.duravel-nao")]] }),
      valor: T.campo({ nome: "valor", rotulo: t("item.valor"), auto: "codigo", valor: reg && reg.valor !== undefined ? V.textoDoValor(reg.valor) : "", dica: t("item.valor-dica", { exemplo: V.textoDoValor(125050) }), atributos: { inputmode: "decimal" } }),
      nota: T.campo({ nome: "nota", rotulo: t("item.nota"), tag: "textarea", linhas: 3, valor: reg && reg.nota })
    };
    function ajustarTipo() { var compra = f.tipo.ctl.value === "compra"; var rotulo = compra ? t("item.duravel") : t("item.duravel-servico"); f.duravel.no.querySelector("label").textContent = rotulo + (compra ? " " + t("form.obrigatorio") : ""); }
    f.tipo.ctl.addEventListener("change", ajustarTipo); ajustarTipo();
    f.valor.ctl.addEventListener("focus", function () { f.valor.ctl.select(); });   // o campo abre preenchido: digitar troca o valor, não vai para o fim dele
    f.duravel.ctl.setAttribute("aria-required", String(f.tipo.ctl.value === "compra")); f.tipo.ctl.addEventListener("change", function () { f.duravel.ctl.setAttribute("aria-required", String(f.tipo.ctl.value === "compra")); });
    [f.tipo, f.texto, f.loja, f.dataCompra, f.dataRecebimento, f.duravel, f.valor, f.nota].forEach(function (c) { form.appendChild(c.no); });
    var erroForm = el("div", { id: "erro-item" }), recarregar = el("button", { type: "button", classe: "btn sm", id: "recarregar-item", texto: t("comum.recarregar"), hidden: true });
    form.appendChild(erroForm); f.texto.no.appendChild(recarregar);
    var titulo = el("h2", { id: "t-form-item", texto: novo ? t("item.novo") : t("item.editar") });
    no.appendChild(el("section", { classe: "card", "aria-labelledby": "t-form-item" }, titulo, form));
    if (novo && !situacao.podeCadastrar) no.insertBefore(avisoLimite(situacao.limite), no.firstChild);
    var rascunho = raiz.Rascunho.ligar(form, { chave: "item-novo", ativo: function () { return novo; }, soMudado: true, aoRecuperar: function () { T.avisarRascunho(form); } });
    var guarda = raiz.Guarda.observar(form, { aoSair: function () { if (novo) rascunho.apagar(); } });
    var barra = raiz.Barra.montar({ rotulo: t("item.salvar"), form: "form-item", id: "salvar-item", nome: t("form.barra-nome") });
    var contador = el("p", { classe: "contador-limite", "aria-hidden": "true", hidden: true }), aviso = el("p", { classe: "so-leitor", role: "status" });
    f.texto.no.insertBefore(contador, f.texto.no.querySelector(".dica")); f.texto.no.appendChild(aviso);
    raiz.Limite.ligarLimite({ campo: f.texto.ctl, contador: contador, aviso: aviso, salvar: barra.botao, max: A.MAX_TEXTO });
    raiz.LimparTexto.limparAoColar(f.texto.ctl);

    var limpo = function (c, uma) { return raiz.LimparTexto.limparTexto(c.ctl.value, { umaLinha: uma }); };
    function ler() {
      var v = { tipo: f.tipo.ctl.value }, tam = function (c, max, varias) { if (raiz.LimparTexto.contar(c.ctl.value, { umaLinha: !varias }) > max) { c.erro(t("item.erro.longo", { max: max })); return false; } return true; };
      v.texto = limpo(f.texto, true);
      if (!v.texto || !A.temGlifo(v.texto)) { f.texto.erro(t("item.erro.nome")); return null; }
      if (!tam(f.texto, A.MAX_TEXTO) || !tam(f.loja, A.MAX.loja) || !tam(f.nota, A.MAX.nota, true)) return null;
      if (T.recusarMetade(f.dataCompra) || T.recusarMetade(f.dataRecebimento)) return null;
      var dc = f.dataCompra.ctl.value, dr = f.dataRecebimento.ctl.value;
      if (dc && !A.dataOk(dc)) { f.dataCompra.erro(t("item.erro.data")); return null; }
      if (dr && !A.dataOk(dr)) { f.dataRecebimento.erro(t("item.erro.data")); return null; }
      if (dc && dr && dr < dc) { f.dataRecebimento.erro(t("item.erro.recebeu-antes")); return null; }
      if (v.tipo === "compra" && !f.duravel.ctl.value) { f.duravel.erro(t("item.erro.duravel")); return null; }
      var txt = f.valor.ctl.value.trim(), centavos = null;
      if (txt) { centavos = V.lerValor(txt); if (centavos === null) { f.valor.erro(t(V.comPonto() ? "item.erro.valor-ponto" : "item.erro.valor", { exemplo: V.textoDoValor(125050) })); return null; } if (centavos > raiz.Limite.VALOR_MAXIMO) { f.valor.erro(t("item.erro.valor-alto", { max: raiz.Formatos.moeda(raiz.Limite.VALOR_MAXIMO / 100) })); return null; } }
      v.loja = limpo(f.loja, true) || null; v.dataCompra = dc || null; v.dataRecebimento = dr || null; v.valor = centavos; v.nota = limpo(f.nota, false) || null;
      v.duravel = f.duravel.ctl.value ? f.duravel.ctl.value === "sim" : null;
      return v;
    }
    function semNulos(v) { var o = {}; Object.keys(v).forEach(function (k) { if (v[k] !== null) o[k] = v[k]; }); return o; }
    // O recebimento mudou (ou foi informado agora, e a garantia contava da compra): a legal acompanha sozinha; a contratual ou estendida que contava da data antiga só muda se a pessoa disser que sim.
    // A estendida que começava no dia seguinte ao fim de uma que se move vai junto, para as duas não se sobreporem. Devolve [{ g, inicio }].
    function seguem(gs, antiga, nova) {
      var fins = {}, mover = [];
      todasGarantias(reg, gs).forEach(function (g) { if (g.id) fins[g.id] = g.fim; });
      gs.forEach(function (g) { if (g.tipo !== "legal" && g.meses !== undefined && g.inicio === antiga) mover.push({ g: g, inicio: nova, fim: raiz.Prazos.somarMeses(nova, g.meses) }); });
      for (var i = 0; i < mover.length; i++) gs.forEach(function (g) {   // `mover` cresce: a que segue a que segue também vai
        if (g.tipo !== "estendida" || g.meses === undefined || !mover[i].fim || g.inicio !== raiz.Prazos.somarDias(fins[mover[i].g.id], 1) || mover.some(function (m) { return m.g.id === g.id; })) return;
        mover.push({ g: g, inicio: raiz.Prazos.somarDias(mover[i].fim, 1), fim: raiz.Prazos.somarMeses(mover[i].g.tipo === "contratual" ? mover[i].fim : raiz.Prazos.somarDias(mover[i].fim, 1), g.meses) });
      });
      return mover;
    }
    var respondida = "", acompanha = false;
    var gravar = raiz.Envio.travar(function () {
      erroForm.textContent = ""; recarregar.hidden = true;
      var v = ler();
      if (!v) return;
      var antiga = novo ? null : reg.dataRecebimento || reg.dataCompra, nova = v.dataRecebimento;
      if (!antiga || !nova || nova === antiga) return salvar(v, []);
      return raiz.Dados.listarGarantias(reg.id).then(function (gs) {
        var mover = seguem(gs, antiga, nova), texto = t(reg.dataRecebimento ? "item.pergunta-garantia" : "item.pergunta-garantia-compra", { antiga: U.dataTela(antiga), nova: U.dataTela(nova) });
        if (!mover.length) return salvar(v, []);
        if (respondida === texto) { respondida = ""; return salvar(v, acompanha ? mover : []); }
        // A resposta grava de novo pelo começo: o que foi digitado com a pergunta aberta entra, e data trocada pergunta outra vez.
        T.perguntar({ onde: erroForm, id: "pergunta-garantia", texto: texto, sim: ["garantia-acompanha", t("item.pergunta-sim")], nao: ["garantia-mantem", t("item.pergunta-nao")], aoResponder: function (sim) { respondida = texto; acompanha = sim; gravar(); } });
      });
    });
    function salvar(v, mover) {
      barra.desabilitar(true); barra.botao.setAttribute("aria-busy", "true");
      var ficha = guarda.iniciarGravacao();
      var p = novo ? raiz.Dados.criarItem(semNulos(v), { plano: U.plano() }) : raiz.Dados.editarItem(reg.id, v, { esperado: esperado, mover: mover });   // o item e as garantias que acompanham numa gravação só: ou vai tudo, ou nada
      return p.then(function (salvo) {
        document.dispatchEvent(new CustomEvent("dados-gravados"));
        var msg = t(novo ? "item.salvo" : "item.salvo-edicao");
        if (guarda.concluirGravacao(ficha)) guarda.limpar();
        rascunho.apagar();
        novo = false; reg = esperado = salvo; titulo.textContent = t("item.editar");   // digitou durante a gravação e ficou na tela: salvar de novo edita este, não cria outro
        T.avisar(msg);
        T.ir("#/item/" + encodeURIComponent(salvo.id));
      }).catch(function (e) {
        erroForm.textContent = "";
        if (e && e.limite) { var topo = no.querySelector("#aviso-limite-plano"); if (topo) topo.remove(); erroForm.appendChild(avisoLimite(raiz.Dados.LIMITE_GRATIS, true)); erroForm.scrollIntoView({ block: "center" }); }   // o aviso do topo dá lugar ao de junto do botão: nunca dois
        else T.campoDoErro(f, e, f.texto).erro((e && e.message) || t("item.erro.salvar"));
        if (e && e.mudouEmOutraAba) recarregar.hidden = false;
      }).then(function () { barra.desabilitar(false); barra.botao.removeAttribute("aria-busy"); });
    }
    form.addEventListener("submit", function (ev) { ev.preventDefault(); gravar(); });
    recarregar.addEventListener("click", function () {
      function recarregarTudo() { guarda.limpar(); raiz.location.reload(); }
      if (novo) return recarregarTudo();
      raiz.Dados.lerItem(reg.id).then(function (atual) {
        if (atual) return recarregarTudo();
        novo = true; esperado = null; recarregar.hidden = true; f.texto.limpar();
        titulo.textContent = t("item.novo"); T.avisar(t("armazenamento.apagado-mantido")); f.texto.ctl.focus();
      }, recarregarTudo);
    });
    return { titulo: novo ? "item.titulo-novo" : "item.titulo-editar", nav: "itens", no: no, depois: function () { rascunho.recuperar(); },
      destruir: function () { guarda.destruir(); barra.destruir(); } };
  }

  // ---------- tela do item ----------
  function montarItem(params) {
    var id = params[0], no = el("div"), destruidos = [], cont = el("div"), nova = null;   // nova: o formulário "Adicionar garantia", que sobrevive a esta tela se refazer
    var vez = 0;
    function pintar() {
      var minha = ++vez;
      return Promise.all([raiz.Dados.lerItem(id), raiz.Dados.listarGarantias(id), raiz.Dados.listarChamados({ itemId: id }), raiz.Dados.listarChamados({ avulsos: true }), raiz.Dados.listarItens()]).then(function (r) {
        if (minha !== vez) return;   // outra leitura, mais nova, já foi pedida
        var item = r[0], gars = r[1], chams = r[2], avulsos = r[3];
        if (!item) throw new Error(t("item.nao-achei"));
        var hoje = U.hoje();
        var foco = nova && nova.no.contains(doc.activeElement) ? doc.activeElement : null;
        cont.textContent = "";
        // dados do item
        var dl = el("dl", { classe: "cartao-campos" }, T.par(t("item.tipo"), item.tipo && t(item.tipo === "compra" ? "item.tipo-compra" : "item.tipo-servico")), T.par(t("item.loja"), item.loja), T.par(t("item.data-compra"), item.dataCompra && U.dataTela(item.dataCompra)),
          T.par(t("item.data-recebimento"), item.dataRecebimento && U.dataTela(item.dataRecebimento)), T.par(t("item.duravel-rotulo"), typeof item.duravel === "boolean" ? t(item.duravel ? "comum.sim" : "comum.nao") : ""), T.par(t("item.valor"), item.valor !== undefined ? raiz.Formatos.moeda(item.valor / 100) : ""), T.par(t("item.nota"), item.nota));
        var apagar = el("button", { type: "button", classe: "btn perigo", id: "apagar-item", texto: t("item.apagar") });
        apagar.addEventListener("click", function () {
          T.apagarComDesfazer({ texto: t("item.apagado", { nome: item.texto }), textoDesfeito: t("item.desfeito"), apagar: function () { return raiz.Dados.apagarItem(item.id, { esperado: item }); } }).then(function (ok) { if (ok) { if (nova) nova.limpar(); T.ir("#/itens"); } });
        });
        cont.appendChild(el("section", { classe: "card", "aria-labelledby": "t-item-dados" }, el("h2", { id: "t-item-dados", texto: item.texto }), dl,
          el("div", { classe: "acoes" }, el("a", { classe: "btn sm", id: "editar-item", href: "#/item/" + encodeURIComponent(item.id) + "/editar", texto: t("item.editar") }), apagar)));   // link-ok: rota do app com id do banco codificado
        // garantias
        var todas = todasGarantias(item, gars), legal = todas.filter(function (g) { return g.tipo === "legal"; })[0], ulg = el("ul", { classe: "lista", id: "lista-garantias" });
        function linhaGarantia(g, reg) {
          var s = g.inicio > hoje ? { estado: "futura" } : raiz.Prazos.situacao(g.fim, hoje), ag = el("div", { classe: "acoes" });
          var bAg = T.botaoAgenda(T.agendaDaGarantia(item, g), tipoNome(g)); if (bAg) ag.appendChild(bAg);
          if (reg) {
            var ap = el("button", { type: "button", classe: "btn sm perigo", "data-acao": "apagar-garantia", texto: t("garantia.apagar"), "aria-label": t("garantia.apagar") + ": " + tipoNome(g) });
            ap.addEventListener("click", function () { T.apagarComDesfazer({ texto: t("garantia.apagada", { tipo: tipoNome(g) }), textoDesfeito: t("garantia.desfeita"), apagar: function () { return raiz.Dados.apagarGarantia(reg.id, { esperado: reg }); }, refazer: pintar }); });
            ag.appendChild(ap);
          }
          return el("li", { classe: "item v-cartao", "data-garantia": g.tipo },
            el("div", { classe: "cartao-topo" }, el("p", { classe: "cartao-titulo", texto: t("garantia.titulo", { tipo: tipoNome(g) }) }), T.selo(s.estado === "futura" ? t("garantia.nao-comecou") : s.estado === "vencido" ? t("garantia.acabou") : t("garantia.faltam", { n: s.dias }), s.estado === "vencido" ? "bad" : s.estado === "longe" ? "ok" : s.estado === "futura" ? "accent" : "warn")),
            el("dl", { classe: "cartao-campos" }, T.par(t("garantia.de"), U.dataTela(g.inicio)), T.par(t("garantia.ate"), U.dataTela(g.fim)), T.par(t("garantia.quem"), g.quem)), ag);
        }
        if (legal && !legal.id) ulg.appendChild(linhaGarantia(legal, null)); else if (!legal) ulg.appendChild(el("li", { classe: "dica", id: "legal-sem-dados", texto: t(item.tipo === "compra" ? "garantia.legal-sem-recebimento" : "garantia.legal-sem-dados") }));
        gars.forEach(function (reg) { var g = todas.filter(function (x) { return x.id === reg.id; })[0]; if (g) ulg.appendChild(linhaGarantia(g, reg)); });
        if (nova && nova.sujo()) nova.atualizar(item, gars); else { if (nova) nova.destruir(); nova = formGarantia(item, pintar, gars); }   // com algo digitado, o formulário continua o mesmo
        var secG = el("section", { classe: "card", "aria-labelledby": "t-garantias" }, el("h2", { id: "t-garantias", texto: t("garantia.titulo-secao") }), el("p", { classe: "dica", texto: t("garantia.rascunho") }), ulg, nova.no);
        cont.appendChild(secG);
        // comprovantes
        destruidos.splice(0).forEach(function (d) { d(); });
        cont.appendChild(el("section", { classe: "card", "aria-labelledby": "t-comp" }, el("h2", { id: "t-comp", texto: t("comprovantes.titulo") }), T.blocoComprovantes({ itemId: item.id }, destruidos)));
        // linha do tempo
        var porId = {}; porId[item.id] = item;
        var ul = el("ul", { classe: "lista", id: "linha-do-item" }, chams.map(function (c) { return T.cartaoChamado(c, porId, hoje); }));
        var tl = el("section", { classe: "card", "aria-labelledby": "t-tempo" }, el("h2", { id: "t-tempo", texto: t("item.linha") }), chams.length ? ul : el("p", { classe: "vazio", id: "linha-vazia", texto: t("item.linha-vazia") }),
          el("div", { classe: "acoes" }, el("a", { classe: "btn sm", id: "chamado-do-item", href: "#/chamado/novo/" + encodeURIComponent(item.id), texto: t("item.registrar-chamado") }), T.botaoDossie(function () { return { item: item.id }; }, "dossie.botao-item")));   // link-ok: rota do app com id do banco codificado
        if (avulsos.length) {
          var lig = el("ul", { classe: "lista", id: "lista-avulsos" }, avulsos.map(function (c) {
            var b = el("button", { type: "button", classe: "btn sm", "data-acao": "ligar", texto: t("item.ligar"), "aria-label": t("item.ligar") + ": " + (c.empresa || t("chamado.sem-empresa")) + (c.protocolo ? " " + c.protocolo : "") });
            b.addEventListener("click", function () {
              b.disabled = true;
              raiz.Dados.ligarChamado(c.id, item.id, { esperado: c }).then(function () { document.dispatchEvent(new CustomEvent("dados-gravados")); T.avisar(t("item.ligado")); return pintar(); }, function (e) { b.disabled = false; T.avisar((e && e.message) || t("item.erro.ligar")); });
            });
            return el("li", { classe: "item", "data-avulso": c.id }, el("p", { classe: "item-texto", texto: (c.empresa || t("chamado.sem-empresa")) + (c.protocolo ? " · " + c.protocolo : "") }), el("p", { classe: "dica", texto: raiz.Formatos.dataHora(new Date(c.instante)) }), el("div", { classe: "acoes" }, b));
          }));
          tl.appendChild(raiz.Blocos.montar({ id: "avulsos", titulo: t("item.avulsos"), contagem: avulsos.length, conteudo: lig }).elemento);
        }
        cont.appendChild(tl);
        if (foco && nova.no.contains(foco)) foco.focus({ preventScroll: true });
      });
    }
    no.appendChild(cont);
    var solta = T.aoMudar(pintar);
    return pintar().then(function () { return { titulo: "item.titulo-tela", nav: "itens", no: no, refazer: pintar, destruir: function () { solta(); if (nova) nova.destruir(); destruidos.forEach(function (d) { d(); }); } }; });
  }

  function formGarantia(item, depois, gars) {
    var form = el("form", { id: "form-garantia", novalidate: "" });
    var f = {
      tipo: T.campo({ nome: "gtipo", rotulo: t("garantia.tipo-rotulo"), tag: "select", valor: "contratual", opcoes: [["contratual", t("garantia.tipo.contratual")], ["estendida", t("garantia.tipo.estendida")]] }),
      inicio: T.campo({ nome: "ginicio", rotulo: t("garantia.comeca"), tipo: "date", auto: "codigo", valor: item.dataRecebimento || item.dataCompra || U.hoje(), atributos: { min: A.MIN_DATA, max: A.MAX_DATA } }),
      meses: T.campo({ nome: "gmeses", rotulo: t("garantia.meses"), auto: "codigo", atributos: { inputmode: "numeric" }, dica: t("garantia.meses-dica") }),
      fim: T.campo({ nome: "gfim", rotulo: t("garantia.fim"), tipo: "date", auto: "codigo", atributos: { min: A.MIN_DATA, max: A.MAX_DATA } }),
      quem: T.campo({ nome: "gquem", rotulo: t("garantia.quem-rotulo"), auto: "nome" })
    };
    // A estendida começa quando a contratual acaba: sugere o dia seguinte ao fim dela, ou deixa em branco (nunca o recebimento, que cairia dentro da contratual).
    var padrao = f.inicio.ctl.value, mexeu = false;
    f.inicio.ctl.addEventListener("input", function () { mexeu = true; });
    f.tipo.ctl.addEventListener("change", function () {
      if (mexeu) return;
      var contratual = raiz.Prazos.garantiasDoItem(raiz.Prazos.paraCalculo(item, gars)).filter(function (g) { return g.tipo === "contratual"; }).map(function (g) { return g.fim; }).sort().pop();
      f.inicio.ctl.value = f.tipo.ctl.value === "estendida" ? (contratual ? raiz.Prazos.somarDias(contratual, 1) : "") : padrao;
    });
    var botao = el("button", { type: "submit", classe: "btn", id: "salvar-garantia", texto: t("garantia.adicionar") }), msg = el("p", { classe: "erro", id: "erro-garantia", role: "alert" });
    [f.tipo, f.inicio, f.meses, f.fim, f.quem].forEach(function (c) { form.appendChild(c.no); });
    form.appendChild(msg); form.appendChild(el("div", { classe: "acoes" }, botao));
    var bloco = raiz.Blocos.montar({ id: "garantia-nova", titulo: t("garantia.nova"), contagem: 0, conteudo: form });
    bloco.elemento.querySelector("summary").textContent = t("garantia.nova");
    var caixa = el("div", null, bloco.elemento), guarda = raiz.Guarda.observar(form, { onde: bloco.elemento });   // o aviso fica fora do bloco: aparece mesmo com ele fechado
    var gravar = raiz.Envio.travar(function () {
      msg.textContent = "";
      if (T.recusarMetade(f.inicio) || T.recusarMetade(f.fim)) return;
      var ini = f.inicio.ctl.value, ms = f.meses.ctl.value.trim(), fim = f.fim.ctl.value, c = { tipo: f.tipo.ctl.value, inicio: ini };
      if (!ini || !A.dataOk(ini)) { f.inicio.erro(t("item.erro.data")); return; }
      if (ms && fim) { f.meses.erro(t("garantia.erro.so-um")); return; }
      if (!ms && !fim) { f.meses.erro(t("garantia.erro.nenhum")); return; }
      if (ms) { if (!/^\d{1,3}$/.test(ms) || +ms < 1 || +ms > A.MAX_MESES) { f.meses.erro(t("garantia.erro.meses", { max: A.MAX_MESES })); return; } c.meses = +ms; }
      else { if (!A.dataOk(fim) || fim < ini) { f.fim.erro(t("garantia.erro.fim")); return; } c.fim = fim; }
      var quem = raiz.LimparTexto.limparTexto(f.quem.ctl.value, { umaLinha: true });
      if (raiz.LimparTexto.contar(quem) > A.MAX.quem) { f.quem.erro(t("item.erro.longo", { max: A.MAX.quem })); return; }
      if (quem) c.quem = quem;
      return raiz.Dados.criarGarantia(item.id, c).then(function () { guarda.limpar(); document.dispatchEvent(new CustomEvent("dados-gravados")); T.avisar(t("garantia.salva")); return depois(); }, function (e) { msg.textContent = (e && e.message) || t("garantia.erro.salvar"); });
    });
    form.addEventListener("submit", function (ev) { ev.preventDefault(); gravar(); });
    return { no: caixa, sujo: guarda.sujo, limpar: guarda.limpar, destruir: guarda.destruir, atualizar: function (i, g) { item = i; gars = g; } };
  }

  T.aoIniciar(function (T) {
    T.registrar(/^#\/itens$/, "itens", montarLista);
    T.registrar(/^#\/item\/novo$/, "item-novo", function (p) { return montarForm(p, "novo"); });
    T.registrar(/^#\/item\/([^/]+)\/editar$/, "item-editar", function (p) { return montarForm(p, "editar"); });
    T.registrar(/^#\/item\/([^/]+)$/, "item", montarItem);
  });
  (raiz.PECAS = raiz.PECAS || {})["src/tela-itens.js"] = "0.1.1";
})(this);
