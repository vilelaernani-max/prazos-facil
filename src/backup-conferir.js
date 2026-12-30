// Conferir um backup (0.12.0), peça sob demanda: só baixa quando a pessoa toca "Conferir um backup" (src/app.js); fica fora do peso da abertura.
// LÊ e MOSTRA. NUNCA grava, restaura ou sobrescreve: nada aqui chama substituirTudo, salvarItem, localStorage ou IndexedDB de escrita (tests/conferir.test.mjs e tests/e2e/conferir.e2e.mjs provam).
// O backup já chega aberto: formato, app, versão do formato, tamanho e senha foram conferidos por Backup.importar e Backup.importarCifrado. Aqui entram o selo de integridade, o total declarado, cada item e a contagem.
(function (raiz, fabrica) {
  var C = fabrica(raiz, raiz.Idioma || require("./idioma.js"), raiz.Backup || require("./backup.js"), raiz.Restauro || require("./restauro.js"), raiz.Armazenamento || require("./armazenamento.js"));
  if (typeof module === "object" && module.exports) module.exports = C;
  else { raiz.BackupConferir = C; (raiz.PECAS = raiz.PECAS || {})["src/backup-conferir.js"] = "0.1.1"; }   // peça sob demanda: versão e registro no fim (src/app.js confere)
})(this, function (raiz, Idioma, Backup, Restauro, Armazenamento) {
  var t = Idioma.t;
  // Node (testes): os textos desta peça entram nos catálogos como entram no navegador (src/idiomas/sob-demanda/conferir.js).
  if (typeof module === "object" && module.exports) {
    var textos = require("./idiomas/sob-demanda/conferir.js");
    Object.keys(textos).forEach(function (l) { if (Idioma.catalogos[l]) Object.assign(Idioma.catalogos[l], textos[l]); });
  }

  // PONTOS DO APP: no app novo, troque estes quatro (o resto não muda).
  // validar: lança erro se o dado do backup não serve (a mesma regra do Restaurar); contar: a lista "o que conta" por tipo, cada um com `lista` (o nome da lista em `dados`); aparelho: o mesmo que há agora neste aparelho; selo: a versão do app que passou a gravar o selo.
  var Ponto = {
    selo: "0.1.0",   // o Prazos Fácil grava o selo desde a 0.1.0, a primeira versão: backup que se diz desta versão ou de uma mais nova e não tem selo está incompleto ou alterado
    semAntigo: true, // não existe backup legítimo sem selo (a 0.1.0 é a primeira): apagar ou baixar `versaoApp` não contorna a regra
    semContar: ["vistas"],   // lista que não é registro: as decisões marcadas como "Já resolvi"
    validar: function (dados) { Armazenamento.prepararImportacao(dados); },
    contar: function (dados) {
      return [["itens", "conferir.tipo-itens"], ["garantias", "conferir.tipo-garantias"], ["chamados", "conferir.tipo-chamados"], ["comprovantes", "conferir.tipo-comprovantes"]]
        .map(function (x) { return { rotulo: t(x[1]), lista: x[0], n: Array.isArray(dados[x[0]]) ? dados[x[0]].length : 0 }; });
    },
    aparelho: function () { return Armazenamento.contar().then(function (c) { return Ponto.contar({ itens: new Array(c.itens), garantias: new Array(c.garantias), chamados: new Array(c.chamados), comprovantes: new Array(c.comprovantes) }); }); }
  };

  function soma(tipos) { return tipos.reduce(function (a, x) { return a + x.n; }, 0); }
  function porTipo(tipos) { var o = {}; tipos.forEach(function (x) { o[x.lista] = x.n; }); return Restauro.quanto(o); }
  function igual(a, b) {
    if (a === null || typeof a !== "object" || Array.isArray(a)) return false;
    var ka = Object.keys(a).sort(), kb = Object.keys(b).sort();
    return ka.length === kb.length && ka.every(function (k, i) { return k === kb[i] && a[k] === b[k]; });
  }
  function partes(v) { return String(v).replace(/^v/i, "").split(".").map(function (p) { return parseInt(p, 10) || 0; }); }
  function maisNova(a, b) {   // "0.10.0" é mais nova que "0.9.0"; comparar como texto erra
    var x = partes(a), y = partes(b);
    for (var i = 0; i < Math.max(x.length, y.length); i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
    return false;
  }
  // O texto vem do arquivo (não confiável): só aparece o que tem forma de versão.
  function versaoLimpa(v) { return /^[0-9A-Za-z.+-]{1,32}$/.test(v) ? v : ""; }
  function curto(m) { m = String(m || ""); return m.length > 120 ? m.slice(0, 117) + "…" : m; }

  // `r` é o resultado de Backup.importar/importarCifrado (ok, com `envelope`).
  // Conta de verdade o que o arquivo traz; o total declarado (`totais`) só serve para conferir, nunca é mostrado no lugar da conta.
  function analisar(r, o) {
    o = o || Ponto;
    var env = r.envelope;
    if (env.selo !== undefined && env.selo !== Backup.selo(env)) return { erro: "selo" };
    if (env.selo === undefined && o.selo && (o.semAntigo || !maisNova(o.selo, r.versaoApp))) return { erro: "sem-selo" };   // diz ser de quem sempre grava o selo: incompleto ou alterado, não "versão antiga"
    if (env.totais !== undefined && !igual(env.totais, Backup.totais(r.dados))) return { erro: "totais" };
    try { o.validar(r.dados); } catch (e) { return { erro: "itens", motivo: curto(e.detalhe || e.message) }; }
    if (typeof o.contar !== "function") throw new RangeError("backup-conferir:ponto-sem-contar");
    var tipos = o.contar(r.dados), total = soma(tipos);
    var extras = Object.keys(r.dados).filter(function (k) { return Array.isArray(r.dados[k]) && r.dados[k].length && (o.semContar || []).indexOf(k) === -1 && !tipos.some(function (x) { return x.lista === k; }); }).slice(0, 5).map(function (k) { return /^[\w.-]{1,32}$/.test(k) ? k : "?"; });
    return {
      erro: "", criadoEm: r.criadoEm, versaoApp: versaoLimpa(r.versaoApp), tipos: tipos, total: total, extras: extras,
      selo: env.selo === undefined ? "ausente" : "confere",
      versaoNova: !!o.versao && maisNova(r.versaoApp, o.versao)
    };
  }

  // As frases do resultado, na ordem da tela. `n` é o total contado agora neste aparelho (número), `false` (não deu para contar) ou null.
  function linhas(a, n, ap) {
    if (a.erro) return [a.erro === "selo" ? t("conferir.erro-selo") : a.erro === "sem-selo" ? t("conferir.erro-sem-selo") : a.erro === "totais" ? t("conferir.erro-totais") : t("conferir.erro-itens", { motivo: a.motivo })];
    var l = [t(a.selo === "confere" ? "conferir.titulo-ok" : "conferir.titulo-sem-selo"), t("conferir.nada-gravado"), t("conferir.feito-em", { data: Restauro.formatarData(a.criadoEm) }), t("conferir.versao", { versao: a.versaoApp || t("conferir.versao-sem") })];
    if (a.versaoNova) l.push(t("conferir.versao-nova"));
    l.push(t("conferir.contem"));
    a.tipos.forEach(function (x) { l.push(t("conferir.linha", { tipo: x.rotulo, n: x.n })); });
    l.push(t("conferir.total", { itens: porTipo(a.tipos) }));
    if (a.extras.length) l.push(t("conferir.extras", { listas: a.extras.join(", ") }));
    l.push(n === false || n === null || n === undefined ? t("conferir.aparelho-erro") : n === a.total && (!ap || ap.every(function (x) { return a.tipos.some(function (y) { return y.lista === x.lista && y.n === x.n; }); })) ? t("conferir.aparelho-igual", { itens: ap ? porTipo(ap) : t("itens.contagem", { n: n }) }) : t("conferir.aparelho-diferente", { aparelho: ap ? porTipo(ap) : t("itens.contagem", { n: n }), backup: porTipo(a.tipos) }));
    l.push(t("conferir.proximo"));
    return l;
  }

  var C = { analisar: analisar, linhas: linhas, ponto: Ponto, maisNova: maisNova };
  var doc = raiz.document, vez = 0;   // vez: só a última conferência vale (a contagem do aparelho que chega depois de fechar ou trocar o arquivo é descartada)
  if (!doc) return C;

  function fechar() { vez++; var p = doc.getElementById("resultado-conferir"); if (p) p.remove(); }
  // op: { onde (elemento depois do qual o resultado entra), foco (botão que recebe o foco ao fechar) }
  C.mostrar = function (r, op) {
    fechar();
    var minha = ++vez;
    var a = analisar(r, Object.assign({ versao: raiz.VERSAO }, Ponto));
    var contagem = a.erro ? Promise.resolve(null) : Promise.resolve().then(Ponto.aparelho).catch(function () { return false; });
    contagem.then(function (ap) {
      if (minha !== vez) return;
      var n = ap === false || ap === null ? ap : soma(ap);
      var p = doc.createElement("div");
      p.id = "resultado-conferir"; p.setAttribute("data-tela", ""); p.tabIndex = -1;
      var ruim = !!a.erro;
      p.className = "banner " + (ruim ? "bad" : a.selo === "confere" && !a.versaoNova && !a.extras.length ? "ok" : "warn");
      p.setAttribute("role", ruim ? "alert" : "status");
      C.linhas(a, n, n === false || n === null ? null : ap).forEach(function (x, i) { var q = doc.createElement("p"), b = i === 1 && !ruim ? q.appendChild(doc.createElement("strong")) : q; b.textContent = x; p.appendChild(q); });   // a 2ª frase ("Nada foi gravado") em destaque
      var acoes = doc.createElement("div"), fecha = doc.createElement("button");
      acoes.className = "acoes"; fecha.type = "button"; fecha.className = "btn"; fecha.id = "btn-fechar-conferir"; fecha.textContent = t("conferir.fechar");
      function sair() { fechar(); if (op.foco) op.foco.focus(); }
      fecha.addEventListener("click", sair);
      p.addEventListener("keydown", function (ev) { if (ev.key === "Escape") sair(); });
      acoes.appendChild(fecha); p.appendChild(acoes);
      op.onde.parentNode.insertBefore(p, op.onde.nextSibling);
      // Centro da tela, descontada a barra fixa (scroll-padding); resultado mais alto que o espaço livre começa no topo, para o começo nunca ficar cortado.
      p.scrollIntoView({ block: p.offsetHeight > raiz.innerHeight - (parseFloat(raiz.getComputedStyle(doc.documentElement).scrollPaddingBottom) || 0) ? "start" : "center" });
      p.focus({ preventScroll: true });
    });
  };
  C.fechar = fechar;
  return C;
});
