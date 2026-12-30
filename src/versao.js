// Fonte única da versão. Igual ao CHANGELOG, package.json, sw.js e index.html (tests/versao.test.mjs confere).
var VERSAO = "0.1.1";
// Nome do app nas chaves do aparelho (localStorage): `prazos-facil:rascunho:...`. O app novo troca aqui e no PREFIXO do sw.js (tests/sw.test.mjs confere que são o mesmo).
var PREFIXO_APP = "prazos-facil";
if (typeof module !== "undefined") module.exports = { VERSAO: VERSAO, PREFIXO_APP: PREFIXO_APP };
