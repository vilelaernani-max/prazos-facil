// 0.10.0 (CA-100-10 a CA-100-12): a suíte de termos de VERDADE, numa cópia mínima do repositório com o arquivo do app criado, como o app herdeiro faz.
// Prova que as asserções que só valem para a lista do molde não olham a lista do app (defeito achado no ataque da 0.10.0).
import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, writeFileSync, rmSync, cpSync, mkdirSync, readFileSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const COPIAR = ["tests/termos.test.mjs", "tests/apoio/termos.mjs", "tests/apoio/termos-proibidos.json", "tests/apoio/termos-proibidos-do-app.exemplo.json", "src/idiomas", "index.html", "404.html", "novidades.json", "manifest.webmanifest", "docs/IDIOMAS.md"];
const nomes = ["alfa", "bravo", "charlie", "delta", "eco", "foxtrote", "golfe", "hotel", "india", "julieta", "kilo", "lima", "mike", "novembro", "oscar"];

// Roda `node --test tests/termos.test.mjs` na cópia, com `arquivoDoApp` (objeto) gravado como tests/apoio/termos-proibidos-do-app.json.
function rodar(arquivoDoApp, extra = () => {}) {
  const d = mkdtempSync(path.join(tmpdir(), "molde-termos-app-real-"));
  try {
    for (const rel of COPIAR) { mkdirSync(path.dirname(path.join(d, rel)), { recursive: true }); cpSync(path.join(RAIZ, rel), path.join(d, rel), { recursive: true }); }
    if (arquivoDoApp) writeFileSync(path.join(d, "tests/apoio/termos-proibidos-do-app.json"), typeof arquivoDoApp === "string" ? arquivoDoApp : JSON.stringify(arquivoDoApp));
    extra(d);
    const env = { ...process.env }; for (const k of Object.keys(env)) if (k.startsWith("NODE_TEST")) delete env[k];
    const r = spawnSync(process.execPath, ["--test", "tests/termos.test.mjs"], { cwd: d, env, encoding: "utf8" });
    return { codigo: r.status, saida: r.stdout + r.stderr, falhas: (r.stdout.match(/^not ok .*/gm) || []) };
  } finally { rmSync(d, { recursive: true, force: true }); }
}
const termo = (p) => ({ proibido: p, use: "viagem", motivo: "A palavra do produto do app." });

test("CA-100-10: app com 1 termo, com o exemplo copiado para o nome real e com 15 termos: a suíte de termos passa inteira", () => {
  const casos = {
    "um termo": { termos: [termo("zebrinha")] },
    "o exemplo copiado como manda o docs/IDIOMAS.md": JSON.parse(readFileSync(path.join(RAIZ, "tests/apoio/termos-proibidos-do-app.exemplo.json"), "utf8")),
    "15 termos": { termos: nomes.map((n) => termo(n + "zz")) }
  };
  for (const [nome, arq] of Object.entries(casos)) { const r = rodar(arq); assert.equal(r.codigo, 0, nome + ": " + r.falhas.join(" | ") + "\n" + r.saida.slice(-600)); }
});

test("CA-100-10: sem o arquivo do app a suíte também passa (o molde puro), e o termo do app que aparece num texto é acusado na varredura", () => {
  assert.equal(rodar(null).codigo, 0);
  const r = rodar({ termos: [termo("Aparência")] });   // "Aparência" está no catálogo do molde (o manifest já não diz "Molde da fábrica de apps"): a varredura tem de acusar
  assert.notEqual(r.codigo, 0);
  assert.deepEqual(r.falhas.map((f) => f.replace(/^not ok \d+ - /, "").slice(0, 40)), ["CA-100-11: nenhum catálogo de src/idioma"], "só a varredura cai, e nenhuma asserção do molde");
});

test("CA-100-10: nome torto do arquivo do app e JSON inválido derrubam a suíte dizendo qual arquivo", () => {
  const torto = rodar({ termos: [termo("zebrinha")] }, (d) => cpSync(path.join(d, "tests/apoio/termos-proibidos-do-app.json"), path.join(d, "tests/apoio/termo-proibidos-do-app.json")));
  assert.notEqual(torto.codigo, 0); assert.match(torto.saida, /termo-proibidos-do-app\.json: nome fora do padrão/);
  const ruim = rodar("{ ruim");
  assert.notEqual(ruim.codigo, 0); assert.match(ruim.saida, /termos-proibidos-do-app\.json: JSON inválido/);
});
