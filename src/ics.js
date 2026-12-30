// Arquivo de agenda (.ics, RFC 5545) para "Pôr na minha agenda" (CA-7). Peça sob demanda: baixa só quando a pessoa toca no botão. Puro: sem DOM e sem relógio (`agora` vem de fora).
// Evento de dia inteiro, sem aviso próprio (a agenda da pessoa decide) e marcado como livre. Texto do usuário só entra por `escapar`: barra, ponto e vírgula, vírgula e quebra de linha; controles saem; linhas passam de 75 bytes viram continuação.
(function (raiz, fabrica) {
  var X = fabrica();
  if (typeof module === "object" && module.exports) module.exports = X;
  else { raiz.Ics = X; (raiz.PECAS = raiz.PECAS || {})["src/ics.js"] = "0.1.1"; }   // peça sob demanda: versão e registro no fim (src/app.js confere)
})(this, function () {
  var MAX_LINHA = 75, MAX_TEXTO = 3000;
  function dois(n) { return (n < 10 ? "0" : "") + n; }

  function escapar(s) {
    return String(s === undefined || s === null ? "" : s).normalize("NFC")
      .replace(/\r\n|\r|\n|\u2028|\u2029|\u0085/g, "\n")
      .replace(/[\u0000-\u0009\u000B-\u001F\u007F-\u0084\u0086-\u009F\u200B-\u200F\u202A-\u202E\u2060-\u2064\uFEFF]/g, "")
      .replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\n/g, "\\n");
  }
  function aparar(s) { var l = Array.from(String(s === undefined || s === null ? "" : s)); return l.length > MAX_TEXTO ? l.slice(0, MAX_TEXTO - 1).join("") + "…" : l.join(""); }

  function dobrar(linha) {
    var partes = [], atual = "", bytes = 0, limite = MAX_LINHA;
    Array.from(linha).forEach(function (c) {
      var n = unescape(encodeURIComponent(c)).length;
      if (bytes + n > limite) { partes.push(atual); atual = " "; bytes = 1; limite = MAX_LINHA; }
      atual += c; bytes += n;
    });
    partes.push(atual);
    return partes.join("\r\n");
  }

  function dia(iso) {
    var m = typeof iso === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
    if (!m) return null;
    var t = Date.UTC(+m[1], +m[2] - 1, +m[3]), x = new Date(t);
    if (+m[1] < 1900 || +m[1] > 2199 || x.getUTCDate() !== +m[3] || x.getUTCMonth() !== +m[2] - 1) return null;
    var s = new Date(t + 864e5);
    return { d: m[1] + m[2] + m[3], seguinte: s.getUTCFullYear() + dois(s.getUTCMonth() + 1) + dois(s.getUTCDate()) };
  }
  function carimbo(ms) {
    var x = new Date(ms);
    return x.getUTCFullYear() + dois(x.getUTCMonth() + 1) + dois(x.getUTCDate()) + "T" + dois(x.getUTCHours()) + dois(x.getUTCMinutes()) + dois(x.getUTCSeconds()) + "Z";
  }

  function evento(e) {
    var d = dia(e && e.data);
    if (!d) throw new RangeError("ics:data-invalida");
    if (typeof e.agora !== "number" || !isFinite(e.agora)) throw new RangeError("ics:agora-invalido");
    var uid = String(e.id === undefined ? "" : e.id).replace(/[^A-Za-z0-9_.:-]/g, "").slice(0, 100) || "evento";
    var p = function (nome, valor) { return nome + ":" + valor; };
    var antes = Number.isSafeInteger(e.antes) && e.antes >= 1 && e.antes <= 365 ? e.antes : 0;   // lembrete `antes` dias antes do dia do evento (a garantia); o evento no dia continua
    var alarme = antes ? ["BEGIN:VALARM", "ACTION:DISPLAY", p("DESCRIPTION", escapar(aparar(e.titulo))), p("TRIGGER", "-P" + antes + "D"), "END:VALARM"] : [];
    var linhas = [
      "BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Prazos Facil//PT-BR", "CALSCALE:GREGORIAN", "METHOD:PUBLISH",
      "BEGIN:VEVENT", p("UID", uid + "@prazos-facil"), p("DTSTAMP", carimbo(e.agora)),
      p("DTSTART;VALUE=DATE", d.d), p("DTEND;VALUE=DATE", d.seguinte), "TRANSP:TRANSPARENT",
      p("SUMMARY", escapar(aparar(e.titulo))), p("DESCRIPTION", escapar(aparar(e.descricao))),
    ].concat(alarme, ["END:VEVENT", "END:VCALENDAR"]);
    return linhas.map(dobrar).join("\r\n") + "\r\n";
  }

  // Nome do arquivo: só letras, números e hífen.
  function nomeDoArquivo(tipo, data) { return "prazos-facil-" + String(tipo).replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "").toLowerCase() + "-" + String(data).replace(/[^0-9]/g, "") + ".ics"; }

  return { evento: evento, escapar: escapar, nomeDoArquivo: nomeDoArquivo };
});
