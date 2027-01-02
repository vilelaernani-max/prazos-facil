// Regra 58 (interface): erro que dá para resolver. Casos do Repositório SoluFácil (tests/referencia4.test.mjs, nota 58).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { pararRelogio } from "./apoio/relogio.mjs";
const require = createRequire(import.meta.url);
const E = require("../src/erro.js");
const l = E.limparTexto;

test("o código do erro tem 4 símbolos, sem 0, O, 1, I nem L, e varia (2000 sorteios)", () => {
  const vistos = new Set();
  for (let i = 0; i < 2000; i++) { const c = E.codigoErro(); assert.match(c, /^[A-HJKMNP-Z2-9]{4}$/); vistos.add(c); }
  assert.ok(vistos.size > 1500, "variou pouco: " + vistos.size);
});

test("a frase da tela diz o que houve e o que fazer, nunca a mensagem técnica", () => {
  const todas = [
    [{ tipo: "sem-internet", message: "ECONNRESET" }, /Sem internet.*Tentar de novo/], [new TypeError("Failed to fetch"), /Sem internet/], [{ status: 401, message: "JWT expired" }, /entrada venceu.*Entre de novo/],
    [{ code: "42501", message: 'new row violates row-level security policy for table "cliente"' }, /permissão/], [{ code: "23505", message: 'duplicate key value violates unique constraint "cliente_unico"', details: "Key (doc)=(52998224725)" }, /já existe/],
    [{ code: "XX000", message: 'relation "cliente" does not exist' }, /Não deu para salvar agora.*suporte/]];
  for (const [erro, esperado] of todas) {
    const f = E.fraseDoErro(erro), t = f.o_que + " " + f.fazer;
    assert.match(t, esperado);
    assert.ok(!t.includes(erro.message) && !/52998224725|row-level|relation/.test(t), "mostrou o texto técnico: " + t);
  }
  assert.match(E.fraseDoErro({ message: "x" }, "enviar a vistoria").o_que, /enviar a vistoria/);
});

test("limparTexto tira e-mail, documento, telefone, token, senha e o que vem depois do ? de um endereço; um UUID fica", () => {
  assert.equal(l("fale com ana@exemplo.test"), "fale com [e-mail]");
  assert.equal(l("CPF 529.982.247-25 e 52998224725"), "CPF [cpf] e [cpf]");
  assert.equal(l("CNPJ 11.222.333/0001-81"), "CNPJ [cnpj]");
  assert.equal(l("ligue (11) 91234-5678 ou +55 11 91234-5678"), "ligue [telefone] ou [telefone]");
  assert.equal(l("senha=abc&x=1"), "senha=[oculto]&x=1");
  assert.equal(l("Bearer abcdefgh1234"), "[token]");
  assert.equal(l("a".repeat(40)), "[código longo]");
  assert.equal(l("4111 1111 1111 1111"), "[cartão]");
  assert.equal(l("https://app.exemplo.test/x?chave=zzz"), "https://app.exemplo.test/x?[oculto]");
  assert.equal(l("registro 3f2504e0-4f89-41d3-9a0c-0305e82c3301"), "registro 3f2504e0-4f89-41d3-9a0c-0305e82c3301");
  assert.equal(l("Tem certeza? sim"), "Tem certeza? sim", "pergunta não é endereço");
  assert.ok(l("x".repeat(500)).length <= 500);
  assert.equal([...l("\u{1F600}".repeat(400), 300)].length, 300, "corta por letra inteira");
});

test("o link do suporte leva o código, a tela e a versão, sem dado pessoal", () => {
  const u = new URL(E.linkSuporte("contato.prazosfacil@gruposolufacil.com.br", "A7K2", "Lançamento & vistoria", "1.2.0"));
  assert.equal(u.protocol, "mailto:"); assert.equal(u.pathname, "contato.prazosfacil@gruposolufacil.com.br");
  assert.equal(u.searchParams.get("subject"), "Erro A7K2");
  assert.match(u.searchParams.get("body"), /Código A7K2\nTela: Lançamento & vistoria\nVersão: 1.2.0/);
});

test("capturarErros liga os dois ouvintes globais e o desligar solta os dois", () => {
  const chamadas = []; const ouvintes = {};
  const janela = { addEventListener: (n, f) => { ouvintes[n] = f; }, removeEventListener: (n, f) => { if (ouvintes[n] === f) delete ouvintes[n]; } };
  const desligar = E.capturarErros(janela, (e) => chamadas.push(e));
  ouvintes.error({ error: new Error("a") }); ouvintes.unhandledrejection({ reason: "b" });
  assert.equal(chamadas.length, 2); desligar(); assert.deepEqual(Object.keys(ouvintes), []);
});

// O módulo guarda a janela de 5 por minuto entre as chamadas: cada caso usa o seu minuto (base distante) e o relógio parado uma vez só.
let base = 0;
const parados = new WeakSet();
function montarRegistro(t, envio) {
  if (!parados.has(t)) { parados.add(t); pararRelogio(t, "2026-12-01 10:00", { apis: ["setTimeout"] }); }
  base += 600000;
  const minha = base, linhas = [];
  return { linhas, registrar: (erro, tela = "tela", depois = 0) => E.registrarErro(erro, tela, { enviar: envio ? envio(linhas) : async (r) => { linhas.push(r); return {}; }, versao: "1.0.0", aparelho: "Aparelho X", agora: minha + depois }) };
}

test("o registro nunca leva a mensagem, e-mail, documento, telefone, token nem a segunda linha de uma mensagem de várias linhas", async (t) => {
  const r = montarRegistro(t);
  const erro = new Error("primeira ana@exemplo.test\nsegunda CPF 529.982.247-25 tel (11) 91234-5678 token=abc123def456");
  await r.registrar(erro, "ficha");
  const d = JSON.stringify(r.linhas[0]);
  assert.ok(!/ana@exemplo|529\.982|91234|abc123|primeira|segunda/.test(d), d);
  assert.equal(r.linhas[0].tipo, "Error");
  assert.match(r.linhas[0].codigo, /^[A-HJKMNP-Z2-9]{4}$/);
});

test("erro que não é Error (texto puro): entra só o tipo, nem o texto nem 'undefined'", async (t) => {
  const r = montarRegistro(t);
  await r.registrar("falhou feio", "texto-puro");
  const d = JSON.stringify(r.linhas[0]);
  assert.equal(r.linhas[0].tipo, "Error");
  assert.ok(!d.includes("falhou feio") && !d.includes("undefined"), d);
});

test("a mensagem trocada depois de criada não vaza pela pilha", async (t) => {
  const r = montarRegistro(t);
  const e = new Error("primeira\nsegredo antigo ana@exemplo.test"); e.message = "outra";
  await r.registrar(e, "mensagem-trocada");
  assert.ok(!JSON.stringify(r.linhas[0]).includes("ana@exemplo"), JSON.stringify(r.linhas[0]));
});

test("se o envio falha, o código sai igual e nada lança (sem laço de erro dentro do erro); e não registra o erro dentro do registro", async (t) => {
  const r = montarRegistro(t, () => async () => { throw new Error("rede"); });
  const a = await r.registrar(new Error("x"), "envio-falha");
  assert.match(a.codigo, /^[A-HJKMNP-Z2-9]{4}$/); assert.equal(a.enviado, false);
  const r2 = montarRegistro(t, () => async () => ({ error: { message: "recusou" } }));
  assert.equal((await r2.registrar(new Error("y"), "envio-recusado")).enviado, false, "o error que o Supabase devolve em vez de lançar vale como falha");
});

test("no máximo 5 registros por minuto, e o mesmo erro só uma vez", async (t) => {
  const r = montarRegistro(t);
  const igual = new Error("igual");
  await r.registrar(igual, "mesmo", 1000); await r.registrar(igual, "mesmo", 1001);
  assert.equal(r.linhas.length, 1, "o mesmo erro, uma vez só");
  for (let i = 0; i < 8; i++) await r.registrar(Object.assign(new Error("e"), { name: "Tipo" + String.fromCharCode(65 + i) }), "limite", 2000 + i);
  assert.equal(r.linhas.length, 5, "teto de 5 por minuto: " + r.linhas.length);
  await r.registrar(Object.assign(new Error("e"), { name: "Outro" }), "limite", 2000 + 61000);
  assert.equal(r.linhas.length, 6, "passado um minuto volta a registrar");
});

// ---- Correções do ataque da leva 3 (M6, X3, X4, X5) ----
test("M6: tabela de formas de dado pessoal e segredo que o registro tira (CNPJ com letra, telefone, CPF, e-mail, cabeçalho, JSON, frase, JWT)", () => {
  const casos = [
    ["cnpj 12.ABC.345/01DE-35", "cnpj [cnpj]"], ["12ABC34501DE35", "[cnpj]"], ["12.345.678/0001-95", "[cnpj]"], ["00020126580014br.gov.bcb.pix0136", "00020126580014br.gov.bcb.pix0136"],
    ["(11) 9 8765-4321", "[telefone]"], ["11 9 8765 4321", "[telefone]"], ["11-98765-4321", "[telefone]"], ["98765-4321", "[telefone]"], ["+55 (11) 98765-4321", "[telefone]"], ["tel 11987654321", "tel [cpf]"],
    ["123-456-789-01", "[cpf]"], ["123 456 789 01", "[cpf]"], ["cpf_12345678901", "cpf_[cpf]"], ["/clientes/12345678901", "/clientes/[cpf]"], ["id12345678901x", "id[cpf]x"],
    ["ana%40gmail.com", "[e-mail]"], ["ana@gmail.com", "[e-mail]"],
    ["Authorization: abcdef", "Authorization: [oculto]"], ["x-api-key: sk_live_abcdef123", "x-api-key: [oculto]"], ["authorization=Bearer abcdefgh1234", "authorization=[oculto]"],
    ["{\"senha\":\"abc123\"}", "{\"senha\":[oculto]}"], ["{\\\"senha\\\":\\\"abc123\\\"}", "{\\\"senha\\\":[oculto]}"], ["\"token\": 12345", "\"token\": [oculto]"],
    ["senha: minha frase com várias palavras", "senha: [oculto]"], ["erro\nsenha: uma frase longa, com vírgula\nfim", "erro\nsenha: [oculto]\nfim"],
    ["eyJhbGciOiJIUzI1.eyJzdWIiOiIxMjM.abc", "[token]"], ["x eyJhbGciOiJIUzI1.eyJzdWIiOiIxMjM. y", "x [token] y"],
    ["app.js:98765:43210", "app.js:98765:43210"], ["2026-12-22 10:00:00 build 20261222", "2026-12-22 10:00:00 build 20261222"], ["at https://x.com/app.js:1234:56", "at https://x.com/app.js:1234:56"]
  ];
  for (const [entrada, saida] of casos) assert.equal(l(entrada, 500), saida, JSON.stringify(entrada));
});

test("M6: a tela entra limpa no registro e no link do suporte", async (t) => {
  const r = montarRegistro(t);
  await r.registrar(new Error("x"), "ficha/12345678901 ana@exemplo.test", 0);
  assert.ok(!/12345678901|ana@exemplo/.test(r.linhas[0].tela), r.linhas[0].tela);
  const u = new URL(E.linkSuporte("contato.prazosfacil@gruposolufacil.com.br", "A7K2", "ficha/12345678901 ana@exemplo.test", "1.2.0"));
  assert.ok(!/12345678901|ana@exemplo/.test(u.searchParams.get("body")), u.searchParams.get("body"));
});

test("X3: erro dentro do registro de erro não registra de novo (sem laço)", async (t) => {
  let chamadas = 0, r;
  const envio = (linhas) => async (reg) => { chamadas++; linhas.push(reg); await r.registrar(new Error("dentro"), "laço-" + chamadas); return {}; };
  r = montarRegistro(t, envio);
  await r.registrar(new Error("fora"), "laço-0");
  assert.equal(chamadas, 1, "o erro dentro do envio não é enviado");
});
