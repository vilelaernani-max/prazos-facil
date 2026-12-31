// 0.12.0 (docs/spec/0.12.0.md): último backup, lembrete e "Conferir um backup" no Chromium de verdade.
// Prova principal: conferir NUNCA grava (foto do armazenamento igual antes e depois, byte a byte), com arquivo válido, antigo, corrompido, cifrado (senha certa e errada), de formato futuro, de outro app e gigante.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import nodeCrypto from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createRequire } from "node:module";
import { servir, abrirNavegador, TELAS, ADMITE_SEM_SELO } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const PREFIXO = /PREFIXO_APP = "([^"]+)"/.exec(readFileSync(path.resolve(AQUI, "../../src/versao.js"), "utf8"))[1];
const SAIDA = path.resolve(AQUI, "../../test-results");
mkdirSync(SAIDA, { recursive: true });
const fixture = (nome) => readFileSync(path.resolve(AQUI, "../fixtures", nome), "utf8");
const UB = PREFIXO + ":backup:ultimo", LB = PREFIXO + ":backup:lembrete";
const DIA = 864e5;

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const EMAIL_LONGO = "nome.sobrenome.muito.comprido@" + "x".repeat(88) + ".com.br";
const itens = (textos) => textos.map((texto, i) => ({ id: "s" + String(i + 1).padStart(3, "0"), texto, criadoEm: 1700000000000 + i, atualizadoEm: 1700000000000 + i }));
const MUITOS = itens(["Primeiro", EMAIL_LONGO, ...Array.from({ length: 10 }, (_, i) => "Item " + (i + 1))]);   // 12 itens

async function abrir(tela, tema = "claro", lista, { semSw = false, antes, inicio = false, admiteSemSelo = false } = {}) {
  const contexto = await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, deviceScaleFactor: 1, acceptDownloads: true, serviceWorkers: semSw ? "block" : "allow" });
  const pagina = await contexto.newPage();
  if (admiteSemSelo) await pagina.addInitScript(ADMITE_SEM_SELO);
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  await pagina.goto(site.url + (inicio ? "" : "#/backup"));   // o backup mora na tela Backup (#/backup) do Prazos Fácil; o lembrete só aparece no Início (`inicio: true`, leva T-7)
  await pagina.waitForSelector('html[data-pronto="1"]');
  if (!inicio) await pagina.waitForSelector("#sec-backup:not([hidden])");
  if (tema === "escuro") await pagina.evaluate(() => Tema.escolher("escuro"));
  if (lista) await pagina.evaluate(async (l) => { await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l })); document.dispatchEvent(new CustomEvent("dados-mudaram")); await new Promise((r) => setTimeout(r, 50)); }, lista);
  if (antes) { await pagina.evaluate(antes); await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]'); }
  return { contexto, pagina, problemas };
}
// Foto do armazenamento: localStorage, sessionStorage, nomes dos bancos e todos os itens do IndexedDB.
const foto = (pagina) => pagina.evaluate(async () => JSON.stringify({
  ls: Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]),
  ss: Object.keys(sessionStorage).sort().map((k) => [k, sessionStorage.getItem(k)]),
  bancos: (await indexedDB.databases()).map((d) => d.name + ":" + d.version).sort(),
  itens: await Armazenamento.listarItens()
}));
const escolher = async (pagina, nome, conteudo) => {
  const [fc] = await Promise.all([pagina.waitForEvent("filechooser"), pagina.click("#btn-conferir")]);
  const buffer = Buffer.isBuffer(conteudo) ? conteudo : Buffer.from(conteudo);
  if (buffer.length > 40 * 1024 * 1024) { const c = path.join(SAIDA, "arquivo-gigante.json"); writeFileSync(c, buffer); await fc.setFiles(c); }   // o Playwright não aceita buffer acima de 50 MB
  else await fc.setFiles({ name: nome, mimeType: "application/json", buffer });
};
const resultado = async (pagina) => { await pagina.waitForSelector("#resultado-conferir", { timeout: 15000 }).catch(async (e) => { throw new Error(e.message + " | tela: " + JSON.stringify(await pagina.evaluate(() => ({ aviso: document.getElementById("backup-estado")?.innerText, acoes: document.getElementById("acoes-backup")?.innerText.slice(-300), scripts: [...document.scripts].map((x) => x.src.split("/").pop()) })).catch(() => "sem pagina"))); }); return pagina.evaluate(() => { const r = document.getElementById("resultado-conferir"); return { texto: r.innerText, classe: r.className, papel: r.getAttribute("role"), linhas: [...r.querySelectorAll("p")].map((p) => p.textContent) }; }); };
const sem = (texto, ...partes) => partes.forEach((p) => assert.ok(!texto.includes(p), "não devia dizer: " + p));
// O resultado começa à vista e, se cabe no espaço livre (tela menos a barra fixa), termina à vista também.
const visivel = (pagina, seletor) => pagina.evaluate((s) => { const e = document.querySelector(s), r = e.getBoundingClientRect(), livre = innerHeight - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingBottom) || 0); return { comeca: e.checkVisibility() && r.top >= -0.5 && r.top < innerHeight, cabe: r.height <= livre, termina: r.bottom <= innerHeight + 0.5, top: r.top, bottom: r.bottom, h: innerHeight, livre }; }, seletor);

// segunda implementação para cifrar de fora (só node:crypto), com as voltas à escolha
const aad = (o) => Buffer.from(JSON.stringify([o.app, o.formato, o.cifrado, o.versaoApp, o.kdf, o.iter, o.sal]), "utf8");
function cifrarDeFora(claro, senha, iter = 100000) {
  const o = { app: PREFIXO, formato: 1, cifrado: 1, versaoApp: "0.12.0", kdf: "PBKDF2-SHA256", iter, sal: nodeCrypto.randomBytes(16).toString("base64") };
  const iv = nodeCrypto.randomBytes(12);
  const chave = nodeCrypto.pbkdf2Sync(Buffer.from(senha.normalize("NFC")), Buffer.from(o.sal, "base64"), o.iter, 32, "sha256");
  const c = nodeCrypto.createCipheriv("aes-256-gcm", chave, iv); c.setAAD(aad(o));
  const cif = Buffer.concat([c.update(claro, "utf8"), c.final(), c.getAuthTag()]);
  return JSON.stringify({ ...o, iv: iv.toString("base64"), dados: cif.toString("base64") });
}
const SENHA = "frase longa de teste";
// 3 itens, com selo. A cópia é da 0.12.0 do molde; aqui ela leva a versão deste app (0.1.0) e o selo refeito, senão a conferência a trataria como "backup de versão mais nova".
const VERSAO_DO_APP = /VERSAO = "([^"]+)"/.exec(readFileSync(path.resolve(AQUI, "../../src/versao.js"), "utf8"))[1];
const VALIDO = (() => { const Backup = createRequire(import.meta.url)("../../src/backup.js"); const o = JSON.parse(fixture("copia-0.12.0.json")); o.versaoApp = VERSAO_DO_APP; o.selo = Backup.selo(o); return JSON.stringify(o); })();
const ANTIGO = (() => { const o = JSON.parse(fixture("copia-0.6.1.json")); o.versaoApp = "0.0.6"; return JSON.stringify(o); })();    // 2 itens, sem selo; a cópia do molde (0.6.1) vale como "de antes do selo": o Prazos Fácil grava selo desde a 0.1.0
const mexer = (texto, f) => { const o = JSON.parse(texto); f(o); return JSON.stringify(o); };

// ---------- último backup ----------
test("CA-1 e CA-2: 'Nenhum backup registrado neste aparelho.' e só o arquivo entregue conta: abrir a tela, tocar nos botões, senha ruim e senha errada não gravam; exportar grava e a tela diz 'hoje'", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", MUITOS);
  try {
    assert.equal(await pagina.textContent("#ultimo-backup"), "Nenhum backup registrado neste aparelho.");
    assert.equal(await pagina.evaluate((k) => localStorage.getItem(k), UB), null, "abrir a tela não grava");
    await pagina.click("#btn-senha"); await pagina.fill("#senha-1", "123"); await pagina.fill("#senha-2", "123"); await pagina.click("#btn-exportar");
    await pagina.fill("#senha-1", "senha boa de teste"); await pagina.fill("#senha-2", "senha diferente"); await pagina.click("#btn-exportar");
    assert.equal(await pagina.evaluate((k) => localStorage.getItem(k), UB), null, "exportar que o app recusou não grava");
    await pagina.click("#btn-senha");   // desliga
    const antes = await pagina.evaluate(() => Date.now());   // relógio-livre: o instante é medido no relógio da própria página, que é o que o app usa
    const [dl] = await Promise.all([pagina.waitForEvent("download"), pagina.click("#btn-exportar")]);
    assert.ok((await dl.path()), "o arquivo foi entregue");
    await pagina.waitForFunction(() => document.getElementById("ultimo-backup").textContent !== "Nenhum backup registrado neste aparelho.");
    assert.equal(await pagina.textContent("#ultimo-backup"), "Último backup: hoje.");
    const gravado = Number(await pagina.evaluate((k) => localStorage.getItem(k), UB));
    assert.ok(gravado >= antes && gravado <= antes + 20000, "o instante é o de agora (ms): " + (gravado - antes));
    await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]');
    assert.equal(await pagina.textContent("#ultimo-backup"), "Último backup: hoje.", "depois de recarregar continua");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-1: restaurar um arquivo e conferir um arquivo não contam como backup feito", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", MUITOS);
  try {
    await escolher(pagina, "c.json", VALIDO); await resultado(pagina);
    await pagina.setInputFiles("#arquivo-backup", { name: "r.json", mimeType: "application/json", buffer: Buffer.from(VALIDO) });
    await pagina.waitForSelector("#confirmar-restauro"); await pagina.click("#btn-substituir");
    await pagina.waitForFunction(() => /restaurado/.test(document.getElementById("status").textContent));
    assert.equal(await pagina.evaluate((k) => localStorage.getItem(k), UB), null);
    assert.equal(await pagina.textContent("#ultimo-backup"), "Nenhum backup registrado neste aparelho.");
  } finally { await contexto.close(); }
});

test("CA-1: dias de calendário na tela: hoje, ontem, há 3 dias, há 400 dias; valor lixo ou no futuro vale como nunca", async () => {
  const casos = [["0", "Último backup: hoje."], ["1", "Último backup: ontem."], ["3", "Último backup: há 3 dias."], ["400", "Último backup: há 400 dias."]];
  for (const [dias, frase] of casos) {
    const { contexto, pagina } = await abrir(TELAS[1], "claro", null, { antes: `localStorage.setItem(${JSON.stringify(UB)}, String(Date.now() - ${dias} * 864e5))` });   // relógio-livre: o instante é medido no relógio da própria página, que é o que o app usa
    try { assert.equal(await pagina.textContent("#ultimo-backup"), frase, dias); } finally { await contexto.close(); }
  }
  for (const ruim of ["lixo", "", "-5", "0", "9999999999999999"]) {
    const { contexto, pagina } = await abrir(TELAS[1], "claro", null, { antes: `localStorage.setItem(${JSON.stringify(UB)}, ${JSON.stringify(ruim)})` });
    try { assert.equal(await pagina.textContent("#ultimo-backup"), "Nenhum backup registrado neste aparelho.", ruim); } finally { await contexto.close(); }
  }
});

// ---------- lembrete ----------
const LEMBRETE = "section[aria-labelledby=faixa-t-backup]";   // a faixa do lembrete (a da demonstração também usa .faixa-avisos)
const faixa = (pagina) => pagina.evaluate((sel) => { const s = document.querySelector(sel); return s && !s.hidden && s.checkVisibility() ? s.innerText : null; }, LEMBRETE);
test("CA-4: o lembrete só aparece com 7 dias ou mais (ou nunca, com dados); dispensar some e só volta 7 dias depois; backup novo tira na hora", async () => {
  const pronto = (pagina) => pagina.waitForFunction(() => document.getElementById("ultimo-backup").textContent !== "");   // o texto existe também com a seção escondida
  const com = async (init, lista, quando) => {
    const r = await abrir(TELAS[1], "claro", lista, { antes: init, inicio: true });
    await pronto(r.pagina); await r.pagina.waitForTimeout(300);
    return r;
  };
  const semear = (u, d) => `${u === null ? "" : `localStorage.setItem(${JSON.stringify(UB)}, String(Date.now() - ${u} * 864e5));`} ${d === null ? "" : `localStorage.setItem(${JSON.stringify(LB)}, String(Date.now() - ${d} * 864e5));`}`;   // relógio-livre: o instante é medido no relógio da própria página, que é o que o app usa
  for (const [u, d, lista, esperado, nome] of [
    [6, null, MUITOS, false, "6 dias: ainda não"], [7, null, MUITOS, true, "7 dias"], [30, null, MUITOS, true, "30 dias"], [null, null, MUITOS, true, "nunca, com dados"], [null, null, null, false, "nunca, sem dados"], [30, null, null, false, "30 dias, aparelho sem nenhum item"],
    [30, 6, MUITOS, false, "dispensado há 6 dias"], [30, 7, MUITOS, true, "dispensado há 7 dias: volta"], [0, null, MUITOS, false, "backup de hoje"]
  ]) {
    const { contexto, pagina } = await com(semear(u, d), lista);
    try {
      const f = await faixa(pagina);
      assert.equal(f !== null, esperado, nome + ": " + f);
      if (esperado) {
        assert.match(f, /Faça um backup: seus dados estão só neste aparelho\./);
        assert.match(f, u === null ? /Nenhum backup registrado neste aparelho\./ : new RegExp("Último backup: há " + u + " dias\\."));
      }
    } finally { await contexto.close(); }
  }
  // dispensar
  const { contexto, pagina, problemas } = await com(semear(30, null), MUITOS);
  try {
    assert.ok(await faixa(pagina));
    assert.deepEqual(await pagina.$$eval("section[aria-labelledby=faixa-t-backup] .acoes > *", (l) => l.map((e) => e.textContent)), ["Dispensar", "Fazer backup agora"], "o lembrete se dispensa ou leva ao backup");
    await pagina.click("section[aria-labelledby=faixa-t-backup] [data-acao=visto]");
    await pagina.waitForFunction(() => document.querySelector("section[aria-labelledby=faixa-t-backup]").hidden);
    const gravado = Number(await pagina.evaluate((k) => localStorage.getItem(k), LB));
    assert.ok(Math.abs(gravado - await pagina.evaluate(() => Date.now())) < 20000, "dispensa gravada com o instante de agora");   // relógio-livre: o instante é medido no relógio da própria página, que é o que o app usa
    await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]'); await pagina.waitForTimeout(300);
    assert.equal(await faixa(pagina), null, "recarregar não traz de volta");
    // um backup novo tira o lembrete mesmo sem dispensar
    await pagina.evaluate(([l]) => localStorage.removeItem(l), [LB]);
    await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]'); await pagina.waitForTimeout(300);
    assert.ok(await faixa(pagina), "sem a dispensa, volta");
    await pagina.evaluate(() => { location.hash = "#/backup"; }); await pagina.waitForSelector("#sec-backup:not([hidden])");
    await Promise.all([pagina.waitForEvent("download"), pagina.click("#btn-exportar")]);
    await pagina.waitForFunction(() => document.querySelector("section[aria-labelledby=faixa-t-backup]").hidden);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

for (const tela of TELAS.filter((x) => ["celular-320", "celular-390", "desktop-1280"].includes(x.nome))) for (const tema of ["claro", "escuro"]) {
  test(`[${tela.nome}/${tema}] CA-17: o lembrete cabe, o botão tem 44 px, sem rolagem lateral e sem erro de console`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, tema, MUITOS, { inicio: true, antes: `localStorage.setItem(${JSON.stringify(UB)}, String(Date.now() - 40 * 864e5))` });   // relógio-livre: o instante é medido no relógio da própria página, que é o que o app usa
    try {
      await pagina.waitForFunction(() => { const s = document.querySelector("section[aria-labelledby=faixa-t-backup]"); return s && !s.hidden; });
      const b = await pagina.$eval("section[aria-labelledby=faixa-t-backup] [data-acao=visto]", (e) => e.getBoundingClientRect().height);
      assert.ok(b >= 44, "o botão tem " + b);
      const m = await medirLayout(pagina);
      assert.deepEqual([m.sw <= m.w, m.fora, m.estoura], [true, [], []], JSON.stringify(m));
      await pagina.screenshot({ path: path.join(SAIDA, `conferir-lembrete-${tela.nome}-${tema}.png`) });
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

// ---------- conferir ----------
test("CA-14 e CA-15: a peça é sob demanda: nada de conferir nem de restaurar baixa na abertura, tocar em Conferir baixa os três arquivos, e Restaurar baixa os mesmos três (confere o selo)", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", MUITOS, { semSw: true });
  try {
    const nomes = () => pagina.evaluate(() => performance.getEntriesByType("resource").map((e) => new URL(e.name).pathname));
    const na_abertura = await nomes();
    for (const f of ["/src/backup-conferir.js", "/src/restauro.js", "/src/idiomas/sob-demanda/conferir.js"]) assert.ok(!na_abertura.includes(f), "baixou na abertura: " + f);
    assert.ok(na_abertura.includes("/src/backup.js"), "o que é da abertura baixou");
    assert.deepEqual(await pagina.evaluate(() => [typeof BackupConferir, typeof Restauro]), ["undefined", "undefined"]);
    await escolher(pagina, "c.json", VALIDO); await resultado(pagina);
    const depois = await nomes();
    for (const f of ["/src/backup-conferir.js", "/src/restauro.js", "/src/idiomas/sob-demanda/conferir.js"]) assert.equal(depois.filter((x) => x === f).length, 1, "baixou uma vez: " + f);
    // Restaurar numa página nova baixa só o restauro
    const outra = await contexto.newPage();
    await outra.goto(site.url + "#/backup"); await outra.waitForSelector("#sec-backup:not([hidden])");
    const [fc] = await Promise.all([outra.waitForEvent("filechooser"), outra.click("#btn-restaurar")]);
    await fc.setFiles({ name: "r.json", mimeType: "application/json", buffer: Buffer.from(VALIDO) });
    await outra.waitForSelector("#confirmar-restauro");
    const n2 = await outra.evaluate(() => performance.getEntriesByType("resource").map((e) => new URL(e.name).pathname));
    assert.ok(["/src/restauro.js", "/src/backup-conferir.js", "/src/idiomas/sob-demanda/conferir.js"].every((f) => n2.includes(f)), "Restaurar baixa o restauro e a conferência do selo (leva T-7): " + n2.filter((x) => /restauro|conferir/.test(x)));
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-6, CA-7, CA-8 e CA-9: arquivo válido mostra data, versão, contagem e comparação com o aparelho; o antigo diz que não tem selo; nada é gravado", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", MUITOS, { admiteSemSelo: true });
  try {
    const antes = await foto(pagina);
    await escolher(pagina, "valido.json", VALIDO);
    let r = await resultado(pagina);
    assert.match(r.classe, /\bok\b/); assert.equal(r.papel, "status");
    assert.match(r.texto, /Backup conferido: o formato, o selo de integridade e cada item estão certos\./);
    assert.match(r.texto, /Feito em: 26\/12\/2026 às 09:30\./);
    assert.match(r.texto, /Versão do app que fez o backup: 0\.1\.1\./);
    assert.match(r.texto, /Itens: 3\b/); assert.match(r.texto, /Total no backup: 3 itens\./);
    assert.match(r.texto, /Neste aparelho agora há 12 itens; o backup tem 3 itens\. É só informação\./, "o aparelho tem 12");
    assert.match(r.texto, /Nada foi gravado nem restaurado\./);
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "resultado-conferir", "o foco vai ao resultado");
    assert.equal(await foto(pagina), antes, "o armazenamento é o mesmo");
    // igual ao aparelho
    await pagina.evaluate(async () => { await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: [1, 2, 3].map((i) => ({ id: "x" + i, texto: "x" + i, criadoEm: 1, atualizadoEm: 1 })) })); });
    const antes2 = await foto(pagina);
    await escolher(pagina, "valido.json", VALIDO); r = await resultado(pagina);
    assert.match(r.texto, /Neste aparelho agora há 3 itens: a mesma quantidade\./);
    // antigo, sem selo: conferido, e diz que não dá para saber
    await escolher(pagina, "antigo.json", ANTIGO); await pagina.waitForFunction(() => /0\.0\.6/.test(document.getElementById("resultado-conferir")?.innerText || ""));
    r = await resultado(pagina);
    assert.match(r.classe, /\bwarn\b/);
    assert.match(r.texto, /não tem selo de integridade[\s\S]*Não dá para saber se foi alterado depois/);
    assert.match(r.texto, /Itens: 2\b/);
    assert.equal(await foto(pagina), antes2, "o armazenamento é o mesmo depois dos dois");
    assert.equal(await pagina.$$eval("#resultado-conferir", (l) => l.length), 1, "um resultado só");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-6 e CA-10: arquivo corrompido, total falso, item inválido, outro app, formato futuro, não JSON e gigante: cada um com a sua frase, sem JSON na tela e sem gravar nada", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", MUITOS, { admiteSemSelo: true });
  try {
    const antes = await foto(pagina);
    const casos = [
      ["texto mexido", VALIDO.replace("Café com açúcar", "Café com açúcaX"), "resultado", /alterado depois de gerado ou está corrompido[\s\S]*Não use para restaurar/],
      ["selo mexido", mexer(VALIDO, (o) => { o.selo = "abcd1234"; }), "resultado", /selo de integridade não bate/],
      ["total falso", mexer(VALIDO, (o) => { o.totais.itens = 30; }), "resultado", /alterado depois de gerado ou está corrompido/],
      ["total falso com selo refeito", mexer(VALIDO, (o) => { o.totais.itens = 30; o.selo = Backup.selo(o); }), "resultado", /total declarado no arquivo não bate/],
      ["item inválido", mexer(ANTIGO, (o) => { o.dados.itens[0]["x".repeat(300)] = 1; }), "resultado", /item inválido: .{1,130}\. Não use para restaurar/],
      ["texto vazio no item", mexer(ANTIGO, (o) => { o.dados.itens[0].texto = ""; }), "resultado", /item inválido/],
      ["outro app", mexer(ANTIGO, (o) => { o.app = "outro-app"; }), "status", /Backup recusado: este backup é de outro app\./],
      ["formato futuro", mexer(ANTIGO, (o) => { o.formato = 2; }), "status", /Backup recusado: backup de uma versão mais nova do app\./],
      ["formato torto", mexer(ANTIGO, (o) => { o.formato = "um"; }), "status", /Backup recusado: formato de backup desconhecido\./],
      ["não é JSON", "isto não é um backup {", "status", /Backup recusado: arquivo não é um backup válido\./],
      ["JSON de outro tipo", "[1,2,3]", "status", /Backup recusado: arquivo não é um backup válido\./],
      ["sem dados", mexer(ANTIGO, (o) => { delete o.dados; }), "status", /Backup recusado: backup sem dados\./],
      ["chave proibida", ANTIGO.replace('"dados":{', '"dados":{"__proto__":{"a":1},'), "status", /Backup recusado: backup contém chaves proibidas\./],
      ["gigante", Buffer.alloc(50 * 1024 * 1024 + 1, 32), "status", /Backup recusado: arquivo grande demais\./]
    ];
    for (const [nome, conteudo, onde, regex] of casos) {
      await pagina.evaluate(() => { document.getElementById("status").textContent = ""; document.getElementById("resultado-conferir")?.remove(); });
      await escolher(pagina, "x.json", conteudo);
      if (onde === "resultado") {
        const r = await resultado(pagina);
        assert.match(r.classe, /\bbad\b/, nome); assert.equal(r.papel, "alert", nome); assert.match(r.texto, regex, nome);
        sem(r.texto, "{", "}", '"itens"', "Nada foi gravado nem restaurado", "Backup conferido");
      } else {
        await pagina.waitForFunction(() => document.getElementById("status").textContent !== "");
        const s = await pagina.textContent("#status");
        assert.match(s, regex, nome);
        assert.equal(await pagina.$$eval("#resultado-conferir", (l) => l.length), 0, nome + ": sem resultado de conferência");
        assert.equal(await pagina.getAttribute("#status", "role"), "alert", nome);
      }
      assert.equal(await foto(pagina), antes, nome + ": o armazenamento é o mesmo");
    }
    assert.deepEqual(problemas.filter((p) => !/Failed to load resource/.test(p)), []);
  } finally { await contexto.close(); }
});

test("CA-6, CA-7 e CA-11: com senha: certa mostra o resultado, errada fica junto do campo, Esc e Cancelar cancelam de verdade (5 milhões de voltas), e o armazenamento não muda", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", MUITOS);
  try {
    const antes = await foto(pagina);
    const cifrado = cifrarDeFora(VALIDO, SENHA);
    // certa
    await escolher(pagina, "cifrado.json", cifrado);
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "senha-abrir");
    await pagina.fill("#senha-abrir", "senha errada de propósito"); await pagina.click("#btn-abrir-senha");
    await pagina.waitForFunction(() => document.getElementById("abrir-erro").textContent !== "");
    assert.match(await pagina.textContent("#abrir-erro"), /senha errada ou arquivo alterado/);
    assert.equal(await pagina.getAttribute("#senha-abrir", "aria-invalid"), "true");
    assert.equal(await pagina.$$eval("#resultado-conferir", (l) => l.length), 0, "senha errada não mostra resultado");
    assert.equal(await foto(pagina), antes, "senha errada: nada mudou");
    await pagina.fill("#senha-abrir", SENHA); await pagina.click("#btn-abrir-senha");
    const r = await resultado(pagina);
    assert.match(r.texto, /Total no backup: 3 itens\./);
    assert.equal(await pagina.isVisible("#bloco-abrir"), false, "o bloco da senha fechou");
    assert.equal(await pagina.inputValue("#senha-abrir"), "", "a senha foi apagada");
    assert.equal(await foto(pagina), antes, "senha certa: nada mudou");
    // Esc durante a derivação
    const pesado = cifrarDeFora(VALIDO, SENHA, 5000000);
    for (const como of ["Escape", "Cancelar"]) {
      await escolher(pagina, "pesado.json", pesado);
      await pagina.waitForSelector("#bloco-abrir:not([hidden])");
      await pagina.fill("#senha-abrir", SENHA); await pagina.click("#btn-abrir-senha");
      await pagina.waitForFunction(() => /Abrindo/.test(document.getElementById("status").textContent));
      if (como === "Escape") await pagina.keyboard.press("Escape"); else await pagina.click("#btn-cancelar-senha");
      assert.equal(await pagina.isVisible("#bloco-abrir"), false, como + ": o bloco fechou");
      assert.equal(await pagina.evaluate(() => document.activeElement.id), "btn-conferir", como + ": o foco volta ao Conferir");
      await pagina.waitForTimeout(7000);   // a derivação de 5 milhões de voltas termina (e a resposta tardia é descartada)
      assert.equal(await pagina.$$eval("#resultado-conferir", (l) => l.length), 0, como + ": nada aparece depois");
      assert.equal(await pagina.$eval("#btn-abrir-senha", (e) => e.disabled), false, como + ": o botão Abrir não ficou preso");
      assert.equal(await pagina.textContent("#status"), "", como + ": sem 'Abrindo…' preso nem mensagem de restauração");
      assert.equal(await foto(pagina), antes, como + ": nada mudou");
    }
    // outro arquivo durante a derivação descarta a tentativa velha
    await escolher(pagina, "pesado.json", pesado);
    await pagina.waitForSelector("#bloco-abrir:not([hidden])");
    await pagina.fill("#senha-abrir", SENHA); await pagina.click("#btn-abrir-senha");
    await pagina.waitForFunction(() => /Abrindo/.test(document.getElementById("status").textContent));
    await escolher(pagina, "valido.json", VALIDO);
    await pagina.waitForFunction(() => /Total no backup: 3/.test(document.getElementById("resultado-conferir")?.innerText || ""));
    await pagina.waitForTimeout(7000);
    assert.equal(await pagina.$$eval("#resultado-conferir", (l) => l.length), 1, "só o resultado do arquivo novo");
    assert.equal(await foto(pagina), antes);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-14: sem a peça (falha ao baixar) a mensagem é clara e tocar de novo tenta outra vez; offline, depois da primeira visita, a conferência abre", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", MUITOS, { semSw: true });
  try {
    let bloquear = true;
    await pagina.route("**/src/backup-conferir.js", (rota) => (bloquear ? rota.abort() : rota.continue()));
    await escolher(pagina, "valido.json", VALIDO);
    await pagina.waitForFunction(() => document.getElementById("status").textContent !== "");
    assert.equal(await pagina.textContent("#status"), "Não foi possível abrir esta parte do app. Tente de novo.");
    assert.equal(await pagina.getAttribute("#status", "role"), "alert");
    bloquear = false;
    await escolher(pagina, "valido.json", VALIDO);
    assert.match((await resultado(pagina)).texto, /Total no backup: 3 itens\./, "tocar de novo tenta outra vez");
    assert.equal(await pagina.$$eval("script[src$='backup-conferir.js']", (l) => l.length), 1, "o script que falhou foi tirado, só o que chegou ficou");
  } finally { await contexto.close(); }
  const c2 = await abrir(TELAS[1], "claro", MUITOS);   // com o service worker
  try {
    await c2.pagina.waitForFunction(() => !!navigator.serviceWorker.controller, null, { polling: 100, timeout: 20000 });
    await ateQue(c2.pagina, async () => (await caches.keys()).length > 0 && !!(await (await caches.open((await caches.keys())[0])).match("src/backup-conferir.js")), null, { polling: 200, timeout: 20000 });
    await c2.contexto.setOffline(true);
    await escolher(c2.pagina, "valido.json", VALIDO);
    assert.match((await resultado(c2.pagina)).texto, /Total no backup: 3 itens\./, "offline");
    await c2.contexto.setOffline(false);
    assert.deepEqual(c2.problemas.filter((p) => !/Failed to load resource|net::ERR/.test(p)), []);
  } finally { await c2.contexto.close(); }
});

test("CA-14: as peças rodam na ordem certa mesmo quando a primeira demora (restauro.js atrasado 700 ms)", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", MUITOS, { semSw: true });
  try {
    await pagina.route("**/src/restauro.js", async (rota) => { await new Promise((ok) => setTimeout(ok, 700)); await rota.continue().catch(() => {}); });
    await escolher(pagina, "valido.json", VALIDO);
    assert.match((await resultado(pagina)).texto, /Total no backup: 3 itens\./);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("CA-11: Esc e Fechar tiram o resultado e levam o foco ao botão Conferir; escolher outro arquivo para restaurar também tira", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", MUITOS);
  try {
    await escolher(pagina, "valido.json", VALIDO); await resultado(pagina);
    await pagina.keyboard.press("Escape");
    assert.equal(await pagina.$$eval("#resultado-conferir", (l) => l.length), 0);
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "btn-conferir");
    await escolher(pagina, "valido.json", VALIDO); await resultado(pagina);
    await pagina.click("#btn-fechar-conferir");
    assert.equal(await pagina.$$eval("#resultado-conferir", (l) => l.length), 0);
    assert.equal(await pagina.evaluate(() => document.activeElement.id), "btn-conferir");
    await escolher(pagina, "valido.json", VALIDO); await resultado(pagina);
    await pagina.setInputFiles("#arquivo-backup", { name: "r.json", mimeType: "application/json", buffer: Buffer.from(VALIDO) });
    await pagina.waitForSelector("#confirmar-restauro");
    assert.equal(await pagina.$$eval("#resultado-conferir", (l) => l.length), 0, "o resultado velho saiu");
  } finally { await contexto.close(); }
});

// o resultado com os textos mais difíceis: versão e motivo de 120 letras sem espaço, aparelho com e-mail longo
const Backup = createRequire(import.meta.url)("../../src/backup.js");   // a conta do selo, para refazer o selo de um arquivo mexido de propósito
const DIFICIL = mexer(VALIDO, (o) => { o.versaoApp = "0." + "0".repeat(29) + "1"; o.dados.itens[0].texto = EMAIL_LONGO; o.selo = Backup.selo(o); });
const ITEM_LONGO = mexer(VALIDO, (o) => { o.dados.itens[0]["campo" + "x".repeat(115)] = 1; });

for (const tela of TELAS.filter((x) => ["celular-320", "celular-390", "desktop-1280", "celular-deitado-844x390"].includes(x.nome))) for (const tema of ["claro", "escuro"]) {
  test(`[${tela.nome}/${tema}] CA-17: o resultado (feito, aviso e erro) cabe, fica à vista, tem 44 px e não rola de lado`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, tema, MUITOS, { admiteSemSelo: true });
    try {
      for (const [nome, arq, classe] of [["certo", DIFICIL, "ok"], ["sem selo", ANTIGO, "warn"], ["item inválido", ITEM_LONGO, "bad"]]) {
        await pagina.evaluate(() => document.getElementById("resultado-conferir")?.remove());
        await escolher(pagina, nome + ".json", arq);
        const r = await resultado(pagina).catch((e) => { throw new Error(nome + " | problemas: " + JSON.stringify(problemas) + " | " + e.message); });
        assert.match(r.classe, new RegExp("\\b" + classe + "\\b"), nome);
        const v = await visivel(pagina, "#resultado-conferir");
        assert.ok(v.comeca && (!v.cabe || v.termina), nome + ": o resultado está à vista: " + JSON.stringify(v));
        const b = await pagina.$eval("#btn-fechar-conferir", (e) => e.getBoundingClientRect().height);
        assert.ok(b >= 44, nome + ": Fechar tem " + b);
        const m = await medirLayout(pagina);
        assert.deepEqual([m.sw <= m.w, m.fora, m.estoura], [true, [], []], nome + " " + JSON.stringify(m));
        await pagina.screenshot({ path: path.join(SAIDA, `conferir-${nome.replace(/ /g, "-")}-${tela.nome}-${tema}.png`) });
      }
      const bc = await pagina.$eval("#btn-conferir", (e) => e.getBoundingClientRect().height);
      assert.ok(bc >= 44, "Conferir tem " + bc);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

// ============ 2º commit da 0.12.0: correções do ataque e da revisão visual ============
const statusTexto = (pagina) => pagina.evaluate(() => document.getElementById("status").textContent);
const esperarStatus = (pagina, re) => pagina.waitForFunction((r) => new RegExp(r).test(document.getElementById("status").textContent), re.source, { timeout: 15000 });
const restaurarArquivo = (pagina, nome, conteudo) => pagina.setInputFiles("#arquivo-backup", { name: nome, mimeType: "application/json", buffer: Buffer.from(conteudo) });
const REAL = (problemas) => problemas.filter((p) => !/Failed to load resource|net::ERR|require is not defined/.test(p));
const TRES = { dados: { itens: [{ id: "s001", texto: "Um", criadoEm: 1700000000000, atualizadoEm: 1700000000000 }] } };

test("M1: se o restauro.js falha ao baixar, o Conferir diz 'Tente de novo' toda vez (nunca morre em silêncio) e a próxima tentativa baixa de novo e funciona", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", MUITOS, { semSw: true });
  try {
    let quebrado = true, pedidos = 0;
    await pagina.route("**/src/restauro.js", (rota) => { pedidos++; return quebrado ? rota.abort() : rota.continue(); });
    for (let vez = 1; vez <= 2; vez++) {   // as duas primeiras tentativas: a mesma frase, de novo
      await escolher(pagina, "valido.json", VALIDO);
      await esperarStatus(pagina, /Tente de novo\./);
      assert.equal(await statusTexto(pagina), "Não foi possível abrir esta parte do app. Tente de novo.", "tentativa " + vez);
      assert.equal(await pagina.getAttribute("#status", "role"), "alert");
      assert.equal(await pagina.$$eval("#resultado-conferir", (l) => l.length), 0);
      assert.deepEqual(await pagina.evaluate(() => [typeof Restauro, typeof BackupConferir, (window.PECAS || {})["src/backup-conferir.js"] || null]), ["undefined", "undefined", null], "peça que não rodou até o fim não vale como pronta");
    }
    const antes = pedidos;
    quebrado = false;
    await escolher(pagina, "valido.json", VALIDO);
    assert.match((await resultado(pagina)).texto, /Total no backup: 3 itens\./, "a 3ª tentativa funciona");
    assert.ok(antes >= 2 && pedidos > antes, "baixou de novo a cada tentativa: " + antes + " e " + pedidos);
    assert.deepEqual(REAL(problemas), []);
  } finally { await contexto.close(); }
});

test("M1: o mesmo vale para o Restaurar (restauro.js falha uma vez: 'Tente de novo'; depois abre a confirmação)", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", MUITOS, { semSw: true });
  try {
    let quebrado = true;
    await pagina.route("**/src/restauro.js", (rota) => (quebrado ? rota.abort() : rota.continue()));
    await restaurarArquivo(pagina, "r.json", VALIDO);
    await esperarStatus(pagina, /Tente de novo\./);
    quebrado = false;
    await restaurarArquivo(pagina, "r.json", VALIDO);
    await pagina.waitForSelector("#confirmar-restauro");
    assert.deepEqual(REAL(problemas), []);
  } finally { await contexto.close(); }
});

test("M4: aba antiga com peça de versão nova: 'Atualize o app para usar isto.' (alerta) e o aviso 'Versão nova pronta'; nada de 'Cannot read properties'; com a peça certa volta a funcionar", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", MUITOS, { semSw: true });
  try {
    let errada = true;
    await pagina.route("**/src/backup-conferir.js", async (rota) => {
      const r = await rota.fetch(); const corpo = await r.text();
      await rota.fulfill({ response: r, body: errada ? corpo.replace('["src/backup-conferir.js"] = "0.1.1"', '["src/backup-conferir.js"] = "9.9.9"') : corpo });
    });
    await escolher(pagina, "valido.json", VALIDO);
    await esperarStatus(pagina, /Atualize o app/);
    assert.equal(await statusTexto(pagina), "Atualize o app para usar isto.");
    assert.equal(await pagina.getAttribute("#status", "role"), "alert");
    await pagina.waitForSelector("#aviso-versao");
    assert.match(await pagina.textContent("#aviso-versao"), /Versão nova pronta/);
    assert.equal(await pagina.$$eval("#resultado-conferir", (l) => l.length), 0);
    errada = false;
    await escolher(pagina, "valido.json", VALIDO);
    assert.match((await resultado(pagina)).texto, /Total no backup: 3 itens\./, "depois de atualizar, baixa de novo e abre");
    assert.deepEqual(REAL(problemas), [], "nenhum 'Cannot read properties'");
  } finally { await contexto.close(); }
});

test("M2: dados com 20.000 níveis (Conferir e Restaurar) viram 'Backup recusado', sem tela vazia, sem erro de console e sem gravar", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", MUITOS);
  try {
    const antes = await foto(pagina);
    const fundo = '{"app":"' + PREFIXO + '","formato":1,"dados":{"itens":[],"x":' + "[".repeat(20000) + "1" + "]".repeat(20000) + "}}";
    await escolher(pagina, "fundo.json", fundo);
    await esperarStatus(pagina, /Backup recusado: arquivo não é um backup válido\./);
    assert.equal(await pagina.getAttribute("#status", "role"), "alert");
    await restaurarArquivo(pagina, "fundo.json", fundo);
    await esperarStatus(pagina, /Backup recusado: arquivo não é um backup válido\./);
    assert.equal(await pagina.$$eval("#confirmar-restauro, #resultado-conferir", (l) => l.length), 0);
    assert.equal(await foto(pagina), antes);
    assert.deepEqual(REAL(problemas), []);
  } finally { await contexto.close(); }
});

test("M2: versaoApp que é objeto com toString/valueOf não derruba nada: o Conferir diz 'não informada' e o Restaurar abre a confirmação", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", MUITOS);
  try {
    const arq = mexer(VALIDO, (o) => { o.versaoApp = { toString: "x", valueOf: 1 }; o.selo = Backup.selo(o); });
    await escolher(pagina, "v.json", arq);
    const r = await resultado(pagina);
    assert.match(r.texto, /Versão do app que fez o backup: não informada\./);
    await restaurarArquivo(pagina, "v.json", arq);
    await pagina.waitForSelector("#confirmar-restauro");
    assert.deepEqual(REAL(problemas), []);
  } finally { await contexto.close(); }
});

test("M2: se a leitura do arquivo lançar por qualquer motivo, a tela diz 'Backup recusado: arquivo inválido.' no padrão (faixa vermelha), em vez de ficar vazia", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", MUITOS);
  try {
    await pagina.evaluate(() => { Backup.importar = function () { throw new RangeError("Maximum call stack size exceeded"); }; });
    await escolher(pagina, "v.json", VALIDO);
    await esperarStatus(pagina, /Backup recusado: arquivo inválido\./);
    assert.match(await pagina.getAttribute("#status", "class"), /\bbad\b/);
    await restaurarArquivo(pagina, "v.json", VALIDO);
    await esperarStatus(pagina, /Backup recusado: arquivo inválido\./);
  } finally { await contexto.close(); }
});

test("M3: com o app aberto o dia vira (relógio avança 9 dias): 'Último backup' e o lembrete se refazem sozinhos; voltar à aba (foco) também", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block" });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push(e.message));
  try {
    const t0 = new Date(2026, 11, 26, 10, 0, 0);
    await pagina.clock.install({ time: t0 });
    await pagina.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [UB, String(t0.getTime())]);
    await pagina.goto(site.url);   // o lembrete só aparece no Início (leva T-7); o texto "Último backup" existe também com a seção escondida
    await pagina.waitForSelector('html[data-pronto="1"]');
    await pagina.evaluate(async (l) => { await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l })); document.dispatchEvent(new CustomEvent("dados-mudaram")); }, MUITOS);
    await pagina.clock.runFor(200);
    assert.equal(await pagina.textContent("#ultimo-backup"), "Último backup: hoje.");
    assert.equal(await faixa(pagina), null);
    await pagina.clock.fastForward(9 * DIA);   // o relógio da página anda 9 dias; o minuto da vigia dispara
    await pagina.clock.runFor(61000);
    await pagina.waitForFunction(() => document.getElementById("ultimo-backup").textContent === "Último backup: há 9 dias.");
    await pagina.waitForFunction((sel) => { const s = document.querySelector(sel); return s && !s.hidden; }, LEMBRETE);
    assert.match(await faixa(pagina), /Último backup: há 9 dias\./);
    // outra rodada: aba que volta com o relógio já adiantado
    await pagina.evaluate((k) => localStorage.setItem(k, String(Date.now())), UB);   // relógio-livre: o instante é medido no relógio da própria página, que é o que o app usa
    await pagina.evaluate(() => window.dispatchEvent(new Event("storage")));
    await pagina.waitForFunction(() => document.getElementById("ultimo-backup").textContent === "Último backup: hoje.");
    await pagina.clock.setSystemTime(new Date(t0.getTime() + 20 * DIA));
    await pagina.evaluate(() => window.dispatchEvent(new Event("focus")));
    await pagina.waitForFunction(() => /há \d+ dias/.test(document.getElementById("ultimo-backup").textContent));
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("B6: exportar numa aba atualiza a outra (evento storage): 'hoje' e o lembrete some sem recarregar", async () => {
  const { contexto, pagina, problemas } = await abrir(TELAS[1], "claro", MUITOS, { antes: `localStorage.setItem(${JSON.stringify(UB)}, String(Date.now() - 30 * 864e5))` });   // relógio-livre: o instante é medido no relógio da própria página, que é o que o app usa
  try {
    await pagina.waitForFunction((sel) => { const s = document.querySelector(sel); return s && !s.hidden; }, LEMBRETE);
    assert.equal(await pagina.textContent("#ultimo-backup"), "Último backup: há 30 dias.");
    const outra = await contexto.newPage();
    await outra.goto(site.url + "#/backup"); await outra.waitForSelector("#sec-backup:not([hidden])");
    await Promise.all([outra.waitForEvent("download"), outra.click("#btn-exportar")]);
    await pagina.waitForFunction(() => document.getElementById("ultimo-backup").textContent === "Último backup: hoje.", null, { timeout: 10000 });
    await pagina.waitForFunction((sel) => document.querySelector(sel).hidden, LEMBRETE);
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); }
});

test("B5: o aparelho sem nenhum item não tem lembrete; o primeiro item que entra (com o app aberto) faz o lembrete aparecer", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", null, { antes: `localStorage.setItem(${JSON.stringify(UB)}, String(Date.now() - 30 * 864e5))` });   // relógio-livre: o instante é medido no relógio da própria página, que é o que o app usa
  try {
    await pagina.waitForTimeout(300);
    assert.equal(await faixa(pagina), null);
    await pagina.evaluate(async (l) => { await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: l })); document.dispatchEvent(new CustomEvent("dados-mudaram")); }, MUITOS.slice(0, 1));
    await pagina.waitForFunction((sel) => { const s = document.querySelector(sel); return s && !s.hidden; }, LEMBRETE);
  } finally { await contexto.close(); }
});

test("B4: trocar de arquivo enquanto a contagem do aparelho ainda corre descarta o resultado velho (nada do primeiro arquivo aparece depois)", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", MUITOS);
  try {
    await pagina.evaluate(() => { const l = Armazenamento.listarItens; Armazenamento.listarItens = function () { return new Promise((ok) => setTimeout(ok, 1500)).then(() => l.apply(this, arguments)); }; });
    await escolher(pagina, "valido.json", VALIDO);
    await pagina.waitForFunction(() => typeof BackupConferir !== "undefined");
    await restaurarArquivo(pagina, "lixo.json", "isto não é backup");   // troca de arquivo: outro fluxo termina antes
    await esperarStatus(pagina, /Backup recusado/);
    await pagina.waitForTimeout(2500);
    assert.equal(await pagina.$$eval("#resultado-conferir", (l) => l.length), 0, "o resultado do arquivo antigo não pode aparecer");
    await escolher(pagina, "valido.json", VALIDO);   // e uma conferência nova depois ainda funciona
    assert.match((await resultado(pagina)).texto, /Total no backup: 3 itens\./);
  } finally { await contexto.close(); }
});

test("Z1 e Z2: 'Último backup' só é gravado depois que os dados foram lidos e o download foi disparado; leitura que falha ou clique que falha não gravam", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", MUITOS);
  try {
    await pagina.evaluate((k) => {
      window.__ev = [];
      const l = Armazenamento.listarTudo; Armazenamento.listarTudo = function () { window.__ev.push(["ler", localStorage.getItem(k)]); return l.apply(this, arguments); };
      const c = HTMLAnchorElement.prototype.click; HTMLAnchorElement.prototype.click = function () { window.__ev.push(["clicar", localStorage.getItem(k)]); return c.apply(this, arguments); };
    }, UB);
    await Promise.all([pagina.waitForEvent("download"), pagina.click("#btn-exportar")]);
    await pagina.waitForFunction((k) => localStorage.getItem(k) !== null, UB);
    const ev = (await pagina.evaluate(() => window.__ev)).slice(0, 2);   // o resto é a contagem do lembrete, depois de gravar
    assert.deepEqual(ev.map((x) => x[0]), ["ler", "clicar"]);
    assert.deepEqual(ev.map((x) => x[1]), [null, null], "ainda sem gravar quando lê os dados e quando dispara o download");
    await pagina.waitForTimeout(900);   // passa a trava do toque duplo em Exportar (0.1.1)
    // leitura que falha: não grava, avisa
    await pagina.evaluate((k) => { localStorage.removeItem(k); Armazenamento.listarTudo = function () { return Promise.reject(new Error("banco indisponível")); }; }, UB);
    await pagina.click("#btn-exportar");
    await esperarStatus(pagina, /banco indisponível/);
    assert.equal(await pagina.evaluate((k) => localStorage.getItem(k), UB), null, "leitura falhou: nada gravado");
    // o disparo do download falha: não grava
    await pagina.evaluate(() => { Armazenamento.listarTudo = () => Promise.resolve({ itens: [], garantias: [], chamados: [], comprovantes: [] }); HTMLAnchorElement.prototype.click = function () { throw new Error("download recusado"); }; });
    await pagina.click("#btn-exportar");
    await esperarStatus(pagina, /download recusado/);
    assert.equal(await pagina.evaluate((k) => localStorage.getItem(k), UB), null, "clique falhou: nada gravado");
  } finally { await contexto.close(); }
});

test("B1: depois de exportar a tela convida a conferir (com e sem senha) e não promete que o arquivo foi 'entregue'", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", MUITOS);
  try {
    await Promise.all([pagina.waitForEvent("download"), pagina.click("#btn-exportar")]);
    await esperarStatus(pagina, /Backup exportado\./);
    assert.equal(await statusTexto(pagina), "Backup exportado. Toque em Conferir um backup para ter certeza de que o arquivo abre.");
    await pagina.click("#btn-senha"); await pagina.fill("#senha-1", SENHA); await pagina.fill("#senha-2", SENHA);
    await Promise.all([pagina.waitForEvent("download"), pagina.click("#btn-exportar")]);
    await esperarStatus(pagina, /Backup com senha exportado\./);
    assert.match(await statusTexto(pagina), /Sem a senha ele não abre\. Toque em Conferir um backup para ter certeza de que o arquivo abre\.$/);
    assert.ok(!/entregue/.test(await pagina.evaluate(() => document.body.innerText)));
  } finally { await contexto.close(); }
});

test("Z15 e B2 (leva T-7): Restaurar recusa selo ruim e selo ausente de versão 0.1.0 ou mais nova (nada é pedido nem gravado) e recusa também o sem selo de versão antiga (não dá para contornar apagando a versão); o Conferir recusa com a frase certa", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], "claro", MUITOS);
  try {
    const selo_ruim = mexer(VALIDO, (o) => { o.selo = "00000000"; });
    const sem_selo_novo = mexer(VALIDO, (o) => { delete o.selo; o.versaoApp = "0.12.0"; });
    const sem_selo_velho = mexer(VALIDO, (o) => { delete o.selo; o.versaoApp = "0.0.9"; });
    for (const [nome, arq, recusa] of [["selo ruim", selo_ruim, /selo de integridade não bate/], ["sem selo, versão nova", sem_selo_novo, /incompleto ou foi alterado/], ["sem selo, versão antiga (apagar ou baixar a versão não contorna)", sem_selo_velho, /incompleto ou foi alterado/]]) {
      await restaurarArquivo(pagina, "r.json", arq);
      if (recusa) {
        await esperarStatus(pagina, recusa);
        assert.equal(await pagina.locator("#confirmar-restauro").count(), 0, nome + ": não pede confirmação");
      } else {
        await pagina.waitForSelector("#confirmar-restauro");
        await pagina.click("#btn-cancelar-restauro");
        assert.ok(!/recusado|incompleto|selo de integridade/.test(await statusTexto(pagina)), nome);
      }
    }
    await escolher(pagina, "a.json", selo_ruim);
    assert.match((await resultado(pagina)).texto, /selo de integridade não bate/);
    await escolher(pagina, "b.json", sem_selo_novo);
    let r = await resultado(pagina);
    assert.match(r.texto, /incompleto ou foi alterado/); assert.doesNotMatch(r.texto, /antig/); assert.match(r.classe, /\bbad\b/);
    await escolher(pagina, "c.json", sem_selo_velho);
    r = await resultado(pagina);
    assert.match(r.texto, /incompleto ou foi alterado/); assert.match(r.classe, /\bbad\b/);
  } finally { await contexto.close(); }
});

test("Visual 1 e 3, B7 e B8: o painel abre com título, 'Nada foi gravado' em destaque logo abaixo e fecha com o próximo passo; âmbar legível (5:1) nos dois temas; lista extra é avisada", async () => {
  for (const tema of ["claro", "escuro"]) {
    const { contexto, pagina } = await abrir(TELAS[1], tema, MUITOS);
    try {
      await escolher(pagina, "a.json", VALIDO);
      const ok = await resultado(pagina);
      assert.match(ok.linhas[0], /^Backup conferido: o formato, o selo de integridade e cada item estão certos\. O selo só detecta dano por acidente; não prova quem fez o arquivo\.$/);
      assert.equal(ok.linhas[1], "Nada foi gravado nem restaurado.");
      assert.equal(ok.linhas.at(-1), "Para usar este backup, toque em Restaurar backup.");
      assert.ok(await pagina.$eval("#resultado-conferir p:nth-child(2) strong", (e) => parseInt(getComputedStyle(e).fontWeight, 10) >= 700), "em destaque (negrito)");
      const extra = mexer(VALIDO, (o) => { o.dados.tarefas = [1, 2]; o.totais = Backup.totais(o.dados); o.selo = Backup.selo(o); });
      await pagina.evaluate(() => document.getElementById("resultado-conferir")?.remove());
      await escolher(pagina, "e.json", extra);
      const e = await resultado(pagina);
      assert.match(e.classe, /\bwarn\b/); assert.match(e.texto, /Atenção: o backup traz listas que esta conferência não conta: tarefas\./);
      // contraste medido na tela, no tema de agora
      const c = await pagina.$eval("#resultado-conferir", (el) => { const f = (s) => s.match(/[\d.]+/g).slice(0, 3).map(Number); const l = (rgb) => { const v = rgb.map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }; const a = l(f(getComputedStyle(el).color)), b = l(f(getComputedStyle(el).backgroundColor)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); });
      assert.ok(c >= 5, tema + ": contraste do aviso âmbar " + c.toFixed(2));
    } finally { await contexto.close(); }
  }
});

for (const tela of TELAS.filter((x) => ["celular-320", "celular-390", "desktop-1280"].includes(x.nome))) {
  test(`[${tela.nome}] Visual 2: o lembrete tem 'Fazer backup agora' (44 px) que leva à seção de backup e 'Dispensar' (44 px); os dois cabem sem rolagem lateral`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, "claro", MUITOS, { inicio: true, antes: `localStorage.setItem(${JSON.stringify(UB)}, String(Date.now() - 40 * 864e5))` });   // relógio-livre: o instante é medido no relógio da própria página, que é o que o app usa
    try {
      await pagina.waitForFunction((sel) => { const s = document.querySelector(sel); return s && !s.hidden; }, LEMBRETE);
      const medidas = await pagina.$$eval("section[aria-labelledby=faixa-t-backup] .acoes > *", (l) => l.map((e) => [e.textContent, e.getBoundingClientRect().height, e.getBoundingClientRect().width]));
      assert.deepEqual(medidas.map((m) => m[0]), ["Dispensar", "Fazer backup agora"]);
      for (const [nome, h, w] of medidas) assert.ok(h >= 44 && w >= 44, nome + " " + h + "x" + w);
      const m = await medirLayout(pagina);
      assert.deepEqual([m.sw <= m.w, m.fora, m.estoura], [true, [], []], JSON.stringify(m));
      await pagina.click("section[aria-labelledby=faixa-t-backup] [data-acao=ler]");
      await pagina.waitForFunction(() => location.hash === "#/backup" && document.activeElement.id === "t-tela");   // do Início o botão troca de tela e o foco vai ao título (leva T-7); na própria tela Backup a faixa nem aparece
      const r = await pagina.$eval("#t-backup", (e) => { const b = e.getBoundingClientRect(); return [b.top >= -1, b.bottom <= innerHeight + 1]; });
      assert.deepEqual(r, [true, true], "a seção de backup ficou à vista");
      assert.match(await pagina.evaluate(() => document.querySelector("section[aria-labelledby=faixa-t-backup] [data-acao=ler]").getAttribute("aria-label")), /^Fazer backup agora: /);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });
}

test("M3: o dia que vira é o do fuso do aparelho, não o UTC (22h em São Paulo + 3 h = meia-noite local, mas ainda o mesmo dia em UTC): 'hoje' vira 'ontem'", async () => {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", timezoneId: "America/Sao_Paulo" });
  const pagina = await contexto.newPage();
  try {
    const t0 = new Date("2026-12-26T22:00:00-03:00");
    await pagina.clock.install({ time: t0 });
    await pagina.addInitScript(([k, v]) => { if (!localStorage.getItem(k)) localStorage.setItem(k, v); }, [UB, String(t0.getTime())]);
    await pagina.goto(site.url + "#/backup");
    await pagina.waitForSelector('html[data-pronto="1"]');
    await pagina.clock.runFor(200);
    assert.equal(await pagina.textContent("#ultimo-backup"), "Último backup: hoje.");
    await pagina.clock.fastForward(3 * 3600e3);
    await pagina.clock.runFor(61000);
    await pagina.waitForFunction(() => document.getElementById("ultimo-backup").textContent === "Último backup: ontem.");
  } finally { await contexto.close(); }
});

// waitForFunction com função async não espera (a Promise conta como verdadeira): repete a consulta até valer.
async function ateQue(pagina, funcao, arg, { timeout = 8000 } = {}) {
  for (let tentativas = Math.ceil(timeout / 50); tentativas > 0; tentativas--) { // conta tentativas em vez de ler o relógio
    try { if (await pagina.evaluate(funcao, arg)) return; } catch (e) { if (!/Execution context was destroyed|navigation/.test(String(e.message))) throw e; }
    await pagina.waitForTimeout(50);
  }
  throw new Error("ateQue: a condição não ficou verdadeira em " + timeout + " ms");
}
