// Dossiê em PDF (T-7, CA-11), peça sob demanda: baixa só quando a pessoa do plano pago toca "Dossiê" (src/telas.js); fora do peso da abertura.
// PDF escrito à mão (Helvetica, WinAnsi, sem compressão), sem biblioteca: o gerador do molde (0.13.0, demo-dinheiro), com o texto já quebrado pela largura medida de cada letra.
// A prévia e o PDF saem da MESMA lista de linhas (`paginar`): a prévia mostra o PDF no visualizador do navegador ou, onde não há (Android), desenha essa lista; nunca há duas contas.
// LIMITE (só o jsPDF resolveria): sem imagem no PDF (os comprovantes entram só pelo nome), sem tabela desenhada nem negrito; emoji vira "[emoji]" e o que o WinAnsi não tem vira "[?]".
(function (raiz, fabrica) {
  var node = typeof module === "object" && module.exports;
  var D = fabrica(raiz, raiz.Idioma || require("./idioma.js"), raiz.Formatos || require("./formatos.js"), raiz.Prazos || require("./prazos.js"));
  if (node) module.exports = D;
  else { raiz.Dossie = D; (raiz.PECAS = raiz.PECAS || {})["src/dossie.js"] = "0.1.1"; }   // peça sob demanda: versão e registro no fim (src/app.js confere)
})(this, function (raiz, Idioma, Formatos, Prazos) {
  var t = Idioma.t;
  if (typeof module === "object" && module.exports) {   // Node (testes): os textos entram nos catálogos como entram no navegador
    var textos = require("./idiomas/sob-demanda/dossie.js");
    Object.keys(textos).forEach(function (l) { if (Idioma.catalogos[l]) Object.assign(Idioma.catalogos[l], textos[l]); });
  }
  var P = { w: 595, h: 842, m: 40, util: 515, recuo: 12 };   // A4 em pontos, margem de 40; linha que continua recua 12
  // Largura de cada letra da Helvetica em milésimos de corpo (ASCII 32 a 126; acento vale a letra; o que não está na tabela vale 1000, o pior caso).
  var LARGURAS = "278 278 355 556 556 889 667 191 333 333 389 584 278 333 278 278 556 556 556 556 556 556 556 556 556 556 278 278 584 584 584 556 1015 667 667 722 722 667 611 778 722 278 500 667 556 833 722 778 667 778 722 667 611 722 667 944 667 667 611 278 278 278 469 556 333 556 556 500 556 556 278 556 556 222 222 500 222 833 556 556 556 556 333 500 278 556 500 722 500 500 500 334 260 334 584".split(" ");
  var WIN = "\u20ac?\u201a\u0192\u201e\u2026\u2020\u2021\u02c6\u2030\u0160\u2039\u0152?\u017d??\u2018\u2019\u201c\u201d\u2022\u2013\u2014\u02dc\u2122\u0161\u203a\u0153?\u017e\u0178";   // texto-tecnico: tabela de códigos do PDF, não é tela
  var WLARG = "556 0 222 556 333 1000 556 556 333 1000 667 333 1000 0 611 0 0 222 222 333 333 350 556 1000 333 1000 500 333 944 0 500 667".split(" ");
  var EMOJI = /(?:[#*0-9]\uFE0F?\u20E3|\p{Regional_Indicator}{2}|(?![\u00a9\u00ae\u2122])\p{Extended_Pictographic})(?:\uFE0F|\p{Emoji_Modifier}|\u200D\p{Extended_Pictographic})*/gu;
  var INVISIVEL = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f\u00ad\u061c\u180e\u200b-\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069\ufeff]/g;

  function largura(s, tam) {
    return Array.from(String(s)).reduce(function (a, c) {
      var k = c === "\u00a0" ? 32 : c.normalize("NFD").charCodeAt(0), w = WIN.indexOf(c);
      return a + (k >= 32 && k <= 126 ? +LARGURAS[k - 32] : w >= 0 ? +WLARG[w] : k === 169 || k === 174 ? 737 : 1000);
    }, 0) * tam / 1000;
  }
  // Linhas de até `max` pontos; palavra maior que a linha é cortada onde a linha acaba (protocolo de 60 caracteres, nome de letras largas).
  function quebrar(texto, max, tam) {
    var linhas = [], atual = "";
    function letras(palavra) {   // palavra que sozinha não cabe: parte por caractere
      Array.from(palavra).forEach(function (c) {
        if (atual && largura(atual + c, tam) > max) { linhas.push(atual); atual = c; } else atual += c;
      });
    }
    String(texto).split(/ +/).forEach(function (palavra) {
      if (!atual) return letras(palavra);
      if (largura(atual + " " + palavra, tam) <= max) { atual += " " + palavra; return; }
      linhas.push(atual); atual = "";
      letras(palavra);
    });
    linhas.push(atual);
    return linhas;
  }
  // Texto livre -> o que cabe no PDF: NFC, invisíveis fora, emoji vira "[emoji]", o que o WinAnsi não tem avisa com "[?]" (nunca "?" calado).
  function limpo(s) {
    return String(s === undefined || s === null ? "" : s).normalize("NFC").replace(INVISIVEL, "").replace(/[\t\u2028\u2029]/g, " ").replace(EMOJI, "[emoji]").replace(/[\uFE0E\uFE0F]/g, "")
      .replace(/[^\u0020-\u007e\u00a0-\u00ff]/gu, function (c) { return WIN.indexOf(c) < 0 ? "[?]" : c; });
  }
  function esc(s) { return String(s).replace(/[^\u0020-\u00ff]/g, function (c) { var i = WIN.indexOf(c); return i < 0 ? "?" : String.fromCharCode(128 + i); }).replace(/[\\()]/g, "\\$&"); }
  var TIPO = { legal: "garantia.tipo.legal", contratual: "garantia.tipo.contratual", estendida: "garantia.tipo.estendida" };
  var CANAL = { telefone: "canal.telefone", whatsapp: "canal.whatsapp", email: "canal.email", chat: "canal.chat", presencial: "canal.presencial", site: "canal.site", app: "canal.app", outro: "canal.outro" };
  function dia(iso) { return Formatos.data(new Date(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10))); }

  // ---------- o conteúdo ----------
  // entrada: { item?, garantias, comprovantes, chamados (em qualquer ordem), itens (para o nome do item de cada chamado), agora }. Devolve [{ texto, tam, recuo? , grudar?, esp? }].
  function documento(e) {
    var L = [];
    function lin(texto, tam, grudar) { String(texto).split(/\r\n|[\n\r\u0085\u2028\u2029]/).forEach(function (x) { L.push({ texto: x, tam: tam || 10, grudar: grudar }); }); }
    function par(rotulo, valor) { if (valor !== undefined && valor !== null && valor !== false && valor !== "") lin(rotulo + ": " + valor); }
    function esp(n) { L.push({ esp: n }); }
    var item = e.item || null, chamados = e.chamados.slice().sort(function (a, b) { return a.instante - b.instante || (a.id < b.id ? -1 : 1); });
    lin(item ? t("dossie.titulo-item", { nome: item.texto }) : t("dossie.titulo-chamados"), 16);
    lin(t("dossie.rascunho"));
    lin(t("dossie.gerado", { data: Formatos.dataHora(new Date(e.agora)) }));
    esp(8);
    if (item) {
      lin(t("dossie.dados"), 12, 1);
      par(t("item.tipo"), item.tipo && t(item.tipo === "compra" ? "item.tipo-compra" : "item.tipo-servico")); par(t("item.loja"), item.loja);
      par(t("item.data-compra"), item.dataCompra && dia(item.dataCompra)); par(t("item.data-recebimento"), item.dataRecebimento && dia(item.dataRecebimento));
      par(t("item.duravel-rotulo"), typeof item.duravel === "boolean" && t(item.duravel ? "comum.sim" : "comum.nao"));
      par(t("item.valor"), item.valor !== undefined && Formatos.moedaDeCentavos(item.valor)); par(t("item.nota"), item.nota);
      esp(8); lin(t("dossie.garantias"), 12, 1);
      var gs = Prazos.garantiasDoItem(Prazos.paraCalculo(item, e.garantias)).sort(function (a, b) { return a.fim < b.fim ? -1 : a.fim > b.fim ? 1 : 0; });
      gs.forEach(function (g) { lin(t("dossie.garantia", { tipo: t(TIPO[g.tipo]), inicio: dia(g.inicio), fim: dia(g.fim) }) + (g.quem ? " " + t("dossie.garantia-quem", { quem: g.quem }) : "")); });
      if (!gs.length) lin(t("dossie.sem-garantia"));
      esp(8); lin(t("dossie.comprovantes"), 12, 1);
      var deChamado = e.comprovantes.filter(function (c) { return c.chamadoId !== undefined; });
      e.comprovantes.filter(function (c) { return c.chamadoId === undefined; }).forEach(function (c) { lin("- " + c.nome); });
      deChamado.forEach(function (c) { var ch = chamados.filter(function (x) { return x.id === c.chamadoId; })[0]; lin("- " + c.nome + (ch ? " (" + t("dossie.do-chamado", { data: Formatos.dataHora(new Date(ch.instante)) }) + ")" : "")); });
      if (!e.comprovantes.length) lin(t("dossie.sem-comprovante"));   // só quando a soma é zero: o do item e o dos chamados
      esp(8);
    }
    lin(t("dossie.chamados", { n: chamados.length }), 12, 1);
    if (!chamados.length) lin(t("dossie.sem-chamado"));
    chamados.forEach(function (c) {
      var ligado = !item && c.itemId ? (e.itens || []).filter(function (i) { return i.id === c.itemId; })[0] : null;
      esp(4);
      lin(Formatos.dataHora(new Date(c.instante)) + (c.canal ? " - " + t(CANAL[c.canal]) : ""), 11, 1);
      par(t("dossie.item"), !item && (ligado ? ligado.texto : t("chamado.avulso")));
      par(t("chamado.empresa"), c.empresa); par(t("chamado.protocolo"), c.protocolo); par(t("chamado.com"), c.com);
      par(t("chamado.disse"), c.disse); par(t("chamado.orientacao"), c.orientacao); par(t("chamado.prazo"), c.prazo && dia(c.prazo));
      if (!item) par(t("dossie.comprovantes"), (e.comprovantes || []).filter(function (x) { return x.chamadoId === c.id; }).map(function (x) { return x.nome; }).join(", "));
    });
    return L;
  }

  // ---------- as páginas ----------
  // [{ texto, tam, grudar, esp }] -> páginas de [{ x, y, tam, texto }]: o que o PDF escreve e o que a prévia desenha.
  function paginar(L) {
    var paginas = [[]], y = P.h - P.m;
    function descer(alt, minimo) { if (y - (minimo || alt) < P.m) { paginas.push([]); y = P.h - P.m; } y -= alt; }
    L.forEach(function (l) {
      if (l.esp) { y -= l.esp; return; }
      quebrar(limpo(l.texto), P.util - P.recuo, l.tam).forEach(function (ln, j) {   // largura da linha que recua: vale para todas, a conta fica conservadora
        descer(l.tam + 4, j === 0 && l.grudar ? 2 * l.tam + 8 : 0);
        if (ln) paginas[paginas.length - 1].push({ x: P.m + (j ? P.recuo : 0), y: +y.toFixed(2), tam: l.tam, texto: ln });
      });
    });
    return paginas;
  }

  function pdf(paginas) {
    var objs = ["<< /Type /Catalog /Pages 2 0 R >>", "", "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>"];
    objs[1] = "<< /Type /Pages /Kids [" + paginas.map(function (_, i) { return 4 + 2 * i + " 0 R"; }).join(" ") + "] /Count " + paginas.length + " >>";
    paginas.forEach(function (ops, i) {
      var c = ops.map(function (o) { return "BT /F1 " + o.tam + " Tf " + o.x + " " + o.y + " Td (" + esc(o.texto) + ") Tj ET"; }).join("\n");   // texto-tecnico: sintaxe do PDF escrito à mão
      objs.push("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 " + P.w + " " + P.h + "] /Contents " + (5 + 2 * i) + " 0 R /Resources << /Font << /F1 3 0 R >> >> >>", "<< /Length " + c.length + " >>\nstream\n" + c + "\nendstream");   // texto-tecnico: sintaxe do PDF escrito à mão
    });
    var x = "%PDF-1.4\n", tabela = "";
    objs.forEach(function (o, i) { tabela += ("000000000" + x.length).slice(-10) + " 00000 n \n"; x += i + 1 + " 0 obj\n" + o + "\nendobj\n"; });   // texto-tecnico: sintaxe do PDF escrito à mão
    x += "xref\n0 " + (objs.length + 1) + "\n0000000000 65535 f \n" + tabela + "trailer\n<< /Size " + (objs.length + 1) + " /Root 1 0 R >>\nstartxref\n" + x.length + "\n%%EOF\n";   // texto-tecnico: sintaxe do PDF escrito à mão
    var bytes = new Uint8Array(x.length);
    for (var k = 0; k < x.length; k++) bytes[k] = x.charCodeAt(k);
    return bytes;
  }

  var D = { documento: documento, paginar: paginar, pdf: pdf, quebrar: quebrar, largura: largura, limpo: limpo, PAGINA: P };
  var doc = raiz.document;
  if (!doc) return D;

  // ---------- na tela (navegador) ----------
  var ultimo = null;   // o que a prévia desenha: as páginas do PDF que acabou de sair
  function reunir(escopo) {
    var Dados = raiz.Dados, agora = Date.now();
    if (escopo.item) {
      return Promise.all([Dados.lerItem(escopo.item), Dados.listarGarantias(escopo.item), Dados.listarComprovantes(), Dados.listarChamados({ itemId: escopo.item })]).then(function (r) {
        if (!r[0]) throw new Error(t("item.nao-achei"));
        var meus = r[3].map(function (c) { return c.id; });
        return { item: r[0], garantias: r[1], comprovantes: r[2].filter(function (c) { return c.itemId === escopo.item || meus.indexOf(c.chamadoId) !== -1; }), chamados: r[3], agora: agora };
      });
    }
    return Promise.all([Dados.listarChamados(), Dados.listarItens(), Dados.listarComprovantes()]).then(function (r) {
      return { chamados: r[0].filter(function (c) { return escopo.chamados.indexOf(c.id) !== -1; }), itens: r[1], comprovantes: r[2].filter(function (c) { return escopo.chamados.indexOf(c.chamadoId) !== -1; }), agora: agora };
    });
  }
  // A prévia onde o navegador não mostra PDF (Android): as mesmas linhas, página por página.
  function desenhar(blob, onde) {
    if (!ultimo || ultimo.blob !== blob) throw new Error("dossie:sem-previa");
    ultimo.paginas.forEach(function (p, i) {
      onde.appendChild(raiz.Dom.el("div", { classe: "dossie-pagina", role: "group", "aria-label": t("dossie.pagina", { n: i + 1, total: ultimo.paginas.length }) }, p.map(function (o) {
        var linha = raiz.Dom.el("p", { classe: "dossie-linha", texto: o.texto });
        linha.style.fontSize = o.tam + "px"; linha.style.paddingLeft = (o.x - P.m) + "px";
        return linha;
      })));
    });
  }
  // escopo: { item: id } ou { chamados: [ids] }
  D.abrir = function (botao, escopo) {
    var opcoes = { nome: t("dossie.arquivo"), titulo: t("dossie.titulo-chamados") };
    raiz.PreviaPdf.usarRenderizador(desenhar);
    var nativo = raiz.AppMolde && raiz.AppMolde.nativo;
    return (nativo ? raiz.AppMolde.carregar(["src/idiomas/sob-demanda/arquivo-nativo.js"]) : Promise.resolve(true)).then(function (ok) { return ok && raiz.PreviaPdf.gerarEPrevia(botao, function () {
      return reunir(escopo).then(function (e) {
        var paginas = paginar(documento(e)), blob = new raiz.Blob([pdf(paginas)], { type: "application/pdf" });
        ultimo = { blob: blob, paginas: paginas };
        if (e.item) { opcoes.nome = t("dossie.arquivo-item", { nome: e.item.texto }); opcoes.titulo = t("dossie.titulo-item", { nome: e.item.texto }); }
        return blob;
      });
    }, opcoes); }).then(function (r) {
      // No Android empacotado o link de baixar não funciona: o botão passa o PDF à folha de compartilhar do Android (src/arquivo-nativo.js), onde a pessoa escolhe Arquivos, Drive ou WhatsApp.
      var salvar = nativo && doc.getElementById("previa-pdf-salvar");
      if (salvar) {
        var novo = raiz.Dom.el("button", { type: "button", classe: "btn primario", id: "previa-pdf-salvar", texto: t("nativo.salvar") });
        novo.addEventListener("click", function () {
          novo.disabled = true;
          raiz.AppMolde.entregar(ultimo.blob, raiz.PreviaPdf.nomeSeguro(opcoes.nome), opcoes.titulo).catch(function (e) { raiz.AvisoPerto.avisar(novo, e.message, { tipo: "erro" }); }).then(function () { novo.disabled = false; });
        });
        salvar.replaceWith(novo);
        var ver = doc.getElementById("previa-pdf-ver"); if (ver) ver.remove();
        var ac = doc.querySelector(".previa-pdf-acoes");
        if (ac) ac.appendChild(raiz.Dom.el("p", { classe: "dica", id: "previa-pdf-nativo", texto: t("nativo.pdf") }));
        novo.focus();
      }
      return r;
    });
  };
  return D;
});
