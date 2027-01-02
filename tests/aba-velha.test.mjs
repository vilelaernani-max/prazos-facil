// 0.13.0 (docs/spec/0.13.0.md, critérios 8 a 16; regras A e D de /mnt/project-files/auditoria-de-erros/regra-aba-velha-e-link.md): gravação de aba velha nunca apaga a versão nova.
// Aqui, sem navegador, com o IndexedDB falso: a `rev`, a recusa, a mescla por campo, o restaurar com rev nova, o backup aditivo e o inventário de escritores. As duas abas de verdade estão em tests/e2e/aba-velha.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync, readdirSync } from "node:fs";
import { carregarComBanco } from "./apoio/banco-falso.mjs";
import { lerCodigo } from "./apoio/sem-comentarios.mjs";

const require = createRequire(import.meta.url);
const Backup = require("../src/backup.js");
const Armazenamento = require("../src/armazenamento.js");
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const MSG = /^Este registro mudou em outra aba\./;
const OPCOES = { app: "prazos-facil", versaoApp: "0.13.0", criadoEm: "2026-12-26T10:00:00-03:00" };

test("CA-8: cada registro ganha `rev`: 1 na criação e +1 a cada gravação; `atualizadoEm` continua subindo", async () => {
  const { API, dados } = carregarComBanco();
  const a = await API.salvarItem({ texto: "um" }, { esperado: null });
  assert.equal(a.rev, 1);
  const b = await API.salvarItem({ id: a.id, texto: "dois" }, { esperado: a.rev });
  const c = await API.salvarItem({ id: a.id, texto: "três" }, { esperado: b.rev });
  assert.deepEqual([b.rev, c.rev], [2, 3]);
  assert.ok(b.atualizadoEm > a.atualizadoEm && c.atualizadoEm > b.atualizadoEm);
  assert.equal(dados.get(a.id).rev, 3);
});

test("E1a: aba única, sem falso alarme: gravar várias vezes seguidas com a rev que a própria gravação devolveu (inclusive no mesmo milissegundo)", async () => {
  const { API } = carregarComBanco();
  let it = await API.salvarItem({ texto: "x" }, { esperado: null });
  for (let i = 0; i < 25; i++) it = await API.salvarItem({ id: it.id, texto: "x" + i }, { esperado: it.rev });
  assert.equal(it.rev, 26);
  assert.equal(it.texto, "x24");
});

test("E1b: duas abas: a gravação com a rev velha é recusada com 'Este registro mudou em outra aba', nada é gravado e o que a outra aba gravou fica", async () => {
  const { API, dados } = carregarComBanco();
  const lido = await API.salvarItem({ texto: "original" }, { esperado: null });           // as duas abas leram a rev 1
  await API.salvarItem({ id: lido.id, texto: "da aba B" }, { esperado: lido.rev });        // a aba B gravou (rev 2)
  await assert.rejects(API.salvarItem({ id: lido.id, texto: "da aba A" }, { esperado: lido.rev }), (e) => e.mudouEmOutraAba === true && MSG.test(e.message));
  assert.equal(dados.get(lido.id).texto, "da aba B");
  assert.equal(dados.get(lido.id).rev, 2);
  const agora = await API.salvarItem({ id: lido.id, texto: "da aba A, depois de recarregar" }, { esperado: 2 });
  assert.equal(agora.rev, 3, "com a rev nova a gravação passa");
});

test("E1b: item apagado em outra aba: gravar não ressuscita; e item novo com id que já existe é recusado", async () => {
  const { API, dados } = carregarComBanco();
  const lido = await API.salvarItem({ texto: "x" }, { esperado: null });
  assert.equal(await API.apagarItem(lido.id, { esperado: lido.rev }), true);
  await assert.rejects(API.salvarItem({ id: lido.id, texto: "volta" }, { esperado: lido.rev }), (e) => e.mudouEmOutraAba === true && /apagado em outra aba/.test(e.message));
  assert.equal(dados.size, 0);
  const novo = await API.salvarItem({ texto: "y" }, { esperado: null });
  await assert.rejects(API.salvarItem({ id: novo.id, texto: "z" }, { esperado: null }), (e) => e.mudouEmOutraAba === true);
});

test("CA-9: mescla por campo: o que a gravação não traz (anexo, valor, situação, vencimento) fica; null apaga; o que vem troca", async () => {
  const { API, dados } = carregarComBanco();
  const a = await API.salvarItem({ texto: "foto", anexo: "BASE64DAFOTO", valor: 12345, situacao: "aberto", vence: "2026-12-31" }, { esperado: null });
  const b = await API.salvarItem({ id: a.id, texto: "foto editada" }, { esperado: a.rev });          // a tela só trouxe o texto
  assert.deepEqual([b.anexo, b.valor, b.situacao, b.vence, b.texto], ["BASE64DAFOTO", 12345, "aberto", "2026-12-31", "foto editada"]);
  const c = await API.salvarItem({ id: a.id, anexo: "OUTRA" }, { esperado: b.rev });                  // só o anexo: o texto fica
  assert.deepEqual([c.anexo, c.texto, c.criadoEm], ["OUTRA", "foto editada", a.criadoEm]);
  const d = await API.salvarItem({ id: a.id, texto: "sem anexo", anexo: null }, { esperado: c.rev });
  assert.equal("anexo" in d, false, "null apaga o campo");
  assert.equal("anexo" in dados.get(a.id), false);
  assert.equal(d.valor, 12345);
});

test("CA-9: gravação nunca leva campo que não é do item (rev, criadoEm, atualizadoEm e campos soltos da entrada são ignorados)", async () => {
  const { API } = carregarComBanco();
  const a = await API.salvarItem({ texto: "x" }, { esperado: null });
  const b = await API.salvarItem({ id: a.id, texto: "y", rev: 999, criadoEm: 1, atualizadoEm: 1, solto: "z", id2: 1 }, { esperado: a.rev });
  assert.equal(b.rev, 2); assert.equal(b.criadoEm, a.criadoEm); assert.ok(b.atualizadoEm > a.atualizadoEm); assert.equal("solto" in b, false);
});

test("CA-10: validarItem aceita `rev` inteiro de 1 até o teto de datas e recusa o resto (nada de infinito, fração, texto, zero ou negativo)", () => {
  const ok = { id: "a", texto: "t", criadoEm: 1000, atualizadoEm: 1000 };
  for (const rev of [1, 2, 1700000000000, 4102444800000]) assert.doesNotThrow(() => Armazenamento.validarItem({ ...ok, rev }), String(rev));
  for (const rev of [0, -1, 1.5, "1", NaN, Infinity, 4102444800001, null, {}, [], true]) assert.throws(() => Armazenamento.validarItem({ ...ok, rev }), /rev fora da faixa válida/, String(rev));
  assert.doesNotThrow(() => Armazenamento.validarItem(ok), "item antigo, sem rev, vale");
});

test("E2a e E2b: apagar item: aba única sem alarme falso; rev velha recusada e o item da outra aba fica", async () => {
  const { API, dados } = carregarComBanco();
  const a = await API.salvarItem({ texto: "x" }, { esperado: null });
  const b = await API.salvarItem({ id: a.id, texto: "y" }, { esperado: a.rev });
  await assert.rejects(API.apagarItem(a.id, { esperado: a.rev }), (e) => e.mudouEmOutraAba === true);
  assert.equal(dados.size, 1);
  assert.equal(await API.apagarItem(a.id, { esperado: b.rev }), true);
});

test("E3a e E3b: Apagar tudo: a assinatura leva a rev; dado que mudou em outra aba (mesmo com o mesmo atualizadoEm) é recusado, e sem mudança apaga", async () => {
  const { API, dados } = carregarComBanco();
  const velho = { id: "a", texto: "x", criadoEm: 5, atualizadoEm: 5, rev: 1 };
  assert.notEqual(Armazenamento.assinatura([velho]), Armazenamento.assinatura([{ ...velho, rev: 2 }]), "só a rev mudou: a assinatura muda");
  const a = await API.salvarItem({ texto: "x" }, { esperado: null });
  const lida = (await API.contarTudo()).assinatura;
  await API.salvarItem({ id: a.id, texto: "mudou" }, { esperado: a.rev });
  await assert.rejects(API.apagarTudo({ esperado: lida }), (e) => e.mudouEmOutraAba === true);
  assert.equal(dados.size, 1);
  assert.equal(await API.apagarTudo({ esperado: (await API.contarTudo()).assinatura }), 1);
});

const pacote = (itens) => Armazenamento.prepararImportacao({ itens });
test("E4a e E4b: restaurar: cada item volta com rev NOVA, acima de qualquer uma que outra aba possa ter lido; a tela velha é recusada e o restaurado fica", async () => {
  const { API, dados } = carregarComBanco();
  const a = await API.salvarItem({ texto: "texto do backup" }, { esperado: null });          // rev 1: o backup é feito agora
  const noBackup = { ...dados.get(a.id) };
  await API.salvarItem({ id: a.id, texto: "editado depois do backup" }, { esperado: a.rev });  // rev 2; a aba A ainda tem a rev 1
  await API.substituirTudo(pacote([noBackup]));                                                // a aba B restaura o backup (que traz a rev 1)
  const restaurado = dados.get(a.id);
  assert.equal(restaurado.texto, "texto do backup");
  assert.ok(restaurado.rev > 2, "rev nova, acima da que existia: " + restaurado.rev);
  await assert.rejects(API.salvarItem({ id: a.id, texto: "da aba A, velha" }, { esperado: a.rev }), (e) => e.mudouEmOutraAba === true, "a aba A leu a rev 1: o restaurado é recusado");
  assert.equal(dados.get(a.id).texto, "texto do backup");
  const depois = await API.salvarItem({ id: a.id, texto: "depois de restaurar" }, { esperado: restaurado.rev });
  assert.equal(depois.rev, restaurado.rev + 1, "aba única: editar logo depois de restaurar com a rev lida passa");
});

test("E4: restaurar numa aba que já tem itens com rev muito alta, e ids que somem e voltam, nunca repete uma rev que uma aba velha possa ter", async () => {
  const { API, dados } = carregarComBanco();
  dados.set("alto", { id: "alto", texto: "x", criadoEm: 5, atualizadoEm: 5, rev: 3000000000000 });
  await API.substituirTudo(pacote([{ id: "alto", texto: "y", criadoEm: 5, atualizadoEm: 5 }, { id: "novo", texto: "z", criadoEm: 6, atualizadoEm: 6 }]));
  const revs = [...dados.values()].map((i) => i.rev);
  assert.ok(revs.every((r) => Number.isSafeInteger(r) && r > 3000000000000 && r <= 4102444800000), revs.join());
  assert.equal(new Set(revs).size, revs.length, "cada item com a sua");
});

test("E6a e E6b (migração): o banco antigo, com item sem rev, abre e grava sem alarme falso (rev 0 vira 1); e a aba velha dele é recusada se a outra gravou", async () => {
  const { API, dados } = carregarComBanco();
  dados.set("velho", { id: "velho", texto: "da 0.12.0", criadoEm: 100, atualizadoEm: 100 });   // nenhuma migração: o item só não tem rev
  const lido = (await API.lerItem("velho"));
  assert.equal(lido.rev, undefined);
  const b = await API.salvarItem({ id: "velho", texto: "gravado pela aba B" }, { esperado: lido.rev || 0 });
  assert.equal(b.rev, 1);
  await assert.rejects(API.salvarItem({ id: "velho", texto: "aba A" }, { esperado: 0 }), (e) => e.mudouEmOutraAba === true);
  assert.equal(dados.get("velho").texto, "gravado pela aba B");
});

test("A2: aba ainda na 0.12.0 (grava sem rev, mas muda atualizadoEm): a gravação e o Apagar da aba nova são recusados, a aba nova não apaga o que a velha gravou e nada se perde", async () => {
  const { API, dados } = carregarComBanco();
  dados.set("v", { id: "v", texto: "original", criadoEm: 100, atualizadoEm: 100 });
  const lido = await API.lerItem("v");                                                       // a aba nova leu: sem rev, atualizadoEm 100 (vale rev 0)
  dados.set("v", { id: "v", texto: "da aba 0.12.0", criadoEm: 100, atualizadoEm: 200 });    // a aba velha gravou: continua sem rev
  await assert.rejects(API.salvarItem({ id: "v", texto: "da aba nova" }, { esperado: lido }), (e) => e.mudouEmOutraAba === true && MSG.test(e.message));
  await assert.rejects(API.apagarItem("v", { esperado: lido }), (e) => e.mudouEmOutraAba === true);
  assert.deepEqual([dados.get("v").texto, dados.size], ["da aba 0.12.0", 1]);
  const agora = await API.salvarItem({ id: "v", texto: "depois de recarregar" }, { esperado: await API.lerItem("v") });
  assert.equal(agora.rev, 1, "com o item relido a gravação passa");
});

test("A2: a aba velha apaga a rev e a aba nova a põe de volta: quem leu a rev 1 antes disso é recusado (só a rev não basta)", async () => {
  const { API, dados } = carregarComBanco();
  const a = await API.salvarItem({ texto: "um" }, { esperado: null });                       // rev 1; as abas A e B leram
  const lidoA = await API.lerItem(a.id);
  dados.set(a.id, { id: a.id, texto: "da aba velha", criadoEm: a.criadoEm, atualizadoEm: a.atualizadoEm + 100 });   // a velha grava sem rev
  const b = await API.salvarItem({ id: a.id, texto: "da aba C" }, { esperado: await API.lerItem(a.id) });          // outra aba nova lê rev 0 e grava: rev 1 de novo
  assert.equal(b.rev, 1);
  await assert.rejects(API.salvarItem({ id: a.id, texto: "da aba A" }, { esperado: lidoA }), (e) => e.mudouEmOutraAba === true);
  assert.equal(dados.get(a.id).texto, "da aba C");
  await assert.rejects(API.apagarItem(a.id, { esperado: lidoA }), (e) => e.mudouEmOutraAba === true);
  assert.equal(dados.size, 1);
  assert.equal(await API.apagarItem(a.id, { esperado: b }), true, "o item que a aba leu agora apaga");
});

test("A2: o `esperado` de um item mal formado (sem atualizadoEm, fora da faixa) é erro de quem chama, não passa em silêncio", () => {
  const atual = { id: "a", texto: "x", criadoEm: 5, atualizadoEm: 5, rev: 2 };
  assert.equal(Armazenamento.conferirEsperado(atual, { rev: 2, atualizadoEm: 5 }), true);
  assert.equal(Armazenamento.conferirEsperado(atual, { rev: 2, atualizadoEm: 6 }), false);
  assert.equal(Armazenamento.conferirEsperado(atual, { rev: 1, atualizadoEm: 5 }), false);
  for (const ruim of [{ rev: 2 }, { rev: 2, atualizadoEm: -1 }, { rev: 2, atualizadoEm: "5" }, { rev: 1.5, atualizadoEm: 5 }]) assert.throws(() => Armazenamento.conferirEsperado(atual, ruim), /esperado/, JSON.stringify(ruim));
});

test("a mensagem da aba velha diz o que o Recarregar faz com o texto digitado, nos três catálogos (pt-BR com o texto, en e es com a chave)", () => {
  const pt = require("../src/idiomas/pt-BR.js");
  assert.match(pt["armazenamento.outra-aba"], /^Este registro mudou em outra aba\. Ao tocar em Recarregar, o campo mostra a versão da outra aba e o seu texto é descartado\. Copie-o antes, se quiser guardar\.$/);
  assert.equal(pt["armazenamento.apagado-outra-aba"], "Este registro foi apagado em outra aba.");
  for (const l of ["en", "es"]) for (const k of ["armazenamento.outra-aba", "armazenamento.apagado-outra-aba"]) assert.ok(k in require("../src/idiomas/" + l + ".js"), l + " sem " + k);
});

test("CA-12: backup antigo, sem rev, restaura (rev passa a existir); e o arquivo gerado agora é aditivo: itens com os mesmos quatro campos da 0.12.0, sem rev", async () => {
  for (const arq of ["tests/fixtures/copia-0.12.0.json", "tests/fixtures/copia-0.6.1.json"]) {
    const aberto = Backup.importar(ler(arq), { app: "prazos-facil" });
    assert.equal(aberto.ok, true, arq);
    const { API, dados } = carregarComBanco();
    await API.substituirTudo(Armazenamento.prepararImportacao(aberto.dados));
    assert.ok(dados.size > 0 && [...dados.values()].every((i) => Number.isSafeInteger(i.rev) && i.rev >= 1), arq);
  }
  const { API } = carregarComBanco();
  const a = await API.salvarItem({ texto: "um" }, { esperado: null });
  await API.salvarItem({ texto: "dois" }, { esperado: null });
  // O fluxo do Exportar (src/app.js): prepararImportacao confere e limpa; o arquivo leva só o que a 0.12.0 também conhece.
  const arquivo = Backup.exportar({ itens: Armazenamento.prepararImportacao({ itens: await API.listarItens() }).itens }, OPCOES);
  for (const it of JSON.parse(arquivo).dados.itens) assert.deepEqual(Object.keys(it).sort(), ["atualizadoEm", "criadoEm", "id", "texto"], "a 0.12.0 ainda restaura este arquivo");
  assert.ok(a.rev >= 1);
});


// ---------- T-3: salvarRegistro (E9), apagarRegistro (E10) e desfazerApagar (E7) ----------
async function comItem(API) { return API.salvarItem({ texto: "dono" }, { esperado: null }); }
test("E9a: salvarRegistro em aba única, sem falso alarme: gravar várias vezes com a rev que a própria gravação devolveu, em garantia, chamado e comprovante", async () => {
  const { API } = carregarComBanco();
  const it = await comItem(API);
  let g = await API.salvarRegistro("garantias", { itemId: it.id, tipo: "legal", inicio: "2027-03-10", meses: 3 }, { esperado: null });
  let c = await API.salvarRegistro("chamados", { disse: "a", instante: 1700000000000 }, { esperado: null });
  for (let i = 0; i < 15; i++) { g = await API.salvarRegistro("garantias", { id: g.id, quem: "q" + i }, { esperado: g }); c = await API.salvarRegistro("chamados", { id: c.id, disse: "d" + i }, { esperado: c }); }
  assert.deepEqual([g.rev, c.rev], [16, 16]);
});
test("E9b: salvarRegistro em duas abas: a gravação com a rev velha é recusada, a que leu o registro novo passa, e item novo com id que já existe é recusado", async () => {
  const { API, loja } = carregarComBanco();
  const c = await API.salvarRegistro("chamados", { disse: "original", instante: 1700000000000 }, { esperado: null });
  await API.salvarRegistro("chamados", { id: c.id, disse: "da aba B" }, { esperado: c });
  await assert.rejects(API.salvarRegistro("chamados", { id: c.id, disse: "da aba A" }, { esperado: c }), (e) => e.mudouEmOutraAba === true && MSG.test(e.message));
  assert.equal(loja("chamados").get(c.id).disse, "da aba B");
  await assert.rejects(API.salvarRegistro("chamados", { id: c.id, disse: "x", instante: 1700000000000 }, { esperado: null }), (e) => e.mudouEmOutraAba === true);
  await assert.rejects(API.salvarRegistro("chamados", { disse: "sem esperado", instante: 1700000000000 }), (e) => e.regra === true, "sem `esperado` é erro de quem chama");
  await assert.rejects(API.salvarRegistro("itens", { texto: "x" }, { esperado: null }), (e) => e.regra === true, "item não passa por aqui");
});
test("E10a: apagarRegistro em aba única apaga e devolve true; o que já não existe devolve false; o chamado leva os comprovantes dele", async () => {
  const { API, loja } = carregarComBanco();
  const c = await API.salvarRegistro("chamados", { disse: "a", instante: 1700000000000 }, { esperado: null });
  assert.equal(await API.apagarRegistro("chamados", c.id, { esperado: c }), true);
  assert.equal(await API.apagarRegistro("chamados", c.id, { esperado: c }), false);
  assert.equal(loja("chamados").size, 0);
  assert.equal(await API.apagarRegistro("garantias", "x", { esperado: 1 }), false);
});
test("E10b: apagarRegistro em duas abas: a rev velha é recusada e o registro fica; sem `esperado` também", async () => {
  const { API, loja } = carregarComBanco();
  const c = await API.salvarRegistro("chamados", { disse: "a", instante: 1700000000000 }, { esperado: null });
  const novo = await API.salvarRegistro("chamados", { id: c.id, disse: "b" }, { esperado: c });
  await assert.rejects(API.apagarRegistro("chamados", c.id, { esperado: c }), (e) => e.mudouEmOutraAba === true);
  await assert.rejects(API.apagarRegistro("chamados", c.id), (e) => e.regra === true);
  assert.equal(loja("chamados").size, 1);
  assert.equal(await API.apagarRegistro("chamados", c.id, { esperado: novo }), true);
});
test("E7a: Desfazer em aba única devolve o item apagado com rev acima da que a tela leu; E7b: em duas abas, a tela que leu antes de apagar é recusada ao gravar e ao apagar", async () => {
  const { API, dados } = carregarComBanco();
  const it = await comItem(API);
  const copia = await API.apagarItem(it.id, { esperado: it, copia: true });
  const volta = await API.desfazerApagar(copia, {});
  assert.ok(volta.rev > it.rev && dados.has(it.id));
  await assert.rejects(API.salvarItem({ id: it.id, texto: "da aba velha" }, { esperado: it }), (e) => e.mudouEmOutraAba === true);
  await assert.rejects(API.apagarItem(it.id, { esperado: it }), (e) => e.mudouEmOutraAba === true);
  assert.equal(dados.get(it.id).texto, "dono");
  await assert.rejects(API.desfazerApagar(copia, {}), (e) => e.regra === true, "o que já voltou não volta de novo por cima");
});

// Escritores: cada `api.<nome> = ` de src/armazenamento.js (função ou seta) cujo corpo abre transação de escrita ou chama put/add/delete/clear.
function escritoresDoArmazenamento(codigo) {
  const { codigo: c } = lerCodigo(codigo);
  return ("\n" + c).split(/\n\s*api\.(\w+)\s*=\s*/).slice(1).reduce((r, x, i, v) => (i % 2 === 0 && /"readwrite"|\b\w+\.(?:put|add|delete|clear)\(|\.transaction\(/.test(v[i + 1]) ? [...r, x] : r), []);
}
// Em outro arquivo de src/: IndexedDB, transação, loja ou put/add/delete/clear de loja.
function escritaFora(codigo) {
  const { codigo: c0, emString } = lerCodigo(codigo), c = [...c0].map((ch, i) => (emString[i] ? " " : ch)).join("");   // sem comentários e sem o que está entre aspas
  return [...c.matchAll(/\bindexedDB\b|\.objectStore\(|\.transaction\(|\.(?:put|clear)\(|\b(?:store|tx|os)\.(?:add|delete)\(|\.objectStore\([^)]*\)\.(?:add|delete)\(/g)].map((m) => m[0]);
}
const arquivosDeSrc = () => readdirSync(new URL("../src/", import.meta.url), { recursive: true }).filter((n) => n.endsWith(".js")).map((n) => "src/" + n.replace(/\\/g, "/"));
test("CA-14: o detector de escritores pega função de seta, put/add/delete/clear e transação em outro arquivo, e não acusa leitura", () => {
  assert.deepEqual(escritoresDoArmazenamento('  api.salvar = function (x) { return transacao("readwrite", function (s) { s.put(x); }); };\n  api.apagar = (id) => transacao("readwrite", (s) => s.delete(id));\n  api.limpar = async o => { const s = await loja(); s.clear(); };\n  api.ler = function (id) { return transacao("readonly", function (s) { s.get(id); }); };\n'), ["salvar", "apagar", "limpar"]);
  for (const ruim of ["x.objectStore('itens').put(1)", "indexedDB.open('x')", "var t = db.transaction('itens', 'readwrite')", "store.add(1)", "tx.delete(1)", "banco.clear()", "outro.put(1)", "db.objectStore('i').delete(1)"]) assert.notDeepEqual(escritaFora(ruim), [], ruim);
  for (const ok of ["var s = new Set(); s.add(1); s.delete(1)", "el.classList.add('x')", "// store.put(1) é comentário", "var t = 'indexedDB.open'", "map.delete(k)"]) assert.deepEqual(escritaFora(ok), [], ok);
});
// ---------- inventário de escritores (regra D) ----------
const inventario = ler("docs/INVENTARIO-DE-ESCRITORES.md");
const linhas = inventario.split("\n").filter((l) => /^\| E\d/.test(l)).map((l) => l.split("|").map((c) => c.trim()).slice(1, -1));
const aba = ler("tests/aba-velha.test.mjs"), e2e = ler("tests/e2e/aba-velha.e2e.mjs");
test("CA-14: o inventário de escritores (docs/INVENTARIO-DE-ESCRITORES.md) lista todo escritor do banco, e cada um tem a trava, a rev e dois testes que existem", () => {
  assert.ok(linhas.length >= 7, "linhas do inventário: " + linhas.length);
  for (const l of linhas) assert.ok(l.length === 7 && l.every(Boolean), "linha incompleta: " + l.join(" | "));
  // todo `api.<nome> = ...` do armazenamento (função comum ou de seta) que escreve, e nenhum outro arquivo de src/ mexe no IndexedDB
  const escritores = escritoresDoArmazenamento(ler("src/armazenamento.js") + "\n" + ler("src/armazenamento-gravar.js"));
  assert.deepEqual(escritores.sort(), ["apagarItem", "apagarRegistro", "apagarTudo", "desfazerApagar", "salvarItem", "salvarRegistro", "substituirTudo"], "escritores achados no código");
  for (const nome of escritores) assert.ok(linhas.some((l) => l[1].includes("Armazenamento." + nome)), "escritor fora do inventário: " + nome);
  for (const f of arquivosDeSrc().filter((x) => x !== "src/armazenamento.js" && x !== "src/armazenamento-gravar.js")) assert.deepEqual(escritaFora(ler(f)), [], f + ": escreve no banco fora do escritor listado (Armazenamento)");
  // quem escreve em localStorage além do rascunho é só preferência do aparelho (docs/guardado-no-aparelho.json): o rascunho é o único que guarda texto da pessoa
  assert.ok(linhas.some((l) => l[1].includes("src/rascunho.js")), "rascunho no inventário");
  assert.ok(linhas.some((l) => /Desfazer/i.test(l[0])), "Desfazer no inventário (mesmo que não exista no molde)");
  assert.ok(linhas.some((l) => /migra/i.test(l[0])), "migração no inventário");
  // os dois testes de cada linha existem (pelo código na frente do título: E1a, E1b...)
  for (const l of linhas) for (const [coluna, arquivo, onde] of [[5, aba + e2e, "aba única"], [6, aba + e2e, "duas abas"]]) {
    if (/^não (existe|se aplica)/i.test(l[coluna])) continue;
    assert.ok(new RegExp("test\\(\"[^\"]*\\b" + l[coluna] + "\\b").test(arquivo), l[0] + ": falta o teste " + l[coluna] + " (" + onde + ")");
  }
});
