// T-8 (docs/spec/0.1.0.md, CA-16 e CA-17): plano 'gratis' | 'pago' pela Google Play. A Play é simulada: uma loja falsa no lugar da peça `capacitor-plugin-cdv-purchase`
// (a peça de verdade roda em tests/cobranca-real.test.mjs). O que só o aparelho prova (compra real, acknowledge, restaurar noutro aparelho) está em docs/android.md.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { carregarComBanco, carregarDados } from "./apoio/banco-falso.mjs";
import { aplicarManifest, aplicarGradle, aplicarVariaveis, comPlugins, versaoBilling, codigoDaVersao, regrasExtracao, BASE, PLUGINS, PLUGINS_ARQUIVO } from "../tools/preparar-android.mjs";
import { listaDo } from "../tools/montar-web.mjs";

const require = createRequire(import.meta.url);
const Plano = require("../src/plano.js");
const ler = (f) => readFileSync(new URL("../" + f, import.meta.url), "utf8");
const HOJE = "2027-03-10";
const dia = (n, base = HOJE) => { const d = new Date(Date.UTC(+base.slice(0, 4), +base.slice(5, 7) - 1, +base.slice(8, 10) + n)); return d.getUTCFullYear() + "-" + String(d.getUTCMonth() + 1).padStart(2, "0") + "-" + String(d.getUTCDate()).padStart(2, "0"); };
const agora = (data) => new Date(data + "T12:00:00");
const sit = (r, hoje, android = true) => Plano.situacao(r, hoje, android);
const pago = (extra = {}) => ({ v: 1, maior: HOJE, play: { estado: "ativo", em: HOJE, ate: dia(20), plano: "mensal", ...extra } });

function armazenamentoFalso() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), mapa: m };
}
function ambiente({ android = true } = {}) { const a = armazenamentoFalso(); Plano.usarAmbiente({ armazenamento: a, android }); Plano.usarLoja(null); return a; }
const guardar = (a, r) => a.setItem(Plano.CHAVE, JSON.stringify(r));

// ---------- regras ----------
test("CA-16/CA-17: sem registro ou sem resposta da Play o plano é gratis; ativo e carência são pago; nenhuma volta a gratis; na web nunca há plano pago", () => {
  assert.deepEqual([sit(null, HOJE).estado, sit(null, HOJE).plano], ["gratis", "gratis"]);
  assert.deepEqual([sit(pago(), HOJE).estado, sit(pago(), HOJE).plano, sit(pago(), HOJE).ciclo, sit(pago(), HOJE).ate], ["ativo", "pago", "mensal", dia(20)]);
  assert.equal(sit(pago({ plano: "anual" }), HOJE).ciclo, "anual");
  assert.deepEqual([sit({ ...pago(), play: { estado: "carencia", em: HOJE } }, HOJE).estado, sit({ ...pago(), play: { estado: "carencia", em: HOJE } }, HOJE).plano], ["carencia", "pago"]);
  assert.equal(sit({ ...pago(), play: { estado: "nenhuma", em: HOJE } }, HOJE).plano, "gratis", "cancelado e vencido: a Play diz que não há assinatura");
  const web = sit(pago(), HOJE, false);
  assert.deepEqual([web.estado, web.plano], ["semplay", "gratis"], "fora do Android a compra não existe");
});

test("CA-17 (decisão de 29/12/2026): o pago vale até o fim que a Play informou + 3 dias; passou disso, conferida ou não, volta a gratis; sem data de fim, 35 dias desde a última conferência", () => {
  const r = (ate, em) => ({ v: 1, maior: HOJE, play: { estado: "ativo", em, ate } });
  assert.equal(sit(r(dia(-3), dia(-4)), HOJE).plano, "pago", "3 dias de folga");
  const velha = sit(r(dia(-10), dia(-2)), HOJE);
  assert.deepEqual([velha.plano, velha.estado], ["gratis", "gratis"], "consultada depois do fim e ainda com a data velha: não renovou");
  const sem = sit(r(dia(-10), dia(-20)), HOJE);
  assert.deepEqual([sem.plano, sem.estado, sem.precisaConectar], ["gratis", "gratis", false], "nunca consultada depois do fim e já passou da folga: volta a gratis (o item fica)");
  assert.deepEqual([sit(r(dia(-1), dia(-20)), HOJE).plano, sit(r(dia(-1), dia(-20)), HOJE).precisaConectar], ["pago", true], "dentro da folga de 3 dias: pago, pede conferência");
  assert.equal(sit(r(dia(30), dia(-1)), HOJE).precisaConectar, false);
  const semFim = (em, estado = "ativo") => sit({ v: 1, maior: HOJE, play: { estado, em } }, HOJE);
  assert.equal(semFim(dia(-35)).plano, "pago", "35 dias sem conferir ainda vale");
  assert.deepEqual([semFim(dia(-36)).plano, semFim(dia(-36), "carencia").plano], ["gratis", "gratis"], "36 dias sem conferir e sem data de fim: gratis");
  assert.equal(semFim(dia(-30)).precisaConectar, false); assert.equal(semFim(dia(-31)).precisaConectar, true);
});

test("CA-6 do molde de cobrança: ativo há mais de 30 dias sem falar com a Play pede para conectar, sem tirar o plano", () => {
  const ativo = (em) => ({ v: 1, maior: HOJE, play: { estado: "ativo", em, ate: dia(400) } });
  assert.equal(sit(ativo(dia(-30)), HOJE).precisaConectar, false, "30 dias ainda não");
  const s31 = sit(ativo(dia(-31)), HOJE);
  assert.deepEqual([s31.precisaConectar, s31.plano], [true, "pago"]);
});

test("relógio: para trás não prolonga (vale a maior data vista); 2099 não vira o maior guardado; antes da compilação vale a compilação; PISO é a data do topo do CHANGELOG", () => {
  const r = { v: 1, maior: dia(10), play: { estado: "ativo", em: dia(-20), ate: HOJE } };
  assert.equal(sit(r, HOJE).plano, "gratis", "relógio atrasado: a conta usa a maior data vista (dia 10), então o fim (e a folga) já passou: não prolonga");
  assert.equal(sit(r, HOJE).relogioSuspeito, true);
  assert.equal(sit(pago(), HOJE).relogioSuspeito, false);
  assert.equal(Plano.registrarDia(pago(), "2099-05-05").maior, HOJE, "um dia absurdo não vira o maior");
  assert.equal(Plano.registrarDia(null, "2099-05-05").maior, Plano.PISO, "primeiro uso com o relógio em 2099 guarda a compilação");
  assert.equal(Plano.registrarDia(null, "2001-01-01").maior, Plano.PISO, "relógio zerado vale a compilação");
  assert.equal(Plano.registrarDia(pago(), dia(3)).maior, dia(3), "dia normal avança");
  assert.deepEqual(Plano.registrarDia(pago(), dia(-3)), pago(), "relógio para trás nunca recua o maior");
  const sw = sit(pago({ ate: dia(2) }), "2099-05-05");
  assert.equal(sw.plano, "pago", "2099 não conta como o fim da assinatura");
  assert.match(ler("CHANGELOG.md"), new RegExp("^## [0-9.]+ — " + Plano.PISO, "m"));
});

test("registro estragado (JSON quebrado, tipo errado, data impossível, estado desconhecido) vira gratis e se conserta sozinho, sem lançar", () => {
  const a = ambiente();
  for (const ruim of ["{", "[]", '"x"', "null", JSON.stringify({ v: 1, maior: "2027-02-31" }), JSON.stringify({ v: 2, maior: HOJE }), JSON.stringify({ v: 1, maior: HOJE, play: { estado: "premium", em: HOJE } }), JSON.stringify({ v: 1, maior: HOJE, play: { estado: "ativo", em: "ontem" } })]) {
    a.setItem(Plano.CHAVE, ruim);
    assert.equal(Plano.estado(agora(HOJE)).plano, "gratis", ruim);
    assert.equal(Plano.registroValido(JSON.parse(a.getItem(Plano.CHAVE))), true, "se conserta: " + ruim);
  }
});

test("aplicarResposta guarda estado, fim e ciclo; ciclo e data estranhos não entram", () => {
  const r = Plano.aplicarResposta(null, { estado: "ativo", ate: "2027-04-01", plano: "anual" }, HOJE);
  assert.deepEqual(r.play, { estado: "ativo", em: HOJE, ate: "2027-04-01", plano: "anual" });
  const s = Plano.aplicarResposta(null, { estado: "ativo", ate: "amanhã", plano: "vitalicio" }, HOJE);
  assert.deepEqual(s.play, { estado: "ativo", em: HOJE });
});

test("o catálogo do plano (peça sob demanda) tem as mesmas chaves em pt-BR, en e es (en e es nascem vazios) e nenhuma frase com preço", () => {
  const pecas = require("../src/idiomas/sob-demanda/plano.js");
  const chaves = Object.keys(pecas["pt-BR"]);
  assert.ok(chaves.length >= 30);
  for (const idioma of ["en", "es"]) assert.deepEqual(Object.keys(pecas[idioma]), chaves, idioma);
  for (const k of chaves) { assert.ok(pecas["pt-BR"][k].length > 3, k); assert.doesNotMatch(pecas["pt-BR"][k], /R\$|\d+,\d{2}/, k); }
});

// ---------- preço lido da Play ----------
test("CA-16: preço e ciclo vêm da Play; a economia do anual sai dos dois preços lidos; sem preço lido a frase não inventa valor", () => {
  const precos = { mensal: { texto: "R$ 11,11", micros: 11110000, moeda: "BRL" }, anual: { texto: "R$ 99,00", micros: 99000000, moeda: "BRL" } };
  assert.match(Plano.frasePrecos(precos), /R\$ 11,11 por mês ou R\$ 99,00 por ano/);
  assert.doesNotMatch(Plano.frasePrecos({}), /R\$|\d/, "sem preço lido, sem valor");
  assert.match(Plano.frasePrecos({ anual: precos.anual }), /R\$ 99,00 por ano/);
  assert.match(Plano.economiaAnual(precos), /^Economia de R\$\s?34,32 por ano/);
  assert.equal(Plano.economiaAnual({ mensal: precos.mensal, anual: { ...precos.anual, micros: 150000000 } }), null, "anual mais caro: sem economia");
  assert.equal(Plano.economiaAnual({ mensal: precos.mensal, anual: { ...precos.anual, moeda: "USD" } }), null, "moedas diferentes: sem conta");
  assert.equal(Plano.economiaAnual({ mensal: precos.mensal }), null);
});

test("CA-16: o preço do plano NÃO está escrito em nenhum arquivo do app (nem 9,90, nem 79,90, nem 9.90, nem 79.90)", () => {
  const arquivos = [];
  const varrer = (dir) => readdirSync(new URL("../" + dir, import.meta.url)).forEach((n) => {
    const rel = dir + n;
    if (statSync(new URL("../" + rel, import.meta.url)).isDirectory()) { if (!["fonts", "icones", "licencas"].includes(n)) varrer(rel + "/"); } else if (/\.(js|html|css|json|webmanifest)$/.test(n)) arquivos.push(rel);
  });
  varrer("src/");
  ["index.html", "404.html", "sw.js", "manifest.webmanifest", "novidades.json", "estilo.css", "capacitor.config.json"].forEach((f) => arquivos.push(f));
  varrer("docs/juridico/");
  assert.ok(arquivos.length > 40);
  for (const f of arquivos) assert.doesNotMatch(ler(f), /\b(?:9|79)[.,]90\b/, f + " traz preço escrito");
});

// ---------- a Play falsa ----------
function lojaFalsa(roteiro = {}) {
  const chamadas = { comprar: [], restaurar: 0, gerenciar: 0, consultar: 0 };
  return {
    chamadas,
    consultar: async () => { chamadas.consultar++; if (roteiro.rede) throw new Error("sem rede"); return roteiro.consulta || { estado: "nenhuma", precos: roteiro.precos || {} }; },
    comprar: async (p) => { chamadas.comprar.push(p); await new Promise((r) => setTimeout(r, 10)); return roteiro.compra || { resultado: "aprovada", plano: p, ate: dia(30) }; },
    restaurar: async () => { chamadas.restaurar++; if (roteiro.rede) throw new Error("sem rede"); return roteiro.restauro || { estado: "nenhuma" }; },
    gerenciar: async () => { chamadas.gerenciar++; }
  };
}
const PRECOS = { mensal: { texto: "R$ 11,11", micros: 11110000, moeda: "BRL" }, anual: { texto: "R$ 99,00", micros: 99000000, moeda: "BRL" } };

test("CA-16: assinar mensal e anual libera o plano pago; o preço mostrado é o que a loja devolveu", async () => {
  for (const ciclo of ["mensal", "anual"]) {
    ambiente();
    const l = lojaFalsa({ precos: PRECOS });
    Plano.usarLoja(l);
    assert.equal(Plano.nivel(), "gratis");
    await Plano.conferir();
    assert.deepEqual(Plano.precos(), PRECOS, "o preço vem da loja");
    let avisos = 0; const parar = Plano.ouvir(() => avisos++);
    assert.deepEqual(await Plano.assinar(ciclo), { resultado: "aprovada" });
    parar();
    const s = Plano.estado();
    assert.deepEqual([s.plano, s.estado, s.ciclo], ["pago", "ativo", ciclo]);
    assert.match(s.ate, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(avisos >= 1, "quem escuta (a tela) é avisado");
    assert.deepEqual(l.chamadas.comprar, [ciclo]);
  }
});

test("assinar: toque duplo gera um só pedido; cancelar não é erro; pendente não libera e diz 'Pagamento em análise'; erro da loja vira a frase de erro; ciclo inválido não vira pedido", async () => {
  ambiente();
  const l = lojaFalsa({ compra: { resultado: "cancelada" } });
  Plano.usarLoja(l);
  const [x, y] = await Promise.all([Plano.assinar("anual"), Plano.assinar("anual")]);
  assert.deepEqual(l.chamadas.comprar, ["anual"]);
  assert.equal(x, y);
  assert.deepEqual(x, { resultado: "cancelada" });
  assert.equal(Plano.nivel(), "gratis");
  Plano.usarLoja(lojaFalsa({ compra: { resultado: "pendente" } }));
  const p = await Plano.assinar("mensal");
  assert.deepEqual([p.resultado, p.mensagem, Plano.pendente(), Plano.nivel()], ["pendente", "Pagamento em análise.", true, "gratis"]);
  Plano.usarLoja({ consultar: async () => ({}), comprar: async () => { throw new Error("falha"); } });
  const f = await Plano.assinar("mensal");
  assert.deepEqual([f.resultado, f.mensagem], ["erro", Plano.texto("plano.erro-compra")]);
  assert.match(f.mensagem, /Nada foi cobrado por este app/);
  const aberta = lojaFalsa();
  Plano.usarLoja(aberta);
  for (const ruim of ["trimestral", undefined, "", "Mensal", null, 1]) assert.equal((await Plano.assinar(ruim)).resultado, "erro", String(ruim));
  assert.deepEqual(aberta.chamadas.comprar, [], "ciclo que não existe nunca chega à loja");
});

test("restaurar: acha a assinatura da conta, diz 'Não achamos' só com resposta vazia da Play e 'não conseguimos falar' com falha de rede (nunca o primeiro por causa do segundo)", async () => {
  const a = ambiente();
  guardar(a, pago());
  Plano.usarLoja(lojaFalsa({ rede: true }));
  const r1 = await Plano.restaurar();
  assert.deepEqual([r1.achou, r1.erro, r1.mensagem], [false, true, Plano.texto("plano.sem-conexao")]);
  assert.equal(Plano.estado(agora(HOJE)).plano, "pago", "falha de rede não tira o plano de quem já tinha");
  Plano.usarLoja(lojaFalsa({ restauro: { estado: "nenhuma" } }));
  assert.deepEqual(await Plano.restaurar(), { achou: false, mensagem: "Não achamos assinatura nesta conta Google." });
  const l = lojaFalsa({ restauro: { estado: "ativo", plano: "anual", ate: dia(300, HOJE) } });
  Plano.usarLoja(l);
  assert.deepEqual(await Plano.restaurar(), { achou: true });
  assert.equal(l.chamadas.restaurar, 1);
  Plano.usarLoja(lojaFalsa({ restauro: { estado: "banana" } }));
  assert.equal((await Plano.restaurar()).erro, true, "resposta que a Play não dá: não consegui conferir, nunca 'sem assinatura'");
  Plano.usarLoja(lojaFalsa({ restauro: { estado: "nenhuma", pendente: true } }));
  assert.equal((await Plano.restaurar()).mensagem, "Pagamento em análise.");
});

test("ligar: o plano do app acompanha o estado (gratis, pago ao assinar, gratis de novo quando a Play diz nenhuma)", async () => {
  ambiente();
  const app = { plano: "gratis" };
  Plano.usarLoja(lojaFalsa({ precos: PRECOS }));
  await Plano.ligar(app);
  assert.equal(app.plano, "gratis");
  await Plano.assinar("mensal");
  assert.equal(app.plano, "pago");
  Plano.usarLoja(lojaFalsa({ consulta: { estado: "nenhuma" } }));
  await Plano.conferir();
  assert.equal(app.plano, "gratis", "plano cancelado ou vencido volta a gratis no app (CA-17)");
});

test("corrida: uma consulta que começou ANTES da compra e responde 'nenhuma' DEPOIS dela não apaga a assinatura recém-paga", async () => {
  ambiente();
  let soltar;
  const demorada = new Promise((r) => { soltar = r; });
  Plano.usarLoja({ consultar: () => demorada, comprar: async () => ({ resultado: "aprovada", plano: "anual", ate: "2099-01-01" }) });
  const conferindo = Plano.conferir();
  assert.deepEqual(await Plano.assinar("anual"), { resultado: "aprovada" });
  assert.equal(Plano.nivel(), "pago");
  soltar({ estado: "nenhuma" });
  assert.deepEqual(await conferindo, { ok: false }, "resposta velha é descartada");
  assert.equal(Plano.nivel(), "pago", "continua pago");
  Plano.usarLoja(lojaFalsa({ consulta: { estado: "nenhuma" } }));   // consulta que começa DEPOIS e diz nenhuma vale (cancelou, venceu)
  assert.deepEqual(await Plano.conferir(), { ok: true });
});

test("conferir: falha de rede mantém o último estado (quem era pago continua pago); a Play dizendo 'nenhuma' (cancelado e vencido) volta a gratis", async () => {
  const a = ambiente();
  guardar(a, { v: 1, maior: Plano.estado().ref, play: { estado: "ativo", em: Plano.estado().ref, ate: dia(60, Plano.estado().ref) } });
  Plano.usarLoja(lojaFalsa({ rede: true }));
  assert.deepEqual(await Plano.conferir(), { ok: false });
  assert.equal(Plano.nivel(), "pago");
  Plano.usarLoja(lojaFalsa({ consulta: { estado: "nenhuma" } }));
  assert.deepEqual(await Plano.conferir(), { ok: true });
  assert.equal(Plano.nivel(), "gratis");
});

test("loja ausente (web, ou peça que não carrega): conferir, restaurar e assinar voltam sem lançar e o plano segue gratis; sem plugin no Android também", async () => {
  ambiente({ android: false });
  assert.deepEqual(await Plano.conferir(), { ok: false, semPlay: true });
  const r = await Plano.restaurar();
  assert.deepEqual([r.achou, r.erro], [false, true]);
  assert.equal((await Plano.assinar("mensal")).resultado, "erro");
  assert.equal(await Plano.gerenciar(), false);
  assert.equal(Plano.nivel(), "gratis");
  ambiente({ android: true });   // Android sem a peça: o globalThis do teste não tem Capacitor.Plugins
  assert.deepEqual(await Plano.conferir(), { ok: false, semPlay: true });
  assert.deepEqual(await Plano.iniciar(), { ok: false, semPlay: true }, "abrir o app sem a peça não lança nem trava");
});

test("a Play que não responde não trava: conferir e restaurar voltam no prazo e o estado guardado fica", async () => {
  const a = ambiente();
  guardar(a, pago());
  const muda = { consultar: () => new Promise(() => {}), restaurar: () => new Promise(() => {}), comprar: () => new Promise(() => {}) };
  Plano.usarLoja(muda); Plano.TEMPO_PLAY = 150;
  assert.deepEqual(await Plano.conferir(), { ok: false });
  assert.equal((await Plano.restaurar()).erro, true);
  assert.equal(Plano.estado(agora(HOJE)).plano, "pago");
});

test("a data da conferência guardada é a do dia visto, não a do fim da assinatura (2099)", async () => {
  const a = ambiente();
  Plano.usarLoja(lojaFalsa({ consulta: { estado: "ativo", ate: "2099-01-01", plano: "mensal" } }));
  await Plano.conferir();
  const guardado = JSON.parse(a.getItem(Plano.CHAVE));
  assert.ok(guardado.play.em < "2099-01-01" && guardado.play.ate === "2099-01-01", "a data da conferência é a do dia visto, nunca a do fim da assinatura");
});

// ---------- CA-17 com os dados ----------
test("CA-17 (exemplo 5): quem era pago com 8 itens e a Play diz 'nenhuma': os 8 seguem visíveis e editáveis, o 9º é recusado, o chamado segue livre, o dossiê fecha", async () => {
  const c = carregarComBanco();
  const D = carregarDados(c.API);
  const a = ambiente();
  guardar(a, { v: 1, maior: Plano.estado().ref, play: { estado: "ativo", em: Plano.estado().ref, ate: dia(60, Plano.estado().ref), plano: "mensal" } });
  const itens = [];
  for (let i = 1; i <= 8; i++) itens.push(await D.criarItem({ tipo: "servico", texto: "Item " + i }, { plano: Plano.nivel() }));
  assert.equal((await D.situacao(Plano.nivel())).limite, null, "pago: sem limite");
  Plano.usarLoja(lojaFalsa({ consulta: { estado: "nenhuma" } }));
  await Plano.conferir();
  assert.equal(Plano.nivel(), "gratis", "plano vencido ou cancelado volta a gratis");
  assert.equal((await D.listarItens()).length, 8, "todos os 8 seguem visíveis");
  const editado = await D.editarItem(itens[7].id, { texto: "Editado depois do plano acabar" }, { esperado: itens[7] });
  assert.equal(editado.texto, "Editado depois do plano acabar");
  await assert.rejects(D.criarItem({ tipo: "servico", texto: "Item 9" }, { plano: Plano.nivel() }), (e) => e.limite === true);
  const ch = await D.criarChamado({ empresa: "Loja Exemplo", protocolo: "P1", disse: "retorno", canal: "telefone" }, { plano: Plano.nivel() }).catch((e) => e);
  assert.notEqual(ch && ch.limite, true, "chamado nunca é limitado pelo plano");
  const s = await D.situacao(Plano.nivel());
  assert.deepEqual([s.limite, s.itens, s.podeCadastrar], [5, 8, false]);
});

// ---------- a ponte com a peça (CdvPurchase falsa) ----------
function pecaFalsa({ receipts = [], erroDoPedido, pedidoLento = false, errosAoIniciar = [], erroAoRestaurar, ofertas } = {}) {
  const CP = { ProductType: { PAID_SUBSCRIPTION: "subs" }, Platform: { GOOGLE_PLAY: "android-playstore" }, ErrorCode: { PAYMENT_CANCELLED: 6777006 }, TransactionState: { REQUESTED: "requested", INITIATED: "initiated", APPROVED: "approved", FINISHED: "finished" } };
  const chamadas = { registrar: [], inicializar: 0, pedidos: [], dados: [], restaurar: 0, gerenciar: 0 };
  const aprovados = [];
  const fase = (periodo, price, micros) => ({ billingPeriod: periodo, price, priceMicros: micros, currency: "BRL", recurrenceMode: "INFINITE_RECURRING" });
  const lista = ofertas || [
    { id: "mensal-promo", pricingPhases: [{ billingPeriod: "P7D", price: "R$ 0,00", priceMicros: 0, currency: "BRL" }, fase("P1M", "R$ 11,11", 11110000)] },
    { id: "mensal", pricingPhases: [fase("P1M", "R$ 11,11", 11110000)] },
    { id: "plano-anual", pricingPhases: [fase("P1Y", "R$ 99,00", 99000000)] }
  ];
  const produto = { id: Plano.ASSINATURA, offers: lista, owned: false };
  CP.store = {
    localReceipts: receipts,
    register: (l) => chamadas.registrar.push(...l),
    when: () => ({ approved(cb) { aprovados.push(cb); return this; } }),
    initialize: () => { chamadas.inicializar++; return Promise.resolve(errosAoIniciar); },
    update: async () => {},
    get: (id) => (id === Plano.ASSINATURA ? produto : undefined),
    order: async (oferta, dados) => { chamadas.pedidos.push(oferta.id); chamadas.dados.push(dados); if (pedidoLento) await new Promise((r) => setTimeout(r, 60)); return erroDoPedido; },
    restorePurchases: async () => { chamadas.restaurar++; return erroAoRestaurar; },
    manageSubscriptions: async () => { chamadas.gerenciar++; }
  };
  const raiz = { Capacitor: { isNativePlatform: () => true, getPlatform: () => "android" }, CdvPurchase: CP };
  const transacao = (extra = {}) => ({ products: [{ id: Plano.ASSINATURA, offerId: "plano-anual" }], isPending: false, finishes: 0, finish() { this.finishes++; this.isAcknowledged = true; return Promise.resolve(); }, ...extra });
  return { raiz, chamadas, aprovados, transacao, produto };
}

test("ponte: lê o preço da última fase de cada ciclo (P1M e P1Y), pelo período e não pelo nome, e prefere a oferta sem promoção; um produto só, inicializado uma vez", async () => {
  const f = pecaFalsa();
  const loja = Plano.criarLoja(f.raiz);
  assert.deepEqual(await loja.consultar(), { estado: "nenhuma", precos: PRECOS });
  assert.deepEqual(f.chamadas.registrar, [{ id: Plano.ASSINATURA, type: "subs", platform: "android-playstore" }]);
  await loja.consultar();
  assert.equal(f.chamadas.inicializar, 1);
  assert.equal(Plano.criarLoja({ CdvPurchase: f.raiz.CdvPurchase }), null, "sem Capacitor (navegador): nenhuma loja");
  assert.equal(Plano.criarLoja({ Capacitor: f.raiz.Capacitor }), null, "sem a peça: nenhuma loja");
  const trimestre = pecaFalsa({ ofertas: [{ id: "mensal", pricingPhases: [{ billingPeriod: "P3M", price: "R$ 1,00", priceMicros: 1000000, currency: "BRL" }] }] });
  assert.deepEqual((await Plano.criarLoja(trimestre.raiz).consultar()).precos, {}, "base plan chamado 'mensal' que cobra P3M não vira mensal");
});

test("ponte: a compra aprovada é confirmada à Play com finish() uma vez; pendente não confirma; cancelar não é erro; produto alheio é ignorado", async () => {
  const f = pecaFalsa();
  const loja = Plano.criarLoja(f.raiz);
  const recebidos = [];
  loja.aoAprovar((r) => recebidos.push(r));
  assert.equal((await loja.comprar("anual")).resultado, "iniciada");
  assert.deepEqual(f.chamadas.pedidos, ["plano-anual"], "o pedido é da oferta do ciclo anual");
  const tr = f.transacao();
  f.aprovados[0](tr);
  await new Promise((r) => setTimeout(r, 150));
  assert.equal(tr.finishes, 1);
  assert.equal(recebidos.at(-1).estado, "ativo");
  const g = pecaFalsa({ pedidoLento: true });
  const c2 = Plano.criarLoja(g.raiz).comprar("mensal");
  await new Promise((r) => setTimeout(r, 10));
  const t2 = g.transacao();
  g.aprovados[0](t2);
  assert.equal((await c2).resultado, "aprovada", "a aprovação chega ANTES de order() voltar");
  assert.equal(t2.finishes, 1);
  const alheio = f.transacao({ products: [{ id: "outro" }] });
  f.aprovados[0](alheio);
  assert.equal(alheio.finishes, 0);
  const h = pecaFalsa(); const l3 = Plano.criarLoja(h.raiz); const r3 = [];
  l3.aoAprovar((r) => r3.push(r)); await l3.comprar("mensal");
  const pend = h.transacao({ isPending: true }); h.aprovados[0](pend);
  assert.deepEqual(r3, [{ pendente: true }]);
  assert.equal(pend.finishes, 0, "pagamento em análise não é confirmado");
  assert.equal((await Plano.criarLoja(pecaFalsa({ erroDoPedido: { code: 6777006, message: "x" } }).raiz).comprar("mensal")).resultado, "cancelada");
  assert.equal((await Plano.criarLoja(pecaFalsa({ erroDoPedido: { code: "1", message: "USER_CANCELED" } }).raiz).comprar("mensal")).resultado, "cancelada");
  assert.equal((await Plano.criarLoja(pecaFalsa({ erroDoPedido: { code: "7", message: "owned" } }).raiz).comprar("mensal")).resultado, "jatem");
  assert.equal((await Plano.criarLoja(pecaFalsa({ erroDoPedido: { code: 6777003, message: "x" } }).raiz).comprar("mensal")).resultado, "erro");
});

test("ponte: recibos locais achados na consulta e no restauro; compra pendente, cancelada, expirada ou de outro produto não contam como assinatura", async () => {
  const f = pecaFalsa();
  const tr = (extra) => f.transacao({ state: "approved", purchaseDate: new Date("2027-03-01T10:00:00"), expirationDate: new Date("2099-12-01T10:00:00"), ...extra });
  const g = pecaFalsa({ receipts: [{ transactions: [tr()] }] });
  assert.deepEqual(await Plano.criarLoja(g.raiz).restaurar().then((r) => [r.estado, r.ate, r.plano]), ["ativo", "2099-12-01", "anual"]);
  for (const extra of [{ isPending: true }, { state: "initiated" }, { state: "cancelled" }, { state: "expired" }, { isExpired: true }, { expirationDate: new Date(2020, 0, 1) }, { products: [{ id: "outro" }] }]) {
    const h = pecaFalsa({ receipts: [{ transactions: [tr(extra)] }] });
    assert.equal((await Plano.criarLoja(h.raiz).consultar()).estado, "nenhuma", JSON.stringify(extra));
  }
  const pend = pecaFalsa({ receipts: [{ transactions: [tr({ isPending: true })] }] });
  assert.equal((await Plano.criarLoja(pend.raiz).consultar()).pendente, true);
  await Plano.criarLoja(g.raiz).gerenciar();
  assert.equal(g.chamadas.gerenciar, 1);
});

test("ponte: initialize com erro (STORE_BLOCKED) rejeita a conferência e NÃO apaga quem era pago; produto ainda não publicado (INVALID_PRODUCT_ID) não é falha", async () => {
  const a = ambiente();
  guardar(a, pago());
  const f = pecaFalsa({ errosAoIniciar: [{ code: 6777001, message: "STORE_BLOCKED" }] });
  const loja = Plano.criarLoja(f.raiz);
  await assert.rejects(loja.consultar());
  Plano.usarLoja(loja);
  assert.deepEqual(await Plano.conferir(), { ok: false });
  assert.equal(Plano.estado(agora(HOJE)).plano, "pago");
  const g = pecaFalsa({ errosAoIniciar: [{ code: 6777010, message: "INVALID_PRODUCT_ID" }] });
  g.raiz.CdvPurchase.ErrorCode.INVALID_PRODUCT_ID = 6777010;
  assert.equal((await Plano.criarLoja(g.raiz).consultar()).estado, "nenhuma");
  const h = pecaFalsa({ erroAoRestaurar: { code: 6777002, message: "rede" } });
  await assert.rejects(Plano.criarLoja(h.raiz).restaurar());
});

// ---------- a casca do Android ----------
test("casca: Capacitor 8.7.1 e o plugin 13.20.0 com versões exatas, só na cópia do workflow; o package.json do repositório não ganha dependência", () => {
  assert.deepEqual(PLUGINS, { "capacitor-plugin-cdv-purchase": "13.20.0" });
  assert.deepEqual(BASE, { "@capacitor/cli": "8.7.1", "@capacitor/core": "8.7.1", "@capacitor/android": "8.7.1" });
  const dep = JSON.parse(comPlugins(ler("package.json"))).dependencies;
  assert.deepEqual(PLUGINS_ARQUIVO, { "@capacitor/filesystem": "8.1.7", "@capacitor/share": "8.0.4" }, "só os dois plugins de arquivo aprovados em 29/12/2026; o login do Google não entra");
  assert.deepEqual(dep, { ...BASE, ...PLUGINS, ...PLUGINS_ARQUIVO });
  for (const v of Object.values(dep)) assert.match(v, /^\d+\.\d+\.\d+$/, "versão fixa, sem ^ nem ~");
  const pj = JSON.parse(ler("package.json"));
  assert.equal(pj.dependencies, undefined);
  assert.deepEqual(Object.keys(pj.devDependencies), ["playwright"]);
});

test("casca: capacitor.config.json (appId provisório, nome, webDir) e o ícone do molde; chave de assinatura nunca no repositório", () => {
  const c = JSON.parse(ler("capacitor.config.json"));
  assert.deepEqual([c.appId, c.appName, c.webDir, c.android.allowMixedContent], ["app.prazosfacil", "Prazos Fácil", "dist-app", false]);
  let git = [];
  try { git = execFileSync("git", ["ls-files"], { cwd: new URL("..", import.meta.url).pathname, encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).split("\n"); } catch (e) { /* cópia sem .git (teste de mutação): só o .gitignore vale */ }
  assert.deepEqual(git.filter((f) => /\.(jks|keystore|base64\.txt)$/.test(f) || /keystore|upload-key/i.test(f)), []);
  const ign = ler(".gitignore");
  for (const p of ["*.jks", "*.keystore", "*.base64.txt", "dist-app/", "/android/"]) assert.ok(ign.includes(p), p);
});

test("casca: o workflow só roda por 'Run workflow' e em tag v* (nunca a cada push de ramo), a produção só do main e com Environment; segredos nunca impressos", () => {
  const y = ler(".github/workflows/android.yml");
  assert.match(y, /workflow_dispatch:/);
  assert.match(y, /push:\s*\n\s*tags: \['v\*'\]/);
  assert.doesNotMatch(y, /branches:|pull_request:|schedule:/);
  assert.match(y, /environment: producao/);
  assert.match(y, /github\.ref != 'refs\/heads\/main'/);
  assert.doesNotMatch(y, /echo[^\n]*\$\{\{ ?secrets\./);
  assert.doesNotMatch(y, /echo[^\n]*\$ANDROID_(KEYSTORE_SENHA|CHAVE_SENHA|KEYSTORE_BASE64)/);
  assert.match(y, /rm -f "\$RUNNER_TEMP\/prazos-facil-upload\.jks"/);
  assert.doesNotMatch(y, /npm install/, "o workflow que assina não resolve versões na hora: instala do lockfile com npm ci");
  assert.equal((y.match(/npm ci --prefix tools\/android-plugins [^\n]*--ignore-scripts/g) || []).length, 2, "os dois modos instalam do lockfile, sem scripts de instalação");
  const pk = JSON.parse(readFileSync("tools/android-plugins/package.json", "utf8")), lock = JSON.parse(readFileSync("tools/android-plugins/package-lock.json", "utf8"));
  assert.deepEqual(pk.dependencies, { ...BASE, ...PLUGINS, ...PLUGINS_ARQUIVO }, "o package.json do lock tem as mesmas versões de tools/preparar-android.mjs");
  assert.deepEqual(lock.packages[""].dependencies, pk.dependencies, "o lock é do mesmo package.json");
  for (const [caminho, info] of Object.entries(lock.packages)) if (caminho) assert.ok(/^https:\/\/registry\.npmjs\.org\//.test(info.resolved) && /^sha512-/.test(info.integrity), "sem endereço fixo ou integridade: " + caminho);
});

test("casca: AndroidManifest ganha BILLING uma vez só e desliga o backup do Android; build.gradle ganha versão e, só na produção, a assinatura por variáveis de ambiente; API 36", () => {
  const xml = '<manifest xmlns:android="http://schemas.android.com/apk/res/android">\n<application android:allowBackup="true" android:icon="@mipmap/ic_launcher">\n<activity android:name=".MainActivity"></activity>\n</application>\n<uses-permission android:name="android.permission.INTERNET" />\n</manifest>';
  const um = aplicarManifest(xml), dois = aplicarManifest(um);
  assert.equal(um.match(/com\.android\.vending\.BILLING/g).length, 1);
  assert.equal(dois, um, "aplicar de novo não repete");
  assert.match(um, /android:allowBackup="false"/);
  assert.match(um, /dataExtractionRules="@xml\/regras_extracao"/);
  assert.match(regrasExtracao(), /cloud-backup[\s\S]*device-transfer/);
  const g = 'android {\n defaultConfig { versionCode 1\n versionName "1.0" }\n buildTypes {\n release {\n minifyEnabled false\n }\n }\n}';
  const prod = aplicarGradle(g, { versao: "0.1.0", modo: "producao" });
  assert.match(prod, /versionCode 100/); assert.match(prod, /versionName "0.1.0"/);
  assert.match(prod, /System\.getenv\("ANDROID_KEYSTORE_SENHA"\)/); assert.match(prod, /signingConfig signingConfigs\.release/);
  assert.doesNotMatch(aplicarGradle(g, { versao: "0.1.0", modo: "teste" }), /signingConfig/);
  assert.match(aplicarGradle(g, { versao: "0.1.0", modo: "teste" }), /versionName "0.1.0-teste"/);
  assert.equal(codigoDaVersao("1.2.3"), 10203);
  assert.throws(() => codigoDaVersao("1.2"));
  assert.match(aplicarVariaveis("ext {\n minSdkVersion = 24\n compileSdkVersion = 34\n targetSdkVersion = 34\n}"), /compileSdkVersion = 36[\s\S]*targetSdkVersion = 36/);
  assert.throws(() => aplicarVariaveis("ext {\n minSdkVersion = 21\n compileSdkVersion = 34\n targetSdkVersion = 34\n}"));
  assert.equal(versaoBilling("implementation 'com.android.billingclient:billing:9.0.0'"), 9);
  assert.equal(versaoBilling("// implementation 'com.android.billingclient:billing:9.0.0'"), 0, "comentário não conta");
  assert.equal(versaoBilling("implementation 'com.android.billingclient:billing:7.1.1'"), 7);
});

test("casca: o pacote do Android leva as peças TARDIO (plano, tela do plano, textos) e o plugin e o Capacitor ficam FORA do CASCO e do index.html", () => {
  const casco = listaDo("CASCO"), tardio = listaDo("TARDIO");
  for (const f of ["src/plano.js", "src/tela-plano.js", "src/idiomas/sob-demanda/plano.js"]) { assert.ok(tardio.includes(f), f + " na lista TARDIO"); assert.ok(!casco.includes(f), f + " fora do CASCO"); }
  const html = ler("index.html");
  assert.doesNotMatch(html, /plano\.js|cdv-purchase|capacitor/i, "nenhum script de cobrança na página inicial");
  for (const f of casco) assert.doesNotMatch(f, /cdv-purchase|capacitor|peca\//);
  const app = ler("src/app.js");
  assert.match(app, /Capacitor\.isNativePlatform\(\)/, "o plano só é baixado dentro do Android");
});

// ---------- Auditoria da Muse (30/12/2026), leva A: cobrança e plano ----------
const faseP = (periodo, price, micros, ciclos) => ({ billingPeriod: periodo, price, priceMicros: micros, currency: "BRL", recurrenceMode: ciclos ? "FINITE_RECURRING" : "INFINITE_RECURRING" });
const OFERTAS_LANC = () => [
  { id: "mensal", pricingPhases: [faseP("P1M", "R$ 49,90", 49900000)] },
  { id: "mensal@lanc", pricingPhases: [faseP("P1M", "R$ 39,90", 39900000, 3), faseP("P1M", "R$ 49,90", 49900000)] },
  { id: "mensal@gratis", pricingPhases: [faseP("P7D", "R$ 0,00", 0, 1), faseP("P1M", "R$ 49,90", 49900000)] },
  { id: "anual", pricingPhases: [faseP("P1Y", "R$ 479,04", 479040000)] },
  { id: "anual@lanc", pricingPhases: [faseP("P1Y", "R$ 383,04", 383040000, 1), faseP("P1Y", "R$ 479,04", 479040000)] }
];
const ontemMs = () => Date.now() - 864e5; // relógio-livre: a peça compara com o tempo real
const localDe = (ms) => { const d = new Date(ms); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };

test("Muse 1: o preço de LANÇAMENTO (1ª fase) vai para a tela e para o pedido, com o preço de depois; oferta de teste grátis nunca", async () => {
  const f = pecaFalsa({ ofertas: OFERTAS_LANC() });
  const loja = Plano.criarLoja(f.raiz);
  const { precos } = await loja.consultar();
  assert.deepEqual(precos.mensal, { texto: "R$ 39,90", micros: 39900000, moeda: "BRL", depois: "R$ 49,90" });
  assert.deepEqual(precos.anual, { texto: "R$ 383,04", micros: 383040000, moeda: "BRL", depois: "R$ 479,04" });
  await loja.comprar("mensal");
  assert.deepEqual(f.chamadas.pedidos, ["mensal@lanc"], "o pedido é da oferta de lançamento, nunca a de teste grátis");
  const sem = pecaFalsa({ ofertas: OFERTAS_LANC().filter((o) => !/lanc/.test(o.id)) });
  assert.equal((await Plano.criarLoja(sem.raiz).consultar()).precos.mensal.depois, undefined, "sem lançamento não há 'depois'");
});

test("Muse 2: quem assina um ciclo e pede o outro manda à Play o token da assinatura antiga e o modo de troca (anual: já; mensal: no fim do período); primeira compra não leva token", async () => {
  const rc = (offerId, token) => [{ transactions: [{ products: [{ id: Plano.ASSINATURA, offerId }], state: "approved", isPending: false, nativePurchase: { purchaseToken: token } }] }];
  const sobe = pecaFalsa({ ofertas: OFERTAS_LANC(), receipts: rc("mensal", "tok-m") });
  await Plano.criarLoja(sobe.raiz).comprar("anual");
  assert.equal(JSON.stringify(sobe.chamadas.dados[0]), JSON.stringify({ googlePlay: { oldPurchaseToken: "tok-m", replacementMode: "IMMEDIATE_WITH_TIME_PRORATION" } }));
  const desce = pecaFalsa({ ofertas: OFERTAS_LANC(), receipts: rc("anual", "tok-a") });
  await Plano.criarLoja(desce.raiz).comprar("mensal");
  assert.equal(JSON.stringify(desce.chamadas.dados[0]), JSON.stringify({ googlePlay: { oldPurchaseToken: "tok-a", replacementMode: "DEFERRED" } }));
  const mesmo = pecaFalsa({ ofertas: OFERTAS_LANC(), receipts: rc("mensal", "tok-m") });
  await Plano.criarLoja(mesmo.raiz).comprar("mensal");
  assert.equal(mesmo.chamadas.dados[0], undefined, "mesmo ciclo: nada a substituir");
  const nova = pecaFalsa({ ofertas: OFERTAS_LANC() });
  await Plano.criarLoja(nova.raiz).comprar("anual");
  assert.equal(nova.chamadas.dados[0], undefined, "primeira assinatura: sem token");
});

test("Muse 2: a Play diz 'já assina' (código 7) e a conta tem o OUTRO ciclo: não é 'aprovada' (nada foi trocado)", async () => {
  const a = ambiente(); guardar(a, { v: 1, maior: HOJE, play: { estado: "nenhuma", em: HOJE } });
  const tr = { products: [{ id: Plano.ASSINATURA, offerId: "mensal" }], state: "approved", isPending: false, nativePurchase: { purchaseToken: "tok-m" } };
  const f = pecaFalsa({ ofertas: OFERTAS_LANC(), receipts: [{ transactions: [tr] }], erroDoPedido: { code: "7", message: "owned" } });
  Plano.usarLoja(Plano.criarLoja(f.raiz));
  const r = await Plano.assinar("anual");
  assert.equal(r.resultado, "erro", JSON.stringify(r));
  assert.equal(r.mensagem, Plano.texto("plano.ja-assina-outro"));
  const igualPlano = await Plano.assinar("mensal");
  assert.equal(igualPlano.resultado, "aprovada", "mesmo ciclo: continua 'aprovada' (a conta já assina o que pediu)");
});

test("Muse 3: carência (cobrança em nova tentativa, data de fim já passada) não vira 'nenhuma' ao conferir online: fica 'carencia', paga, e o aviso é alcançável; cancelada de verdade continua 'nenhuma'", async () => {
  const a = ambiente(); guardar(a, pago({ plano: "mensal" }));
  const tr = (extra) => ({ products: [{ id: Plano.ASSINATURA, offerId: "mensal" }], state: "approved", isPending: false, isBillingRetryPeriod: true, expirationDate: new Date(ontemMs()), ...extra });
  const f = pecaFalsa({ ofertas: OFERTAS_LANC(), receipts: [{ transactions: [tr()] }] });
  const resp = await Plano.criarLoja(f.raiz).consultar();
  assert.deepEqual([resp.estado, resp.ate, resp.plano], ["carencia", localDe(ontemMs()), "mensal"]);
  for (const extra of [{ state: "cancelled" }, { state: "expired" }]) {
    const g = pecaFalsa({ ofertas: OFERTAS_LANC(), receipts: [{ transactions: [tr(extra)] }] });
    assert.equal((await Plano.criarLoja(g.raiz).consultar()).estado, "nenhuma", JSON.stringify(extra));
  }
  Plano.usarLoja(Plano.criarLoja(f.raiz));
  await Plano.conferir();
  const s = Plano.estado();
  assert.deepEqual([s.estado, s.plano], ["carencia", "pago"], "o app mostra a carência (tela: #plano-carencia) em vez de apagar o plano");
});

test("Muse 22: compra feita mas confirmação (acknowledge) que não termina: o plano já fica pago e o texto não promete o que a Play não faz", async () => {
  const a = ambiente(); guardar(a, { v: 1, maior: HOJE, play: { estado: "nenhuma", em: HOJE } });
  const tr = { products: [{ id: Plano.ASSINATURA, offerId: "plano-anual" }], state: "approved", isPending: false, isAcknowledged: false, finish: () => Promise.resolve(), nativePurchase: { purchaseToken: "t" } };
  const receipts = [];
  const f = pecaFalsa({ receipts, pedidoLento: true });
  Plano.usarLoja(Plano.criarLoja(f.raiz));
  Plano.esperas.ack = 150;
  const p = Plano.assinar("anual");
  await new Promise((r) => setTimeout(r, 10));
  receipts.push({ transactions: [tr] });
  f.aprovados[0](tr);
  const r = await p;
  assert.deepEqual([r.resultado, r.confirmacao], ["erro", true]);
  assert.equal(Plano.estado().plano, "pago", "quem pagou não fica como grátis");
  assert.doesNotMatch(r.mensagem, /confirma sozinha/);
});

test("Muse 33: resposta que começou ANTES de outra e chegou DEPOIS não sobrescreve a mais nova (conferir e restaurar em paralelo)", async () => {
  const a = ambiente(); guardar(a, { v: 1, maior: HOJE, play: { estado: "nenhuma", em: HOJE } });
  let soltarA, soltarB;
  const loja = { consultar: () => new Promise((ok) => { soltarA = ok; }), restaurar: () => new Promise((ok) => { soltarB = ok; }) };
  Plano.usarLoja(loja);
  const antiga = Plano.conferir(), nova = Plano.restaurar();
  await new Promise((r) => setTimeout(r, 5));
  soltarB({ estado: "ativo", ate: dia(60), plano: "anual" });
  await nova;
  soltarA({ estado: "ativo", ate: dia(10), plano: "mensal" });
  await antiga;
  const play = JSON.parse(a.getItem(Plano.CHAVE)).play;
  assert.deepEqual([play.ate, play.plano], [dia(60), "anual"], "valeu a resposta mais nova");
});

test("Muse 24: relógio adiantado uma vez (dentro do salto) não deixa quem paga como grátis quando o relógio volta, mesmo sem data de fim da Play", () => {
  const reg = { v: 1, maior: HOJE, play: { estado: "ativo", em: HOJE, plano: "mensal" } };
  const adiantado = Plano.registrarDia(reg, dia(399));
  assert.equal(sit(adiantado, HOJE).plano, "pago", "relógio de volta ao dia certo: continua pago");
  const anual = Plano.registrarDia({ ...reg, play: { ...reg.play, plano: "anual" } }, dia(399));
  assert.equal(sit(anual, dia(1)).plano, "pago");
});

test("Muse 24: a Play responde 'ativo' com o relógio em 2099: o 2099 não vira o 'maior' nem a última conferência", () => {
  const reg = { v: 1, maior: HOJE, play: { estado: "nenhuma", em: HOJE } };
  const r = Plano.aplicarResposta(reg, { estado: "ativo", plano: "mensal" }, "2099-01-01");
  assert.ok(r.maior <= dia(400), "maior: " + r.maior);
  assert.ok(r.play.em <= dia(400), "em: " + r.play.em);
  assert.equal(sit(r, dia(436)).plano, "gratis", "no máximo 400 dias de salto + 35 de prazo: o 2099 não deixa pago para sempre");
  const novo = Plano.aplicarResposta(null, { estado: "ativo", plano: "mensal" }, "2099-01-01");
  assert.ok(novo.maior <= dia(400, Plano.PISO), "primeiro uso com relógio em 2099: maior " + novo.maior);
});

test("Muse 2 e 34: a peça não traz a oferta no recibo; o ciclo guardado na compra segue nas conferências e é ele que decide a troca e o prazo do anual sem conferir", async () => {
  const a = ambiente(); guardar(a, { v: 1, maior: HOJE, play: { estado: "ativo", em: HOJE, plano: "mensal" } });
  const semOferta = { transactions: [{ products: [{ id: Plano.ASSINATURA }], state: "approved", isPending: false, nativePurchase: { purchaseToken: "tok-m" } }] };
  const f = pecaFalsa({ ofertas: OFERTAS_LANC(), receipts: [semOferta] });
  Plano.usarLoja(Plano.criarLoja(f.raiz));
  await Plano.conferir();
  assert.equal(JSON.parse(a.getItem(Plano.CHAVE)).play.plano, "mensal", "a conferência não apaga o ciclo");
  await Plano.assinar("anual");
  assert.equal(JSON.stringify(f.chamadas.dados[0]), JSON.stringify({ googlePlay: { oldPurchaseToken: "tok-m", replacementMode: "IMMEDIATE_WITH_TIME_PRORATION" } }));
  const anual = Plano.aplicarResposta({ v: 1, maior: HOJE, play: { estado: "ativo", em: HOJE, plano: "anual" } }, { estado: "ativo" }, HOJE);
  assert.equal(sit(anual, dia(300)).plano, "pago", "anual sem data de fim: 370 dias sem conferir");
  const volta = Plano.aplicarResposta(anual, { estado: "nenhuma" }, HOJE);
  assert.equal(volta.play.plano, undefined, "sem assinatura: o ciclo não fica");
});

// ---------- Auditoria da Muse, correções da leva de revisão (30/12/2026) ----------
test("M1: o teto de avanço vale no TOTAL: 10 conferências com o relógio em 2099 (ou passos de 399 dias em cadeia) nunca levam maior e play.em além de PISO + 730 dias", () => {
  const teto = dia(730, Plano.PISO);
  let r = Plano.aplicarResposta(null, { estado: "ativo", plano: "mensal" }, "2027-01-10");
  for (let i = 0; i < 10; i++) r = Plano.aplicarResposta(r, { estado: "ativo", plano: "mensal" }, "2099-01-01");
  assert.ok(r.maior <= teto && r.play.em <= teto, "2099 x10: " + JSON.stringify(r));
  let c = Plano.aplicarResposta(null, { estado: "ativo", plano: "mensal" }, "2027-01-10");
  for (let i = 0, h = "2027-01-10"; i < 30; i++) { h = dia(399, h); c = Plano.aplicarResposta(c, { estado: "ativo", plano: "mensal" }, h); }
  assert.ok(c.maior <= teto && c.play.em <= teto, "passos de 399 dias: " + JSON.stringify(c));
  // Decisão de 02/01/2027 (avisar para atualizar, sem cortar quem paga): passado o teto o pago NÃO vence sozinho; quem cancelou e segue offline fica pago até a Play responder "nenhuma".
  assert.equal(sit(r, dia(40, teto)).plano, "pago", "passado o teto o pago segue (não corta quem paga)");
  assert.equal(sit(c, dia(40, teto)).atualizarApp, true, "e a tela pede para atualizar o app");
  assert.equal(sit(Plano.aplicarResposta(r, { estado: "nenhuma" }, dia(40, teto)), dia(40, teto)).plano, "gratis", "a Play dizendo 'nenhuma' tira o pago");
  const ok = Plano.aplicarResposta(null, { estado: "ativo", plano: "mensal" }, dia(100, Plano.PISO));
  assert.equal(ok.maior, dia(100, Plano.PISO), "uma data dentro do teto continua valendo inteira");
  const nenhuma = Plano.aplicarResposta({ v: 1, maior: Plano.PISO }, { estado: "nenhuma" }, "2099-01-01");
  assert.ok(nenhuma.maior <= teto, "resposta 'nenhuma' com relógio absurdo também respeita o teto: " + nenhuma.maior);
});

test("Teto do relógio (02/01/2027): quem paga, com relógio certo e conferência normal, segue pago depois de PISO + 730 dias, com o aviso de atualizar o app; antes do teto não há aviso", () => {
  const teto = dia(730, Plano.PISO);
  let r = null, h = dia(1, Plano.PISO);
  r = Plano.aplicarResposta(r, { estado: "ativo", plano: "mensal" }, h);
  assert.equal(sit(r, h).atualizarApp, false, "antes do teto: sem aviso");
  for (let i = 0; i < 40; i++) {
    h = dia(30, h);   // 40 conferências mensais: passa de 2029 para 2030 com o relógio certo
    r = Plano.aplicarResposta(r, { estado: "ativo", plano: "mensal" }, h);
    assert.equal(sit(r, h).plano, "pago", "conferido em " + h + " com a Play dizendo ativo");
    assert.equal(sit(r, dia(20, h)).plano, "pago", "20 dias depois, sem conferir, em " + dia(20, h));
    if (h > teto && !Plano.relogioSuspeito(r, h)) assert.equal(sit(r, h).atualizarApp, true, "depois do teto o app pede atualização: " + h);   // 02/01/2027: o aviso conta pelo dia de referência; com o relógio além do salto (mais de 400 dias do último visto) a referência não avança e o aviso espera
  }
  const anual = Plano.aplicarResposta(null, { estado: "ativo", plano: "anual" }, dia(800, Plano.PISO));
  assert.equal(sit(anual, dia(900, Plano.PISO)).plano, "pago", "anual em compilação velha segue pago");
  assert.equal(sit({ v: 1, maior: h, play: { estado: "nenhuma", em: h } }, h).plano, "gratis", "quem não paga continua grátis");
});

test("Revisão do atacante (02/01/2027), X2/X4/X7: o aviso de atualizar o app só existe para quem paga, no Android, e conta pelo dia de referência (não pelo relógio do aparelho): no dia do teto não; no seguinte sim", () => {
  const teto = dia(730, Plano.PISO);
  const grat = { v: 1, maior: teto, play: { estado: "nenhuma", em: dia(-10, teto) } }, pg = { v: 1, maior: teto, play: { estado: "ativo", em: teto, plano: "mensal" } };
  assert.equal(sit(grat, dia(40, teto)).atualizarApp, false, "grátis passado o teto: sem aviso (nunca pagou ou já cancelou)");
  assert.equal(sit(null, dia(40, teto)).atualizarApp, false, "quem nunca abriu a Play: sem aviso");
  assert.equal(sit(pg, dia(1, teto)).atualizarApp, true, "pago: o dia seguinte ao teto avisa");
  assert.equal(sit(pg, teto).atualizarApp, false, "pago: no dia exato do teto ainda não");
  assert.ok(!sit(pg, dia(40, teto), false).atualizarApp, "fora do Android não há aviso");
  assert.ok(!sit(null, dia(40, teto), false).atualizarApp, "web sem registro também não");
  assert.equal(sit(pg, "2099-01-01").atualizarApp, false, "relógio absurdo (2099): a referência não passa do visto, e o app não culpa a si mesmo");
});

test("Revisão do atacante (02/01/2027), X1/X3: a data de fim da Play vale passado o teto, e só o registro preso NO teto (sem data de fim) segue pago offline", () => {
  const teto = dia(730, Plano.PISO);
  // conferências reais a cada 20 dias, com a data de fim informada, até passar o teto; depois cancela e fica offline
  let r = null, h = dia(1, Plano.PISO);
  while (h < dia(60, teto)) { r = Plano.aplicarResposta(r, { estado: "ativo", plano: "mensal", ate: dia(30, h) }, h); h = dia(20, h); }
  const ate = r.play.ate;
  assert.equal(sit(r, dia(3, ate)).plano, "pago", "dentro da graça de 3 dias");
  assert.equal(sit(r, dia(4, ate)).plano, "gratis", "depois de ate + 3 dias, offline, volta a grátis (o teto não esconde a data de fim)");
  assert.equal(sit(r, dia(40, ate)).plano, "gratis");
  // sem data de fim, com a última conferência DENTRO da vida da compilação: 40 dias offline depois do teto é grátis
  const dentro = { v: 1, maior: "2028-12-01", play: { estado: "ativo", em: "2028-12-01", plano: "mensal" } };
  assert.equal(sit(dentro, dia(40, teto)).plano, "gratis", "em 2028-12-01 e 40 dias offline: vence pelos 35 dias");
  // decisão do Ernani de 02/01/2027: conferência exatamente no teto, sem data de fim, e cancelou depois: segue pago até a Play dizer 'nenhuma'
  const noTeto = { v: 1, maior: teto, play: { estado: "ativo", em: teto, plano: "mensal" } };
  assert.equal(sit(noTeto, dia(40, teto)).plano, "pago", "em igual ao teto, sem data de fim: pago");
  assert.equal(sit(Plano.aplicarResposta(noTeto, { estado: "nenhuma" }, dia(40, teto)), dia(40, teto)).plano, "gratis");
});

test("M2: com o ciclo da assinatura desconhecido (celular novo), assinar o outro ciclo manda o token da compra conhecida à Play; a troca vale, e o 'já assina' sem ciclo conhecido nunca vira 'aprovada'", async () => {
  const a = ambiente(); guardar(a, { v: 1, maior: HOJE, play: { estado: "nenhuma", em: HOJE } });
  const semOferta = { transactions: [{ products: [{ id: Plano.ASSINATURA }], state: "approved", isPending: false, nativePurchase: { purchaseToken: "tok-x" } }] };
  const f = pecaFalsa({ ofertas: OFERTAS_LANC(), receipts: [semOferta], erroDoPedido: { code: "7", message: "owned" } });
  Plano.usarLoja(Plano.criarLoja(f.raiz));
  const r = await Plano.assinar("anual");
  assert.equal(JSON.stringify(f.chamadas.dados[0]), JSON.stringify({ googlePlay: { oldPurchaseToken: "tok-x", replacementMode: "IMMEDIATE_WITH_TIME_PRORATION" } }), "o token vai mesmo sem saber o ciclo");
  assert.deepEqual([r.resultado, r.mensagem], ["erro", Plano.texto("plano.ja-assina-sem-ciclo")], JSON.stringify(r));
  assert.doesNotMatch(Plano.texto("plano.ja-assina-outro") + Plano.texto("plano.ja-assina-sem-ciclo"), /toque em Gerenciar ou cancelar na Google Play/i, "a frase antiga era ambígua");
});

test("MA2: se só existe a oferta de teste grátis do ciclo, ela nunca é escolhida: sem preço, sem pedido à Play", async () => {
  const soGratis = [
    { id: "mensal@gratis", pricingPhases: [faseP("P7D", "R$ 0,00", 0, 1), faseP("P1M", "R$ 49,90", 49900000)] },
    { id: "anual@gratis", pricingPhases: [faseP("P7D", "R$ 0,00", 0, 1), faseP("P1Y", "R$ 479,04", 479040000)] }
  ];
  const f = pecaFalsa({ ofertas: soGratis });
  const loja = Plano.criarLoja(f.raiz);
  assert.deepEqual((await loja.consultar()).precos, {}, "nenhum preço sai de uma oferta com fase grátis");
  assert.equal((await loja.comprar("mensal")).resultado, "erro");
  assert.equal((await loja.comprar("anual")).resultado, "erro");
  assert.deepEqual(f.chamadas.pedidos, [], "nenhum pedido foi feito");
});
