// Leva 5 (design), conferências que não precisam de navegador: contraste dos pares de cor (1, 22, 105), manifesto sem rotação travada (71), arquivo de redirecionamento (33),
// tipo de escolha por número de opções (42), começo da frase (5) e o arquivo .ico do favicon (110). As de tela estão em tests/e2e/leva5.e2e.mjs.
// As notas vêm do Repositório SoluFácil (tests/apoio/design/, copiadas sem mudança de lógica) e rodam aqui em Node, isoladas, sem DOM.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { codigoDaNota, nomesDeTopo } from "./apoio/design/carregar.mjs";
import { lerCodigo } from "./apoio/sem-comentarios.mjs";

const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const nota = (n) => new Function(codigoDaNota(n) + "\nreturn { " + nomesDeTopo(codigoDaNota(n)).join(", ") + " };")();
const vazio = (r) => (Array.isArray(r) ? r : [r.erro || JSON.stringify(r)]);

// Os tokens do molde, lidos do estilo.css (os dois blocos que tests/contraste.test.mjs também lê).
const css = ler("estilo.css");
const bloco = (re) => Object.fromEntries([...re.exec(css)[1].matchAll(/--([\w-]+):(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]]));
const CLARO = bloco(/:root\{(--bg[^}]*)\}/), ESCURO = bloco(/:root\[data-theme="dark"\]\{(--bg[^}]*)\}/);

test("1: os pares de cor do molde (texto, destaque, apoio e texto sobre o destaque) passam em 4,5:1 nos dois temas", () => {
  const D1 = nota(1);
  const papeis = (t) => ({ fundo: t.surface, apoio: t.bg, destaque: t.accent, sobreDestaque: t["on-accent"], texto: t.ink });
  assert.deepEqual(vazio(D1.conferirPapeisD1({ claro: papeis(CLARO), escuro: papeis(ESCURO) })), []);
});

test("1: a conferência acusa cada par que falha, com o nome do tema, e recusa tema ou piso inválido", () => {
  const D1 = nota(1);
  const bom = { fundo: "#ffffff", apoio: "#eef3f1", destaque: "#1d6b58", sobreDestaque: "#ffffff", texto: "#173f36" };
  const um = (campo, cor, pat) => assert.match(D1.conferirPapeisD1({ claro: { ...bom, [campo]: cor } }).join("|"), pat, campo);
  um("texto", "#aaaaaa", /Tema claro: O texto sobre o fundo dá/);
  um("destaque", "#7fb3a5", /O destaque \(link, anel\) sobre o fundo dá/);
  assert.match(D1.conferirPapeisD1({ claro: { ...bom, apoio: "#9ac9bb", destaque: "#2b7a66" } }).join("|"), /apoio/);
  um("sobreDestaque", "#bbbbbb", /O te/);
  assert.match(D1.conferirPapeisD1({ claro: bom }, 12)[0], /precisa de 12,00:1/);
  assert.match(D1.conferirPapeisD1({ claro: bom }, 2).erro, /de 3 a 21/);
  assert.match(D1.conferirPapeisD1(null).erro, /Passe/);
  assert.match(D1.conferirPapeisD1({}).erro, /Passe/);
  assert.match(D1.conferirPapeisD1({ claro: { ...bom, texto: "cor-que-nao-existe" } }).erro, /Cor inválida/);
  assert.match(D1.conferirPapeisD1({ claro: null }).erro, /Passe/);
});

test("22: as quatro cores de sentido do molde (ok, atenção, erro e o destaque como informação) passam em 4,5:1 no tom forte sobre o tom claro, nos dois temas", () => {
  const D22 = nota(22);
  const par = (t, a) => ({ forte: t[a], fundo: t[a + "-soft"] });
  const sentidos = (t) => ({ ok: par(t, "ok"), atencao: par(t, "warn"), erro: par(t, "bad"), info: par(t, "accent") });
  assert.deepEqual(vazio(D22.conferirParesD22({ claro: sentidos(CLARO), escuro: sentidos(ESCURO) }, 4.5)), []);
  // a nota mira em 5:1 e o molde passa em 4,5:1 (o piso dele)
  const em5 = vazio(D22.conferirParesD22({ claro: sentidos(CLARO), escuro: sentidos(ESCURO) }, 5));
  // Pendente de decisão do Ernani (cor de token não muda sem proposta): o amarelo claro (--warn sobre --warn-soft) dá 4,51:1. Quando ele escurecer o token, esta lista fica vazia.
  assert.equal(em5.length, 1, JSON.stringify(em5));
  assert.match(em5[0], /Tema claro: o amarelo \(atencao\) dá 4,51:1/);
});

test("22: o par que falha é acusado pelo nome do sentido, e entrada ruim volta em português", () => {
  const D22 = nota(22);
  const ok = { forte: "#266b44", fundo: "#e2f0e7" };
  const todos = { ok, atencao: ok, erro: ok, info: ok };
  assert.match(D22.conferirParesD22({ claro: { ...todos, atencao: { forte: "#e5aa4e", fundo: "#faeeda" } } }, 4.5)[0], /Tema claro: o amarelo \(atencao\) dá \d,\d\d:1/);
  assert.match(D22.conferirParesD22({ claro: { ...todos, erro: { forte: "#f08a80", fundo: "#f7e2df" } } }, 4.5)[0], /o vermelho \(erro\)/);
  assert.match(D22.conferirParesD22({ claro: { ...todos, info: { forte: "#8fb0d0", fundo: "#ffffff" } } }, 4.5)[0], /o azul \(info\)/);
  assert.match(D22.conferirParesD22({ claro: todos }, 99).erro, /de 3 a 21/);
  assert.match(D22.conferirParesD22(null).erro, /Passe/);
  assert.match(D22.conferirParesD22({ claro: { ...todos, ok: { forte: "xx", fundo: "#fff" } } }).erro, /Cor inválida/);
  assert.match(D22.conferirParesD22({ claro: { ...todos, ok: null } }).erro, /Passe/);
});

test("71: o manifesto do molde não trava a rotação; o que trava (retrato ou paisagem) é acusado, e JSON ruim também", () => {
  const D71 = nota(71);
  assert.deepEqual(D71.conferirManifestoD71(ler("manifest.webmanifest")), []);
  assert.match(D71.conferirManifestoD71('{"orientation":"portrait"}')[0], /trava a rotação \("orientation": "portrait"\)/);
  assert.match(D71.conferirManifestoD71('{"orientation":"landscape-primary"}')[0], /trava a rotação/);
  assert.deepEqual(D71.conferirManifestoD71('{"orientation":"any"}'), []);
  assert.deepEqual(D71.conferirManifestoD71('{"name":"x"}'), []);
  assert.match(D71.conferirManifestoD71("{quebrado")[0], /não é um JSON válido/);
  assert.match(D71.conferirManifestoD71("[1]")[0], /precisa ser um objeto/);
  assert.ok(D71.conferirManifestoD71(5).erro);
});

test("33: o molde não tem _redirects que engula o 404; cada defeito do arquivo de redirecionamento é acusado", () => {
  const D33 = nota(33);
  if (existsSync(new URL("../_redirects", import.meta.url))) assert.deepEqual(D33.conferirRedirectsD33(ler("_redirects")), []);
  assert.deepEqual(D33.conferirRedirectsD33("/antiga  /nova  301\n# comentário\n\n/outra /destino"), []);
  const acusa = (t, re, o) => assert.match(D33.conferirRedirectsD33(t, o).join("|"), re, t);
  acusa("/a /b 301 extra", /precisa de origem, destino/);
  acusa("/a", /precisa de origem, destino/);
  acusa("a /b", /a origem precisa começar com \//);
  acusa("/a /b 30", /o código "30" não é um número de três dígitos/);
  acusa("/a /b 301\n/a /c 301", /a origem \/a já apareceu antes/);
  acusa("/* /index.html 200", /todo endereço para o index\.html com 200/);
  acusa("/* /index.html", /todo endereço para o index\.html com 200/);
  assert.deepEqual(D33.conferirRedirectsD33("/* /index.html 404"), [], "com código 404 o servidor ainda responde 404");
  acusa("", /Falta o 404\.html/, { tem404: false });
  assert.deepEqual(D33.conferirRedirectsD33("", { tem404: true }), []);
  assert.ok(D33.conferirRedirectsD33(5).erro);
  assert.ok(D33.conferirRedirectsD33("", { tem404: "sim" }).erro);
});

test("42: o tipo de escolha por número de opções (segmentos até 5, lista até 15, busca acima) e o interruptor para ligar e desligar", () => {
  const D42 = nota(42);
  const tipo = (n, o) => D42.escolherTipoD42(n, o);
  assert.deepEqual([2, 5, 6, 15, 16, 1000].map((n) => tipo(n)), ["segmentos", "segmentos", "lista", "lista", "busca", "busca"]);
  assert.equal(tipo(1, { liga: true }), "interruptor");
  assert.equal(tipo(2, { liga: false }), "segmentos");
  for (const ruim of [1, 0, -3, 2.5, NaN, "5", null, 100001]) assert.ok(tipo(ruim).erro, String(ruim));
  assert.ok(tipo(3, null).erro);
  assert.ok(tipo(3, { liga: "sim" }).erro);
});

test("5: a frase começa pelo assunto: a que abre com artigo e frase longa é acusada, a com assunto antes dos dois-pontos passa", () => {
  const D5 = nota(5);
  assert.deepEqual(D5.conferirComecoD5(["Vacina vencida: Thor", "Backup salvo", "Sem internet"]), []);
  const a = D5.conferirComecoD5(["O pet Thor está com a vacina vencida"]);
  assert.equal(a.length, 1);
  assert.match(a[0], /Vacina vencida: Thor|assunto|começo/i);
  assert.match(D5.conferirComecoD5(["  "])[0], /vazio/);
  assert.ok(D5.conferirComecoD5([]).erro);
  assert.ok(D5.conferirComecoD5([5]).erro);
  assert.ok(D5.conferirComecoD5(["x".repeat(501)]).erro);
});

test("105: os tons tirados da cor da marca do molde passam em todos os pares (texto 4,5:1, borda 3:1) sobre o branco, o cartão e as faixas dos dois temas; cor ruim volta em português", () => {
  const D105 = nota(105);
  const r = D105.tonsDaMarcaD105(CLARO.accent);
  assert.ok(!r.erro, JSON.stringify(r));
  const pares = D105.conferirD105(r);
  assert.ok(pares.length >= 10);
  assert.deepEqual(pares.filter((p) => !p.ok), []);
  assert.deepEqual(Object.keys(r.tons), ["50", "100", "200", "300", "400", "500", "600", "700", "800", "900"]);
  assert.equal(r.tons[r.perto], CLARO.accent.toLowerCase(), "a cor da marca entra exata no degrau mais perto");
  assert.match(D105.tonsDaMarcaD105("#12345g").erro, /Cor inválida/);
  assert.match(D105.tonsDaMarcaD105("#fff").erro, /quase cinza/, "#fff é branco: lido como #rgb, sem tom de marca");
  assert.match(D105.tonsDaMarcaD105("#1b8a4b80").erro, /Cor inválida/);
  assert.match(D105.tonsDaMarcaD105(null).erro, /Cor inválida/);
  assert.match(D105.tonsDaMarcaD105("#808080").erro, /quase cinza/);
  assert.match(D105.tonsDaMarcaD105("#1d6b58", { fundosClaros: ["nao"] }).erro, /Opções inválidas/);
  // um par que falha aparece como ok: false
  const ruim = JSON.parse(JSON.stringify(r)); ruim.claro.texto = "#cccccc";
  assert.ok(D105.conferirD105(ruim).some((p) => !p.ok && /texto sobre/.test(p.nome)));
  assert.ok(D105.conferirD105(null).erro);
});

test("110: o favicon.ico do molde é um .ico de 32 px com um PNG dentro; a nota recusa PNG de outro tamanho, arquivo curto e conta de imagens maior que o arquivo", () => {
  const D110 = nota(110);
  const bytes = new Uint8Array(readFileSync(new URL("../icones/favicon.ico", import.meta.url)));
  const itens = D110.lerIcoD110(bytes);
  assert.equal(itens.length, 1);
  assert.deepEqual([itens[0].lado, itens[0].png], [32, true]);
  // o PNG de 32 px dentro do .ico sai do `icone.svg` pelo tools/gerar-icones.mjs: refaz o .ico a partir dele e confere que a nota reconhece o mesmo arquivo
  const png = bytes.slice(22);
  assert.deepEqual([...D110.icoDePngD110(png, 32)], [...bytes]);
  const png512 = new Uint8Array(readFileSync(new URL("../icones/icone-512.png", import.meta.url)));
  assert.ok(D110.icoDePngD110(png512, 32).erro, "PNG de 512 px não vira .ico de 32");
  assert.deepEqual(D110.icoDePngD110(png512, 512), D110.icoDePngD110(png512, 512));
  assert.ok(D110.icoDePngD110(new Uint8Array(10), 32).erro);
  assert.ok(D110.icoDePngD110("x", 32).erro);
  assert.ok(D110.lerIcoD110(new Uint8Array([0, 0, 1, 0, 9, 0])).erro, "conta de imagens maior que o arquivo");
  assert.ok(D110.lerIcoD110(new Uint8Array(3)).erro);
  assert.ok(D110.lerIcoD110([1, 2, 3]).erro);
});

test("as notas copiadas são as do Repositório: cada uma tem o número no começo", () => {
  for (const n of [1, 2, 3, 5, 7, 10, 11, 22, 26, 28, 30, 33, 36, 38, 42, 47, 48, 54, 71, 105, 110]) {
    assert.match(codigoDaNota(n).split("\n")[0], new RegExp("\\(design " + n + "\\)"), "nota " + n);
  }
});

test("10: os blocos do molde com botão cheio que aparecem por cima da tela (confirmar apagar, confirmar restauro, sair sem salvar, versão nova, instalar) dizem que são outra tela, e a janela é um <dialog> (tests/e2e/leva3.e2e.mjs)", () => {
  for (const f of ["apagar", "restauro", "guarda", "atualizacao", "instalar", "janela"]) assert.match(lerCodigo(ler("src/" + f + ".js")).codigo, /["']data-tela["']/, f + " precisa de data-tela (a conferência 10 conta um botão cheio por tela)");
  // todo arquivo de src/ que cria `btn primario` está na lista acima, na barra fixa ou na janela (src/janela.js): botão cheio novo exige decidir a que tela ele pertence
  const comCheio = ["apagar", "atualizacao", "barra", "guarda", "instalar", "restauro"];   // a janela (src/janela.js) é um <dialog>: já é outra tela para a conferência
  for (const f of ["anuncio-de-tela", "app", "armazenamento", "aviso-falado", "backup", "datas", "dia-vira", "dom", "envio", "erro", "formatos", "idioma", "limite", "limpar-texto", "novidades", "pais", "persistencia", "rascunho", "tema", "versao"]) assert.doesNotMatch(ler("src/" + f + ".js"), /primario/, f + " cria botão cheio: ponha na lista");
  // as telas do app (src/telas.js, tela-chamados.js, tela-itens.js) criam o botão cheio da tela (a conferência 10 conta um por tela em tests/e2e/telas-prazos.e2e.mjs)
  for (const f of ["telas", "tela-chamados", "tela-itens"]) assert.match(ler("src/" + f + ".js"), /primario/, f);
  assert.deepEqual(comCheio.filter((f) => !/primario/.test(ler("src/" + f + ".js"))), []);
});

test("98 e 110: o que o app busca ou liga na página (novidades.json, favicon.ico) está no CASCO do service worker", async () => {
  const { cascoDoSw } = await import("./apoio/peso-do-app.mjs");
  const casco = cascoDoSw(ler("sw.js"));
  for (const f of ["novidades.json", "icones/favicon.ico", "src/novidades.js", "icones/icone.svg"]) assert.ok(casco.includes(f), f + " precisa estar no CASCO");
  assert.ok(existsSync(new URL("../novidades.json", import.meta.url)) && existsSync(new URL("../icones/favicon.ico", import.meta.url)));
});
