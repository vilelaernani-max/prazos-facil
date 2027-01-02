import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servirHospedeira as servir, abrirNavegador, TELAS } from "./ajuda.mjs";

const SAIDA = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../test-results");
mkdirSync(SAIDA, { recursive: true });

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

async function abrir(tela, extra = {}) {
  const contexto = await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, deviceScaleFactor: 1, serviceWorkers: "allow", ...extra });
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  pagina.on("requestfailed", (r) => problemas.push("requisição falhou: " + r.url()));
  await pagina.goto(site.url);
  await pagina.waitForSelector("#versao");
  return { contexto, pagina, problemas };
}

for (const tela of TELAS) {
  test(`[${tela.nome}] abre sem erro, mostra a versão e não rola na horizontal`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela);
    try {
      const versao = (await pagina.textContent("#versao")).trim();
      assert.match(versao, /^v\d+\.\d+\.\d+$/);
      const { sw, cw } = await pagina.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      assert.ok(sw <= cw, `rolagem horizontal: scrollWidth ${sw} > clientWidth ${cw}`);
      assert.deepEqual(problemas, []);
      await pagina.screenshot({ path: path.join(SAIDA, `molde-${tela.nome}.png`), animations: "disabled" });
    } finally { await contexto.close(); }
  });

  test(`[${tela.nome}] o primeiro Tab cai no "Pular para o conteúdo", que aparece inteiro e leva o foco ao main`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela);
    try {
      const caixa = () => pagina.evaluate(() => {
        const r = document.querySelector("a.pular").getBoundingClientRect();
        return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, larg: innerWidth, alt: innerHeight };
      });
      const escondido = await caixa();
      assert.ok(escondido.bottom <= 0, "antes do Tab o link fica fora da vista: bottom " + escondido.bottom);
      await pagina.keyboard.press("Tab");
      const focado = await pagina.evaluate(() => ({ classe: document.activeElement.className, texto: document.activeElement.textContent.trim() }));
      assert.deepEqual(focado, { classe: "pular", texto: "Pular para o conteúdo" });
      await pagina.waitForFunction(() => document.querySelector("a.pular").getBoundingClientRect().top >= 0);
      const visivel = await caixa();
      assert.ok(visivel.top >= 0 && visivel.left >= 0 && visivel.right <= visivel.larg && visivel.bottom <= visivel.alt, "com foco o link aparece inteiro: " + JSON.stringify(visivel));
      const antes = await pagina.evaluate(() => location.href);
      await pagina.keyboard.press("Enter");
      const depois = await pagina.evaluate(() => ({ id: document.activeElement.id, tag: document.activeElement.tagName, href: location.href, anel: getComputedStyle(document.activeElement).outlineStyle }));
      assert.deepEqual([depois.tag, depois.id, depois.href, depois.anel], ["MAIN", "app", antes, "none"]);
      const { sw, cw } = await pagina.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
      assert.ok(sw <= cw, `rolagem horizontal: scrollWidth ${sw} > clientWidth ${cw}`);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });

  test(`[${tela.nome}] todo controle interativo tem pelo menos 44 px de altura`, async () => {
    const { contexto, pagina } = await abrir(tela);
    try {
      const pequenos = await pagina.evaluate(() =>
        [...document.querySelectorAll("button, input:not([type=hidden]), select, textarea, a[href], [role=button]")]
          .filter((el) => el.checkVisibility())
          .map((el) => ({ el: el.tagName.toLowerCase() + (el.id ? "#" + el.id : ""), h: el.getBoundingClientRect().height }))
          .filter((x) => x.h < 44));
      assert.deepEqual(pequenos, []);
      const total = await pagina.evaluate(() => [...document.querySelectorAll("button")].filter((el) => el.checkVisibility()).length);
      assert.ok(total >= 2, "o teste precisa ter controles reais para medir");
    } finally { await contexto.close(); }
  });
}

test("a CSP impede script e manipulador inline injetados (XSS)", async () => {
  const { contexto, pagina } = await abrir(TELAS[1]);
  try {
    const violacoes = await pagina.evaluate(async () => {
      const lista = [];
      document.addEventListener("securitypolicyviolation", (e) => lista.push(e.violatedDirective));
      document.getElementById("app").innerHTML = '<img src="x" onerror="window.__xss=1">';
      const s = document.createElement("script");
      s.textContent = "window.__xss2=1";
      document.body.appendChild(s);
      await new Promise((r) => setTimeout(r, 300));
      return { lista, xss: window.__xss, xss2: window.__xss2 };
    });
    assert.equal(violacoes.xss, undefined);
    assert.equal(violacoes.xss2, undefined);
    assert.ok(violacoes.lista.length >= 1, "a CSP deveria ter registrado violação");
  } finally { await contexto.close(); }
});

test("abre offline depois da primeira visita (service worker)", async () => {
  const { contexto, pagina } = await abrir(TELAS[1]);
  try {
    await pagina.evaluate(() => navigator.serviceWorker.ready);
    await pagina.reload();
    await pagina.waitForFunction(() => !!navigator.serviceWorker.controller);
    await contexto.setOffline(true);
    const falhas = [];
    pagina.on("requestfailed", (r) => falhas.push(r.url()));
    await pagina.reload();
    await pagina.waitForSelector("#versao");
    assert.match((await pagina.textContent("#versao")).trim(), /^v\d+\.\d+\.\d+$/);
    assert.deepEqual(falhas, [], "recursos que não abriram offline");
    const folha = await pagina.evaluate(() => getComputedStyle(document.querySelector(".topo")).display);
    assert.equal(folha, "flex", "o CSS não foi aplicado offline");
  } finally { await contexto.close(); }
});

test("tema: padrão claro mesmo com o sistema em escuro; o botão Escuro troca e a escolha sobrevive ao recarregar", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], { colorScheme: "dark" });
  try {
    const estado = () => pagina.evaluate(() => ({
      tema: document.documentElement.getAttribute("data-theme"),
      fundo: getComputedStyle(document.body).backgroundColor,
      meta: document.querySelector('meta[name="theme-color"]').content,
      claro: document.getElementById("tema-claro").getAttribute("aria-pressed"),
      escuro: document.getElementById("tema-escuro").getAttribute("aria-pressed")
    }));
    const a = await estado();
    assert.deepEqual([a.tema, a.fundo, a.meta, a.claro, a.escuro], ["light", "rgb(238, 243, 241)", "#47650B", "true", "false"]);
    await pagina.click("#tema-escuro");
    const b = await estado();
    assert.deepEqual([b.tema, b.fundo, b.meta, b.claro, b.escuro], ["dark", "rgb(17, 28, 24)", "#111C18", "false", "true"]);
    await pagina.reload();
    await pagina.waitForSelector("#versao");
    assert.equal((await estado()).tema, "dark");
    await pagina.click("#tema-claro");
    assert.equal((await estado()).tema, "light");
  } finally { await contexto.close(); }
});

test("as fontes da família carregam de verdade (Bricolage no título, Atkinson no corpo)", async () => {
  const { contexto, pagina } = await abrir(TELAS[1]);
  try {
    await pagina.evaluate(() => document.fonts.ready);
    const r = await pagina.evaluate(() => ({
      titulo: document.fonts.check('700 1.3rem "Bricolage Grotesque"'),
      corpo: document.fonts.check('400 1rem "Atkinson Hyperlegible"'),
      carregadas: [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family.replace(/"/g, "")).sort()
    }));
    assert.ok(r.titulo && r.corpo);
    assert.ok(r.carregadas.includes("Bricolage Grotesque"), "Bricolage não carregou: " + r.carregadas);
    assert.ok(r.carregadas.includes("Atkinson Hyperlegible"), "Atkinson não carregou: " + r.carregadas);
  } finally { await contexto.close(); }
});

test("backup pela tela: exporta, restaura o mesmo arquivo e recusa arquivo forjado", async () => {
  const { contexto, pagina } = await abrir(TELAS[1], { acceptDownloads: true });
  try {
    const [download] = await Promise.all([pagina.waitForEvent("download"), pagina.click("#btn-exportar")]);
    assert.match(download.suggestedFilename(), /^prazos-facil-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const caminho = path.join(SAIDA, "backup-exportado.json");
    await download.saveAs(caminho);
    const conteudo = JSON.parse(readFileSync(caminho, "utf8"));
    assert.equal(conteudo.app, "prazos-facil");
    assert.equal(conteudo.formato, 1);

    await pagina.setInputFiles("#arquivo-backup", caminho);
    await pagina.click("#btn-substituir"); // restaurar agora pede confirmação na página (0.2.0)
    await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("restaurado"));

    const forjado = path.join(SAIDA, "backup-forjado.json");
    writeFileSync(forjado, JSON.stringify({ app: "outro-app", formato: 1, dados: {} }));
    await pagina.setInputFiles("#arquivo-backup", forjado);
    await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("recusado"));
    assert.match(await pagina.textContent("#status"), /outro app/);

    const proto = path.join(SAIDA, "backup-proto.json");
    writeFileSync(proto, '{"app":"prazos-facil","formato":1,"dados":{"__proto__":{"x":1}}}');
    await pagina.setInputFiles("#arquivo-backup", proto);
    await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("proibidas"));
    assert.equal(await pagina.evaluate(() => ({}).x), undefined);
  } finally { await contexto.close(); }
});
