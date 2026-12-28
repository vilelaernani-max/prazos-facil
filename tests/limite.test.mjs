// Regra 60 (interface): campo com limite que conta as letras. Casos do Repositório SoluFácil (tests/referencia4.test.mjs, nota 60).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const Limite = require("../src/limite.js");
const NFD_E = "e\u0301";
const BANDEIRA = "\u{1F1E7}\u{1F1F7}", FAMILIA = "\u{1F468}\u200D\u{1F469}\u200D\u{1F467}\u200D\u{1F466}";

test("a tela conta como a gravação: code points do texto limpo (NFC, sem invisível, sem espaço nas pontas) (tabela única de casos, a mesma do banco do Repositório)", () => {
  const casos = [["", 0], ["a", 1], ["é", 1], [NFD_E, 1], ["Å", 1], ["\u{1F600}", 1], ["\u2764\uFE0F", 2], [BANDEIRA, 2], [FAMILIA, 7], ["Ａ", 1], ["ﬁ", 1], ["한", 1], ["a b\tc\nd", 7], ["  x", 1], ["a\u200Bb", 2], ["+55 (11) 9", 10], ["R$ 1.234,56", 11], ["/a\\b", 4], [null, 0], [undefined, 0]];
  for (const [texto, n] of casos) assert.equal(Limite.contar(texto), n, JSON.stringify(texto));
});

test("faixas: o contador só aparece depois de 80%; 'N de M' até o limite; 'N a mais' passando; o acento solto conta 1", () => {
  const e = (n) => Limite.estadoDoLimite("a".repeat(n), 160);
  assert.deepEqual([e(127).faixa, e(127).mostrar], ["normal", false]);
  assert.deepEqual([e(128).faixa, e(128).texto, e(128).mostrar], ["perto", "128 de 160", true]);
  assert.equal(e(144).faixa, "quase");
  assert.deepEqual([e(160).faixa, e(160).texto, e(160).passou], ["cheio", "160 de 160", false]);
  assert.deepEqual([e(161).faixa, e(161).texto, e(161).passou], ["passou", "1 a mais", true]);
  assert.equal(Limite.estadoDoLimite(NFD_E.repeat(160), 160).texto, "160 de 160", "e + acento solto = 160, não 320");
  assert.equal(Limite.estadoDoLimite(NFD_E.repeat(161), 160).texto, "1 a mais");
  assert.equal(Limite.estadoDoLimite("\u{1F600}".repeat(160), 160).passou, false, "emoji simples conta 1");
});

test("os avisos falados usam o singular e o plural certos e dizem o que fazer", () => {
  const a = (n) => Limite.estadoDoLimite("a".repeat(n), 160).aviso;
  assert.equal(a(128), "Faltam 32 letras.");
  assert.equal(a(159), "Falta 1 letra.");
  assert.equal(a(160), "Limite atingido.");
  assert.equal(a(170), "10 a mais. Corte para poder salvar.");
  assert.equal(a(10), "");
});

function montar(max = 160) {
  const ouvintes = (alvo) => ({ ouv: {}, addEventListener(n, f) { (this.ouv[n] = this.ouv[n] || []).push(f); }, removeEventListener(n, f) { this.ouv[n] = (this.ouv[n] || []).filter((x) => x !== f); } });
  const campo = { ...ouvintes(), value: "", attrs: {}, focado: 0, setAttribute(k, v) { this.attrs[k] = String(v); }, focus() { this.focado++; } };
  const salvar = { ...ouvintes(), attrs: {}, setAttribute(k, v) { this.attrs[k] = String(v); } };
  const contador = { hidden: true, textContent: "" }, aviso = { textContent: "" };
  const ctl = Limite.ligarLimite({ campo, contador, aviso, salvar, max });
  const digitar = (texto) => { campo.value = texto; for (const f of campo.ouv.input || []) f(); };
  const clique = () => { const ev = { padrao: false, parou: false, preventDefault() { this.padrao = true; }, stopImmediatePropagation() { this.parou = true; } }; for (const f of salvar.ouv.click || []) f(ev); return ev; };
  return { campo, salvar, contador, aviso, ctl, digitar, clique };
}

test("passou do limite: contador, aria-invalid e Salvar desativado; encurtar volta tudo", () => {
  const t = montar();
  t.digitar("a".repeat(161));
  assert.equal(t.contador.textContent, "1 a mais"); assert.equal(t.campo.attrs["aria-invalid"], "true"); assert.equal(t.salvar.attrs["aria-disabled"], "true");
  t.digitar("a".repeat(150));
  assert.equal(t.campo.attrs["aria-invalid"], "false"); assert.equal(t.salvar.attrs["aria-disabled"], "false"); assert.equal(t.contador.textContent, "150 de 160");
  t.digitar("a".repeat(10)); assert.equal(t.contador.hidden, true);
});

test("o leitor de tela ouve um aviso só quando a faixa muda; clique em Salvar passado do limite é barrado e devolve o foco; desligar solta os ouvintes", () => {
  const t = montar(), ouvido = [];
  const mudou = () => { if (ouvido.at(-1) !== t.aviso.textContent) ouvido.push(t.aviso.textContent); };
  for (const n of [10, 128, 129, 140, 144, 145, 159, 160, 161, 170, 160, 100]) { t.digitar("a".repeat(n)); mudou(); }
  assert.deepEqual(ouvido, ["", "Faltam 32 letras.", "Faltam 16 letras.", "Limite atingido.", "1 a mais. Corte para poder salvar.", "Limite atingido.", ""], "um aviso por mudança de faixa, nunca um por tecla");
  t.digitar("a".repeat(130)); t.aviso.textContent = "marca"; t.digitar("a".repeat(131));
  assert.equal(t.aviso.textContent, "marca", "dentro da mesma faixa o texto não é reescrito (o leitor não repete)");
  t.digitar("a".repeat(170));
  const ruim = t.clique();
  assert.ok(ruim.padrao && ruim.parou, "barrou"); assert.ok(t.campo.focado >= 1);
  t.digitar("a".repeat(160));
  assert.ok(!t.clique().padrao, "dentro do limite o clique passa");
  t.ctl.desligar();
  assert.equal(t.campo.ouv.input.length, 0); assert.equal(t.salvar.ouv.click.length, 0);
});

// ---- Correção do ataque da leva 3 (M8): tela e gravação dizem sim e não juntas ----
const A = require("../src/armazenamento.js");
const LT = require("../src/limpar-texto.js");
const item = (texto) => ({ id: "x1", texto, criadoEm: 1, atualizadoEm: 1 });
const grava = (texto) => { try { A.validarItem(item(A.normalizarTexto(texto))); return true; } catch (e) { return false; } };
test("M8: o contador da tela e a gravação dão o mesmo veredito (tabela única, 200 de limite)", () => {
  const casos = [["😀".repeat(101), true], ["😀".repeat(200), true], ["😀".repeat(201), false], ["a".repeat(200) + "     ", true], ["a".repeat(200) + "\u200B\u00A0 ", true], ["a".repeat(201), false],
    ["a".repeat(200) + "\u200D", true], ["e\u0301".repeat(200), true], ["\u{1F468}\u200D\u{1F469}\u200D\u{1F467}".repeat(40), true], ["\u{1F468}\u200D\u{1F469}\u200D\u{1F467}".repeat(41), false], [" ".repeat(300), false]];
  for (const [texto, cabe] of casos) {
    assert.equal(!Limite.estadoDoLimite(texto, A.MAX_TEXTO).passou && (A.temGlifo(A.normalizarTexto(texto))), cabe, "tela: " + JSON.stringify(texto.slice(0, 12)) + " " + texto.length);
    assert.equal(grava(texto), cabe, "gravação: " + JSON.stringify(texto.slice(0, 12)) + " " + texto.length);
  }
  assert.equal(LT.contar, Limite.contar, "um contador só");
});
