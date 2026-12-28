// Demonstração das peças de tela: faixa de avisos, Comece por aqui, resumo no topo, blocos recolhidos, cartão de horário, lista de cartões, item de menu com dica e confirmação com prévia (apague este arquivo e a seção "Padrão de tela" do index.html ao criar o app).
(function () {
  var t = Idioma.t;
  var horarios = [
    { inicio: "09:00", fim: "09:45", nome: t("padrao.ex1.nome"), valor: 60, servico: t("padrao.ex1.servico"), duracao: 45, situacao: "confirmado", pago: true },
    { inicio: "10:30", fim: "11:00", nome: t("padrao.ex2.nome"), valor: 35, servico: t("padrao.ex2.servico"), duracao: 30, situacao: "aguardando", pago: false },
    { inicio: "14:00", fim: "15:00", nome: t("padrao.ex3.nome"), valor: 80, servico: t("padrao.ex3.servico"), duracao: 60, situacao: "concluido", pago: false }
  ];
  function bloco(id, titulo, lista) {
    var ul = document.createElement("ul");
    ul.className = "lista";
    lista.forEach(function (h) { ul.appendChild(CartaoHorario.montar(h)); });
    return Blocos.montar({ id: id, titulo: titulo, contagem: lista.length, conteudo: ul }).elemento;
  }
  var onde = document.getElementById("demo-agenda");
  var faltam = horarios.filter(function (h) { return !h.pago; });
  onde.appendChild(Resumo.montar({ id: "falta-receber", titulo: t("padrao.resumo.titulo"), valor: faltam.reduce(function (s, h) { return s + h.valor; }, 0), detalhe: t("padrao.resumo.detalhe", { n: faltam.length, total: horarios.length }), periodo: t("padrao.resumo.periodo") }).elemento);
  onde.appendChild(bloco("horarios", t("padrao.horarios"), horarios));
  onde.appendChild(bloco("falta-pagar", t("padrao.falta-pagar"), faltam));
  // Lista de cartões no lugar de tabela: título e valor, e os pares rótulo e valor embaixo.
  var el = Dom.el;
  function par(rotulo, valor, num) { return el("div", null, el("dt", { texto: rotulo }), el("dd", { classe: num ? "cartao-num" : "", texto: valor })); }
  var historico = document.createElement("ul");
  historico.className = "lista";
  horarios.forEach(function (h, i) {
    historico.appendChild(el("li", { classe: "item v-cartao" },
      el("div", { classe: "cartao-topo" }, el("p", { classe: "cartao-titulo", texto: h.nome }), el("p", { classe: "cartao-num", texto: Formatos.moeda(h.valor) })),
      el("dl", { classe: "cartao-campos" }, par(t("padrao.campo.servico"), h.servico), par(t("padrao.campo.data"), Formatos.data(new Date(2026, 11, 24 + i)), true))));
  });
  onde.appendChild(el("h3", { classe: "titulo-secao", texto: t("padrao.historico") }));
  onde.appendChild(historico);
  // Item de menu com dica.
  var menu = document.createElement("ul");
  menu.className = "menu-lista";
  menu.appendChild(ItemMenu.montar({ href: "#t-backup", titulo: t("padrao.menu-1"), dica: t("padrao.menu-1-dica") }));
  menu.appendChild(ItemMenu.montar({ href: "#t-aparencia", titulo: t("padrao.menu-2"), dica: t("padrao.menu-2-dica") }));
  onde.appendChild(menu);
  // Confirmação com prévia: "até N", o foco começa em Cancelar.
  var gerar = el("button", { type: "button", classe: "btn", id: "demo-gerar", texto: t("padrao.gerar") });
  onde.appendChild(el("div", { classe: "acoes" }, gerar));
  Apagar.ligar({ botao: gerar, rotulo: t("previa.confirmar"), neutro: true,
    descrever: function () { return Previa.texto({ ate: faltam.length, destaque: faltam.filter(function (h) { return h.situacao === "concluido"; }).length }); },
    apagar: function () { return Promise.resolve(); }, aoApagar: function () { AvisoFalado.avisar(t("padrao.gerado")); } });
  // Botão de PDF com prévia (0.11.0). O molde não tem gerador: este PDF mínimo à mão só prova o fluxo.
  function pdfDeExemplo() {
    var o = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 200 120] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>", "<< /Length 37 >>\nstream\nBT /F1 24 Tf 20 60 Td (Exemplo) Tj ET\nendstream", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>"];   // texto-tecnico: sintaxe do PDF mínimo escrito à mão
    var x = "%PDF-1.4\n", p = "";   // texto-tecnico: sintaxe do PDF mínimo escrito à mão
    o.forEach(function (c, i) { p += ("000000000" + x.length).slice(-10) + " 00000 n \n"; x += i + 1 + " 0 obj\n" + c + "\nendobj\n"; });   // texto-tecnico: sintaxe do PDF mínimo escrito à mão
    return new Blob([x + "xref\n0 6\n0000000000 65535 f \n" + p + "trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n" + x.length + "\n%%EOF\n"], { type: "application/pdf" });   // texto-tecnico: sintaxe do PDF mínimo escrito à mão
  }
  var pdf = el("button", { type: "button", classe: "btn", id: "demo-pdf", texto: t("padrao.pdf") });
  onde.appendChild(el("div", { classe: "acoes" }, pdf));
  pdf.addEventListener("click", function () { PreviaPdf.gerarEPrevia(pdf, function () { return pdfDeExemplo(); }, { nome: "exemplo", titulo: t("padrao.pdf-titulo") }); });
  // Cobranças com valor (0.13.0): peça sob demanda, baixa ao tocar.
  var cobrancas = el("button", { type: "button", classe: "btn", id: "demo-cobrancas", texto: t("padrao.dinheiro") });
  onde.appendChild(el("div", { classe: "acoes" }, cobrancas));
  cobrancas.addEventListener("click", function () { AppMolde.carregar(["src/idiomas/sob-demanda/dinheiro.js", "src/rotulos-de-dinheiro.js", "src/demo-dinheiro.js"]).then(function (ok) { if (ok) DemoDinheiro.abrir(onde, cobrancas); }); });
  // Comece por aqui e faixa de avisos ficam no topo da tela (CA da spec 0.9.0): logo depois do título, antes do primeiro cartão.
  var comece = ComecePorAqui.montar({ id: "demo", passos: [
    { titulo: t("padrao.comece-1"), feito: true, links: [{ href: "#t-aparencia", texto: t("padrao.comece-1-ir") }] },
    { titulo: t("padrao.comece-2"), links: [{ href: "#t-backup", texto: t("padrao.comece-2-ir") }] }] });
  var tela = document.querySelector("main .card");
  tela.parentNode.insertBefore(comece.elemento, tela);
  var avisos = [{ id: "a1", nome: t("padrao.ex1.nome"), texto: t("padrao.aviso"), href: "#t-itens" }, { id: "a2", nome: t("padrao.ex2.nome"), texto: t("padrao.aviso") }];
  var faixa = FaixaAvisos.montar({ id: "demo", ler: function () { return avisos.slice(); }, marcarVisto: function (a) { avisos = avisos.filter(function (x) { return x.id !== a.id; }); } });
  tela.parentNode.insertBefore(faixa.elemento, comece.elemento);
  faixa.atualizar(true);
})();
