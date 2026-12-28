// 0.7.0: backup com senha (docs/spec/0.7.0.md). A segunda implementação usa só node:crypto e a descrição da spec.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import nodeCrypto from "node:crypto";

const require = createRequire(import.meta.url);
const Backup = require("../src/backup.js");
const { t } = require("../src/idioma.js");
const APP = "app-teste";
const SENHA = "frase longa de teste";
const dados = { itens: [{ id: "a1", texto: "Estação A", criadoEm: 1, atualizadoEm: 1 }] };
const opcoes = { app: APP, versaoApp: "0.7.0", criadoEm: "2026-12-25T10:00:00-03:00" };
const MSG_SENHA = t("backup.erro.senha");
const b64 = (u8) => Buffer.from(u8).toString("base64");

// segunda implementação, só pela descrição da spec
const aad = (o) => Buffer.from(JSON.stringify([o.app, o.formato, o.cifrado, o.versaoApp, o.kdf, o.iter, o.sal]), "utf8");
function abrirDeFora(texto, senha) {
  const o = JSON.parse(texto);
  const chave = nodeCrypto.pbkdf2Sync(Buffer.from(senha.normalize("NFC"), "utf8"), Buffer.from(o.sal, "base64"), o.iter, 32, "sha256");
  const bruto = Buffer.from(o.dados, "base64");
  const d = nodeCrypto.createDecipheriv("aes-256-gcm", chave, Buffer.from(o.iv, "base64"));
  d.setAAD(aad(o));
  d.setAuthTag(bruto.subarray(bruto.length - 16));
  return Buffer.concat([d.update(bruto.subarray(0, bruto.length - 16)), d.final()]).toString("utf8");
}
function cifrarDeFora(claro, senha, extra = {}) {
  const o = { app: APP, formato: 1, cifrado: 1, versaoApp: "0.7.0", kdf: "PBKDF2-SHA256", iter: 100000, sal: b64(nodeCrypto.randomBytes(16)), ...extra };
  const iv = nodeCrypto.randomBytes(12);
  const chave = nodeCrypto.pbkdf2Sync(Buffer.from(senha.normalize("NFC"), "utf8"), Buffer.from(o.sal, "base64"), o.iter, 32, "sha256");
  const c = nodeCrypto.createCipheriv("aes-256-gcm", chave, iv);
  c.setAAD(aad(o));
  const cif = Buffer.concat([c.update(claro, "utf8"), c.final(), c.getAuthTag()]);
  return JSON.stringify({ ...o, iv: b64(iv), dados: b64(cif) });
}
const mexer = (texto, f) => { const o = JSON.parse(texto); f(o); return JSON.stringify(o); };

test("exporta com senha e abre de volta: cabeçalho claro, 600000 voltas, sal de 16 e iv de 12 bytes", async () => {
  const texto = await Backup.exportarCifrado(dados, opcoes, SENHA);
  const o = JSON.parse(texto);
  assert.deepEqual(Object.keys(o).sort(), ["app", "cifrado", "dados", "formato", "iter", "iv", "kdf", "sal", "versaoApp"]);
  assert.equal(o.app, APP); assert.equal(o.formato, 1); assert.equal(o.cifrado, 1); assert.equal(o.versaoApp, "0.7.0");
  assert.equal(o.kdf, "PBKDF2-SHA256"); assert.equal(o.iter, 600000);
  assert.equal(Buffer.from(o.sal, "base64").length, 16);
  assert.equal(Buffer.from(o.iv, "base64").length, 12);
  assert.ok(!texto.includes(SENHA) && !texto.includes("Estação") && !texto.includes("itens"), "nada em claro");
  const r = await Backup.importarCifrado(texto, SENHA, { app: APP });
  assert.equal(r.ok, true);
  assert.deepEqual(r.dados, dados);
  assert.equal(r.criadoEm, opcoes.criadoEm);
  assert.equal(JSON.stringify(r).includes(SENHA), false);
});

test("sal e iv novos a cada cópia (mesma senha, mesmos dados)", async () => {
  const a = JSON.parse(await Backup.exportarCifrado(dados, opcoes, SENHA)), b = JSON.parse(await Backup.exportarCifrado(dados, opcoes, SENHA));
  assert.notEqual(a.sal, b.sal); assert.notEqual(a.iv, b.iv); assert.notEqual(a.dados, b.dados);
});

test("a segunda implementação (node:crypto) abre o arquivo do app, e o app abre o arquivo dela", async () => {
  const texto = await Backup.exportarCifrado(dados, opcoes, SENHA);
  assert.deepEqual(JSON.parse(abrirDeFora(texto, SENHA)).dados, dados);
  const deFora = cifrarDeFora(Backup.exportar(dados, opcoes), SENHA);
  const r = await Backup.importarCifrado(deFora, SENHA, { app: APP });
  assert.equal(r.ok, true); assert.deepEqual(r.dados, dados);
  assert.throws(() => abrirDeFora(mexer(texto, (o) => { o.formato = 1; o.versaoApp = "x"; }), SENHA), "o dado autenticado cobre o cabeçalho");
});

test("senha errada ou qualquer parte alterada: a mesma recusa, nada devolvido", async () => {
  const texto = await Backup.exportarCifrado(dados, opcoes, SENHA);
  const errada = await Backup.importarCifrado(texto, SENHA + "x", { app: APP });
  assert.deepEqual([errada.ok, errada.erro, errada.senhaErrada, errada.dados], [false, MSG_SENHA, true, undefined]);
  const trocaByte = (s) => { const b = Buffer.from(s, "base64"); b[5] ^= 1; return b.toString("base64"); };
  const outroSal = b64(nodeCrypto.randomBytes(16));
  const casos = {
    "byte de dados": (o) => { o.dados = trocaByte(o.dados); },
    "último byte (tag)": (o) => { const b = Buffer.from(o.dados, "base64"); b[b.length - 1] ^= 1; o.dados = b.toString("base64"); },
    "versaoApp": (o) => { o.versaoApp = "9.9.9"; },
    "sal": (o) => { o.sal = outroSal; },
    "iv": (o) => { o.iv = b64(nodeCrypto.randomBytes(12)); },
    "iter": (o) => { o.iter = 600001; },
    "dados truncados": (o) => { o.dados = o.dados.slice(0, 40); },
    "dados que não são base64": (o) => { o.dados = "###" + o.dados.slice(3); },
    "kdf": (o) => { o.kdf = "PBKDF2-SHA512"; },
    "cifrado 2": (o) => { o.cifrado = 2; },
    "sal curto": (o) => { o.sal = b64(Buffer.alloc(8)); },
    "iv longo": (o) => { o.iv = b64(Buffer.alloc(16)); },
    "sal fora do padrão base64": (o) => { o.sal = o.sal.replace(/=+$/, ""); },
    "dados que não são texto": (o) => { o.dados = 5; },
  };
  for (const [nome, f] of Object.entries(casos)) {
    const r = await Backup.importarCifrado(mexer(texto, f), SENHA, { app: APP });
    assert.deepEqual([r.ok, r.erro], [false, MSG_SENHA], nome);
  }
});

test("voltas fora de 100000 a 5000000 são recusadas antes de derivar a chave; os dois limites abrem", async () => {
  const texto = await Backup.exportarCifrado(dados, opcoes, SENHA);
  const sub = globalThis.crypto.subtle, original = sub.deriveKey;
  let chamadas = 0;
  sub.deriveKey = function (...a) { chamadas++; return original.apply(this, a); };
  try {
    for (const iter of [99999, 5000001, 1e9, 0, -1, 600000.5, "600000", null, 1e400]) {
      const t0 = performance.now();
      const r = await Backup.importarCifrado(mexer(texto, (o) => { o.iter = iter; }), SENHA, { app: APP });
      assert.deepEqual([r.ok, r.erro], [false, MSG_SENHA], String(iter));
      assert.ok(performance.now() - t0 < 500, "recusa na hora: " + iter);
    }
    assert.equal(chamadas, 0, "nenhuma chave derivada");
  } finally { sub.deriveKey = original; }
  for (const iter of [100000, 5000000]) {
    const r = await Backup.importarCifrado(cifrarDeFora(Backup.exportar(dados, opcoes), SENHA, { iter }), SENHA, { app: APP });
    assert.equal(r.ok, true, "iter " + iter);
  }
});

test("a senha vale em NFC e NFD", async () => {
  const texto = await Backup.exportarCifrado(dados, opcoes, "Ação de teste");
  for (const forma of ["NFC", "NFD"]) assert.equal((await Backup.importarCifrado(texto, "Ação de teste".normalize(forma), { app: APP })).ok, true, forma);
  assert.equal((await Backup.importarCifrado(texto, "acao de teste", { app: APP })).ok, false);
});

// Uma tabela só: a tela e exportarCifrado usam Backup.erroDaSenha.
const TABELA_SENHAS = [
  ["", false], ["1234567", false], ["12345678", true], ["       ", false], ["        ", false], ["\u200b".repeat(10), false], ["\u3164".repeat(10), false], ["\u2800".repeat(10), false],
  ["a b c d ", false], ["        x", false], ["a b c d e f g h", true], ["1234 5678", true], ["       1234567", false], ["Ação123", false], ["Ação1234", true], ["Ac\u0327a\u0303o123", false], ["😀".repeat(7), false], ["😀".repeat(8), true],
  ["abc\u200bdefg", false], ["abc\u200bdefgh", true], ["ab+cd/ef", true], ["senha\u00a0\u00a0\u00a0", false], ["senha123\u00a0", true], ["abc\u115fdefg", false], ["abc\u115fdefgh", true], ["abc\uffa0defg", false], ["abc\uffa0defgh", true], ["abc\u1160defg", false], ["abc\u3164defg", false], ["abc\u2800defg", false], ["a\u3000b\u3000c\u3000d\u3000", false], [undefined, false], [null, false], [12345678, false], [["12345678"], false],
];
test("regra da senha: uma tabela para a tela e para o exportar (curta, vazia, invisível, Unicode, tipo errado)", async () => {
  for (const [senha, vale] of TABELA_SENHAS) {
    assert.equal(Backup.erroDaSenha(senha) === "", vale, JSON.stringify(senha));
    if (!vale) await assert.rejects(Backup.exportarCifrado(dados, opcoes, senha), (e) => e.message === Backup.erroDaSenha(senha), "exportar recusa " + JSON.stringify(senha));
  }
  assert.match(Backup.erroDaSenha("1"), /8/);
  assert.equal((await Backup.importarCifrado(await Backup.exportarCifrado(dados, opcoes, "😀".repeat(8)), "😀".repeat(8), { app: APP })).ok, true);
});

test("cópia cifrada acima do limite é recusada ao salvar, com mensagem", async () => {
  const grande = { itens: [{ texto: "x".repeat(Math.floor(Backup.LIMITE_BYTES * 0.78)) }] };
  await assert.rejects(Backup.exportarCifrado(grande, opcoes, SENHA), (e) => e.message === t("backup.erro.cifrado-grande"));
  const quase = { itens: [{ texto: "x".repeat(Math.floor(Backup.LIMITE_BYTES * 0.7)) }] };
  const texto = await Backup.exportarCifrado(quase, opcoes, SENHA);
  assert.ok(texto.length <= Backup.LIMITE_BYTES);
  assert.equal((await Backup.importarCifrado(texto, SENHA, { app: APP })).ok, true, "o que sai volta");
});

test("importar reconhece o cifrado sem abrir; cópia sem senha segue igual (0.6.1 e anteriores)", async () => {
  const cifrado = await Backup.exportarCifrado(dados, opcoes, SENHA);
  const r = Backup.importar(cifrado, { app: APP });
  assert.deepEqual([r.ok, r.cifrado, r.dados], [false, true, undefined]);
  assert.equal(Backup.importar(Backup.exportar(dados, opcoes), { app: APP }).cifrado, undefined);
  const velha = readFileSync(new URL("./fixtures/copia-0.6.1.json", import.meta.url), "utf8");
  const v = Backup.importar(velha, { app: "prazos-facil" });
  assert.deepEqual([v.ok, v.cifrado, v.versaoApp, v.dados.itens.length], [true, undefined, "0.6.1", 2]);
  for (const antigo of ['{"app":"prazos-facil","formato":1,"versaoApp":"0.1.0","dados":{}}', '{"app":"prazos-facil","formato":1,"dados":{"itens":[]}}']) assert.equal(Backup.importar(antigo, { app: "prazos-facil" }).ok, true);
  const fixo = readFileSync(new URL("./fixtures/copia-0.7.0-com-senha.json", import.meta.url), "utf8");
  const f = await Backup.importarCifrado(fixo, "senha de teste 0.7.0", { app: "prazos-facil" });
  assert.deepEqual([f.ok, f.dados.itens.length, f.versaoApp], [true, 2, "0.7.0"]);
  assert.equal(abrirDeFora(fixo, "senha de teste 0.7.0").includes("Café com açúcar"), true, "a fixture abre também por fora");
  assert.deepEqual((await Backup.importarCifrado(velha, "qualquer", { app: "prazos-facil" })).dados.itens.length, 2, "sem senha: importarCifrado devolve o que importar devolveria");
});

test("o cabeçalho de outro app ou de formato novo é recusado antes de pedir a senha", async () => {
  const cifrado = await Backup.exportarCifrado(dados, opcoes, SENHA);
  const outro = Backup.importar(cifrado, { app: "outro-app" });
  assert.deepEqual([outro.ok, outro.cifrado, outro.erro], [false, undefined, t("backup.erro.outro-app")]);
  const novo = Backup.importar(mexer(cifrado, (o) => { o.formato = 2; }), { app: APP });
  assert.deepEqual([novo.ok, novo.cifrado, novo.erro], [false, undefined, t("backup.erro.mais-nova")]);
  const torto = Backup.importar(mexer(cifrado, (o) => { o.iter = 5; }), { app: APP });
  assert.deepEqual([torto.ok, torto.cifrado, torto.erro], [false, undefined, MSG_SENHA]);
  const semSal = Backup.importar(mexer(cifrado, (o) => { delete o.sal; }), { app: APP });
  assert.deepEqual([semSal.ok, semSal.erro], [false, MSG_SENHA]);
});

test("depois de abrir, o conteúdo passa pelas mesmas conferências: outro app, protótipo e cifrado dentro de cifrado", async () => {
  const dentro = (claro) => cifrarDeFora(claro, SENHA);
  const outroApp = await Backup.importarCifrado(dentro(Backup.exportar(dados, { app: "outro-app" })), SENHA, { app: APP });
  assert.deepEqual([outroApp.ok, outroApp.erro], [false, t("backup.erro.outro-app")]);
  const proto = await Backup.importarCifrado(dentro('{"app":"app-teste","formato":1,"dados":{"__proto__":{"admin":true}}}'), SENHA, { app: APP });
  assert.deepEqual([proto.ok, proto.erro], [false, t("backup.erro.chaves")]);
  const duplo = await Backup.importarCifrado(dentro(cifrarDeFora(Backup.exportar(dados, opcoes), SENHA)), SENHA, { app: APP });
  assert.equal(duplo.ok, false); assert.notEqual(duplo.cifrado, true);
  const lixo = await Backup.importarCifrado(dentro("isto não é JSON"), SENHA, { app: APP });
  assert.equal(lixo.ok, false); assert.equal(lixo.senhaErrada, undefined);
});

test("exportarCifrado exige app e dados em objeto, como exportar", async () => {
  await assert.rejects(Backup.exportarCifrado(dados, {}, SENHA));
  await assert.rejects(Backup.exportarCifrado([], opcoes, SENHA));
});

test("sem WebCrypto a cópia com senha dá erro claro e Backup.temSenha() diz que não", async () => {
  assert.equal(Backup.temSenha(), true);
  const original = Object.getOwnPropertyDescriptor(globalThis, "crypto");
  Object.defineProperty(globalThis, "crypto", { value: undefined, configurable: true });
  try {
    assert.equal(Backup.temSenha(), false);
    await assert.rejects(Backup.exportarCifrado(dados, opcoes, SENHA), (e) => e.message === t("backup.erro.sem-crypto"));
    const r = await Backup.importarCifrado(cifrarDeFora(Backup.exportar(dados, opcoes), SENHA), SENHA, { app: APP });
    assert.deepEqual([r.ok, r.erro], [false, t("backup.erro.sem-crypto")]);
  } finally { Object.defineProperty(globalThis, "crypto", original); }
});

test("o texto do aviso e o do HTML dizem o mesmo mínimo que a regra (um 8 só, sem desencontro)", () => {
  const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
  assert.equal(Backup.SENHA_MIN, 8);
  for (const texto of [t("senha.aviso"), html.match(/data-t="senha.aviso">([^<]*)</)[1]]) assert.ok(texto.includes("Mínimo de " + Backup.SENHA_MIN + " caracteres"), texto);
  assert.ok(Backup.erroDaSenha("1").includes(String(Backup.SENHA_MIN)));
});

test("senha longa (mais de 64 caracteres) e com espaço no começo e no fim: o app e a segunda implementação (node:crypto) se abrem nos dois sentidos", async () => {
  for (const senha of ["x".repeat(70) + "fim", "  com espaço nas pontas  ", "y".repeat(200) + " ", "\t" + "z".repeat(9) + "\n"]) {
    const texto = await Backup.exportarCifrado(dados, opcoes, senha);
    assert.deepEqual(JSON.parse(abrirDeFora(texto, senha)).dados, dados, "por fora: " + JSON.stringify(senha.slice(-4)));
    const r = await Backup.importarCifrado(cifrarDeFora(Backup.exportar(dados, opcoes), senha), senha, { app: APP });
    assert.equal(r.ok, true, "por dentro: " + JSON.stringify(senha.slice(-4)));
    const trocada = senha.length > 64 ? senha.slice(0, 64) : senha.trim();
    assert.equal((await Backup.importarCifrado(texto, trocada, { app: APP })).ok, false, "a senha cortada ou aparada não abre");
  }
});

test("o sal não nasce do relógio: com Date.now fixo, duas cópias têm sal e iv diferentes", async () => {
  const antes = Date.now;
  Date.now = () => 1766660000000;
  try {
    const a = JSON.parse(await Backup.exportarCifrado(dados, opcoes, SENHA)), b = JSON.parse(await Backup.exportarCifrado(dados, opcoes, SENHA));
    assert.notEqual(a.sal, b.sal); assert.notEqual(a.iv, b.iv);
  } finally { Date.now = antes; }
});

test("importar confere sal de 16 e iv de 12 bytes antes de pedir a senha (e antes de derivar chave)", async () => {
  const texto = await Backup.exportarCifrado(dados, opcoes, SENHA);
  const sub = globalThis.crypto.subtle, original = sub.deriveKey;
  let chamadas = 0;
  sub.deriveKey = function (...a) { chamadas++; return original.apply(this, a); };
  try {
    const casos = { "sal de 15": (o) => { o.sal = b64(Buffer.alloc(15)); }, "sal de 17": (o) => { o.sal = b64(Buffer.alloc(17)); }, "sal vazio": (o) => { o.sal = ""; }, "iv de 11": (o) => { o.iv = b64(Buffer.alloc(11)); }, "iv de 13": (o) => { o.iv = b64(Buffer.alloc(13)); }, "iv vazio": (o) => { o.iv = ""; } };
    for (const [nome, f] of Object.entries(casos)) {
      const ruim = mexer(texto, f);
      const r = Backup.importar(ruim, { app: APP });
      assert.deepEqual([r.ok, r.cifrado, r.erro], [false, undefined, MSG_SENHA], nome);
      assert.deepEqual([(await Backup.importarCifrado(ruim, SENHA, { app: APP })).ok], [false], nome);
    }
    assert.equal(chamadas, 0, "nenhuma chave derivada");
  } finally { sub.deriveKey = original; }
  assert.equal(Backup.importar(texto, { app: APP }).cifrado, true, "sal de 16 e iv de 12 seguem pedindo a senha");
});
