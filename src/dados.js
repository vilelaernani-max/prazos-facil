// Dados do Prazos Fácil, sem tela: criar, editar, apagar (com Desfazer) e listar Item, Garantia, Chamado e Comprovante, e a regra do plano grátis.
// Tudo passa pelo Armazenamento (único arquivo que mexe no IndexedDB). Aqui entram as regras do app: texto limpo antes de gravar, campo em branco que apaga, o limite de itens e o chamado avulso que se liga a um item.
// Plano: 'gratis' guarda 5 itens; 'pago' não tem limite. Chamado nunca é limitado. Quem cai do pago mantém o que tem (só o item NOVO é recusado). A tela e a cobrança vêm em outras tarefas: quem chama diz o plano.
// Erro de regra: Error em português com `regra = true` (e `limite = true` no limite do plano, `mudouEmOutraAba = true` quando outra aba mexeu antes). Erro de quem chama (plano ou argumento inválido): RangeError.
(function (raiz, fabrica) {
  var D = fabrica(raiz.Idioma || require("./idioma.js"), raiz.LimparTexto || require("./limpar-texto.js"), raiz.Armazenamento || require("./armazenamento.js"));
  if (typeof module === "object" && module.exports) module.exports = D;
  else raiz.Dados = D;
})(this, function (Idioma, LimparTexto, Armazenamento) {
  var t = Idioma.t, A = Armazenamento;
  var LIMITE_GRATIS = 5, PLANOS = ["gratis", "pago"];
  // Campo de texto livre -> uma linha (true) ou várias (false). Normaliza antes de gravar; em branco apaga o campo.
  var TEXTOS = {
    itens: { texto: true, loja: true, nota: false },
    garantias: { quem: true },
    chamados: { empresa: true, protocolo: true, com: true, disse: false, orientacao: false },
    comprovantes: { nome: true }
  };

  function plano(p) { if (PLANOS.indexOf(p) === -1) throw new RangeError("dados:plano-invalido"); return p; }
  function limiteDe(p) { return plano(p) === "gratis" ? LIMITE_GRATIS : null; }
  // Cabe mais um item? `quantidade` é quantos itens a pessoa já tem.
  function podeCadastrarItem(p, quantidade) {
    plano(p);
    if (!Number.isSafeInteger(quantidade) || quantidade < 0) throw new RangeError("dados:quantidade-invalida");
    return p === "pago" || quantidade < LIMITE_GRATIS;
  }

  function regra(msg) { var e = new Error(t("armazenamento.gravar", { motivo: msg })); e.regra = true; e.detalhe = msg; return e; }
  // Copia só o que veio, com o texto limpo (NFC, espaços, invisíveis); "" depois de limpo vira null, que apaga o campo.
  function limpar(loja, campos) {
    if (campos === null || typeof campos !== "object" || Array.isArray(campos)) throw new RangeError("dados:campos-invalidos");
    var o = Object.assign({}, campos), k = TEXTOS[loja];
    Object.keys(k).forEach(function (c) {
      if (typeof o[c] === "string") { o[c] = LimparTexto.limparTexto(o[c], { umaLinha: k[c] }); if (o[c] === "" && c !== "texto" && c !== "disse") o[c] = null; }
    });
    return o;
  }
  function esperadoDe(opcoes) { return opcoes ? opcoes.esperado : undefined; }

  // ---------- item ----------
  // campos: { tipo: 'compra'|'servico', texto (o nome), loja, dataCompra, dataRecebimento, duravel (obrigatório na compra), valor (centavos), nota }.
  function criarItem(campos, opcoes) {
    var c = limpar("itens", campos), limite = limiteDe(opcoes && opcoes.plano);
    delete c.id;
    if (A.TIPOS_ITEM.indexOf(c.tipo) === -1) return Promise.reject(regra(t("dados.erro.tipo")));
    if (c.tipo === "compra" && typeof c.duravel !== "boolean") return Promise.reject(regra(t("dados.erro.duravel")));
    return A.salvarItem(c, { esperado: null, limite: limite });
  }
  function editarItem(id, campos, opcoes) { var c = limpar("itens", campos); c.id = id; return A.salvarItem(c, { esperado: esperadoDe(opcoes), mover: opcoes && opcoes.mover }); }
  // Devolve a cópia do que saiu (item, garantias, comprovantes e os chamados que ficaram avulsos): é o que `desfazer` recebe.
  function apagarItem(id, opcoes) { return A.apagarItem(id, { esperado: esperadoDe(opcoes), copia: true }).then(function (c) { return c === false ? null : c; }); }
  function lerItem(id) { return A.lerItem(id); }
  function listarItens() { return A.listarItens(); }
  function contarItens() { return A.contar().then(function (c) { return c.itens; }); }
  // { limite (null no pago), itens, podeCadastrar }
  function situacao(p) { return contarItens().then(function (n) { return { limite: limiteDe(p), itens: n, podeCadastrar: podeCadastrarItem(p, n) }; }); }

  // ---------- garantia ----------
  // campos: { tipo: 'legal'|'contratual'|'estendida', inicio, fim OU meses, quem }.
  // A garantia legal de um item é uma só (a mesma regra e o mesmo erro do backup, em armazenamento.js): a camada de dados recusa a segunda, sem depender da tela.
  function criarGarantia(itemId, campos) {
    var c = limpar("garantias", campos); delete c.id; c.itemId = itemId;
    if (c.tipo !== "legal") return A.salvarRegistro("garantias", c, { esperado: null });
    return listarGarantias(itemId).then(function (l) {
      if (l.some(function (g) { return g.tipo === "legal"; })) throw regra(t("armazenamento.erro.legal-repetida"));
      return A.salvarRegistro("garantias", c, { esperado: null });
    });
  }
  function editarGarantia(id, campos, opcoes) { var c = limpar("garantias", campos); c.id = id; return A.salvarRegistro("garantias", c, { esperado: esperadoDe(opcoes) }); }
  function apagarGarantia(id, opcoes) { return A.apagarRegistro("garantias", id, { esperado: esperadoDe(opcoes), copia: true }).then(function (c) { return c === false ? null : c; }); }
  function listarGarantias(itemId) {
    return A.listarRegistros("garantias").then(function (l) { return itemId === undefined ? l : l.filter(function (g) { return g.itemId === itemId; }); });
  }

  // ---------- chamado ----------
  // campos: { disse (obrigatório), empresa, protocolo (até 60), canal, com, orientacao, prazo (data), itemId, instante (ms; sem ele vale agora) }.
  function criarChamado(campos, agora) {
    var c = limpar("chamados", campos);
    delete c.id;
    if (c.instante === undefined) c.instante = agora === undefined ? Date.now() : agora;   // `agora` só nos testes; o app deixa o relógio
    return A.salvarRegistro("chamados", c, { esperado: null });
  }
  function editarChamado(id, campos, opcoes) { var c = limpar("chamados", campos); c.id = id; return A.salvarRegistro("chamados", c, { esperado: esperadoDe(opcoes) }); }
  // CA-8: o chamado avulso passa a fazer parte da linha do tempo do item (e some dos avulsos). `desligarChamado` o solta de novo.
  function ligarChamado(id, itemId, opcoes) { return A.salvarRegistro("chamados", { id: id, itemId: itemId }, { esperado: esperadoDe(opcoes) }); }
  function desligarChamado(id, opcoes) { return A.salvarRegistro("chamados", { id: id, itemId: null }, { esperado: esperadoDe(opcoes) }); }
  function apagarChamado(id, opcoes) { return A.apagarRegistro("chamados", id, { esperado: esperadoDe(opcoes), copia: true }).then(function (c) { return c === false ? null : c; }); }
  // filtro: { itemId } só os do item; { avulsos: true } só os sem item. Mais recente primeiro (pelo instante do contato).
  function listarChamados(filtro) {
    filtro = filtro || {};
    return A.listarRegistros("chamados").then(function (l) {
      return l.filter(function (c) { return filtro.itemId !== undefined ? c.itemId === filtro.itemId : filtro.avulsos ? c.itemId === undefined : true; })
        .sort(function (a, b) { return b.instante - a.instante || (a.id < b.id ? -1 : 1); });
    });
  }

  // ---------- comprovante ----------
  function paraBase64(u8) {
    var p = [];
    for (var i = 0; i < u8.length; i += 8192) p.push(String.fromCharCode.apply(null, u8.subarray(i, i + 8192)));
    return btoa(p.join(""));
  }
  function deBase64(s) {
    var b = atob(s), u = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  }
  // campos: { itemId OU chamadoId, tipo ('image/jpeg'|'image/png'|'application/pdf'), nome, conteudo (Uint8Array) }. Tamanho máximo: Armazenamento.MAX_COMPROVANTE_BYTES (2 MiB).
  function criarComprovante(campos) {
    if (campos === null || typeof campos !== "object" || !(campos.conteudo instanceof Uint8Array)) throw new RangeError("dados:conteudo-invalido");
    if (campos.conteudo.length > A.MAX_COMPROVANTE_BYTES) return Promise.reject(regra(t("armazenamento.erro.arquivo-grande", { max: A.MAX_COMPROVANTE_BYTES / 1048576 })));
    var c = limpar("comprovantes", campos);
    delete c.id; delete c.conteudo;
    c.bytes = campos.conteudo.length;
    c.dados = paraBase64(campos.conteudo);
    return A.salvarRegistro("comprovantes", c, { esperado: null });
  }
  function lerComprovante(id) { return A.lerRegistro("comprovantes", id); }
  function bytesDoComprovante(reg) { return deBase64(reg.dados); }
  function apagarComprovante(id, opcoes) { return A.apagarRegistro("comprovantes", id, { esperado: esperadoDe(opcoes), copia: true }).then(function (c) { return c === false ? null : c; }); }
  // filtro: { itemId } ou { chamadoId }.
  function listarComprovantes(filtro) {
    filtro = filtro || {};
    return A.listarRegistros("comprovantes").then(function (l) {
      return l.filter(function (c) { return filtro.itemId !== undefined ? c.itemId === filtro.itemId : filtro.chamadoId !== undefined ? c.chamadoId === filtro.chamadoId : true; });
    });
  }

  // ---------- desfazer e apagar tudo ----------
  // `copia`: o que apagarItem, apagarChamado, apagarGarantia ou apagarComprovante devolveram. No item, o plano grátis só deixa voltar se ainda houver vaga (ou se a pessoa já tinha mais, vinda do pago).
  function desfazer(copia, opcoes) { return A.desfazerApagar(copia, { limite: limiteDe(opcoes && opcoes.plano) }); }
  // O "Apagar tudo" (a tela exige digitar APAGAR): lê a assinatura ao abrir a confirmação e a devolve ao confirmar; se outra aba mexeu no meio, nada é apagado.
  function assinatura() { return A.contarTudo().then(function (c) { return c.assinatura; }); }
  // Restaurar respeita o limite do plano grátis (o pago não tem); `assinatura` é a lida na confirmação.
  function restaurar(pacote, assinatura, p) { return A.substituirTudo(pacote, { esperado: assinatura, limite: limiteDe(p) }); }
  function apagarTudo(esperado) { return A.apagarTudo({ esperado: esperado }); }

  return {
    LIMITE_GRATIS: LIMITE_GRATIS, podeCadastrarItem: podeCadastrarItem, situacao: situacao,
    criarItem: criarItem, editarItem: editarItem, apagarItem: apagarItem, lerItem: lerItem, listarItens: listarItens, contarItens: contarItens,
    criarGarantia: criarGarantia, editarGarantia: editarGarantia, apagarGarantia: apagarGarantia, listarGarantias: listarGarantias,
    criarChamado: criarChamado, editarChamado: editarChamado, ligarChamado: ligarChamado, desligarChamado: desligarChamado, apagarChamado: apagarChamado, listarChamados: listarChamados,
    criarComprovante: criarComprovante, lerComprovante: lerComprovante, bytesDoComprovante: bytesDoComprovante, apagarComprovante: apagarComprovante, listarComprovantes: listarComprovantes,
    desfazer: desfazer, restaurar: restaurar, assinatura: assinatura, apagarTudo: apagarTudo, paraBase64: paraBase64, deBase64: deBase64
  };
});
