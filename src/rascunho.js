// Regra 4 (interface): rascunho que não se perde (localStorage, nunca no backup; lógica do Repositório SoluFácil, src/demos/4-rascunho.js). Grava 0,5 s depois de parar de digitar e na hora ao sair da aba;
// nunca guarda senha, arquivo, botão nem campo com data-nao-guardar; vence em 7 dias (data no futuro também) e não sobrescreve o que a pessoa já digitou.
// Uso: var r = Rascunho.ligar(form, { chave: "ficha-nova", ativo: fn, soMudado: true, aoRecuperar: fn }); ao salvar com sucesso ou cancelar: r.apagar(). A chave do aparelho leva o nome do app (PREFIXO_APP, src/versao.js).
(function (raiz, fabrica) {
  var R = fabrica(raiz);
  if (typeof module === "object" && module.exports) module.exports = R;
  else raiz.Rascunho = R;
})(this, function (raiz) {
  var ESPERA = 500;
  var SETE_DIAS = 7 * 24 * 3600 * 1000;
  var CINCO_MIN = 5 * 60 * 1000; // gravado "no futuro" além disso: relógio errado, conta como vencido
  var FORA = ["password", "file", "button", "submit", "reset", "image", "hidden"];
  var AUTOCOMPLETE_FORA = ["one-time-code", "new-password", "current-password"];
  var NOME_SENSIVEL = /passw|passcode|senha|secret|token|cvv|cvc|(^|[^a-z])(otp|pin)([^a-z]|$)/i;   // senha que virou type=text (botão "mostrar senha") continua senha

  // Fora: senha (também a que virou type=text), arquivo, botões, oculto, cartão e código de uso único (autocomplete), o que tem data-nao-guardar.
  function guardado(c) {
    if (!c.matches("input, select, textarea") || !c.name || c.hasAttribute("data-nao-guardar") || FORA.indexOf(c.type) !== -1) return false;   // texto-tecnico: seletor CSS passado ao matches
    var tokens = String(c.autocomplete || "").toLowerCase().split(/\s+/);
    if (tokens.some(function (x) { return x.indexOf("cc-") === 0 || AUTOCOMPLETE_FORA.indexOf(x) !== -1; })) return false;
    return !NOME_SENSIVEL.test(c.name);
  }
  var ehRadio = function (c) { return c.type === "radio"; };
  // Os campos guardáveis agrupados por name, na ordem da página: caixas, listas e campos de mesmo name voltam cada um no seu lugar (por índice).
  function grupos(form) {
    var g = Object.create(null);
    Array.prototype.filter.call(form.elements, guardado).forEach(function (c) { (g[c.name] = g[c.name] || []).push(c); });
    return g;
  }
  function valorDe(c, porIndice) {
    if (c.type === "checkbox" || (porIndice && ehRadio(c))) return !!c.checked;
    if (c.type === "select-multiple") return Array.prototype.filter.call(c.options, function (o) { return o.selected; }).map(function (o) { return o.value; });
    return c.value;
  }
  // Um campo por name: o valor (caixa, boolean; lista múltipla, array de valores). Grupo só de botões de opção: o valor do escolhido. Vários campos de mesmo name: array, um valor por campo.
  function dadosDoRascunho(form) {
    var d = Object.create(null), g = grupos(form);
    Object.keys(g).forEach(function (n) {
      var l = g[n];
      if (l.every(ehRadio)) { var e = l.filter(function (c) { return c.checked; })[0]; if (e) d[n] = e.value; return; }
      d[n] = l.length === 1 ? valorDe(l[0], false) : l.map(function (c) { return valorDe(c, true); });
    });
    return d;
  }
  function vazioV(v) { return Array.isArray(v) ? v.every(vazioV) : v === false || v === "" || !/[^\s]/.test(String(v)); }
  function vazio(d) { return Object.keys(d).every(function (k) { return vazioV(d[k]); }); }
  function valido(r, agora) { return !!r && typeof r === "object" && r.dados && typeof r.dados === "object" && typeof r.em === "number" && agora - r.em <= SETE_DIAS && r.em <= agora + CINCO_MIN; }

  // `chave`: texto, ou função que devolve o texto (ex.: "ficha-" + id da ficha aberta), para o rascunho de um item não voltar em outro.
  // Cada gravação leva um carimbo (aba + contador): salvar ou apagar só mexe no rascunho que esta aba escreveu ou recuperou, nunca no que outra aba escreveu depois.
  function ligar(form, o) {
    var espera = 0, editados = Object.create(null), recuperando = false, meu = null, avisou = false, aba = Math.random().toString(36).slice(2), n = 0;
    var ativo = o.ativo || function () { return true; };
    var inicial = o.soMudado ? JSON.stringify(dadosDoRascunho(form)) : null;   // como o formulário abriu: enquanto estiver assim (opção soMudado), não há nada a guardar
    function k() { return (raiz.PREFIXO_APP || "app") + ":rascunho:" + (typeof o.chave === "function" ? o.chave() : o.chave); }   // texto-tecnico: prefixo da chave no armazenamento do aparelho (src/versao.js)
    function ler() { try { return JSON.parse(raiz.localStorage.getItem(k())); } catch (e) { return null; } }
    function remover() { try { raiz.localStorage.removeItem(k()); } catch (e) { /* sem armazenamento: nada a apagar */ } }
    function soltar() { var r = ler(); if (!r || !r.c || r.c === meu) remover(); }   // só o que é desta aba (ou ilegível)
    // `apagar()`: o rascunho desta aba. `apagar(carimbo)`: só o rascunho que tinha esse carimbo (o de `carimbo()` lido antes de gravar), para o que foi digitado durante a gravação não perder o seu.
    function apagar(c) {
      if (c === undefined) { clearTimeout(espera); espera = 0; soltar(); return; }
      var r = ler(); if (c && r && r.c === c) remover();
    }
    function carimbo() { var r = ler(); return r && r.c ? r.c : null; }
    function gravar() {
      espera = 0;
      if (!ativo() || !form.isConnected) return;   // saiu da tela antes da espera acabar: não ressuscita o que foi descartado
      var d = dadosDoRascunho(form);
      if (vazio(d) || JSON.stringify(d) === inicial) { soltar(); return; }
      meu = aba + ":" + (++n);
      try { raiz.localStorage.setItem(k(), JSON.stringify({ dados: d, em: Date.now(), c: meu })); } catch (e) { if (!avisou && raiz.document.dispatchEvent) { avisou = true; raiz.document.dispatchEvent(new raiz.Event("rascunho-falhou")); } }   // cheio ou bloqueado: o app segue, mas a pessoa é avisada uma vez (src/app.js); sem rascunho, fechar a aba perde o texto
    }
    function aoDigitar(ev) {
      var c = ev.target;
      if (recuperando || !c || !guardado(c)) return;
      editados[c.name] = true;
      clearTimeout(espera);
      espera = setTimeout(gravar, ESPERA);
    }
    function descarregar() {
      if (!form.isConnected) { raiz.removeEventListener("pagehide", descarregar); raiz.document.removeEventListener("visibilitychange", aoEsconder); return; }
      if (espera) { clearTimeout(espera); gravar(); }
    }
    function aoEsconder() { if (raiz.document.visibilityState === "hidden") descarregar(); }
    form.addEventListener("input", aoDigitar);
    form.addEventListener("change", aoDigitar);
    raiz.addEventListener("pagehide", descarregar);
    raiz.document.addEventListener("visibilitychange", aoEsconder);

    function aplicar(c, v, porIndice) {
      if (c.type === "checkbox") { if (typeof v === "boolean" && c.checked !== v) { c.checked = v; return true; } return false; }
      if (ehRadio(c)) { if (porIndice && v === true && !c.checked) { c.checked = true; return true; } return false; }
      if (c.type === "select-multiple") {
        if (!Array.isArray(v)) return false;
        var mudou = false;
        Array.prototype.forEach.call(c.options, function (op) { var quer = v.indexOf(op.value) !== -1; if (op.selected !== quer) { op.selected = quer; mudou = true; } });
        return mudou;
      }
      if (typeof v === "string" && c.value !== v) { c.value = v; return true; }
      return false;
    }
    // Ao abrir: devolve o que foi guardado há menos de 7 dias (o resto é jogado fora). Devolve true se algo voltou.
    function recuperar() {
      var r = ler();
      if (r === null) return false;
      if (!valido(r, Date.now())) { remover(); return false; }
      if (!ativo()) return false;
      meu = r.c || null;   // este rascunho passa a ser desta aba: salvar aqui o apaga; outra aba que escrever depois fica com o dela
      var voltou = false, g = grupos(form);
      recuperando = true;
      Object.keys(g).forEach(function (nome) {
        if (editados[nome] || !Object.prototype.hasOwnProperty.call(r.dados, nome)) return; // a pessoa já começou a digitar aqui: o que ela fez vale mais
        var l = g[nome], v = r.dados[nome];
        var mudaram = [];
        if (l.every(ehRadio)) l.forEach(function (c) { if (c.value === v && !c.checked) { c.checked = true; mudaram.push(c); } });
        else if (l.length === 1) { if (aplicar(l[0], v, false)) mudaram.push(l[0]); }
        else if (Array.isArray(v) && v.length === l.length) l.forEach(function (c, i) { if (aplicar(c, v[i], true)) mudaram.push(c); });
        mudaram.forEach(function (c) {
          voltou = true;
          c.dispatchEvent(new raiz.Event("input", { bubbles: true })); // o aviso de saída (Guarda) passa a valer: o texto ainda não foi salvo
        });
      });
      recuperando = false;
      if (voltou && o.aoRecuperar) o.aoRecuperar();
      return voltou;
    }
    return { apagar: apagar, carimbo: carimbo, recuperar: recuperar };
  }

  return { ligar: ligar, dadosDoRascunho: dadosDoRascunho, SETE_DIAS: SETE_DIAS };
});
