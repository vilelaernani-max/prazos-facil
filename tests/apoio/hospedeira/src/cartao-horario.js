// Cartão de horário: hora à esquerda, barra de situação, nome, valor, serviço com duração e selos (situação e pago). Horas já formatadas; texto por textContent; o selo diz a palavra, não só a cor.
// Uso: lista.appendChild(CartaoHorario.montar({ inicio: "09:00", fim: "09:45", nome, valor: 60, servico, duracao: 45, situacao: "confirmado", pago: true }));
(function (raiz) {
  var t = raiz.Idioma.t;
  var SITUACOES = { confirmado: ["ok", "horario.situacao.confirmado"], aguardando: ["warn", "horario.situacao.aguardando"], cancelado: ["bad", "horario.situacao.cancelado"], concluido: ["accent", "horario.situacao.concluido"] };

  function no(tag, classe, texto) {
    var e = raiz.document.createElement(tag);
    if (classe) e.className = classe;
    if (texto !== undefined) e.textContent = texto;
    return e;
  }

  function montar(d) {
    var sit = Object.prototype.hasOwnProperty.call(SITUACOES, d.situacao) ? SITUACOES[d.situacao] : null;
    if (!sit) throw new RangeError("cartao-horario:situacao");
    var cor = sit[0];
    var li = no("li", "item");
    li.classList.add("v-cartao", "horario", "sit-" + cor);
    var hora = no("div", "horario-hora");
    hora.appendChild(no("span", "horario-ini", d.inicio));
    if (d.fim) hora.appendChild(no("span", "horario-fim", t("horario.ate", { hora: d.fim })));   // sem fim, só o início
    var corpo = no("div", "horario-corpo");
    var topo = no("div", "horario-topo");
    topo.appendChild(no("p", "horario-nome", d.nome));
    if (typeof d.valor === "number" && isFinite(d.valor)) topo.appendChild(no("p", "horario-valor", raiz.Formatos.moeda(d.valor)));
    corpo.appendChild(topo);
    if (d.servico) corpo.appendChild(no("p", "horario-servico", typeof d.duracao === "number" && isFinite(d.duracao) && d.duracao > 0 ? t("horario.servico", { servico: d.servico, duracao: t("horario.duracao", { n: d.duracao }) }) : d.servico));
    var selos = no("p", "horario-selos");
    selos.appendChild(no("span", "selo " + cor, t(sit[1])));
    var pago = d.pago === true;   // só o booleano verdadeiro vale como pago
    selos.appendChild(no("span", "selo " + (pago ? "ok" : "warn"), t(pago ? "horario.pago" : "horario.nao-pago")));
    corpo.appendChild(selos);
    li.appendChild(hora);
    li.appendChild(corpo);
    return li;
  }

  raiz.CartaoHorario = { montar: montar };
})(this);
