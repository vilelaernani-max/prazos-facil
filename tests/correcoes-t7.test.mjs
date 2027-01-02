// Leva de correções antes do dossiê (T-7): as partes que rodam sem navegador. Os testes de tela estão em tests/e2e/correcoes-t7.e2e.mjs.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Prazos = require("../src/prazos.js");
const Backup = require("../src/backup.js");

test("ataque B2: a chave da Decisão de garantia traz o tipo (legal e estendida no mesmo dia têm chaves diferentes) e a de chamado segue sem ele", () => {
  const item = { id: "i1", texto: "Geladeira", tipo: "compra", duravel: false, dataRecebimento: "2026-12-12" };
  const gar = [{ itemId: "i1", tipo: "estendida", inicio: "2026-12-12", fim: "2027-01-11" }];
  const r = Prazos.decisoesDosRegistros([item], gar, [{ id: "c1", prazo: "2026-12-22", protocolo: "P1" }], "2027-01-05");
  const g = r.filter((d) => d.tipo === "garantia").map((d) => d.chave);
  assert.deepEqual(g.sort(), ["garantia:estendida:i1:2027-01-11", "garantia:legal:i1:2027-01-11"]);
  assert.deepEqual(r.filter((d) => d.tipo === "prazo").map((d) => d.chave), ["prazo:c1:2026-12-22"]);
});

test("ataque M2: Backup.pertoDoTeto liga em 80% de 50 MiB (inclusive) e a recusa de backup grande diz o tamanho em MB", () => {
  const LIM = Backup.LIMITE_BYTES, oitenta = LIM * 0.8;
  assert.deepEqual([Backup.pertoDoTeto(0), Backup.pertoDoTeto(oitenta - 1), Backup.pertoDoTeto(oitenta), Backup.pertoDoTeto(LIM)], [false, false, true, true]);
  const grande = { itens: [{ id: "s1", texto: "x".repeat(LIM + 10) }] };
  assert.throws(() => Backup.exportar(grande, { app: "prazos-facil" }), /\(5\d MB; o limite é 50 MB\)/);
});

test("T-7 (peso): as peças TARDIO existem, não estão no CASCO, a instalação não espera por elas e a busca as guarda no cache", async () => {
  const { readFileSync, existsSync } = await import("node:fs");
  const sw = readFileSync(new URL("../sw.js", import.meta.url), "utf8");
  const lista = (nome) => [...sw.match(new RegExp("const " + nome + " = \\[([\\s\\S]*?)\\];"))[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  const tardio = lista("TARDIO"), casco = lista("CASCO");
  ["src/dossie.js", "src/ics.js", "src/idiomas/sob-demanda/dossie.js"].forEach((u) => assert.ok(tardio.includes(u), u + " segue na lista TARDIO"));
  tardio.forEach((u) => { assert.ok(existsSync(new URL("../" + u, import.meta.url)), u + " existe"); assert.ok(!casco.includes(u), u + " fora do CASCO"); });
  assert.match(sw, /addAll\(CASCO[^\n]*\.then\(\(\) => \{ c\.addAll\(TARDIO[^\n]*\.catch\(\(\) => \{[^}]*\}\)/, "TARDIO entra depois do CASCO, sem bloquear nem derrubar a instalação");
  assert.match(sw, /TARDIO\.some\([^\n]*caches\.open\(CACHE\)\.then\(\(c\) => c\.put/, "a busca de uma peça TARDIO a guarda no cache");
});
