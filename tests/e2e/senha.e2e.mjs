// 0.7.0: backup com senha nas telas (docs/spec/0.7.0.md): exportar com senha, abrir com senha, erros junto do campo, nada muda se errar ou cancelar.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import nodeCrypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servirHospedeira as servir, abrirNavegador, TELAS } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";

const PREFIXO = /PREFIXO_APP = "([^"]+)"/.exec(readFileSync(path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/versao.js"), "utf8"))[1];
const SAIDA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../test-results");
mkdirSync(SAIDA, { recursive: true });
const FIXTURES = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../fixtures");

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const SENHA = "frase longa de teste";
const EMAIL_LONGO = "nome.sobrenome.muito.comprido@" + "x".repeat(88) + ".com.br";
const itens = (textos) => textos.map((texto, i) => ({ id: "s" + String(i + 1).padStart(3, "0"), texto, criadoEm: 1700000000000 + i, atualizadoEm: 1700000000000 + i }));
const MUITOS = itens(["Primeiro", EMAIL_LONGO, ...Array.from({ length: 25 }, (_, i) => "Item de enchimento " + (i + 1))]);

async function abrir(tela, tema = "claro", lista) {
  const contexto = await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, deviceScaleFactor: 1, acceptDownloads: true });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  await pagina.goto(site.url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  if (tema === "escuro") await pagina.click("#tema-escuro");
  if (lista) await pagina.evaluate(async (l) => { await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l })); document.dispatchEvent(new CustomEvent("dados-mudaram")); await new Promise((r) => setTimeout(r, 50)); }, lista);
  return { contexto, pagina, problemas };
}
const noBanco = (pagina) => pagina.evaluate(() => Armazenamento.listarItens());
const arquivo = (nome, texto) => { const c = path.join(SAIDA, nome); writeFileSync(c, texto); return c; };
const visivelNaTela = (pagina, seletor) => pagina.evaluate((s) => {
  const e = document.querySelector(s), r = e.getBoundingClientRect(), barra = document.querySelector(".barra-fixa");
  const limite = barra && barra.checkVisibility() ? barra.getBoundingClientRect().top : innerHeight;
  return { ok: e.checkVisibility() && r.top >= 0 && r.bottom <= limite + 0.5, top: r.top, bottom: r.bottom, limite };
}, seletor);
// a segunda implementação (só node:crypto, pela descrição da spec)
function abrirDeFora(texto, senha) {
  const o = JSON.parse(texto);
  const chave = nodeCrypto.pbkdf2Sync(Buffer.from(senha.normalize("NFC")), Buffer.from(o.sal, "base64"), o.iter, 32, "sha256");
  const bruto = Buffer.from(o.dados, "base64");
  const d = nodeCrypto.createDecipheriv("aes-256-gcm", chave, Buffer.from(o.iv, "base64"));
  d.setAAD(Buffer.from(JSON.stringify([o.app, o.formato, o.cifrado, o.versaoApp, o.kdf, o.iter, o.sal])));
  d.setAuthTag(bruto.subarray(bruto.length - 16));
  return Buffer.concat([d.update(bruto.subarray(0, bruto.length - 16)), d.final()]).toString("utf8");
}
async function exportar(pagina, { senha = SENHA, repita = senha } = {}) {
  if (await pagina.getAttribute("#btn-senha", "aria-pressed") !== "true") await pagina.click("#btn-senha");
  await pagina.fill("#senha-1", senha); await pagina.fill("#senha-2", repita);
  const [dl] = await Promise.all([pagina.waitForEvent("download"), pagina.click("#btn-exportar")]);
  return { dl, texto: readFileSync(await dl.path(), "utf8") };
}
async function arquivoCifrado(pagina, nome = "cifrado.json", lista = itens(["do arquivo 1", "do arquivo 2"])) {
  await pagina.evaluate(async (l) => { await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l })); }, lista);
  const { texto } = await exportar(pagina);
  return arquivo(nome, texto);
}

for (const tela of TELAS.filter((x) => ["celular-320", "celular-390", "desktop-1280"].includes(x.nome))) for (const tema of ["claro", "escuro"]) {
  test(`[${tela.nome}/${tema}] bloco de salvar com senha: campos certos, aviso, olho que mostra, sem rolagem lateral e com 44 px`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, tema, MUITOS);
    try {
      assert.equal(await pagina.isVisible("#bloco-exportar"), false, "a caixa começa desligada");
      await pagina.click("#btn-senha");
      assert.equal(await pagina.getAttribute("#btn-senha", "aria-pressed"), "true");
      assert.equal(await pagina.evaluate(() => document.activeElement.id), "senha-1", "o foco vai ao primeiro campo");
      assert.match(await pagina.textContent("#bloco-exportar .dica"), /não há recuperação/);
      for (const id of ["senha-1", "senha-2"]) {
        const a = await pagina.$eval("#" + id, (e) => ({ tipo: e.type, ac: e.autocomplete, cap: e.getAttribute("autocapitalize"), corr: e.getAttribute("autocorrect"), sp: e.getAttribute("spellcheck"), h: e.getBoundingClientRect().height }));
        assert.deepEqual([a.tipo, a.ac, a.cap, a.corr, a.sp], ["password", "new-password", "off", "off", "false"], id);
        assert.ok(a.h >= 44, id + " tem " + a.h);
      }
      const olho = await pagina.$eval("#bloco-exportar [data-ver]", (e) => e.getBoundingClientRect().height);
      assert.ok(olho >= 44, "botão de mostrar tem " + olho);
      await pagina.click("#bloco-exportar [data-ver]");
      assert.deepEqual(await pagina.$$eval("#bloco-exportar input", (l) => l.map((e) => e.type)), ["text", "text"]);
      assert.equal(await pagina.getAttribute("#bloco-exportar [data-ver]", "aria-pressed"), "true");
      await pagina.click("#bloco-exportar [data-ver]");
      assert.deepEqual(await pagina.$$eval("#bloco-exportar input", (l) => l.map((e) => e.type)), ["password", "password"]);
      await pagina.fill("#senha-1", "123"); await pagina.click("#btn-exportar");
      const m = await medirLayout(pagina);
      assert.deepEqual([m.sw <= m.w, m.fora, m.estoura], [true, [], []], JSON.stringify(m));
      await pagina.screenshot({ path: path.join(SAIDA, `senha-salvar-${tela.nome}-${tema}.png`) });
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });

  test(`[${tela.nome}/${tema}] bloco de abrir com senha: aparece, pede o foco, erro junto do campo, sem rolagem lateral e com 44 px`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, tema);
    try {
      const cif = await arquivoCifrado(pagina);
      await pagina.setInputFiles("#arquivo-backup", cif);
      await pagina.waitForSelector("#bloco-abrir:not([hidden])");
      assert.equal(await pagina.evaluate(() => document.activeElement.id), "senha-abrir");
      const a = await pagina.$eval("#senha-abrir", (e) => ({ tipo: e.type, ac: e.autocomplete, cap: e.getAttribute("autocapitalize"), corr: e.getAttribute("autocorrect"), sp: e.getAttribute("spellcheck") }));
      assert.deepEqual(Object.values(a), ["password", "current-password", "off", "off", "false"]);
      await pagina.fill("#senha-abrir", "errada de propósito"); await pagina.click("#btn-abrir-senha");
      await pagina.waitForFunction(() => document.getElementById("abrir-erro").textContent !== "");
      const m = await medirLayout(pagina);
      assert.deepEqual([m.sw <= m.w, m.fora, m.estoura], [true, [], []], JSON.stringify(m));
      for (const s of ["#senha-abrir", "#btn-abrir-senha", "#btn-cancelar-senha", "#bloco-abrir [data-ver]"]) assert.ok((await pagina.$eval(s, (e) => e.getBoundingClientRect().height)) >= 44, s);
      await pagina.screenshot({ path: path.join(SAIDA, `senha-abrir-${tela.nome}-${tema}.png`) });
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

test("salvar sem a caixa ligada: arquivo sem senha, nome e mensagem de sempre, nenhum campo de senha à vista", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["um"]));
  try {
    const [dl] = await Promise.all([pagina.waitForEvent("download"), pagina.click("#btn-exportar")]);
    assert.match(dl.suggestedFilename(), new RegExp("^" + PREFIXO + "-backup-\\d{4}-\\d{2}-\\d{2}\\.json$"));
    const o = JSON.parse(readFileSync(await dl.path(), "utf8"));
    assert.deepEqual([o.cifrado, typeof o.dados, o.dados.itens.length], [undefined, "object", 1]);
    assert.match(await pagina.textContent("#status"), /^Backup exportado\. Toque em Conferir um backup para ter certeza de que o arquivo abre\.$/);
    assert.equal(await pagina.isVisible("#bloco-exportar"), false);
  } finally { await contexto.close(); }
});

test("salvar com senha: arquivo cifrado que a segunda implementação abre, campos limpos, senha em lugar nenhum", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", itens(["Café com açúcar"]));
  try {
    const { dl, texto } = await exportar(pagina);
    assert.match(dl.suggestedFilename(), new RegExp("^" + PREFIXO + "-backup-\\d{4}-\\d{2}-\\d{2}-com-senha\\.json$"));
    const o = JSON.parse(texto);
    assert.deepEqual([o.app, o.formato, o.cifrado, o.kdf, o.iter, typeof o.versaoApp], [PREFIXO, 1, 1, "PBKDF2-SHA256", 600000, "string"]);
    assert.ok(!texto.includes("Café") && !texto.includes(SENHA));
    assert.equal(JSON.parse(abrirDeFora(texto, SENHA)).dados.itens[0].texto, "Café com açúcar");
    assert.match(await pagina.textContent("#status"), /^Backup com senha exportado\./);
    assert.equal(await pagina.isVisible("#bloco-exportar"), false, "o bloco fecha");
    assert.equal(await pagina.getAttribute("#btn-senha", "aria-pressed"), "false");
    assert.deepEqual(await pagina.$$eval("#bloco-exportar input", (l) => l.map((e) => e.value + "|" + e.type)), ["|password", "|password"]);
    const rastro = await pagina.evaluate((s) => JSON.stringify([Object.entries(localStorage), Object.entries(sessionStorage), document.body.innerText, [...document.querySelectorAll("input")].map((e) => e.value)]).includes(s), SENHA);
    assert.equal(rastro, false, "a senha não aparece em armazenamento, texto nem campo");
    const outro = (await exportar(pagina)).texto;
    assert.notEqual(JSON.parse(outro).sal, o.sal, "sal novo a cada cópia");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("senha curta, vazia, só espaços ou diferente da confirmação: nada baixa, erro junto do campo, foco e aria-invalid", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["um"]));
  try {
    let baixou = 0;
    pagina.on("download", () => { baixou++; });
    await pagina.click("#btn-senha");
    const casos = [["", "", "senha-1"], ["1234567", "1234567", "senha-1"], ["        ", "        ", "senha-1"], ["\u200b".repeat(9), "\u200b".repeat(9), "senha-1"], [SENHA, SENHA + "x", "senha-2"]];
    for (const [a, b, campo] of casos) {
      await pagina.fill("#senha-1", a); await pagina.fill("#senha-2", b); await pagina.click("#btn-exportar");
      assert.notEqual(await pagina.textContent("#senha-erro"), "", JSON.stringify(a));
      assert.equal(await pagina.getAttribute("#senha-erro", "role"), "alert");
      assert.equal(await pagina.evaluate(() => document.activeElement.id), campo, JSON.stringify([a, b]));
      assert.equal(await pagina.getAttribute("#" + campo, "aria-invalid"), "true");
    }
    assert.match(await pagina.textContent("#senha-erro"), /não são iguais/);
    await pagina.fill("#senha-2", SENHA);
    assert.equal(await pagina.textContent("#senha-erro"), "", "digitar corrige o aviso");
    assert.equal(await pagina.getAttribute("#senha-2", "aria-invalid"), "false", "digitar tira o aria-invalid (vira false, não some)");
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(baixou, 0, "nenhum arquivo");
  } finally { await contexto.close(); }
});

test("erro de senha com a tela baixa (teclado aberto): o campo fica visível, abaixo do topo da janela e acima da barra fixa", async () => {
  const { contexto, pagina } = await abrir({ nome: "baixa", largura: 390, altura: 420 }, "claro", MUITOS);
  try {
    await pagina.click("#btn-senha");
    await pagina.evaluate(() => window.scrollTo(0, 0));
    await pagina.click("#btn-exportar");
    const v = await visivelNaTela(pagina, "#senha-1");
    assert.ok(v.ok, "senha-1 fora da vista: " + JSON.stringify(v));
    await pagina.fill("#senha-1", SENHA); await pagina.fill("#senha-2", "outra coisa");
    await pagina.evaluate(() => window.scrollTo(0, 0));
    await pagina.click("#btn-exportar");
    const w = await visivelNaTela(pagina, "#senha-2");
    assert.ok(w.ok, "senha-2 fora da vista: " + JSON.stringify(w));
  } finally { await contexto.close(); }
});

test("abrir cópia com senha: pede a senha, cancelar e Esc não mudam nada, errar não muda nada e deixa tentar de novo, acertar pede a confirmação de sempre", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", itens(["original"]));
  try {
    const cif = await arquivoCifrado(pagina, "cifrado-restaurar.json", itens(["do arquivo 1", "do arquivo 2"]));
    await pagina.evaluate(async (l) => { await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l })); }, itens(["original"]));
    const igual = async (msg) => assert.deepEqual((await noBanco(pagina)).map((i) => i.texto), ["original"], msg);

    await pagina.setInputFiles("#arquivo-backup", cif);
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    assert.equal(await pagina.locator("#confirmar-restauro").count(), 0, "sem senha não há confirmação");
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "senha-abrir");
    await pagina.click("#btn-cancelar-senha");
    assert.equal(await pagina.isVisible("#bloco-abrir"), false);
    assert.match(await pagina.textContent("#status"), /cancelada\. Nada foi alterado/);
    await igual("cancelar");
    await pagina.evaluate(() => document.getElementById("btn-abrir-senha").click());
    await new Promise((r) => setTimeout(r, 300));
    assert.equal(await pagina.textContent("#abrir-erro"), "", "depois de cancelar não há arquivo esperando senha");
    assert.equal(await pagina.locator("#confirmar-restauro").count(), 0);

    await pagina.setInputFiles("#arquivo-backup", cif);
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    await pagina.fill("#senha-abrir", "digitei e desisti");
    await pagina.keyboard.press("Escape");
    assert.equal(await pagina.isVisible("#bloco-abrir"), false);
    assert.equal(await pagina.inputValue("#senha-abrir"), "", "a senha digitada some");
    await igual("Esc");

    await pagina.setInputFiles("#arquivo-backup", cif);
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    await pagina.fill("#senha-abrir", "senha errada mesmo");
    await pagina.keyboard.press("Enter");
    await pagina.waitForFunction(() => document.getElementById("abrir-erro").textContent !== "");
    assert.match(await pagina.textContent("#abrir-erro"), /senha errada ou arquivo alterado; nada foi alterado/);
    assert.equal(await pagina.getAttribute("#abrir-erro", "role"), "alert");
    assert.equal(await pagina.getAttribute("#senha-abrir", "aria-invalid"), "true");
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "senha-abrir");
    assert.ok((await visivelNaTela(pagina, "#senha-abrir")).ok);
    assert.equal(await pagina.locator("#confirmar-restauro").count(), 0);
    assert.equal(await pagina.isVisible("#bloco-abrir"), true, "dá para tentar de novo");
    await igual("senha errada");

    await pagina.fill("#senha-abrir", SENHA);
    assert.equal(await pagina.textContent("#abrir-erro"), "", "digitar tira o erro");
    await pagina.click("#btn-abrir-senha");
    await pagina.waitForSelector("#confirmar-restauro");
    assert.match(await pagina.textContent("#confirmar-restauro p"), /traz 2 itens/);
    assert.equal(await pagina.isVisible("#bloco-abrir"), false);
    assert.equal(await pagina.inputValue("#senha-abrir"), "");
    await igual("antes de confirmar");
    await pagina.click("#btn-substituir");
    await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("restaurado"));
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto).sort(), ["do arquivo 1", "do arquivo 2"]);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("cópia sem senha da 0.6.1 restaura como antes, sem pedir senha", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["um"]));
  try {
    await pagina.setInputFiles("#arquivo-backup", path.join(FIXTURES, "copia-0.6.1.json"));
    await pagina.waitForSelector("#confirmar-restauro");
    assert.equal(await pagina.isVisible("#bloco-abrir"), false);
    assert.match(await pagina.textContent("#confirmar-restauro p"), /traz 2 itens, criado em 24\/12\/2026 às 09:30/);
    await pagina.click("#btn-substituir");
    await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("restaurado"));
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto).sort(), ["Cabo de reboque do convés de popa", "Café com açúcar"]);
  } finally { await contexto.close(); }
});

test("a cópia com senha gerada pela 0.7.0 (fixture) abre na tela", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["um"]));
  try {
    await pagina.setInputFiles("#arquivo-backup", path.join(FIXTURES, "copia-0.7.0-com-senha.json"));
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    await pagina.fill("#senha-abrir", "senha de teste 0.7.0"); await pagina.click("#btn-abrir-senha");
    await pagina.waitForSelector("#confirmar-restauro");
    assert.match(await pagina.textContent("#confirmar-restauro p"), /traz 2 itens, criado em 25\/12\/2026 às 09:30/);
  } finally { await contexto.close(); }
});

test("cabeçalho estranho, de outro app ou de formato novo: recusado na hora, sem pedir senha e sem mudar nada", async () => {
  const { contexto, pagina } = await abrir(TELAS[0], "claro", itens(["um"]));
  try {
    const bom = JSON.parse(readFileSync(path.join(FIXTURES, "copia-0.7.0-com-senha.json"), "utf8"));
    const casos = { "voltas 5": [{ ...bom, iter: 5 }, /senha errada ou arquivo alterado/], "voltas 1e9": [{ ...bom, iter: 1e9 }, /senha errada ou arquivo alterado/], "outro app": [{ ...bom, app: "outro" }, /outro app/], "formato novo": [{ ...bom, formato: 2 }, /mais nova/], "sem sal": [{ ...bom, sal: undefined }, /senha errada ou arquivo alterado/] };
    let n = 0;
    for (const [nome, [o, esperado]] of Object.entries(casos)) {
      await pagina.setInputFiles("#arquivo-backup", arquivo("cabecalho-" + n++ + ".json", JSON.stringify(o)));
      await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("recusado"));
      assert.match(await pagina.textContent("#status"), esperado, nome);
      assert.equal(await pagina.getAttribute("#status", "role"), "alert");
      assert.equal(await pagina.isVisible("#bloco-abrir"), false, nome);
      assert.equal(await pagina.locator("#confirmar-restauro").count(), 0, nome);
      assert.deepEqual((await noBanco(pagina)).map((i) => i.texto), ["um"], nome);
    }
  } finally { await contexto.close(); }
});

// ---- 0.7.1: correções do ataque e da revisão visual ----
// Arquivo de 5 milhões de voltas (o máximo aceito) feito por fora, para a derivação demorar de verdade no navegador.
let _pesado;
function arquivoPesado(lista = itens(["pesado 1", "pesado 2", "pesado 3"])) {
  if (_pesado) return _pesado;
  const o = { app: PREFIXO, formato: 1, cifrado: 1, versaoApp: "0.7.0", kdf: "PBKDF2-SHA256", iter: 5000000, sal: nodeCrypto.randomBytes(16).toString("base64") };
  const iv = nodeCrypto.randomBytes(12);
  const chave = nodeCrypto.pbkdf2Sync(Buffer.from(SENHA), Buffer.from(o.sal, "base64"), o.iter, 32, "sha256");
  const c = nodeCrypto.createCipheriv("aes-256-gcm", chave, iv);
  c.setAAD(Buffer.from(JSON.stringify([o.app, o.formato, o.cifrado, o.versaoApp, o.kdf, o.iter, o.sal])));
  const cif = Buffer.concat([c.update(JSON.stringify({ app: PREFIXO, formato: 1, versaoApp: "0.7.0", criadoEm: "", dados: { itens: lista } }), "utf8"), c.final(), c.getAuthTag()]);
  return (_pesado = arquivo("pesado-5m.json", JSON.stringify({ ...o, iv: iv.toString("base64"), dados: cif.toString("base64") })));
}
// Marca quando a derivação termina, para esperar a resposta tardia sem adivinhar o tempo.
const vigiarDerivacao = (pagina) => pagina.evaluate(() => {
  const o = Backup.importarCifrado; window.__fim = false;
  Backup.importarCifrado = (...a) => { const p = o.apply(Backup, a); p.then(() => { window.__fim = true; }, () => { window.__fim = true; }); return p; };
});
const esperarDerivacao = async (pagina) => { await pagina.waitForFunction(() => window.__fim === true, null, { timeout: 90000 }); await new Promise((r) => setTimeout(r, 300)); };

test("cancelar (clique e Esc) logo depois de Abrir, com a derivação no máximo de voltas: a resposta tardia é descartada, não aparece confirmação e o banco não muda", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", itens(["original"]));
  try {
    const pesado = arquivoPesado();
    for (const como of ["clique", "Esc"]) {
      await vigiarDerivacao(pagina);
      await pagina.setInputFiles("#arquivo-backup", pesado);
      await pagina.waitForSelector("#bloco-abrir:not([hidden])");
      await pagina.fill("#senha-abrir", SENHA);
      await pagina.click("#btn-abrir-senha");
      if (como === "clique") await pagina.click("#btn-cancelar-senha"); else await pagina.keyboard.press("Escape");
      await esperarDerivacao(pagina);
      assert.equal(await pagina.locator("#confirmar-restauro").count(), 0, como + ": a confirmação não pode aparecer");
      assert.equal(await pagina.isVisible("#bloco-abrir"), false, como);
      assert.match(await pagina.textContent("#status"), /cancelada\. Nada foi alterado/, como);
      assert.equal(await pagina.evaluate(() => document.activeElement.id), "btn-restaurar", como);
      assert.deepEqual((await noBanco(pagina)).map((i) => i.texto), ["original"], como);
    }
    assert.equal(await pagina.isDisabled("#btn-abrir-senha"), false, "o botão volta a funcionar depois de cancelar");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("senha errada que chega tarde (depois de cancelar ou de escolher outro arquivo): não mostra erro, não rouba o foco e não grava", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["original"]));
  try {
    const pesado = arquivoPesado();
    // 1) errada e cancelada
    await vigiarDerivacao(pagina);
    await pagina.setInputFiles("#arquivo-backup", pesado);
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    await pagina.fill("#senha-abrir", "errada de propósito"); await pagina.click("#btn-abrir-senha");
    await pagina.click("#btn-cancelar-senha");
    await esperarDerivacao(pagina);
    assert.equal(await pagina.textContent("#abrir-erro"), "");
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "btn-restaurar");
    assert.match(await pagina.textContent("#status"), /cancelada/);
    // 2) errada e trocada por outro arquivo cifrado: o erro do arquivo velho não vale para o novo
    const outro = await arquivoCifrado(pagina, "outro-cifrado.json", itens(["outro"]));
    await pagina.evaluate(async (l) => { await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l })); }, itens(["original"]));
    await vigiarDerivacao(pagina);
    await pagina.setInputFiles("#arquivo-backup", pesado);
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    await pagina.fill("#senha-abrir", "errada de propósito"); await pagina.click("#btn-abrir-senha");
    await pagina.setInputFiles("#arquivo-backup", outro);
    await pagina.waitForFunction(() => document.activeElement.id === "senha-abrir" && !document.getElementById("bloco-abrir").hidden);
    await esperarDerivacao(pagina);
    assert.equal(await pagina.textContent("#abrir-erro"), "", "erro tardio não aparece");
    assert.equal(await pagina.getAttribute("#senha-abrir", "aria-invalid"), "false");
    assert.equal(await pagina.inputValue("#senha-abrir"), "");
    assert.equal(await pagina.isDisabled("#btn-abrir-senha"), false);
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto), ["original"]);
  } finally { await contexto.close(); }
});

test("restaurar outro arquivo durante a derivação: vale o arquivo novo, a resposta do velho não troca a confirmação", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["original"]));
  try {
    await vigiarDerivacao(pagina);
    await pagina.setInputFiles("#arquivo-backup", arquivoPesado());
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    await pagina.fill("#senha-abrir", SENHA); await pagina.click("#btn-abrir-senha");
    await pagina.setInputFiles("#arquivo-backup", path.join(FIXTURES, "copia-0.6.1.json"));
    await pagina.waitForSelector("#confirmar-restauro");
    await esperarDerivacao(pagina);
    assert.match(await pagina.textContent("#confirmar-restauro p"), /traz 2 itens, criado em 24\/12\/2026/, "continua a confirmação do arquivo novo");
    assert.equal(await pagina.locator("#confirmar-restauro").count(), 1);
    assert.equal(await pagina.isVisible("#bloco-abrir"), false);
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto), ["original"]);
  } finally { await contexto.close(); }
});

test("enquanto abre: aparece \"Abrindo…\" no aviso falado (status, aria-live) e some quando termina; senha errada deixa só o erro do campo", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["original"]));
  try {
    assert.equal(await pagina.getAttribute("#status", "aria-live"), "polite");
    await vigiarDerivacao(pagina);
    await pagina.setInputFiles("#arquivo-backup", arquivoPesado());
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    await pagina.fill("#senha-abrir", "errada de propósito"); await pagina.click("#btn-abrir-senha");
    assert.equal(await pagina.textContent("#status"), "Abrindo…");
    assert.equal(await pagina.getAttribute("#status", "role"), "status");
    assert.equal(await pagina.isDisabled("#btn-abrir-senha"), true);
    await pagina.waitForFunction(() => document.getElementById("abrir-erro").textContent !== "", null, { timeout: 90000 });
    assert.equal(await pagina.textContent("#status"), "", "o aviso de progresso sai");
    assert.equal(await pagina.isDisabled("#btn-abrir-senha"), false);
  } finally { await contexto.close(); }
});

test("Enter em Senha ou em Repita a senha exporta (e com senha ruim mostra o erro junto do campo)", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["um"]));
  try {
    await pagina.click("#btn-senha");
    for (const campo of ["#senha-1", "#senha-2"]) {
      await pagina.fill("#senha-1", SENHA); await pagina.fill("#senha-2", SENHA);
      const [dl] = await Promise.all([pagina.waitForEvent("download"), pagina.press(campo, "Enter")]);
      assert.match(dl.suggestedFilename(), /-com-senha\.json$/, campo);
      assert.equal(JSON.parse(abrirDeFora(readFileSync(await dl.path(), "utf8"), SENHA)).dados.itens[0].texto, "um");
      await pagina.click("#btn-senha");
    }
    await pagina.fill("#senha-1", "123"); await pagina.press("#senha-1", "Enter");
    assert.notEqual(await pagina.textContent("#senha-erro"), "");
    assert.equal(await pagina.getAttribute("#senha-1", "aria-invalid"), "true");
  } finally { await contexto.close(); }
});

test("o botão Exportar fica desabilitado enquanto a chave é derivada e volta depois", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["um"]));
  try {
    await pagina.click("#btn-senha");
    await pagina.fill("#senha-1", SENHA); await pagina.fill("#senha-2", SENHA);
    const [dl, durante] = await Promise.all([pagina.waitForEvent("download"), pagina.evaluate(() => { document.getElementById("btn-exportar").click(); return document.getElementById("btn-exportar").disabled; })]);
    assert.equal(durante, true, "desabilitado logo depois do clique");
    assert.ok(dl);
    await pagina.waitForFunction(() => !document.getElementById("btn-exportar").disabled);
  } finally { await contexto.close(); }
});

test("a senha não vai para o endereço (hash, search) nem para o console, ao salvar e ao abrir", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["um"]));
  try {
    const todos = [];
    pagina.on("console", (m) => todos.push(m.text()));
    pagina.on("pageerror", (e) => todos.push(e.message));
    const antes = await pagina.evaluate(() => [location.hash, location.search, history.length]);
    const { texto } = await exportar(pagina);
    const cif = arquivo("endereco.json", texto);
    await pagina.setInputFiles("#arquivo-backup", cif);
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    await pagina.fill("#senha-abrir", "errada de propósito"); await pagina.click("#btn-abrir-senha");
    await pagina.waitForFunction(() => document.getElementById("abrir-erro").textContent !== "");
    await pagina.fill("#senha-abrir", SENHA); await pagina.click("#btn-abrir-senha");
    await pagina.waitForSelector("#confirmar-restauro");
    const depois = await pagina.evaluate(() => [location.hash, location.search, history.length]);
    assert.deepEqual(depois, antes, "hash, search e histórico iguais");
    assert.ok(!pagina.url().includes("senha") && !decodeURIComponent(pagina.url()).includes(SENHA) && !decodeURIComponent(pagina.url()).includes("errada"), pagina.url());
    assert.equal(todos.filter((x) => x.includes(SENHA) || x.includes("errada de propósito")).length, 0, JSON.stringify(todos));
  } finally { await contexto.close(); }
});

test("acessibilidade dos campos de senha: aria-required, aria-invalid começa em false, dica e erro ligados por aria-describedby", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["um"]));
  try {
    await pagina.click("#btn-senha");
    const ligacao = (id) => pagina.evaluate((i) => {
      const e = document.getElementById(i);
      return { req: e.getAttribute("aria-required"), inv: e.getAttribute("aria-invalid"), alvos: e.getAttribute("aria-describedby").split(" ").map((x) => { const a = document.getElementById(x); return a ? [a.className, a.getAttribute("role")] : null; }) };
    }, id);
    for (const id of ["senha-1", "senha-2"]) assert.deepEqual(await ligacao(id), { req: "true", inv: "false", alvos: [["dica", null], ["erro", "alert"]] }, id);
    assert.match(await pagina.evaluate(() => document.getElementById("senha-dica").textContent), /Mínimo de 8 caracteres/);
    await pagina.setInputFiles("#arquivo-backup", await arquivoCifrado(pagina));
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    assert.deepEqual(await ligacao("senha-abrir"), { req: "true", inv: "false", alvos: [["dica", null], ["erro", "alert"]] });
    await pagina.fill("#senha-abrir", "errada de propósito"); await pagina.click("#btn-abrir-senha");
    await pagina.waitForFunction(() => document.getElementById("abrir-erro").textContent !== "");
    assert.equal((await ligacao("senha-abrir")).inv, "true");
    await pagina.fill("#senha-abrir", "x");
    assert.equal((await ligacao("senha-abrir")).inv, "false");
  } finally { await contexto.close(); }
});

test("ao ligar a senha com a tela baixa (teclado aberto): os dois campos ficam visíveis, acima da barra fixa", async () => {
  const { contexto, pagina } = await abrir({ nome: "baixa", largura: 390, altura: 300 }, "claro", MUITOS);
  try {
    await pagina.evaluate(() => { document.getElementById("btn-senha").scrollIntoView({ block: "end" }); document.getElementById("btn-senha").click(); });
    for (const id of ["#senha-1", "#senha-2"]) {
      const v = await visivelNaTela(pagina, id);
      assert.ok(v.ok, id + " fora da vista: " + JSON.stringify(v));
    }
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "senha-1");
  } finally { await contexto.close(); }
});

test("regra da senha na tela: 7 caracteres visíveis com espaços não valem; 8 valem", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["um"]));
  try {
    await pagina.click("#btn-senha");
    let baixou = 0; pagina.on("download", () => { baixou++; });
    await pagina.fill("#senha-1", "a b c d e f g"); await pagina.fill("#senha-2", "a b c d e f g"); await pagina.click("#btn-exportar");
    assert.notEqual(await pagina.textContent("#senha-erro"), "");
    await new Promise((r) => setTimeout(r, 200));
    assert.equal(baixou, 0);
    await pagina.fill("#senha-1", "a b c d e f g h"); await pagina.fill("#senha-2", "a b c d e f g h");
    const [dl] = await Promise.all([pagina.waitForEvent("download"), pagina.click("#btn-exportar")]);
    assert.ok(dl);
  } finally { await contexto.close(); }
});

// ---- 0.7.2: achados do reataque da 0.7.1 ----
const ativo = (pagina) => pagina.evaluate(() => document.activeElement.id || document.activeElement.tagName);
async function abrirPesadoComSenha(pagina) {
  await vigiarDerivacao(pagina);
  await pagina.setInputFiles("#arquivo-backup", arquivoPesado());
  await pagina.waitForSelector("#bloco-abrir:not([hidden])");
  await pagina.fill("#senha-abrir", SENHA);
}

test("Esc cancela depois de Abrir por clique, Enter ou Espaço no botão (foco não cai no body) e com o foco solto no body", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["original"]));
  try {
    for (const como of ["clique", "Enter", "Espaço", "foco solto"]) {
      await abrirPesadoComSenha(pagina);
      if (como === "clique" || como === "foco solto") await pagina.click("#btn-abrir-senha");
      else { await pagina.focus("#btn-abrir-senha"); await pagina.keyboard.press(como === "Enter" ? "Enter" : "Space"); }
      if (como === "foco solto") await pagina.evaluate(() => document.activeElement.blur());
      else assert.notEqual(await ativo(pagina), "BODY", como + ": o foco não pode cair no body");
      await pagina.keyboard.press("Escape");
      await esperarDerivacao(pagina);
      assert.equal(await pagina.isVisible("#bloco-abrir"), false, como);
      assert.equal(await pagina.locator("#confirmar-restauro").count(), 0, como);
      assert.match(await pagina.textContent("#status"), /cancelada\. Nada foi alterado/, como);
      assert.equal(await ativo(pagina), "btn-restaurar", como);
      assert.deepEqual((await noBanco(pagina)).map((i) => i.texto), ["original"], como);
    }
  } finally { await contexto.close(); }
});

test("Exportar com senha: depois do clique ou do Enter no botão o foco não vai para o body, e o Enter duplo exporta uma vez só", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["um"]));
  try {
    await pagina.click("#btn-senha");
    await pagina.fill("#senha-1", SENHA); await pagina.fill("#senha-2", SENHA);
    let baixou = 0; pagina.on("download", () => { baixou++; });
    await pagina.focus("#btn-exportar");
    await pagina.keyboard.press("Enter"); await pagina.keyboard.press("Enter");
    assert.notEqual(await ativo(pagina), "BODY", "o foco não pode cair no body durante a derivação");
    await pagina.waitForEvent("download");
    await pagina.waitForFunction(() => !document.getElementById("btn-exportar").disabled);
    await new Promise((r) => setTimeout(r, 500));
    assert.equal(baixou, 1, "um arquivo só");
  } finally { await contexto.close(); }
});

test("Enter em Mostrar senha ou em Cancelar não abre o backup", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["original"]));
  try {
    await pagina.setInputFiles("#arquivo-backup", await arquivoCifrado(pagina, "enter-ver.json"));
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    await pagina.fill("#senha-abrir", SENHA);
    await pagina.focus("#bloco-abrir [data-ver]"); await pagina.keyboard.press("Enter");
    await new Promise((r) => setTimeout(r, 1500));
    assert.equal(await pagina.getAttribute("#bloco-abrir [data-ver]", "aria-pressed"), "true");
    assert.equal(await pagina.locator("#confirmar-restauro").count(), 0, "não abriu");
    assert.equal(await pagina.isDisabled("#btn-abrir-senha"), false);
    await pagina.focus("#btn-cancelar-senha"); await pagina.keyboard.press("Enter");
    assert.equal(await pagina.isVisible("#bloco-abrir"), false, "Enter no Cancelar cancela");
    assert.equal(await pagina.locator("#confirmar-restauro").count(), 0);
  } finally { await contexto.close(); }
});

test("restaurar: a leitura lenta de um arquivo antigo não sobrepõe o arquivo escolhido depois", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["original"]));
  try {
    const antigo = arquivo("antigo-lento.json", JSON.stringify({ app: PREFIXO, formato: 1, dados: { itens: itens(["ANTIGO 1", "ANTIGO 2", "ANTIGO 3"]) } }));
    const novo = arquivo("novo-rapido.json", JSON.stringify({ app: PREFIXO, formato: 1, dados: { itens: itens(["NOVO"]) } }));
    await pagina.evaluate(() => { const o = FileReader.prototype.readAsText; FileReader.prototype.readAsText = function (f) { const eu = this; setTimeout(() => o.call(eu, f), f.name === "antigo-lento.json" ? 1500 : 0); }; });
    await pagina.setInputFiles("#arquivo-backup", antigo);
    await pagina.setInputFiles("#arquivo-backup", novo);
    await pagina.waitForSelector("#confirmar-restauro");
    await new Promise((r) => setTimeout(r, 2500));
    assert.match(await pagina.textContent("#confirmar-restauro p"), /traz 1 item\b/, "vale o arquivo novo");
    assert.equal(await pagina.locator("#confirmar-restauro").count(), 1);
  } finally { await contexto.close(); }
});

test("restaurar: a leitura lenta de um arquivo antigo não derruba o pedido de senha nem a mensagem do arquivo escolhido depois", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["original"]));
  try {
    const antigo = arquivo("antigo-lento.json", JSON.stringify({ app: PREFIXO, formato: 1, dados: { itens: itens(["ANTIGO"]) } }));
    const cifrado = await arquivoCifrado(pagina, "novo-cifrado.json");
    await pagina.evaluate(() => { const o = FileReader.prototype.readAsText; FileReader.prototype.readAsText = function (f) { const eu = this; setTimeout(() => o.call(eu, f), f.name === "antigo-lento.json" ? 1500 : 0); }; });
    await pagina.setInputFiles("#arquivo-backup", antigo);
    await pagina.setInputFiles("#arquivo-backup", cifrado);
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    await new Promise((r) => setTimeout(r, 2500));
    assert.equal(await pagina.isVisible("#bloco-abrir"), true, "o bloco de senha do arquivo novo continua");
    assert.equal(await pagina.locator("#confirmar-restauro").count(), 0, "o arquivo antigo não abre confirmação");
  } finally { await contexto.close(); }
});

test("abrir com a derivação rejeitada: o botão volta, \"Abrindo…\" sai e o erro vem do catálogo", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["original"]));
  try {
    await pagina.setInputFiles("#arquivo-backup", await arquivoCifrado(pagina, "rejeita.json"));
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    const antes = (await noBanco(pagina)).map((i) => i.texto);
    await pagina.evaluate(() => { Backup.importarCifrado = () => Promise.reject(new Error("falha interna")); });
    await pagina.fill("#senha-abrir", SENHA); await pagina.click("#btn-abrir-senha");
    await pagina.waitForFunction(() => document.getElementById("status").textContent !== "Abrindo…");
    assert.equal(await pagina.isDisabled("#btn-abrir-senha"), false);
    assert.equal(await pagina.textContent("#status"), "Não foi possível restaurar. Nada foi alterado.");
    assert.equal(await pagina.getAttribute("#status", "role"), "alert");
    assert.deepEqual((await noBanco(pagina)).map((i) => i.texto), antes);
  } finally { await contexto.close(); }
});

// As duas derivações são trocadas por promessas que o teste solta na hora que quer (sem depender de tempo).
const prender = (pagina) => pagina.evaluate(() => {
  const pendente = (resp) => { let solta; const p = new Promise((r) => { solta = () => r(resp); }); return [p, solta]; };
  const [pa, sa] = pendente({ ok: false, senhaErrada: true, erro: "x" }), [pe, se] = pendente("{}");
  Backup.importarCifrado = () => pa; Backup.exportarCifrado = () => pe;
  window.__soltarAbrir = sa; window.__soltarExportar = se;
});

test("#status compartilhado: exportar durante o abrir não apaga \"Abrindo…\", e o aviso sai só quando o abrir termina", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["original"]));
  try {
    await pagina.setInputFiles("#arquivo-backup", await arquivoCifrado(pagina, "status1.json"));
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    await prender(pagina);
    await pagina.fill("#senha-abrir", SENHA); await pagina.click("#btn-abrir-senha");
    await pagina.click("#btn-senha"); await pagina.fill("#senha-1", SENHA); await pagina.fill("#senha-2", SENHA);
    await pagina.click("#btn-exportar");
    assert.match(await pagina.textContent("#status"), /Protegendo…/);
    const baixou = pagina.waitForEvent("download");   // ouvinte ANTES de soltar
    await pagina.evaluate(() => window.__soltarExportar());
    await Promise.all([baixou, pagina.waitForFunction(() => !document.getElementById("btn-exportar").disabled)]);
    assert.match(await pagina.textContent("#status"), /Abrindo…/, "o abrir segue anunciado depois do exportar");
    await pagina.evaluate(() => window.__soltarAbrir());
    await pagina.waitForFunction(() => document.getElementById("abrir-erro").textContent !== "");
    assert.doesNotMatch(await pagina.textContent("#status"), /Abrindo/, "sai quando o abrir termina");
  } finally { await contexto.close(); }
});

test("#status compartilhado: o abrir que termina antes não apaga \"Protegendo…\" do exportar", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["original"]));
  try {
    await pagina.setInputFiles("#arquivo-backup", await arquivoCifrado(pagina, "status2.json"));
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    await prender(pagina);
    await pagina.click("#btn-senha"); await pagina.fill("#senha-1", SENHA); await pagina.fill("#senha-2", SENHA);
    await pagina.click("#btn-exportar");
    await pagina.fill("#senha-abrir", SENHA); await pagina.click("#btn-abrir-senha");
    assert.match(await pagina.textContent("#status"), /Abrindo…/);
    await pagina.evaluate(() => window.__soltarAbrir());
    await pagina.waitForFunction(() => document.getElementById("abrir-erro").textContent !== "");
    assert.match(await pagina.textContent("#status"), /Protegendo…/, "o exportar segue anunciado");
    await pagina.evaluate(() => window.__soltarExportar());
  } finally { await contexto.close(); }
});

test("restaurar: o erro de leitura tardio de um arquivo antigo não apaga nem troca a mensagem do arquivo escolhido depois", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", itens(["original"]));
  try {
    const antigo = arquivo("antigo-erro.json", "{}");
    const novo = arquivo("novo-ok.json", JSON.stringify({ app: PREFIXO, formato: 1, dados: { itens: itens(["NOVO"]) } }));
    await pagina.evaluate(() => { const o = FileReader.prototype.readAsText; FileReader.prototype.readAsText = function (f) { const eu = this; if (f.name === "antigo-erro.json") setTimeout(() => eu.onerror && eu.onerror(), 1500); else o.call(eu, f); }; });
    await pagina.setInputFiles("#arquivo-backup", antigo);
    await pagina.setInputFiles("#arquivo-backup", novo);
    await pagina.waitForSelector("#confirmar-restauro");
    await new Promise((r) => setTimeout(r, 2500));
    assert.equal(await pagina.textContent("#status"), "", "o erro do arquivo antigo não aparece");
    assert.equal(await pagina.locator("#confirmar-restauro").count(), 1);
  } finally { await contexto.close(); }
});
