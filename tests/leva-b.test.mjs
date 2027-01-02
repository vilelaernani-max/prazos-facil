// Leva B da auditoria da Muse (30/12/2026): dados, backup e rede. Um teste por achado real; cada um falha na cabeça beb0aea.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { carregarComBanco } from "./apoio/banco-falso.mjs";

const PNG = Buffer.from("89504e470d0a1a0a0000000d49484452", "hex").toString("base64");

test("B7: Desfazer não sobrescreve garantia ou comprovante recriado com o mesmo id (registros filhos)", async () => {
  const { API, loja } = carregarComBanco();
  const dono = await API.salvarItem({ texto: "dono" }, { esperado: null });
  const outro = await API.salvarItem({ texto: "outro" }, { esperado: null });
  const g = await API.salvarRegistro("garantias", { itemId: dono.id, tipo: "legal", inicio: "2027-03-10", meses: 3 }, { esperado: null });
  const c = await API.salvarRegistro("comprovantes", { itemId: dono.id, tipo: "image/png", nome: "a.png", bytes: 16, dados: PNG }, { esperado: null });
  const copia = await API.apagarItem(dono.id, { esperado: dono, copia: true });
  // outra aba (ou um restaurar) volta a usar os mesmos ids de filhos, agora no outro item
  await API.salvarRegistro("garantias", { id: g.id, itemId: outro.id, tipo: "contratual", inicio: "2027-04-01", meses: 12 }, { esperado: null });
  await assert.rejects(API.desfazerApagar(copia, {}), (e) => e.regra === true);
  assert.equal(loja("garantias").get(g.id).itemId, outro.id, "a garantia recriada fica como está");
  assert.equal(loja("itens").has(dono.id), false, "nada voltou pela metade");
  // o mesmo para o comprovante
  await API.salvarRegistro("garantias", { id: g.id, quem: "x" }, { esperado: loja("garantias").get(g.id) });
  loja("garantias").delete(g.id);
  await API.salvarRegistro("comprovantes", { id: c.id, itemId: outro.id, tipo: "image/png", nome: "b.png", bytes: 16, dados: PNG }, { esperado: null });
  await assert.rejects(API.desfazerApagar(copia, {}), (e) => e.regra === true);
  assert.equal(loja("comprovantes").get(c.id).nome, "b.png");
});

import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const Backup = require("../src/backup.js");

test("B8: lista de decisões vistas tem teto e dedupe linear; backup hostil de 200 mil vistas volta rápido", () => {
  assert.equal(typeof Backup.chavesDeVistas, "function");
  const hostil = [];
  for (let i = 0; i < 200000; i++) hostil.push("prazo:c" + i + ":2027-01-01");
  const t0 = performance.now();
  const r = Backup.chavesDeVistas(hostil);
  assert.ok(performance.now() - t0 < 1500, "levou " + Math.round(performance.now() - t0) + " ms");
  assert.equal(r.length, Backup.MAX_VISTAS);
  assert.equal(r[r.length - 1], "prazo:c199999:2027-01-01", "ficam as mais novas (o fim da lista)");
  // tabela: o que não tem a forma de chave sai; repetida entra uma vez; não-lista vira vazia
  assert.deepEqual(Backup.chavesDeVistas(["prazo:a:1", "prazo:a:1", "x:b", 5, "garantia:g.1:2027", "prazo: a", "prazo:" + "a".repeat(301)]), ["prazo:a:1", "garantia:g.1:2027"]);
  for (const v of [null, undefined, "prazo:a", {}, 5]) assert.deepEqual(Backup.chavesDeVistas(v), []);
});

const Armazenamento = require("../src/armazenamento.js");
const it = (id) => ({ id, texto: "Item " + id, criadoEm: 1700000000000, atualizadoEm: 1700000000000 });
const gar = (id, itemId, tipo = "legal") => ({ id, itemId, tipo, inicio: "2027-01-10", meses: 3, criadoEm: 1700000000000, atualizadoEm: 1700000000000 });

test("B12: backup com garantia legal repetida no mesmo item é recusado; uma por item, e contratuais repetidas, seguem valendo", () => {
  assert.throws(() => Armazenamento.prepararImportacao({ itens: [it("a")], garantias: [gar("g1", "a"), gar("g2", "a")] }), (e) => e.regra === true && /legal repetida/.test(e.detalhe));
  const ok = Armazenamento.prepararImportacao({ itens: [it("a"), it("b")], garantias: [gar("g1", "a"), gar("g2", "b"), gar("g3", "a", "contratual"), gar("g4", "a", "contratual")] });
  assert.equal(ok.garantias.length, 4);
});

test("B25: restaurar no plano grátis não passa de 5 itens (salvo quem já tem mais, que mantém o que cadastrou); o pago restaura tudo", async () => {
  const { API } = carregarComBanco();
  const Dados = (await import("./apoio/banco-falso.mjs")).carregarDados(API);
  const cem = API.prepararImportacao({ itens: Array.from({ length: 100 }, (_, i) => it("i" + i)) });
  const ass = (await API.contarTudo()).assinatura;
  await assert.rejects(Dados.restaurar(cem, ass, "gratis"), (e) => e.limite === true && /plano gr[áa]tis guarda \(at[ée] 5\)/.test(e.message) && /Restaurar assinatura/.test(e.message) && /nada foi restaurado/.test(e.message), "B8: a frase diz o limite, que nada mudou e o que fazer quem já paga");
  assert.equal((await API.contarTudo()).itens, 0, "nada foi trocado");
  const cinco = API.prepararImportacao({ itens: Array.from({ length: 5 }, (_, i) => it("c" + i)) });
  assert.equal(await Dados.restaurar(cinco, ass, "gratis"), 5);
  // quem já tem 100 (veio do pago) restaura a própria cópia de 100 no grátis; 101 não
  assert.equal(await Dados.restaurar(cem, (await API.contarTudo()).assinatura, "pago"), 100);
  assert.equal(await Dados.restaurar(cem, (await API.contarTudo()).assinatura, "gratis"), 100);
  const cento1 = API.prepararImportacao({ itens: Array.from({ length: 101 }, (_, i) => it("j" + i)) });
  await assert.rejects(Dados.restaurar(cento1, (await API.contarTudo()).assinatura, "gratis"), (e) => e.limite === true);
});

// ---- B9: Drive, envio demorado ----
{
  const Idioma = require("../src/idioma.js"), Drive = require("../src/drive.js"), { PREFIXO_APP } = require("../src/versao.js");
  const ID = "123456789012-abcdefghijklmnop.apps.googleusercontent.com", TOKEN = "ya29.A0ARrdaM" + "x".repeat(40);
  const loja = () => { const m = new Map(); return { ler: (k) => (m.has(k) ? m.get(k) : null), gravar: (k, v) => (m.set(k, String(v)), true), tirar: (k) => m.delete(k) }; };
  test("B9: envio que estoura o prazo com a cópia já criada não diz 'nada foi alterado' e pede conferir as cópias", async () => {
    const criados = [], prazos = [];
    const fetch = async (url, o) => {
      if (o.method === "POST") {
        criados.push(1); prazos.push(o.signal);
        throw Object.assign(new Error("aborted"), { name: "AbortError" });   // o Google criou o arquivo, mas a resposta não chegou a tempo
      }
      throw new Error("não devia chamar " + o.method);
    };
    const d = Drive.criar({ fetch, agora: () => 1.8e12, loja: loja(), clientId: ID, aleatorio: (n) => "a".repeat(n * 2), plano: () => "pago", online: () => true, retorno: "https://app.exemplo/r.html",
      entrar: (url, estado) => Promise.resolve(`#access_token=${TOKEN}&token_type=Bearer&expires_in=3599&scope=${encodeURIComponent(Drive.ESCOPO)}&state=${estado}`) });
    await d.ligar();
    await assert.rejects(d.enviar('{"x":1}'), (e) => e.codigo === "incerto" && e.drive === true && !/Nada foi alterado/i.test(e.message) && /Ver cópias/.test(e.message));
    assert.equal(criados.length, 1);
  });
}

test("B27: o retorno do Google só vale com exatamente o escopo da pasta do app (escopo a mais é recusado)", () => {
  const Drive = require("../src/drive.js"), TOKEN = "ya29.A0ARrdaM" + "x".repeat(40);
  const h = (escopo) => `#access_token=${TOKEN}&token_type=Bearer&expires_in=3599&scope=${encodeURIComponent(escopo)}&state=abc`;
  assert.equal(Drive.lerRetorno(h(Drive.ESCOPO), "abc", 1000).valor, TOKEN);
  for (const extra of [Drive.ESCOPO + " https://www.googleapis.com/auth/drive", "https://www.googleapis.com/auth/drive " + Drive.ESCOPO, Drive.ESCOPO + " openid", "https://www.googleapis.com/auth/drive", "", Drive.ESCOPO + "x"])
    assert.throws(() => Drive.lerRetorno(h(extra), "abc", 1000), (e) => e.codigo === "resposta", JSON.stringify(extra));
});

test("B17: o teto de comprovantes conta o backup COM senha (4/3): o que entra sempre exporta com senha", () => {
  const MB = 1048576, max = Backup.LIMITE_BYTES - MB;
  assert.equal(Backup.cabeComprovante(0, 1000), true);
  const base64 = (n) => Math.ceil(n / 3) * 4;
  // 40 MB de comprovantes em base64 cabem no claro (50 MB - 1 MB) mas não com senha: 40 * 4/3 = 53,3 MB
  assert.equal(Backup.cabeComprovante(40 * MB, 1000), false);
  assert.equal(Backup.cabeComprovante(36 * MB, 1000), true);
  // a fronteira exata
  const peso = Math.floor(max * 3 / 4) - base64(3000);
  assert.equal(Backup.cabeComprovante(peso - 8, 3000), true);
  assert.equal(Backup.cabeComprovante(peso + 8, 3000), false);
  // e quem usa cabeComprovante é a tela de comprovantes
  assert.match(readFileSync(new URL("../src/tela-itens.js", import.meta.url), "utf8"), /Backup\.cabeComprovante\(b, u8\.length\)/);
});

test("B4 (trava do portão): se o Drive ganhar CLIENT_ID de verdade, tem de existir um canal onde ele carrega E o plano pago existe (hoje: Drive só fora do Android, plano pago só no Android)", () => {
  const Drive = require("../src/drive.js");
  const ligado = Drive.configurado(Drive.CLIENT_ID);   // hoje o ID é de exemplo: o app diz "ainda não está ligado" e os textos são honestos
  const app = readFileSync(new URL("../src/app.js", import.meta.url), "utf8");
  const driveSoForaDoAndroid = /if \(!(?:E\.)?NATIVO\) pecas\(\["src\/idiomas\/sob-demanda\/drive\.js"/.test(app), planoSoNoAndroid = /if \((?:E\.)?NATIVO\) AppMolde\.carregar\(\["src\/idiomas\/sob-demanda\/plano\.js"/.test(app);
  assert.ok(driveSoForaDoAndroid && planoSoNoAndroid, "os dois trincos existem hoje no app.js (se mudaram, esta trava precisa acompanhar)");
  assert.equal(ligado && driveSoForaDoAndroid && planoSoNoAndroid, false, "Drive e plano pago nunca se encontram: decidir o canal (docs/drive-configuracao.md) antes de ligar");
});
