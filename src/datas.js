// Datas sempre em hora local. Nunca corte a data do toISOString: em UTC−3 ela vira o dia seguinte à noite.
(function (raiz, fabrica) {
  if (typeof module === "object" && module.exports) module.exports = fabrica();
  else raiz.Datas = fabrica();
})(this, function () {
  function dois(n) { return (n < 10 ? "0" : "") + n; }

  // "2026-11-01" no fuso do aparelho.
  function hojeLocal(d) {
    d = d || new Date();
    return d.getFullYear() + "-" + dois(d.getMonth() + 1) + "-" + dois(d.getDate());
  }

  // "2026-11-01T23:30:05-03:00": hora local com o deslocamento do fuso.
  function agoraLocalISO(d) {
    d = d || new Date();
    var off = -d.getTimezoneOffset();
    var sinal = off >= 0 ? "+" : "-";
    var abs = Math.abs(off);
    return hojeLocal(d) + "T" + dois(d.getHours()) + ":" + dois(d.getMinutes()) + ":" + dois(d.getSeconds()) +
      sinal + dois(Math.floor(abs / 60)) + ":" + dois(abs % 60);
  }

  // Dias de calendário em hora local entre dois instantes (ms): mesmo dia = 0.
  function diasEntre(de, ate) {
    var a = new Date(de), b = new Date(ate);
    return Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5);
  }

  return { hojeLocal: hojeLocal, agoraLocalISO: agoraLocalISO, diasEntre: diasEntre };
});
