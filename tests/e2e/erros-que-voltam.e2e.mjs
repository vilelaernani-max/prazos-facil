// Contrato 1 do molde (APP-MOLDE, docs/ERROS-QUE-VOLTAM.md): a mesma garantia dá a mesma data de fim em toda saída que a mostra.
// Saídas reais, no navegador: a tela do item, o dossiê em PDF (a prévia), o arquivo .ics da agenda e o backup exportado, apagado e restaurado.
// A saída do contrato é síncrona: o teste lê tudo antes e o contrato só compara.
import { test, before, after } from "node:test";
import { readFileSync } from "node:fs";
import { servir, abrirNavegador } from "./ajuda.mjs";
import { mesmoCasoTodasAsSaidas, exigir } from "../apoio/erros-que-voltam.mjs";

let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

// fim esperado, escrito à mão (calendário), por caso
const CASOS = [
  { nome: "contratual de 12 meses", tipo: "contratual", fim: "2028-03-10", garantia: { tipo: "contratual", inicio: "2027-03-10", meses: 12 } },
  { nome: "contratual de 1 mês começando dia 31", tipo: "contratual", fim: "2027-02-28", garantia: { tipo: "contratual", inicio: "2027-01-31", meses: 1 } },
  { nome: "estendida com data de fim digitada", tipo: "estendida", fim: "2029-12-31", garantia: { tipo: "estendida", inicio: "2027-03-10", fim: "2029-12-31" } },
  { nome: "legal de produto durável (90 dias)", tipo: "legal", fim: "2027-06-08", garantia: null, duravel: true },
  { nome: "legal de produto não durável (30 dias)", tipo: "legal", fim: "2027-04-09", garantia: null, duravel: false },
];
const dmaParaIso = (s) => { const m = /(\d{2})\/(\d{2})\/(\d{4})/.exec(s); return m ? `${m[3]}-${m[2]}-${m[1]}` : "sem data: " + s; };

async function abrir() {
  const contexto = await navegador.newContext({ viewport: { width: 390, height: 844 }, acceptDownloads: true, serviceWorkers: "block", timezoneId: "America/Sao_Paulo", locale: "pt-BR" });
  await contexto.addInitScript(() => { Object.defineProperty(navigator, "pdfViewerEnabled", { get: () => false }); });
  const pagina = await contexto.newPage();
  await pagina.goto(site.url); await pagina.waitForSelector('html[data-pronto="1"]');
  await pagina.evaluate(() => { AppMolde.plano = "pago"; });
  return { contexto, pagina };
}
async function ir(pagina, hash) {
  await pagina.evaluate((h) => { location.hash = h; }, hash);
  await pagina.waitForFunction((h) => location.hash === h && document.documentElement.getAttribute("data-pronto") === "1", hash);
  await pagina.waitForFunction(() => document.querySelector("#tela").children.length > 0);
}
const semear = (pagina, fn, arg) => pagina.evaluate(`(async () => { const arg = ${JSON.stringify(arg ?? null)}; ${fn} })()`);

// Lê o que cada saída mostra para a garantia do `tipo` do caso. Devolve { tela, pdf, mensagem, copia } em AAAA-MM-DD.
async function ler(pagina0, c) {
  let pagina = pagina0;
  const id = await semear(pagina, "return (await Dados.criarItem({ tipo: 'compra', texto: 'Geladeira', dataCompra: '2027-03-08', dataRecebimento: '2027-03-10', duravel: arg.duravel !== false }, { plano: 'pago' })).id;", { duravel: c.duravel });
  if (c.garantia) await semear(pagina, "await Dados.criarGarantia(arg.id, arg.g);", { id, g: c.garantia });
  const fimDaTela = async () => {
    await ir(pagina, "#/item/" + id);
    return dmaParaIso(await pagina.locator(`#lista-garantias li[data-garantia="${c.tipo}"]`).first().innerText().then((t) => (t.split("\n").filter((x) => /\d{2}\/\d{2}\/\d{4}/.test(x)).pop() || "")));
  };
  const saida = { tela: await fimDaTela() };
  // .ics: DTSTART é o dia do fim da garantia
  const [dl] = await Promise.all([pagina.waitForEvent("download"), pagina.locator(`#lista-garantias li[data-garantia="${c.tipo}"] [data-acao="agenda"]`).first().click()]);
  const ics = readFileSync(await dl.path(), "utf8"), m = /DTSTART;VALUE=DATE:(\d{4})(\d{2})(\d{2})/.exec(ics);
  saida.mensagem = m ? `${m[1]}-${m[2]}-${m[3]}` : "sem DTSTART";
  // dossiê em PDF: a linha "Garantia <tipo>: de <início> até <fim>."
  await pagina.click('[data-acao="dossie"]'); await pagina.waitForSelector("#previa-pdf .dossie-pagina");
  const linhas = await pagina.evaluate(() => [...document.querySelectorAll("#previa-pdf .dossie-linha")].map((l) => l.textContent));
  const nome = { legal: "legal", contratual: "contratual", estendida: "estendida" }[c.tipo];
  const lin = linhas.find((l) => new RegExp("^Garantia " + nome + ":", "i").test(l));
  saida.pdf = lin ? dmaParaIso(lin.split("até").pop()) : "sem a linha da garantia: " + linhas.slice(0, 6).join(" | ");
  await pagina.click("#previa-pdf-fechar");
  // backup: exporta, apaga tudo, restaura e lê a tela de novo
  // aba nova no mesmo navegador (os dados são os mesmos): a anterior ficou com o .ics e o dossiê em curso
  pagina = await pagina.context().newPage(); await pagina.goto(site.url); await pagina.waitForSelector('html[data-pronto="1"]'); await pagina.evaluate(() => { AppMolde.plano = "pago"; location.hash = "#/backup"; }); await pagina.waitForSelector("#btn-exportar", { state: "visible" });
  const [baixou] = await Promise.all([pagina.waitForEvent("download", { timeout: 8000 }), pagina.click("#btn-exportar")]).catch(async (e) => { throw new Error(e.message.split("\n")[0] + " | status: " + await pagina.innerText("#status") + " | url " + pagina.url()); });
  const texto = readFileSync(await baixou.path(), "utf8");
  await pagina.evaluate(async () => { await Armazenamento.apagarTudo({ esperado: (await Armazenamento.contarTudo()).assinatura }); });
  await pagina.setInputFiles("#arquivo-backup", { name: "copia.json", mimeType: "application/json", buffer: Buffer.from(texto) });
  await pagina.waitForSelector("#btn-substituir"); await pagina.click("#btn-substituir");
  await pagina.waitForFunction(() => /restaurado/i.test(document.getElementById("status").textContent), null, { timeout: 15000 });
  saida.copia = await fimDaTela();
  await semear(pagina, "await Armazenamento.apagarTudo({ esperado: (await Armazenamento.contarTudo()).assinatura });");
  await pagina.close();
  return saida;
}

test("a mesma garantia dá a mesma data de fim na tela, no dossiê, no arquivo de agenda e no backup restaurado (contrato 1 do molde)", async () => {
  const { contexto, pagina } = await abrir();
  const lidos = {};
  try { for (const c of CASOS) lidos[c.nome] = await ler(pagina, c); } finally { await contexto.close(); }
  exigir(mesmoCasoTodasAsSaidas({
    casos: CASOS.map((c) => ({ nome: c.nome, entrada: c })),
    saidas: { tela: (c) => lidos[c.nome].tela, pdf: (c) => lidos[c.nome].pdf, mensagem: (c) => lidos[c.nome].mensagem, copia: (c) => lidos[c.nome].copia },
    naoTem: {
      recibo: "o app não emite recibo: guarda a nota e a garantia do que a pessoa comprou",
      planilha: "o app não exporta planilha; a saída em arquivo é o backup JSON (copia) e o PDF do dossiê",
      servidor: "sem servidor: os dados ficam só no aparelho (IndexedDB); o Drive é só futuro",
    },
  }), "garantia");
  for (const c of CASOS) if (lidos[c.nome].tela !== c.fim) throw new Error(`${c.nome}: a data certa é ${c.fim} e a tela mostra ${lidos[c.nome].tela}`);
});
