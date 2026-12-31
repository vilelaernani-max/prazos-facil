// Ponte de arquivos do Android (src/arquivo-nativo.js, 29/12/2026): com os plugins oficiais FALSOS (Filesystem e Share, no estilo de tests/cobranca-real),
// prova o que a ponte escreve (pasta, nome, bytes idênticos ao Blob que a web baixaria), o que faz com cancelar, sem espaço e plugin ausente, e que o pacote do Android a leva e a web não.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, mkdtempSync, existsSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { listaDo, montar } from "../tools/montar-web.mjs";
const require = createRequire(import.meta.url);
const Ponte = require("../src/arquivo-nativo.js");
const CAT = require("../src/idiomas/sob-demanda/arquivo-nativo.js");
const PT = CAT["pt-BR"];

// Um "aparelho": os dois plugins falsos, fiéis ao que o Java devolve (writeFile → { uri }; share cancelado rejeita "Share canceled").
function aparelho(op = {}) {
  const chamadas = [], arquivos = new Map();
  const Filesystem = {
    rmdir: async (a) => { chamadas.push(["rmdir", a]); if (op.rmdirFalha) throw new Error("Directory does not exist"); arquivos.clear(); },
    writeFile: async (a) => { chamadas.push(["writeFile", a]); if (op.escritaFalha) throw new Error(op.escritaFalha); arquivos.set(a.path, a.data); return { uri: "file:///data/user/0/app.prazosfacil/cache/" + a.path }; }
  };
  const Share = { share: async (a) => { chamadas.push(["share", a]); if (op.shareFalha) throw new Error(op.shareFalha); return {}; } };
  const raiz = { btoa, Idioma: { t: (k) => PT[k] ?? k }, Capacitor: { isNativePlatform: () => true, Plugins: op.semPlugins ? {} : { Filesystem, Share } } };
  return { chamadas, arquivos, ponte: Ponte.criar(raiz) };
}
const bytesDe = (b64) => Uint8Array.from(Buffer.from(b64, "base64"));

test("escreve na pasta de cache com o nome certo, bytes idênticos ao Blob (texto com acento, binário 0..255 e arquivo grande) e abre a folha de compartilhar com o arquivo", async () => {
  const todos = new Uint8Array(256).map((_, i) => i);
  const grande = new Uint8Array(300000).map((_, i) => (i * 7) % 251);
  for (const [nome, blob] of [["prazos-facil-backup-2026-12-29.json", new Blob(['{"app":"prazos-facil","itens":[{"texto":"Geladeira ção 😀"}]}'], { type: "application/json" })], ["dossie.pdf", new Blob([todos], { type: "application/pdf" })], ["grande.json", new Blob([grande])]]) {
    const { chamadas, arquivos, ponte } = aparelho();
    assert.equal(await ponte.salvar(blob, nome, "Titulo"), "feito");
    const w = chamadas.find((c) => c[0] === "writeFile")[1];
    assert.equal(w.path, "compartilhar/" + nome); assert.equal(w.directory, "CACHE"); assert.equal(w.encoding, undefined, "binário (base64), nunca texto");
    assert.deepEqual(bytesDe(arquivos.get(w.path)), new Uint8Array(await blob.arrayBuffer()), nome + ": byte a byte");
    const s = chamadas.find((c) => c[0] === "share")[1];
    assert.deepEqual(s.files, ["file:///data/user/0/app.prazosfacil/cache/compartilhar/" + nome]);
    assert.deepEqual(chamadas.map((c) => c[0]), ["rmdir", "writeFile", "share"], "limpa o arquivo anterior, escreve, só então compartilha");
  }
});

test("nome com barra não sai da pasta; nome do comprovante com espaço e acento segue inteiro", async () => {
  const { chamadas, ponte } = aparelho();
  await ponte.salvar(new Blob(["x"]), "../../etc/passwd");
  const partes = chamadas.find((c) => c[0] === "writeFile")[1].path.split("/");
  assert.equal(partes.length, 2); assert.ok(!partes.includes(".."), "fica dentro da pasta: " + partes.join("/"));
  const b = aparelho(); await b.ponte.salvar(new Blob(["x"]), "nota fiscal ç.jpg");
  assert.equal(b.chamadas.find((c) => c[0] === "writeFile")[1].path, "compartilhar/nota fiscal ç.jpg");
});

test("cancelar a folha de compartilhar é silêncio: devolve 'cancelado' e não lança", async () => {
  const { ponte } = aparelho({ shareFalha: "Share canceled" });
  assert.equal(await ponte.salvar(new Blob(["x"]), "a.json"), "cancelado");
});

test("sem espaço no aparelho: frase clara; outro erro de escrita: frase geral; nenhum texto técnico vaza", async () => {
  for (const [falha, esperado] of [["No space left on device", PT["nativo.erro-espaco"]], ["ENOSPC (No space left on device)", PT["nativo.erro-espaco"]], ["Unable to write file", PT["nativo.erro-arquivo"]]]) {
    const { chamadas, ponte } = aparelho({ escritaFalha: falha });
    await assert.rejects(ponte.salvar(new Blob(["x"]), "a.json"), (e) => e.message === esperado && !/ENOSPC|Unable|write/.test(e.message));
    assert.ok(!chamadas.some((c) => c[0] === "share"), "não abre a folha se a escrita falhou");
  }
  const sh = aparelho({ shareFalha: "Falha qualquer" });
  await assert.rejects(sh.ponte.salvar(new Blob(["x"]), "a.json"), (e) => e.message === PT["nativo.erro-arquivo"]);
});

test("sem a pasta antiga (rmdir falha) segue; plugin ausente dá a frase, sem escrever nada", async () => {
  const a = aparelho({ rmdirFalha: true });
  assert.equal(await a.ponte.salvar(new Blob(["x"]), "a.json"), "feito");
  const b = aparelho({ semPlugins: true });
  await assert.rejects(b.ponte.salvar(new Blob(["x"]), "a.json"), (e) => e.message === PT["nativo.erro-arquivo"]);
  assert.deepEqual(b.chamadas, []);
});

test("a peça está no TARDIO (nunca no CASCO), o pacote do Android a leva com o catálogo, e o index.html não a carrega", () => {
  const casco = listaDo("CASCO"), tardio = listaDo("TARDIO");
  for (const f of ["src/arquivo-nativo.js", "src/idiomas/sob-demanda/arquivo-nativo.js"]) { assert.ok(tardio.includes(f), f + " em TARDIO"); assert.ok(!casco.includes(f), f + " fora do CASCO"); assert.ok(existsSync(new URL("../" + f, import.meta.url))); }
  const d = mkdtempSync(join(tmpdir(), "pf-web-"));
  try { const lista = montar(d); for (const f of ["src/arquivo-nativo.js", "src/idiomas/sob-demanda/arquivo-nativo.js"]) { assert.ok(lista.includes(f), f + " no pacote"); assert.ok(existsSync(join(d, f))); } } finally { rmSync(d, { recursive: true, force: true }); }
  assert.ok(!/arquivo-nativo/.test(readFileSync(new URL("../index.html", import.meta.url), "utf8")), "a página inicial não carrega a ponte");
});
