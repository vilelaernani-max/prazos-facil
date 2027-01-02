// Parte de armazenamento.js (a porta única).
(function (raiz, fabrica) {
  var M = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = M;
  else raiz.ArmazenamentoValidar = M;
})(this, function (raiz) {
  function fazer(validarItem, FORMATO_ID, erro, t, ehObj, carimboOk, CAMPOS, TIPOS_GARANTIA, dataOk, MAX_MESES, textoOk, MAX, CANAIS, TIPOS_ARQUIVO, MAX_COMPROVANTE_BYTES) {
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
    return { ehId: ehId, opcional: opcional, validarBase: validarBase, validarGarantia: validarGarantia, validarChamado: validarChamado, BASE64: BASE64, assinaturaDoArquivo: assinaturaDoArquivo, validarComprovante: validarComprovante, VALIDAR: VALIDAR };
  }
  return { fazer: fazer };
});
