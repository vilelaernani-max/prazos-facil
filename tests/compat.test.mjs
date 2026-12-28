// Critério 19 da spec 0.3.0: o formato do backup não mudou. Backup feito na 0.2.1 restaura na 0.3.0, em qualquer fuso.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Backup = require("../src/backup.js");
const A = require("../src/armazenamento.js");
const R = require("../src/restauro.js");

// Arquivo exatamente como o app 0.2.1 exportava (envelope formato 1, dados.itens).
const BACKUP_0_2_1 = JSON.stringify({
  app: "prazos-facil", formato: 1, versaoApp: "0.2.1", criadoEm: "2026-11-28T10:05:00-03:00",
  dados: { itens: [
    { id: "a1", texto: "Cabo de reboque", criadoEm: 1795000000000, atualizadoEm: 1795000000001 },
    { id: "b2", texto: "Café com açúcar", criadoEm: 1795000000002, atualizadoEm: 1795000000002 }
  ] }
});

test("backup da 0.2.1: importa, valida os itens e mostra a mesma confirmação de antes", () => {
  const r = Backup.importar(BACKUP_0_2_1, { app: "prazos-facil" });
  assert.equal(r.ok, true);
  assert.equal(r.versaoApp, "0.2.1");
  const pacote = A.prepararImportacao(r.dados);
  assert.deepEqual(pacote.itens.map((i) => i.texto), ["Cabo de reboque", "Café com açúcar"]);
  assert.equal(R.descrever(pacote.itens.length, 1, r.criadoEm),
    "O arquivo traz 2 itens, criado em 28/11/2026 às 10:05. Restaurar substitui tudo o que está neste aparelho (1 item).");
  assert.equal(Backup.FORMATO_ATUAL, 1, "o formato do backup não muda nesta versão");
});

test("exportar da 0.3.0 mantém o envelope da 0.2.1 (mesmas chaves, mesmo formato)", () => {
  const novo = JSON.parse(Backup.exportar({ itens: [] }, { app: "prazos-facil", versaoApp: "0.3.0", criadoEm: "2026-12-06T10:00:00-03:00" }));
  const velho = JSON.parse(BACKUP_0_2_1);
  // 0.12.0 acrescentou `totais` e `selo` (só somam: o 0.2.1 e os antigos continuam abrindo); as chaves de antes ficam e na mesma ordem.
  assert.deepEqual(Object.keys(novo).filter((k) => !["totais", "selo"].includes(k)), Object.keys(velho));
  assert.equal(novo.formato, velho.formato);
});

test("a data do arquivo é a do texto, nunca convertida para o fuso do aparelho", () => {
  const original = process.env.TZ;
  try {
    for (const tz of ["America/Sao_Paulo", "Asia/Tokyo", "UTC", "Pacific/Kiritimati"]) {
      process.env.TZ = tz;
      assert.equal(R.formatarData("2026-11-01T02:05:00-03:00"), "01/11/2026 às 02:05", tz);
      assert.equal(R.formatarData("2026-12-31T23:59:00+14:00"), "31/12/2026 às 23:59", tz);
      assert.equal(R.formatarData("2027-01-01"), "01/01/2027", tz);
    }
  } finally { if (original === undefined) delete process.env.TZ; else process.env.TZ = original; }
});
