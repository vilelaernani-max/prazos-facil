// Backup no Drive (T-9, CA-18), peça sob demanda: só baixa na tela Backup (src/app.js) e só fala com o Google depois que a pessoa do plano pago liga.
// O arquivo é o MESMO backup do app (src/backup.js, com ou sem senha), na pasta privada do app no Drive dela (escopo drive.appdata). Sem servidor nosso, sem login para o resto do app.
// Login: janela do Google (OAuth 2.0, resposta com o token no endereço de volta), sem biblioteca e sem CDN. O token só existe na memória desta aba: nunca vai para localStorage, sessionStorage, IndexedDB, cookie nem log; vale ~1 hora e depois a pessoa entra de novo (não há refresh).
// CLIENT_ID: valor de exemplo até o Ernani criar o projeto no Google Cloud (docs/drive-configuracao.md). Com o exemplo, o app diz que o Drive ainda não está disponível e não abre login nenhum. Nenhum segredo entra aqui (client_secret não existe neste fluxo).
(function (raiz, fabrica) {
  var node = typeof module === "object" && module.exports;
  var D = fabrica(raiz, raiz.Idioma || require("./idioma.js"), raiz.Backup || require("./backup.js"), raiz.PREFIXO_APP || require("./versao.js").PREFIXO_APP);
  if (node) module.exports = D;
  else { raiz.Drive = D; (raiz.PECAS = raiz.PECAS || {})["src/drive.js"] = "0.1.1"; }   // peça sob demanda: versão e registro no fim (src/app.js confere)
})(this, function (raiz, Idioma, Backup, PREFIXO_APP) {
  var t = Idioma.t;
  if (typeof module === "object" && module.exports) {   // Node (testes): os textos entram nos catálogos como entram no navegador
    var textos = require("./idiomas/sob-demanda/drive.js");
    Object.keys(textos).forEach(function (l) { if (Idioma.catalogos[l]) Object.assign(Idioma.catalogos[l], textos[l]); });
  }
  var CLIENT_ID = "SEU_CLIENT_ID.apps.googleusercontent.com";   // texto-tecnico: troque pelo ID do Google Cloud (docs/drive-configuracao.md)
  var ESCOPO = "https://www.googleapis.com/auth/drive.appdata";   // texto-tecnico: a pasta privada do app, nada além
  var AUTH = "https://accounts.google.com/o/oauth2/v2/auth";   // texto-tecnico: endereço do login do Google
  var API = "https://www.googleapis.com";   // texto-tecnico: endereço da Drive API
  var REVOGAR = "https://oauth2.googleapis.com/revoke";   // texto-tecnico: o Google esquece o token ao desconectar
  var CANAL = PREFIXO_APP + ":drive";   // BroadcastChannel entre a janela de volta (drive-retorno.html) e o app: só a mesma origem ouve
  var MAX_VERSOES = 3, ESPERA_LOGIN = 5 * 60 * 1000, MAX_JSON = 1048576;
  var NOME = new RegExp("^" + PREFIXO_APP + "-backup-(\\d{13})(-senha)?\\.json$");   // o único nome que o app lista ou restaura; o resto da pasta é ignorado
  var ID_ARQUIVO = /^[A-Za-z0-9_-]{10,128}$/;
  var TOKEN = /^[A-Za-z0-9._~+\/-]{20,2048}=*$/;
  var PLANOS_RAZAO = { storageQuotaExceeded: "cheio", quotaExceeded: "cheio", rateLimitExceeded: "limite", userRateLimitExceeded: "limite", dailyLimitExceeded: "limite", backendError: "servidor" };   // texto-tecnico: o que o Google diz (lista fechada; o resto vira "negado")

  // Erro para a pessoa: a frase vem do catálogo (uma chave literal por código); nada do que o Google devolve entra nela.
  var FRASE = {
    "plano": function () { return t("drive.erro.plano"); },
    "desligado": function () { return t("drive.erro.desligado"); },
    "sem-config": function () { return t("drive.erro.sem-config"); },
    "sem-rede": function () { return t("drive.erro.sem-rede"); },
    "expirou": function () { return t("drive.erro.expirou"); },
    "cheio": function () { return t("drive.erro.cheio"); },
    "negado": function () { return t("drive.erro.negado"); },
    "limite": function () { return t("drive.erro.limite"); },
    "servidor": function () { return t("drive.erro.servidor"); },
    "resposta": function () { return t("drive.erro.resposta"); },
    "popup": function () { return t("drive.erro.popup"); },
    "cancelado": function () { return t("drive.erro.cancelado"); },
    "sem-copia": function () { return t("drive.erro.sem-copia"); },
    "grande": function () { return t("drive.erro.grande"); },
    "geral": function () { return t("drive.erro.geral"); },
    "incerto": function () { return t("drive.erro.incerto"); }
  };
  function erro(codigo) { var e = new Error(FRASE[codigo]()); e.codigo = codigo; e.drive = true; return e; }
  function configurado(id) { return typeof id === "string" && /^\d{6,}-[0-9a-z]{6,}\.apps\.googleusercontent\.com$/i.test(id); }

  function aleatorioPadrao(n) {
    var u = new Uint8Array(n), c = raiz.crypto || (typeof globalThis !== "undefined" && globalThis.crypto);
    c.getRandomValues(u);
    return Array.prototype.map.call(u, function (b) { return (b < 16 ? "0" : "") + b.toString(16); }).join("");
  }
  function lojaPadrao() {
    return {
      ler: function (k) { try { return raiz.localStorage.getItem(k); } catch (e) { return null; } },
      gravar: function (k, v) { try { raiz.localStorage.setItem(k, v); return true; } catch (e) { return false; } },
      tirar: function (k) { try { raiz.localStorage.removeItem(k); } catch (e) { /* sem armazenamento: nada a tirar */ } }
    };
  }

  // O que o Google devolve no endereço de volta (#access_token=...&state=...): só vale com o state desta tentativa, token de forma conhecida e SÓ o escopo pedido (escopo a mais = recusa: o app não usa poder que não pediu).
  function lerRetorno(hash, estado, agora) {
    var p;
    try { p = new URLSearchParams(String(hash).replace(/^#/, "")); } catch (e) { throw erro("resposta"); }
    if (p.get("state") !== estado) throw erro("resposta");
    if (p.get("error")) throw erro(p.get("error") === "access_denied" ? "negado" : "geral");
    var tok = p.get("access_token"), seg = Number(p.get("expires_in")), escopos = String(p.get("scope") || "").split(/[ ]+/).filter(Boolean);
    if (!TOKEN.test(tok || "") || String(p.get("token_type")).toLowerCase() !== "bearer" || !(seg >= 60 && seg <= 86400) || escopos.length !== 1 || escopos[0] !== ESCOPO) throw erro("resposta");
    return { valor: tok, expira: agora + seg * 1000 - 30000 };   // 30 s de folga: não usa token que vence no meio do envio
  }

  // Janela de login do navegador. O retorno chega pelo BroadcastChannel (a janela do Google pode cortar o elo com quem a abriu). `.cancelar()` solta a espera.
  function entrarPorJanela(url, estado) {
    var cancelar, p = new Promise(function (ok, no) {
      if (!raiz.BroadcastChannel) { no(erro("geral")); return; }
      var canal = new raiz.BroadcastChannel(CANAL), fim;
      function sair(f, v) { clearTimeout(fim); canal.close(); f(v); }
      canal.onmessage = function (ev) { var d = ev.data; if (d && d.tipo === "drive-retorno" && typeof d.hash === "string" && d.hash.indexOf("state=" + estado) !== -1) sair(ok, d.hash); };
      fim = setTimeout(function () { sair(no, erro("cancelado")); }, ESPERA_LOGIN);
      cancelar = function () { sair(no, erro("cancelado")); };
      var w = raiz.open(url, "prazos-facil-drive", "popup,width=480,height=680");
      if (!w) sair(no, erro("popup"));
    });
    p.cancelar = function () { if (cancelar) cancelar(); };
    return p;
  }

  // `d`: fetch, agora, loja, clientId, aleatorio, plano, online, aparelho? (sorteio), entrar(url, estado), retorno (endereço da janela de volta). Tudo de fora, para o teste trocar o Google por um falso.
  function criar(d) {
    var token = null, entrando = null, loja = d.loja;
    function aparelho() { return d.aparelho ? d.aparelho() : ""; }   // separa as cópias deste aparelho das de outro na mesma conta
    var K_LIGADO = PREFIXO_APP + ":drive:ligado", K_ULTIMO = PREFIXO_APP + ":drive:ultimo";   // texto-tecnico: chaves do aparelho (docs/guardado-no-aparelho.json)

    function ligado() { return loja.ler(K_LIGADO) === "1"; }
    function temToken() { return !!token && d.agora() < token.expira; }
    function esquecer() { token = null; }
    function exigirPlano() { if (d.plano() !== "pago") throw erro("plano"); if (!configurado(d.clientId)) throw erro("sem-config"); }
    function exigirLigado() { exigirPlano(); if (!ligado()) throw erro("desligado"); }

    // Entra no Google (abre a janela) e guarda o token na memória. Uma entrada de cada vez.
    function entrar() {
      if (temToken()) return Promise.resolve();
      if (entrando) return entrando.promessa;
      if (!d.online()) return Promise.reject(erro("sem-rede"));
      var estado = d.aleatorio(16);
      var url = AUTH + "?" + new URLSearchParams({ client_id: d.clientId, redirect_uri: d.retorno, response_type: "token", scope: ESCOPO, state: estado, include_granted_scopes: "false" }).toString();
      var esperando = d.entrar(url, estado);
      var promessa = Promise.resolve(esperando).then(function (hash) { token = lerRetorno(hash, estado, d.agora()); }).then(function () { entrando = null; }, function (e) { entrando = null; throw e; });
      entrando = { promessa: promessa, esperando: esperando };
      return promessa;
    }
    function cancelarEntrada() { if (entrando && entrando.esperando && entrando.esperando.cancelar) entrando.esperando.cancelar(); }

    // A resposta do Google vira uma frase nossa: o corpo do erro só é lido para escolher entre poucos motivos conhecidos.
    function falha(res) {
      var s = res.status;
      if (s === 401) { esquecer(); return Promise.resolve(erro("expirou")); }
      if (s === 404) return Promise.resolve(erro("sem-copia"));
      if (s === 429) return Promise.resolve(erro("limite"));
      if (s >= 500) return Promise.resolve(erro("servidor"));
      if (s !== 403) return Promise.resolve(erro("geral"));
      return res.text().then(function (txt) {
        var r = ""; try { r = JSON.parse(txt).error.errors[0].reason; } catch (e) { /* corpo estranho: vale "negado" */ }
        return erro(Object.prototype.hasOwnProperty.call(PLANOS_RAZAO, r) ? PLANOS_RAZAO[r] : "negado");
      }, function () { return erro("negado"); });
    }
    // Prazo da chamada de rede sem AbortSignal.timeout (Safari 15): o relógio é do ambiente, o fim aborta o pedido.
    function prazo(ms) { var c = new AbortController(), r = setTimeout(function () { c.abort(); }, ms); if (r && r.unref) r.unref(); return c.signal; }
    function chamar(metodo, caminho, opcoes) {
      if (!temToken()) return Promise.reject(erro("expirou"));
      if (!d.online()) return Promise.reject(erro("sem-rede"));
      var h = { Authorization: "Bearer " + token.valor }, o = opcoes || {};   // texto-tecnico: cabeçalho de autorização do Google
      if (o.tipo) h["Content-Type"] = o.tipo;   // texto-tecnico: cabeçalho HTTP do corpo
      var pedido;
      try { pedido = d.fetch(API + caminho, { method: metodo, headers: h, body: o.corpo, credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", signal: prazo(o.prazo || 20000) }); } catch (e) { return Promise.reject(erro("sem-rede")); }
      return Promise.resolve(pedido).then(function (res) {
        if (!res || typeof res.status !== "number") throw erro("resposta");
        if (res.status < 200 || res.status > 299) return falha(res).then(function (e) { throw e; });
        return res;
      }, function (e) { if (e && e.drive) throw e; var x = erro("sem-rede"); x.pedidoSaiu = true; throw x; });   // o fetch falhou depois de começar (queda de rede, prazo que acabou): o pedido pode ter chegado, o resultado é desconhecido
    }
    function json(res) {
      var cab = Number(res.headers && res.headers.get && res.headers.get("content-length"));
      if (cab > MAX_JSON) return Promise.reject(erro("resposta"));
      return res.text().then(function (txt) {
        if (typeof txt !== "string" || txt.length > MAX_JSON) throw erro("resposta");
        var v; try { v = JSON.parse(txt); } catch (e) { throw erro("resposta"); }
        if (v === null || typeof v !== "object" || Array.isArray(v)) throw erro("resposta");
        return v;
      }, function () { throw erro("resposta"); });
    }
    function seguro(f) { return function () { var a = arguments; try { return Promise.resolve(f.apply(null, a)); } catch (e) { return Promise.reject(e); } }; }

    function lerLista() {
      var q = new URLSearchParams({ spaces: "appDataFolder", pageSize: "100", fields: "files(id,name,createdTime,appProperties)", q: "trashed = false and name contains '" + PREFIXO_APP + "-backup-'" });   // texto-tecnico: consulta da Drive API
      return chamar("GET", "/drive/v3/files?" + q.toString()).then(json).then(function (v) {   // texto-tecnico: caminho da Drive API
        if (!Array.isArray(v.files)) throw erro("resposta");
        var vistos = {}, lista = [];
        v.files.forEach(function (f) {   // só o que o app mesmo escreveu: id e nome no formato conhecido; o resto da pasta (e qualquer nome com HTML) some
          var m = f && typeof f.id === "string" && typeof f.name === "string" && ID_ARQUIVO.test(f.id) && NOME.exec(f.name);
          // A ordem é a do `createdTime` que o Google devolve (o relógio do aparelho já errou uma vez e não manda nas vagas); sem ele, vale o instante do nome.
          var criado = m && typeof f.createdTime === "string" ? Date.parse(f.createdTime) : NaN, em = m && (criado > 1.4e12 && criado < 4.1e12 ? criado : Number(m[1]));
          if (!m || vistos[f.id] || !(em > 1.4e12 && em < 4.1e12)) return;
          vistos[f.id] = true; var copia = { id: f.id, em: em, cifrado: !!m[2] };
          if (f.appProperties && typeof f.appProperties.aparelho === "string") copia.aparelho = f.appProperties.aparelho;
          lista.push(copia);
        });
        lista.sort(function (a, b) { return b.em - a.em || (a.id < b.id ? -1 : 1); });
        return lista;
      });
    }
    function lembrar(lista) {   // "última cópia no Drive" também vale num aparelho novo
      if (!lista.length) loja.tirar(K_ULTIMO); else loja.gravar(K_ULTIMO, String(lista[0].em));
    }

    // Liga: entra no Google e só então marca como ligado. Sem isto, nenhuma outra função fala com o Google.
    function ligar() {
      exigirPlano();
      return entrar().then(function () { loja.gravar(K_LIGADO, "1"); });
    }
    function listar() {
      exigirLigado();
      return entrar().then(lerLista).then(function (l) { lembrar(l); return l; });
    }
    // Envia `texto` (o backup exatamente como o Exportar gera) e deixa só as MAX_VERSOES mais novas. `opcoes.cifrado`: o arquivo é o com senha.
    function enviar(texto, opcoes) {
      exigirLigado();
      if (typeof texto !== "string" || !texto || texto.length > Backup.LIMITE_BYTES) return Promise.reject(erro("grande"));
      var agora = d.agora(), nome = PREFIXO_APP + "-backup-" + agora + (opcoes && opcoes.cifrado ? "-senha" : "") + ".json";
      var b; do { b = "pf" + d.aleatorio(12); } while (texto.indexOf(b) !== -1);
      var corpo = "--" + b + "\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n" + JSON.stringify({ name: nome, parents: ["appDataFolder"], mimeType: "application/json", appProperties: { aparelho: aparelho() } }) +   // texto-tecnico: corpo multipart do envio
        "\r\n--" + b + "\r\nContent-Type: application/json\r\n\r\n" + texto + "\r\n--" + b + "--";   // texto-tecnico: corpo multipart do envio
      return entrar().then(function () {
        return chamar("POST", "/upload/drive/v3/files?uploadType=multipart&fields=id,name", { tipo: "multipart/related; boundary=" + b, corpo: corpo, prazo: 120000 }).catch(function (e) { throw e.pedidoSaiu ? erro("incerto") : e; });   // demorou: a cópia pode ter sido criada; nunca dizer "nada foi alterado"
      }).then(function (res) {   // 2xx: o Google criou a cópia; resposta ilegível ou estranha não prova que nada foi criado
        return json(res).then(function (v) { if (typeof v.id !== "string" || !ID_ARQUIVO.test(v.id) || v.name !== nome) throw erro("resposta"); return v; }).catch(function (e) { throw e && e.codigo === "resposta" ? erro("incerto") : e; });
      }).then(function (v) {
        loja.gravar(K_ULTIMO, String(agora));
        return limpar(v.id).then(function (apagadas) { return { id: v.id, em: agora, apagadas: apagadas }; });
      });
    }
    // Depois de enviar: as mais velhas DESTE aparelho além do limite saem (a que diz ser de outro aparelho da mesma conta nunca é apagada daqui). Falha aqui não desfaz o envio (a cópia nova já está lá); só deixa mais cópias por enquanto.
    function limpar(novo) {
      return lerLista().then(function (l) {
        var velhas = l.filter(function (c) { return c.id !== novo && (!c.aparelho || c.aparelho === aparelho()); }).slice(MAX_VERSOES - 1);
        return Promise.all(velhas.map(function (c) { return chamar("DELETE", "/drive/v3/files/" + encodeURIComponent(c.id)).then(function () { return 1; }, function () { return 0; }); }));
      }).then(function (r) { return r.reduce(function (a, b) { return a + b; }, 0); }, function () { return 0; });
    }
    // Devolve o texto da cópia, sem mexer em nada: quem restaura é o Restaurar do app (selo, confirmação, tudo).
    function baixar(id) {
      exigirLigado();
      if (typeof id !== "string" || !ID_ARQUIVO.test(id)) return Promise.reject(erro("sem-copia"));
      return entrar().then(function () { return chamar("GET", "/drive/v3/files/" + encodeURIComponent(id) + "?alt=media"); }).then(function (res) {
        var cab = Number(res.headers && res.headers.get && res.headers.get("content-length"));
        if (cab > Backup.LIMITE_BYTES) throw erro("grande");
        return res.text().then(function (txt) {
          if (typeof txt !== "string" || !txt) throw erro("resposta");
          if (txt.length > Backup.LIMITE_BYTES) throw erro("grande");
          return txt;
        }, function () { throw erro("resposta"); });
      });
    }
    // Desconectar nunca falha: esquece o token e a escolha neste aparelho e pede ao Google que cancele o token (se não der, ele vence sozinho).
    function desconectar() {
      var tok = token && token.valor;
      cancelarEntrada(); esquecer();
      loja.tirar(K_LIGADO); loja.tirar(K_ULTIMO);
      if (tok && d.online()) { try { Promise.resolve(d.fetch(REVOGAR, { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: "token=" + encodeURIComponent(tok), credentials: "omit", cache: "no-store", referrerPolicy: "no-referrer", signal: prazo(8000) })).catch(function () { /* sem rede: o token vence sozinho */ }); } catch (e) { /* sem rede: o token vence sozinho */ } }   // texto-tecnico: cabeçalho HTTP do pedido de cancelamento
    }
    function ultimo() { var v = Number(loja.ler(K_ULTIMO)); return Backup.situacao(v, 0, d.agora()).dias; }

    return { configurado: function () { return configurado(d.clientId); }, ligado: ligado, temToken: temToken, ligar: seguro(ligar), listar: seguro(listar), enviar: seguro(enviar), baixar: seguro(baixar), desconectar: desconectar, cancelarEntrada: cancelarEntrada, ultimo: ultimo, entrar: seguro(function () { exigirLigado(); return entrar(); }) };
  }

  // Sorteio guardado no aparelho: não diz quem é a pessoa nem qual é o celular, só separa as cópias. Fica depois de Desconectar, para religar não abandonar as cópias dele.
  function sorteioDoAparelho(loja) {
    var K = PREFIXO_APP + ":aparelho", id = loja.ler(K);
    if (!/^[0-9a-f]{16}$/.test(id || "")) { id = aleatorioPadrao(8); loja.gravar(K, id); }
    return id;
  }
  var D = { criar: criar, lerRetorno: lerRetorno, configurado: configurado, NOME: NOME, MAX_VERSOES: MAX_VERSOES, ESCOPO: ESCOPO, CANAL: CANAL, CLIENT_ID: CLIENT_ID, erro: erro };
  if (raiz.document && raiz.fetch) {   // navegador: o Drive de verdade, com o relógio, o armazenamento e a janela de login do aparelho
    var padrao = criar({
      fetch: raiz.fetch.bind(raiz), agora: function () { return Date.now(); }, loja: lojaPadrao(), clientId: CLIENT_ID, aleatorio: aleatorioPadrao, aparelho: function () { return sorteioDoAparelho(lojaPadrao()); },
      plano: function () { return raiz.AppMolde && raiz.AppMolde.plano; }, online: function () { return !raiz.navigator || raiz.navigator.onLine !== false; },
      entrar: entrarPorJanela, retorno: new URL("drive-retorno.html", raiz.location.href).href
    });
    Object.keys(padrao).forEach(function (k) { D[k] = padrao[k]; });
  }
  return D;
});
