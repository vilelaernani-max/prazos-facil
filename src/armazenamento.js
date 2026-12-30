// Armazenamento em IndexedDB: quatro lojas (keyPath "id"): "itens", "garantias", "chamados" e "comprovantes" (docs/modelo-de-dados.md); cada registro tem `rev` (inteiro que sobe a cada gravação).
// O campo `texto` do item é o NOME dele (nome do campo do molde, mantido: backups e telas antigas continuam valendo).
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
  function ehId(v) { return typeof v === "string" && FORMATO_ID.test(v); }
  function opcional(r, k, ok) { if (r[k] !== undefined && !ok(r[k])) throw erro(t("armazenamento.erro.fora", { campo: k })); }
  // O que todo registro tem: objeto simples, só campos conhecidos, id, carimbos e `rev`.
  function validarBase(r, campos) {
    if (!ehObj(r)) throw erro(t("armazenamento.erro.objeto"));
    if (Object.getPrototypeOf(r) !== Object.prototype && Object.getPrototypeOf(r) !== null) throw erro(t("armazenamento.erro.tipo"));
    Object.getOwnPropertyNames(r).forEach(function (k) { if (campos.indexOf(k) === -1) throw erro(t("armazenamento.erro.campo", { campo: k })); });
    if (!ehId(r.id)) throw erro(t("armazenamento.erro.id"));
    if (!carimboOk(r.criadoEm)) throw erro(t("armazenamento.erro.criado"));
    if (!carimboOk(r.atualizadoEm)) throw erro(t("armazenamento.erro.atualizado"));
    if (r.atualizadoEm < r.criadoEm) throw erro(t("armazenamento.erro.ordem"));
    opcional(r, "rev", carimboOk);
  }
  function validarGarantia(g) {
    validarBase(g, CAMPOS.garantias);
    if (!ehId(g.itemId)) throw erro(t("armazenamento.erro.fora", { campo: "itemId" }));
    if (TIPOS_GARANTIA.indexOf(g.tipo) === -1) throw erro(t("armazenamento.erro.fora", { campo: "tipo" }));
    if (!dataOk(g.inicio)) throw erro(t("armazenamento.erro.fora", { campo: "inicio" }));
    if ((g.fim === undefined) === (g.meses === undefined)) throw erro(t("armazenamento.erro.fim-ou-meses"));
    opcional(g, "fim", function (v) { return dataOk(v) && v >= g.inicio; });   // o fim vale até o último dia: início e fim no mesmo dia é uma garantia de um dia
    opcional(g, "meses", function (v) { return Number.isSafeInteger(v) && v >= 1 && v <= MAX_MESES; });
    opcional(g, "quem", function (v) { return textoOk(v, MAX.quem, true); });
    return g;
  }
  function validarChamado(c) {
    validarBase(c, CAMPOS.chamados);
    if (!textoOk(c.disse, MAX.disse, false)) throw erro(t("armazenamento.erro.fora", { campo: "disse" }));
    if (!carimboOk(c.instante)) throw erro(t("armazenamento.erro.fora", { campo: "instante" }));
    opcional(c, "itemId", ehId);
    opcional(c, "empresa", function (v) { return textoOk(v, MAX.empresa, true); });
    opcional(c, "protocolo", function (v) { return textoOk(v, MAX.protocolo, true); });
    opcional(c, "canal", function (v) { return CANAIS.indexOf(v) !== -1; });
    opcional(c, "com", function (v) { return textoOk(v, MAX.com, true); });
    opcional(c, "orientacao", function (v) { return textoOk(v, MAX.orientacao, false); });
    opcional(c, "prazo", dataOk);
    return c;
  }
  var BASE64 = /^[A-Za-z0-9+/]*={0,2}$/;
  // Os primeiros bytes do arquivo dizem o que ele é; o `tipo` declarado tem de bater (SVG e HTML começam com "<" e nunca batem).
  function assinaturaDoArquivo(dados) {
    try {
      var b = atob(dados.slice(0, 16));
      if (b.charCodeAt(0) === 0xFF && b.charCodeAt(1) === 0xD8 && b.charCodeAt(2) === 0xFF) return "image/jpeg";
      if (b.slice(0, 8) === "\x89PNG\r\n\x1a\n") return "image/png";
      if (b.slice(0, 5) === "%PDF-") return "application/pdf";
    } catch (e) { /* base64 quebrado: nenhum tipo */ }
    return null;
  }
  function validarComprovante(c) {
    validarBase(c, CAMPOS.comprovantes);
    if ((c.itemId === undefined) === (c.chamadoId === undefined)) throw erro(t("armazenamento.erro.dono"));
    opcional(c, "itemId", ehId); opcional(c, "chamadoId", ehId);
    if (TIPOS_ARQUIVO.indexOf(c.tipo) === -1) throw erro(t("armazenamento.erro.arquivo-tipo"));
    if (!textoOk(c.nome, MAX.arquivo, true)) throw erro(t("armazenamento.erro.fora", { campo: "nome" }));
    if (!Number.isSafeInteger(c.bytes) || c.bytes < 1) throw erro(t("armazenamento.erro.fora", { campo: "bytes" }));
    if (c.bytes > MAX_COMPROVANTE_BYTES) throw erro(t("armazenamento.erro.arquivo-grande", { max: MAX_COMPROVANTE_BYTES / 1048576 }));
    if (typeof c.dados !== "string" || c.dados.length !== Math.ceil(c.bytes / 3) * 4 || !BASE64.test(c.dados)) throw erro(t("armazenamento.erro.fora", { campo: "dados" }));
    var enchimento = c.dados.length - c.dados.replace(/=+$/, "").length;
    if (c.dados.length / 4 * 3 - enchimento !== c.bytes) throw erro(t("armazenamento.erro.fora", { campo: "bytes" }));
    if (assinaturaDoArquivo(c.dados) !== c.tipo) throw erro(t("armazenamento.erro.arquivo-tipo"));
    return c;
  }
  var VALIDAR = { itens: validarItem, garantias: validarGarantia, chamados: validarChamado, comprovantes: validarComprovante };
  var EDITAVEIS_DE = {};
  LOJAS.forEach(function (l) { EDITAVEIS_DE[l] = l === "itens" ? EDITAVEIS : CAMPOS[l].filter(function (k) { return ["id", "criadoEm", "atualizadoEm", "rev"].indexOf(k) === -1; }); });

  // Prepara os dados de um backup para restaurar: tudo ou nada.
  // Backup sem uma lista (molde 0.1.0 não tem garantias, chamados nem comprovantes) vira lista vazia. A `rev` do arquivo não vale (nem sai no arquivo): quem restaura dá a sua.
  // Cada garantia, chamado ou comprovante aponta para um item ou chamado que está no mesmo arquivo: referência solta recusa o arquivo todo.
  function prepararImportacao(dados) {
    if (!ehObj(dados)) throw erro(t("backup.erro.sem-dados"));
    var saida = {}, ids = {};
    LOJAS.forEach(function (loja) {
      var lista = dados[loja] === undefined ? [] : dados[loja];
      if (!Array.isArray(lista)) throw erro(t(loja === "itens" ? "armazenamento.erro.lista" : "armazenamento.erro.lista-de", { lista: loja }));
      if (lista.length > MAX_REGISTROS[loja]) throw erro(t(loja === "itens" ? "armazenamento.erro.demais" : "armazenamento.erro.demais-de", { max: MAX_REGISTROS[loja], lista: loja }));
      var vistos = new Set(); // Set, não objeto: id "constructor" ou "__proto__" é id válido
      lista.forEach(function (r) {
        VALIDAR[loja](r);
        if (vistos.has(r.id)) throw erro(t("armazenamento.erro.repetido"));
        vistos.add(r.id);
      });
      ids[loja] = vistos;
      saida[loja] = lista.map(function (r) { var o = {}; CAMPOS[loja].forEach(function (k) { if (k !== "rev" && r[k] !== undefined) o[k] = r[k]; }); return o; });
    });
    function aponta(lista, campo, para) { saida[lista].forEach(function (r) { if (r[campo] !== undefined && !ids[para].has(r[campo])) throw erro(t("armazenamento.erro.orfao", { lista: lista })); }); }
    aponta("garantias", "itemId", "itens"); aponta("chamados", "itemId", "itens"); aponta("comprovantes", "itemId", "itens"); aponta("comprovantes", "chamadoId", "chamados");
    // Coerência entre registros: a garantia legal de um item é uma só (a tela só calcula uma; o app nunca grava duas).
    var legais = new Set();
    saida.garantias.forEach(function (g) { if (g.tipo !== "legal") return; if (legais.has(g.itemId)) throw erro(t("armazenamento.erro.legal-repetida")); legais.add(g.itemId); });
    return saida;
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
  // A assinatura de tudo: a dos itens (como sempre) e, só se houver, a de cada outra lista. Banco só com itens dá a mesma de antes.
  function assinaturaTudo(l) {
    return assinatura(l.itens) + ["garantias", "chamados", "comprovantes"].map(function (k) { return l[k].length ? "#" + k + ":" + assinatura(l[k]) : ""; }).join("");
  }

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

  // entrada: { id?, texto }; opcoes.esperado obrigatório (ver topo). Devolve o item gravado.
  // opcoes.limite (número): item NOVO só entra se já houver menos que `limite` itens, conferido na mesma transação (duas abas não passam do limite juntas).
  // opcoes.mover ([{ g: garantia lida, inicio }]): garantias que mudam de início junto com o item, na mesma transação; se uma mudou em outra aba, nada é gravado.
  api.salvarItem = function (entrada, opcoes) {
    return transacao("readwrite", function (s, falhar, saida, L) {
      if (!ehObj(entrada)) throw erro(t("armazenamento.erro.objeto"));
      var esperado = opcoes ? opcoes.esperado : undefined;
      var id = entrada.id || novoId();
      aoLer(s.get(id), falhar, function (atual) {
        if (!conferirEsperado(atual, esperado)) throw mudou(atual ? MSG_OUTRA_ABA : t("armazenamento.apagado-outra-aba"));
        var agora = Date.now();
        var item = { id: id, criadoEm: atual ? atual.criadoEm : proximoCarimbo(agora, 0), atualizadoEm: proximoCarimbo(agora, atual ? atual.atualizadoEm : 0), rev: (atual && atual.rev || 0) + 1 };
        EDITAVEIS.forEach(function (k) { var v = k in entrada ? entrada[k] : atual && atual[k]; if (v !== undefined && v !== null) item[k] = v; });   // o que a gravação não traz fica como está; null apaga
        validarItem(item);
        function gravar() { s.put(item); saida.v = item; }
        if (!atual && opcoes && opcoes.limite !== undefined && opcoes.limite !== null) aoLer(s.count(), falhar, function (n) { if (n >= opcoes.limite) throw semLimite(opcoes.limite); gravar(); });
        else if (opcoes && opcoes.mover && opcoes.mover.length) aoLerTodos(opcoes.mover.map(function (m) { return L("garantias").get(m.g.id); }), falhar, function (gs) {
          gs.forEach(function (g, i) {
            if (!conferirEsperado(g, opcoes.mover[i].g)) { var e = new Error(t("armazenamento.garantia-mudou")); e.regra = true; throw e; }
            L("garantias").put(validarGarantia(Object.assign({}, g, { inicio: opcoes.mover[i].inicio, atualizadoEm: proximoCarimbo(agora, g.atualizadoEm), rev: (g.rev || 0) + 1 })));
          });
          gravar();
        });
        else gravar();
      });
    });
  };

  // Garantia, chamado ou comprovante (nunca item: esse é o salvarItem). Mesma regra de duas abas e mesma mescla por campo; o item ou chamado a que o registro se liga tem de existir na mesma transação.
  api.salvarRegistro = function (loja, entrada, opcoes) {
    return transacao("readwrite", function (s, falhar, saida, L) {
      if (loja === "itens" || !VALIDAR[loja]) throw erro(t("armazenamento.erro.loja"));
      if (!ehObj(entrada)) throw erro(t("armazenamento.erro.objeto"));
      var esperado = opcoes ? opcoes.esperado : undefined, st = L(loja), id = entrada.id || novoId();
      aoLer(st.get(id), falhar, function (atual) {
        if (!conferirEsperado(atual, esperado)) throw mudou(atual ? MSG_OUTRA_ABA : t("armazenamento.apagado-outra-aba"));
        var agora = Date.now();
        var reg = { id: id, criadoEm: atual ? atual.criadoEm : proximoCarimbo(agora, 0), atualizadoEm: proximoCarimbo(agora, atual ? atual.atualizadoEm : 0), rev: (atual && atual.rev || 0) + 1 };
        EDITAVEIS_DE[loja].forEach(function (k) { var v = k in entrada ? entrada[k] : atual && atual[k]; if (v !== undefined && v !== null) reg[k] = v; });
        VALIDAR[loja](reg);
        var pais = [];   // [loja, id] que têm de existir
        if (reg.itemId !== undefined) pais.push(["itens", reg.itemId]);
        if (reg.chamadoId !== undefined) pais.push(["chamados", reg.chamadoId]);
        function gravar() { st.put(reg); saida.v = reg; }
        function contar() { if (atual) return gravar(); aoLer(st.count(), falhar, function (n) { if (n >= MAX_REGISTROS[loja]) throw erro(t("armazenamento.erro.demais-de", { max: MAX_REGISTROS[loja], lista: loja })); gravar(); }); }
        if (!pais.length) return contar();
        aoLerTodos(pais.map(function (p) { return L(p[0]).get(p[1]); }), falhar, function (r) {
          if (r.some(function (x) { return !x; })) throw erro(t("armazenamento.erro.sem-pai"));
          contar();
        });
      });
    });
  };

  // Tira o item e o que é só dele (garantias e comprovantes); os chamados dele ficam, avulsos. Devolve true (ou false se o item já não existia); com opcoes.copia = true devolve a cópia do que saiu, para o Desfazer.
  api.apagarItem = function (id, opcoes) {
    return transacao("readwrite", function (s, falhar, saida, L) {
      var esperado = opcoes ? opcoes.esperado : undefined;
      aoLer(s.get(id), falhar, function (atual) {
        if (!atual) { saida.v = false; return; }
        if (!conferirEsperado(atual, esperado)) throw mudou(MSG_APAGAR_MUDOU);
        aoLerTodos([L("garantias").getAll(), L("comprovantes").getAll(), L("chamados").getAll(), s.count()], falhar, function (r) {
          var meus = function (x) { return x.itemId === id; }, gs = r[0].filter(meus), cs = r[1].filter(meus), ch = r[2].filter(meus), agora = Date.now();
          gs.forEach(function (g) { L("garantias").delete(g.id); });
          cs.forEach(function (c) { L("comprovantes").delete(c.id); });
          ch.forEach(function (c) { var o = Object.assign({}, c); delete o.itemId; o.atualizadoEm = proximoCarimbo(agora, c.atualizadoEm); o.rev = (c.rev || 0) + 1; L("chamados").put(validarChamado(o)); });
          s.delete(id);
          saida.v = opcoes && opcoes.copia ? { loja: "itens", registro: atual, garantias: gs, comprovantes: cs, desligados: ch.map(function (c) { return c.id; }), itensAntes: r[3] } : true;
        });
      });
    });
  };

  // Garantia, chamado ou comprovante: o chamado leva os comprovantes dele. Mesma devolução do apagarItem.
  api.apagarRegistro = function (loja, id, opcoes) {
    return transacao("readwrite", function (s, falhar, saida, L) {
      if (loja === "itens" || !VALIDAR[loja]) throw erro(t("armazenamento.erro.loja"));
      var esperado = opcoes ? opcoes.esperado : undefined, st = L(loja);
      aoLer(st.get(id), falhar, function (atual) {
        if (!atual) { saida.v = false; return; }
        if (!conferirEsperado(atual, esperado)) throw mudou(MSG_APAGAR_MUDOU);
        function fim(cs) {
          cs.forEach(function (c) { L("comprovantes").delete(c.id); });
          st.delete(id);
          saida.v = opcoes && opcoes.copia ? { loja: loja, registro: atual, garantias: [], comprovantes: cs, desligados: [], itensAntes: 0 } : true;
        }
        if (loja !== "chamados") return fim([]);
        aoLer(L("comprovantes").getAll(), falhar, function (todos) { fim(todos.filter(function (c) { return c.chamadoId === id; })); });
      });
    });
  };

  // Desfazer: devolve o que o apagarItem/apagarRegistro tiraram (a `copia`). Recusa se já existe registro com o mesmo id e, no item, se passaria do limite (opcoes.limite): a vaga que o apagar liberou pode já ter sido usada,
  // salvo se a pessoa tinha mais itens do que o limite antes de apagar (veio do pago): então volta até o que tinha. Os chamados que o item tinha voltam a ele, se ainda estão avulsos.
  api.desfazerApagar = function (copia, opcoes) {
    return transacao("readwrite", function (s, falhar, saida, L) {
      if (!ehObj(copia) || !VALIDAR[copia.loja] || !ehObj(copia.registro) || !Array.isArray(copia.garantias) || !Array.isArray(copia.comprovantes) || !Array.isArray(copia.desligados)) throw erro(t("armazenamento.erro.copia"));
      var loja = copia.loja, st = L(loja), agora = Date.now();
      VALIDAR[loja](copia.registro); copia.garantias.forEach(validarGarantia); copia.comprovantes.forEach(validarComprovante);
      var reg = Object.assign({}, copia.registro, { rev: Math.max(copia.registro.rev || 0, 0) + 1 });
      aoLerTodos([st.get(reg.id), s.count(), s.get(reg.itemId || "-"), L("chamados").get(reg.chamadoId || "-"), L("comprovantes").count(), L("garantias").count(), L("chamados").count()].concat(copia.desligados.map(function (id) { return L("chamados").get(id); }), copia.garantias.map(function (g) { return L("garantias").get(g.id); }), copia.comprovantes.map(function (c) { return L("comprovantes").get(c.id); })), falhar, function (r) {
        // Registro que voltaria por cima de outro com o mesmo id (recriado em outra aba ou por um restaurar): recusa tudo, nada volta pela metade.
        if (r[0] || r.slice(7 + copia.desligados.length).some(Boolean)) throw erro(t("armazenamento.erro.desfazer-existe"));
        // O que volta também respeita o teto de cada lista (o 201º comprovante não entra por aqui).
        [["comprovantes", r[4], copia.comprovantes.length + (loja === "comprovantes" ? 1 : 0)], ["garantias", r[5], copia.garantias.length + (loja === "garantias" ? 1 : 0)], ["chamados", r[6], loja === "chamados" ? 1 : 0]].forEach(function (x) {
          if (x[1] + x[2] > MAX_REGISTROS[x[0]]) throw erro(t("armazenamento.erro.demais-de", { max: MAX_REGISTROS[x[0]], lista: x[0] }));
        });
        if (loja === "itens") {
          var teto = Math.max(opcoes && opcoes.limite !== undefined && opcoes.limite !== null ? opcoes.limite : Infinity, copia.itensAntes || 0);
          if (r[1] >= teto) throw semLimite(opcoes.limite);
        } else if (loja === "chamados") {
          if (reg.itemId !== undefined && !r[2]) delete reg.itemId;   // o item que ele tinha já não existe: volta avulso
        } else if (!r[2] && reg.itemId !== undefined || !r[3] && reg.chamadoId !== undefined) throw erro(t("armazenamento.erro.sem-pai"));
        VALIDAR[loja](reg); st.put(reg);
        copia.garantias.forEach(function (g) { L("garantias").put(Object.assign({}, g, { rev: (g.rev || 0) + 1 })); });
        copia.comprovantes.forEach(function (c) { L("comprovantes").put(Object.assign({}, c, { rev: (c.rev || 0) + 1 })); });
        r.slice(7, 7 + copia.desligados.length).forEach(function (c) { if (c && c.itemId === undefined && loja === "itens") L("chamados").put(validarChamado(Object.assign({}, c, { itemId: reg.id, atualizadoEm: proximoCarimbo(agora, c.atualizadoEm), rev: (c.rev || 0) + 1 }))); });
        saida.v = reg;
      });
    });
  };

  // opcoes.esperado: assinatura lida na confirmação (contarTudo().assinatura). Apaga as quatro lojas; devolve quantos registros apagou.
  api.apagarTudo = function (opcoes) {
    return transacao("readwrite", function (s, falhar, saida, L) {
      aoLerTodos(LOJAS.map(function (l) { return L(l).getAll(); }), falhar, function (r) {
        if (!opcoes || typeof opcoes.esperado !== "string") throw erro(t("armazenamento.erro.assinatura"));
        var l = {}; LOJAS.forEach(function (n, i) { l[n] = r[i]; });
        if (assinaturaTudo(l) !== opcoes.esperado) throw mudou(MSG_APAGAR_MUDOU);
        LOJAS.forEach(function (n) { L(n).clear(); });
        saida.v = r.reduce(function (a, x) { return a + x.length; }, 0);
      });
    });
  };

  // Restauração: troca TUDO numa só transação (falhou, nada muda). `pacote` vem de prepararImportacao. Cada registro volta com `rev` nova, acima de qualquer uma que outra aba possa ter lido: a tela velha é recusada.
  // Devolve quantos ITENS voltaram (o que a mensagem de restaurado conta). opcoes.esperado: assinatura lida na confirmação; se os dados mudaram depois dela, nada é trocado.
  api.substituirTudo = function (pacote, opcoes) {
    return transacao("readwrite", function (s, falhar, saida, L) {
      LOJAS.forEach(function (l) { (pacote[l] || []).forEach(VALIDAR[l]); });
      aoLerTodos(LOJAS.map(function (l) { return L(l).getAll(); }), falhar, function (atuais) {
        if (opcoes && opcoes.esperado !== undefined) {
          var agora = {}; LOJAS.forEach(function (n, i) { agora[n] = atuais[i]; });
          if (assinaturaTudo(agora) !== opcoes.esperado) throw mudou(t("backup.restaurar-mudou"));
        }
        // Plano grátis (opcoes.limite): o arquivo não traz mais itens do que o limite, salvo se a pessoa já tem mais (veio do pago: mantém o que cadastrou, como no Desfazer).
        if (opcoes && opcoes.limite !== undefined && opcoes.limite !== null && pacote.itens.length > Math.max(opcoes.limite, atuais[0].length)) throw semLimite(opcoes.limite, "dados.limite-restaurar");
        var rev = Math.max.apply(null, [Date.now()].concat([].concat.apply([], atuais).map(function (a) { return a.rev || 0; })));
        LOJAS.forEach(function (l) { L(l).clear(); });
        LOJAS.forEach(function (l) { (pacote[l] || []).forEach(function (it) { L(l).put(Object.assign({}, it, { rev: ++rev })); }); });
        saida.v = pacote.itens.length;
      });
    });
  };

  return api;
});
