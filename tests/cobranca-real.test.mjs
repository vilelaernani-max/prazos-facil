// T-8: testes do plano (src/plano.js) com a peça de VERDADE (www/store.js de capacitor-plugin-cdv-purchase 13.20.0) e só a ponte nativa
// (Capacitor.Plugins.PurchasePlugin) falsa. Prova o que o objeto falso de tests/plano.test.mjs não prova: o que a peça real faz com erros
// (initialize engole o erro do getPurchases), com a ordem dos eventos (buy volta antes do evento) e com o acknowledge (finish() não espera nem rejeita).
// A compra de verdade continua só no aparelho (docs/android.md, seção 7).
// A peça não é dependência do repositório. Onde está: variável CDV_PURCHASE_DIR (pasta do pacote desempacotado, a que tem www/store.js).
//   mkdir /tmp/cdv && cd /tmp/cdv && npm pack capacitor-plugin-cdv-purchase@13.20.0 && tar xzf *.tgz && CDV_PURCHASE_DIR=/tmp/cdv/package npm test
// Sem a variável este arquivo AVISA e pula; no CI (CDV_EXIGIR=1) a falta da peça é falha.
import { test } from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const DIR = process.env.CDV_PURCHASE_DIR;
const PECA = DIR ? join(DIR, "www", "store.js") : "";
const TEM = !!PECA && existsSync(PECA);
if (!TEM) {
  console.warn("AVISO: tests/cobranca-real.test.mjs PULADO: defina CDV_PURCHASE_DIR com o pacote capacitor-plugin-cdv-purchase@13.20.0 desempacotado (veja o topo do arquivo).");
  if (process.env.CDV_EXIGIR === "1") test("a peça capacitor-plugin-cdv-purchase está disponível (CDV_EXIGIR=1)", () => assert.fail("CDV_PURCHASE_DIR não aponta para o pacote"));
}
const dados = (f) => readFileSync(new URL("../src/" + f, import.meta.url), "utf8");
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));
const hojeTexto = () => { const d = new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }; // relógio-livre: a peça real e os prazos dela rodam em tempo de verdade
const HOJE = hojeTexto();
const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }; // relógio-livre: a peça real e os prazos dela rodam em tempo de verdade
const ASSINATURA = "prazos_facil_assinatura";

// Um "aparelho": a peça real, a ponte nativa FIEL ao PurchasePlugin.java 13.20.0 e o plano do app. `op` diz o que a Play faz neste cenário.
// Como o Java: getPurchases() resolve NA HORA e as compras chegam DEPOIS pelo evento setPurchases (se a consulta da Play falha, só há Log.d: nada rejeita, nenhum evento);
// buy/subscribe só resolvem DEPOIS do evento purchasesUpdated; cancelar rejeita com message "USER_CANCELED" e code "1" (texto); já assina rejeita com code "7".
function aparelho(op) {
  op = Object.assign({ planos: { mensal: "P1M", anual: "P1Y" }, produtoNaPlay: true, compras: [], consultaFalha: false, atrasoConsulta: 30, estadoCompra: 1, cancelar: false, jaAssina: false, falhaAck: false, ackNunca: false, atrasoAck: 0, atrasoEvento: 60 }, op || {});
  const g = { console: { log() {}, warn() {}, info() {}, error() {}, debug() {} }, setTimeout, clearTimeout, setInterval: () => 0, clearInterval() {}, Promise, Date, JSON, Math, Array, Error, Number, String, isNaN, parseInt, Intl, Symbol, Map, Set, URL };
  g.window = g; g.globalThis = g;
  const mem = new Map();
  g.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const ouvintes = {}, chamadas = [], subscribes = [], emitir = (ev, data) => (ouvintes[ev] || []).forEach((f) => f(data));
  const compra = (extra) => Object.assign({ orderId: "GPA.1", purchaseToken: "tok-1", productIds: [ASSINATURA], getPurchaseState: 1, acknowledged: true, autoRenewing: true, purchaseTime: Date.now() - 86400000, quantity: 1, productId: ASSINATURA }, extra || {}); // relógio-livre: a peça real e os prazos dela rodam em tempo de verdade
  const fases = { mensal: ["R$ 9,90", 9900000], anual: ["R$ 79,90", 79900000] };
  const produto = () => ({ product_format: "v12.0", product_type: "subs", productId: ASSINATURA, title: "t", description: "", offers: ["mensal", "anual"].filter((p) => op.planos[p]).map((p) => ({ base_plan_id: p, offer_id: null, token: "tk-" + p, pricing_phases: [{ formatted_price: fases[p][0], price_amount_micros: fases[p][1], price_currency_code: "BRL", billing_period: op.planos[p], billing_cycle_count: 0, recurrence_mode: "INFINITE_RECURRING" }] })) });
  const rejeita = (message, code) => Promise.reject(Object.assign(new Error(message), { code }));
  const naPlay = op.compras.map((c) => (c && typeof c === "object" ? c : {})); // o que a Play tem nesta conta (cresce quando a compra passa)
  const comprar = () => {
    chamadas.push("buy");
    return new Promise((ok, nok) => setTimeout(() => {
      if (op.cancelar) return nok(Object.assign(new Error("USER_CANCELED"), { code: "1" }));
      if (op.jaAssina) return nok(Object.assign(new Error("Item already owned"), { code: "7" }));
      const nova = { acknowledged: false, getPurchaseState: op.estadoCompra, orderId: "GPA.2", purchaseToken: "tok-2" };
      if (op.estadoCompra === 1) naPlay.push(nova);
      emitir("purchasesUpdated", { purchases: [compra(nova)] }); // o Java emite ANTES de resolver o buy
      ok();
    }, op.atrasoEvento));
  };
  g.Capacitor = {
    isNativePlatform: () => true, getPlatform: () => "android",
    Plugins: { PurchasePlugin: {
      addListener(ev, f) { (ouvintes[ev] = ouvintes[ev] || []).push(f); return Promise.resolve({ remove() {} }); },
      init() { chamadas.push("init"); return Promise.resolve(); },
      getAvailableProducts() { chamadas.push("getAvailableProducts"); return Promise.resolve({ products: op.produtoNaPlay ? [produto()] : [] }); },
      getPurchases() {
        chamadas.push("getPurchases");
        if (!op.consultaFalha) setTimeout(() => emitir("setPurchases", { purchases: naPlay.map((c) => compra(c)) }), op.atrasoConsulta);
        return Promise.resolve(); // resolve antes das compras; a falha da consulta nunca chega aqui
      },
      subscribe(a) { chamadas.push("subscribe"); subscribes.push(JSON.stringify(a)); return comprar(); },
      buy() { return comprar(); },
      acknowledgePurchase() {
        chamadas.push("acknowledgePurchase");
        if (op.ackNunca) return new Promise(() => {});
        if (op.falhaAck) return rejeita("ack falhou", "6777012");
        return new Promise((ok) => setTimeout(ok, op.atrasoAck));
      },
      getStorefront() { return Promise.resolve({ countryCode: "BR" }); },
      manageSubscriptions() {}
    } }
  };
  g.CdvPurchaseCapacitor = { installed: true };
  g.document = { addEventListener() {}, readyState: "complete" }; g.navigator = { userAgent: "Android", language: "pt-BR", languages: ["pt-BR"] }; g.location = { href: "x" };
  vm.createContext(g);
  vm.runInContext(readFileSync(PECA, "utf8"), g);
  for (const f of ["idiomas/pt-BR.js", "idiomas/en.js", "idiomas/es.js", "idioma.js", "datas.js", "idiomas/sob-demanda/plano.js", "plano-loja.js", "plano.js"]) vm.runInContext(dados(f), g);
  g.Plano.usarAmbiente({ armazenamento: g.localStorage, android: true });
  return { g, P: g.Plano, chamadas, subscribes, mem, reg: () => JSON.parse(mem.get(g.Plano.CHAVE)), conta: (a) => chamadas.filter((x) => x === a).length };
}
// os objetos nascem noutro "realm" (vm): comparar pelo JSON
const igual = (a, b, m) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b, m);
const guardar = (ap, r) => ap.mem.set(ap.P.CHAVE, JSON.stringify(r));
const ASSINANTE = { v: 1, maior: HOJE, play: { estado: "ativo", em: HOJE, ate: dia(20) } }; // a Play dizia ativo
const SEM_PLANO = { v: 1, maior: HOJE, play: { estado: "nenhuma", em: HOJE } };
const t = (nome, fn) => { if (TEM) test(nome, { timeout: 30000 }, fn); };   // sem a peça os testes nem são registrados (o AVISO acima diz por quê)

t("peça real: assinante com a Play respondendo bem fica ativo, e o preço é o texto da Play", async () => {
  const ap = aparelho({ compras: ["x"] }); guardar(ap, ASSINANTE);
  await ap.P.iniciar();
  assert.equal(ap.P.estado().estado, "ativo");
  assert.equal(ap.P.precos().mensal.texto, "R$ 9,90");
  assert.equal(ap.P.precos().anual.texto, "R$ 79,90");
});

t("C1: a consulta da Play falha em silêncio (o Java só faz Log.d: nenhum evento, nenhum erro): conferir diz 'não consegui conferir' e quem era ativo continua ativo", async () => {
  const ap = aparelho({ compras: ["x"], consultaFalha: true }); guardar(ap, ASSINANTE);
  ap.P.esperas.consulta = 400; // o prazo de verdade é de 10 s; o teste o encurta
  const t0 = Date.now(), r = await ap.P.conferir(); // relógio-livre: a peça real e os prazos dela rodam em tempo de verdade
  assert.equal(r.ok, false, "a conferência tem que dizer 'não consegui conferir'");
  assert.ok(Date.now() - t0 >= 350, "esperou o prazo antes de desistir"); // relógio-livre: a peça real e os prazos dela rodam em tempo de verdade
  assert.equal(ap.reg().play.estado, "ativo", "NUNCA grava 'nenhuma' por falta de evento");
  assert.equal(ap.P.estado().estado, "ativo");
  assert.equal(ap.P.nivel() === "pago", true);
  const rest = await ap.P.restaurar();
  assert.equal(rest.erro, true);
  assert.equal(rest.achou, false);
  assert.match(rest.mensagem, /Não conseguimos falar com a Google Play/);
  assert.equal(ap.reg().play.estado, "ativo");
});

t("C1: resposta lenta da Play (10 ms a vários segundos): o assinante fica ativo, nunca 'nenhuma' antes da resposta", async () => {
  for (const atraso of [10, 300, 3000]) {
    const ap = aparelho({ compras: ["x"], atrasoConsulta: atraso }); guardar(ap, ASSINANTE);
    const r = await ap.P.conferir();
    assert.equal(r.ok, true, "atraso " + atraso);
    assert.equal(ap.reg().play.estado, "ativo", "atraso " + atraso);
    assert.equal(ap.P.nivel() === "pago", true, "atraso " + atraso);
  }
});

t("C1: abertura a frio de assinante (consulta de 1,5 s): em nenhum instante o app o trata como vencido e, na resposta, segue ativo", async () => {
  const ap = aparelho({ compras: ["x"], atrasoConsulta: 1500 }); guardar(ap, ASSINANTE);
  let pronto = false;
  const p = ap.P.iniciar().then(() => { pronto = true; });
  const vistos = [];
  while (!pronto) { vistos.push([ap.P.estado().estado, ap.reg().play.estado]); await esperar(100); }
  assert.ok(vistos.length >= 5, "amostrou durante a espera");
  assert.deepEqual([...new Set(vistos.map((v) => v.join("/")))], ["ativo/ativo"]);
  await p;
  assert.equal(ap.P.estado().estado, "ativo");
  assert.equal(ap.reg().play.estado, "ativo");
});

t("C1: Restaurar com assinatura na conta (aparelho novo, resposta lenta) acha e ativa; sem assinatura diz 'Não achamos' só depois da resposta vazia; consulta que falha diz que não falou com a Play", async () => {
  const com = aparelho({ compras: ["x"], atrasoConsulta: 800 }); guardar(com, SEM_PLANO);
  assert.equal(com.P.estado().estado, "gratis");
  const r1 = await com.P.restaurar();
  igual(r1, { achou: true });
  assert.equal(com.P.estado().estado, "ativo");
  const sem = aparelho({ compras: [], atrasoConsulta: 200 }); guardar(sem, SEM_PLANO);
  const r2 = await sem.P.restaurar();
  assert.deepEqual([r2.achou, r2.mensagem], [false, "Não achamos assinatura nesta conta Google."]);
  assert.equal(sem.reg().play.estado, "nenhuma");
  const falha = aparelho({ compras: ["x"], consultaFalha: true }); guardar(falha, SEM_PLANO);
  falha.P.esperas.consulta = 300;
  const r3 = await falha.P.restaurar();
  assert.deepEqual([r3.achou, r3.erro, r3.mensagem], [false, true, falha.P.texto("plano.sem-conexao")]);
  assert.notEqual(r3.mensagem, "Não achamos assinatura nesta conta Google.");
});

t("1: a Play respondeu sem assinatura (sem erro): isso sim vira modo consulta", async () => {
  const ap = aparelho({ compras: [] }); guardar(ap, SEM_PLANO);
  const r = await ap.P.conferir();
  assert.equal(r.ok, true);
  assert.equal(ap.reg().play.estado, "nenhuma");
  assert.equal(ap.P.estado().estado, "gratis");
});

t("2: compra aprovada: buy volta antes do evento; o resultado espera o evento e só diz 'aprovada' depois do acknowledge", async () => {
  const ap = aparelho({}); guardar(ap, SEM_PLANO);
  await ap.P.iniciar();
  const t0 = Date.now(), r = await ap.P.assinar("anual"); // relógio-livre: a peça real e os prazos dela rodam em tempo de verdade
  assert.equal(r.resultado, "aprovada", "resultado: " + JSON.stringify(r));
  assert.equal(ap.P.estado().estado, "ativo");
  assert.equal(ap.conta("acknowledgePurchase"), 1);
  assert.ok(Date.now() - t0 >= 50, "esperou o evento, não respondeu 'iniciada' na hora"); // relógio-livre: a peça real e os prazos dela rodam em tempo de verdade
});

t("2: compra pendente chega por 'initiated' (nunca approved) e mostra 'Pagamento em análise' sem virar assinatura", async () => {
  const ap = aparelho({ estadoCompra: 2 }); guardar(ap, SEM_PLANO);
  await ap.P.iniciar();
  const r = await ap.P.assinar("anual");
  assert.equal(r.resultado, "pendente", "resultado: " + JSON.stringify(r));
  assert.match(r.mensagem, /em análise/i);
  assert.equal(ap.P.pendente(), true);
  assert.equal(ap.P.estado().estado, "gratis");
  assert.equal(ap.conta("acknowledgePurchase"), 0);
});

t("3: acknowledge que falha (finish() não rejeita): a compra NÃO conta como confirmada e a mensagem de falha é alcançada", async () => {
  const ap = aparelho({ falhaAck: true }); guardar(ap, SEM_PLANO);
  ap.P.esperas.ack = 500; // os testes encurtam a espera do acknowledge
  await ap.P.iniciar();
  const r = await ap.P.assinar("anual");
  assert.equal(r.resultado, "erro", "resultado: " + JSON.stringify(r));
  assert.equal(r.confirmacao, true);
  assert.match(r.mensagem, /compra foi feita/);
});

t("5: produto ausente na Play (a peça devolve INVALID_PRODUCT_ID): a 1ª conferência e as seguintes dão certo, sem preço inventado", async () => {
  const ap = aparelho({ produtoNaPlay: false }); guardar(ap, SEM_PLANO);
  const r = await ap.P.iniciar();
  assert.equal(r.ok, true, "a primeira conferência não pode quebrar");
  assert.equal((await ap.P.conferir()).ok, true);
  assert.deepEqual(Object.keys(ap.P.precos()), []);
  assert.equal((await ap.P.assinar("anual")).resultado, "erro");
});

t("5: o approved é registrado uma vez só mesmo com várias conferências (um acknowledge)", async () => {
  const ap = aparelho({}); guardar(ap, SEM_PLANO);
  await ap.P.iniciar(); await ap.P.conferir(); await ap.P.conferir();
  const r = await ap.P.assinar("mensal");
  await esperar(200);
  assert.equal(r.resultado, "aprovada");
  assert.equal(ap.conta("acknowledgePurchase"), 1, "acknowledge pedido " + ap.conta("acknowledgePurchase") + " vezes");
});

t("5: o ciclo vem do período da Play: base plan 'mensal' cobrando P3M não aparece como mensal", async () => {
  const ap = aparelho({ planos: { mensal: "P3M", anual: "P1Y" } }); guardar(ap, SEM_PLANO);
  await ap.P.iniciar();
  assert.equal(ap.P.precos().mensal, undefined);
  assert.equal(ap.P.precos().anual.texto, "R$ 79,90");
  assert.equal(ap.P.economiaAnual(ap.P.precos()), null);
  assert.equal((await ap.P.assinar("mensal")).resultado, "erro");
});

t("3: acknowledge que nunca termina: espera o limite e diz que a compra foi feita e não confirmada", async () => {
  const ap = aparelho({ ackNunca: true }); guardar(ap, SEM_PLANO);
  ap.P.esperas.ack = 400;
  await ap.P.iniciar();
  const r = await ap.P.assinar("anual");
  assert.equal(r.resultado, "erro");
  assert.equal(r.confirmacao, true);
});

t("M2: cancelar na folha da Play (reject USER_CANCELED, code \"1\" em texto) não mostra erro e não muda nada", async () => {
  const ap = aparelho({ cancelar: true }); guardar(ap, SEM_PLANO);
  await ap.P.iniciar();
  const r = await ap.P.assinar("mensal");
  igual(r, { resultado: "cancelada" });
  assert.equal(ap.P.estado().estado, "gratis");
  assert.equal(ap.conta("acknowledgePurchase"), 0);
});

t("M2: quem já assina e toca Assinar em aparelho novo (ITEM_ALREADY_OWNED, code \"7\") é conferido e fica ativo; se a Play não mostrar a assinatura, a frase não diz 'Nada foi cobrado'", async () => {
  const ap = aparelho({ jaAssina: true, compras: ["x"] }); guardar(ap, SEM_PLANO);
  await ap.P.iniciar();
  igual(await ap.P.assinar("anual"), { resultado: "erro", mensagem: ap.P.texto("plano.ja-assina-sem-ciclo") });   // mudou (Muse M2): antes dizia "aprovada" sem saber o ciclo; a conta fica ativa (restaurada), mas nada é dado por trocado
  assert.equal(ap.P.estado().estado, "ativo");
  const vazio = aparelho({ jaAssina: true, compras: [] }); guardar(vazio, SEM_PLANO);
  await vazio.P.iniciar();
  const r = await vazio.P.assinar("anual");
  assert.deepEqual([r.resultado, r.mensagem], ["erro", vazio.P.texto("plano.ja-assina")]);
  assert.doesNotMatch(r.mensagem, /Nada foi cobrado/);
});

t("Muse M2: celular novo, a conta assina o mensal e o recibo local não diz o ciclo: assinar o anual manda o token da compra à Play (troca) e, se ela ainda disser código 7, não responde 'aprovada' no escuro", async () => {
  const ap = aparelho({ jaAssina: true, compras: ["x"] }); guardar(ap, SEM_PLANO);
  await ap.P.iniciar();
  assert.equal(ap.P.estado().estado, "ativo");
  assert.equal(ap.P.estado().ciclo, undefined, "a peça real não traz a oferta: o ciclo é desconhecido");
  const r = await ap.P.assinar("anual");
  assert.match(ap.subscribes[0] || "", /oldPurchaseToken\W+tok-1/, "o pedido leva o token da compra conhecida: " + ap.subscribes[0]);
  assert.deepEqual([r.resultado, r.mensagem], ["erro", ap.P.texto("plano.ja-assina-sem-ciclo")], JSON.stringify(r));
});

t("M3: o prazo de espera do evento não responde 'iniciada' enquanto o acknowledge ainda termina (aprovada chega depois do prazo)", async () => {
  const ap = aparelho({ atrasoAck: 700 }); guardar(ap, SEM_PLANO);
  await ap.P.iniciar();
  ap.P.esperas.evento = 900; // a peça aprova ~0,6 s depois do evento e o acknowledge leva mais 0,7 s: o prazo de 0,9 s cai no meio
  const t0 = Date.now(), r = await ap.P.assinar("anual"); // relógio-livre: a peça real e os prazos dela rodam em tempo de verdade
  assert.equal(r.resultado, "aprovada", "resultado: " + JSON.stringify(r));
  assert.ok(Date.now() - t0 > 900, "a resposta veio depois do prazo, com o acknowledge pronto"); // relógio-livre: a peça real e os prazos dela rodam em tempo de verdade
  assert.equal(ap.conta("acknowledgePurchase"), 1);
  assert.equal(ap.P.estado().estado, "ativo");
});

t("Muse 2 (peça real): quem assina o mensal e pede o anual manda ao Play Billing o token da assinatura antiga e o modo de troca; a primeira compra não leva token", async () => {
  const ap = aparelho({ compras: ["x"] }); guardar(ap, { v: 1, maior: HOJE, play: { estado: "ativo", em: HOJE, ate: dia(20), plano: "mensal" } });
  await ap.P.iniciar(); await ap.P.assinar("anual");
  assert.equal(ap.subscribes.length, 1);
  assert.match(ap.subscribes[0], /"oldPurchaseToken":"tok-1"/, ap.subscribes[0]);
  assert.match(ap.subscribes[0], /IMMEDIATE_WITH_TIME_PRORATION/);
  const nova = aparelho({}); guardar(nova, SEM_PLANO);
  await nova.P.iniciar(); await nova.P.assinar("anual");
  assert.doesNotMatch(nova.subscribes[0], /oldPurchaseToken/);
});

t("Muse 22 (peça real): acknowledge que falha depois de a compra entrar nos recibos: o plano fica pago e o texto não diz que a Play confirma sozinha", async () => {
  const ap = aparelho({ falhaAck: true }); guardar(ap, SEM_PLANO);
  ap.P.esperas.ack = 500;
  await ap.P.iniciar();
  const r = await ap.P.assinar("anual");
  assert.deepEqual([r.resultado, r.confirmacao], ["erro", true]);
  assert.equal(ap.P.estado().plano, "pago");
  assert.doesNotMatch(r.mensagem, /confirma sozinha/);
});
