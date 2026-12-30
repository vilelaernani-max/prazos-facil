// Leva B da auditoria da Muse (30/12/2026): o que só se prova na tela. Relógio fixo; cada teste falhava na cabeça beb0aea.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { servir, abrirNavegador } from "./ajuda.mjs";

const require = createRequire(import.meta.url);
const Backup = require("../../src/backup.js");
let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

const ITEM = { id: "i1", texto: "Geladeira", criadoEm: 1700000000000, atualizadoEm: 1700000000000 };
const arquivo = (dados) => Backup.exportar(dados, { app: "prazos-facil", versaoApp: "0.1.1", criadoEm: "2026-12-30T10:00:00-03:00" });

async function abrir(init) {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR" });
  await contexto.clock.install({ time: new Date("2026-12-30T13:00:00Z") });
  if (init) await contexto.addInitScript(init);
  const p = await contexto.newPage();
  p.problemas = [];
  p.on("pageerror", (e) => p.problemas.push("erro de página: " + e.message));
  await p.goto(site.url + "#/backup");
  await p.waitForSelector('html[data-pronto="1"]');
  await p.waitForSelector("#sec-backup:not([hidden])");
  return { contexto, p };
}
const restaurar = (p, texto) => p.setInputFiles("#arquivo-backup", { name: "b.json", mimeType: "application/json", buffer: Buffer.from(texto) });

test("B11: restaurar backup com lista de versão futura avisa, antes de confirmar, que ela não será restaurada", async () => {
  const { contexto, p } = await abrir();
  try {
    await restaurar(p, arquivo({ itens: [ITEM], garantias: [], assinaturas: [{ id: "a1" }], vistas: [] }));
    await p.waitForSelector("#confirmar-restauro");
    const texto = await p.textContent("#confirmar-restauro");
    assert.match(texto, /não conhece e NÃO serão restauradas: assinaturas/);
    await p.click("#btn-cancelar-restauro");
    // sem lista desconhecida: nenhum aviso a mais
    await restaurar(p, arquivo({ itens: [ITEM], vistas: [] }));
    await p.waitForSelector("#confirmar-restauro");
    assert.doesNotMatch(await p.textContent("#confirmar-restauro"), /NÃO serão restauradas/);
    assert.deepEqual(p.problemas, []);
  } finally { await contexto.close(); }
});

test("B28: restaurar com o localStorage cheio avisa que as decisões 'Já resolvi' não foram guardadas (e ainda restaura)", async () => {
  const { contexto, p } = await abrir(() => { const antes = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) { if (/decisoes-vistas/.test(k)) throw new DOMException("cheio", "QuotaExceededError"); return antes.call(this, k, v); }; });
  try {
    await restaurar(p, arquivo({ itens: [ITEM], vistas: ["prazo:c1:2027-01-01"] }));
    await p.waitForSelector("#btn-substituir");
    await p.click("#btn-substituir");
    await p.waitForFunction(() => /Restaurado|restaurad/i.test(document.getElementById("status").textContent));
    assert.match(await p.textContent("#status"), /não deu para guardar neste aparelho as decisões/);
    assert.equal(await p.getAttribute("#status", "role"), "alert");
    assert.equal(await p.evaluate(async () => (await Armazenamento.contar()).itens), 1, "o restauro valeu");
  } finally { await contexto.close(); }
});

test("B25: restaurar 6 itens no plano grátis é recusado na tela e nada muda", async () => {
  const { contexto, p } = await abrir();
  try {
    const itens = Array.from({ length: 6 }, (_, i) => ({ ...ITEM, id: "i" + i, texto: "Item " + i }));
    await restaurar(p, arquivo({ itens }));
    await p.waitForSelector("#btn-substituir");
    await p.click("#btn-substituir");
    await p.waitForFunction(() => /plano grátis guarda \(até 5\)/.test(document.getElementById("status").textContent) && /Restaurar assinatura/.test(document.getElementById("status").textContent));
    assert.equal(await p.getAttribute("#status", "role"), "alert");
    assert.equal(await p.evaluate(async () => (await Armazenamento.contar()).itens), 0);
  } finally { await contexto.close(); }
});
