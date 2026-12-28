// Armazenamento em IndexedDB: store "itens" (keyPath "id"), um registro por item, cada um com `rev` (inteiro que sobe a cada gravação).
// Contrato de duas abas: salvarItem/apagarItem EXIGEM `esperado` (o item que a tela leu: `rev` e `atualizadoEm` têm de bater; null = item novo; item antigo sem rev vale 0).
// Se outra aba mudou o item, a gravação é RECUSADA (erro com mudouEmOutraAba = true) e o que foi digitado fica na tela. Campos que a gravação não traz (ex.: `anexo`) são mantidos.
// Erro de gravação rejeita com Error em português. A parte pura também roda no Node. App novo: troque NOME_BANCO e os campos em EXTRA/validarItem.
(function (raiz, fabrica) {
  // Sem Idioma (arquivo lido por um teste, sem require): a mensagem sai como a própria chave.
  var A = fabrica(raiz, raiz.Idioma || (typeof require === "function" ? require("./idioma.js") : { t: function (chave) { return chave; } }), raiz.LimparTexto || (typeof require === "function" ? require("./limpar-texto.js") : null), raiz.Limite || (typeof require === "function" ? require("./limite.js") : null));
  if (typeof module === "object" && module.exports) module.exports = A;
  else raiz.Armazenamento = A;
})(this, function (raiz, Idioma, LimparTexto, Limite) {
  var t = Idioma.t;
  var NOME_BANCO = "prazos-facil";
  var STORE = "itens";
  var MAX_TEXTO = 200;
  var MAX_ITENS = 10000;
  var MAX_TS = 4102444800000; // 2100-01-01: nada de infinito nem de data absurda
  var FIXOS = ["id", "texto", "criadoEm", "atualizadoEm"];
  var MSG_OUTRA_ABA = t("armazenamento.outra-aba");
  var MSG_APAGAR_MUDOU = t("armazenamento.apagar-mudou");
  var MSG_CHEIO = t("armazenamento.cheio");

  // ---------- texto ----------
  // A limpeza é a de quem cola (src/limpar-texto.js): invisíveis, preenchimentos, seletores e marcas de direção saem; o juntor de emoji, do hindi e do persa ficam.
  var SEM_GLIFO = /^[\p{C}\p{Z}\p{M}]*$/u;

  // Para a tela usar ANTES de gravar: NFC, espaços Unicode viram espaço comum, invisíveis saem, bordas aparadas.
  function normalizarTexto(s) { return LimparTexto.limparTexto(s, { umaLinha: true }); }

  // true se sobrou ao menos um caractere com glifo (não controle, não espaço, não marca solta).
  function temGlifo(s) { return typeof s === "string" && !SEM_GLIFO.test(s); }
  var MSG_SEM_GLIFO = t("armazenamento.erro.sem-glifo");

  // `msg` é o motivo já traduzido (t("armazenamento.erro.*")).
  function erro(msg) { var e = new Error(t("armazenamento.gravar", { motivo: msg })); e.regra = true; e.detalhe = msg; return e; }
  function ehObj(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }
  function carimboOk(v) { return typeof v === "number" && Number.isSafeInteger(v) && v > 0 && v <= MAX_TS; }
  var FORMATO_ID = /^[A-Za-z0-9_.:-]{1,100}$/;
  // Campos opcionais (as cobranças usam todos): nome -> regra. `valor` em centavos até Limite.VALOR_MAXIMO; `anexo` é o campo pesado de exemplo.
  var EXTRA = {
    rev: carimboOk,
    valor: function (v) { return Number.isSafeInteger(v) && v >= 0 && v <= Limite.VALOR_MAXIMO; },
    situacao: function (v) { return ["aberto", "pago", "cancelado", "removido"].indexOf(v) !== -1; },
    vence: function (v) { return typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && new Date(v + "T00:00:00Z").getUTCDate() === +v.slice(8); },
    anexo: function (v) { return typeof v === "string" && v.length <= 1e6; }
  };
  var CAMPOS_ITEM = FIXOS.concat(Object.keys(EXTRA)), EDITAVEIS = ["texto"].concat(Object.keys(EXTRA).filter(function (k) { return k !== "rev"; }));

  // Valida (rejeita, não corrige): o mesmo contrato vale para gravar e para importar backup.
  function validarItem(it) {
    if (!ehObj(it)) throw erro(t("armazenamento.erro.objeto"));
    if (Object.getPrototypeOf(it) !== Object.prototype && Object.getPrototypeOf(it) !== null) throw erro(t("armazenamento.erro.tipo"));
    Object.getOwnPropertyNames(it).forEach(function (k) {
      if (CAMPOS_ITEM.indexOf(k) === -1) throw erro(t("armazenamento.erro.campo", { campo: k }));
    });
    if (typeof it.id !== "string" || !FORMATO_ID.test(it.id)) throw erro(t("armazenamento.erro.id"));
    if (typeof it.texto !== "string") throw erro(t("armazenamento.erro.texto-tipo"));
    if (it.texto.length === 0) throw erro(t("armazenamento.erro.obrigatorio"));
    if (LimparTexto.contar(it.texto) > MAX_TEXTO) throw erro(t("armazenamento.erro.longo", { max: MAX_TEXTO }));
    if (!temGlifo(normalizarTexto(it.texto))) throw erro(MSG_SEM_GLIFO);
    if (it.texto !== normalizarTexto(it.texto)) throw erro(t("armazenamento.erro.normalizado"));
    if (!carimboOk(it.criadoEm)) throw erro(t("armazenamento.erro.criado"));
    if (!carimboOk(it.atualizadoEm)) throw erro(t("armazenamento.erro.atualizado"));
    if (it.atualizadoEm < it.criadoEm) throw erro(t("armazenamento.erro.ordem"));
    Object.keys(EXTRA).forEach(function (k) { if (it[k] !== undefined && !EXTRA[k](it[k])) throw erro(t("armazenamento.erro.fora", { campo: k })); });
    return it;
  }

  // Prepara os dados de um backup para restaurar: tudo ou nada.
  // Backup sem "itens" (molde 0.1.0) vira lista vazia. A `rev` do arquivo não vale (nem sai no arquivo): quem restaura dá a sua.
  function prepararImportacao(dados) {
    if (!ehObj(dados)) throw erro(t("backup.erro.sem-dados"));
    var lista = dados.itens === undefined ? [] : dados.itens;
    if (!Array.isArray(lista)) throw erro(t("armazenamento.erro.lista"));
    if (lista.length > MAX_ITENS) throw erro(t("armazenamento.erro.demais", { max: MAX_ITENS }));
    var vistos = new Set(); // Set, não objeto: id "constructor" ou "__proto__" é id válido
    lista.forEach(function (it) {
      validarItem(it);
      if (vistos.has(it.id)) throw erro(t("armazenamento.erro.repetido"));
      vistos.add(it.id);
    });
    return { itens: lista.map(function (it) { var o = {}; CAMPOS_ITEM.forEach(function (k) { if (k !== "rev" && it[k] !== undefined) o[k] = it[k]; }); return o; }) };
  }

  // Duas abas: `esperado` null = o item não pode existir; o item lido = `rev` E `atualizadoEm` têm de bater (a aba 0.12.0 não tem `rev`, mas muda `atualizadoEm`); número = só a `rev` (sem a 2ª trava).
  function conferirEsperado(atual, esperado) {
    if (esperado === null) return atual === undefined || atual === null;
    var o = ehObj(esperado), rev = o ? esperado.rev || 0 : esperado;
    if (!Number.isSafeInteger(rev) || (o && !carimboOk(esperado.atualizadoEm))) throw erro(t("armazenamento.erro.esperado"));
    return !!atual && (atual.rev || 0) === rev && (!o || atual.atualizadoEm === esperado.atualizadoEm);
  }

  // Carimbo sempre maior que o anterior do mesmo item (mesmo no mesmo milissegundo).
  function proximoCarimbo(agora, anterior) {
    var n = Math.max(agora, (anterior || 0) + 1);
    if (!carimboOk(n)) throw erro(t("armazenamento.erro.data"));
    return n;
  }

  function novoId() {
    var c = raiz.crypto;
    if (c && typeof c.randomUUID === "function") return c.randomUUID();
    var b = new Uint8Array(16);
    c.getRandomValues(b);
    return Array.prototype.map.call(b, function (x) { return (x < 16 ? "0" : "") + x.toString(16); }).join("");
  }

  function assinatura(itens) {
    return itens.slice().sort(function (a, b) { return a.id < b.id ? -1 : a.id > b.id ? 1 : 0; })
      .map(function (i) { return i.id + "@" + i.atualizadoEm + "." + (i.rev || 0); }).join("|");
  }

  function traduzir(e) {
    if (e && (e.regra || e.mudouEmOutraAba)) return e;
    if (e && (e.name === "QuotaExceededError" || (e.inner && e.inner.name === "QuotaExceededError"))) { var q = new Error(MSG_CHEIO); q.discoCheio = true; return q; }
    return new Error(t("armazenamento.falhou", { motivo: t("armazenamento.desconhecido") })); // a mensagem do navegador não vai para a tela (segurança 12): pode trazer detalhe interno
  }

  var api = {
    NOME_BANCO: NOME_BANCO, MAX_TEXTO: MAX_TEXTO, MAX_ITENS: MAX_ITENS,
    normalizarTexto: normalizarTexto, temGlifo: temGlifo, MSG_SEM_GLIFO: MSG_SEM_GLIFO, validarItem: validarItem, prepararImportacao: prepararImportacao,
    conferirEsperado: conferirEsperado, proximoCarimbo: proximoCarimbo, assinatura: assinatura, traduzir: traduzir
  };
  if (!raiz.indexedDB) return api;

  // ---------- IndexedDB ----------
  var abrindo = null;
  function abrir() {
    if (abrindo) return abrindo;
    abrindo = new Promise(function (ok, nok) {
      var rq = raiz.indexedDB.open(NOME_BANCO, 1);
      rq.onupgradeneeded = function () { if (!rq.result.objectStoreNames.contains(STORE)) rq.result.createObjectStore(STORE, { keyPath: "id" }); };
      rq.onsuccess = function () {
        var db = rq.result;
        db.onversionchange = function () { db.close(); abrindo = null; };
        ok(db);
      };
      rq.onerror = function () { abrindo = null; nok(traduzir(rq.error)); };
      rq.onblocked = function () { abrindo = null; nok(new Error(t("armazenamento.bloqueado"))); };
    });
    return abrindo;
  }

  // Executa fn(store, falhar) numa transação; o resultado é o que fn colocar em `saida.v` (resolve só no commit).
  function transacao(modo, fn) {
    return abrir().then(function (db) {
      return new Promise(function (ok, nok) {
        var t = db.transaction(STORE, modo);
        var saida = {}, falha = null;
        function falhar(e) { falha = e; try { t.abort(); } catch (x) { /* já encerrada */ } }
        t.oncomplete = function () { ok(saida.v); };
        t.onabort = function () { nok(traduzir(falha || t.error)); };
        try { fn(t.objectStore(STORE), falhar, saida); } catch (e) { falhar(e); }
      });
    }, function (e) { throw traduzir(e); });
  }

  function aoLer(rq, falhar, fn) {
    rq.onsuccess = function () { try { fn(rq.result); } catch (e) { falhar(e); } };
  }

  api.lerItem = function (id) {
    return transacao("readonly", function (s, falhar, saida) { aoLer(s.get(id), falhar, function (r) { saida.v = r || null; }); });
  };
  api.listarItens = function () {
    return transacao("readonly", function (s, falhar, saida) {
      aoLer(s.getAll(), falhar, function (r) { saida.v = r.sort(function (a, b) { return b.atualizadoEm - a.atualizadoEm || (a.id < b.id ? -1 : 1); }); });
    });
  };
  api.contarTudo = function () {
    return api.listarItens().then(function (l) { return { itens: l.length, assinatura: assinatura(l) }; });
  };

  // entrada: { id?, texto }; opcoes.esperado obrigatório (ver topo). Devolve o item gravado.
  api.salvarItem = function (entrada, opcoes) {
    return transacao("readwrite", function (s, falhar, saida) {
      if (!ehObj(entrada)) throw erro(t("armazenamento.erro.objeto"));
      var esperado = opcoes ? opcoes.esperado : undefined;
      var id = entrada.id || novoId();
      aoLer(s.get(id), falhar, function (atual) {
        if (!conferirEsperado(atual, esperado)) {
          var e = new Error(atual ? MSG_OUTRA_ABA : t("armazenamento.apagado-outra-aba"));
          e.mudouEmOutraAba = true;
          throw e;
        }
        var agora = Date.now();
        var item = { id: id, criadoEm: atual ? atual.criadoEm : proximoCarimbo(agora, 0), atualizadoEm: proximoCarimbo(agora, atual ? atual.atualizadoEm : 0), rev: (atual && atual.rev || 0) + 1 };
        EDITAVEIS.forEach(function (k) { var v = k in entrada ? entrada[k] : atual && atual[k]; if (v !== undefined && v !== null) item[k] = v; });   // o que a gravação não traz fica como está; null apaga
        validarItem(item);
        s.put(item);
        saida.v = item;
      });
    });
  };

  // Devolve true se apagou, false se o item já não existia.
  api.apagarItem = function (id, opcoes) {
    return transacao("readwrite", function (s, falhar, saida) {
      var esperado = opcoes ? opcoes.esperado : undefined;
      aoLer(s.get(id), falhar, function (atual) {
        if (!atual) { saida.v = false; return; }
        if (!conferirEsperado(atual, esperado)) { var e = new Error(MSG_APAGAR_MUDOU); e.mudouEmOutraAba = true; throw e; }
        s.delete(id);
        saida.v = true;
      });
    });
  };

  // opcoes.esperado: assinatura lida na confirmação (contarTudo().assinatura). Devolve quantos apagou.
  api.apagarTudo = function (opcoes) {
    return transacao("readwrite", function (s, falhar, saida) {
      aoLer(s.getAll(), falhar, function (lista) {
        if (!opcoes || typeof opcoes.esperado !== "string") throw erro(t("armazenamento.erro.assinatura"));
        if (assinatura(lista) !== opcoes.esperado) { var e = new Error(MSG_APAGAR_MUDOU); e.mudouEmOutraAba = true; throw e; }
        s.clear();
        saida.v = lista.length;
      });
    });
  };

  // Restauração: troca TUDO numa só transação (falhou, nada muda). `pacote` vem de prepararImportacao. Cada item volta com `rev` nova, acima de qualquer uma que outra aba possa ter lido: a tela velha é recusada.
  api.substituirTudo = function (pacote) {
    return transacao("readwrite", function (s, falhar, saida) {
      var itens = pacote.itens;
      itens.forEach(validarItem);
      aoLer(s.getAll(), falhar, function (atuais) {
        var rev = Math.max.apply(null, [Date.now()].concat(atuais.map(function (a) { return a.rev || 0; })));
        s.clear();
        itens.forEach(function (it) { s.put(Object.assign({}, it, { rev: ++rev })); });
        saida.v = itens.length;
      });
    });
  };

  return api;
});
