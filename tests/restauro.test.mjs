import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const R = require("../src/restauro.js");

test("formatarData: só formato fixo passa; o resto nunca é mostrado", () => {
  const tabela = [
    ["2026-11-01T10:05:00-03:00", "01/11/2026 às 10:05"], ["2026-12-31T23:59:59-03:00", "31/12/2026 às 23:59"], ["2027-01-01T00:00:00-03:00", "01/01/2027 às 00:00"],
    ["2028-02-29T12:00:00Z", "29/02/2028 às 12:00"], ["2026-11-01", "01/11/2026"],
    ["2027-02-29T12:00:00Z", "data não informada"], ["2026-13-01", "data não informada"], ["2026-11-31", "data não informada"], ["1800-01-01", "data não informada"],
    ["2026-11-01T25:00:00Z", "data não informada"], ["2026-11-01T10:61:00Z", "data não informada"], ["<b>x</b>", "data não informada"],
    ["2026-11-01T10:05:00-03:00<script>", "data não informada"], ["", "data não informada"], [null, "data não informada"], [5, "data não informada"],
    ["x".repeat(5000), "data não informada"]
  ];
  for (const [entrada, esperado] of tabela) assert.equal(R.formatarData(entrada), esperado, JSON.stringify(entrada).slice(0, 60));
});

test("descrever: mostra contagem do arquivo, data e o que será substituído", () => {
  assert.equal(R.descrever(3, 2, "2026-11-01T10:05:00-03:00"),
    "O arquivo traz 3 itens, criado em 01/11/2026 às 10:05. Restaurar substitui tudo o que está neste aparelho (2 itens).");
  assert.match(R.descrever(1, 1, ""), /traz 1 item, criado em data não informada\..*\(1 item\)/);
  assert.match(R.descrever(0, 0, "2026-11-01"), /traz 0 itens.*nada será apagado/);
});

test("formatarData: fuso só de -14:00 a +14:00 com minutos 00 a 59 (ou Z); '+99:99' nunca passa", () => {
  const ok = ["+00:00", "-03:00", "+05:30", "+14:00", "-14:00", "+09:59", "Z"];
  const ruim = ["+99:99", "+15:00", "-24:00", "+14:60", "+23:00", "-19:00", "+1:00", "+0300"];
  for (const f of ok) assert.equal(R.formatarData("2026-11-01T10:05:00" + f), "01/11/2026 às 10:05", f);
  for (const f of ruim) assert.equal(R.formatarData("2026-11-01T10:05:00" + f), "data não informada", f);
});
