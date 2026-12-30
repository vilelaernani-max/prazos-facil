// Cobranças com valor (0.13.0), peça sob demanda: o mínimo real de saídas de dinheiro do molde (tela, CSV, texto do WhatsApp e PDF) para o teste "saídas iguais" ter o que ler.
// TODA conta vem de src/rotulos-de-dinheiro.js (`Rot.linhas`); aqui só se escreve o número que ela devolveu. Apague este arquivo (e a linha de `src/demo-agenda.js` que o carrega) ao criar o app; o padrão fica.
(function (raiz, fabrica) {
  var D = fabrica(raiz, raiz.Idioma || require("./idioma.js"), raiz.RotulosDeDinheiro || require("./rotulos-de-dinheiro.js"), raiz.Limite || require("./limite.js"));
  if (typeof module === "object" && module.exports) module.exports = D;
  else { raiz.DemoDinheiro = D; (raiz.PECAS = raiz.PECAS || {})["src/demo-dinheiro.js"] = "0.1.1"; }   // peça sob demanda: versão e registro no fim (src/app.js confere)
})(this, function (raiz, Idioma, Rot, Limite) {
  var t = Idioma.t;
  var P = { w: 595, h: 842, m: 40, lh: 14, nomeX: 80, nomeL: 370 };   // página do PDF em pontos: A4, margem de 40, nome de 80 a 450, valor alinhado à direita da margem

  // ---------- lista e valor ----------
  function visiveis(itens) { return itens.filter(function (r) { return Rot.ehCobranca(r) && Rot.situacao(r) !== "removido"; }).sort(function (a, b) { return a.criadoEm - b.criadoEm || (a.id < b.id ? -1 : 1); }); }
  function rotuloDaSituacao(r, agora) {
    if (Rot.vencido(r, agora)) return t("dinheiro.situacao.vencido");
    return Rot.situacao(r) === "pago" ? t("dinheiro.situacao.pago") : Rot.situacao(r) === "cancelado" ? t("dinheiro.situacao.cancelado") : t("dinheiro.situacao.aberto");
  }
  // "1.250,50" -> 125050 (centavos); null se não for dinheiro em reais ("10 20" não é: só espaço comum ou duro separa milhar, de três em três); pode passar do máximo (quem chama confere com Limite.VALOR_MAXIMO).
  function lerValor(texto) {
    var m = /^(\d{1,3}(?:\.\d{3})+|\d{1,3}(?:[ \u00a0]\d{3})+|\d+)(?:,(\d{1,2}))?$/.exec(String(texto).normalize("NFC").replace(/\s+,/, ",").trim());
    if (!m) return null;
    var c = Number(m[1].replace(/[. \u00a0]/g, "")) * 100 + Number((m[2] || "").padEnd(2, "0"));
    return Number.isSafeInteger(c) ? c : Infinity;
  }

  // ---------- saídas (texto puro: rodam no Node) ----------
  // CSV: ponto e vírgula e vírgula decimal (Excel em português), com BOM. Texto livre sempre entre aspas e sem fórmula escondida: o que começa com = + - @ tab ou retorno (mesmo depois de espaço ou invisível) ganha um apóstrofo (nota da segurança 42).
  var GATILHO = /^[=+\-@\t\r]/, INVISIVEIS_NA_FRENTE = /^[\s\u200B-\u200F\u2060\uFEFF\u00AD]+/;
  function textoSeguro(s) { s = String(s); return GATILHO.test(s) || GATILHO.test(s.replace(INVISIVEIS_NA_FRENTE, "")) ? "'" + s : s; }
  function celula(s) { return '"' + textoSeguro(s).replace(/"/g, '""') + '"'; }
  function csv(itens, agora) {
    var l = [t("dinheiro.planilha-cabecalho")];
    visiveis(itens).forEach(function (r) { l.push([celula(r.texto), Rot.numero(r.valor), celula(rotuloDaSituacao(r, agora)), r.vence || ""].join(";")); });
    l.push("");
    Rot.linhas(itens, agora, "csv").forEach(function (x) { l.push(x.nome + ";" + (x.tipo === "dinheiro" ? Rot.numero(x.valor) : x.valor)); });
    return "\uFEFF" + l.join("\r\n") + "\r\n";
  }
  function whatsapp(itens, agora) {
    var texto = [t("dinheiro.whatsapp-titulo")].concat(Rot.linhas(itens, agora, "whatsapp").map(function (x) { return x.nome + ": " + x.texto; })).join("\n");
    return { texto: texto, link: "https://wa.me/?text=" + encodeURIComponent(texto) };
  }

  // PDF escrito à mão (Helvetica, texto puro, sem compressão): título, rótulos e a tabela Nº, descrição e valor, em quantas páginas precisar.
  // LIMITE: só vai o que o WinAnsi tem (Latin-1 mais © ® ™ € “ ” ‘ ’ — – … • e afins); emoji vira "[emoji]" e o resto (CJK, árabe) vira "[?]" (docs/REGRAS-NO-MOLDE.md); o herdeiro que embute fonte própria resolve.
  // Largura de cada letra da Helvetica em milésimos de corpo (ASCII 32 a 126; acento vale o da letra; o que não está na tabela vale 1000, o pior caso): é o que impede o texto de passar da margem.
  var LARGURAS = "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584".split(" ");
  // WinAnsi 0x80 a 0x9F (a posição é o código; "?" = vazio) e a largura de cada um (AFM); © e ® (0xA9, 0xAE) valem 737.
  var WIN = "\u20ac?\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152?\u017d??\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153?\u017e\u0178";   // texto-tecnico: tabela de códigos do PDF, não é tela
  var WLARG = "556 0 222 556 333 1000 556 556 333 1000 667 333 1000 0 611 0 0 222 222 333 333 350 556 1000 333 1000 500 333 944 0 500 667".split(" ");
  function largura(s, tam) {
    return Array.from(String(s)).reduce(function (a, c) {
      var k = c === "\u00a0" ? 32 : c.normalize("NFD").charCodeAt(0), w = WIN.indexOf(c);
      return a + (k >= 32 && k <= 126 ? +LARGURAS[k - 32] : w >= 0 ? +WLARG[w] : k === 169 || k === 174 ? 737 : 1000);
    }, 0) * tam / 1000;
  }
  // Quebra o texto em linhas de até `max` pontos; palavra maior que a linha é cortada onde a linha acaba.
  function quebrar(texto, max, tam) {
    var linhas = [], atual = "";
    String(texto).split(/\s+/).forEach(function (palavra) {
      Array.from(palavra).forEach(function (c, i) {
        var junta = atual && i === 0 ? atual + " " + c : atual + c;
        if (largura(junta, tam) > max && atual) { linhas.push(atual); atual = c; } else atual = junta;
      });
    });
    linhas.push(atual);
    return linhas;
  }
  // Emoji não existe na Helvetica: sairia "??" e o dado se perderia em silêncio; vira "[emoji]" (um por emoji, também família, bandeira e pele; © ® ™ ficam). Quem embute uma fonte de emoji tira isto.
  var EMOJI = /(?:[#*0-9]\uFE0F?\u20E3|\p{Regional_Indicator}{2}|(?![\u00a9\u00ae\u2122])\p{Extended_Pictographic})(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic})*/gu;
  function semEmoji(s) {
    return String(s).replace(EMOJI, "[emoji]").replace(/[\uFE0E\uFE0F]/g, "").replace(/[^\s\u0020-\u007e\u00a0-\u00ff]/gu, function (c) { return WIN.indexOf(c) < 0 ? "[?]" : c; });   // o que o WinAnsi não tem avisa, nunca "?" calado
  }
  function esc(s) { return String(s).replace(/[\u007f-\u009f]/g, "?").replace(/[^\u0020-\u00ff]/g, function (c) { var i = WIN.indexOf(c); return i < 0 ? "?" : String.fromCharCode(128 + i); }).replace(/[\\()]/g, "\\$&"); }
  function pdf(itens, agora) {
    var paginas = [[]], y = P.h - P.m;
    function texto(x, tam, s) { paginas[paginas.length - 1].push("BT /F1 " + tam + " Tf " + x + " " + y + " Td (" + esc(s) + ") Tj ET"); }   // texto-tecnico: sintaxe do PDF escrito à mão
    function descer(alt) { if (y - alt < P.m) { paginas.push([]); y = P.h - P.m; } y -= alt; }
    descer(22); texto(P.m, 16, t("dinheiro.pdf-titulo"));
    Rot.linhas(itens, agora, "pdf").forEach(function (x) { descer(P.lh); texto(P.m, 10, x.nome + ": " + x.texto); });
    descer(8);
    visiveis(itens).forEach(function (r, i) {
      var linhas = quebrar(semEmoji(r.texto), P.nomeL, 10), valor = Rot.reais(r.valor);
      if (y - linhas.length * P.lh < P.m) y = P.m;   // a descrição inteira numa página só: a próxima linha abre página
      linhas.forEach(function (ln, j) {
        descer(P.lh);
        if (j === 0) { texto(P.m, 10, String(i + 1)); texto(+(P.w - P.m - largura(valor, 10)).toFixed(2), 10, valor); }
        texto(P.nomeX, 10, ln);
      });
    });
    var objs = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
    objs[1] = "<< /Type /Pages /Kids [" + paginas.map(function (_, i) { return 4 + 2 * i + " 0 R"; }).join(" ") + "] /Count " + paginas.length + " >>";
    paginas.forEach(function (ops, i) {
      var c = ops.join("\n");
      objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + P.w + " " + P.h + "] /Contents " + (5 + 2 * i) + " 0 R /Resources << /Font << /F1 3 0 R >> >> >>", "<< /Length " + c.length + " >>\nstream\n" + c + "\nendstream");   // texto-tecnico: sintaxe do PDF escrito à mão
    });
    var x = "%PDF-1.4\n", tabela = "";
    objs.forEach(function (o, i) { tabela += ("000000000" + x.length).slice(-10) + " 00000 n \n"; x += i + 1 + " 0 obj\n" + o + "\nendobj\n"; });   // texto-tecnico: sintaxe do PDF escrito à mão
    x += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + tabela + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + x.length + "\n%%EOF\n";   // texto-tecnico: sintaxe do PDF escrito à mão
    var bytes = new Uint8Array(x.length);
    for (var k = 0; k < x.length; k++) bytes[k] = x.charCodeAt(k);
    return bytes;
  }

  var D = { lerValor: lerValor, csv: csv, whatsapp: whatsapp, pdf: pdf, quebrar: quebrar, semEmoji: semEmoji, largura: largura, visiveis: visiveis, PAGINA: P };
  var doc = raiz.document;
  if (!doc) return D;

  // ---------- tela (só no navegador) ----------
  var el = raiz.Dom.el;
  function par(rotulo, valor) { return el("div", null, el("dt", { texto: rotulo }), el("dd", { texto: valor })); }
  function erroNoCampo(campo, p, msg) {   // junto do campo, à vista entre o topo e a barra, com foco e aria-invalid
    campo.setAttribute("aria-invalid", "true"); p.textContent = msg;
    campo.scrollIntoView({ block: "center" }); campo.focus({ preventScroll: true });
  }
  D.abrir = function (onde, botao) {
    var existe = doc.getElementById("cobrancas");
    if (existe) { existe.querySelector("h3").focus(); return; }
    var itens = [];
    var resumo = el("div", { id: "cobrancas-resumo" }), nota = el("p", { classe: "vazio", id: "cobrancas-nota" }), falado = el("p", { classe: "so-leitor", id: "cobrancas-falado", role: "status" }), lista = el("ul", { classe: "lista", id: "cobrancas-lista" }), vazio = el("p", { classe: "vazio", id: "cobrancas-vazio", texto: t("dinheiro.vazio") });
    var descricao = el("input", { id: "cobranca-descricao", type: "text", autocomplete: "off", spellcheck: "true", autocorrect: "on", autocapitalize: "sentences", "aria-describedby": "cobranca-erro-descricao" });
    var valor = el("input", { id: "cobranca-valor", type: "text", inputmode: "decimal", autocomplete: "off", spellcheck: "false", autocorrect: "off", autocapitalize: "off", "aria-describedby": "cobranca-erro-valor" });
    var erroD = el("p", { classe: "erro", id: "cobranca-erro-descricao", role: "alert" }), erroV = el("p", { classe: "erro", id: "cobranca-erro-valor", role: "alert" });
    var zap = el("a", { classe: "btn", id: "cobrancas-whatsapp", target: "_blank", rel: "noopener noreferrer", texto: t("dinheiro.whatsapp") });   // texto-tecnico: valor do atributo rel do link
    var btnCsv = el("button", { type: "button", classe: "btn", id: "cobrancas-csv", texto: t("dinheiro.planilha") }), btnPdf = el("button", { type: "button", classe: "btn", id: "cobrancas-pdf", texto: t("dinheiro.pdf") });
    var titulo = el("h3", { classe: "titulo-secao", id: "cobrancas-titulo", tabindex: "-1", texto: t("dinheiro.titulo") });
    var add = el("button", { type: "submit", classe: "btn primario", id: "cobranca-adicionar", texto: t("dinheiro.adicionar") });
    var form = el("form", { id: "form-cobranca", novalidate: true },
      el("div", { classe: "campo" }, el("label", { classe: "rotulo", for: "cobranca-descricao", texto: t("dinheiro.descricao") }), descricao, erroD),
      el("div", { classe: "campo" }, el("label", { classe: "rotulo", for: "cobranca-valor", texto: t("dinheiro.valor") }), valor, erroV),
      el("div", { classe: "acoes" }, add));
    var painel = el("div", { id: "cobrancas", role: "group", "aria-labelledby": "cobrancas-titulo" }, titulo, resumo, nota, falado, vazio, lista, el("div", { classe: "campo" }, form), el("div", { classe: "acoes" }, btnCsv, zap, btnPdf));
    botao.parentNode.after(painel);

    function desenhar() {
      var agora = Date.now(), vis = visiveis(itens);
      resumo.replaceChildren.apply(resumo, Rot.linhas(itens, agora, "tela").map(function (x) { return el("p", null, x.nome + ": ", el("strong", { texto: x.texto })); }));
      lista.replaceChildren.apply(lista, vis.map(function (r, i) {
        return el("li", { classe: "item v-cartao" },
          el("div", { classe: "cartao-topo" }, el("p", { classe: "cartao-titulo", texto: r.texto }), el("p", { classe: "cartao-num", texto: Rot.reais(r.valor) })),
          el("dl", { classe: "cartao-campos" }, par(t("dinheiro.numero"), String(i + 1)), par(t("dinheiro.situacao"), rotuloDaSituacao(r, agora)), r.vence ? par(t("dinheiro.vence"), Formatos.data(new Date(+r.vence.slice(0, 4), +r.vence.slice(5, 7) - 1, +r.vence.slice(8)))) : null));
      }));
      var canc = vis.filter(function (r) { return Rot.situacao(r) === "cancelado"; }).length;
      nota.hidden = !canc; nota.textContent = t("dinheiro.nota", { cobrancas: t("dinheiro.cobrancas", { n: vis.length }), canceladas: t("dinheiro.canceladas", { n: canc }) });   // o cancelado está na lista e fora das somas
      vazio.hidden = vis.length > 0;
      zap.href = whatsapp(itens, agora).link;   // link-ok: wa.me fixo; o texto vai codificado e só leva números e rótulos do catálogo
    }
    var vez = 0;
    function ler() { var minha = ++vez; return Armazenamento.listarItens().then(function (l) { if (minha === vez) { itens = l; desenhar(); } return l; }); }   // leitura velha não desfaz a nova
    function baixar(nome, tipo, conteudo) {
      var u = window.URL.createObjectURL(new raiz.Blob([conteudo], { type: tipo })), a = el("a", { href: u, download: nome });
      doc.body.appendChild(a); a.click(); a.remove();
      raiz.setTimeout(function () { raiz.URL.revokeObjectURL(u); }, 1000);
    }
    btnCsv.addEventListener("click", function () { ler().then(function (l) { baixar(t("dinheiro.pdf-nome") + ".csv", "text/csv;charset=utf-8", csv(l, Date.now())); }); });
    btnPdf.addEventListener("click", function () { raiz.PreviaPdf.gerarEPrevia(btnPdf, function () { return ler().then(function (l) { return new raiz.Blob([pdf(l, Date.now())], { type: "application/pdf" }); }); }, { nome: t("dinheiro.pdf-nome"), titulo: t("dinheiro.pdf-titulo") }); });
    [descricao, valor].forEach(function (c) { c.addEventListener("input", function () { c.setAttribute("aria-invalid", "false"); (c === descricao ? erroD : erroV).textContent = ""; }); });
    var adicionar = raiz.Envio.travar(function () {
      var texto = Armazenamento.normalizarTexto(descricao.value), v = lerValor(valor.value);
      if (!Armazenamento.temGlifo(texto)) return erroNoCampo(descricao, erroD, t("dinheiro.erro.descricao"));
      if (Limite.contar(texto) > Armazenamento.MAX_TEXTO) return erroNoCampo(descricao, erroD, t("item.erro.longo", { max: Armazenamento.MAX_TEXTO }));
      if (v === null || v <= 0) return erroNoCampo(valor, erroV, t("dinheiro.erro.valor"));
      if (v > Limite.VALOR_MAXIMO) return erroNoCampo(valor, erroV, t("dinheiro.erro.maximo", { max: Rot.reais(Limite.VALOR_MAXIMO) }));
      return Armazenamento.salvarItem({ texto: texto, valor: v, situacao: "aberto" }, { esperado: null }).then(function () {
        descricao.value = valor.value = "";
        doc.dispatchEvent(new raiz.CustomEvent("dados-gravados"));   // refaz o painel, a lista de itens e o lembrete de backup (não é "dados-mudaram", que fecha a edição aberta)
        var ok = t("dinheiro.adicionada"); raiz.AvisoPerto.avisar(add, ok); falado.textContent = ""; raiz.setTimeout(function () { falado.textContent = ok; }, 50);   // visível ao lado do botão e falado (região própria: o aviso do lembrete de backup não o apaga)
      }, function (e) { erroNoCampo(descricao, erroD, e.message); });
    });
    form.addEventListener("submit", function (ev) { ev.preventDefault(); adicionar(); });
    // O painel se refaz quando QUALQUER escritor grava (esta aba, outra aba, restaurar) e na virada do dia (o "Vencido" muda); a tela, o link do WhatsApp, o CSV e o PDF saem do mesmo banco.
    ["dados-gravados", "dados-mudaram"].forEach(function (n) { doc.addEventListener(n, ler); });
    if (raiz.BroadcastChannel) new raiz.BroadcastChannel(raiz.PREFIXO_APP + ":dados").onmessage = ler;
    raiz.VigiarDia.vigiarODia({ hoje: function () { return raiz.Datas.hojeLocal(new Date(Date.now())); }, aoVirar: ler });
    ler().then(function () { titulo.focus(); });
  };
  return D;
});
