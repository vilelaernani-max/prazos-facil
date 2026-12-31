// Armazenamento em IndexedDB: quatro lojas (keyPath "id"): "itens", "garantias", "chamados" e "comprovantes" (docs/modelo-de-dados.md); cada registro tem `rev` (inteiro que sobe a cada gravação).
// O campo `texto` do item é o NOME dele (nome do campo do molde, mantido: backups e telas antigas continuam valendo).
// Contrato de duas abas: salvarItem/apagarItem EXIGEM `esperado` (o item que a tela leu: `rev` e `atualizadoEm` têm de bater; null = item novo; item antigo sem rev vale 0).
// Se outra aba mudou o item, a gravação é RECUSADA (erro com mudouEmOutraAba = true) e o que foi digitado fica na tela. Campos que a gravação não traz (ex.: `anexo`) são mantidos.
// Erro de gravação rejeita com Error em português. A parte pura também roda no Node. App novo: troque NOME_BANCO e os campos em EXTRA/validarItem.
(function (raiz, fabrica) {
  // Sem Idioma (arquivo lido por um teste, sem require): a mensagem sai como a própria chave.
  var ModArmazenamentoGravar = raiz.ArmazenamentoGravar || (typeof require === "function" ? require("./armazenamento-gravar.js") : null);
  var A = fabrica(raiz, raiz.Idioma || (typeof require === "function" ? require("./idioma.js") : { t: function (chave) { return chave; } }), raiz.LimparTexto || (typeof require === "function" ? require("./limpar-texto.js") : null), raiz.Limite || (typeof require === "function" ? require("./limite.js") : null), ModArmazenamentoGravar);
  if (typeof module === "object" && module.exports) module.exports = A;
  else raiz.Armazenamento = A;
})(this, function (raiz, Idioma, LimparTexto, Limite, ModArmazenamentoGravar) {
  var t = Idioma.t;
  var NOME_BANCO = "prazos-facil";
  var STORE = "itens";
  var LOJAS = ["itens", "garantias", "chamados", "comprovantes"];
  var MAX_TEXTO = 200;
  var MAX_ITENS = 10000;
  // Limites de campo e de quantidade (docs/modelo-de-dados.md). Comprovante: 2 MiB por arquivo (o backup inteiro aceita 50 MB, uns 18 comprovantes cheios) e 200 no aparelho.
  var MAX = { loja: 120, nota: 1000, quem: 120, empresa: 120, protocolo: 60, com: 120, disse: 2000, orientacao: 2000, arquivo: 100 };
  var MAX_REGISTROS = { itens: MAX_ITENS, garantias: 10000, chamados: 10000, comprovantes: 200 };
  var MAX_COMPROVANTE_BYTES = 2 * 1024 * 1024;
  var TIPOS_ITEM = ["compra", "servico"], TIPOS_GARANTIA = ["legal", "contratual", "estendida"];
  var CANAIS = ["telefone", "whatsapp", "email", "chat", "presencial", "site", "app", "outro"];
  var TIPOS_ARQUIVO = ["image/jpeg", "image/png", "application/pdf"];
  var MIN_DATA = "1990-01-01", MAX_DATA = "2099-12-31", MAX_MESES = 600;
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
  // Texto livre: já normalizado (NFC, espaços, invisíveis), com glifo e até `max` letras (code points); `umaLinha` false deixa as quebras de linha.
  function textoOk(v, max, umaLinha) {
    return typeof v === "string" && v.length > 0 && [...v].length <= max && v === LimparTexto.limparTexto(v, { umaLinha: umaLinha }) && temGlifo(v);
  }
  // Data "AAAA-MM-DD" que existe no calendário, de 1990 a 2099 (nada de ano 0000 nem 9999).
  function dataOk(v) { return typeof v === "string" && /^\d{4}-\d\d-\d\d$/.test(v) && v >= MIN_DATA && v <= MAX_DATA && new Date(v + "T00:00:00Z").getUTCDate() === +v.slice(8); }
  var EXTRA = {
    rev: carimboOk,
    tipo: function (v) { return TIPOS_ITEM.indexOf(v) !== -1; },
    loja: function (v) { return textoOk(v, MAX.loja, true); },
    dataCompra: dataOk,
    dataRecebimento: dataOk,
    duravel: function (v) { return typeof v === "boolean"; },
    nota: function (v) { return textoOk(v, MAX.nota, false); },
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
    if (it.dataCompra !== undefined && it.dataRecebimento !== undefined && it.dataRecebimento < it.dataCompra) throw erro(t("armazenamento.erro.recebeu-antes"));
    return it;
  }

  // ---------- garantia, chamado e comprovante ----------
  var CAMPOS = {
    garantias: ["id", "itemId", "tipo", "inicio", "fim", "meses", "quem", "criadoEm", "atualizadoEm", "rev"],
    chamados: ["id", "itemId", "empresa", "protocolo", "instante", "canal", "com", "disse", "orientacao", "prazo", "criadoEm", "atualizadoEm", "rev"],
    comprovantes: ["id", "itemId", "chamadoId", "tipo", "nome", "bytes", "dados", "criadoEm", "atualizadoEm", "rev"]
  };
  CAMPOS.itens = CAMPOS_ITEM;
    var ModArmazenamentoValidar = raiz.ArmazenamentoValidar || (typeof require === "function" ? require("./armazenamento-validar.js") : null);
  var _ArmazenamentoValidar = ModArmazenamentoValidar.fazer(validarItem, FORMATO_ID, erro, t, ehObj, carimboOk, CAMPOS, TIPOS_GARANTIA, dataOk, MAX_MESES, textoOk, MAX, CANAIS, TIPOS_ARQUIVO, MAX_COMPROVANTE_BYTES);
  var ehId = _ArmazenamentoValidar.ehId, opcional = _ArmazenamentoValidar.opcional, validarBase = _ArmazenamentoValidar.validarBase, validarGarantia = _ArmazenamentoValidar.validarGarantia, validarChamado = _ArmazenamentoValidar.validarChamado, BASE64 = _ArmazenamentoValidar.BASE64, assinaturaDoArquivo = _ArmazenamentoValidar.assinaturaDoArquivo, validarComprovante = _ArmazenamentoValidar.validarComprovante, VALIDAR = _ArmazenamentoValidar.VALIDAR;
  var EDITAVEIS_DE = {};
  LOJAS.forEach(function (l) { EDITAVEIS_DE[l] = l === "itens" ? EDITAVEIS : CAMPOS[l].filter(function (k) { return ["id", "criadoEm", "atualizadoEm", "rev"].indexOf(k) === -1; }); });

    var ModArmazenamentoRegras = raiz.ArmazenamentoRegras || (typeof require === "function" ? require("./armazenamento-regras.js") : null);
  var _ArmazenamentoRegras = ModArmazenamentoRegras.fazer(ehObj, erro, t, LOJAS, MAX_REGISTROS, VALIDAR, CAMPOS, carimboOk, raiz);
  var prepararImportacao = _ArmazenamentoRegras.prepararImportacao, conferirEsperado = _ArmazenamentoRegras.conferirEsperado, proximoCarimbo = _ArmazenamentoRegras.proximoCarimbo, novoId = _ArmazenamentoRegras.novoId, assinatura = _ArmazenamentoRegras.assinatura, assinaturaTudo = _ArmazenamentoRegras.assinaturaTudo;

  function traduzir(e) {
    if (e && (e.regra || e.mudouEmOutraAba)) return e;
    if (e && (e.name === "QuotaExceededError" || (e.inner && e.inner.name === "QuotaExceededError"))) { var q = new Error(MSG_CHEIO); q.discoCheio = true; return q; }
    return new Error(t("armazenamento.falhou", { motivo: t("armazenamento.desconhecido") })); // a mensagem do navegador não vai para a tela (segurança 12): pode trazer detalhe interno
  }

  var api = {
    NOME_BANCO: NOME_BANCO, MAX_TEXTO: MAX_TEXTO, MAX_ITENS: MAX_ITENS,
    normalizarTexto: normalizarTexto, temGlifo: temGlifo, MSG_SEM_GLIFO: MSG_SEM_GLIFO, validarItem: validarItem, prepararImportacao: prepararImportacao,
    conferirEsperado: conferirEsperado, proximoCarimbo: proximoCarimbo, assinatura: assinatura, assinaturaTudo: assinaturaTudo, traduzir: traduzir,
    LOJAS: LOJAS, MAX: MAX, MAX_REGISTROS: MAX_REGISTROS, MAX_COMPROVANTE_BYTES: MAX_COMPROVANTE_BYTES, CANAIS: CANAIS, TIPOS_GARANTIA: TIPOS_GARANTIA, TIPOS_ITEM: TIPOS_ITEM, TIPOS_ARQUIVO: TIPOS_ARQUIVO, MIN_DATA: MIN_DATA, MAX_DATA: MAX_DATA, MAX_MESES: MAX_MESES,
    validarGarantia: validarGarantia, validarChamado: validarChamado, validarComprovante: validarComprovante, validar: function (loja, r) { if (!VALIDAR[loja]) throw erro(t("armazenamento.erro.loja")); return VALIDAR[loja](r); }, dataOk: dataOk, textoOk: textoOk
  };
  if (!raiz.indexedDB) return api;

  // ---------- IndexedDB ----------
  var abrindo = null;
  function abrir() {
    if (abrindo) return abrindo;
    abrindo = new Promise(function (ok, nok) {
      var rq = raiz.indexedDB.open(NOME_BANCO, 2);   // 2: as lojas garantias, chamados e comprovantes (a 1 só tinha itens)
      rq.onupgradeneeded = function () { LOJAS.forEach(function (l) { if (!rq.result.objectStoreNames.contains(l)) rq.result.createObjectStore(l, { keyPath: "id" }); }); };
      rq.onsuccess = function () {
        var db = rq.result;
        db.onversionchange = function () { db.close(); abrindo = null; };
        db.onclose = function () { abrindo = null; };   // o navegador fechou a conexão por conta própria: a próxima leitura abre outra
        ok(db);
      };
      rq.onerror = function () { abrindo = null; nok(traduzir(rq.error)); };
      rq.onblocked = function () { abrindo = null; nok(new Error(t("armazenamento.bloqueado"))); };
    });
    return abrindo;
  }

  // Executa fn(itens, falhar, saida, loja) numa transação sobre as quatro lojas (`loja(nome)` devolve a de cada uma); o resultado é o que fn colocar em `saida.v` (resolve só no commit).
  function transacao(modo, fn) {
    function rodar(db, segunda) {
      var tx;
      try { tx = db.transaction(LOJAS, modo); }
      catch (e) {   // conexão que já fechou (o aviso `close` pode não ter chegado): abre outra e tenta uma vez
        if (segunda === true) throw traduzir(e);
        abrindo = null;
        return abrir().then(function (novo) { return rodar(novo, true); });
      }
      return new Promise(function (ok, nok) {
        var saida = {}, falha = null;
        function falhar(e) { falha = e; try { tx.abort(); } catch (x) { /* já encerrada */ } }
        function loja(nome) { return tx.objectStore(nome); }
        tx.oncomplete = function () { ok(saida.v); };
        tx.onabort = function () { nok(traduzir(falha || tx.error)); };
        try { fn(loja(STORE), falhar, saida, loja); } catch (e) { falhar(e); }
      });
    }
    return abrir().then(function (db) { return rodar(db); }, function (e) { throw traduzir(e); });
  }

  function aoLer(rq, falhar, fn) {
    rq.onsuccess = function () { try { fn(rq.result); } catch (e) { falhar(e); } };
  }
  // Várias leituras em paralelo: fn recebe a lista de resultados, na ordem, quando a última chega.
  function aoLerTodos(rqs, falhar, fn) {
    var faltam = rqs.length, r = [];
    rqs.forEach(function (rq, i) { rq.onsuccess = function () { r[i] = rq.result; if (--faltam === 0) { try { fn(r); } catch (e) { falhar(e); } } }; });
  }
  function porData(a, b) { return b.atualizadoEm - a.atualizadoEm || (a.id < b.id ? -1 : 1); }
  function mudou(msg) { var e = new Error(msg); e.mudouEmOutraAba = true; return e; }
  function semLimite(max, chave) { var e = erro(t(chave || "dados.limite", { max: max })); e.limite = true; return e; }

  api.lerItem = function (id) {
    return transacao("readonly", function (s, falhar, saida) { aoLer(s.get(id), falhar, function (r) { saida.v = r || null; }); });
  };
  api.listarItens = function () {
    return transacao("readonly", function (s, falhar, saida) { aoLer(s.getAll(), falhar, function (r) { saida.v = r.sort(porData); }); });
  };
  api.lerRegistro = function (loja, id) {
    return transacao("readonly", function (s, falhar, saida, L) { if (!VALIDAR[loja]) throw erro(t("armazenamento.erro.loja")); aoLer(L(loja).get(id), falhar, function (r) { saida.v = r || null; }); });
  };
  api.listarRegistros = function (loja) {
    return transacao("readonly", function (s, falhar, saida, L) { if (!VALIDAR[loja]) throw erro(t("armazenamento.erro.loja")); aoLer(L(loja).getAll(), falhar, function (r) { saida.v = r.sort(porData); }); });
  };
  // As quatro listas de uma vez (numa só transação): é o que o Exportar e a conferência leem.
  api.listarTudo = function () {
    return transacao("readonly", function (s, falhar, saida, L) {
      aoLerTodos(LOJAS.map(function (l) { return L(l).getAll(); }), falhar, function (r) { saida.v = {}; LOJAS.forEach(function (l, i) { saida.v[l] = r[i].sort(porData); }); });
    });
  };
  // Só a contagem de cada loja (sem ler comprovante nenhum): o que o lembrete de backup e a conferência precisam.
  api.contar = function () {
    return transacao("readonly", function (s, falhar, saida, L) {
      aoLerTodos(LOJAS.map(function (l) { return L(l).count(); }), falhar, function (r) { saida.v = { total: 0 }; LOJAS.forEach(function (l, i) { saida.v[l] = r[i]; saida.v.total += r[i]; }); });
    });
  };
  // Tamanho estimado dos comprovantes dentro do arquivo de backup (base64: 4 bytes a cada 3), para avisar antes do teto; lê um por vez.
  api.pesoComprovantes = function () {
    return transacao("readonly", function (s, falhar, saida, L) {
      var soma = 0, rq = L("comprovantes").openCursor();
      rq.onsuccess = function () { var c = rq.result; if (c) { soma += Math.ceil(c.value.bytes / 3) * 4; c.continue(); } else saida.v = soma; };
      rq.onerror = function () { falhar(rq.error); };
    });
  };
  // Contagem e assinatura de tudo (a que o "Apagar tudo" confere); `itens` e `assinatura` como sempre, mais as outras lojas.
  api.contarTudo = function () {
    return api.listarTudo().then(function (l) {
      var c = { itens: l.itens.length, garantias: l.garantias.length, chamados: l.chamados.length, comprovantes: l.comprovantes.length, assinatura: assinaturaTudo(l) };
      c.total = c.itens + c.garantias + c.chamados + c.comprovantes;
      return c;
    });
  };

  ModArmazenamentoGravar.gravar(t, LOJAS, MAX_REGISTROS, MSG_OUTRA_ABA, MSG_APAGAR_MUDOU, erro, ehObj, EDITAVEIS, validarItem, validarGarantia, validarChamado, validarComprovante, VALIDAR, EDITAVEIS_DE, conferirEsperado, proximoCarimbo, novoId, assinaturaTudo, api, transacao, aoLer, aoLerTodos, mudou, semLimite);

  return api;
});
