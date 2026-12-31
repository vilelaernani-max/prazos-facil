// Camada única do dinheiro (31/12/2026): o valor é guardado em centavos e toda conversão de centavos para reais e de volta mora em src/formatos.js e src/valor.js.
import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync, statSync } from "node:fs";
const require = createRequire(import.meta.url);
const Formatos = require("../src/formatos.js");

let sem = 777;
const sorteio = (n) => { sem = (sem * 1664525 + 1013904223) >>> 0; return sem % n; };

test("moedaDeCentavos escreve o mesmo que moeda(centavos / 100), em 20 mil valores", () => {
  for (let i = 0; i < 20000; i++) {
    const c = sorteio(100000000);
    assert.equal(Formatos.moedaDeCentavos(c), Formatos.moeda(c / 100));
  }
  assert.equal(Formatos.moedaDeCentavos(0), Formatos.moeda(0));
});

test("trava: nenhuma conta de centavos fora de formatos.js e valor.js", () => {
  const achados = [];
  (function andar(d) {
    for (const n of readdirSync(d)) {
      const p = d + n;
      if (statSync(p).isDirectory()) { if (n !== "idiomas") andar(p + "/"); continue; }
      if (!/\.js$/.test(n) || /\/(formatos|valor)\.js$/.test(p)) continue;
      readFileSync(p, "utf8").split("\n").forEach((l, i) => { if (/\b(valor|centavos)\w*\s*\/\s*100\b|\b(valor|centavos)\w*\s*\*\s*100\b/i.test(l.replace(/\/\/.*$/, ""))) achados.push(p.replace(/^.*\/src\//, "src/") + ":" + (i + 1)); });
    }
  })(new URL("../src/", import.meta.url).pathname);
  assert.deepEqual(achados, []);
});
