// Blocos recolhidos com a contagem no título ("Foi pago? (5)"). Uso: var b = Blocos.montar({ id: "pagos", titulo, contagem: 5, conteudo: no }); pai.appendChild(b.elemento); b.contar(6);
// Começam recolhidos; o estado fica no aparelho (PREFIXO_APP:bloco:<id>, docs/guardado-no-aparelho.json), e sem localStorage funciona igual.
(function (raiz) {
  var t = raiz.Idioma.t;
  var chave = function (id) { return (raiz.PREFIXO_APP || "app") + ":bloco:" + id; };

  function montar(opcoes) {
    var id = opcoes && opcoes.id;
    if (typeof id !== "string" || !/^[a-z0-9-]{1,40}$/.test(id)) throw new RangeError("blocos:id-invalido");
    var doc = raiz.document;
    var d = doc.createElement("details");
    d.className = "bloco";
    var s = doc.createElement("summary");
    d.appendChild(s);
    var corpo = doc.createElement("div");
    corpo.className = "bloco-corpo";
    if (opcoes.conteudo) corpo.appendChild(opcoes.conteudo);
    d.appendChild(corpo);

    var titulo = opcoes.titulo === undefined || opcoes.titulo === null ? "" : String(opcoes.titulo);   // título ausente vira vazio, não "undefined"
    function numero(n) { return typeof n === "number" && isFinite(n) && n >= 0 ? Math.floor(n) : 0; }   // contagem que não é número usa 0
    function contar(n) { s.textContent = t("blocos.titulo", { titulo: titulo, n: numero(n) }).trim(); }
    contar(opcoes.contagem || 0);
    try { d.open = raiz.localStorage.getItem(chave(id)) === "1"; } catch (e) { d.open = false; }
    d.addEventListener("toggle", function () {
      try { raiz.localStorage.setItem(chave(id), d.open ? "1" : "0"); } catch (e) { /* ignorável: guardar se o bloco ficou aberto é só conforto de tela; sem armazenamento o bloco volta ao padrão */ }
    });
    return { elemento: d, contar: contar };
  }

  raiz.Blocos = { montar: montar };
})(this);
