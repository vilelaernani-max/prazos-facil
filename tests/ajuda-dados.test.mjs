// T-10 do Prazos Fácil: a Ajuda e o Meus dados dizem o que o app faz e nada além, e a política e os termos são rascunho honesto.
// Lê os textos do catálogo (a mesma fonte da tela) e os arquivos servidos pelo app. Não olha tela: isso fica em tests/e2e/ajuda-dados.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const AJUDA = require("../src/idiomas/sob-demanda/ajuda.js")["pt-BR"];
const TELAS = require("../src/idiomas/sob-demanda/telas.js")["pt-BR"];
const MEUS_DADOS = Object.fromEntries(Object.entries(TELAS).filter(([k]) => k.startsWith("dados.") || k.startsWith("ajuda.")));
const TEXTOS = { ...AJUDA, ...MEUS_DADOS };
const JURIDICOS = { politica: "docs/juridico/politica-de-privacidade.html", termos: "docs/juridico/termos-de-uso.html" };
const frases = (s) => s.split(/(?<=[.!?])\s+/);
const lista = (nome) => [...ler("sw.js").match(new RegExp("const " + nome + " = \\[([\\s\\S]*?)\\];"))[1].matchAll(/"([^"]+)"/g)].map((m) => m[1]);

test("Ajuda: tem o que o pedido manda explicar, em ordem (o que é, chamado, dias úteis, garantias, agenda, plano, backup, privacidade)", () => {
  const titulos = Object.keys(AJUDA).filter((k) => !k.includes("-")).map((k) => AJUDA[k]);
  assert.deepEqual(titulos.slice(0, 5), ["O que é o Prazos Fácil", "Registrar um chamado", "Prazo prometido e dias úteis", "Garantia legal, contratual e estendida", "Pôr na minha agenda"]);
  for (const k of ["ajuda.plano", "ajuda.backup", "ajuda.privacidade"]) assert.ok(AJUDA[k], k);
  const t = Object.values(AJUDA).join(" ");
  for (const trecho of ["Carnaval", "facultativo", "feriado da sua cidade", "dias úteis", "5 itens", "sempre grátis", "só neste aparelho", "somem", "senha", "Conferir um backup", "provisório"]) assert.ok(t.includes(trecho), "falta: " + trecho);
  // garantia legal: o prazo da lei é rascunho e manda ao advogado; contratual e estendida são o que a pessoa digita
  assert.match(AJUDA["ajuda.garantia-legal"], /rascunho: confirme com um advogado/);
  assert.match(AJUDA["ajuda.garantia-contratual"], /Você digita/);
  assert.match(AJUDA["ajuda.garantia-estendida"], /Você digita/);
});

test("Ajuda e Meus dados não prometem o que o app não faz: sem preço, sem Drive como disponível, sem conformidade, sem aconselhamento", () => {
  for (const [k, v] of Object.entries(TEXTOS)) {
    assert.ok(!/R\$|\d+[.,]\d{2}\b|\breais\b/i.test(v), k + ": preço escrito");
    assert.ok(!/conformidade|garantimos|Procon|Consumidor\.gov|você tem direito|seus direitos|resolve seu problema|cobramos|grátis para sempre/i.test(v), k + ": promessa ou conformidade");
    for (const f of frases(v)) {
      if (/aconselhamento|conselho jur/i.test(f)) assert.match(f, /\b[Nn]ão\b/, k + ": aconselhamento jurídico sem negar");
      if (/\bDrive\b/.test(f)) assert.match(f, /ainda não|em breve|está previsto|opcional|quando disponível|só sai se você ligar|login do Google|Google Drive|Gerenciar aplicativos|Fora do Drive/i, k + ": Drive como se já existisse sem a ressalva: " + f);
      if (/\bGoogle Play\b|\bassinatura\b/i.test(f) && /\bvem pela\b|\bvendida\b/.test(f)) assert.match(f, /ainda não/, k + ": cobrança como se já existisse");
    }
  }
  // o app não tem conta nem servidor: nada de "sua conta no app", "entrar", "nuvem do app"
  assert.ok(!/entre na sua conta|faça login|nossos servidores|nossa nuvem/i.test(Object.values(TEXTOS).join(" ")));
});

test("Meus dados: diz onde ficam os dados, como baixar, apagar um, apagar tudo digitando APAGAR e que não há conta", () => {
  assert.match(TELAS["dados.onde"], /só neste aparelho/);
  assert.match(TELAS["dados.onde"], /Não há conta nem login no app[\s\S]*Só o backup no Drive, se você ligar, usa o login do Google/);
  assert.match(TELAS["dados.drive"], /opcional e ainda não está ligado neste app/);
  assert.match(TELAS["dados.drive"], /Fora do Drive, nada sai do aparelho/);
  assert.match(TELAS["dados.drive"], /Só sai se você ligar/);
  assert.match(TELAS["dados.baixar"], /Baixar meus dados/);
  assert.match(TELAS["dados.baixar-dica"], /backup/);
  assert.match(TELAS["dados.apagar-item"], /apagar só um item ou um chamado/);
  assert.match(TELAS["dados.apagar-item"], /desfazer/);
  assert.match(TELAS["dados.aviso-apagar"], /não tem volta/);
  assert.equal(TELAS["apagar.palavra"] ?? require("../src/idiomas/pt-BR.js")["apagar.palavra"], "APAGAR");
  const telas = ler("src/telas.js");
  assert.ok(/AppMolde\.exportar\(\)/.test(telas) && telas.includes('t("dados.baixar")'), "o botão baixa o backup");
  assert.ok(telas.includes('t("dados.apagar-tudo")'));
});

test("e-mail de contato: só contato.prazosfacil@gruposolufacil.com.br (alias do app); o geral e o antigo não voltam", () => {
  const fontes = ["src/telas.js", "src/ajuda.js", "docs/juridico/politica-de-privacidade.html", "docs/juridico/termos-de-uso.html", "README.md"].map(ler).join("\n");
  assert.ok(fontes.includes("contato.prazosfacil@gruposolufacil.com.br"));
  assert.ok(!/contato@gruposolufacil|contato\.(?!prazosfacil)\w+@gruposolufacil/.test(fontes), "e-mail geral ou com prefixo que o app não usa");
  assert.ok(!/@gmail\.com/.test(fontes), "e-mail pessoal");
  assert.match(ler("CLAUDE.md"), /E-mail de contato: `contato.prazosfacil@gruposolufacil\.com\.br`/);
  assert.ok(!/provisório/i.test([ler("CLAUDE.md"), ler("README.md"), ler("docs/juridico/termos-de-uso.html")].join("\n").replace(/appId[^\n]*/g, "")), "nome fechado");
});

for (const [nome, caminho] of Object.entries(JURIDICOS)) {
  test(`${nome}: rascunho marcado no topo, controlador e foro certos, perguntas ao advogado no fim e nada de conformidade afirmada`, () => {
    assert.ok(existsSync(new URL("../" + caminho, import.meta.url)), caminho);
    const h = ler(caminho), corpo = h.slice(h.indexOf("<main"));
    assert.ok(corpo.indexOf("RASCUNHO: revisão de advogado pendente") >= 0 && corpo.indexOf("RASCUNHO: revisão de advogado pendente") < 400, "marca no topo");
    assert.match(h, /ERNANI DOS REIS VILELA LTDA/);
    assert.match(h, /69\.710\.217\/0001-91/);
    assert.match(h, /Grupo SoluFácil/);
    assert.match(h, /<html lang="pt-BR">/);
    assert.ok(corpo.indexOf("Perguntas para o advogado") > corpo.indexOf("Contato") || nome === "termos", "perguntas no fim");
    assert.ok(corpo.lastIndexOf("Perguntas para o advogado") > corpo.length * 0.6, "perguntas ao advogado no fim");
    assert.match(corpo.slice(corpo.lastIndexOf("Perguntas para o advogado")), /caixa de aceite/i);
    assert.match(corpo.slice(corpo.lastIndexOf("Perguntas para o advogado")), /LGPD/);
    assert.match(corpo.slice(corpo.lastIndexOf("Perguntas para o advogado")), /ainda não (está )?implementada/i);
    for (const f of frases(corpo.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "))) {
      if (/conformidade|Procon|Consumidor\.gov|em dia com a lei|totalmente seguro/i.test(f)) assert.match(f, /N[aã]o afirmamos|\[Advogado/, "afirma conformidade: " + f);
    }
    // página estática sem script nem estilo solto, sem terceiros
    assert.ok(!/<script(?![^>]*\ssrc=)|\son[a-z]+=|style=|<style|https?:\/\/(?!www\.w3\.org)/i.test(h), "inline ou terceiro");
  });
}

test("política: descreve o que o app guarda (CPF em nota, foto de comprovante, nome do atendente), Drive e cobrança como futuros, apagar tudo digitando APAGAR", () => {
  const p = ler(JURIDICOS.politica).replace(/<[^>]+>/g, " ");
  for (const t of ["CPF", "foto ou PDF", "atendente", "não vêm para nós", "digitando APAGAR", "Google Drive", "quando está disponível", "em texto comum ou", "Gerenciar aplicativos", "ainda não está à venda", "Pôr na minha agenda", "sem senha"]) assert.ok(p.includes(t), "falta: " + t);
  assert.ok(!/localização do aparelho/.test(p) || /não usa a sua localização/.test(p));
});

test("termos: o plano grátis (5 itens, chamado livre), não é advogado, garantia legal em rascunho, foro de Niterói/RJ", () => {
  const p = ler(JURIDICOS.termos).replace(/<[^>]+>/g, " ");
  for (const t of ["até 5 itens", "sempre grátis", "não dá aconselhamento jurídico", "cálculo de rascunho", "foro da comarca de Niterói/RJ", "Google Play"]) assert.ok(p.includes(t), "falta: " + t);
  assert.ok(!/R\$|\d+,\d{2}/.test(p), "valor escrito");
});

test("os links da Ajuda e do Meus dados apontam para arquivos que existem e que o service worker guarda (TARDIO); as peças novas não entram no CASCO", () => {
  const ajuda = ler("src/ajuda.js"), telas = ler("src/telas.js");
  const alvos = [...(ajuda + telas).matchAll(/"\.\/(docs\/juridico\/[a-z-]+\.html)"/g)].map((m) => m[1]);
  assert.deepEqual([...new Set(alvos)].sort(), Object.values(JURIDICOS).sort());
  const tardio = lista("TARDIO"), casco = lista("CASCO");
  for (const a of [...alvos, "docs/juridico/juridico.css", "src/ajuda.js", "src/idiomas/sob-demanda/ajuda.js"]) { assert.ok(existsSync(new URL("../" + a, import.meta.url)), a); assert.ok(tardio.includes(a), a + " em TARDIO"); assert.ok(!casco.includes(a), a + " fora do CASCO"); }
});

test("abertura de 3,0 s (padrão da família): está no index.html, no CASCO e no app.js, a frase cabe em 32 caracteres e o estado diz que existe", () => {
  const html = ler("index.html"), pt = require("../src/idiomas/pt-BR.js");
  assert.match(html, /<div id="abertura" aria-hidden="true" data-fixa-ok>/);
  assert.ok(html.indexOf('src="src/abertura.js"') > html.indexOf('id="abertura"') && html.indexOf('src="src/abertura.js"') < html.indexOf('src="src/app.js"'));
  assert.ok(lista("CASCO").includes("src/abertura.js"), "abertura.js no CASCO");
  assert.match(ler("src/app.js"), /Abertura\.pronto\(\)/);
  assert.ok(pt["abertura.frase"].length > 0 && pt["abertura.frase"].length <= 32, pt["abertura.frase"]);
  assert.ok(!/abertura de 3,0 s[^\n]*(não feita|pendente)/i.test(ler("docs/estado.md")), "estado ainda diz que a abertura está pendente");
});
