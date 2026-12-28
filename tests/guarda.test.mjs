import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Guarda = require("../src/guarda.js");

test("começa limpo e fica sujo ao editar", () => {
  const e = Guarda.criarEstado();
  assert.equal(e.sujo(), false);
  e.editou();
  assert.equal(e.sujo(), true);
});

test("gravação sem digitação nova deixa limpo", () => {
  const e = Guarda.criarEstado();
  e.editou();
  const ficha = e.iniciarGravacao();
  assert.equal(e.concluirGravacao(ficha), true);
  assert.equal(e.sujo(), false);
});

test("o que é digitado durante a gravação continua protegido (não fica limpo)", () => {
  const e = Guarda.criarEstado();
  e.editou();
  const ficha = e.iniciarGravacao();
  e.editou(); // digitou enquanto gravava
  assert.equal(e.concluirGravacao(ficha), false);
  assert.equal(e.sujo(), true);
});

test("ficha ausente ou de outra gravação nunca limpa", () => {
  const e = Guarda.criarEstado();
  e.editou();
  assert.equal(e.concluirGravacao(undefined), false);
  const velha = e.iniciarGravacao();
  e.editou();
  assert.equal(e.concluirGravacao(velha), false);
  assert.equal(e.sujo(), true);
});

test("limpar zera o sujo", () => {
  const e = Guarda.criarEstado();
  e.editou(); e.limpar();
  assert.equal(e.sujo(), false);
});
