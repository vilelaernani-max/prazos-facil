// Ponte de arquivos no Android empacotado (29/12/2026), no navegador, com os plugins oficiais FALSOS (Filesystem e Share) no lugar do Capacitor nativo.
// Prova o que a pessoa vê e o que sai: nada é escrito sem o toque; o toque escreve o arquivo certo (backup byte a byte igual ao texto que a web baixaria, PDF, .ics, comprovante)
// e abre a folha de compartilhar; cancelar é silêncio; sem espaço dá a frase clara; a web não baixa a ponte nem toca em plugin.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

// Plugins falsos fiéis ao Java: writeFile devolve { uri }; share cancelado rejeita "Share canceled"; window.__op diz o que dá errado.
function plugins() {
  window.__chamadas = []; window.__op = {}; window.__arquivos = {};
  const registra = (nome, f) => (a) => { window.__chamadas.push([nome, JSON.parse(JSON.stringify(a))]); return f(a); };
  window.Capacitor = { isNativePlatform: () => true, getPlatform: () => "android", Plugins: {
    Filesystem: {
      rmdir: registra("rmdir", async () => { window.__arquivos = {}; }),
      writeFile: registra("writeFile", async (a) => { if (window.__op.escrita) throw new Error(window.__op.escrita); window.__arquivos[a.path] = a.data; return { uri: "file:///data/user/0/app.prazosfacil/cache/" + a.path }; })
    },
    Share: { share: registra("share", async () => { if (window.__op.share) throw new Error(window.__op.share); return {}; }) }
  } };
}
async function contextoNovo({ android, largura = 390 }) {
  const contexto = await navegador.newContext({ viewport: { width: largura, height: 844 }, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR", acceptDownloads: true });
  await contexto.addInitScript(() => { Object.defineProperty(navigator, "pdfViewerEnabled", { get: () => false }); });
  if (android) await contexto.addInitScript(plugins);
  return contexto;
}
async function pagina(contexto) {
  const p = await contexto.newPage(), problemas = [], pedidos = [];
  p.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/Failed to load resource/.test(m.text())) problemas.push("console: " + m.text()); });
  p.on("request", (r) => pedidos.push(r.url()));
  await p.goto(site.url);
  await p.waitForSelector('html[data-pronto="1"]');
  return Object.assign(p, { problemas, pedidos });
}
async function ir(p, hash) {
  await p.evaluate((h) => { location.hash = h; }, hash);
  await p.waitForFunction((h) => location.hash === h && document.documentElement.getAttribute("data-pronto") === "1", hash);
  await p.waitForFunction(() => document.querySelector("#tela").children.length > 0 || !document.querySelector("#sec-backup").hidden);
}
const semear = (p, fn, arg) => p.evaluate(`(async () => { const arg = ${JSON.stringify(arg ?? null)}; ${fn} })()`);
const pagar = async (p) => { await p.waitForFunction(() => typeof window.Plano === "object"); await p.evaluate(() => Plano.usarLoja({ consultar: async () => ({ estado: "ativo", ate: "2099-01-01", plano: "mensal" }), comprar: async () => ({ resultado: "erro" }), restaurar: async () => ({}), gerenciar: async () => {} })); await semear(p, "await Plano.conferir();"); };
const chamadas = (p, nome) => p.evaluate((n) => window.__chamadas.filter((c) => c[0] === n).map((c) => c[1]), nome);
const bytesEscritos = (p, caminho) => p.evaluate((c) => { const b = atob(window.__arquivos[c]); return Array.from(b, (x) => x.charCodeAt(0)); }, caminho);
const PNG = "const u = new Uint8Array(40); u.set(new TextEncoder().encode('%PDF-1.4\\n')); for (let i = 9; i < 40; i++) u[i] = (i * 37) % 256;";   // PDF mínimo do comprovante: cabeçalho e bytes de 0 a 255
async function semearTudo(p) {
  return semear(p, PNG + " const i = await Dados.criarItem({ tipo: 'compra', texto: 'Geladeira', duravel: true, dataRecebimento: '2026-12-01' }, { plano: 'pago' }); await Dados.criarGarantia(i.id, { tipo: 'contratual', inicio: '2026-12-01', meses: 12 }); await Dados.criarChamado({ itemId: i.id, disse: 'Pedi.', prazo: '2027-01-10' }); await Dados.criarComprovante({ itemId: i.id, tipo: 'application/pdf', nome: 'nota fiscal ç.pdf', conteudo: u }); return i.id;");
}
// Guarda o texto que o app mandaria para o download da web (o mesmo que vira o Blob), para comparar com o que a ponte escreveu.
const espiarBackup = (p) => p.evaluate(() => { window.__textos = []; for (const f of ["exportar", "exportarCifrado"]) { const o = Backup[f]; Backup[f] = async function () { const r = await o.apply(this, arguments); window.__textos.push(r); return r; }; } });

test("Android: abrir telas e a prévia do PDF não escreve nem compartilha nada; só o toque escreve", async () => {
  const contexto = await contextoNovo({ android: true });
  try {
    const p = await pagina(contexto); await pagar(p);
    const id = await semearTudo(p);
    for (const h of ["#/backup", "#/meus-dados", "#/plano", "#/item/" + id, "#/"]) await ir(p, h);
    await ir(p, "#/item/" + id); await p.click('[data-acao="dossie"]'); await p.waitForSelector("#previa-pdf .dossie-pagina");
    assert.deepEqual(await p.evaluate(() => window.__chamadas), [], "nenhum plugin foi chamado sem toque");
    assert.deepEqual(p.problemas, []);
  } finally { await contexto.close(); }
});

test("Android: Exportar backup escreve o arquivo com o nome certo e o MESMO texto que a web baixaria, abre a folha, marca o backup e o arquivo restaura", async () => {
  const contexto = await contextoNovo({ android: true });
  try {
    const p = await pagina(contexto); await pagar(p); await semearTudo(p); await espiarBackup(p);
    await ir(p, "#/backup");
    await p.click("#btn-exportar");
    await p.waitForFunction(() => /Backup exportado/.test(document.querySelector("#status").textContent));
    const w = await chamadas(p, "writeFile"), s = await chamadas(p, "share");
    assert.equal(w.length, 1); assert.equal(s.length, 1);
    assert.match(w[0].path, /^compartilhar\/prazos-facil-backup-\d{4}-\d{2}-\d{2}\.json$/); assert.equal(w[0].directory, "CACHE");
    assert.deepEqual(s[0].files, ["file:///data/user/0/app.prazosfacil/cache/" + w[0].path]);
    const texto = (await p.evaluate(() => window.__textos))[0];
    assert.deepEqual(await bytesEscritos(p, w[0].path), Array.from(Buffer.from(texto, "utf8")), "byte a byte igual ao texto do download da web");
    assert.ok(await p.evaluate(() => +localStorage.getItem("prazos-facil:backup:ultimo") > 0), "marcou o último backup");
    // o arquivo que saiu restaura (volta pelo mesmo caminho da tela)
    const ok = await p.evaluate((t) => Backup.importar(t, { app: "prazos-facil" }).ok, texto); assert.equal(ok, true);
    assert.deepEqual(p.problemas, []);
  } finally { await contexto.close(); }
});

test("Android: backup com senha sai com '-com-senha' no nome, cifrado, igual ao texto cifrado do app", async () => {
  const contexto = await contextoNovo({ android: true });
  try {
    const p = await pagina(contexto); await pagar(p); await semearTudo(p); await espiarBackup(p);
    await ir(p, "#/backup");
    await p.click("#btn-senha"); await p.fill("#senha-1", "senha-bem-forte-1"); await p.fill("#senha-2", "senha-bem-forte-1");
    await p.click("#btn-exportar");
    await p.waitForFunction(() => /Backup com senha exportado/.test(document.querySelector("#status").textContent), null, { timeout: 20000 });
    const w = await chamadas(p, "writeFile");
    assert.match(w[0].path, /-com-senha\.json$/);
    const texto = (await p.evaluate(() => window.__textos))[0];
    assert.deepEqual(await bytesEscritos(p, w[0].path), Array.from(Buffer.from(texto, "utf8")));
    assert.doesNotMatch(texto, /Geladeira/, "cifrado: o texto do item não aparece");
    assert.equal(await p.locator("#bloco-exportar").isHidden(), true, "fechou a caixa da senha depois de entregar");
  } finally { await contexto.close(); }
});

test("Android: cancelar a folha de compartilhar é silêncio (sem erro, sem 'exportado', sem marcar backup, botão volta e a caixa da senha segue aberta)", async () => {
  const contexto = await contextoNovo({ android: true });
  try {
    const p = await pagina(contexto); await pagar(p); await semearTudo(p);
    await ir(p, "#/backup");
    await p.evaluate(() => { window.__op.share = "Share canceled"; });
    await p.click("#btn-senha"); await p.fill("#senha-1", "senha-bem-forte-1"); await p.fill("#senha-2", "senha-bem-forte-1");
    await p.click("#btn-exportar");
    await p.waitForFunction(() => window.__chamadas.some((c) => c[0] === "share"));
    await p.waitForFunction(() => !document.querySelector("#btn-exportar").disabled);
    assert.equal((await p.innerText("#status")).trim(), "", "nenhuma mensagem");
    assert.ok(!(await p.evaluate(() => document.querySelector("#status").classList.contains("bad"))));
    assert.equal(await p.evaluate(() => localStorage.getItem("prazos-facil:backup:ultimo")), null, "não marcou backup feito");
    assert.equal(await p.locator("#bloco-exportar").isVisible(), true, "a senha segue para outra tentativa");
    assert.deepEqual(p.problemas, []);
  } finally { await contexto.close(); }
});

test("Android: sem espaço no aparelho dá a frase clara (alerta), e outro erro dá a frase geral; nada de texto técnico", async () => {
  const contexto = await contextoNovo({ android: true });
  try {
    const p = await pagina(contexto); await pagar(p); await semearTudo(p);
    await ir(p, "#/backup");
    for (const [falha, frase] of [["No space left on device", /Não há espaço livre neste aparelho/], ["Unable to write file", /Não foi possível preparar o arquivo/]]) {
      await p.evaluate((f) => { window.__op.escrita = f; document.querySelector("#status").textContent = ""; }, falha);
      await p.click("#btn-exportar");
      await p.waitForFunction(() => document.querySelector("#status").textContent.length > 0);
      const t = await p.innerText("#status"); assert.match(t, frase); assert.doesNotMatch(t, /ENOSPC|Unable|write/);
      assert.equal(await p.getAttribute("#status", "role"), "alert");
      await p.waitForFunction(() => !document.querySelector("#btn-exportar").disabled);
    }
    assert.equal(await p.evaluate(() => localStorage.getItem("prazos-facil:backup:ultimo")), null);
    assert.equal((await chamadas(p, "share")).length, 0, "não abre a folha com a escrita falha");
  } finally { await contexto.close(); }
});

test("Android: dossiê em PDF: 'Salvar ou compartilhar' escreve o PDF inteiro (%PDF... %%EOF) com o nome do item e abre a folha; o PDF é igual ao da web (mesma massa)", async () => {
  const lidos = {};
  for (const android of [false, true]) {
    const contexto = await contextoNovo({ android });
    try {
      const p = await pagina(contexto);
      if (android) await pagar(p); else await p.evaluate(() => { AppMolde.plano = "pago"; });
      const id = await semearTudo(p);
      await ir(p, "#/item/" + id); await p.click('[data-acao="dossie"]'); await p.waitForSelector("#previa-pdf .dossie-pagina");
      if (android) {
        await p.click("#previa-pdf-salvar");
        await p.waitForFunction(() => window.__chamadas.some((c) => c[0] === "share"));
        const w = await chamadas(p, "writeFile"); assert.equal(w.length, 1);
        assert.equal(w[0].path, "compartilhar/dossie-Geladeira.pdf");
        lidos.nativo = Buffer.from(await bytesEscritos(p, w[0].path));
        assert.equal(await p.locator("#previa-pdf-salvar").isEnabled(), true, "o botão volta");
        const m = await medirLayout(p); assert.ok(m.sw <= m.w);
      } else {
        const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#previa-pdf-salvar")]);
        const fs = await import("node:fs"); lidos.web = fs.readFileSync(await dl.path());
      }
      assert.deepEqual(p.problemas, []);
    } finally { await contexto.close(); }
  }
  assert.equal(lidos.nativo.subarray(0, 5).toString("latin1"), "%PDF-"); assert.match(lidos.nativo.subarray(-8).toString("latin1"), /%%EOF/);
  // a data "Gerado em" e os ids podem diferir entre as duas rodadas; o tamanho e o corpo de texto não
  assert.equal(lidos.nativo.length, lidos.web.length, "mesmo tamanho que o PDF da web");
});

test("Android: 'Pôr na agenda' entrega o .ics pela ponte (nome e conteúdo certos) e diz a frase certa; cancelar é silêncio", async () => {
  const contexto = await contextoNovo({ android: true });
  try {
    const p = await pagina(contexto); await pagar(p);
    const id = await semearTudo(p);
    await ir(p, "#/item/" + id); await p.waitForSelector('[data-acao="agenda"]');
    await p.locator('[data-acao="agenda"]').first().click();
    await p.waitForFunction(() => window.__chamadas.some((c) => c[0] === "share"));
    const w = await chamadas(p, "writeFile");
    assert.match(w[0].path, /^compartilhar\/prazos-facil-garantia-.*\.ics$/);
    const texto = Buffer.from(await bytesEscritos(p, w[0].path)).toString("utf8");
    assert.match(texto, /^BEGIN:VCALENDAR/); assert.match(texto, /END:VCALENDAR\r?\n?$/);
    await p.waitForFunction(() => /Arquivo de agenda pronto/.test(document.body.innerText));
    assert.doesNotMatch(await p.innerText("body"), /Arquivo de agenda baixado/);
    // cancelar: nenhuma mensagem nova
    await p.evaluate(() => { window.__op.share = "Share canceled"; for (const a of document.querySelectorAll(".aviso-perto")) a.remove(); });
    await p.locator('[data-acao="agenda"]').first().click();
    await p.waitForFunction(() => window.__chamadas.filter((c) => c[0] === "share").length === 2);
    await p.waitForTimeout(200);
    assert.equal(await p.locator(".aviso-perto").count(), 0, "cancelou: silêncio");
  } finally { await contexto.close(); }
});

test("Android: 'Abrir' do comprovante entrega o arquivo guardado (bytes iguais) pela ponte; na web segue o link do arquivo", async () => {
  for (const android of [false, true]) {
    const contexto = await contextoNovo({ android });
    try {
      const p = await pagina(contexto); if (android) await pagar(p);
      const id = await semearTudo(p);
      await ir(p, "#/item/" + id); await p.waitForSelector("[data-comprovante]");
      const abrir = p.locator("[data-comprovante] .acoes >> text=Abrir").first();
      assert.equal(await abrir.evaluate((e) => e.tagName), android ? "BUTTON" : "A");
      if (android) {
        await abrir.click(); await p.waitForFunction(() => window.__chamadas.some((c) => c[0] === "share"));
        const w = await chamadas(p, "writeFile"); assert.equal(w[0].path, "compartilhar/nota fiscal ç.pdf");
        assert.deepEqual(await bytesEscritos(p, w[0].path), Array.from({ length: 40 }, (_, i) => (i < 9 ? "%PDF-1.4\n".charCodeAt(i) : (i * 37) % 256)));
      }
    } finally { await contexto.close(); }
  }
});

test("Android: Baixar meus dados também sai pela ponte; em 320 e 390 o Backup do Android não rola de lado", async () => {
  for (const largura of [320, 390]) {
    const contexto = await contextoNovo({ android: true, largura });
    try {
      const p = await pagina(contexto); await pagar(p); await semearTudo(p);
      await ir(p, "#/meus-dados");
      await p.click("#btn-exportar-dados");
      await p.waitForFunction(() => window.__chamadas.some((c) => c[0] === "share"));
      assert.match((await chamadas(p, "writeFile"))[0].path, /^compartilhar\/prazos-facil-backup-/);
      await ir(p, "#/backup"); await p.waitForTimeout(200);
      const m = await medirLayout(p); assert.ok(m.sw <= m.w, largura + ": rolagem lateral"); assert.deepEqual(m.estoura, []);
      for (const sel of ["#btn-exportar", "#btn-restaurar", "#btn-conferir", "#btn-senha"]) assert.ok((await p.locator(sel).boundingBox()).height >= 44, sel);
    } finally { await contexto.close(); }
  }
});

test("web: nenhuma peça da ponte é baixada, nenhum plugin é tocado, e o download de sempre acontece (backup, agenda)", async () => {
  const contexto = await contextoNovo({ android: false });
  try {
    const p = await pagina(contexto);
    await p.evaluate(() => { AppMolde.plano = "pago"; });
    const id = await semearTudo(p);
    await ir(p, "#/backup");
    const [dl] = await Promise.all([p.waitForEvent("download"), p.click("#btn-exportar")]);
    assert.match(dl.suggestedFilename(), /^prazos-facil-backup-\d{4}-\d{2}-\d{2}\.json$/);
    await ir(p, "#/item/" + id); await p.waitForSelector('[data-acao="agenda"]');
    const [dl2] = await Promise.all([p.waitForEvent("download"), p.locator('[data-acao="agenda"]').first().click()]);
    assert.match(dl2.suggestedFilename(), /\.ics$/);
    assert.equal(p.pedidos.filter((u) => /arquivo-nativo/.test(u)).length, 0, "a web não baixa a ponte");
    assert.equal(await p.evaluate(() => typeof window.ArquivoNativo), "undefined");
    assert.deepEqual(p.problemas, []);
  } finally { await contexto.close(); }
});
