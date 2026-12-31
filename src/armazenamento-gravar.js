// Parte de armazenamento.js (a porta única).
(function (raiz, fabrica) {
  var M = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = M;
  else raiz.ArmazenamentoGravar = M;
})(this, function (raiz) {
  function gravar(t, LOJAS, MAX_REGISTROS, MSG_OUTRA_ABA, MSG_APAGAR_MUDOU, erro, ehObj, EDITAVEIS, validarItem, validarGarantia, validarChamado, validarComprovante, VALIDAR, EDITAVEIS_DE, conferirEsperado, proximoCarimbo, novoId, assinaturaTudo, api, transacao, aoLer, aoLerTodos, mudou, semLimite) {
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
  }
  return { gravar: gravar };
});
