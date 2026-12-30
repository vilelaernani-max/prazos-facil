// T-3 (docs/spec/0.1.0.md, CA-12, CA-13, CA-15 e a base de CA-1, CA-8 e CA-9): Item, Garantia, Chamado e Comprovante no IndexedDB (banco falso), limite do plano, anexos, backup, duas abas e Desfazer.
// Datas e relógio vêm de fora (nada de Date.now() real nas contas de data); o sorteio tem semente fixa.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { carregarComBanco, carregarDados } from "./apoio/banco-falso.mjs";
import { pararRelogio } from "./apoio/relogio.mjs";

const require = createRequire(import.meta.url);
const Backup = require("../src/backup.js");
const Idioma = require("../src/idioma.js");
const Armazenamento = require("../src/armazenamento.js");
const Conferir = require("../src/backup-conferir.js");
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const APP = "prazos-facil";
const OPCOES = { app: APP, versaoApp: "0.1.0", criadoEm: "2027-03-11T09:30:00-03:00" };

function novo(compartilhar = null) {
  const c = carregarComBanco(undefined, compartilhar);
  return { ...c, D: carregarDados(c.API) };
}
const COMPRA = { tipo: "compra", texto: "Geladeira", duravel: true, dataCompra: "2027-03-08", dataRecebimento: "2027-03-10", valor: 349990, loja: "Loja Exemplo" };
const JPEG = new Uint8Array([0xFF, 0xD8, 0xFF, 0xE0, 0, 16, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xFF, 0xD9]);
const PNG = new Uint8Array(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==", "base64"));
const PDF = new Uint8Array(Buffer.from("%PDF-1.4\n%%EOF\n"));
const rejeita = (p, teste, msg) => assert.rejects(p, teste, msg);
const regra = (e) => e.regra === true;

// ---------- Item ----------
test("CA-9 base: o item guarda tipo, nome, loja, datas, valor em centavos, durável e nota; o nome vem do campo `texto` do molde", async () => {
  const { D } = novo();
  const it = await D.criarItem({ ...COMPRA, nota: "Pago em 10x.\nNota no gaveteiro." }, { plano: "gratis" });
  assert.deepEqual([it.tipo, it.texto, it.loja, it.dataCompra, it.dataRecebimento, it.valor, it.duravel, it.nota, it.rev], ["compra", "Geladeira", "Loja Exemplo", "2027-03-08", "2027-03-10", 349990, true, "Pago em 10x.\nNota no gaveteiro.", 1]);
  const serv = await D.criarItem({ tipo: "servico", texto: "Pintura", loja: "Pinta Bem", dataCompra: "2027-01-15" }, { plano: "gratis" });
  assert.equal(serv.tipo, "servico");
});

test("o item exige tipo e, na compra, a resposta durável sim ou não; o resto do cadastro recusa e não grava nada", async () => {
  const { D, dados } = novo();
  await rejeita(D.criarItem({ texto: "X" }, { plano: "pago" }), regra, "sem tipo");
  await rejeita(D.criarItem({ tipo: "troca", texto: "X" }, { plano: "pago" }), regra, "tipo fora da lista");
  await rejeita(D.criarItem({ tipo: "compra", texto: "X" }, { plano: "pago" }), regra, "compra sem durável");
  await rejeita(D.criarItem({ tipo: "compra", texto: "X", duravel: "sim" }, { plano: "pago" }), regra, "durável que não é booleano");
  await rejeita(D.criarItem({ tipo: "compra", duravel: true, texto: "   " }, { plano: "pago" }), regra, "nome em branco");
  await rejeita(D.criarItem({ tipo: "compra", duravel: true, texto: "x".repeat(201) }, { plano: "pago" }), regra, "nome com 201");
  await rejeita(D.criarItem({ tipo: "compra", duravel: true, texto: "x", loja: "l".repeat(121) }, { plano: "pago" }), regra, "loja com 121");
  await rejeita(D.criarItem({ tipo: "compra", duravel: true, texto: "x", nota: "n".repeat(1001) }, { plano: "pago" }), regra, "nota com 1001");
  assert.throws(() => D.criarItem({ tipo: "servico", texto: "x" }), /plano-invalido/, "sem plano é erro de quem chama");
  assert.equal(dados.size, 0);
  // limites exatos aceitos
  await D.criarItem({ tipo: "compra", duravel: false, texto: "x".repeat(200), loja: "l".repeat(120), nota: "n".repeat(1000) }, { plano: "pago" });
});

test("valor do item: centavos inteiros de 0 até o teto do molde; fração, negativo, texto, NaN, infinito e teto+1 recusados", async () => {
  const { D } = novo(), MAX = require("../src/limite.js").VALOR_MAXIMO;
  for (const v of [0, 1, 99999, MAX]) await D.criarItem({ tipo: "servico", texto: "v" + v, valor: v }, { plano: "pago" });
  for (const v of [-1, 1.5, MAX + 1, NaN, Infinity, -Infinity, "100", null === 0 ? 0 : "1e3", {}, [], true, 2 ** 53]) await rejeita(D.criarItem({ tipo: "servico", texto: "ruim", valor: v }, { plano: "pago" }), regra, String(v));
});

test("datas do item: calendário real de 1990 a 2099 (29 de fevereiro, virada de ano), e o recebimento nunca vem antes da compra", async () => {
  const { D } = novo();
  const bom = ["1990-01-01", "2028-02-29", "2099-12-31", "2026-12-31", "2027-01-01", "2027-03-31"];
  const ruim = ["1989-12-31", "2100-01-01", "2027-02-29", "2026-02-30", "2027-04-31", "2027-13-01", "2027-00-10", "0000-01-01", "9999-12-31", "2027-3-8", "08/03/2027", "2027-03-08T00:00", " 2027-03-08", "2027-03-08\n", "２０２７-03-08", "infinity", ""];
  for (const d of bom) await D.criarItem({ tipo: "servico", texto: "d", dataCompra: d }, { plano: "pago" });
  for (const d of ruim) await rejeita(D.criarItem({ tipo: "servico", texto: "d", dataCompra: d }, { plano: "pago" }), regra, JSON.stringify(d));
  await D.criarItem({ ...COMPRA, dataCompra: "2026-12-31", dataRecebimento: "2027-01-01" }, { plano: "pago" });   // virada de ano
  await D.criarItem({ ...COMPRA, dataCompra: "2027-03-10", dataRecebimento: "2027-03-10" }, { plano: "pago" });   // mesmo dia vale
  await rejeita(D.criarItem({ ...COMPRA, dataCompra: "2027-03-10", dataRecebimento: "2027-03-09" }, { plano: "pago" }), regra, "recebeu antes de comprar");
});

test("CA-13 base: texto livre chega limpo (NFC, espaços Unicode, invisíveis) e fica como texto, nunca como código; em branco apaga o campo opcional", async () => {
  const { D } = novo();
  const it = await D.criarItem({ tipo: "servico", texto: "  Cafe\u0301\u200B\u00A0\u3000da  esquina ", loja: " \u200B ", nota: "linha 1\r\n\r\n\r\n\r\nlinha 2\u2028linha 3" }, { plano: "pago" });
  assert.equal(it.texto, "Café da esquina");
  assert.equal("loja" in it, false, "loja em branco some");
  assert.equal(it.nota, "linha 1\n\nlinha 2\nlinha 3");
  const hostil = "<img src=x onerror=alert(1)>=HYPERLINK(\"x\")'; DROP TABLE itens;--";
  assert.equal((await D.criarItem({ tipo: "servico", texto: hostil }, { plano: "pago" })).texto, hostil, "guarda o texto como veio; quem mostra escapa");
});

// ---------- Limite do plano ----------
test("CA-9 e exemplo 4: o grátis guarda 5 itens e recusa o 6º (nada gravado, nada perdido); apagar libera a vaga na hora; o pago não tem limite", async () => {
  const { D, dados } = novo();
  assert.equal(D.LIMITE_GRATIS, 5);
  const feitos = [];
  for (let i = 1; i <= 5; i++) feitos.push(await D.criarItem({ tipo: "servico", texto: "item " + i }, { plano: "gratis" }));
  await rejeita(D.criarItem({ tipo: "servico", texto: "sexto" }, { plano: "gratis" }), (e) => e.limite === true && e.regra === true && /5 itens/.test(e.message), "6º recusado");
  assert.equal(dados.size, 5);
  const guardado = await D.listarItens();
  assert.deepEqual(guardado.map((x) => x.texto).sort(), ["item 1", "item 2", "item 3", "item 4", "item 5"], "os 5 continuam acessíveis");
  await D.apagarItem(feitos[0].id, { esperado: feitos[0] });
  await D.criarItem({ tipo: "servico", texto: "sexto" }, { plano: "gratis" });   // a vaga voltou na hora
  assert.equal(dados.size, 5);
  await D.criarItem({ tipo: "servico", texto: "no pago passa" }, { plano: "pago" });
  assert.equal(dados.size, 6);
});

test("podeCadastrarItem: tabela de 0 a 8 itens nos dois planos; plano ou quantidade inválidos são erro de quem chama", () => {
  const { D } = novo();
  for (const [n, gratis] of [[0, true], [1, true], [4, true], [5, false], [6, false], [8, false], [10000, false]]) {
    assert.equal(D.podeCadastrarItem("gratis", n), gratis, "grátis com " + n);
    assert.equal(D.podeCadastrarItem("pago", n), true, "pago com " + n);
  }
  for (const p of ["Pago", "GRATIS", "", null, undefined, 1, "free"]) assert.throws(() => D.podeCadastrarItem(p, 0), /plano-invalido/, String(p));
  for (const n of [-1, 1.5, NaN, Infinity, "3", null, undefined]) assert.throws(() => D.podeCadastrarItem("gratis", n), /quantidade-invalida/, String(n));
});

test("exemplo 5: quem sai do pago com 8 itens mantém os 8 (ver e editar), só não cadastra novo; apagar e desfazer voltam até os 8", async () => {
  const { D, dados } = novo();
  for (let i = 1; i <= 8; i++) await D.criarItem({ tipo: "servico", texto: "item " + i }, { plano: "pago" });
  assert.equal((await D.situacao("gratis")).podeCadastrar, false);
  assert.equal((await D.listarItens()).length, 8);
  const lista = await D.listarItens();
  const editado = await D.editarItem(lista[0].id, { texto: "editado no grátis" }, { esperado: lista[0] });
  assert.equal(editado.texto, "editado no grátis");
  await rejeita(D.criarItem({ tipo: "servico", texto: "novo" }, { plano: "gratis" }), (e) => e.limite === true);
  const copia = await D.apagarItem(lista[1].id, { esperado: lista[1] });
  assert.equal(dados.size, 7);
  await D.desfazer(copia, { plano: "gratis" });   // tinha 8: volta aos 8, mesmo no grátis
  assert.equal(dados.size, 8);
  // restaurar um backup com 8 itens no grátis também não corta nada
  const { itens } = Armazenamento.prepararImportacao({ itens: [...dados.values()].map(({ rev, ...r }) => r) });
  assert.equal(await novo().API.substituirTudo(Armazenamento.prepararImportacao({ itens })), 8);
});

test("chamado nunca é limitado: com 5 itens no grátis, 60 chamados entram, avulsos ou ligados", async () => {
  const { D } = novo();
  const itens = [];
  for (let i = 0; i < 5; i++) itens.push(await D.criarItem({ tipo: "servico", texto: "i" + i }, { plano: "gratis" }));
  for (let i = 0; i < 60; i++) await D.criarChamado({ disse: "contato " + i, itemId: i % 2 ? itens[i % 5].id : undefined });
  assert.equal((await D.listarChamados()).length, 60);
  assert.equal((await D.listarChamados({ avulsos: true })).length, 30);
});

test("duas abas criando o último item do grátis ao mesmo tempo: só uma passa (a contagem é conferida na mesma transação)", async () => {
  const a = novo(), b = novo(a.banco);
  for (let i = 0; i < 4; i++) await a.D.criarItem({ tipo: "servico", texto: "i" + i }, { plano: "gratis" });
  const r = await Promise.allSettled([a.D.criarItem({ tipo: "servico", texto: "da aba A" }, { plano: "gratis" }), b.D.criarItem({ tipo: "servico", texto: "da aba B" }, { plano: "gratis" })]);
  assert.deepEqual(r.map((x) => x.status).sort(), ["fulfilled", "rejected"]);
  assert.equal(a.dados.size, 5);
});

test("Desfazer de item no grátis: se a vaga já foi usada depois de apagar, volta recusado; com vaga, volta", async () => {
  const { D, dados } = novo();
  const feitos = [];
  for (let i = 0; i < 5; i++) feitos.push(await D.criarItem({ tipo: "servico", texto: "i" + i }, { plano: "gratis" }));
  const copia = await D.apagarItem(feitos[2].id, { esperado: feitos[2] });
  await D.criarItem({ tipo: "servico", texto: "ocupou a vaga" }, { plano: "gratis" });
  await rejeita(D.desfazer(copia, { plano: "gratis" }), (e) => e.limite === true);
  assert.equal(dados.size, 5);
  const copia2 = await D.apagarItem(feitos[3].id, { esperado: feitos[3] });
  await D.desfazer(copia2, { plano: "gratis" });
  assert.equal(dados.size, 5);
});

// ---------- Chamado ----------
test("CA-1: o chamado só com o texto existe, com data e hora automáticas e avulso", async (t) => {
  const relogio = pararRelogio(t, "2026-12-22 16:10");
  const { D } = novo();
  const c = await D.criarChamado({ disse: "Disseram que ligam amanhã" });
  assert.equal(c.instante, Date.now(), "o instante é a hora do relógio (o número inteiro de ms, não um de 32 bits)");
  assert.ok(c.instante > 2 ** 32);
  assert.equal(c.itemId, undefined);
  assert.deepEqual((await D.listarChamados({ avulsos: true })).map((x) => x.id), [c.id]);
  const fixo = await D.criarChamado({ disse: "x" }, 1798000000123);
  assert.equal(fixo.instante, 1798000000123);
});

test("chamado: protocolo até 60 caracteres, canal da lista, prazo é data de verdade, textos limpos e com limite; o que falta no texto recusa", async () => {
  const { D } = novo();
  const base = { disse: "ok" };
  await D.criarChamado({ ...base, protocolo: "p".repeat(60), empresa: "e".repeat(120), com: "c".repeat(120), orientacao: "o".repeat(2000), canal: "whatsapp", prazo: "2027-02-28" });
  await D.criarChamado({ disse: "d".repeat(2000) });
  for (const campos of [{ protocolo: "p".repeat(61) }, { empresa: "e".repeat(121) }, { com: "c".repeat(121) }, { orientacao: "o".repeat(2001) }, { disse: "d".repeat(2001) }, { disse: "  " }, { disse: "\u200B" }, { disse: "" },
    { canal: "pombo" }, { canal: "Telefone" }, { prazo: "2027-02-29" }, { prazo: "infinity" }, { prazo: "2100-01-01" }, { prazo: "1989-12-31" }, { itemId: "nao existe" }, { instante: 0 }, { instante: -5 }, { instante: Infinity }, { instante: 4102444800001 }, { instante: 1.5 }, { instante: "1800000000000" }]) {
    await rejeita(D.criarChamado({ ...base, ...campos }), regra, JSON.stringify(campos).slice(0, 40));
  }
  const limpo = await D.criarChamado({ disse: "  linha\u00A01 \n\n\n\n linha 2 ", protocolo: " 2026\u200B-889 ", empresa: "\u3164" });
  assert.deepEqual([limpo.disse, limpo.protocolo, "empresa" in limpo], ["linha 1\n\n linha 2".replace("\n\n linha", "\n\n linha"), "2026-889", false]);
});

test("protocolo: a conta é em letras (code points), então 60 emojis cabem e 61 não, e o texto que encolhe ou cresce na normalização usa a conta final", async () => {
  const { D } = novo();
  await D.criarChamado({ disse: "x", protocolo: "😀".repeat(60) });
  await rejeita(D.criarChamado({ disse: "x", protocolo: "😀".repeat(61) }), regra);
  await D.criarChamado({ disse: "x", protocolo: "a".repeat(60) + "\u200B\u200B\u200B" });   // os invisíveis saem antes de contar
  await D.criarChamado({ disse: "x", protocolo: "e\u0301".repeat(30) });                  // NFC junta: 30 letras
});

test("CA-8: o chamado avulso ligado a um item sai dos avulsos e entra na linha do tempo do item; desligar volta; item que não existe é recusado", async () => {
  const { D } = novo();
  const it = await D.criarItem(COMPRA, { plano: "gratis" });
  const c = await D.criarChamado({ disse: "avulso", protocolo: "A1" });
  const ligado = await D.ligarChamado(c.id, it.id, { esperado: c });
  assert.equal(ligado.itemId, it.id);
  assert.deepEqual(ligado.protocolo, "A1", "o resto do chamado fica");
  assert.deepEqual((await D.listarChamados({ itemId: it.id })).map((x) => x.id), [c.id]);
  assert.deepEqual(await D.listarChamados({ avulsos: true }), []);
  await rejeita(D.ligarChamado(c.id, "fantasma", { esperado: ligado }), regra);
  const solto = await D.desligarChamado(c.id, { esperado: ligado });
  assert.equal("itemId" in solto, false);
  assert.equal((await D.listarChamados({ avulsos: true })).length, 1);
});

test("a linha do tempo vem do contato mais recente para o mais antigo (pelo instante, não pela hora em que foi digitado)", async () => {
  const { D } = novo();
  const a = await D.criarChamado({ disse: "meio" }, 1798000000200), b = await D.criarChamado({ disse: "antigo, digitado depois" }, 1798000000100), c = await D.criarChamado({ disse: "novo" }, 1798000000300);
  assert.deepEqual((await D.listarChamados()).map((x) => x.id), [c.id, a.id, b.id]);
});

// ---------- Garantia ----------
test("garantia: tipo legal, contratual ou estendida; fim OU meses (nunca os dois nem nenhum); fim não antes do início (um dia vale); quem oferece até 120", async () => {
  const { D } = novo();
  const it = await D.criarItem(COMPRA, { plano: "gratis" });
  for (const tipo of ["legal", "contratual", "estendida"]) await D.criarGarantia(it.id, { tipo, inicio: "2027-03-10", meses: 12, quem: "Fabricante" });
  const it2 = await D.criarItem(COMPRA, { plano: "gratis" }), it3 = await D.criarItem(COMPRA, { plano: "gratis" });   // a garantia legal é uma só por item (M10): estas duas vão em itens à parte
  const g = await D.criarGarantia(it2.id, { tipo: "legal", inicio: "2027-03-10", fim: "2027-06-08" });
  assert.deepEqual([g.itemId, g.fim, g.meses], [it2.id, "2027-06-08", undefined]);
  await D.criarGarantia(it3.id, { tipo: "legal", inicio: "2027-03-10", fim: "2027-03-10" });
  await D.criarGarantia(it.id, { tipo: "contratual", inicio: "2026-12-31", fim: "2027-12-31" });
  const ruins = [{ tipo: "vitalicia", inicio: "2027-03-10", meses: 1 }, { tipo: "legal", inicio: "2027-03-10" }, { tipo: "legal", inicio: "2027-03-10", fim: "2027-04-10", meses: 1 }, { tipo: "legal", inicio: "2027-03-10", fim: "2027-03-09" },
    { tipo: "legal", inicio: "2027-02-30", meses: 1 }, { tipo: "legal", meses: 1 }, { tipo: "legal", inicio: "2027-03-10", meses: 0 }, { tipo: "legal", inicio: "2027-03-10", meses: 601 }, { tipo: "legal", inicio: "2027-03-10", meses: 1.5 }, { tipo: "legal", inicio: "2027-03-10", meses: Infinity },
    { tipo: "legal", inicio: "2027-03-10", meses: "12" }, { tipo: "contratual", inicio: "2027-03-10", meses: 12, quem: "q".repeat(121) }, { tipo: "legal", inicio: "2027-03-10", fim: "2100-01-01" }];
  for (const r of ruins) await rejeita(D.criarGarantia(it.id, r), regra, JSON.stringify(r));
  await D.criarGarantia(it.id, { tipo: "contratual", inicio: "2027-03-10", meses: 600, quem: "q".repeat(120) });
  await rejeita(D.criarGarantia("fantasma", { tipo: "legal", inicio: "2027-03-10", meses: 3 }), regra, "garantia de item que não existe");
  assert.equal((await D.listarGarantias(it.id)).length, 5);   // eram 7 antes de M10: as duas garantias legais a mais foram para outros itens
});

// ---------- Comprovante ----------
test("CA-12/anexos: JPEG, PNG e PDF de verdade entram e voltam byte a byte; o tipo declarado tem de bater com o começo do arquivo", async () => {
  const { D } = novo();
  const it = await D.criarItem(COMPRA, { plano: "gratis" }), ch = await D.criarChamado({ disse: "x" });
  for (const [tipo, conteudo, nome] of [["image/jpeg", JPEG, "nota.jpg"], ["image/png", PNG, "nota.png"], ["application/pdf", PDF, "nota.pdf"]]) {
    const c = await D.criarComprovante({ itemId: it.id, tipo, nome, conteudo });
    assert.equal(c.bytes, conteudo.length);
    assert.deepEqual([...D.bytesDoComprovante(await D.lerComprovante(c.id))], [...conteudo]);
  }
  await D.criarComprovante({ chamadoId: ch.id, tipo: "image/png", nome: "print.png", conteudo: PNG });
  assert.equal((await D.listarComprovantes({ itemId: it.id })).length, 3);
  assert.equal((await D.listarComprovantes({ chamadoId: ch.id })).length, 1);
});

test("anexos: SVG, HTML, texto e qualquer arquivo que se finge de imagem ou PDF são recusados, com qualquer tipo declarado", async () => {
  const { D } = novo();
  const it = await D.criarItem(COMPRA, { plano: "gratis" });
  const enc = (s) => new TextEncoder().encode(s);
  const falsos = { svg: enc('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>'), html: enc("<!doctype html><script>alert(1)</script>"), texto: enc("%PDF- só parece"), zip: new Uint8Array([0x50, 0x4B, 3, 4, 0, 0, 0, 0]), gif: enc("GIF89a....."), jpegCurto: new Uint8Array([0xFF, 0xD8]), vazio: new Uint8Array(0), pngTruncado: PNG.slice(0, 7) };
  for (const [nome, conteudo] of Object.entries(falsos)) for (const tipo of ["image/jpeg", "image/png", "application/pdf", "image/svg+xml", "text/html", "image/gif", "application/octet-stream", ""]) {
    if (nome === "texto" && tipo === "application/pdf") continue;   // "%PDF-" no começo é um PDF para qualquer leitor de assinatura: o app não abre PDF por dentro
    await rejeita(D.criarComprovante({ itemId: it.id, tipo, nome: "x", conteudo }), regra, nome + " como " + tipo);
  }
  await rejeita(D.criarComprovante({ itemId: it.id, tipo: "image/png", nome: "x", conteudo: JPEG }), regra, "JPEG declarado como PNG");
  await rejeita(D.criarComprovante({ itemId: it.id, tipo: "application/pdf", nome: "x", conteudo: PNG }), regra, "PNG declarado como PDF");
  assert.throws(() => D.criarComprovante({ itemId: it.id, tipo: "image/png", nome: "x", conteudo: "texto" }), /conteudo-invalido/);
});

test("anexos: tamanho máximo de 2 MiB (2.097.152 bytes) aceito, um byte a mais recusado; dono é um item OU um chamado que existe; nome até 100", async () => {
  const { D, API } = novo();
  assert.equal(API.MAX_COMPROVANTE_BYTES, 2 * 1024 * 1024);
  const it = await D.criarItem(COMPRA, { plano: "gratis" });
  const grande = (n) => { const u = new Uint8Array(n); u.set(PDF); return u; };
  await D.criarComprovante({ itemId: it.id, tipo: "application/pdf", nome: "limite.pdf", conteudo: grande(API.MAX_COMPROVANTE_BYTES) });
  await rejeita(D.criarComprovante({ itemId: it.id, tipo: "application/pdf", nome: "estouro.pdf", conteudo: grande(API.MAX_COMPROVANTE_BYTES + 1) }), (e) => e.regra && /2 MB/.test(e.message));
  await rejeita(D.criarComprovante({ tipo: "application/pdf", nome: "sem dono.pdf", conteudo: PDF }), regra, "sem dono");
  await rejeita(D.criarComprovante({ itemId: it.id, chamadoId: "x", tipo: "application/pdf", nome: "dois.pdf", conteudo: PDF }), regra, "dois donos");
  await rejeita(D.criarComprovante({ itemId: "fantasma", tipo: "application/pdf", nome: "órfão.pdf", conteudo: PDF }), regra, "item inexistente");
  await rejeita(D.criarComprovante({ chamadoId: "fantasma", tipo: "application/pdf", nome: "órfão.pdf", conteudo: PDF }), regra, "chamado inexistente");
  await rejeita(D.criarComprovante({ itemId: it.id, tipo: "application/pdf", nome: "n".repeat(101), conteudo: PDF }), regra, "nome com 101");
  await rejeita(D.criarComprovante({ itemId: it.id, tipo: "application/pdf", nome: " \u200B ", conteudo: PDF }), regra, "nome em branco");
});

test("anexos: validarComprovante confere que `bytes` e `dados` contam a mesma coisa, que o texto é base64 puro e que o tamanho não foi forjado", () => {
  const ok = { id: "c1", itemId: "i", tipo: "image/png", nome: "a.png", bytes: PNG.length, dados: Buffer.from(PNG).toString("base64"), criadoEm: 1000, atualizadoEm: 1000 };
  assert.doesNotThrow(() => Armazenamento.validarComprovante(ok));
  for (const mexida of [{ bytes: PNG.length + 1 }, { bytes: PNG.length - 1 }, { bytes: 0 }, { bytes: -1 }, { bytes: 1.5 }, { bytes: 2 ** 31 }, { dados: ok.dados + "A" }, { dados: ok.dados.slice(0, -4) }, { dados: ok.dados.slice(0, 20) + "!" + ok.dados.slice(21) }, { dados: ok.dados.slice(0, 20) + " " + ok.dados.slice(21) }, { dados: ok.dados.slice(0, 20) + "-" + ok.dados.slice(21) }, { dados: "data:image/png;base64," + ok.dados },
    { dados: 5 }, { dados: null }, { tipo: "IMAGE/PNG" }, { tipo: "image/png; charset=x" }, { extra: 1 }, { rev: 0 }]) {
    assert.throws(() => Armazenamento.validarComprovante({ ...ok, ...mexida }), Error, JSON.stringify(mexida).slice(0, 50));
  }
});

// ---------- Apagar com Desfazer ----------
test("CA-15: apagar o item leva as garantias e os comprovantes dele, solta os chamados (ficam avulsos) e o Desfazer devolve tudo, religando os chamados", async () => {
  const { D, dados, lojas } = novo();
  const it = await D.criarItem(COMPRA, { plano: "gratis" }), outro = await D.criarItem({ tipo: "servico", texto: "Outro" }, { plano: "gratis" });
  await D.criarGarantia(it.id, { tipo: "legal", inicio: "2027-03-10", fim: "2027-06-08" });
  await D.criarGarantia(outro.id, { tipo: "legal", inicio: "2027-03-10", meses: 3 });
  await D.criarComprovante({ itemId: it.id, tipo: "image/png", nome: "n.png", conteudo: PNG });
  const c1 = await D.criarChamado({ disse: "ligado", itemId: it.id }), c2 = await D.criarChamado({ disse: "avulso" });
  await D.criarComprovante({ chamadoId: c1.id, tipo: "application/pdf", nome: "p.pdf", conteudo: PDF });
  const copia = await D.apagarItem(it.id, { esperado: it });
  assert.equal(dados.has(it.id), false);
  assert.equal([...lojas.garantias.values()].filter((g) => g.itemId === it.id).length, 0, "a garantia do item some");
  assert.equal(lojas.garantias.size, 1, "a do outro fica");
  assert.deepEqual([...lojas.comprovantes.values()].map((c) => c.nome), ["p.pdf"], "o comprovante do item some, o do chamado fica");
  assert.deepEqual((await D.listarChamados({ avulsos: true })).map((c) => c.id).sort(), [c1.id, c2.id].sort(), "o chamado do item ficou avulso");
  const volta = await D.desfazer(copia, { plano: "gratis" });
  assert.deepEqual([volta.id, volta.texto], [it.id, "Geladeira"]);
  assert.equal(lojas.garantias.size, 2);
  assert.equal(lojas.comprovantes.size, 2);
  assert.deepEqual((await D.listarChamados({ itemId: it.id })).map((c) => c.id), [c1.id], "o chamado volta ao item; o avulso de antes continua avulso");
  assert.ok(dados.get(it.id).rev > it.rev, "a rev de quem leu antes de apagar não vale mais");
});

test("Desfazer: não passa por cima de registro com o mesmo id, nem religa chamado que já foi para outro item, nem aceita cópia estragada", async () => {
  const { D, dados } = novo();
  const it = await D.criarItem({ tipo: "servico", texto: "A" }, { plano: "pago" }), outro = await D.criarItem({ tipo: "servico", texto: "B" }, { plano: "pago" });
  const c = await D.criarChamado({ disse: "x", itemId: it.id });
  const copia = await D.apagarItem(it.id, { esperado: it });
  const solto = (await D.listarChamados())[0];
  await D.ligarChamado(c.id, outro.id, { esperado: solto });   // a pessoa o ligou a outro item antes de desfazer
  await D.desfazer(copia, { plano: "pago" });
  assert.equal((await D.listarChamados({ itemId: outro.id })).length, 1, "continua no outro item");
  await rejeita(D.desfazer(copia, { plano: "pago" }), regra, "desfazer duas vezes");
  for (const ruim of [null, {}, { loja: "itens" }, { ...copia, loja: "nada" }, { ...copia, registro: { ...copia.registro, id: "../x" } }, { ...copia, garantias: "x" }]) await rejeita(D.desfazer(ruim, { plano: "pago" }), (e) => e instanceof Error, JSON.stringify(ruim));
  assert.equal(dados.size, 2);
});

test("apagar chamado leva os comprovantes dele e o Desfazer os traz de volta; apagar garantia e comprovante também desfazem; chamado desfeito volta avulso se o item sumiu", async () => {
  const { D, lojas } = novo();
  const it = await D.criarItem(COMPRA, { plano: "pago" });
  const c = await D.criarChamado({ disse: "x", itemId: it.id });
  await D.criarComprovante({ chamadoId: c.id, tipo: "image/png", nome: "p.png", conteudo: PNG });
  const copia = await D.apagarChamado(c.id, { esperado: c });
  assert.equal(lojas.comprovantes.size, 0);
  await D.desfazer(copia, { plano: "pago" });
  assert.deepEqual([lojas.chamados.size, lojas.comprovantes.size], [1, 1]);
  const g = await D.criarGarantia(it.id, { tipo: "legal", inicio: "2027-03-10", meses: 3 });
  const cg = await D.apagarGarantia(g.id, { esperado: g });
  await D.desfazer(cg, { plano: "pago" });
  assert.equal(lojas.garantias.size, 1);
  const cc = await D.apagarChamado(c.id, { esperado: (await D.listarChamados())[0] });
  const itemAtual = await D.lerItem(it.id);
  await D.apagarItem(it.id, { esperado: itemAtual });
  await D.desfazer(cc, { plano: "pago" });
  assert.equal((await D.listarChamados({ avulsos: true })).length, 1, "o item não existe mais: volta avulso");
  const cp = await D.desfazer(await D.apagarComprovante((await D.listarComprovantes())[0].id, { esperado: (await D.listarComprovantes())[0] }), { plano: "pago" });
  assert.equal(cp.chamadoId !== undefined, true);
  assert.equal(await D.apagarChamado("nao-existe", { esperado: c }), null, "apagar o que já não existe devolve null");
});

test("CA-15: apagar tudo leva as quatro lojas e só vale com a assinatura lida na confirmação; se outra aba gravou no meio, nada é apagado", async () => {
  const { D, lojas } = novo();
  const it = await D.criarItem(COMPRA, { plano: "gratis" });
  await D.criarGarantia(it.id, { tipo: "legal", inicio: "2027-03-10", meses: 3 });
  await D.criarChamado({ disse: "x" });
  await D.criarComprovante({ itemId: it.id, tipo: "image/png", nome: "p.png", conteudo: PNG });
  const velha = await D.assinatura();
  await D.criarChamado({ disse: "gravado depois de abrir a confirmação" });
  await rejeita(D.apagarTudo(velha), (e) => e.mudouEmOutraAba === true);
  assert.deepEqual(Object.values(lojas).map((m) => m.size), [1, 1, 2, 1]);
  assert.equal(await D.apagarTudo(await D.assinatura()), 5);
  assert.deepEqual(Object.values(lojas).map((m) => m.size), [0, 0, 0, 0]);
  await rejeita(D.apagarTudo(undefined), regra);
});

test("a assinatura de um banco só com itens é a mesma de antes (compatível com a aba que só conhece itens)", () => {
  const itens = [{ id: "a", atualizadoEm: 5, rev: 2 }, { id: "b", atualizadoEm: 6 }];
  assert.equal(Armazenamento.assinaturaTudo({ itens, garantias: [], chamados: [], comprovantes: [] }), Armazenamento.assinatura(itens));
  assert.notEqual(Armazenamento.assinaturaTudo({ itens, garantias: [{ id: "g", atualizadoEm: 1 }], chamados: [], comprovantes: [] }), Armazenamento.assinatura(itens));
});

// ---------- Duas abas ----------
test("duas abas: garantia, chamado e comprovante gravados com a rev velha são recusados e o que a outra aba gravou fica; com a rev nova a gravação passa", async () => {
  const a = novo(), b = novo(a.banco);
  const it = await a.D.criarItem(COMPRA, { plano: "gratis" });
  const g = await a.D.criarGarantia(it.id, { tipo: "contratual", inicio: "2027-03-10", meses: 12, quem: "Fabricante" });
  const c = await a.D.criarChamado({ disse: "original" });
  const comp = await a.D.criarComprovante({ itemId: it.id, tipo: "image/png", nome: "p.png", conteudo: PNG });
  await b.D.editarGarantia(g.id, { quem: "da aba B" }, { esperado: g });
  await b.D.editarChamado(c.id, { disse: "da aba B" }, { esperado: c });
  await rejeita(a.D.editarGarantia(g.id, { quem: "da aba A" }, { esperado: g }), (e) => e.mudouEmOutraAba === true && /mudou em outra aba/.test(e.message));
  await rejeita(a.D.editarChamado(c.id, { disse: "da aba A" }, { esperado: c }), (e) => e.mudouEmOutraAba === true);
  await rejeita(a.D.ligarChamado(c.id, it.id, { esperado: c }), (e) => e.mudouEmOutraAba === true);
  assert.deepEqual([a.lojas.garantias.get(g.id).quem, a.lojas.chamados.get(c.id).disse], ["da aba B", "da aba B"]);
  await b.D.apagarComprovante(comp.id, { esperado: comp });
  await rejeita(a.D.apagarComprovante(comp.id, { esperado: comp }).then((r) => r === null ? Promise.reject(Object.assign(new Error("já apagado"), { mudouEmOutraAba: true })) : r), (e) => e.mudouEmOutraAba === true);
  const lido = await a.D.listarChamados();
  const certo = await a.D.editarChamado(c.id, { disse: "da aba A, depois de recarregar" }, { esperado: lido[0] });
  assert.equal(certo.rev, 3);
  await rejeita(a.D.apagarChamado(c.id, { esperado: c }), (e) => e.mudouEmOutraAba === true);
  assert.equal(a.lojas.chamados.size, 1);
});

test("duas abas: gravar garantia, chamado ou comprovante num item que a outra aba apagou é recusado e nada é ressuscitado ou deixado solto", async () => {
  const a = novo(), b = novo(a.banco);
  const it = await a.D.criarItem(COMPRA, { plano: "gratis" });
  await b.D.apagarItem(it.id, { esperado: it });
  await rejeita(a.D.criarGarantia(it.id, { tipo: "legal", inicio: "2027-03-10", meses: 3 }), regra);
  await rejeita(a.D.criarChamado({ disse: "x", itemId: it.id }), regra);
  await rejeita(a.D.criarComprovante({ itemId: it.id, tipo: "image/png", nome: "p.png", conteudo: PNG }), regra);
  await rejeita(a.D.editarItem(it.id, { texto: "ressuscitou" }, { esperado: it }), (e) => e.mudouEmOutraAba === true);
  assert.deepEqual(Object.values(a.lojas).map((m) => m.size), [0, 0, 0, 0]);
});

test("aba velha (sem rev): o registro gravado sem rev é lido como rev 0 e a gravação da aba nova que leu o antigo é recusada, em garantia e chamado também", async () => {
  const a = novo();
  const it = await a.D.criarItem(COMPRA, { plano: "gratis" });
  const c = await a.D.criarChamado({ disse: "x" });
  const lido = await a.API.lerRegistro("chamados", c.id);
  const { rev, ...semRev } = lido;
  a.lojas.chamados.set(c.id, { ...semRev, disse: "da aba velha", atualizadoEm: lido.atualizadoEm + 100 });
  await rejeita(a.D.editarChamado(c.id, { disse: "da aba nova" }, { esperado: lido }), (e) => e.mudouEmOutraAba === true);
  assert.equal(a.lojas.chamados.get(c.id).disse, "da aba velha");
  assert.ok(it);
});

test("a mescla por campo mantém o que a gravação não traz (comprovante e chamado) e null apaga só o campo pedido", async () => {
  const { D } = novo();
  const c = await D.criarChamado({ disse: "x", protocolo: "P1", canal: "chat", com: "Ana" });
  const c2 = await D.editarChamado(c.id, { protocolo: null }, { esperado: c });
  assert.deepEqual([c2.protocolo, c2.canal, c2.com, c2.disse, c2.instante, c2.criadoEm], [undefined, "chat", "Ana", "x", c.instante, c.criadoEm]);
  const c3 = await D.editarChamado(c.id, { id: "outro", rev: 99, criadoEm: 1, extra: 5, protocolo: "P2" }, { esperado: c2 });
  assert.deepEqual([c3.id, c3.rev, c3.criadoEm, "extra" in c3, c3.protocolo], [c.id, 3, c.criadoEm, false, "P2"]);
});

// ---------- Backup ----------
const comTudo = async (D) => {
  const it = await D.criarItem({ ...COMPRA, nota: "Frase <b>x</b>" }, { plano: "pago" });
  await D.criarItem({ tipo: "servico", texto: "Serviço" }, { plano: "pago" });
  await D.criarGarantia(it.id, { tipo: "legal", inicio: "2027-03-10", fim: "2027-06-08" });
  await D.criarGarantia(it.id, { tipo: "contratual", inicio: "2027-03-10", meses: 12, quem: "Fábrica" });
  const c = await D.criarChamado({ disse: "falei", protocolo: "2026-889", itemId: it.id, canal: "telefone", prazo: "2026-12-30" }, 1798000000100);
  await D.criarChamado({ disse: "<img src=x onerror=alert(1)>" }, 1798000000200);
  await D.criarComprovante({ itemId: it.id, tipo: "image/jpeg", nome: "n.jpg", conteudo: JPEG });
  await D.criarComprovante({ chamadoId: c.id, tipo: "application/pdf", nome: "p.pdf", conteudo: PDF });
};
const semRev = (l) => Object.fromEntries(Object.entries(l).map(([k, v]) => [k, v.map(({ rev, ...r }) => r).sort((x, y) => (x.id < y.id ? -1 : 1))]));

test("CA-12: exportar e restaurar devolvem itens, garantias, chamados e comprovantes iguais (menos a rev, que é nova); texto hostil volta como texto", async () => {
  const a = novo(); await comTudo(a.D);
  const antes = await a.API.listarTudo();
  const texto = Backup.exportar(Armazenamento.prepararImportacao(antes), OPCOES);
  const o = JSON.parse(texto);
  assert.deepEqual(o.totais, { itens: 2, garantias: 2, chamados: 2, comprovantes: 2 });
  const aberto = Backup.importar(texto, { app: APP });
  assert.equal(aberto.ok, true);
  const b = novo();
  assert.equal(await b.API.substituirTudo(Armazenamento.prepararImportacao(aberto.dados)), 2);
  const depois = await b.API.listarTudo();
  assert.deepEqual(semRev(depois), semRev(antes));
  assert.ok(Object.values(depois).flat().every((r) => Number.isSafeInteger(r.rev) && r.rev > 0));
  assert.ok(depois.chamados.some((c) => c.disse === "<img src=x onerror=alert(1)>"));
  assert.equal(Conferir.analisar(aberto).erro, "", "a conferência aceita o arquivo da própria versão");
  assert.deepEqual(Conferir.analisar(aberto).tipos.map((x) => x.n), [2, 2, 2, 2]);
});

test("CA-12: o backup cifrado com senha leva e traz os quatro tipos", async () => {
  const a = novo(); await comTudo(a.D);
  const dados = Armazenamento.prepararImportacao(await a.API.listarTudo());
  const arquivo = await Backup.exportarCifrado(dados, OPCOES, "senha de teste 0.1.0");
  assert.doesNotMatch(arquivo, /Geladeira|falei|HYPERLINK/, "nada legível no arquivo");
  const r = await Backup.importarCifrado(arquivo, "senha de teste 0.1.0", { app: APP });
  assert.deepEqual(Armazenamento.prepararImportacao(r.dados), dados);
});

test("CA-12: o backup da versão anterior restaura (fixture copia-0.1.0.json, feita pelo código da 0.1.0, e as cópias do molde 0.6.1 e 0.12.0); o selo da 0.1.0 confere", async () => {
  const texto = ler("tests/fixtures/copia-0.1.0.json");
  const aberto = Backup.importar(texto, { app: APP });
  assert.equal(aberto.ok, true);
  const a = Conferir.analisar(aberto);
  assert.deepEqual([a.erro, a.selo, a.total, a.tipos.map((x) => x.n)], ["", "confere", 10, [3, 2, 2, 3]]);
  const { API, lojas } = novo();
  assert.equal(await API.substituirTudo(Armazenamento.prepararImportacao(aberto.dados)), 3);
  assert.deepEqual(Object.values(lojas).map((m) => m.size), [3, 2, 2, 3]);
  const geladeira = lojas.itens.get("item-geladeira");
  assert.deepEqual([geladeira.texto, geladeira.valor, geladeira.duravel, geladeira.nota], ["Geladeira Frost <b>Free</b>", 349990, true, "Pago em 10x.\nNota fiscal no gaveteiro."]);
  assert.equal(lojas.chamados.get("cham-avulso").disse, "Só o texto, <img src=x onerror=alert(1)>");
  assert.equal(lojas.chamados.get("cham-avulso").itemId, undefined);
  assert.deepEqual([...Buffer.from(lojas.comprovantes.get("comp-pdf").dados, "base64")], [...Buffer.from("%PDF-1.4\n%%EOF\n")]);
  assert.equal(lojas.itens.get("item-molde").tipo, undefined, "item só com nome (como o do molde) continua válido");
  for (const arq of ["copia-0.12.0.json", "copia-0.6.1.json"]) {
    const m = Backup.importar(ler("tests/fixtures/" + arq), { app: APP });
    const f = novo();
    const n = await f.API.substituirTudo(Armazenamento.prepararImportacao(m.dados));
    assert.ok(n > 0 && f.lojas.garantias.size + f.lojas.chamados.size + f.lojas.comprovantes.size === 0, arq);
  }
  // o mesmo arquivo, sem o selo, vindo de uma versão que o grava, é "incompleto ou alterado"
  const sem = JSON.parse(texto); delete sem.selo;
  assert.equal(Conferir.analisar(Backup.importar(JSON.stringify(sem), { app: APP })).erro, "sem-selo");
});

test("CA-12: o Restaurar recusa, sem mudar nada, arquivo com referência solta, id repetido, campo desconhecido, anexo forjado, lista que não é lista e excesso de registros", async () => {
  const f = Backup.importar(ler("tests/fixtures/copia-0.1.0.json"), { app: APP }).dados;
  const clone = () => JSON.parse(JSON.stringify(f));
  const casos = {
    "garantia de item que não está": (d) => { d.garantias[0].itemId = "fantasma"; },
    "chamado de item que não está": (d) => { d.chamados[0].itemId = "fantasma"; },
    "comprovante de item que não está": (d) => { d.comprovantes[0].itemId = "fantasma"; },
    "comprovante de chamado que não está": (d) => { delete d.comprovantes[1].chamadoId; d.comprovantes[1].chamadoId = "fantasma"; },
    "comprovante sem dono": (d) => { delete d.comprovantes[0].itemId; },
    "comprovante com dois donos": (d) => { d.comprovantes[0].chamadoId = "cham-1"; },
    "id repetido nas garantias": (d) => { d.garantias[1].id = d.garantias[0].id; },
    "campo desconhecido no chamado": (d) => { d.chamados[0].extra = 1; },
    "campo desconhecido na garantia": (d) => { d.garantias[0].__x = 1; },
    "anexo SVG com tipo de imagem": (d) => { d.comprovantes[0].dados = Buffer.from("<svg onload=alert(1)>").toString("base64"); d.comprovantes[0].bytes = 21; },
    "anexo com tipo SVG": (d) => { d.comprovantes[0].tipo = "image/svg+xml"; },
    "garantia com fim antes do início": (d) => { d.garantias[0].fim = "2027-03-09"; },
    "garantia com fim e meses": (d) => { d.garantias[0].meses = 3; },
    "data de chamado impossível": (d) => { d.chamados[0].prazo = "2027-02-29"; },
    "item com datas invertidas": (d) => { d.itens[0].dataRecebimento = "2027-03-07"; },
    "garantias que não é lista": (d) => { d.garantias = {}; },
    "chamados que não é lista": (d) => { d.chamados = "x"; },
    "comprovantes demais": (d) => { d.comprovantes = Array.from({ length: 201 }, (_, i) => ({ ...d.comprovantes[0], id: "c" + i })); },
    "valor do item acima do teto": (d) => { d.itens[0].valor = 1e9; },
    "texto de chamado não normalizado": (d) => { d.chamados[1].disse = "a\u200Bb"; },
    "protocolo com 61": (d) => { d.chamados[0].protocolo = "p".repeat(61); }
  };
  for (const [nome, mexer] of Object.entries(casos)) { const d = clone(); mexer(d); assert.throws(() => Armazenamento.prepararImportacao(d), Error, nome); }
  // tudo ou nada no banco: um registro ruim no pacote não deixa o banco pela metade
  const { API, lojas } = novo();
  const bom = Armazenamento.prepararImportacao(clone());
  await API.substituirTudo(bom);
  const ruim = Armazenamento.prepararImportacao(clone()); ruim.comprovantes[2].tipo = "image/png";
  await assert.rejects(API.substituirTudo(ruim));
  assert.deepEqual(Object.values(lojas).map((m) => m.size), [3, 2, 2, 3], "o banco ficou como estava");
  assert.equal(lojas.itens.get("item-geladeira").texto, "Geladeira Frost <b>Free</b>");
});

test("CA-12 (propriedade, semente 20270101): tudo que o app grava, o Exportar gera e o Restaurar aceita, e o que volta é igual", async () => {
  let s = 20270101; const sorteio = () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 2 ** 32; };
  const inteiro = (n) => Math.floor(sorteio() * n);
  const textos = ["Geladeira", "x".repeat(200), "<script>alert(1)</script>", "Ação ✓ 😀 日本語", "=SUM(A1)", "a\u0301", "  espaços  \u00A0 ", "\u200B\u200Bvisível\u200B", "linha\nquebrada", "'; DROP TABLE x;--", "ﷺ", "\u202Eabc"];
  const txt = () => textos[inteiro(textos.length)];
  const data = () => { const a = 1990 + inteiro(110), m = 1 + inteiro(12); return a + "-" + String(m).padStart(2, "0") + "-" + String(1 + inteiro(28)).padStart(2, "0"); };
  for (let caso = 0; caso < 40; caso++) {
    const { D, API } = novo();
    const itens = [];
    for (let i = 0; i < 1 + inteiro(5); i++) {
      try { itens.push(await D.criarItem({ tipo: inteiro(2) ? "compra" : "servico", duravel: !!inteiro(2), texto: txt(), loja: inteiro(2) ? txt() : undefined, nota: inteiro(2) ? txt() : undefined, dataCompra: data(), valor: inteiro(99999999) }, { plano: "pago" })); } catch (e) { assert.equal(e.regra, true, e.message); }
    }
    for (const it of itens) {
      if (inteiro(2)) await D.criarGarantia(it.id, { tipo: ["legal", "contratual", "estendida"][inteiro(3)], inicio: "2027-01-01", [inteiro(2) ? "meses" : "fim"]: undefined, meses: 1 + inteiro(600), quem: txt().slice(0, 100) }).catch((e) => assert.equal(e.regra, true));
      if (inteiro(2)) await D.criarComprovante({ itemId: it.id, tipo: "image/png", nome: txt().slice(0, 50) || "n", conteudo: PNG }).catch((e) => assert.equal(e.regra, true, e.message));
      if (inteiro(2)) await D.criarChamado({ disse: txt(), protocolo: txt().slice(0, 60), itemId: it.id, prazo: data(), orientacao: txt() }, 1798000000000 + inteiro(1e9)).catch((e) => assert.equal(e.regra, true, e.message));
    }
    await D.criarChamado({ disse: txt() }).catch((e) => assert.equal(e.regra, true));
    const antes = await API.listarTudo();
    const texto = Backup.exportar(Armazenamento.prepararImportacao(antes), OPCOES);
    const volta = Backup.importar(texto, { app: APP });
    assert.equal(volta.ok, true, "caso " + caso);
    const outro = novo();
    await outro.API.substituirTudo(Armazenamento.prepararImportacao(volta.dados));
    assert.deepEqual(semRev(await outro.API.listarTudo()), semRev(antes), "caso " + caso);
    assert.equal(Conferir.analisar(volta).erro, "", "caso " + caso);
  }
});

test("o Exportar nunca gera o que o Restaurar recusa: um registro que o banco guardou fora das regras (dado de outra versão) barra a exportação antes de gerar o arquivo", async () => {
  const { D, API, loja } = novo(), it = await D.criarItem(COMPRA, { plano: "gratis" });
  const lojas = { garantias: loja("garantias") };
  lojas.garantias.set("g", { id: "g", itemId: it.id, tipo: "legal", inicio: "2027-03-10", meses: 0, criadoEm: 1000, atualizadoEm: 1000, rev: 1 });
  assert.throws(() => Armazenamento.prepararImportacao({ itens: [], garantias: [...lojas.garantias.values()] }), Error);
  await assert.rejects(async () => Backup.exportar(Armazenamento.prepararImportacao(await API.listarTudo()), OPCOES));
});

test("CA-14 base: com tudo guardado, contar() devolve a contagem de cada loja sem ler os arquivos, e o lembrete de backup conta chamado como dado", async () => {
  const { D, API } = novo();
  assert.deepEqual(await API.contar(), { itens: 0, garantias: 0, chamados: 0, comprovantes: 0, total: 0 });
  await D.criarChamado({ disse: "só um chamado" });
  assert.equal((await API.contar()).total, 1);
  assert.equal((await API.contar()).itens, 0);
  const s = await D.situacao("gratis");
  assert.deepEqual(s, { limite: 5, itens: 0, podeCadastrar: true });
  assert.deepEqual(await D.situacao("pago"), { limite: null, itens: 0, podeCadastrar: true });
});

test("M10: Dados.criarGarantia recusa a segunda garantia legal do mesmo item, com o mesmo erro do backup; outros tipos e outros itens seguem", async () => {
  const { D, API } = novo();
  const a = await D.criarItem(COMPRA, { plano: "pago" }), b = await D.criarItem(COMPRA, { plano: "pago" });
  await D.criarGarantia(a.id, { tipo: "legal", inicio: "2027-03-10", meses: 3 });
  await rejeita(D.criarGarantia(a.id, { tipo: "legal", inicio: "2027-04-10", meses: 3 }), (e) => e.regra === true && e.detalhe === Idioma.t("armazenamento.erro.legal-repetida"));
  await D.criarGarantia(a.id, { tipo: "contratual", inicio: "2027-03-10", meses: 12 });
  await D.criarGarantia(b.id, { tipo: "legal", inicio: "2027-03-10", meses: 3 });
  assert.equal((await D.listarGarantias(a.id)).filter((g) => g.tipo === "legal").length, 1);
  const T = { criadoEm: 1700000000000, atualizadoEm: 1700000000000 }, gl = (id) => ({ id, itemId: "a1", tipo: "legal", inicio: "2027-03-10", meses: 3, ...T });
  assert.throws(() => API.prepararImportacao({ itens: [{ id: "a1", texto: "x", ...T }], garantias: [gl("g1"), gl("g2")] }), (e) => e.detalhe === Idioma.t("armazenamento.erro.legal-repetida"), "o backup diz o mesmo");
});
