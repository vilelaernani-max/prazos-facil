// Backup exportar/restaurar: envelope versionado, validado na importação.
// Funciona no navegador (window.Backup) e no Node (require), para ser testado sem navegador.
(function (raiz, fabrica) {
  var B = fabrica(raiz.Idioma || require("./idioma.js"), raiz.Datas || require("./datas.js"));
  if (typeof module === "object" && module.exports) module.exports = B;
  else raiz.Backup = B;
})(this, function (Idioma, Datas) {
  var t = Idioma.t;
  var FORMATO_ATUAL = 1;
  var LIMITE_BYTES = 50 * 1024 * 1024;
  var CHAVES_PROIBIDAS = ["__proto__", "constructor", "prototype"], PROFUNDO = 100;
  // Senha opcional (0.7.0): PBKDF2-SHA-256 -> AES-256-GCM, só WebCrypto; o GCM autentica o cabeçalho.
  var ITER = 600000, ITER_MIN = 100000, ITER_MAX = 5000000, SENHA_MIN = 8, KDF = "PBKDF2-SHA256";

  function ehObjetoSimples(v) {
    return v !== null && typeof v === "object" && !Array.isArray(v);
  }

  // 0 = limpo, 1 = chave que polui protótipo, 2 = aninhado além de PROFUNDO níveis (recursão sem estourar a pilha).
  function achar(v, n) {
    if (n > PROFUNDO) return 2;
    var a = Array.isArray(v), ks = a ? v : ehObjetoSimples(v) ? Object.keys(v) : [];
    for (var i = 0, r; i < ks.length; i++) {
      if (!a && CHAVES_PROIBIDAS.indexOf(ks[i]) !== -1) return 1;
      if ((r = achar(a ? ks[i] : v[ks[i]], n + 1))) return r;
    }
    return 0;
  }

  // 0.12.0: `totais` (tamanho de cada lista) e `selo` (FNV-1a de 32 bits) para a conferência acusar cópia estragada; quem protege de alteração de propósito é a senha.
  function totais(d) { var r = {}; for (var k in d) if (Array.isArray(d[k])) r[k] = d[k].length; return r; }
  function selo(o) {
    var s = JSON.stringify([o.app, o.formato, o.versaoApp, o.criadoEm, o.totais, o.dados]), h = 2166136261;
    for (var i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
    return (h >>> 0).toString(16);
  }

  function exportar(dados, opcoes) {
    if (!opcoes || !opcoes.app) throw new Error(t("backup.erro.sem-app-exportar"));
    if (!ehObjetoSimples(dados)) throw new Error(t("backup.erro.dados-objeto"));
    var f = achar(dados, 0);   // o que o importar recusaria não sai
    if (f) throw new Error(t(f === 1 ? "backup.erro.chaves" : "backup.erro.exportar-fundo"));
    var o = { app: opcoes.app, formato: FORMATO_ATUAL, versaoApp: opcoes.versaoApp || "", criadoEm: opcoes.criadoEm || "", totais: totais(dados), dados: dados };
    o.selo = selo(o);
    var texto = JSON.stringify(o);
    var bytes = new TextEncoder().encode(texto).length;
    if (bytes > LIMITE_BYTES) throw new Error(t("backup.erro.exportar-grande", { mb: Math.ceil(bytes / 1048576) }));   // em bytes, como o Restaurar mede o arquivo
    return texto;
  }

  // Aviso antes do teto: a partir de 80% do que o Restaurar aceita.
  function pertoDoTeto(bytes) { return bytes >= LIMITE_BYTES * 0.8; }
  // O arquivo com senha pesa 4/3 do claro (base64 do cifrado): o aviso conta assim, para falar antes de o Exportar com senha recusar.
  function comSenha(bytes) { return Math.ceil(bytes * 4 / 3); }
  // Cabe mais um comprovante? Conta o arquivo COM senha (4/3 do claro) e 1 MB de folga para o resto dos dados: o que cabe aqui sempre exporta, com ou sem senha.
  function cabeComprovante(pesoBase64, bytesNovos) { return comSenha(pesoBase64 + Math.ceil(bytesNovos / 3) * 4) <= LIMITE_BYTES - 1048576; }
  // Lembrete: instantes em ms (lixo, futuro além de 1 dia ou antes de 2014 = nunca), `agora` de fora; lembra só com dados, após 7 dias ou nunca, sem dispensa nos últimos 7.
  function situacao(ultimo, dispensado, agora, temDados) {
    function ok(v) { return Number.isSafeInteger(v) && v > 1.4e12 && v <= agora + 864e5 ? v : null; }
    ultimo = ok(ultimo); dispensado = ok(dispensado);
    var dias = ultimo === null ? null : Math.max(0, Datas.diasEntre(ultimo, agora));
    return { dias: dias, lembrar: !!temDados && (dias === null || dias >= 7) && (dispensado === null || Datas.diasEntre(dispensado, agora) >= 7) };
  }

  // Devolve { ok: true, dados, versaoApp, criadoEm } ou { ok: false, erro } (nunca lança).
  function importar(texto, opcoes) {
    if (!opcoes || !opcoes.app) return { ok: false, erro: t("backup.erro.sem-app") };
    if (typeof texto !== "string") return { ok: false, erro: t("backup.erro.invalido") };
    if (texto.length > LIMITE_BYTES) return { ok: false, erro: t("backup.erro.grande") };
    var obj;
    try { obj = JSON.parse(texto); } catch (e) { return { ok: false, erro: t("backup.erro.nao-valido") }; }
    if (!ehObjetoSimples(obj)) return { ok: false, erro: t("backup.erro.nao-valido") };
    if (obj.app !== opcoes.app) return { ok: false, erro: t("backup.erro.outro-app") };
    if (typeof obj.formato !== "number" || obj.formato < 1 || Math.floor(obj.formato) !== obj.formato)
      return { ok: false, erro: t("backup.erro.formato") };
    if (obj.formato > FORMATO_ATUAL) return { ok: false, erro: t("backup.erro.mais-nova") };
    if (Object.prototype.hasOwnProperty.call(obj, "cifrado")) return cabecalho(obj) ? { ok: false, cifrado: true, erro: t("senha.abrir.aviso") } : { ok: false, erro: t("backup.erro.senha") };
    if (!ehObjetoSimples(obj.dados)) return { ok: false, erro: t("backup.erro.sem-dados") };
    var f = achar(obj.dados, 0);
    if (f) return { ok: false, erro: t(f === 1 ? "backup.erro.chaves" : "backup.erro.nao-valido") };
    return { ok: true, dados: obj.dados, versaoApp: typeof obj.versaoApp === "string" ? obj.versaoApp : "", criadoEm: typeof obj.criadoEm === "string" ? obj.criadoEm : "", envelope: obj };
  }

  // "Já resolvi" (src/telas.js): só entra o que tem a forma de uma chave de decisão, sem repetição e com teto (as mais novas, no fim da lista); um arquivo hostil não trava a restauração.
  var MAX_VISTAS = 2000;
  function chavesDeVistas(l) {
    if (!Array.isArray(l)) return [];
    var vistos = new Set(), r = [];
    for (var i = l.length - 1; i >= 0 && r.length < MAX_VISTAS; i--) { var k = l[i]; if (typeof k === "string" && !vistos.has(k) && /^(prazo|garantia):[A-Za-z0-9_.:-]{1,300}$/.test(k)) { vistos.add(k); r.push(k); } }
    return r.reverse();
  }

  function sub() { var c = globalThis.crypto; return c && c.subtle ? c : null; }
  function b64(u8) {
    var p = [];
    for (var i = 0; i < u8.length; i += 8192) p.push(String.fromCharCode.apply(null, u8.subarray(i, i + 8192)));
    return btoa(p.join(""));
  }
  function deB64(s) {
    var b = atob(s), u = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) u[i] = b.charCodeAt(i);
    return u;
  }
  function aad(o) { return new TextEncoder().encode(JSON.stringify([o.app, o.formato, o.cifrado, o.versaoApp, o.kdf, o.iter, o.sal])); }
  // Cabeçalho conferido antes de derivar qualquer chave; null = estranho. Qualquer mudança nele também quebra a autenticação do GCM.
  function cabecalho(o) {
    try {
      if (o.cifrado !== 1 || o.kdf !== KDF || typeof o.versaoApp !== "string" || typeof o.dados !== "string" || !Number.isInteger(o.iter) || o.iter < ITER_MIN || o.iter > ITER_MAX) return null;
      var sal = deB64(o.sal), iv = deB64(o.iv);
      return sal.length === 16 && iv.length === 12 ? { sal: sal, iv: iv } : null;
    } catch (e) { return null; }
  }
  function chave(senha, sal, iter, uso) {
    var s = sub().subtle;
    return s.importKey("raw", new TextEncoder().encode(String(senha).normalize("NFC")), "PBKDF2", false, ["deriveKey"]).then(function (base) {
      return s.deriveKey({ name: "PBKDF2", hash: "SHA-256", salt: sal, iterations: iter }, base, { name: "AES-GCM", length: 256 }, false, [uso]);
    });
  }
  // "" se a senha vale; senão a frase para a pessoa. A mesma regra na tela e em exportarCifrado: SENHA_MIN caracteres que não sejam espaço nem invisíveis.
  function erroDaSenha(senha) {
    var s = typeof senha === "string" ? senha.normalize("NFC").replace(/[\s\p{Cf}\u115f\u1160\u3164\uffa0\u2800]/gu, "") : "";
    return Array.from(s).length >= SENHA_MIN ? "" : t("senha.erro.curta", { min: SENHA_MIN });
  }
  // Promise do texto do arquivo cifrado; rejeita com a frase para a pessoa. A senha não sai daqui.
  function exportarCifrado(dados, opcoes, senha) {
    return Promise.resolve().then(function () {
      var claro = exportar(dados, opcoes), c = sub();
      if (erroDaSenha(senha)) throw new Error(erroDaSenha(senha));
      if (!c) throw new Error(t("backup.erro.sem-crypto"));
      var iv = c.getRandomValues(new Uint8Array(12)), sal = c.getRandomValues(new Uint8Array(16));
      var o = { app: opcoes.app, formato: FORMATO_ATUAL, cifrado: 1, versaoApp: opcoes.versaoApp || "", kdf: KDF, iter: ITER, sal: b64(sal) };
      return chave(senha, sal, ITER, "encrypt").then(function (k) {
        return c.subtle.encrypt({ name: "AES-GCM", iv: iv, additionalData: aad(o), tagLength: 128 }, k, new TextEncoder().encode(claro));
      }).then(function (cif) {
        o.iv = b64(iv); o.dados = b64(new Uint8Array(cif));
        var texto = JSON.stringify(o);
        if (texto.length > LIMITE_BYTES) throw new Error(t("backup.erro.cifrado-grande"));
        return texto;
      });
    });
  }
  // Como importar, para o arquivo cifrado: { ok: false, senhaErrada: true, erro } se a senha ou o arquivo não bate.
  function importarCifrado(texto, senha, opcoes) {
    return Promise.resolve().then(function () {
      var r = importar(texto, opcoes);
      if (!r.cifrado) return r;
      if (!sub()) return { ok: false, erro: t("backup.erro.sem-crypto") };
      var o = JSON.parse(texto), h = cabecalho(o);
      return chave(senha, h.sal, o.iter, "decrypt").then(function (k) {
        return sub().subtle.decrypt({ name: "AES-GCM", iv: h.iv, additionalData: aad(o), tagLength: 128 }, k, deB64(o.dados));
      }).then(function (claro) {
        var d = importar(new TextDecoder().decode(claro), opcoes);
        return d.cifrado ? { ok: false, erro: t("backup.erro.nao-valido") } : d;
      }, function () { return { ok: false, senhaErrada: true, erro: t("backup.erro.senha") }; });
    });
  }

  return { cabeComprovante: cabeComprovante, chavesDeVistas: chavesDeVistas, MAX_VISTAS: MAX_VISTAS, pertoDoTeto: pertoDoTeto, comSenha: comSenha, exportar: exportar, importar: importar, selo: selo, totais: totais, situacao: situacao, exportarCifrado: exportarCifrado, importarCifrado: importarCifrado, erroDaSenha: erroDaSenha, temSenha: function () { return !!sub(); }, SENHA_MIN: SENHA_MIN, FORMATO_ATUAL: FORMATO_ATUAL, LIMITE_BYTES: LIMITE_BYTES };
});
