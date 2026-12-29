// Critérios 12, 13 e 14 da spec 0.3.0: nenhum texto de tela fora do catálogo, chaves e catálogos alinhados,
// e prova de que o verificador pega cada defeito (roda também contra exemplos errados).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { acharTextoSolto, acharTextoSoltoHtml, conferirChaves, conferirCatalogos, classesDoCSS, formatar, LIBERADOS, acharBrasilNoJS, acharBrasilNoHtml, acharBrasilNoCss, acharTextoSoltoCss, acharArquivosFora } from "./apoio/textos.mjs";

const require = createRequire(import.meta.url);
const raiz = new URL("../", import.meta.url);
const ler = (p) => readFileSync(new URL(p, raiz), "utf8");
const VERSAO = require("../src/versao.js").VERSAO;
function listarTodos(dir) {
  return readdirSync(new URL(dir, raiz), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listarTodos(dir + e.name + "/") : [dir + e.name]));
}
function listarJS(dir) {
  return readdirSync(new URL(dir, raiz), { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listarJS(dir + e.name + "/") : e.name.endsWith(".js") ? [dir + e.name] : []);
}
const FONTES = listarJS("src/").filter((f) => !f.startsWith("src/idiomas/"));
// Catálogos de peças sob demanda (src/idiomas/sob-demanda/*.js, 0.12.0): entram nos catálogos da página só quando a peça baixa; para as conferências valem como parte deles.
const SOB_DEMANDA = ["conferir", "telas", "prazos", "dossie", "ajuda", "plano", "drive", "arquivo-nativo"].map((n) => ({ arquivo: "src/idiomas/sob-demanda/" + n + ".js", catalogo: require("../src/idiomas/sob-demanda/" + n + ".js") }));   // 0.13.0: mais um (as cobranças)
const CATALOGOS = Object.fromEntries(["pt-BR", "en", "es"].map((c) => [c, Object.assign({}, require("../src/idiomas/" + c + ".js"), ...SOB_DEMANDA.map((s) => s.catalogo[c]))]));
const TEXTOS_CAT = Object.fromEntries(["pt-BR", "en", "es"].map((c) => [c, ler("src/idiomas/" + c + ".js") + SOB_DEMANDA.map((s) => ler(s.arquivo)).join("")]));
const classes = classesDoCSS(ler("estilo.css"));

// ---------- o molde de verdade ----------
test("critério 13: nenhum texto de tela solto no código de src/ (fora de src/idiomas/)", () => {
  assert.ok(FONTES.length >= 15, "esperava os arquivos de src/ e das subpastas: " + FONTES.length);
  const acusacoes = [...FONTES, "sw.js"].flatMap((f) => acharTextoSolto(f, ler(f), classes));
  assert.equal(formatar(acusacoes), "");
  assert.equal(formatar(acharArquivosFora(listarTodos("src/"))), "", "só .js em src/");
  assert.equal(formatar(acharTextoSoltoCss("estilo.css", ler("estilo.css"))), "", "content: do CSS sem texto");
});

test("critério 13: index.html sem texto solto; texto, aria-label, placeholder, title e alt batem com o pt-BR", () => {
  assert.equal(formatar(acharTextoSoltoHtml("index.html", ler("index.html"), CATALOGOS["pt-BR"], VERSAO)), "");
});

test("critério 13: toda chave usada existe no pt-BR e toda chave do pt-BR é usada", () => {
  const fontes = Object.fromEntries(FONTES.map((f) => [f, ler(f)]));
  assert.equal(formatar(conferirChaves(fontes, ler("index.html") + ler("404.html"), CATALOGOS["pt-BR"], "src/idiomas/pt-BR.js", TEXTOS_CAT["pt-BR"])), "");
});

test("critério 13: en e es têm as mesmas chaves, formas de plural e marcadores do pt-BR; o pt-BR não tem valor vazio", () => {
  assert.equal(formatar(conferirCatalogos(CATALOGOS, TEXTOS_CAT)), "");
  // As chaves de en e es nascem vazias nesta versão (idioma só entra em uso quando completo).
  for (const c of ["en", "es"]) {
    const valores = Object.values(CATALOGOS[c]).flatMap((v) => (typeof v === "object" ? Object.values(v) : [v]));
    const preenchidos = valores.filter((v) => v !== "");
    assert.ok(valores.length > 90, c + " com todas as chaves");
    assert.ok(preenchidos.length === 0 || preenchidos.length === valores.length, c + " pela metade: o idioma só entra em uso completo");
  }
});

test("critério 12: nada do Brasil (CPF, CNPJ, CEP, Pix, BRL, R$, +55) fora de src/paises/ e src/idiomas/: código, textos, index.html e estilo.css", () => {
  const arquivos = FONTES.filter((f) => !f.startsWith("src/paises/"));
  assert.ok(arquivos.length >= 14 && !arquivos.some((f) => f.startsWith("src/idiomas/")));
  const chaves = new Set(Object.keys(CATALOGOS["pt-BR"]));
  const acusacoes = [
    ...arquivos.flatMap((f) => acharBrasilNoJS(f, ler(f), chaves)),
    ...acharBrasilNoHtml("index.html", ler("index.html")),
    ...acharBrasilNoCss("estilo.css", ler("estilo.css"))
  ];
  assert.equal(formatar(acusacoes), "");
});

test("critério 12: o verificador acusa cada caso, com linha, e deixa passar nomes parecidos e chaves de catálogo", () => {
  const js = [
    "var a = 1;",                                        // 1
    "function validarCpf(x) { return x; }",              // 2
    "var cepUsuario = 1;",                               // 3
    "var pix_chave = 1;",                                // 4
    "var dadosCNPJ = 1;",                                // 5
    'var c = "campo-cpf";',                              // 6
    'var d = "Pagar com Pix";',                          // 7
    'var e = "R$ 10";',                                  // 8
    'var f = "+55 21";',                                 // 9
    "var g = BRL;",                                      // 10
    'var h = "pagamento.pix";',                          // 11 chave do catálogo: livre
    "var pixel = 1, excepcional = 2, concept = 3, ncep = 4;", // 12 nada
    'var i = "pixel perfeito, excepcional concept";',    // 13 nada
    "// comentário com CPF e Pix livres"                  // 14 nada
  ].join("\n");
  const a = acharBrasilNoJS("src/x.js", js, new Set(["pagamento.pix"]));
  assert.deepEqual([...new Set(a.map((x) => x.linha))].sort((x, y) => x - y), [2, 3, 4, 5, 6, 7, 8, 9, 10], formatar(a));
  assert.ok(a.every((x) => x.arquivo === "src/x.js"));
  assert.equal(acharBrasilNoJS("src/x.js", 'var h = "pagamento.pix";', new Set()).length, 1, "sem estar no catálogo, é acusado");
  // Perguntar ao perfil é o caminho certo: o nome do recurso em tem("...") é livre; o acesso direto ao documento, não.
  assert.equal(acharBrasilNoJS("src/x.js", 'if (Pais.atual().tem("pix")) x();').length, 0, "tem(\"pix\") é a pergunta ao perfil");
  assert.equal(acharBrasilNoJS("src/x.js", "Pais.atual().documentos.pessoa.valido(v); Pais.atual().codigoPostal.formatar(v);").length, 0, "nomes neutros do perfil");
  assert.equal(acharBrasilNoJS("src/x.js", "Pais.atual().cpf.valido(v);").length, 1, "documento pelo nome brasileiro é acusado");
  assert.equal(acharBrasilNoJS("src/x.js", 'contem("pix"); item("cep");').length, 2, "só tem( é livre");

  const html = [
    "<main>",                                                              // 1
    '  <input id="cpf-usuario">',                                          // 2
    '  <div class="campo-cep"></div>',                                     // 3
    '  <span data-pix="1"></span>',                                        // 4
    "  <p>Pague por Pix</p>",                                              // 5
    '  <a href="x" title="Valor em R$">y</a>',                             // 6
    '  <button data-t="pagamento.pix" data-t-title="pagamento.pix" title="Pagar com Pix">Pagar com Pix</button>', // 7 livre (espelha o catálogo)
    '  <i id="pixel" class="excepcional"></i>',                            // 8 nada
    "</main>"
  ].join("\n");
  assert.deepEqual(acharBrasilNoHtml("index.html", html).map((x) => x.linha), [2, 3, 4, 5, 6]);

  const css = [
    ".a{color:red}",                   // 1
    ".campo-cpf{margin:0}",            // 2
    ".b::after{content:\"R$\"}",     // 3
    "#pix-botao{margin:0}",            // 4
    "/* .cep{} Pix */",                // 5 comentário
    "@media screen and (min-width:100px){.dados-cnpj{margin:0}}", // 6
    ".pixel,.excepcional{margin:0}",   // 7 nada
    ".c::before{content:\"Pix\"}"    // 8
  ].join("\n");
  assert.deepEqual([...new Set(acharBrasilNoCss("estilo.css", css).map((x) => x.linha))].sort((x, y) => x - y), [2, 3, 4, 6, 8]);
});

test("a lista de liberados do verificador é curta e cada um tem motivo", () => {
  assert.ok(Object.keys(LIBERADOS).length <= 4);
  for (const [k, motivo] of Object.entries(LIBERADOS)) assert.ok(motivo.length > 15, k);
});

// ---------- critério 14: o verificador pega cada defeito, com arquivo e linha ----------
const um = (lista) => { assert.equal(lista.length, 1, formatar(lista)); return lista[0]; };

test("critério 14: frase solta no JS (aspas simples, duplas e crase), com arquivo e linha", () => {
  const js = 'var ok = "claro";\nvar b = 1;\nmostrar("Erro ao ler o arquivo");\nvar c = \'salvar tudo\';\nvar d = `Olá ${nome}`;\nvar e = "Salvar";\nvar f = "açúcar";\n';
  const a = acharTextoSolto("src/exemplo.js", js, classes);
  assert.deepEqual(a.map((x) => x.linha), [3, 4, 5, 6, 7]);
  assert.ok(a.every((x) => x.arquivo === "src/exemplo.js"));
  assert.match(formatar(a), /src\/exemplo\.js:3 /);
});

test("critério 14: o que não é texto de tela passa (comentário, regex, classes do CSS, liberados, texto-tecnico com motivo)", () => {
  const js = [
    '// Esta frase solta está num comentário',
    '/* e esta num bloco\n   de duas linhas */',
    'var r = /Não foi possível|Erro ao ler/u;',
    'var cl = "btn primario";',
    'var cl2 = "banner warn";',
    'var t = "Escape";',
    'var q = "QuotaExceededError";',
    'var sel = "input, textarea"; // texto-tecnico: seletor CSS passado ao querySelector',
    'var u = "hashchange";',
    'var d = a / b + "familia:tema";'
  ].join("\n");
  assert.deepEqual(acharTextoSolto("x.js", js, classes), []);
});

test("critério 14: texto-tecnico sem motivo não vale, e comentário no meio de outra linha não vale para a linha de baixo", () => {
  const a = um(acharTextoSolto("x.js", 'var s = "duas palavras"; // texto-tecnico\n', classes).filter((x) => /sem motivo/.test(x.motivo)));
  assert.equal(a.linha, 1);
  const b = acharTextoSolto("x.js", 'var s = "duas palavras"; // texto-tecnico:   \n', classes);
  assert.ok(b.length >= 1);
  const c = acharTextoSolto("x.js", '// texto-tecnico: motivo na linha de cima\nvar s = "duas palavras";\n', classes);
  assert.equal(c.length, 1);
  assert.equal(c[0].linha, 2);
});

test("critério 14: palavra de classe do CSS só passa se TODAS as palavras forem classes", () => {
  assert.deepEqual(acharTextoSolto("x.js", 'var a = "btn sm perigo";', classes), []);
  assert.equal(acharTextoSolto("x.js", 'var a = "btn sm voltar agora";', classes).length, 1);
});

test("critério 14: frase solta no HTML (texto visível, aria-label, placeholder, title, alt), com linha", () => {
  const pt = { "a.titulo": "Título", "a.rotulo": "Nome" };
  const html = [
    "<main><title>Prazos Fácil</title>",                                      // 1
    '  <h1 data-t="a.titulo">Título</h1>',                                  // 2 ok
    "  <p>Texto solto na página</p>",                                        // 3
    '  <button type="button" aria-label="Fechar o aviso">x</button>',        // 4: aria-label e texto "x"
    '  <input placeholder="Digite o nome" title="Nome">',                    // 5
    '  <img src="a.png" alt="Foto do cabo">',                                // 6
    '  <span data-marca>Prazos Fácil</span>',                                   // 7 ok
    '  <label data-t="a.rotulo">Outro texto</label>',                        // 8 diferente do catálogo
    '  <div data-t="a.titulo"><b>filho</b></div>',                           // 9 data-t com filho
    '  <p data-t="nao.existe">x</p>',                                        // 10 chave inexistente
    "</main>"
  ].join("\n");
  const a = acharTextoSoltoHtml("index.html", html, pt);
  const linhas = a.map((x) => x.linha);
  for (const esperado of [3, 4, 5, 6, 8, 9, 10]) assert.ok(linhas.includes(esperado), "faltou acusar a linha " + esperado + "\n" + formatar(a));
  assert.ok(!linhas.includes(2) && !linhas.includes(7), "acusou o que está certo\n" + formatar(a));
  assert.ok(a.every((x) => x.arquivo === "index.html"));
  assert.ok(a.some((x) => x.linha === 3 && /sem data-t/.test(x.motivo)));
  assert.ok(a.some((x) => x.linha === 4 && /aria-label sem data-t-aria-label/.test(x.motivo)));
  assert.ok(a.some((x) => x.linha === 5 && /placeholder/.test(x.motivo)));
  assert.ok(a.some((x) => x.linha === 6 && /alt/.test(x.motivo)));
  assert.ok(a.some((x) => x.linha === 8 && /diferente do catálogo/.test(x.motivo)));
});

test("critério 14: HTML certo passa (atributos com data-t-*, title da página, script e style ignorados)", () => {
  const pt = { "a.titulo": "Título", "a.dica": "Digite & confirme" };
  const html = '<title>Prazos Fácil</title><style>.a{content:"Texto qualquer"}</style><h1 data-t="a.titulo">  Título\n </h1>' +
    '<input placeholder="Digite &amp; confirme" data-t-placeholder="a.dica"><p data-t="a.dica">Digite &amp; confirme</p><script>var a = "frase solta";</script>';
  assert.deepEqual(acharTextoSoltoHtml("index.html", html, pt), []);
});

test("critério 14: chave inexistente (no JS e no HTML) e chave sobrando no pt-BR", () => {
  const pt = { "a.usada": "x", "a.so-html": "y", "a.sobra": "z", "a.na-tabela": "w" };
  const fontes = { "src/a.js": 'var x = Idioma.t("a.usada");\nvar y = Idioma.t("a.nao-existe");\nvar tab = ["a.na-tabela"];\n// Idioma.t("a.comentario")\n' };
  const html = '<p data-t="a.so-html"></p>\n<p data-t-title="a.html-inexistente"></p>';
  const a = conferirChaves(fontes, html, pt, "src/idiomas/pt-BR.js", '{\n"a.usada": "x",\n"a.sobra": "z"\n}');
  const motivos = a.map((x) => x.arquivo + ":" + x.linha + " " + x.texto + " " + x.motivo.split(" ").slice(0, 4).join(" "));
  assert.deepEqual(motivos.sort(), [
    "index.html:2 a.html-inexistente chave usada no HTML",
    "src/a.js:2 a.nao-existe chave usada no código",
    "src/idiomas/pt-BR.js:3 a.sobra chave do pt-BR não"
  ]);
});

test("critério 14: catálogo desalinhado (faltando, a mais, plural, marcador, vazio no pt-BR, nome de chave)", () => {
  const pt = { "a.oi": "Oi {nome}", "a.itens": { "0": "0 itens", one: "{n} item", many: "{n} itens", other: "{n} itens" }, "a.so-pt": "x" };
  const ok = { "a.oi": "", "a.itens": { one: "", other: "" }, "a.so-pt": "" };
  assert.deepEqual(conferirCatalogos({ "pt-BR": pt, en: ok }), []);
  const completo = { "a.oi": "Hi {nome}", "a.itens": { "0": "none", one: "{n} item", other: "{n} items" }, "a.so-pt": "x" };
  assert.deepEqual(conferirCatalogos({ "pt-BR": pt, en: completo }), []);

  const motivo = (en, pt2 = pt) => conferirCatalogos({ "pt-BR": pt2, en }, { en: '{\n  "a.oi": "",\n  "a.itens": {}\n}' }).map((x) => x.linha + ":" + x.motivo.split(" ").slice(0, 3).join(" "));
  assert.deepEqual(motivo({ "a.oi": "", "a.itens": ok["a.itens"] }), ["0:chave faltando no"]);
  assert.deepEqual(motivo({ ...ok, "a.extra": "" }), ["0:chave a mais"]);
  assert.deepEqual(motivo({ ...ok, "a.itens": { other: "" } }), ["3:plural sem a"], "falta a forma obrigatória one");
  assert.deepEqual(motivo({ ...ok, "a.itens": "" }), ["3:plural de um"]);
  assert.deepEqual(motivo({ ...ok, "a.oi": "Hi {name}" }), ["2:marcadores {nome} diferentes"]);
  assert.deepEqual(motivo({ ...ok, "a.itens": { "0": "", one: "{x} item", other: "" } }), ["3:marcadores diferentes do"]);
  assert.deepEqual(motivo({ ...ok, "a.oi": "Hi" }), ["2:marcadores {nome} diferentes"], "preenchido sem o marcador");
  assert.deepEqual(motivo(ok, { ...pt, "a.so-pt": "" }), ["0:o pt-BR tem"], "pt-BR vazio");
  assert.deepEqual(motivo(ok, { ...pt, "A.Maiuscula": "x" }).filter((m) => /nome de/.test(m)), ["0:nome de chave"]);
  assert.deepEqual(motivo(ok, { ...pt, "a.pl": { one: "x" } }).filter((m) => /plural sem/.test(m)), ["0:plural sem a", "0:plural sem a"], "pt-BR sem many e other");
  assert.ok(conferirCatalogos({ "pt-BR": pt, en: { ...ok, "a.extra": "" } }).every((x) => x.arquivo === "src/idiomas/en.js"));
});

// ---------- item 3: formas de plural por idioma (Intl.PluralRules) ----------
test("plural: as formas obrigatórias são as do Intl.PluralRules do idioma; formas exatas numéricas são opcionais; forma inventada é acusada", () => {
  const pt = { "a.itens": { "0": "0 itens", one: "{n} item", many: "{n} itens", other: "{n} itens" } };
  const com = (c, v) => formatar(conferirCatalogos({ "pt-BR": pt, [c]: { "a.itens": v } }));
  assert.equal(com("en", { one: "{n} item", other: "{n} items" }), "", "en só com one e other");
  assert.equal(com("en", { "0": "none", "1": "just one", one: "{n} item", other: "{n} items" }), "", "formas exatas opcionais");
  assert.equal(com("es", { one: "", many: "", other: "" }), "");
  assert.equal(com("ru", { one: "{n} предмет", few: "{n} предмета", many: "{n} предметов", other: "{n} предмета" }), "", "ru precisa de few e many");
  assert.match(com("ru", { one: "{n} x", other: "{n} y" }), /forma obrigatória.*few/);
  assert.match(com("ru", { one: "{n} x", other: "{n} y" }), /forma obrigatória.*many/);
  assert.match(com("en", { one: "{n} item", other: "{n} items", few: "{n} x" }), /forma desconhecida.*few/, "few não existe em inglês");
  assert.match(com("en", { one: "{n} item", other: "{n} items", extra: "x" }), /forma desconhecida.*extra/);
  assert.match(com("en", { one: "{n} item", other: "{n} items", "-1": "x" }), /forma desconhecida/, "exata só com dígitos");
  assert.match(com("en", { other: "{n} items" }), /forma obrigatória.*one/);
  // O pt-BR segue a mesma regra: precisa de one, many e other.
  const semMany = formatar(conferirCatalogos({ "pt-BR": { "a.itens": { one: "{n} item", other: "{n} itens" } } }));
  assert.match(semMany, /forma obrigatória.*many/);
  assert.match(formatar(conferirCatalogos({ "pt-BR": { "a.itens": { one: "{n} item", many: "x", other: "{n} itens", few: "y" } } })), /forma desconhecida.*few/);
});

test("os catálogos en e es do molde nascem com as formas obrigatórias do próprio idioma, vazias", () => {
  assert.deepEqual(Object.keys(CATALOGOS.en["itens.contagem"]).sort(), ["one", "other"]);
  assert.deepEqual(Object.keys(CATALOGOS.es["itens.contagem"]).sort(), ["many", "one", "other"]);
  assert.deepEqual(Object.keys(CATALOGOS["pt-BR"]["itens.contagem"]).sort(), ["0", "many", "one", "other"]);
});

// ---------- item 5: furos do verificador de texto solto ----------
const linhasDe = (lista) => [...new Set(lista.map((x) => x.linha))].sort((a, b) => a - b);

test("5a: literal de uma palavra ou em maiúsculas que vai direto para a tela é acusado (.textContent, .title, setAttribute, alert...)", () => {
  const js = [
    'a.textContent = "ok";',                                 // 1
    'a.title = "SALVAR";',                                   // 2
    'a.setAttribute("aria-label", "fechar");',               // 3
    'alert("ok");',                                          // 4
    'confirm("sim");',                                       // 5
    'prompt("nome");',                                       // 6
    "a.innerText = `total ${n}`;",                           // 7
    'a.placeholder = "nome";',                               // 8
    'a.alt = "foto";',                                       // 9
    'a.textContent = ativo ? "on" : "off";',                 // 10
    'a.textContent = "total: " + n + " un";',                // 11
    'a.setAttribute("aria-valuetext", "meio" + x);',         // 12
    'a.textContent = "ok"; // texto-tecnico: nome do estado interno do teste',  // 13 liberado
    'a.value = "abc";',                                      // 14 .value fica fora
    'a.textContent = t("item.salvo");',                      // 15
    'a.title = Idioma.t("item.salvo");',                     // 16
    'a.textContent = "v" + VERSAO;',                         // 17
    'a.textContent = "";',                                   // 18
    'a.setAttribute("aria-hidden", "true");',                // 19
    'a.textContent = b.getAttribute("data-t");',             // 20
    'a.setAttribute("title", t("item.salvo"));',             // 21
    'var cls = "ativo";',                                    // 22
    'a.textContent = n;'                                     // 23
  ].join("\n");
  const r = acharTextoSolto("src/x.js", js, classes);
  assert.deepEqual(linhasDe(r), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], formatar(r));
  assert.ok(r.every((x) => x.arquivo === "src/x.js"));
  assert.match(r.find((x) => x.linha === 3).motivo, /setAttribute\("aria-label"\)/);
  assert.match(r.find((x) => x.linha === 4).motivo, /alert\(\)/);
  // O mesmo vale para a chamada que se estende por várias linhas.
  assert.deepEqual(linhasDe(acharTextoSolto("x.js", 'alert(\n  "ok"\n);', classes)), [2]);
});

test("5b: número seguido de palavra, palavra com pontuação de frase e HTML com texto são acusados; nomes técnicos passam", () => {
  const js = ['var a = "3 itens";', 'var b = "salvo:";', 'var c = "OK!";', 'var d = "erro.";', 'var e = "<b>erro</b>";',
    'var f = "idioma:sem-valor:";', 'var g = "10px";', 'var h = "<div>";', 'var i = "2026-01-01";', 'var j = "<br>";', 'var k = "a1";'].join("\n");
  const r = acharTextoSolto("x.js", js, classes);
  assert.deepEqual(linhasDe(r), [1, 2, 3, 4, 5], formatar(r));
  assert.match(r[0].motivo, /número seguido de palavra/);
  assert.match(r[1].motivo, /pontuação de frase/);
  assert.match(r[4].motivo, /HTML com texto/);
});

test("5c: texto-tecnico exige motivo de pelo menos 3 palavras", () => {
  const um1 = acharTextoSolto("x.js", 'var s = "duas palavras"; // texto-tecnico: seletor\n', classes);
  assert.ok(um1.some((x) => /sem motivo/.test(x.motivo)) && um1.some((x) => /texto solto/.test(x.motivo)), formatar(um1));
  assert.ok(acharTextoSolto("x.js", 'var s = "duas palavras"; // texto-tecnico: seletor CSS\n', classes).length >= 2, "2 palavras ainda é curto");
  assert.deepEqual(acharTextoSolto("x.js", 'var s = "duas palavras"; // texto-tecnico: seletor passado ao DOM\n', classes), []);
});

test("5d: content: do CSS com letra é acusado; escapes, vazio e none passam", () => {
  const css = [
    ".a::after{content:\"Fechar\"}",           // 1
    ".b::before{content:'x'}",                 // 2
    ".c::after{content:\"\\201C\"}",           // 3 escape: passa
    ".d::after{content:\"\"}",                 // 4
    ".e{content:none}",                        // 5
    ".f{justify-content:center}",              // 6
    ".g::after{content:attr(data-x) \" km\"}", // 7
    "/* .h::after{content:\"texto\"} */"       // 8
  ].join("\n");
  assert.deepEqual(linhasDe(acharTextoSoltoCss("estilo.css", css)), [1, 2, 7]);
});

test("5e: HTML: value de botão, aria-description e afins sem data-t, meta description com texto", () => {
  const pt = { "a.d": "Detalhe" };
  const html = [
    "<main><title>Prazos Fácil</title>",                                       // 1
    '  <input type="submit" value="Enviar">',                                // 2
    '  <input type="button" value="ok">',                                    // 3
    '  <input type="reset" value="Limpar">',                                 // 4
    '  <div aria-description="Detalhe do campo"></div>',                     // 5
    '  <div aria-placeholder="Digite aqui"></div>',                          // 6
    '  <div aria-roledescription="cartão"></div>',                           // 7
    '  <div aria-valuetext="meio"></div>',                                   // 8
    '  <meta name="description" content="App legal">',                       // 9
    '  <input type="text" value="abc">',                                     // 10 passa
    '  <input type="hidden" value="x">',                                     // 11 passa
    '  <input type="submit" value="">',                                      // 12 passa
    '  <div aria-description="Detalhe" data-t-aria-description="a.d"></div>', // 13 passa
    '  <meta name="theme-color" content="#1D6B58">',                         // 14 passa
    "</main>"
  ].join("\n");
  const r = acharTextoSoltoHtml("index.html", html, pt, "0.3.0");
  assert.deepEqual(linhasDe(r), [2, 3, 4, 5, 6, 7, 8, 9], formatar(r));
});

test("5f: data-marca só vale para o nome do app (igual ao title) e para a versão", () => {
  const html = (corpo) => "<title>Prazos Fácil</title><body>" + corpo + "</body>";
  const quant = (corpo) => acharTextoSoltoHtml("index.html", html(corpo), {}, "0.3.0").length;
  assert.equal(quant('<h1 data-marca>Prazos Fácil</h1><span data-marca>v0.3.0</span>'), 0);
  assert.equal(quant('<p data-marca>Qualquer coisa solta</p>'), 1);
  assert.equal(quant('<span data-marca>v9.9.9</span>'), 1, "versão diferente da do app");
  assert.equal(quant('<h1 data-marca>Outro App</h1>'), 1, "nome diferente do title");
  assert.equal(quant('<button data-marca aria-label="Outro" data-t-aria-label="x.y">a</button>') > 0, true);
  assert.equal(quant('<a data-marca aria-label="Outro">Prazos Fácil</a>'), 1, "atributo solto não é liberado pela marca");
});

test("5g: sw.js entra na varredura de texto solto; arquivo .mjs ou .cjs em src/ é acusado por existir", () => {
  const sw = 'const aviso = "Sem conexão com o servidor";\nself.addEventListener("fetch", () => {});';
  assert.deepEqual(linhasDe(acharTextoSolto("sw.js", sw, classes)), [1]);
  const r = acharArquivosFora(["src/a.js", "src/b.mjs", "src/idiomas/c.cjs", "tests/d.mjs", "src/e.js"]);
  assert.deepEqual(r.map((x) => x.arquivo), ["src/b.mjs", "src/idiomas/c.cjs"]);
  assert.match(formatar(r), /src\/b\.mjs:1 /);
});

test("5h: t() com chave montada por template ou soma é acusado; literal inteiro e variável passam", () => {
  const pt = { "a.ok": "x", "a.b": "y" };
  const fonte = 'var a = t("a.ok");\nvar b = t(`a.${x}`);\nvar c = Idioma.t("a." + x);\nvar k = "a.b";\nvar d = t(k);\n// t(`a.${x}`)\n';
  const r = conferirChaves({ "src/a.js": fonte }, "", pt, "src/idiomas/pt-BR.js", "").filter((x) => /montada/.test(x.motivo));
  assert.deepEqual(r.map((x) => x.linha), [2, 3]);
});
