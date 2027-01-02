// Plano do Prazos Fácil (T-8, CA-16 e CA-17), peça sob demanda que só o Android baixa (src/app.js): 'gratis' ou 'pago', assinatura mensal ou anual pela Google Play.
// Porte do desenho já atacado no Translado Fácil (src/plano.js), sem o teste de 7 dias: aqui quem não assina é "gratis" (5 itens; chamado nunca é limitado) e nada trava.
// Duas partes:
//  1. Regras puras (Node testa): o estado guardado, o relógio (PISO e maior data vista), a carência, os 30 dias sem falar com a Play, o preço lido da Play.
//  2. A ponte com a peça `capacitor-plugin-cdv-purchase` (Google Play Billing), isolada em criarLoja e só no Android. Os testes põem uma loja falsa no lugar (Plano.usarLoja).
// Preço e ciclo vêm SEMPRE da Play: nenhum valor em reais mora neste app (um teste varre os arquivos). O estado fica no aparelho (localStorage, `prazos-facil:plano`) e NÃO entra no backup.
// Plano vencido ou cancelado volta a "gratis" e mantém o que a pessoa cadastrou (os itens acima de 5 seguem visíveis e editáveis; só o item novo é recusado, em src/dados.js).
(function (raiz, fabrica) {
  var node = typeof module === "object" && module.exports;
  var P = fabrica(raiz, raiz.Datas || (node ? require("./datas.js") : null), raiz.Idioma || (node ? require("./idioma.js") : null));
  if (node) module.exports = P;
  else { raiz.Plano = P; (raiz.PECAS = raiz.PECAS || {})["src/plano.js"] = "0.1.1"; }   // peça sob demanda: versão e registro no fim (src/app.js confere)
})(this, function (raiz, D, Idioma) {
  if (typeof module === "object" && module.exports) {   // Node (testes): os textos entram nos catálogos como entram no navegador
    var textos = require("./idiomas/sob-demanda/plano.js");
    Object.keys(textos).forEach(function (l) { if (Idioma.catalogos[l]) Object.assign(Idioma.catalogos[l], textos[l]); });
  }
  var t = Idioma.t;
  var CHAVE = "prazos-facil:plano";
  var DIAS_SEM_PLAY = 30;
  // Defesa do relógio (o app não tem hora de confiança): PISO é a data desta compilação (tests/plano.test.mjs exige que seja a do topo do CHANGELOG; mudar a cada versão).
  var PISO = "2026-12-30";
  var SALTO_MAXIMO = 400;   // um dia visto mais de 400 dias além do último não vira o novo "maior" (2099 não pode ficar guardado)
  var VIDA_DA_COMPILACAO = 730;   // nenhuma conferência com a Play leva `maior` e `play.em` além de PISO + 730 dias (M1): o app não tem hora de confiança, então o teto é a data desta compilação (a Play só mantém app com atualização em dia); 10 conferências com o relógio em 2099 não prolongam o pago offline
  var GRACA_ATE = 3;        // dias de folga depois do fim da assinatura que a Play informou: depois disso, sem conferir, volta a "gratis" (decisão do gerente de 29/12/2026, docs/decisoes.md)
  var DIAS_SEM_FIM = 35;    // sem data de fim da Play: o pago vale até 35 dias depois da última conferência com a Play
  var DIAS_SEM_FIM_ANUAL = 370;   // idem, no plano anual (o ano pago mais a mesma folga de 5 dias)
  var TEMPO_PLAY = 15000;   // a Play não responde em 15 s: a tela volta ao último estado guardado
  var ASSINATURA = "prazos_facil_assinatura";   // id do produto de assinatura na Play Console, com dois planos base: mensal (P1M) e anual (P1Y) (docs/android.md)
  var PERIODO = { mensal: "P1M", anual: "P1Y" };

  function ehObj(v) { return v !== null && typeof v === "object" && !Array.isArray(v); }
  function seguro(fn, padrao) { try { return fn(); } catch (e) { return padrao; } }
  function ehData(s) {
    if (typeof s !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
    var d = new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10)));
    return d.getUTCFullYear() === +s.slice(0, 4) && d.getUTCMonth() === +s.slice(5, 7) - 1 && d.getUTCDate() === +s.slice(8, 10);   // o dia existe no calendário (31 de fevereiro não)
  }
  function dias(de, ate) { return Math.round((Date.UTC(+ate.slice(0, 4), +ate.slice(5, 7) - 1, +ate.slice(8, 10)) - Date.UTC(+de.slice(0, 4), +de.slice(5, 7) - 1, +de.slice(8, 10))) / 864e5); }
  function maior(a, b) { return a >= b ? a : b; }
  function menor(a, b) { return a <= b ? a : b; }
  function maisDias(s, n) { var d = new Date(Date.UTC(+s.slice(0, 4), +s.slice(5, 7) - 1, +s.slice(8, 10) + n)); return d.getUTCFullYear() + "-" + ("0" + (d.getUTCMonth() + 1)).slice(-2) + "-" + ("0" + d.getUTCDate()).slice(-2); }   // datas AAAA-MM-DD comparam como texto
  // A Play pode nunca responder (sem sinal, peça travada): depois de `ms` a promessa falha e a tela volta ao último estado guardado.
  function comTempo(promessa, ms) {
    return new Promise(function (ok, nok) {
      var timer = setTimeout(function () { nok(new Error("a Google Play não respondeu a tempo")); }, ms);   // texto-tecnico: erro interno que a tela nunca mostra
      Promise.resolve(promessa).then(function (v) { clearTimeout(timer); ok(v); }, function (e) { clearTimeout(timer); nok(e); });
    });
  }
  // A peça devolve erros em vez de lançar (initialize: lista de erros; restorePurchases: um erro ou nada).
  // `ignorar`: um código de erro que não conta (produto ainda não publicado na Play).
  function falhaDaPeca(r, ignorar) {
    var lista = Array.isArray(r) ? r : (r && typeof r === "object" && (r.code !== undefined || r.message !== undefined) ? [r] : []);
    return lista.some(function (e) { return !(ignorar !== undefined && e && e.code === ignorar); });
  }

  // ---------- regras puras ----------
  // Registro guardado: { v: 1, maior, play?: { estado: "ativo"|"carencia"|"nenhuma", em, ate?, plano? } }. Datas "AAAA-MM-DD" em hora local.
  function registroValido(r) {
    if (!ehObj(r) || r.v !== 1 || !ehData(r.maior)) return false;
    if (r.play === undefined) return true;
    return ehObj(r.play) && ["ativo", "carencia", "nenhuma"].indexOf(r.play.estado) !== -1 && ehData(r.play.em) && (r.play.ate === undefined || ehData(r.play.ate)) && (r.play.plano === undefined || r.play.plano === "mensal" || r.play.plano === "anual");
  }
  // Relógio suspeito: um dia mais de SALTO_MAXIMO dias além do maior visto (ou, sem registro, além da compilação).
  function relogioSuspeito(reg, hoje) { return dias(registroValido(reg) ? reg.maior : PISO, hoje) > SALTO_MAXIMO; }
  // Registra o dia visto: cria o registro (primeiro uso) e só avança `maior`, nunca recua. Um dia absurdo (2099) não vira o maior; antes da compilação vale a compilação.
  function registrarDia(reg, hoje) {
    if (!registroValido(reg)) { var h = relogioSuspeito(null, hoje) ? PISO : maior(hoje, PISO); return { v: 1, maior: h }; }
    if (reg.maior >= hoje || relogioSuspeito(reg, hoje)) return reg;
    // Com a data de fim da Play guardada, o `maior` nunca passa do fim + a graça: um relógio adiantado uma vez não trava o plano quando o relógio volta (a conta do vencimento usa o dia real do aparelho).
    // Sem data de fim (o normal no aparelho: a peça não a traz sem validador), o teto é o prazo sem conferir contado da última conferência: o mesmo salto de relógio não faz o pago vencer quando o relógio volta.
    var pl = reg.play, teto = pl && pl.ate ? maisDias(pl.ate, GRACA_ATE) : pl && pl.estado !== "nenhuma" ? maisDias(pl.em, pl.plano === "anual" ? DIAS_SEM_FIM_ANUAL : DIAS_SEM_FIM) : null, novo = teto && hoje > teto ? maior(reg.maior, teto) : hoje;
    return novo === reg.maior ? reg : Object.assign({}, reg, { maior: novo });
  }
  // android: false fora do Android empacotado (navegador, Windows): a compra não existe e o plano é "gratis".
  function situacao(reg, hoje, android) {
    var r = registrarDia(reg, hoje), salto = relogioSuspeito(r, hoje);
    var ref = salto ? r.maior : maior(r.maior, hoje);   // relógio absurdamente adiante nunca vira a referência (não vence assinatura por engano nem a prolonga)
    var suspeito = salto || dias(hoje, r.maior) > 1;   // um dia para trás é viagem de fuso, não relógio errado
    if (!android) return { estado: "semplay", plano: "gratis", precisaConectar: false, relogioSuspeito: false, ref: ref };
    var play = r.play || null, estado = "gratis";
    // O pago vale até a data de fim que a Play informou + GRACA_ATE dias; sem data de fim, até DIAS_SEM_FIM dias depois da última conferência. Passou disso sem a Play confirmar, volta a "gratis" (os itens ficam).
    var viva = !!(play && (play.estado === "ativo" || play.estado === "carencia"));
    // Passada a vida da compilação (PISO + VIDA_DA_COMPILACAO), `play.em` fica preso no teto e o pago venceria para quem ainda paga (decisão de 02/01/2027: avisar para atualizar, sem cortar quem paga). Só a resposta "nenhuma" da Play tira o pago depois disso.
    var tetoVida = maisDias(PISO, VIDA_DA_COMPILACAO), velha = dias(tetoVida, ref) > 0, preso = viva && velha && !play.ate && play.em >= tetoVida;   // com data de fim da Play, ela vale (ate + GRACA_ATE) mesmo passado o teto
    var venceu = viva && !preso && (play.ate ? dias(play.ate, ref) > GRACA_ATE : dias(play.em, ref) > (play.plano === "anual" ? DIAS_SEM_FIM_ANUAL : DIAS_SEM_FIM));
    if (viva && !venceu) estado = play.estado;
    var pago = estado === "ativo" || estado === "carencia";
    return {
      estado: estado,
      plano: pago ? "pago" : "gratis",
      precisaConectar: pago && (salto || dias(play.em, ref) > DIAS_SEM_PLAY || !!(play.ate && dias(play.ate, ref) > 0)),
      relogioSuspeito: suspeito,
      atualizarApp: pago && velha,   // só quem paga: compilação com mais de VIDA_DA_COMPILACAO dias (pelo dia de referência, não pelo relógio do aparelho); a tela pede para atualizar o app
      ate: pago ? play.ate : undefined,
      ciclo: pago ? play.plano : undefined,
      ref: ref
    };
  }
  // Resposta da Play ({ estado: "ativo"|"carencia"|"nenhuma", ate?, plano? }) vira o registro novo.
  function aplicarResposta(reg, resposta, hoje) {
    var r = registrarDia(reg, hoje), play;
    // A Play disse que a assinatura vale: a data de hoje do aparelho é aceita, e o `maior` passa a ser ela, limitada ao piso da compilação e ao fim informado + a graça.
    // Um relógio adiantado uma vez não prende mais o plano (nem deixa no grátis quem acabou de pagar). Resposta "nenhuma" não mexe no `maior`.
    // Relógio fora do salto (2099): a data do aparelho não vale inteira; avança no máximo SALTO_MAXIMO por conferência (e nada no primeiro uso), para o 2099 não ficar guardado.
    if (resposta.estado !== "nenhuma") { var dia0 = relogioSuspeito(r, hoje) ? (registroValido(reg) ? menor(hoje, maisDias(r.maior, SALTO_MAXIMO)) : r.maior) : hoje; r = Object.assign({}, r, { maior: maior(PISO, menor(ehData(resposta.ate) ? menor(dia0, maisDias(resposta.ate, GRACA_ATE)) : dia0, maisDias(PISO, VIDA_DA_COMPILACAO))) }); }
    // Mais de SALTO_MAXIMO dias parado: a Play respondeu, então a data do aparelho passa a valer (senão o aviso de relógio errado nunca mais sairia). Só avança, nunca recua.
    else if (relogioSuspeito(r, hoje)) r = Object.assign({}, r, { maior: maior(r.maior, menor(hoje, maisDias(PISO, VIDA_DA_COMPILACAO))) });
    play = { estado: resposta.estado, em: r.maior };   // relógio absurdo não vira a data da última conferência
    if (ehData(resposta.ate)) play.ate = resposta.ate;
    if (resposta.plano === "mensal" || resposta.plano === "anual") play.plano = resposta.plano;
    // A peça não diz o ciclo do recibo da Play (a transação não traz a oferta): o que o app soube na compra fica enquanto a assinatura segue viva (sem ele o anual valeria 35 dias, e a troca de ciclo não saberia o que substituir).
    else if (resposta.estado !== "nenhuma" && r.play && r.play.estado !== "nenhuma" && r.play.plano) play.plano = r.play.plano;
    return Object.assign({}, r, { play: play });
  }
  // Economia do anual contra 12 meses do mensal, dos dois preços lidos na mesma moeda; null se não há economia.
  function economiaAnual(precos) {
    var p = ehObj(precos) ? precos : {};
    if (!p.mensal || !p.anual || !(p.mensal.micros > 0) || !(p.anual.micros > 0) || !p.mensal.moeda || p.mensal.moeda !== p.anual.moeda) return null;
    var micros = p.mensal.micros * 12 - p.anual.micros;
    if (!(micros > 0)) return null;
    var valor = seguro(function () { return new Intl.NumberFormat("pt-BR", { style: "currency", currency: p.mensal.moeda }).format(micros / 1e6); }, null);
    return valor ? t("plano.economia", { valor: valor }) : null;
  }

  // ---------- estado no aparelho ----------
  var ambiente = null;   // só os testes: { armazenamento, android } no lugar do localStorage e do Capacitor do aparelho
  function armazenamento() { return ambiente ? ambiente.armazenamento : seguro(function () { return raiz.localStorage || null; }, null); }
  function ehAndroidEm(r) {
    var c = r.Capacitor;
    if (!c || typeof c.isNativePlatform !== "function" || !seguro(function () { return c.isNativePlatform(); }, false)) return false;
    return typeof c.getPlatform !== "function" || seguro(function () { return c.getPlatform(); }, "android") === "android";
  }
  function ehAndroidAgora() { return ambiente && ambiente.android !== undefined ? !!ambiente.android : ehAndroidEm(raiz); }
  // null = nunca houve registro; {} = há algo guardado mas estragado (registrarDia o troca por um registro novo: o app volta a "gratis" até a Play dizer outra coisa).
  function ler(a) {
    if (!a) return null;
    var bruto = seguro(function () { return a.getItem(CHAVE); }, null);
    if (bruto === null || bruto === undefined) return null;
    var v = seguro(function () { return JSON.parse(bruto); }, {});
    return registroValido(v) ? v : {};
  }
  function gravar(a, reg) { if (a) seguro(function () { a.setItem(CHAVE, JSON.stringify(reg)); }); }
  var ouvintes = [];
  function avisarMudanca() { ouvintes.slice().forEach(function (f) { seguro(f); }); }

  var X = {
    PISO: PISO, CHAVE: CHAVE, DIAS_SEM_PLAY: DIAS_SEM_PLAY, ASSINATURA: ASSINATURA,
    registroValido: registroValido, registrarDia: registrarDia, relogioSuspeito: relogioSuspeito, situacao: situacao, aplicarResposta: aplicarResposta, economiaAnual: economiaAnual
  };
  X.texto = t;
  // "Assine pela Google Play: <preço> por mês ou <preço> por ano." só com o texto que a Play devolveu; sem preço lido, a frase não traz valor.
  X.frasePrecos = function (precos) {
    var p = ehObj(precos) ? precos : {}, m = p.mensal && p.mensal.texto, a = p.anual && p.anual.texto;
    return m && a ? t("plano.frase-ambos", { mensal: m, anual: a }) : m ? t("plano.frase-mensal", { mensal: m }) : a ? t("plano.frase-anual", { anual: a }) : t("plano.frase-sem");
  };

  // Situação de agora: registra o dia visto (grava só o que mudou). Barata: vale a cada leitura do plano.
  X.estado = function (agora) {
    var a = armazenamento(), hoje = D.hojeLocal(agora), reg = ler(a), novo = registrarDia(reg, hoje);
    if (novo !== reg) gravar(a, novo);
    return situacao(reg, hoje, ehAndroidAgora());
  };
  X.nivel = function () { return X.estado().plano; };   // 'gratis' | 'pago' (o que AppMolde.plano devolve)
  X.ouvir = function (fn) { ouvintes.push(fn); return function () { var i = ouvintes.indexOf(fn); if (i !== -1) ouvintes.splice(i, 1); }; };

  // ---------- a ponte com a Play ----------
  var loja = null, lojaFalsa = false, precos = {}, comprando = null, conferindo = null, pendenteAgora = false;
  X.TEMPO_PLAY = TEMPO_PLAY;
  X.esperas = { evento: 4000, ack: 8000, consulta: 10000 };   // ms: depois do pedido, esperar o evento da peça; esperar o acknowledge terminar; esperar a resposta da consulta das compras (os testes encurtam)
  /* @so-teste-inicio: ganchos de teste (loja e ambiente falsos); tools/montar-web.mjs tira este trecho do pacote */
  X.usarAmbiente = function (a) { ambiente = a || null; };
  X.usarLoja = function (l) { X.TEMPO_PLAY = TEMPO_PLAY; X.esperas.evento = 4000; X.esperas.ack = 8000; X.esperas.consulta = 10000; loja = l || null; lojaFalsa = !!l; geracao = 0; pedidos = 0; aplicadoSeq = 0; precos = {}; comprando = null; conferindo = null; pendenteAgora = false; };
  /* @so-teste-fim */
  X.precos = function () { return precos; };
  X.pendente = function () { return pendenteAgora; };
  // A peça é um script comum (www/store.js do pacote), copiado para peca/ só no pacote do Android por tools/preparar-android.mjs; na web ele não existe e não é pedido.
  var carregando = null;
  function carregarPeca() {
    if (raiz.CdvPurchase || !raiz.document) return Promise.resolve();
    // Sem o plugin nativo registrado (Android sem a peça, ou os testes que só fingem o Android) não há o que carregar.
    if (!(raiz.Capacitor && raiz.Capacitor.Plugins && raiz.Capacitor.Plugins.PurchasePlugin)) return Promise.reject(new Error("sem o plugin de compras"));   // texto-tecnico: erro interno que a tela nunca mostra
    if (carregando) return carregando;
    raiz.CdvPurchaseCapacitor = { installed: true };   // o marcador que a peça espera ver antes de falar com o plugin nativo
    carregando = new Promise(function (ok, nok) {
      var s = raiz.document.createElement("script");
      s.src = "peca/cdv-purchase.js";
      s.onload = function () { ok(); };
      s.onerror = function () { carregando = null; nok(new Error("peça indisponível")); };   // texto-tecnico: erro interno que a tela nunca mostra
      raiz.document.head.appendChild(s);
    });
    return carregando;
  }
  // Promessa da loja (ou null: sem a peça, o app segue com o último estado guardado).
  function obterLoja() {
    if (loja || lojaFalsa) return Promise.resolve(loja);
    if (!ehAndroidAgora()) return Promise.resolve(null);
    return carregarPeca().then(function () { return (loja = criarLoja(raiz)); }, function () { return null; });
  }
  // Devolve true só quando a resposta é uma que a Play pode dar (ativo, carência, nenhuma ou pendente); estado desconhecido não grava nada.
  // `geracao` sobe a cada "ativo" ou "carência" guardado. Uma consulta que começou ANTES de uma compra aprovada e responde "nenhuma" DEPOIS é resposta velha:
  // não grava (senão a assinatura recém-paga seria apagada até a próxima conferência). `desde` é a geração em que a consulta começou.
  var geracao = 0, pedidos = 0, aplicadoSeq = 0;   // pedidos: numera cada pergunta à Play (e cada aprovação que chega); aplicadoSeq: a mais nova já guardada
  function guardarResposta(r, desde, seq) {
    if (!ehObj(r)) return false;
    if (desde !== undefined && desde !== geracao && r.estado === "nenhuma") return false;
    if (r.pendente === true && !r.estado) { pendenteAgora = true; avisarMudanca(); return true; }   // pagamento em análise; o estado não muda
    if (ehObj(r.precos)) precos = r.precos;
    if (r.estado === "ativo" || r.estado === "carencia" || r.estado === "nenhuma") {
      var meu = seq === undefined ? ++pedidos : seq;
      if (meu < aplicadoSeq) return true;   // a pergunta é mais velha que uma resposta já guardada (conferir e restaurar em paralelo): não sobrescreve a nova
      aplicadoSeq = meu;
      pendenteAgora = r.pendente === true;   // resposta da consulta: vale o que a Play disse agora (inclui a compra em análise que aparece como "iniciada" na peça)
      var a = armazenamento(), hoje = D.hojeLocal();
      gravar(a, aplicarResposta(ler(a), r, hoje));
      if (r.estado !== "nenhuma") geracao++;
      avisarMudanca();
      return true;
    }
    return false;
  }
  // Pergunta à Play (sem internet ou sem peça: fica o último estado guardado). Uma pergunta por vez.
  X.conferir = function () {
    if (conferindo) return conferindo;
    conferindo = comTempo(obterLoja(), X.TEMPO_PLAY).then(function (l) {
      if (!l) { conferindo = null; return { ok: false, semPlay: true }; }
      var desde = geracao, seq = ++pedidos;
      return comTempo(Promise.resolve().then(function () { return l.consultar(); }), X.TEMPO_PLAY).then(function (r) { var valeu = guardarResposta(r, desde, seq); conferindo = null; return { ok: valeu }; }, function () { conferindo = null; return { ok: false }; });
    }, function () { conferindo = null; return { ok: false }; });
    return conferindo;
  };
  // Assinar. Toque duplo devolve a mesma promessa: um só pedido. Cancelar na folha da Play não é erro.
  X.assinar = function (plano) {
    if (plano !== "mensal" && plano !== "anual") return Promise.resolve({ resultado: "erro", mensagem: t("plano.erro-compra") });
    if (comprando) return comprando;
    comprando = comTempo(obterLoja(), X.TEMPO_PLAY).then(function (l) {
      if (!l) return { resultado: "erro" };
      return l.comprar(plano);
    }).then(function (r) {
      comprando = null;
      var res = ehObj(r) ? r.resultado : "erro";
      if (res === "aprovada") { guardarResposta({ estado: "ativo", ate: r.ate, plano: r.plano || plano }); return { resultado: "aprovada" }; }
      if (res === "pendente") { pendenteAgora = true; avisarMudanca(); return { resultado: "pendente", mensagem: t("plano.pendente") }; }   // o estado não muda
      if (res === "cancelada" || res === "iniciada") return { resultado: res };
      if (res === "jatem") return X.restaurar().then(function (rest) {
        if (!rest.achou) return { resultado: "erro", mensagem: t("plano.ja-assina") };
        var ciclo = X.estado().ciclo;
        if (!ciclo) return { resultado: "erro", mensagem: t("plano.ja-assina-sem-ciclo") };   // não sabemos qual ciclo a conta assina: nunca "aprovada" no escuro
        return ciclo !== plano ? { resultado: "erro", mensagem: t("plano.ja-assina-outro") } : { resultado: "aprovada" };   // a conta assina o OUTRO ciclo e nada foi trocado: nunca "aprovada"
      });   // a Play diz que esta conta já assina (código 7): confere em vez de dar erro
      if (ehObj(r) && r.confirmacao === true) {   // a compra foi feita; só o acknowledge falhou. Se a peça já a tem nos recibos, o plano fica pago (quem pagou não fica como grátis)
        if (r.comprada === true) { guardarResposta({ estado: "ativo", ate: r.ate, plano: r.plano || plano }); return { resultado: "erro", confirmacao: true, mensagem: t("plano.compra-liberada") }; }
        return { resultado: "erro", confirmacao: true, mensagem: t("plano.compra-sem-confirmacao") };
      }
      return { resultado: "erro", mensagem: t("plano.erro-compra") };
    }, function () { comprando = null; return { resultado: "erro", mensagem: t("plano.erro-compra") }; });
    return comprando;
  };
  // Restaurar assinatura (aparelho novo, reinstalação).
  X.restaurar = function () {
    var semPlay = function () { return { achou: false, erro: true, mensagem: t("plano.sem-conexao") }; };   // não falou com a Play: nunca "Não achamos assinatura"
    return comTempo(obterLoja(), X.TEMPO_PLAY).then(function (l) {
      if (!l) return semPlay();
      var desde = geracao, seq = ++pedidos;
      return comTempo(Promise.resolve().then(function () { return l.restaurar(); }), X.TEMPO_PLAY).then(function (r) {
        if (!guardarResposta(r, desde, seq)) return semPlay();   // resposta que a Play não dá (ou nenhuma): não é "sem assinatura", é "não consegui conferir"
        var achou = r.estado === "ativo" || r.estado === "carencia";
        return achou ? { achou: true } : { achou: false, mensagem: r.pendente === true ? t("plano.pendente") : t("plano.sem-assinatura") };
      }, semPlay);
    }, semPlay);
  };
  X.gerenciar = function () {
    return obterLoja().then(function (l) { return l && l.gerenciar ? Promise.resolve().then(function () { return l.gerenciar(); }).then(function () { return true; }, function () { return false; }) : false; });
  };
  // Abertura do app: registra o dia, pergunta à Play em segundo plano e escuta aprovações que chegam depois (compra fora do app, pendente que passou).
  X.iniciar = function () {
    X.estado();
    if (!ehAndroidAgora() && !lojaFalsa) return Promise.resolve();
    return obterLoja().then(function (l) {
      if (l && l.aoAprovar) seguro(function () { l.aoAprovar(function (r) { guardarResposta(r); }); });
      return X.conferir();
    });
  };

  // Liga o plano ao app (src/app.js, só no Android): `app.plano` ('gratis' | 'pago') acompanha o estado e a tela refaz quando ele muda (evento "dados-mudaram"); vira o dia, confere de novo.
  X.ligar = function (app) {
    var doc = raiz.document;
    function sincronizar() { var n = X.nivel(); if (n !== app.plano) { app.plano = n; if (doc) doc.dispatchEvent(new raiz.CustomEvent("dados-mudaram")); } }
    X.ouvir(sincronizar);
    if (doc) doc.addEventListener("dia-virou", sincronizar);
    if (raiz.addEventListener) raiz.addEventListener("storage", function (e) { if (!e.key || e.key === CHAVE) sincronizar(); });   // outra aba conferiu a Play: esta acompanha
    sincronizar();
    return X.iniciar();
  };

  // A peça `capacitor-plugin-cdv-purchase`: window.CdvPurchase.store (carregada por carregarPeca só no Android; ver docs/android.md).
  // Devolve o objeto { consultar, comprar, restaurar, gerenciar, aoAprovar } ou null (sem a peça: o app segue com o estado guardado).
  function criarLoja(r) {
    var CP = r.CdvPurchase;
    if (!ehAndroidEm(r) || !CP || !CP.store) return null;
    var store = CP.store, plataforma = CP.Platform.GOOGLE_PLAY, pronto = null, aprovados = [], esperaCompra = null, ouvindo = false, confirmando = 0;
    var plugin = r.Capacitor && r.Capacitor.Plugins && r.Capacitor.Plugins.PurchasePlugin, escutaPlugin = false, esperandoResposta = [];

    function nossa(tr) { return !!tr && Array.isArray(tr.products) && tr.products.some(function (p) { return p.id === ASSINATURA; }); }
    function produto() { return store.get(ASSINATURA, plataforma); }
    function fase(offer) { var f = offer.pricingPhases || []; return f[f.length - 1]; }
    // Oferta de LANÇAMENTO (preço menor por alguns ciclos e depois o cheio) primeiro: é o preço que a pessoa vai pagar hoje (docs/precos.json). Oferta com fase grátis nunca (pediria cartão: o plano grátis do app já faz esse papel).
    // Sem lançamento, a oferta sem promoção (menos fases).
    function semGratis(o) { return (o.pricingPhases || []).every(function (f) { return f.priceMicros > 0; }); }
    function lancamento(o) { var f = o.pricingPhases || []; return f.length > 1 && f[0].priceMicros > 0 && f[0].priceMicros < f[f.length - 1].priceMicros; }
    function ofertaDo(plano) {
      var p = produto(), lista = p ? p.offers || [] : [];
      var certas = lista.filter(function (o) { var f = fase(o); return f && f.billingPeriod === PERIODO[plano] && semGratis(o); });
      return certas.filter(lancamento)[0] || certas.sort(function (a, b) { return (a.pricingPhases || []).length - (b.pricingPhases || []).length; })[0] || null;
    }
    function leituraPrecos() {
      var saida = {};
      ["mensal", "anual"].forEach(function (pl) {
        var o = ofertaDo(pl), f = o && (lancamento(o) ? o.pricingPhases[0] : fase(o));
        if (f && f.price && f.priceMicros > 0) {
          saida[pl] = { texto: f.price, micros: f.priceMicros, moeda: f.currency || "" };
          if (lancamento(o)) saida[pl].depois = fase(o).price;   // o preço cheio que vale depois do lançamento
        }
      });
      return saida;
    }
    // O que a Play diz que esta conta tem: a compra confirmada (e não pendente) do nosso produto.
    function estadoIs(tr, nome) { var TS = CP.TransactionState || {}; return !!tr.state && (tr.state === TS[nome] || tr.state === nome.toLowerCase()); }
    // Na Google Play uma compra PENDENTE aparece na peça como INITIATED (ou isPending): é "Pagamento em análise", não assinatura.
    function emAnalise(tr) { return tr.isPending === true || estadoIs(tr, "INITIATED") || estadoIs(tr, "REQUESTED"); }
    // Cancelada ou expirada pela peça, ou com a data de fim já passada, não é assinatura ativa.
    function encerrada(tr) {
      if (tr.isBillingRetryPeriod === true && !estadoIs(tr, "CANCELLED") && !estadoIs(tr, "EXPIRED")) return false;   // carência: a Play tenta cobrar de novo; a data de fim já passou, mas o plano segue (até o fim + GRACA_ATE, em situacao)
      if (tr.isExpired === true || estadoIs(tr, "CANCELLED") || estadoIs(tr, "EXPIRED")) return true;
      var fim = tr.expirationDate ? new Date(tr.expirationDate).getTime() : NaN;
      return !isNaN(fim) && fim < Date.now();
    }
    // O ciclo (mensal ou anual) de uma transação, pela oferta em que foi comprada (vale também para a oferta de lançamento: o que vem antes do "@" é o plano base).
    function cicloDe(tr) {
      var oferta = tr.products && tr.products[0] && tr.products[0].offerId, achado;
      if (oferta) ["mensal", "anual"].forEach(function (pl) { var o = ofertaDo(pl); if (o && (o.id === oferta || String(oferta).split("@")[0] === String(o.id).split("@")[0])) achado = pl; });
      return achado;
    }
    // Quem já assina o OUTRO ciclo: a Play recebe o token da assinatura antiga para SUBSTITUIR (sem ele a conta já "tem" o produto, código 7, e nada troca). Anual vale já; mensal só no fim do período pago.
    function trocaDe(plano) {
      var token = null;
      (store.localReceipts || []).forEach(function (rc) {
        (rc.transactions || []).forEach(function (tr) {
          if (!nossa(tr) || emAnalise(tr) || encerrada(tr)) return;
          var guardado = ler(armazenamento()), viva = guardado && guardado.play && guardado.play.estado !== "nenhuma" ? guardado.play.plano : undefined;
          var ciclo = cicloDe(tr) || viva, tk = (tr.nativePurchase && tr.nativePurchase.purchaseToken) || rc.purchaseToken;
          if ((!ciclo || ciclo !== plano) && tk) token = tk;   // ciclo desconhecido (a transação local da peça não traz a oferta, celular novo): manda o token mesmo assim; sem ele a Play responde "já assina" (código 7) e nada troca
        });
      });
      return token ? { googlePlay: { oldPurchaseToken: token, replacementMode: plano === "anual" ? "IMMEDIATE_WITH_TIME_PRORATION" : "DEFERRED" } } : undefined;
    }
    function lerAssinatura() {
      var achada = null, pendente = false;
      (store.localReceipts || []).forEach(function (rc) {
        (rc.transactions || []).forEach(function (tr) {
          if (!nossa(tr)) return;
          if (emAnalise(tr)) { pendente = true; return; }
          if (encerrada(tr)) return;
          if (!achada || (tr.purchaseDate && achada.purchaseDate && tr.purchaseDate > achada.purchaseDate)) achada = tr;
        });
      });
      var p = produto();
      if (!achada && !(p && p.owned)) return pendente ? { estado: "nenhuma", pendente: true } : { estado: "nenhuma" };
      var saida = { estado: achada && achada.isBillingRetryPeriod === true ? "carencia" : "ativo" };
      if (achada && achada.expirationDate) { var ate = seguro(function () { return D.hojeLocal(new Date(achada.expirationDate)); }, null); if (ate) saida.ate = ate; }
      var ciclo = achada && cicloDe(achada);
      if (ciclo) saida.plano = ciclo;
      return saida;
    }
    function avisarPendente() { aprovados.forEach(function (f) { f({ pendente: true }); }); if (esperaCompra) esperaCompra({ resultado: "pendente" }); }
    // finish() não espera o acknowledge nem rejeita: a compra só está confirmada quando a peça marcou a transação como finalizada (ou ela já vinha confirmada).
    function confirmada(tr) {
      return new Promise(function (ok) {
        var t0 = Date.now();
        (function ver() {
          if (tr.isAcknowledged === true || estadoIs(tr, "FINISHED")) return ok(true);
          if (Date.now() - t0 > X.esperas.ack) return ok(false);
          setTimeout(ver, 100);
        })();
      });
    }
    function iniciar() {
      if (pronto) return pronto;
      if (!ouvindo) {   // uma vez só: se o initialize falhar e a próxima tentativa recomeçar, os ouvintes não se repetem (o acknowledge não pode sair duas vezes)
        ouvindo = true;
        // O Java do plugin devolve getPurchases() na hora e manda as compras DEPOIS, pelo evento setPurchases (se a consulta da Play falhar, nunca manda nada).
        // Quem confere espera este evento: sem ele não há resposta da Play, e ausência de resposta nunca é "nenhuma assinatura". Registrado antes do initialize
        // para rodar depois do ouvinte da peça (o setTimeout 0 deixa os recibos já lidos pela peça).
        if (plugin && typeof plugin.addListener === "function") {
          escutaPlugin = true;
          seguro(function () {
            var h = plugin.addListener("setPurchases", function () { setTimeout(function () { esperandoResposta.splice(0).forEach(function (f) { f(); }); }, 0); });
            if (h && typeof h.then === "function") h.then(null, function () { escutaPlugin = false; });
          });
        }
        store.register([{ id: ASSINATURA, type: CP.ProductType.PAID_SUBSCRIPTION, platform: plataforma }]);
        // Compra aprovada: confirma (acknowledge) à Play com finish() e só avisa o app quando a confirmação terminou. Pendente não confirma nada.
        store.when().approved(function (tr) {
          if (!nossa(tr)) return;
          if (tr.isPending) { avisarPendente(); return; }
          confirmando++;   // a aprovação chegou: o prazo de espera do evento não responde "iniciada" enquanto o acknowledge termina
          Promise.race([Promise.resolve(tr.finish()), new Promise(function (rs) { setTimeout(rs, X.esperas.ack); })]).then(function () { return confirmada(tr); }, function () { return false; }).then(function (confirmou) {
            confirmando--;
            if (!confirmou) { var feita = lerAssinatura(); if (esperaCompra) esperaCompra(feita.estado !== "nenhuma" ? { resultado: "erro", confirmacao: true, comprada: true, ate: feita.ate, plano: feita.plano } : { resultado: "erro", confirmacao: true }); return; }   // comprou, mas a confirmação não terminou: a Play a repete na próxima abertura
            var a = lerAssinatura(); a.estado = "ativo";
            aprovados.forEach(function (f) { f(a); });
            if (esperaCompra) esperaCompra({ resultado: "aprovada", ate: a.ate, plano: a.plano });
          });
        });
        // Na Google Play a compra PENDENTE chega pelo evento initiated (nunca por approved).
        if (store.when().initiated) store.when().initiated(function (tr) { if (nossa(tr) && tr.isPending === true) avisarPendente(); });
      }
      // initialize devolve a lista de erros (STORE_BLOCKED, consulta das compras que falhou...) em vez de lançar: erro aqui NUNCA vira "nenhuma assinatura".
      // Produto que ainda não está publicado na Play (INVALID_PRODUCT_ID) não é falha da conferência: só não há preço nem compra dele.
      pronto = comTempo(Promise.resolve(store.initialize([plataforma])).then(function (erros) {
        if (falhaDaPeca(erros, CP.ErrorCode && CP.ErrorCode.INVALID_PRODUCT_ID)) throw new Error("a Google Play devolveu erro");   // texto-tecnico: erro interno que a tela nunca mostra
        return store.update ? store.update() : null;
      }), X.TEMPO_PLAY);
      pronto.then(null, function () { pronto = null; });   // falhou ou demorou: a próxima tentativa começa de novo
      return pronto;
    }
    // Pergunta à Play de novo e DEVOLVE o erro (o initialize da peça engole o do getPurchases: sem isto, falha de rede viraria "nenhuma assinatura").
    function proximaResposta() {
      return new Promise(function (ok, nok) {
        var timer = setTimeout(function () { var i = esperandoResposta.indexOf(chegou); if (i !== -1) esperandoResposta.splice(i, 1); nok(new Error("a Google Play não mandou as compras")); }, X.esperas.consulta);   // texto-tecnico: erro interno que a tela nunca mostra
        function chegou() { clearTimeout(timer); ok(); }
        esperandoResposta.push(chegou);
      });
    }
    function atualizar() {
      var chegou = escutaPlugin ? proximaResposta() : null;   // criada ANTES de perguntar: a resposta pode chegar antes de restorePurchases voltar
      if (chegou) chegou.then(null, function () { /* tratada abaixo */ });
      return Promise.resolve(store.restorePurchases()).then(function (erro) {
        if (falhaDaPeca(erro)) throw new Error("a Google Play devolveu erro");   // texto-tecnico: erro interno que a tela nunca mostra
        return chegou;   // só segue quando a Play mandou as compras (vazias ou não); sem evento no prazo, rejeita: "não consegui conferir"
      }).then(function () {
        var a = lerAssinatura(); a.precos = leituraPrecos(); return a;
      });
    }
    return {
      consultar: function () { return iniciar().then(atualizar); },
      comprar: function (plano) {
        return iniciar().then(function () {
          var oferta = ofertaDo(plano);
          if (!oferta) return { resultado: "erro" };
          return new Promise(function (ok) {
            var minha = esperaCompra = function (res) { esperaCompra = null; ok(res); };
            var troca = trocaDe(plano);
            Promise.resolve(troca ? store.order(oferta, troca) : store.order(oferta)).then(function (err) {
              // A folha da Play fechou sem erro: a aprovação (ou a pendência) chega pela peça logo depois; espera o evento antes de dizer "iniciada".
              if (!err) { setTimeout(function () { if (esperaCompra === minha && !confirmando) minha({ resultado: "iniciada" }); }, X.esperas.evento); return; }
              // Cancelar na folha chega como USER_CANCELED, código "1" (texto, o Java do plugin); a peça usa PAYMENT_CANCELLED. Código 7 = ITEM_ALREADY_OWNED.
              var cod = Number(err.code), cancelou = cod === 1 || cod === (CP.ErrorCode && CP.ErrorCode.PAYMENT_CANCELLED), jaTem = cod === 7;
              if (esperaCompra) { var g = esperaCompra; esperaCompra = null; g({ resultado: cancelou ? "cancelada" : jaTem ? "jatem" : "erro" }); }
            }, function () { if (esperaCompra) { var h = esperaCompra; esperaCompra = null; h({ resultado: "erro" }); } });
          });
        });
      },
      restaurar: function () { return iniciar().then(atualizar); },
      gerenciar: function () { return Promise.resolve(store.manageSubscriptions(plataforma)); },
      aoAprovar: function (f) { aprovados.push(f); }
    };
  }
  X.criarLoja = criarLoja;

  return X;
});
