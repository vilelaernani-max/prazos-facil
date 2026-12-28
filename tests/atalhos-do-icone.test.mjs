// Regra 21 (interface): atalho ao segurar o ícone (shortcuts no manifest). A conferência da demonstração do Repositório SoluFácil: de 2 a 4 atalhos,
// nenhum que apague, pague ou envie, todos dentro do app e abrindo algo que existe no index.html.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const PERIGO = /apag|exclu|remov|pagar|pague|pagamento|enviar|envie/i;

export function conferirAtalhos(manifest, html) {
  const atalhos = manifest.shortcuts;
  if (!Array.isArray(atalhos)) return ["o manifest não tem shortcuts"];
  const problemas = [];
  if (atalhos.length < 2 || atalhos.length > 4) problemas.push("de 2 a 4 atalhos, tem " + atalhos.length);
  for (const a of atalhos) {
    if (typeof a.name !== "string" || !a.name.trim()) { problemas.push("atalho sem nome"); continue; }
    if (PERIGO.test(a.name + " " + a.url)) problemas.push(`"${a.name}": atalho que apaga, paga ou envia`);
    if ("icons" in a) problemas.push(`"${a.name}": o ícone do atalho só entra com o sim do Ernani`);
    let u;
    try { u = new URL(a.url, "https://app.exemplo.test/"); } catch { problemas.push(`"${a.name}": endereço inválido`); continue; }
    if (u.origin !== "https://app.exemplo.test" || a.url.startsWith("/") || /^[a-z]+:/i.test(a.url)) { problemas.push(`"${a.name}": o atalho tem de ficar dentro do app`); continue; }
    const ancora = decodeURIComponent(u.hash.slice(1));
    if (ancora.startsWith("/")) continue; // rota do roteador do app (#/item/novo): não é id, e o e2e abre cada uma
    if (ancora && !new RegExp(`\\bid="${ancora.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}"`).test(html)) problemas.push(`"${a.name}": a âncora #${ancora} não existe no index.html`);
  }
  return problemas;
}

test("o manifest do molde tem de 2 a 4 atalhos, sem ação perigosa, dentro do app e com âncora que existe", () => {
  assert.deepEqual(conferirAtalhos(JSON.parse(ler("manifest.webmanifest")), ler("index.html")), []);
});

test("a conferência pega cada defeito (o atalho ruim não passa)", () => {
  const html = '<input id="item-texto"><h2 id="t-backup">';
  const bom = [{ name: "Novo item", url: "./#item-texto" }, { name: "Backup", url: "./#t-backup" }];
  assert.deepEqual(conferirAtalhos({ shortcuts: bom }, html), []);
  assert.match(conferirAtalhos({}, html)[0], /não tem shortcuts/);
  assert.match(conferirAtalhos({ shortcuts: [bom[0]] }, html)[0], /de 2 a 4/);
  assert.match(conferirAtalhos({ shortcuts: [...bom, ...bom, ...bom] }, html)[0], /de 2 a 4/);
  assert.match(conferirAtalhos({ shortcuts: [bom[0], { name: "Apagar tudo", url: "./#t-backup" }] }, html).join(), /apaga, paga ou envia/);
  assert.match(conferirAtalhos({ shortcuts: [bom[0], { name: "Pagar", url: "./" }] }, html).join(), /apaga, paga ou envia/);
  assert.match(conferirAtalhos({ shortcuts: [bom[0], { name: "Fora", url: "https://outro.exemplo/" }] }, html).join(), /dentro do app/);
  assert.match(conferirAtalhos({ shortcuts: [bom[0], { name: "Raiz", url: "/#t-backup" }] }, html).join(), /dentro do app/);
  assert.match(conferirAtalhos({ shortcuts: [bom[0], { name: "Some", url: "./#nao-existe" }] }, html).join(), /não existe no index\.html/);
  assert.deepEqual(conferirAtalhos({ shortcuts: [bom[0], { name: "Rota", url: "./#/item/novo" }] }, html), []);
  assert.match(conferirAtalhos({ shortcuts: [bom[0], { name: "Com ícone", url: "./", icons: [] }] }, html).join(), /ícone do atalho/);
  assert.match(conferirAtalhos({ shortcuts: [bom[0], { name: "", url: "./" }] }, html).join(), /sem nome/);
});
