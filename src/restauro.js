// Confirmação ao restaurar backup: antes de substituir qualquer dado, mostra NA PÁGINA o que o arquivo traz
// (contagem e data) e o que será trocado. Sem clicar em "Substituir", nada muda.
// Fluxo no app: Backup.importar -> Armazenamento.prepararImportacao -> Restauro.pedir(...) -> aoConfirmar grava.
(function (raiz, fabrica) {
  var R = fabrica(raiz, raiz.Idioma || require("./idioma.js"), raiz.Formatos || require("./formatos.js"));
  if (typeof module === "object" && module.exports) module.exports = R;
  else { raiz.Restauro = R; (raiz.PECAS = raiz.PECAS || {})["src/restauro.js"] = "0.1.1"; }   // peça sob demanda: versão e registro no fim (src/app.js confere)
})(this, function (raiz, Idioma, Formatos) {
  var t = Idioma.t;

  // "2026-11-01T10:05:00-03:00" -> "01/11/2026 às 10:05" (em pt-BR); qualquer outra coisa -> "data não informada".
  // O texto vem do arquivo (não confiável): só um formato fixo passa, o resto nunca é mostrado.
  // A data e a hora mostradas são as do texto, sem converter para o fuso do aparelho (por isso o fuso UTC).
  function formatarData(s) {
    var m = /^(\d{4})-(\d{2})-(\d{2})(?:T(\d{2}):(\d{2})(?::\d{2}(?:\.\d+)?)?(?:Z|[+-](?:0\d|1[0-4]):[0-5]\d)?)?$/.exec(typeof s === "string" ? s : "");
    if (!m) return t("restauro.sem-data");
    var dt = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
    if (+m[1] < 1900 || dt.getUTCFullYear() !== +m[1] || dt.getUTCMonth() !== +m[2] - 1 || dt.getUTCDate() !== +m[3]) return t("restauro.sem-data");
    if (m[4] !== undefined && (+m[4] > 23 || +m[5] > 59)) return t("restauro.sem-data");
    var data = Formatos.data(dt, "UTC");
    if (m[4] === undefined) return data;
    return t("restauro.data-hora", { data: data, hora: Formatos.hora(new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5])), "UTC") });
  }

  // A contagem por tipo ("1 item, 2 garantias e 1 chamado"; só o que existe). `c` é um número (só itens) ou { itens, garantias, chamados, comprovantes }.
  function quanto(c) {
    if (typeof c === "number") return t("itens.contagem", { n: c });
    var p = ["itens", "garantias", "chamados", "comprovantes"].filter(function (k) { return c[k] > 0; }).map(function (k) { return t(k + ".contagem", { n: c[k] }); });
    return p.length ? new Intl.ListFormat(Idioma.localidade(), { type: "conjunction" }).format(p) : t("itens.contagem", { n: 0 });
  }
  function vazio(c) { return typeof c === "number" ? c === 0 : ["itens", "garantias", "chamados", "comprovantes"].every(function (k) { return !c[k]; }); }
  // Texto do aviso. `arquivo` e `atual` são contagens (número ou por tipo).
  function descrever(arquivo, atual, criadoEm) {
    var valores = { itens: quanto(arquivo), data: formatarData(criadoEm), atual: quanto(atual) };
    return t(atual === 0 || atual.total === 0 ? "restauro.descricao-vazio" : vazio(arquivo) ? "restauro.descricao-apaga" : "restauro.descricao-cheio", valores);
  }

  var R = { formatarData: formatarData, descrever: descrever, quanto: quanto };
  var doc = raiz.document;
  if (!doc) return R;

  // opcoes: { onde (elemento depois do qual o aviso entra), arquivo, atual, criadoEm, motivo?, aoConfirmar(), aoCancelar() }
  R.pedir = function (opcoes) {
    R.fechar();
    var aviso = doc.createElement("div");
    aviso.className = "banner warn";
    aviso.id = "confirmar-restauro";
    aviso.setAttribute("data-tela", "");
    aviso.setAttribute("role", "alert");
    aviso.tabIndex = -1;
    var p = doc.createElement("p");
    p.textContent = descrever(opcoes.arquivo, opcoes.atual, opcoes.criadoEm);
    var acoes = doc.createElement("div");
    acoes.className = "acoes";
    var cancelar = doc.createElement("button");
    cancelar.type = "button"; cancelar.className = "btn primario"; cancelar.id = "btn-cancelar-restauro"; cancelar.textContent = t("comum.cancelar");
    var substituir = doc.createElement("button");
    substituir.type = "button"; substituir.className = "btn perigo"; substituir.id = "btn-substituir";
    var rotulo = vazio(opcoes.arquivo) && opcoes.atual !== 0 && opcoes.atual.total !== 0 ? "restauro.substituir-vazio" : "restauro.substituir";
    substituir.textContent = t(rotulo);
    var usado = false;
    cancelar.addEventListener("click", function () { if (usado) return; usado = true; R.fechar(); if (opcoes.aoCancelar) opcoes.aoCancelar(); });
    substituir.addEventListener("click", function () {
      if (usado) return; usado = true;
      substituir.disabled = true; cancelar.disabled = true;
      Promise.resolve().then(opcoes.aoConfirmar).then(function () { R.fechar(); }, function () { usado = false; substituir.disabled = false; cancelar.disabled = false; });
    });
    aviso.addEventListener("keydown", function (ev) { if (ev.key === "Escape") cancelar.click(); });
    acoes.appendChild(cancelar); acoes.appendChild(substituir);
    if (opcoes.motivo) { var m = doc.createElement("p"); m.textContent = opcoes.motivo; aviso.appendChild(m); }   // por que a confirmação apareceu de novo
    aviso.appendChild(p); aviso.appendChild(acoes);
    opcoes.onde.parentNode.insertBefore(aviso, opcoes.onde.nextSibling);
    aviso.scrollIntoView({ block: "center" });
    cancelar.focus({ preventScroll: true });
    return aviso;
  };

  R.fechar = function () {
    var a = doc.getElementById("confirmar-restauro");
    if (a) a.remove();
  };

  return R;
});
