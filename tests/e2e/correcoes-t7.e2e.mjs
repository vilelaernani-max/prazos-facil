// Leva de correções antes do dossiê (T-7): achados do ataque 1 (28/12/2026) e da revisão visual 1, um teste de navegador por achado.
// Cada teste falhava em b789699 (HEAD antes da leva) e passa depois; a saída da falha está em tests/mutacoes.md ("Leva de correções da T-7").
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const sp = (a, m, d, h = 0, mi = 0) => new Date(Date.UTC(a, m, d, h + 3, mi));
const DIA_22 = sp(2026, 11, 22, 16, 10);

async function abrir({ largura = 390, altura = 844, tema = "claro", relogio = null, hash = "" } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: altura }, acceptDownloads: true, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR" });
  if (relogio) await contexto.clock.install({ time: relogio });
  await contexto.addInitScript((t) => { try { if (!localStorage.getItem("familia:tema")) localStorage.setItem("familia:tema", t); } catch (e) {} }, tema);
  const pagina = await contexto.newPage(), problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  await pagina.goto(site.url + hash);
  await pagina.waitForSelector('html[data-pronto="1"]');
  return { contexto, pagina, problemas };
}
async function ir(pagina, hash) {
  await pagina.evaluate((h) => { location.hash = h; }, hash);
  await pagina.waitForFunction((h) => location.hash === h && document.documentElement.getAttribute("data-pronto") === "1", hash);
  await pagina.waitForFunction(() => document.querySelector("#tela").children.length > 0 || !document.querySelector("#sec-backup").hidden || !document.querySelector("#sec-aparencia").hidden);
}
const semear = (pagina, fn, arg) => pagina.evaluate(`(async () => { const arg = ${JSON.stringify(arg ?? null)}; ${fn} })()`);
const criarChamado = (pagina, c) => semear(pagina, "return (await Dados.criarChamado(arg)).id;", c);
const criarItem = (pagina, c, plano = "pago") => semear(pagina, "return (await Dados.criarItem(arg.c, { plano: arg.plano })).id;", { c, plano });
const status = (pagina) => pagina.evaluate(() => document.getElementById("status").textContent);
const restaurar = (pagina, conteudo) => pagina.setInputFiles("#arquivo-backup", { name: "r.json", mimeType: "application/json", buffer: Buffer.from(conteudo) });
const backupAtual = (pagina, versaoApp = "0.1.0") => pagina.evaluate(async (v) => Backup.exportar(await Armazenamento.listarTudo(), { app: "prazos-facil", versaoApp: v, criadoEm: "2026-12-28T10:00:00-03:00" }), versaoApp);
const REAL = (problemas) => problemas.filter((p) => !/Failed to load resource|net::ERR/.test(p));

// ---------- ataque M1: Restaurar confere o selo ----------
test("ataque M1: Restaurar recusa backup da 0.1.0 com o selo errado, sem selo ou com total errado (nada é gravado); o íntegro abre a confirmação e o sem selo é recusado mesmo com a versão apagada ou baixa", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    await criarItem(pagina, { tipo: "compra", texto: "Fogão", loja: "Loja Original", duravel: true });
    await ir(pagina, "#/backup");
    const bom = JSON.parse(await backupAtual(pagina));
    const casos = {
      selo: (o) => { o.dados.itens[0].loja = "Loja Adulterada"; },
      "sem selo": (o) => { delete o.selo; },
      totais: (o) => { o.totais.itens = 7; o.selo = Backup_selo(o); }
    };
    function Backup_selo() { return undefined; }
    for (const [nome, mexer] of Object.entries(casos)) {
      const o = JSON.parse(JSON.stringify(bom));
      mexer(o);
      if (nome === "totais") o.selo = await pagina.evaluate((x) => Backup.selo(x), o);   // totais errado com selo refeito: só o total acusa
      await restaurar(pagina, JSON.stringify(o));
      await pagina.waitForFunction(() => /Backup recusado|incompleto|alterado|corrompido/.test(document.getElementById("status").textContent), null, { timeout: 15000 });
      assert.match(await status(pagina), /incompleto|alterado|corrompido/, nome);
      assert.equal(await pagina.locator("#confirmar-restauro").count(), 0, nome + ": não pede confirmação");
      assert.equal((await pagina.evaluate(() => Dados.listarItens())).map((i) => i.loja)[0], "Loja Original", nome + ": nada gravado");
    }
    // o íntegro abre a confirmação
    await restaurar(pagina, JSON.stringify(bom));
    await pagina.waitForSelector("#confirmar-restauro");
    // sem selo, mesmo dizendo ser de versão anterior à 0.1.0 (ou sem versão): recusado, não se contorna apagando a versão
    const velho = { app: "prazos-facil", formato: 1, versaoApp: "0.0.9", criadoEm: "2026-12-01T10:00:00-03:00", dados: { itens: bom.dados.itens } };
    for (const v of ["0.0.9", undefined]) {
      await restaurar(pagina, JSON.stringify({ ...velho, versaoApp: v }));
      await pagina.waitForFunction(() => /incompleto|alterado/.test(document.getElementById("status").textContent), null, { timeout: 15000 });
      assert.equal(await pagina.locator("#confirmar-restauro").count(), 0, "sem selo, versão " + v);
    }
    assert.deepEqual(REAL(problemas), []);
  } finally { await contexto.close(); }
});

// ---------- ataque M2: avisar antes do teto do backup ----------
async function semearPdfs(pagina, n, itemId) {
  await semear(pagina, `
    const u = new Uint8Array(2 * 1024 * 1024); u.set(new TextEncoder().encode("%PDF-1.4\\n"));
    for (let i = 0; i < arg.n; i++) { u[20] = i + 1; await Dados.criarComprovante({ itemId: arg.id, tipo: "application/pdf", nome: "nota-" + i + ".pdf", conteudo: u.slice() }); }`, { n, id: itemId });
}
test("ataque M2: com os comprovantes passando de 80% do teto de 50 MB o aviso aparece na tela do item e no Backup (e some abaixo disso); a recusa de 19 PDFs diz o tamanho e o que fazer", async () => {
  const { contexto, pagina, problemas } = await abrir();
  try {
    const id = await criarItem(pagina, { tipo: "compra", texto: "Câmera", duravel: true });
    await semearPdfs(pagina, 14, id);   // 14 x 2 MiB = 37,3 MiB no arquivo (75%)
    await ir(pagina, "#/item/" + id);
    await pagina.waitForSelector("#lista-comprovantes li");
    assert.equal(await pagina.locator("#aviso-peso-comprovantes:not([hidden])").count(), 0, "75%: sem aviso");
    await ir(pagina, "#/backup");
    assert.equal(await pagina.locator("#aviso-peso-backup:not([hidden])").count(), 0, "75%: sem aviso no Backup");
    await semearPdfs(pagina, 2, id);   // 16 PDFs = 42,7 MiB (85%)
    await ir(pagina, "#/item/" + id);
    await pagina.waitForSelector("#aviso-peso-comprovantes");
    assert.match(await pagina.innerText("#aviso-peso-comprovantes"), /5\d MB de 50 MB[\s\S]*Apague/);
    await ir(pagina, "#/backup");
    await pagina.waitForSelector("#aviso-peso-backup:not([hidden])");
    assert.match(await pagina.innerText("#aviso-peso-backup"), /No backup com senha[\s\S]*5\d MB de 50 MB[\s\S]*Apague/, "no Backup a conta é a do arquivo com senha (4/3): 42,7 MB viram 57 MB");
    const lay = await medirLayout(pagina);
    assert.equal(lay.sw <= lay.w, true);
    await semearPdfs(pagina, 3, id);   // 19 PDFs = 50,7 MiB: o Exportar recusa
    await pagina.click("#btn-exportar");
    await pagina.waitForFunction(() => /grande demais/.test(document.getElementById("status").textContent));
    const msg = await status(pagina);
    assert.match(msg, /5\d MB/, "diz o tamanho");
    assert.match(msg, /item ou do chamado/, "diz onde apagar");
    assert.match(msg, /PDF/, "diz o que pesa");
    assert.deepEqual(REAL(problemas), []);
  } finally { await contexto.close(); }
});

// ---------- ataque M3: o Plano não promete o que não existe ----------
test("ataque M3 (texto de 29/12/2026, revisão visual 2): o Drive não é item da lista do que o plano pago libera; a tela do Plano diz que o backup no Drive é opcional e ainda não está ligado (grátis e pago); o dossiê não leva a ressalva", async () => {
  const { contexto, pagina } = await abrir();
  try {
    await ir(pagina, "#/plano");
    const itens = await pagina.$$eval("#tela ul li", (l) => l.map((x) => x.textContent.trim()));
    assert.ok(!itens.some((x) => /Drive/.test(x)), "o Drive não é vantagem da lista: " + itens.join(" | "));
    assert.doesNotMatch(itens.find((x) => /Dossiê/.test(x)), /opcional|em breve|ainda não/i);
    assert.match(await pagina.innerText("#plano-drive"), /O backup no Drive é opcional e ainda não está ligado neste app\./);
    assert.doesNotMatch(await pagina.innerText("#tela"), /em breve/i);
    await pagina.evaluate(() => { AppMolde.plano = "pago"; });
    await ir(pagina, "#/mais"); await ir(pagina, "#/plano");
    assert.match(await pagina.innerText("#tela"), /Itens sem limite e dossiê em PDF\. O backup no Drive é opcional e ainda não está ligado neste app\./);
  } finally { await contexto.close(); }
});

// ---------- ataque B1: relógio fora de 1900 a 2199 ----------
test("ataque B1: com o relógio em 1899 ou em 2200 as telas de item, itens e chamados dizem que o relógio está errado, sem 'Cannot read properties'; com o relógio certo voltam ao normal", async () => {
  const { contexto, pagina } = await abrir({ relogio: DIA_22 });
  let id;
  try {
    id = await criarItem(pagina, { tipo: "compra", texto: "Fogão", duravel: true, dataRecebimento: "2026-12-01" });
    await criarChamado(pagina, { empresa: "Loja", disse: "x", prazo: "2026-12-22", instante: DIA_22.getTime(), itemId: id });
    for (const quando of [new Date(Date.UTC(1899, 5, 1, 12)), new Date(Date.UTC(2200, 5, 1, 12))]) {
      await contexto.clock.setSystemTime(quando);
      for (const hash of ["#/itens", "#/item/" + id, "#/chamados", "#/"]) {
        await pagina.goto(site.url); await pagina.waitForSelector('html[data-pronto="1"]');
        await ir(pagina, hash);
        const texto = await pagina.innerText("#tela");
        assert.doesNotMatch(texto, /Cannot read|undefined|null/, quando.getUTCFullYear() + " " + hash + ": " + texto);
        assert.match(texto, /relógio/i, quando.getUTCFullYear() + " " + hash);
      }
    }
    await contexto.clock.setSystemTime(DIA_22);
    await pagina.goto(site.url); await pagina.waitForSelector('html[data-pronto="1"]'); await ir(pagina, "#/itens");
    assert.match(await pagina.innerText("#tela"), /Itens guardados/);
    assert.doesNotMatch(await pagina.innerText("#tela"), /relógio/i);
  } finally { await contexto.close(); }
});

// ---------- ataque B2: a chave da decisão de garantia inclui o tipo ----------
test("ataque B2: garantia legal e estendida que terminam no mesmo dia são duas Decisões; 'Já resolvi' em uma não esconde a outra", async () => {
  const { contexto, pagina } = await abrir({ relogio: DIA_22 });
  try {
    const id = await criarItem(pagina, { tipo: "compra", texto: "Geladeira", duravel: false, dataRecebimento: "2026-12-12" });   // legal de 30 dias: 11/01/2027
    await semear(pagina, `await Dados.criarGarantia(arg, { tipo: "estendida", inicio: "2026-12-12", fim: "2027-01-11" });`, id);
    await ir(pagina, "#/");
    await pagina.waitForSelector("#lista-decisoes");
    assert.equal(await pagina.locator("[data-decisao]").count(), 2);
    const chaves = await pagina.$$eval("[data-decisao]", (l) => l.map((x) => x.getAttribute("data-decisao")));
    assert.equal(new Set(chaves).size, 2, chaves.join(" | "));
    await pagina.locator('[data-acao="resolvi"]').first().click();
    await pagina.waitForFunction(() => document.querySelectorAll("[data-decisao]").length === 1);
  } finally { await contexto.close(); }
});

// ---------- ataque B3 e visual A3: o limite aparece uma vez só ----------
test("ataque B3 e visual A3: ao tentar salvar o 6º item o aviso do limite aparece uma vez só (um id, um texto), junto do formulário", async () => {
  const { contexto, pagina } = await abrir({ largura: 320, altura: 640 });
  try {
    for (let i = 1; i <= 5; i++) await criarItem(pagina, { tipo: "compra", texto: "Item " + i, duravel: true }, "gratis");
    await ir(pagina, "#/item/novo");
    await pagina.fill("#f-texto", "Sexto item");
    await pagina.selectOption("#f-duravel", "sim");
    await pagina.click("#salvar-item");
    await pagina.waitForSelector("#erro-item #aviso-limite-plano");
    const r = await pagina.evaluate(() => ({ ids: document.querySelectorAll("#aviso-limite-plano").length, textos: [...document.querySelectorAll("#tela")].map((t) => (t.innerText.match(/O plano grátis guarda até 5 itens/g) || []).length)[0], alertas: document.querySelectorAll("#tela [role=alert]:not(:empty)").length }));
    assert.deepEqual([r.ids, r.textos], [1, 1], JSON.stringify(r));
  } finally { await contexto.close(); }
});

// ---------- ataque B4: "Já resolvi" e o Restaurar ----------
test("ataque B4: Restaurar também limpa as decisões marcadas como 'Já resolvi' (como o Apagar tudo): depois de restaurar elas voltam a aparecer", async () => {
  const { contexto, pagina } = await abrir({ relogio: DIA_22 });
  try {
    await criarChamado(pagina, { empresa: "Loja", disse: "x", prazo: "2026-12-22", instante: DIA_22.getTime() });
    const copia = await backupAtual(pagina);
    await ir(pagina, "#/");
    await pagina.click('[data-acao="resolvi"]');
    await pagina.waitForFunction(() => /decisoes-vistas/.test(Object.keys(localStorage).join()));
    await ir(pagina, "#/backup");
    await restaurar(pagina, copia);
    await pagina.waitForSelector("#confirmar-restauro");
    await pagina.click("#btn-substituir");
    await pagina.waitForFunction(() => /restaurado/i.test(document.getElementById("status").textContent));
    assert.equal(await pagina.evaluate(() => localStorage.getItem("prazos-facil:decisoes-vistas")), null);
    await ir(pagina, "#/");
    await pagina.waitForSelector("[data-decisao]");
  } finally { await contexto.close(); }
});

// ---------- ataque B8 e visual E6: alvos de 44 px ----------
test("ataque B8 e visual E6: o controle de arquivo e o link de e-mail da Ajuda têm 44 px de altura (320, 390 e 1280)", async () => {
  for (const largura of [320, 390, 1280]) {
    const { contexto, pagina } = await abrir({ largura, altura: 800 });
    try {
      const id = await criarItem(pagina, { tipo: "compra", texto: "Fogão", duravel: true });
      await ir(pagina, "#/item/" + id);
      await pagina.waitForSelector("#f-arquivo");
      assert.ok((await pagina.locator("#f-arquivo").boundingBox()).height >= 44, "arquivo " + largura);
      await ir(pagina, "#/ajuda");
      assert.ok((await pagina.locator('a[href^="mailto:"]').boundingBox()).height >= 44, "e-mail " + largura);
    } finally { await contexto.close(); }
  }
});

// ---------- ataque B9: Carnaval e Corpus Christi ----------
test("ataque B9: a Ajuda diz que feriado facultativo e local não entram na conta de dias úteis", async () => {
  const { contexto, pagina } = await abrir({ hash: "#/ajuda" });
  try {
    const texto = await pagina.innerText("#tela");
    assert.match(texto, /Feriado local e facultativo não entram na conta/i);   // a frase que a Ajuda diz (a Ajuda é a fonte)
    assert.match(texto, /Carnaval, Corpus Christi, feriado da sua cidade/);
  } finally { await contexto.close(); }
});

// ---------- visual A1: a faixa de backup ----------
test("visual A1: a faixa de backup só aparece no Início, abaixo do botão e das decisões, não empurra 'Registrar chamado' (top < 300 em 320 e 390), não aparece em Chamados, Itens nem Backup e não diz '1 aviso novo'", async () => {
  for (const largura of [320, 390]) {
    const { contexto, pagina } = await abrir({ largura, altura: 844, relogio: DIA_22 });
    try {
      await criarChamado(pagina, { empresa: "Loja", disse: "x", prazo: "2026-12-22", instante: DIA_22.getTime() });
      await criarItem(pagina, { tipo: "compra", texto: "Fogão", duravel: true, dataRecebimento: "2026-12-01" });
      await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]');
      await pagina.waitForSelector(".faixa-avisos:not([hidden])");
      const topo = await pagina.evaluate(() => ({ botao: document.getElementById("registrar-chamado").getBoundingClientRect().top, faixa: document.querySelector(".faixa-avisos").getBoundingClientRect().top, decisoes: document.getElementById("lista-decisoes").getBoundingClientRect().bottom, titulo: document.querySelector(".faixa-titulo").textContent }));
      assert.ok(topo.botao < 300, largura + ": botão em " + topo.botao);
      assert.ok(topo.faixa >= topo.decisoes - 1, "a faixa vem depois das decisões: " + JSON.stringify(topo));
      assert.doesNotMatch(topo.titulo, /aviso novo|avisos novos/);
      for (const hash of ["#/chamados", "#/itens", "#/backup", "#/mais"]) {
        await ir(pagina, hash);
        assert.equal(await pagina.evaluate(() => { const f = document.querySelector(".faixa-avisos"); return !f || f.getClientRects().length === 0; }), true, hash);
      }
    } finally { await contexto.close(); }
  }
});

// ---------- visual A2: protocolo de 60 caracteres ----------
test("visual A2: protocolo de 60 caracteres sem espaço quebra dentro do cartão de Chamados e da tela do chamado em 320 e 390 (cada elemento cabe na própria caixa)", async () => {
  const PROTOCOLO = "GeladeiraBrastempFrostFree0123456789ABCDEFGHIJKLMNOPQRSTUV12";
  assert.equal(PROTOCOLO.length, 60);
  for (const largura of [320, 390]) {
    const { contexto, pagina } = await abrir({ largura, altura: 844 });
    try {
      const id = await criarChamado(pagina, { empresa: "Loja", disse: "x", protocolo: PROTOCOLO });
      for (const hash of ["#/chamados"]) {
        await ir(pagina, hash);
        const r = await pagina.evaluate((p) => [...document.querySelectorAll("#tela *")].filter((e) => e.childElementCount === 0 && e.textContent.includes(p) && e.checkVisibility()).map((e) => { const b = e.getBoundingClientRect(), pai = (e.closest(".card, li") || document.body).getBoundingClientRect(); return { tag: e.tagName + "." + e.className, sw: e.scrollWidth, cw: e.clientWidth, dentro: b.left >= pai.left - 0.5 && b.right <= pai.right + 0.5, ov: getComputedStyle(e).overflowX }; }), PROTOCOLO);
        assert.ok(r.length > 0, hash + ": protocolo na tela");
        for (const x of r) assert.ok(x.sw <= x.cw + 1 && x.dentro, largura + " " + hash + " " + JSON.stringify(x));
        const lay = await medirLayout(pagina);
        assert.ok(lay.sw <= lay.w && lay.fora.length === 0 && lay.estoura.length === 0, JSON.stringify(lay));
      }
    } finally { await contexto.close(); }
  }
});

// ---------- visual A4: o aviso "Item apagado... Desfazer" ----------
test("visual A4: o aviso de Desfazer vale na tela para onde o app leva depois de apagar e some na troca seguinte (não fica preso nem à frente do Tab das outras telas)", async () => {
  const { contexto, pagina } = await abrir();
  try {
    const id = await criarItem(pagina, { tipo: "compra", texto: "Fogão", duravel: true });
    await ir(pagina, "#/item/" + id);
    await pagina.click("#apagar-item");
    await pagina.waitForFunction(() => location.hash === "#/itens");
    assert.equal(await pagina.locator("#btn-desfazer").count(), 1, "à vista na tela seguinte ao apagar");
    await ir(pagina, "#/mais");
    assert.equal(await pagina.locator("#btn-desfazer").count(), 0, "some na troca seguinte");
    assert.equal(await pagina.evaluate(() => document.getElementById("avisos-tela").children.length), 0);
    await pagina.keyboard.press("Tab");   // a ordem do Tab das outras telas não começa pelo Desfazer
    assert.notEqual(await pagina.evaluate(() => document.activeElement.id), "btn-desfazer");
  } finally { await contexto.close(); }
});

// ---------- visual E1: sem listra lateral colorida ----------
test("visual E1: os cartões de Decisão, Chamado e Item têm a borda esquerda igual às outras (sem listra lateral colorida)", async () => {
  const { contexto, pagina } = await abrir({ relogio: DIA_22 });
  try {
    const id = await criarItem(pagina, { tipo: "compra", texto: "Fogão", duravel: true, dataRecebimento: "2026-12-01" });
    await criarChamado(pagina, { empresa: "Loja", disse: "x", prazo: "2026-12-22", instante: DIA_22.getTime(), itemId: id });
    for (const [hash, abrirBlocos] of [["#/", false], ["#/chamados", false], ["#/itens", true]]) {
      await ir(pagina, hash);
      if (abrirBlocos) await pagina.evaluate(() => document.querySelectorAll("details").forEach((d) => { d.open = true; }));
      const r = await pagina.evaluate(() => [...document.querySelectorAll(".v-cartao")].map((c) => { const s = getComputedStyle(c); return [s.borderLeftWidth, s.borderTopWidth, s.borderLeftColor, s.borderTopColor].join("|"); }));
      assert.ok(r.length > 0, hash);
      for (const x of r) { const [l, t, lc, tc] = x.split("|"); assert.deepEqual([l, lc], [t, tc], hash + " " + x); }
    }
  } finally { await contexto.close(); }
});

// ---------- visual E3: título duplicado ----------
test("visual E3: em Meus dados e em Backup o título do cartão não repete o do h1", async () => {
  const { contexto, pagina } = await abrir();
  try {
    for (const [hash, h2] of [["#/meus-dados", "#t-dados"], ["#/backup", "#t-backup"]]) {
      await ir(pagina, hash);
      const [h1, outro] = await pagina.evaluate((s) => [document.getElementById("t-tela").textContent.trim(), document.querySelector(s).textContent.trim()], h2);
      assert.notEqual(h1, outro, hash);
    }
  } finally { await contexto.close(); }
});

// ---------- visual E4: botões desabilitados do Apagar no escuro ----------
test("visual E4: no tema escuro o botão 'Apagar tudo' desabilitado continua legível (contraste do texto com o fundo de pelo menos 3:1)", async () => {
  const { contexto, pagina } = await abrir({ tema: "escuro" });
  try {
    await ir(pagina, "#/meus-dados");
    await pagina.waitForSelector("#btn-apagar-tudo:disabled");
    const r = await pagina.evaluate(() => {
      const b = document.getElementById("btn-apagar-tudo"), cs = getComputedStyle(b), op = +cs.opacity;
      const rgb = (c) => c.match(/[\d.]+/g).slice(0, 3).map(Number);
      const fundo = rgb(getComputedStyle(document.querySelector(".card")).backgroundColor), txt = rgb(cs.color);
      const mix = txt.map((v, i) => v * op + fundo[i] * (1 - op));
      const lum = (c) => { const [r, g, bl] = c.map((v) => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * r + .7152 * g + .0722 * bl; };
      const a = lum(mix), f = lum(fundo);
      return { op, razao: (Math.max(a, f) + .05) / (Math.min(a, f) + .05) };
    });
    assert.ok(r.razao >= 3, JSON.stringify(r));
  } finally { await contexto.close(); }
});
