// Contrato 3 do molde (APP-MOLDE 0b65966, docs/ERROS-QUE-VOLTAM.md) para "Restaurar backup": cada resultado diz a sua frase.
// "parcial" não existe aqui: restaurar é tudo ou nada (o app recusa o arquivo que não fecha), então vem em naoSeAplica com o motivo.
// Cancelar tem dois caminhos, a confirmação e a janela da senha, e os dois dizem a mesma frase.
import { test, before, after } from "node:test";
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { cadaResultadoSuaFrase, exigir } from "../apoio/erros-que-voltam.mjs";

const FIXTURE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../fixtures/copia-0.1.0.json");
let site, navegador, pasta;
before(async () => { site = await servir(); navegador = await abrirNavegador(); pasta = mkdtempSync(path.join(tmpdir(), "contrato3-")); });
after(async () => { await navegador?.close(); await site?.fechar(); });

async function abrir() {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, serviceWorkers: "block", locale: "pt-BR" });
  const pagina = await contexto.newPage();
  await pagina.goto(site.url + "#/backup"); await pagina.waitForSelector('html[data-pronto="1"]'); await pagina.waitForSelector("#btn-exportar", { state: "visible" });
  return { contexto, pagina };
}
const status = async (pagina) => ({ frase: (await pagina.innerText("#status")).trim(), marcado: { erro: /\bbad\b/.test((await pagina.getAttribute("#status", "class")) || "") } });

async function coletar() {
  const saida = {};
  let { contexto, pagina } = await abrir();
  // arquivo com senha, feito pelo próprio app
  await pagina.evaluate(async () => { await Armazenamento.substituirTudo(Armazenamento.prepararImportacao({ itens: [{ id: "s001", texto: "do arquivo", criadoEm: 1700000000000, atualizadoEm: 1700000000000 }] })); });
  await pagina.click("#btn-senha"); await pagina.fill("#senha-1", "frase longa de teste"); await pagina.fill("#senha-2", "frase longa de teste");
  const [dl] = await Promise.all([pagina.waitForEvent("download"), pagina.click("#btn-exportar")]);
  const cifrado = path.join(pasta, "cifrado.json"); writeFileSync(cifrado, readFileSync(await dl.path(), "utf8"));
  await contexto.close();
  const ruim = path.join(pasta, "ruim.json"); writeFileSync(ruim, '{"isto":"nao e um backup"}');

  ({ contexto, pagina } = await abrir());
  await pagina.setInputFiles("#arquivo-backup", FIXTURE); await pagina.waitForSelector("#btn-substituir"); await pagina.click("#btn-substituir");
  await pagina.waitForFunction(() => /restaurado/i.test(document.getElementById("status").textContent), null, { timeout: 15000 });
  saida.ok = await status(pagina); await contexto.close();

  ({ contexto, pagina } = await abrir());
  await pagina.setInputFiles("#arquivo-backup", FIXTURE); await pagina.waitForSelector("#btn-cancelar-restauro"); await pagina.click("#btn-cancelar-restauro");
  await pagina.waitForFunction(() => document.getElementById("status").textContent.trim() !== ""); saida.cancelou = await status(pagina); await contexto.close();

  ({ contexto, pagina } = await abrir());
  await pagina.setInputFiles("#arquivo-backup", cifrado); await pagina.waitForSelector("#senha-abrir", { state: "visible" }); await pagina.click("#btn-cancelar-senha");
  await pagina.waitForFunction(() => document.getElementById("status").textContent.trim() !== ""); saida.cancelou_senha = await status(pagina); await contexto.close();

  ({ contexto, pagina } = await abrir());
  await pagina.setInputFiles("#arquivo-backup", ruim);
  await pagina.waitForFunction(() => document.getElementById("status").textContent.trim() !== ""); saida.falhou = await status(pagina); await contexto.close();
  return saida;
}

test("Restaurar backup: cada resultado diz a sua frase (contrato 3 do molde)", async () => {
  const c = await coletar();
  for (const k of ["cancelou", "cancelou_senha"]) {
    exigir(await cadaResultadoSuaFrase({
      acao: "restaurar backup (" + k + ")", forcar: async (r) => (r === "cancelou" ? c[k] : c[r]),
      naoSeAplica: { parcial: "restaurar é tudo ou nada: o app recusa o arquivo que não fecha, não existe restauração parcial" },
      esperado: {
        ok: { frase: /^Backup restaurado: /, marcado: { erro: false } },
        cancelou: { frase: /^Restauração cancelada\. Nada foi alterado\.$/, marcado: { erro: false } },
        falhou: { frase: /^Backup recusado: /, marcado: { erro: true } },
      },
    }), "restaurar backup " + k);
  }
});
