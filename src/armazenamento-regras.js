// Parte de armazenamento.js (a porta única).
(function (raiz, fabrica) {
  var M = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = M;
  else raiz.ArmazenamentoRegras = M;
})(this, function (raiz) {
  function fazer(ehObj, erro, t, LOJAS, MAX_REGISTROS, VALIDAR, CAMPOS, carimboOk, raiz) {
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
    return { prepararImportacao: prepararImportacao, conferirEsperado: conferirEsperado, proximoCarimbo: proximoCarimbo, novoId: novoId, assinatura: assinatura, assinaturaTudo: assinaturaTudo };
  }
  return { fazer: fazer };
});
