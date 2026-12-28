import { test } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Datas = require("../src/datas.js");

test("hojeLocal usa os componentes locais da data", () => {
  assert.equal(Datas.hojeLocal(new Date(2026, 10, 1, 23, 30)), "2026-11-01");
  assert.equal(Datas.hojeLocal(new Date(2026, 0, 5, 0, 5)), "2026-01-05");
});

test("em UTC−3, 22:30 do dia 1 continua dia 1 (UTC já seria dia 2)", () => {
  const codigo =
    "const D=require(process.argv[1]);" +
    "const d=new Date('2026-11-02T01:30:00Z');" +
    "process.stdout.write(D.hojeLocal(d)+'|'+D.agoraLocalISO(d)+'|'+d.toISOString().slice(0,10))";
  const caminho = new URL("../src/datas.js", import.meta.url).pathname;
  const saida = execFileSync(process.execPath, ["-e", codigo, caminho], {
    env: { ...process.env, TZ: "America/Sao_Paulo" }
  }).toString();
  assert.equal(saida, "2026-11-01|2026-11-01T22:30:00-03:00|2026-11-02");
});

test("agoraLocalISO traz o deslocamento do fuso, inclusive fracionário", () => {
  const codigo =
    "const D=require(process.argv[1]);process.stdout.write(D.agoraLocalISO(new Date('2026-11-01T12:00:00Z')))";
  const caminho = new URL("../src/datas.js", import.meta.url).pathname;
  const saida = execFileSync(process.execPath, ["-e", codigo, caminho], {
    env: { ...process.env, TZ: "Asia/Kolkata" }
  }).toString();
  assert.equal(saida, "2026-11-01T17:30:00+05:30");
});
