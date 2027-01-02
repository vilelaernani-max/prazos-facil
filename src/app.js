// Ponto de entrada: tema, backup e a carga das telas (src/telas.js e as peças que ela usa).
(function () {
  var APP = "prazos-facil";
  var t = Idioma.t;
  Idioma.aplicar(document); // antes de qualquer tela montar: lang e textos do HTML no idioma do aparelho
  var status = document.getElementById("status");

  // Erro: faixa vermelha, role=alert, rola até ele.
  function mostrar(texto, erro) {
    status.textContent = texto;
    status.className = erro ? "banner bad" : "";
    status.setAttribute("role", erro ? "alert" : "status");
    if (erro && texto) status.scrollIntoView({ block: "center" });
  }

  // #status é um só: quem termina só tira o seu aviso.
  var curso = {};
  function progresso(quem, texto) { if (texto) { curso[quem] = texto; mostrar(texto); } else delete curso[quem]; }
  function mostrarFim(texto, erro) {
    var resto = Object.keys(curso).map(function (k) { return curso[k]; }).pop();
    mostrar(resto && !erro ? (texto ? texto + " " : "") + resto : texto, erro);
  }

  function avisarMudanca() { document.dispatchEvent(new CustomEvent("dados-mudaram")); }

  // Backup: { itens } do IndexedDB; com senha sai cifrado (src/backup.js); a senha só existe nos campos.
  var $ = function (id) { return document.getElementById(id); };
  var btnSenha = $("btn-senha"), blocoExportar = $("bloco-exportar"), blocoAbrir = $("bloco-abrir"), btnExportar = $("btn-exportar");
  var senha1 = $("senha-1"), senha2 = $("senha-2"), senhaAbrir = $("senha-abrir"), textoPendente = null;
  var campos = function (bloco) { return bloco.querySelectorAll("input"); };
  function limparErro(bloco) {
    bloco.querySelector(".erro").textContent = "";
    campos(bloco).forEach(function (i) { i.setAttribute("aria-invalid", "false"); });
  }
  function erroNoCampo(campo, msg) {
    campo.setAttribute("aria-invalid", "true");
    campo.closest("[id^=bloco]").querySelector(".erro").textContent = msg;
    campo.scrollIntoView({ block: "center" });
    campo.focus({ preventScroll: true });
  }
  function ver(bloco, mostrarSenha) {
    bloco.querySelector("[data-ver]").setAttribute("aria-pressed", String(mostrarSenha));
    campos(bloco).forEach(function (i) { i.type = mostrarSenha ? "text" : "password"; });
  }
  function fecharBloco(bloco) {
    ver(bloco, false); limparErro(bloco);
    bloco.hidden = true;
    campos(bloco).forEach(function (i) { i.value = ""; });
  }
  [blocoExportar, blocoAbrir].forEach(function (bloco) {
    bloco.addEventListener("input", function () { limparErro(bloco); });
    bloco.querySelector("[data-ver]").addEventListener("click", function (ev) { ver(bloco, ev.currentTarget.getAttribute("aria-pressed") !== "true"); });
  });
  btnSenha.addEventListener("click", function () {
    var ligar = btnSenha.getAttribute("aria-pressed") !== "true";
    if (ligar && !Backup.temSenha()) { mostrar(t("backup.erro.sem-crypto"), true); return; }
    btnSenha.setAttribute("aria-pressed", String(ligar)); exportando = false;   // outra escolha: o próximo toque em Exportar não é repetição
    if (ligar) { blocoExportar.hidden = false; senha2.scrollIntoView({ block: "center" }); senha1.focus({ preventScroll: true }); } else fecharBloco(blocoExportar);
  });
  blocoExportar.addEventListener("keydown", function (ev) {
    if (ev.key === "Enter" && ev.target.tagName === "INPUT") { ev.preventDefault(); if (!btnExportar.disabled) exportar(); }
  });
  // "Já resolvi" (src/telas.js): lista de chaves de decisão. Do arquivo só entra o que tem a forma de uma chave.
  var CHAVE_VISTAS = PREFIXO_APP + ":decisoes-vistas";
  var chavesDeDecisao = Backup.chavesDeVistas;
  function lerVistas() { try { return chavesDeDecisao(JSON.parse(localStorage.getItem(CHAVE_VISTAS))); } catch (e) { return []; } }
  function trocarVistas(l) { try { if (l.length) localStorage.setItem(CHAVE_VISTAS, JSON.stringify(l)); else localStorage.removeItem(CHAVE_VISTAS); return true; } catch (e) { return false; } }   // false = não coube: quem restaura avisa, as decisões marcadas voltariam à lista sem a pessoa saber
  // O texto do backup, o mesmo para baixar e para o Drive; null se a senha tem erro.
  function gerar() {
    var cifrar = btnSenha.getAttribute("aria-pressed") === "true", senha = senha1.value, erro = cifrar && Backup.erroDaSenha(senha), campo = senha1;
    if (cifrar && !erro && senha !== senha2.value) { erro = t("senha.erro.diferente"); campo = senha2; }
    if (erro && $("sec-backup").hidden) return Promise.reject(new Error(t("backup.senha-incompleta")));   // pedido de outra tela (Meus dados): o campo com erro não está à vista
    if (erro) { erroNoCampo(campo, erro); return Promise.resolve(null); }
    if (cifrar) { btnExportar.disabled = true; progresso("exportar", t("backup.protegendo")); if (document.activeElement === btnExportar) senha1.focus({ preventScroll: true }); }
    return Armazenamento.listarTudo().then(function (dados) {
      try { dados = Armazenamento.prepararImportacao(dados); } catch (e) { throw new Error(t("backup.recusado", { erro: e.detalhe || e.message })); }   // nunca sai arquivo que o Restaurar recusaria (itens, garantias, chamados e comprovantes)
      var vistas = lerVistas();
      if (vistas.length) dados.vistas = vistas;   // o que a pessoa marcou como "Já resolvi": sem isto, restaurar traria as decisões de volta
      var opcoes = { app: APP, versaoApp: VERSAO, criadoEm: Datas.agoraLocalISO() };
      return cifrar ? Backup.exportarCifrado(dados, opcoes, senha) : Backup.exportar(dados, opcoes);
    }).then(function (texto) { return { texto: texto, cifrado: cifrar }; });
  }
  function fecharSenha() { btnSenha.setAttribute("aria-pressed", "false"); fecharBloco(blocoExportar); }
  // Entrega o arquivo pronto: na web o download de sempre; no Android empacotado a ponte escreve no cache e abre a folha de compartilhar (src/arquivo-nativo.js, peça sob demanda).
  // Devolve "feito" ou "cancelado" (a pessoa fechou a folha: nada a avisar); erro vira Error com a frase da tela.
  function entregar(blob, nome) {
    if (NATIVO) return pecas(["src/idiomas/sob-demanda/arquivo-nativo.js", "src/arquivo-nativo.js"]).then(function (r) { return pecaPronta(r) ? ArquivoNativo.salvar(blob, nome) : "cancelado"; });
    var url = URL.createObjectURL(blob), a = document.createElement("a");
    a.href = url;
    a.download = nome;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
    return Promise.resolve("feito");
  }
  var exportando = false;
  function exportar() {
    if (exportando) return Promise.resolve();
    exportando = true;
    var espera = 0;
    return gerar().then(function (r) {
      if (!r) return;
      var cifrar = r.cifrado;
      return entregar(new Blob([r.texto], { type: "application/json" }), APP + "-backup-" + Datas.hojeLocal() + (cifrar ? "-com-senha" : "") + ".json").then(function (fim) {
        progresso("exportar", "");
        if (fim === "cancelado") return mostrarFim("");   // fechou a folha: tira o "Protegendo…" e não diz mais nada
        marcarBackup(); espera = 800;   // toque duplo: um arquivo só
        mostrarFim(t(cifrar ? "backup.exportado-senha" : "backup.exportado"));
        if (cifrar) fecharSenha();
      });
    }).catch(function (e) { progresso("exportar", ""); mostrar(e.message || t("backup.erro-exportar"), true); })
      .then(function () { setTimeout(function () { exportando = false; }, espera); btnExportar.disabled = false; if (document.activeElement === document.body) btnExportar.focus({ preventScroll: true }); });
  }
  function soltar(r) { progresso("exportar", ""); mostrarFim(""); btnExportar.disabled = false; return r; }
  // Último backup e lembrete: instantes em ms; regra em Backup.situacao.
  var UB = PREFIXO_APP + ":backup:ultimo", LB = PREFIXO_APP + ":backup:lembrete";
  function lido(k) { try { return +localStorage.getItem(k); } catch (e) { return 0; } }
  function guardarAgora(k) { try { localStorage.setItem(k, Date.now()); } catch (e) { /* sem espaço: o backup segue */ } }
  function marcarBackup() { guardarAgora(UB); recalcular(); }
  function ultimo(d) { return d === null ? t("backup.nunca") : t("backup.ultimo", { n: d }); }
  function mostrarUltimo() { $("ultimo-backup").textContent = ultimo(Backup.situacao(lido(UB), 0, Date.now()).dias); }
  // Sem # (passaria pela Guarda e pelo roteador): só rola e leva o foco.
  function irParaBackup() { if (location.hash === "#/backup") { var h = $("t-backup"); h.scrollIntoView({ block: "start" }); h.focus({ preventScroll: true }); } else location.hash = "#/backup"; }
  var lembrete = FaixaAvisos.montar({
    id: "backup", titulo: function () { return t("backup.faixa-titulo"); },
    marcarVisto: function () { guardarAgora(LB); },
    ler: function () {   // "tem dados": troque pelo que o app novo conta
      return Armazenamento.contar().then(function (c) {
        var s = Backup.situacao(lido(UB), lido(LB), Date.now(), c.total > 0);
        return s.lembrar ? [{ id: "backup", nome: t("backup.lembrete"), texto: ultimo(s.dias), aoLer: irParaBackup, rotuloVisto: t("backup.dispensar"), rotuloLer: t("backup.agora") }] : [];
      });
    }
  });
  $("tela").after(lembrete.elemento);   // só no Início e depois das decisões (estilo.css)
  // Perto do teto de 50 MB (80%): avisa na tela Backup antes de o Exportar recusar. Só lê os comprovantes quando a tela abre.
  var avisoPeso = $("aviso-peso-backup");
  function pesoDoBackup() {
    if (location.hash !== "#/backup") return;
    if (!NATIVO) pecas(["src/idiomas/sob-demanda/drive.js", "src/drive.js", "src/drive-tela.js"]).then(function (r) { if (!r) DriveTela.montar($("sec-backup")); });   // Drive (T-9): em silêncio, sem a peça a tela fica como está; no Android fica escondido (aviso acima)
    Armazenamento.pesoComprovantes().then(function (b) {
      b = Backup.comSenha(b);
      avisoPeso.hidden = !Backup.pertoDoTeto(b);
      avisoPeso.textContent = avisoPeso.hidden ? "" : t("backup.aviso-grande", { mb: Math.ceil(b / 1048576) });
    }, function () { avisoPeso.hidden = true; });
  }
  window.addEventListener("hashchange", function () { mostrarFim(""); pesoDoBackup(); });   // o aviso era da tela anterior; o que ainda está em curso continua
  // Dia vira, aba volta, outra aba exporta ou dados mudam: refaz.
  function recalcular() { mostrarUltimo(); lembrete.atualizar(true); }
  recalcular();
  // Virou o dia com texto digitado e não salvo: a tela não muda sozinha; o aviso "Já é 23/12. Ver o dia de hoje" fica até a pessoa tocar (achado 38 da Muse).
  var vigiaDia = VigiarDia.vigiarODia({
    hoje: Datas.hojeLocal,
    aoVirar: function () { tirarAvisoDia(); recalcular(); document.dispatchEvent(new CustomEvent("dia-virou")); },
    formularioAberto: function () { return !!(window.Guarda && Guarda.temTrabalho && Guarda.temTrabalho()); },
    avisar: function (dia) {
      tirarAvisoDia();
      $("aviso-dia-area").appendChild(Dom.el("button", { type: "button", classe: "btn", id: "aviso-dia", texto: t("dia.aviso-aberto", { dia: dia.slice(8, 10) + "/" + dia.slice(5, 7) }), onclick: function () { tirarAvisoDia(); $("app").focus({ preventScroll: true }); vigiaDia.virarAgora(); } }));   // o botão fica numa região de status (lida ao aparecer) e, ao tocar, o foco vai à tela
    }
  });
  function tirarAvisoDia() { var a = $("aviso-dia"); if (a) a.remove(); }
  // Salvou ou saiu sem salvar: o formulário não está mais sujo, então o aviso velho sai já (conferir faz o resto), sem esperar o minuto.
  window.addEventListener("hashchange", function () { vigiaDia.conferir(); });
  document.addEventListener("dados-gravados", function () { vigiaDia.conferir(); });
  // Gravou ("dados-gravados") ou restaurou ("dados-mudaram"): refaz aqui e nas outras abas (o evento storage não vê o banco).
  var canal = window.BroadcastChannel && new BroadcastChannel(PREFIXO_APP + ":dados");
  ["dados-mudaram", "dados-gravados"].forEach(function (n) { document.addEventListener(n, function () { recalcular(); if (canal) canal.postMessage(1); }); });
  if (canal) canal.onmessage = function () { recalcular(); document.dispatchEvent(new CustomEvent("dados-de-outra-aba")); };
  window.addEventListener("storage", function (e) { if (!e.key || e.key.indexOf(PREFIXO_APP + ":backup:") === 0) recalcular(); });

  // Peças sob demanda (docs/REGRAS-NO-MOLDE.md): cada uma registra PECAS[caminho] = versão no fim. 0 pronta, 1 falhou, 2 versão diferente (aba antiga), 3 sem resposta em 10 s.
  var baixados = {};
  function baixar(src) {
    return baixados[src] || (baixados[src] = new Promise(function (ok) {
      var e = document.createElement("script"), feito;
      var timer = setTimeout(function () { fim(3); }, 10000);   // sem resposta: solta a promessa para a próxima tentativa baixar de novo
      function fim(v) { if (feito) return; feito = 1; clearTimeout(timer); if (v) { e.remove(); delete baixados[src]; } ok(v); }
      delete (window.PECAS = window.PECAS || {})[src];
      e.src = src; e.async = false;
      e.onload = function () { var v = window.PECAS[src]; fim(v === VERSAO ? 0 : v ? 2 : 1); };
      e.onerror = function () { fim(1); };
      document.head.appendChild(e);
    }));
  }
  function pecas(lista) { return Promise.all(lista.map(baixar)).then(function (r) { return Math.max.apply(0, r); }); }
  function pecaPronta(r) {
    if (r) { mostrar(t(r === 3 ? "backup.peca-sem-resposta" : r > 1 ? "backup.peca-versao" : "backup.peca-erro"), true); if (r > 1) Atualizacao.mostrar(function () { location.reload(); }); }
    return !r;
  }
  var RESTAURO = ["src/restauro.js"], CONFERIR = RESTAURO.concat("src/idiomas/sob-demanda/conferir.js", "src/backup-conferir.js");

  // Dados guardados de vez (regra 15): o pedido é feito uma vez, depois da primeira gravação ("dados-gravados") ou restauração.
  var guardado = document.getElementById("guardado-estado");
  function lerGuardado() {
    if (NATIVO) { guardado.textContent = t("aparelho.guardado-app"); return Promise.resolve(); }   // app instalado: o Android não apaga como o navegador, e a frase de navegador não vale aqui
    return Persistencia.estado().then(function (e) {
      if (e === "sim") guardado.textContent = t("aparelho.guardado-sim");
      else if (e === "nao") guardado.textContent = t("aparelho.guardado-nao");
      else guardado.textContent = t("aparelho.guardado-sem-suporte");
    });
  }
  function guardarDeVez() { Persistencia.pedirUmaVez().then(function (v) { if (v !== null) return lerGuardado(); }); }
  document.addEventListener("dados-gravados", guardarDeVez);
  document.addEventListener("rascunho-falhou", function () { mostrar(t("rascunho.nao-guardado"), true); });   // sem espaço para o rascunho: avisa uma vez por formulário, na faixa de erro
  // Troca de tela (acessibilidade 2): o app novo chama `AppMolde.tela.anunciarTela()` no fim do desenho de cada tela (e `guardarFoco()` antes de navegar por código).
  var tela = AnuncioDeTela.criarAnuncioDeTela({ nomeDoApp: document.title });
  // No Android empacotado (Capacitor) o arquivo sai pela ponte (entregar) e o login do Google no Drive ainda não funciona (docs/android.md): o Drive fica escondido, com o aviso honesto.
  var NATIVO = !!(window.Capacitor && Capacitor.isNativePlatform && Capacitor.isNativePlatform());
  if (NATIVO) {
    var avisoNativo = document.createElement("p"); avisoNativo.className = "banner warn"; avisoNativo.id = "aviso-nativo"; avisoNativo.textContent = t("nativo.backup");
    $("acoes-backup").before(avisoNativo);
  }
  // a primeira tela é anunciada por src/telas.js ao terminar de desenhar (aqui seria cedo: ainda não há tela)
  // `AppMolde.avisar`: lugar único dos avisos falados (acessibilidade 3).
  window.AppMolde = { nativo: NATIVO, exportar: exportar, entregar: entregar, mostrar: mostrar, lerGuardado: lerGuardado, tela: tela, avisar: AvisoFalado.avisar, carregar: function (lista) { return pecas(lista).then(pecaPronta); }, plano: "gratis", gerarBackup: function () { return gerar().then(soltar, function (e) { soltar(); throw e; }); }, fecharSenha: fecharSenha, marcarBackup: marcarBackup, restaurarTexto: function (texto) { restaurar(new Blob([texto]), CONFERIR); } };   // plano: "gratis" até a Play (só no Android) dizer "pago"; o bloco abaixo o atualiza

  // T-8: cobrança pela Play, só no Android
  if (NATIVO) AppMolde.carregar(["src/idiomas/sob-demanda/plano.js", "src/plano.js", "src/tela-plano.js"]).then(function (ok) { if (ok) Plano.ligar(AppMolde); });

  function contagens(p) { return { itens: p.itens.length, garantias: p.garantias.length, chamados: p.chamados.length, comprovantes: p.comprovantes.length }; }
  // Depois de importar: conferir e só trocar quando a pessoa confirmar.
  function continuar(r) {
    if (!r.ok) { mostrar(t("backup.recusado", { erro: r.erro }), true); return; }
    var pacote, a = window.BackupConferir && BackupConferir.analisar(r);
    if (a && a.erro && a.erro !== "itens") { mostrar(BackupConferir.linhas(a)[0], true); return; }   // selo, total e backup sem selo da 0.1.0 em diante: recusa antes de qualquer confirmação
    var vistas = chavesDeDecisao(r.dados.vistas), futuras = a && a.extras && a.extras.length ? t("restauro.extras", { listas: a.extras.join(", ") }) : "";   // lista de versão futura: o Restaurar a deixaria de fora; a pessoa é avisada antes de confirmar
    try { pacote = Armazenamento.prepararImportacao(r.dados); }
    catch (e) { mostrar(t("backup.recusado", { erro: e.detalhe || e.message }), true); return; }
    // Nada muda até a pessoa confirmar na própria página.
    Armazenamento.contarTudo().then(function (atual) {
      Restauro.pedir({
        onde: $("acoes-backup"),
        arquivo: contagens(pacote),
        atual: atual,
        criadoEm: r.criadoEm,
        motivo: [r.motivo, futuras].filter(Boolean).join(" "),
        aoCancelar: function () { mostrar(t("backup.cancelado")); $("btn-restaurar").focus(); },
        aoConfirmar: function () {
          return Dados.restaurar(pacote, atual.assinatura, AppMolde.plano).then(function () {
            var guardou = trocarVistas(vistas);   // as marcadas aqui valiam para os dados de antes: ficam as do arquivo
            mostrar(t("backup.restaurado", { itens: Restauro.quanto(contagens(pacote)) }) + (guardou ? "" : " " + t("restauro.vistas-nao-guardadas")), !guardou);
            avisarMudanca(); guardarDeVez();
          }, function (e) {
            if (e.mudouEmOutraAba) { r.motivo = e.message; return continuar(r); }   // os dados mudaram depois da confirmação: mostra outra, com o que há agora
            mostrar(e.message || t("backup.erro-restaurar"), true);
            throw e;
          });
        }
      });
    }).catch(function (e) { mostrar(e.message || t("backup.erro-ler-dados"), true); });
  }
  // Arquivo com senha: errar ou cancelar não muda nada.
  function pedirSenha(texto) {
    textoPendente = texto;
    blocoAbrir.hidden = false;
    senhaAbrir.scrollIntoView({ block: "center" });
    senhaAbrir.focus({ preventScroll: true });
  }
  // Cancelar ou trocar de arquivo invalida a tentativa: a resposta tardia é descartada.
  var tentativa = 0;
  function descartarSenha() { tentativa++; progresso("abrir", ""); textoPendente = null; $("btn-abrir-senha").disabled = false; fecharBloco(blocoAbrir); }
  // Restaurar e Conferir dividem leitura e senha: `destino` recebe o backup aberto, `origem` recebe o foco de volta.
  var destino = continuar, origem = $("btn-restaurar");
  function cancelarSenha() { var restaurando = destino === continuar; descartarSenha(); mostrarFim(restaurando ? t("backup.cancelado") : ""); origem.focus(); }
  function abrirComSenha() {
    var btn = $("btn-abrir-senha");
    if (textoPendente === null || btn.disabled) return;
    var minha = ++tentativa;
    btn.disabled = true; progresso("abrir", t("backup.abrindo")); senhaAbrir.focus({ preventScroll: true });
    Backup.importarCifrado(textoPendente, senhaAbrir.value, { app: APP }).then(function (r) {
      if (minha !== tentativa) return;
      btn.disabled = false; progresso("abrir", ""); mostrarFim("");
      if (r.senhaErrada) { erroNoCampo(senhaAbrir, t("backup.recusado", { erro: r.erro })); senhaAbrir.select(); return; }
      textoPendente = null; fecharBloco(blocoAbrir);
      destino(r);
    }).catch(function () {
      if (minha !== tentativa) return;
      btn.disabled = false; progresso("abrir", "");
      mostrar(t("backup.erro-restaurar"), true);
    });
  }
  $("btn-abrir-senha").addEventListener("click", abrirComSenha);
  $("btn-cancelar-senha").addEventListener("click", cancelarSenha);
  // Esc vale no documento todo enquanto o bloco está à vista.
  document.addEventListener("keydown", function (ev) {
    if (ev.key === "Escape" && !blocoAbrir.hidden) cancelarSenha();
    else if (ev.key === "Enter" && ev.target === senhaAbrir) { ev.preventDefault(); abrirComSenha(); }
  });

  var leituras = 0; // só a última leitura de arquivo vale
  function restaurar(arquivo, lista, quem, de) {
    if (!arquivo) return;
    if ($("confirmar-restauro")) $("confirmar-restauro").remove();
    if (window.BackupConferir) BackupConferir.fechar();
    descartarSenha();
    destino = quem || continuar; origem = de || $("btn-restaurar");
    var minhaLeitura = ++leituras;
    mostrarFim("");
    if (arquivo.size > Backup.LIMITE_BYTES) { mostrar(t("backup.recusado", { erro: t("backup.erro.grande") }), true); return; }
    var leitor = new FileReader();
    var aviso = "peca" + minhaLeitura;
    progresso(aviso, t("backup.carregando"));
    pecas(lista).then(function (r) {
      progresso(aviso, "");
      if (minhaLeitura !== leituras) return;
      mostrarFim("");
      if (pecaPronta(r)) leitor.readAsText(arquivo);
    });
    leitor.onerror = function () { if (minhaLeitura === leituras) mostrar(t("backup.erro-ler"), true); };
    leitor.onload = function () {
      if (minhaLeitura !== leituras) return;
      try {
        var texto = String(leitor.result), r = Backup.importar(texto, { app: APP });
        if (r.cifrado) pedirSenha(texto); else destino(r);
      } catch (e) { mostrar(t("backup.recusado", { erro: t("backup.erro.invalido") }), true); }
    };
  }

  var el = document.getElementById("versao");
  if (el && typeof VERSAO !== "undefined") el.textContent = "v" + VERSAO;

  var entrada = document.getElementById("arquivo-backup");
  document.getElementById("btn-exportar").addEventListener("click", exportar);
  document.getElementById("btn-restaurar").addEventListener("click", function () { CONFERIR.forEach(baixar); entrada.click(); });
  entrada.addEventListener("change", function () { restaurar(entrada.files[0], CONFERIR); entrada.value = ""; });

  // Conferir um backup (0.12.0): só lê e mostra, nunca grava (src/backup-conferir.js).
  var conferir = $("arquivo-conferir");
  $("btn-conferir").addEventListener("click", function () { CONFERIR.forEach(baixar); conferir.click(); });
  conferir.addEventListener("change", function () {
    restaurar(conferir.files[0], CONFERIR, function (r) { if (r.ok) BackupConferir.mostrar(r, { onde: $("acoes-backup"), foco: origem }); else continuar(r); }, $("btn-conferir"));
    conferir.value = "";
  });

  function marcarTema() {
    var atual = Tema.ler();
    document.getElementById("tema-claro").setAttribute("aria-pressed", String(atual === "claro"));
    document.getElementById("tema-escuro").setAttribute("aria-pressed", String(atual === "escuro"));
  }
  ["claro", "escuro"].forEach(function (nome) {
    document.getElementById("tema-" + nome).addEventListener("click", function () {
      if (!Tema.escolher(nome)) mostrar(t("tema.erro-guardar"), true);
      marcarTema();
    });
  });
  marcarTema();

  // Pular para o conteúdo (acessibilidade 1): só leva o foco, não troca a rota do #.
  var pular = document.querySelector(".pular");
  if (pular) pular.addEventListener("click", function (e) {
    var alvo = document.getElementById("app");
    if (!alvo) return;
    e.preventDefault();
    alvo.focus({ preventScroll: true });
    alvo.scrollIntoView({ block: "start" });
  });

  // As telas (rotas por #) baixam depois da página: ficam fora do peso da página inicial.
  var TELAS = ["src/idiomas/sob-demanda/prazos.js", "src/prazos.js", "src/idiomas/sob-demanda/telas.js", "src/telas.js", "src/tela-chamados.js", "src/tela-itens.js"];
  function abrirTelas() {
    return AppMolde.carregar(TELAS).then(function (ok) {
      if (ok) { mostrarFim(""); Telas.iniciar(); pesoDoBackup(); } else semTelas();
      if (window.Abertura) Abertura.pronto();
    });
  }
  // Rede lenta ou caída na primeira abertura: sem as telas nada responde, então a página oferece tentar de novo.
  function semTelas() {
    var de = Dom.el("button", { type: "button", classe: "btn", id: "btn-tentar-telas", texto: t("abrir.tentar"), onclick: function () { de.disabled = true; mostrarFim(""); abrirTelas(); } });
    $("tela").replaceChildren(Dom.el("div", { classe: "banner warn", role: "alert" }, Dom.el("p", { texto: t("abrir.erro") }), Dom.el("div", { classe: "acoes" }, de)));
  }
  abrirTelas();

  lerGuardado();
  Persistencia.uso().then(function (u) { if (u && u.fracao > 0.8) mostrar(t("persistencia.pouco-espaco")); });

  // O que mudou (design 98): até três linhas de novidades.json, uma vez só.
  Novidades.mostrar(VERSAO);

  // Convite para instalar (regra 22): aviso no segundo uso; aqui fica o botão.
  var instalacao = Instalar.iniciar();
  var btnInstalar = document.getElementById("btn-instalar"), passos = document.getElementById("passos-instalar");
  function marcarInstalar() { btnInstalar.hidden = !instalacao.podeInstalar(); if (btnInstalar.hidden) passos.replaceChildren(); }
  instalacao.aoMudar(marcarInstalar);
  marcarInstalar();
  btnInstalar.addEventListener("click", function () {
    instalacao.instalar().then(function (r) { if (r === "passos") passos.replaceChildren(Instalar.passos()); });
  });

  // Barras presas soltam com zoom ou letra grande (acessibilidade 70).
  BarrasSoltas.ligar();

  // Versão nova (regra 13): a página nunca recarrega sozinha.
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).then(Atualizacao.iniciar, function () {});
  }
})();
