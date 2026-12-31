// Contrato 2 do molde (APP-MOLDE, docs/ERROS-QUE-VOLTAM.md): a resposta que demora não pode mexer na tela que já é outra.
// A tela do item (#/item/<id>) lê o item no banco ao abrir; aqui essa leitura (`Dados.lerItem`) fica SEGURADA até o contrato soltá-la.
// Mudança em outra aba: o evento que o canal entre abas dispara no app (BroadcastChannel real). Dia virou: o evento "dia-virou" que o vigia do dia dispara.
// Depois de `mudarPorOutroCaminho` e `virarODia` as leituras novas passam direto (são as leituras frescas que a tela faz ao ouvir o evento).
import { test, before, after } from "node:test";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { respostaAtrasada, exigir } from "../apoio/erros-que-voltam.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

async function adaptador() {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR" });
  const pagina = await contexto.newPage();
  await pagina.goto(site.url); await pagina.waitForSelector('html[data-pronto="1"]');
  const ids = await pagina.evaluate(async () => {
    const mk = async (n) => (await Dados.criarItem({ tipo: "servico", texto: "Item " + n }, { plano: "pago" })).id;
    const ids = { A: await mk("A"), B: await mk("B") };
    window.__seg = { ligado: true, fila: {}, pedidos: {} };
    const original = Dados.lerItem;
    Dados.lerItem = (id) => window.__seg.ligado
      ? new Promise((res) => { (window.__seg.fila[id] ||= []).push(res); (window.__seg.pedidos[id] ||= []).push(Date.now()); })
      : original(id);
    window.__original = original;
    return ids;
  });
  const nome = (id) => Object.keys(ids).find((k) => ids[k] === id) ?? id;
  let retrato = null, ancora = Promise.resolve(); const soltando = [];
  const ler = async () => {
    await Promise.all(soltando.splice(0)); await pagina.waitForTimeout(80);
    retrato = await pagina.evaluate(() => {
      const t = document.querySelector("#t-item-dados"), e = document.querySelector("#editar-item");
      return t && e ? { id: decodeURIComponent(/#\/item\/([^/]+)\/editar/.exec(e.getAttribute("href"))[1]), valor: t.textContent } : null;
    });
    if (retrato) retrato.id = nome(retrato.id);
  };
  return {
    // a leitura do item só chega quando o contrato soltar; `abrir` termina depois de a resposta ser aplicada ou descartada
    abrir: async (id) => {
      // a segunda abertura só navega depois de a primeira ter pedido a leitura: duas trocas de hash coladas viram uma só no navegador
      const inicio = ancora.then(async () => {
        await pagina.evaluate((i) => { location.hash = "#/item/" + encodeURIComponent(i); }, ids[id]);
        await pagina.waitForFunction((i) => (window.__seg.pedidos[i] || []).length > 0, ids[id]);
      });
      ancora = inicio.catch(() => {}); await inicio;
      // só termina quando o contrato soltou a leitura deste id (ver `resolver`): a resposta foi aplicada ou descartada
      await pagina.waitForFunction((i) => window.__seg.soltas && window.__seg.soltas[i] > 0, ids[id], { timeout: 8000 }).catch((e) => { throw new Error("abrir(" + id + ") nunca viu a leitura solta: " + e.message.split("\n")[0]); });
      await ler();
    },
    resolver: (id, valor) => { soltando.push(pagina.evaluate(async ([i, val]) => {
      while (!(window.__seg.fila[i] || []).length) await new Promise((r) => setTimeout(r, 5));
      const item = await window.__original(i);
      window.__seg.soltas = window.__seg.soltas || {}; window.__seg.soltas[i] = (window.__seg.soltas[i] || 0) + 1;
      window.__seg.fila[i].shift()(item && { ...item, texto: val });
    }, [ids[id], valor])); },
    mudarPorOutroCaminho: () => { soltando.push(ancora.then(() => pagina.evaluate(async (i) => {
      const item = await window.__original(i);
      await Dados.editarItem(i, { texto: "valor-novo" }, { esperado: item });
      window.__seg.ligado = false;
      const c = new BroadcastChannel("prazos-facil:dados"); c.postMessage(1); c.close();
    }, ids.A))); },
    virarODia: () => { soltando.push(ancora.then(() => pagina.evaluate(() => { window.__seg.ligado = false; document.dispatchEvent(new CustomEvent("dia-virou")); }))); },
    exibido: () => retrato,
    pagina, ids,
    fechar: () => contexto.close(),
  };
}

test("tela do item com a leitura atrasada: a resposta velha não mexe na tela (contrato 2 do molde)", async () => {
  const pool = [];
  for (let i = 0; i < 5; i++) pool.push(await adaptador());
  exigir(await respostaAtrasada(() => pool.shift()), "tela do item");
  for (const a of pool) await a.fechar();
});

// Achado do ataque ao 332d3f1: duas repinturas do MESMO item; a primeira, mais velha, termina por último e põe o dado velho por cima.
test("tela do item: leitura velha da mesma tela não cobre a repintura mais nova", async () => {
  const a = await adaptador();
  const { pagina } = a, item = a.ids.A;
  const canal = () => pagina.evaluate(() => { const c = new BroadcastChannel("prazos-facil:dados"); c.postMessage(1); c.close(); });
  await pagina.evaluate((i) => { window.__seg.ligado = false; location.hash = "#/item/" + encodeURIComponent(i); }, item);
  await pagina.waitForSelector("#t-item-dados");   // a tela já pintou uma vez: só agora ela repinta ao ouvir o canal
  const velho = await pagina.evaluate((i) => window.__original(i), item);
  await pagina.evaluate(() => { window.__seg.ligado = true; window.__seg.fila = {}; window.__seg.pedidos = {}; });
  await canal();   // repintura 1 (a velha): a leitura fica presa
  await pagina.waitForFunction((i) => (window.__seg.pedidos[i] || []).length >= 1, item);
  await pagina.evaluate(async ([i, v]) => { await Dados.editarItem(i, { texto: "valor-novo" }, { esperado: v }); }, [item, velho]);
  await canal();   // repintura 2 (a nova): também presa
  await pagina.waitForFunction((i) => (window.__seg.pedidos[i] || []).length >= 2, item);
  await pagina.evaluate(async (i) => { window.__seg.fila[i][1](await window.__original(i)); }, item);   // a nova chega primeiro
  await pagina.waitForTimeout(200);
  await pagina.evaluate(([i, v]) => { window.__seg.fila[i][0](v); }, [item, velho]);   // a velha chega por último
  await pagina.waitForTimeout(300);
  const texto = await pagina.evaluate(() => document.querySelector("#t-item-dados")?.textContent);
  await a.fechar();
  if (texto !== "valor-novo") throw new Error("a leitura velha cobriu a nova: a tela mostra " + JSON.stringify(texto));
});
