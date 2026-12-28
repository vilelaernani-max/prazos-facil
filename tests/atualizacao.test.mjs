// Regra 13 (interface): aviso de versão nova ligado ao service worker. Casos do Repositório SoluFácil, com um navegador de mentira.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const Idioma = require("../src/idioma.js");

function elFalso(tag, atributos, ...filhos) {
  const e = { tag, attrs: {}, filhos, ouv: {}, disabled: false, textContent: "", addEventListener(n, f) { this.ouv[n] = f; }, setAttribute(k, v) { this.attrs[k] = v; } };
  for (const [k, v] of Object.entries(atributos || {})) { if (k === "texto") e.textContent = v; else if (k === "classe") e.classe = v; else e.attrs[k] = v; }
  return e;
}
function cenario({ controller = {}, waiting = null, guarda = undefined, falados = null } = {}) {
  const corpo = { filhos: [], appendChild(f) { this.filhos.push(f); } };
  const swOuv = {}, regOuv = {}, postadas = [];
  const sw = { controller, addEventListener: (n, f) => { swOuv[n] = f; } };
  const reg = { waiting: waiting && { postMessage: (m) => postadas.push(m) }, installing: null, addEventListener: (n, f) => { regOuv[n] = f; } };
  const recargas = [];
  const raiz = { Idioma, Guarda: guarda, AvisoFalado: falados && { avisar: (x) => falados.push(x) }, Dom: { el: elFalso }, document: { getElementById: (id) => corpo.filhos.find((f) => f.id === id) || null, body: corpo }, navigator: { serviceWorker: sw }, location: { reload: () => recargas.push(1) } };
  vm.runInNewContext(ler("src/atualizacao.js"), raiz);
  const aviso = () => corpo.filhos.find((f) => f.id === "aviso-versao");
  const tocar = () => aviso().filhos[1].ouv.click();
  return { A: raiz.Atualizacao, reg, sw, swOuv, regOuv, postadas, recargas, aviso, tocar, corpo };
}

test("primeira visita: o service worker novo esperando não mostra aviso nem recarrega", () => {
  const c = cenario({ controller: null, waiting: true });
  c.A.iniciar(c.reg);
  assert.equal(c.aviso(), undefined);
  c.swOuv.controllerchange(); assert.deepEqual(c.recargas, []);
});

test("versão nova esperando: mostra 'Versão nova pronta' com Atualizar; o toque manda SKIP_WAITING e a página recarrega uma vez só, no controllerchange", () => {
  const c = cenario({ waiting: true });
  c.A.iniciar(c.reg);
  assert.equal(c.aviso().filhos[0].textContent, "Versão nova pronta"); assert.equal(c.aviso().filhos[1].textContent, "Atualizar");
  assert.equal(c.aviso().attrs.role, "region", "o bloco é uma região com nome (nunca role=status nascendo com texto: o leitor não lê)"); assert.equal(c.aviso().attrs["aria-label"], "Versão nova pronta");
  c.tocar(); assert.deepEqual(c.postadas, ["SKIP_WAITING"]); assert.equal(c.aviso().filhos[1].disabled, true, "o botão trava depois do toque"); assert.deepEqual(c.recargas, [], "só recarrega quando a versão nova assume");
  c.swOuv.controllerchange(); c.swOuv.controllerchange(); assert.equal(c.recargas.length, 1);
});

test("a versão nova é falada pela região viva do aviso falado (o bloco, que nasce com texto, não fala)", () => {
  const falados = [], c = cenario({ waiting: true, falados });
  c.A.iniciar(c.reg); c.A.mostrar(() => {});
  assert.deepEqual(falados, ["Versão nova pronta"], "uma vez só");
});

test("a atualização que chega com a página aberta (updatefound e depois 'installed') também mostra o aviso, uma vez só", () => {
  const c = cenario({}); c.A.iniciar(c.reg);
  assert.equal(c.aviso(), undefined);
  const ouv = {}; c.reg.installing = { state: "installing", addEventListener: (n, f) => { ouv[n] = f; } };
  c.regOuv.updatefound(); c.reg.installing.state = "installed"; c.reg.waiting = { postMessage() {} }; ouv.statechange();
  assert.ok(c.aviso()); ouv.statechange(); assert.equal(c.corpo.filhos.length, 1, "um aviso só");
});

test("outra aba assumiu a versão nova: esta página não recarrega sozinha (o que está digitado fica); o toque em Atualizar só recarrega esta aba", () => {
  const c = cenario({ waiting: true }); c.A.iniciar(c.reg);
  c.swOuv.controllerchange(); assert.deepEqual(c.recargas, [], "nunca sozinha");
  c.reg.waiting = null; c.tocar(); assert.equal(c.recargas.length, 1); assert.deepEqual(c.postadas, [], "nada esperando para ativar");
});

test("sem registro (service worker não registrou) não faz nada", () => {
  const c = cenario({}); assert.doesNotThrow(() => c.A.iniciar(undefined)); assert.equal(c.corpo.filhos.length, 0);
});

test("M2: com texto digitado e não salvo o Atualizar pergunta antes (Guarda); continuar escrevendo não perde nada e o botão segue ativo; sair atualiza", () => {
  let destino = null, sujo = true;
  const c = cenario({ waiting: true, guarda: { pedirSaida: (d) => { if (!sujo) return false; destino = d; return true; } } }); c.A.iniciar(c.reg);
  c.tocar();
  assert.deepEqual(c.postadas, [], "não mandou atualizar com texto sem salvar"); assert.equal(c.aviso().filhos[1].disabled, false, "cancelou: o botão não fica travado");
  assert.equal(typeof destino, "function");
  c.tocar(); assert.deepEqual(c.postadas, [], "pode tocar de novo e a pergunta volta");
  destino(); assert.deepEqual(c.postadas, ["SKIP_WAITING"], "escolheu sair sem salvar: atualiza"); assert.equal(c.aviso().filhos[1].disabled, true);
  sujo = false; const d = cenario({ waiting: true, guarda: { pedirSaida: () => false } }); d.A.iniciar(d.reg); d.tocar();
  assert.deepEqual(d.postadas, ["SKIP_WAITING"], "nada digitado: atualiza direto");
});
