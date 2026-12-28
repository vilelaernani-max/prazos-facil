// Leva 4b (acessibilidade) e 5b (design) do molde 0.5.0, parte sem navegador: as notas do Repositório SoluFácil copiadas para tests/apoio/ (sem peça nova em src/: a página inicial está no teto de peso),
// o que se lê do texto do CSS (barras que soltam com zoom) e as funções puras das notas com tabelas de casos. O que precisa de tela está em tests/e2e/leva4b.e2e.mjs e leva5b.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";
import { acusarFora } from "./apoio/alvo-navegadores.mjs";
import { conferirBarrasSoltasNoCss } from "./apoio/barras-soltas.mjs";

const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const ACC = [7, 22, 28, 33, 40, 54, 61, 64, 69, 70, 74, 85, 86, 91], PECAS_ACC = [22, 28, 61, 64, 69, 74, 85, 86, 91], CSS_ACC = [61, 64, 69, 70, 74, 85, 86];
const DES_JS = [16, 29, 60, 66], DES_CSS = [8, 16, 29, 40, 66];
const notaA = (n) => ler("tests/apoio/acessibilidade/acessibilidade-" + n + ".js"), notaD = (n) => ler("tests/apoio/design/design-" + n + ".js");
const cssA = (n) => ler("tests/apoio/acessibilidade/acessibilidade-" + n + ".css"), cssD = (n) => ler("tests/apoio/design/design-" + n + ".css");
const ESTILO = ler("estilo.css");
const semComentario = (t) => t.replace(/\/\*[\s\S]*?\*\//g, "");
const modulo = (texto, nomes) => vm.runInNewContext(texto + "\n;({ " + nomes + " })", { String, Number, Math, Object, RegExp, Array, Set, Map, WeakMap, JSON, Error, Intl, URL, Date, parseFloat, isFinite, Infinity, NaN });
const daqui = (v) => JSON.parse(JSON.stringify(v ?? null));   // o que vem de outro contexto do vm vira valor deste

test("cada nota da leva 4b e 5b tem o número na primeira linha, define a sua função e não usa API fora do alvo (Safari 15) nas peças que o app copia para src/", () => {
  for (const n of ACC) assert.match(notaA(n).split("\n")[0], new RegExp("\\(acessibilidade " + n + "\\)"), "acessibilidade " + n);
  for (const n of DES_JS) assert.match(notaD(n).split("\n")[0], new RegExp("\\(design " + n + "\\)"), "design " + n);
  for (const n of PECAS_ACC) assert.deepEqual(acusarFora(notaA(n)), [], "acessibilidade " + n);
  for (const n of DES_JS) assert.deepEqual(acusarFora(notaD(n)), [], "design " + n);
  for (const n of [7, 33, 40, 54, 70]) assert.ok(!/\(\?<[=!]/.test(notaA(n)), "lookbehind na nota " + n);
});

test("o CSS das notas usa só tokens que o estilo.css tem, @media de largura e altura com screen, e nenhuma cor escrita à mão", () => {
  const tokens = new Set([...semComentario(ESTILO).matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]));
  const arquivos = [...CSS_ACC.map((n) => ["acessibilidade " + n, cssA(n)]), ...DES_CSS.map((n) => ["design " + n, cssD(n)])];
  const sobras = [];
  for (const [nome, texto] of arquivos) {
    const c = semComentario(texto);
    for (const m of c.matchAll(/var\(\s*(--[\w-]+)/g)) if (!tokens.has(m[1]) && !["--barra-h", "--gutter"].includes(m[1])) sobras.push(`${nome}: ${m[1]} não existe no estilo.css`);
    for (const m of c.matchAll(/@media\s+([^{]+)\{/g)) if (/(?:min|max)-(?:width|height)/.test(m[1]) && !/^screen and/.test(m[1].trim())) sobras.push(`${nome}: @media sem screen: ${m[1].trim()}`);
    for (const m of c.matchAll(/#[0-9a-fA-F]{3,8}\b/g)) sobras.push(`${nome}: cor escrita à mão ${m[0]}`);
  }
  assert.deepEqual(sobras, []);
});

test("acessibilidade 70 no CSS: toda barra presa (fixed ou sticky) do estilo.css solta com html.barras-soltas", () => {
  assert.deepEqual(conferirBarrasSoltasNoCss(ESTILO), []);
  // não depende do texto da regra (barra nova na lista, espaços, app sem #aviso-instalar): sem as regras de soltar, a conferência tem de acusar a barra presa do molde
  const semSoltar = ESTILO.replace(/[^{}]*barras-soltas[^{}]*\{[^{}]*\}/g, "");
  assert.ok(semSoltar.length < ESTILO.length && conferirBarrasSoltasNoCss(semSoltar).some((a) => /\.barra-fixa/.test(a)), "a conferência precisa ver a .barra-fixa presa quando não há regra de soltar");
});
test("acessibilidade 70 no CSS: a conferência acusa barra presa sem regra de soltar (um exemplo por ramo) e não acusa o que não é barra presa", () => {
  const solta = (alvo) => `html.barras-soltas ${alvo}{position:static}`;
  assert.equal(conferirBarrasSoltasNoCss(".topo{position:sticky;top:0}").length, 1);
  assert.equal(conferirBarrasSoltasNoCss("#rodape{position:fixed;bottom:0}").length, 1);
  assert.equal(conferirBarrasSoltasNoCss(".a,.b{position:fixed}" + solta(".a")).length, 1, "só a .a solta");
  assert.equal(conferirBarrasSoltasNoCss(".a{position:fixed}/* " + solta(".a") + " */").length, 1, "regra só em comentário não vale");
  assert.equal(conferirBarrasSoltasNoCss(".a{position:fixed}" + "html.barras-soltas .a{position:relative}").length, 1, "relative não solta");
  assert.equal(conferirBarrasSoltasNoCss(".a{position:fixed}" + ".barras-soltas-nao .a{position:static}").length, 1, "outro seletor não vale");
  assert.equal(conferirBarrasSoltasNoCss(".a{position:fixed}" + "@media screen and (max-height:500px){.a{position:static}}").length, 1, "só a altura baixa não é o zoom de letra");
  assert.equal(conferirBarrasSoltasNoCss(".a{position:fixed}html.barras-soltas .b,.a{position:static}").length, 1, "outro seletor da mesma regra não solta a .a");
  assert.equal(conferirBarrasSoltasNoCss("nav.topo{position:fixed}").length, 1, "tag com classe");
  assert.equal(conferirBarrasSoltasNoCss(".a.b{position:sticky}").length, 1, "duas classes");
  assert.equal(conferirBarrasSoltasNoCss(".a{position:fixed}" + solta(".a.b")).length, 1, ".a.b não solta a .a");
  assert.equal(conferirBarrasSoltasNoCss(".a{position:-webkit-sticky}").length, 1, "-webkit-sticky");
  assert.deepEqual(conferirBarrasSoltasNoCss("nav.topo{position:fixed}" + solta("nav.topo")), []);
  assert.deepEqual(conferirBarrasSoltasNoCss(".a.b{position:sticky}" + solta(".a.b")), []);
  assert.deepEqual(conferirBarrasSoltasNoCss(".a{position:fixed}:root.barras-soltas .a{position:static}"), [], ":root.barras-soltas vale como html.barras-soltas");
  assert.deepEqual(conferirBarrasSoltasNoCss(".a{position:fixed}html.barras-soltas body .a{position:static}"), []);
  assert.deepEqual(conferirBarrasSoltasNoCss(".a{position:fixed}" + solta(".a")), []);
  // o herdeiro com a lista noutra forma (barra nova, espaços, sem #aviso-instalar) passa sem depender do texto do molde
  assert.deepEqual(conferirBarrasSoltasNoCss(".barra-fixa{position:fixed}.topo{position:sticky}#aviso-versao{position:fixed}html.barras-soltas :is(.barra-fixa, #aviso-versao, .topo) { position: static }"), []);
  assert.deepEqual(conferirBarrasSoltasNoCss(".barra-fixa{position:fixed}html.barras-soltas .barra-fixa{position:static}"), []);
  assert.deepEqual(conferirBarrasSoltasNoCss(".a{position:fixed}" + solta(":is(.x,.a)")), []);
  // o app herdeiro: sem barra presa nenhuma, ou com outra classe, passa sem depender do texto do molde; descendente de barra e position absolute não contam
  assert.deepEqual(conferirBarrasSoltasNoCss("body{margin:0}.btn{position:relative}.pular{position:absolute}.barra .botao{position:fixed}"), []);
  assert.deepEqual(conferirBarrasSoltasNoCss(""), []);
  assert.deepEqual(conferirBarrasSoltasNoCss(".minha-barra{position:sticky}" + solta(".minha-barra")), []);
});

// ---------- acessibilidade 33: o vocabulário ----------
const A33 = modulo(notaA(33), "vocabOkA33, rotuloA33, decidirNomesA33, semA33, palavraA33, VOCABULARIO_A33");
test("acessibilidade 33: o vocabulário do app só vale com palavras soltas, sem repetir a mesma em duas ações", () => {
  const ok = (v) => A33.vocabOkA33(v);
  assert.equal(ok(A33.VOCABULARIO_A33), true);
  for (const [v, quem] of [[null, "null"], [[], "lista"], ["x", "texto"], [{}, "vazio"], [{ a: [] }, "ação sem palavra"], [{ a: ["Apagar", "tirar do app"] }, "palavra com espaço"], [{ a: ["Apagar"], b: ["apagar"] }, "mesma palavra, outra caixa"], [{ a: ["Apagar"], b: ["Ápagar"] }, "mesma palavra, outro acento"], [{ a: [5] }, "número"], [{ a: ["   "] }, "só espaço"], [{ a: Array.from({ length: 31 }, (_, i) => "p" + i) }, "31 palavras"]]) assert.equal(ok(v), false, quem);
});
test("acessibilidade 33: rotulo() monta o nome pelo vocabulário (primeira palavra), limpa o resto e recusa ação que não existe (inclusive __proto__)", () => {
  assert.equal(A33.rotuloA33("apagar", "Maria"), "Apagar Maria");
  assert.equal(A33.rotuloA33("novo", ""), "Novo");
  assert.equal(A33.rotuloA33("salvar", "  a \n\t b  "), "Salvar a b");
  assert.equal(A33.rotuloA33("apagar", "x".repeat(300)).length, "Apagar ".length + 120);
  assert.equal(A33.rotuloA33("apagar", 5), "Apagar");
  for (const ruim of ["xx", "__proto__", "constructor", "toString", "", 5, null]) assert.throws(() => A33.rotuloA33(ruim, "x"), /não está no vocabulário de nomes do app/, String(ruim));
  assert.equal(A33.rotuloA33("sair", "", { sair: ["Sair", "fechar"] }), "Sair");
});
test("acessibilidade 33: a decisão acusa palavra fora do vocabulário, ícone repetido em ações diferentes e a mesma ação com ícones diferentes", () => {
  const dec = (usos, v, ex) => daqui(A33.decidirNomesA33(usos, v ?? A33.VOCABULARIO_A33, ex));
  assert.deepEqual(dec([{ rota: "A", nome: "Apagar Maria", icone: "lixo" }, { rota: "B", nome: "Apagar", icone: "lixo" }]), []);
  assert.deepEqual(dec([{ rota: "A", nome: "Novo cliente" }, { rota: "B", nome: "Nova venda" }]), []);       // Novo e Nova são o mesmo nome no app
  assert.match(dec([{ rota: "A", nome: "Excluir Maria" }])[0], /^apagar: use só "Apagar"/);
  assert.match(dec([{ rota: "A", nome: "  EXCLUIR  " }])[0], /^apagar: use só "Apagar"/);
  assert.match(dec([{ rota: "A", nome: "\u200B🗑\uFE0F Deletar…" }])[0], /^apagar: use só "Apagar"/);
  assert.match(dec([{ rota: "A", nome: "Apagar", icone: "a" }, { rota: "B", nome: "Salvar", icone: "a" }])[0], /^ícone a com ações diferentes/);
  assert.match(dec([{ rota: "A", nome: "Apagar", icone: "a" }, { rota: "B", nome: "Apagar", icone: "b" }])[0], /^apagar: a mesma ação com ícones diferentes/);
  assert.deepEqual(dec([{ rota: "A", nome: "Excluir conta" }], undefined, ["Excluir conta"]), []);
  assert.deepEqual(dec([null, 5, "x", { rota: "A" }]), []);
  assert.ok(dec([], {}).erro && dec("x").erro, "vocabulário vazio e lista de usos que não é lista voltam { erro }");
});

// ---------- acessibilidade 85: a chave do erro do servidor ----------
test("acessibilidade 85: chaveDoErro leva cada erro ao lugar certo e erro de código nunca vira 'sem internet'", () => {
  const { chaveDoErro, TECNICO } = modulo(notaA(85), "chaveDoErro, TECNICO");
  const casos = [[{ message: "Failed to fetch" }, "_sem_rede"], [{ message: "NetworkError when attempting to fetch resource." }, "_sem_rede"], [{ message: "Load failed" }, "_sem_rede"],
    [{ code: "23505", message: 'duplicate key value violates unique constraint "email_unico"' }, "email_unico"], [{ code: "23514", message: 'violates check constraint "plano_ok"' }, "plano_ok"],
    [{ code: "23503", message: 'violates foreign key constraint "cli_fk"' }, "cli_fk"], [{ code: "23505", message: "sem nome" }, undefined], [{ code: "23502", message: 'null value in column "nome" violates not-null' }, "nome"],
    [{ code: "weak_password" }, "weak_password"], [{ message: "TypeError: x is not a function" }, "_geral"], [{}, "_geral"], [null, "_geral"], [undefined, "_geral"], ["texto", "_geral"], [{ message: null }, "_geral"]];
  for (const [e, esperado] of casos) assert.equal(chaveDoErro(e), esperado, JSON.stringify(e));
  for (const t of ["duplicate", "duplicate key", "violates unique", "null value", "relation x", "PGRST", "JWT expired", "undefined", "Error: x"]) assert.ok(TECNICO.test(t), t);
  for (const t of ["Já existe uma conta com este e-mail.", "Escolha um plano válido.", "Terror de tela"]) assert.ok(!TECNICO.test(t), t);
});

// ---------- design 16, 66: endereço e foto só do próprio app ----------
test("design 16 e 66: o destino e a foto só valem do próprio app (tabela de casos com espaço Unicode, barra invertida, usuário e senha, esquema disfarçado)", () => {
  const D16 = modulo(notaD(16), "hrefDaBarra"), D66 = modulo(notaD(66), "hrefDaLinha, fotoDaLinha, iniciaisDe, textoDaLinha, EH_VALOR");
  const O = "https://app.exemplo.com.br";
  const hrefs = [["/agenda", "/agenda"], ["#/rota", "#/rota"], [O + "/x", O + "/x"], ["https://outro.com/x", "#/"], ["http://app.exemplo.com.br/x", "#/"], ["https://u:s@app.exemplo.com.br/x", "#/"], ["https://u@app.exemplo.com.br/x", "#/"],
    ["//evil.com", "#/"], ["/\\evil.com", "#/"], ["\\\\evil", "#/"], ["javascript:alert(1)", "#/"], ["JaVaScRiPt:1", "#/"], [" /x", "#/"], ["/a b", "#/"], ["/a\tb", "#/"], ["/a\u0085b", "#/"], ["/a\u00A0b".replace("\u00A0", "\u0080"), "#/"], ["data:text/html,x", "#/"], ["", "#/"], [null, "#/"], [undefined, "#/"], [5, "#/"], ["#", "#/"]];
  for (const [h, esperado] of hrefs) { assert.equal(D16.hrefDaBarra(h, O), esperado, "barra " + JSON.stringify(h)); if (h !== "#" || true) assert.equal(D66.hrefDaLinha(h, O), esperado, "linha " + JSON.stringify(h)); }
  const fotos = [["/f/a.png", true], [O + "/f.png", true], ["blob:" + O + "/id", true], ["data:image/png;base64,AAAA", true], ["data:image/jpeg;base64,AA==", true], ["data:image/svg+xml;base64,AAAA", false], ["data:text/html;base64,AAAA", false], ["blob:https://evil.com/id", false],
    ["https://evil.com/a.png", false], ["//evil.com/a.png", false], ["javascript:x", false], ["/a b.png", false], ["", false], [null, false], ["data:image/png;base64,AA AA", false], ["blob:" + O + "/a b", false]];
  for (const [f, ok] of fotos) assert.equal(D66.fotoDaLinha(f, O) !== "", ok, "foto " + JSON.stringify(f));
  assert.equal(D66.fotoDaLinha("/f.png", undefined) !== "", true);                       // sem origem (fora do navegador) o caminho do app ainda vale
  assert.equal(D66.fotoDaLinha("blob:null/x", undefined), "");
  const ini = [["Maria da Silva", "MS"], ["maria", "M"], ["  ana  maria  souza ", "AS"], ["", "?"], ["\u200B\u202E", "?"], ["---", "?"], ["(Zé)", "Z"], ["Éder Çelik", "ÉÇ"], ["日本 語", "日語"], [null, "?"], [5, "5"]];
  for (const [n, esperado] of ini) assert.equal(D66.iniciaisDe(n), esperado, JSON.stringify(n));
  assert.equal(D66.textoDaLinha("A\u202EB\u200B\u00A0 C\u0085D"), "AB C D");
  for (const [t, v] of [["R$ 1.234,56", true], ["12/12/2026", true], ["1.000", true], ["Pago", false], ["3 dias", false], ["", false], ["R$", false]]) assert.equal(D66.EH_VALOR.test(t), v, t);
});

// ---------- design 29: o dia do selo ----------
test("design 29: o começo do dia no fuso (virada de horário de verão, dia que não existiu, data que não existe, fuso desconhecido) e a soma de dias", () => {
  const { comecoDoDia, maisDias, fusoValido } = modulo(notaD(29), "comecoDoDia, maisDias, fusoValido");
  assert.equal(comecoDoDia("2026-11-20", "America/Sao_Paulo"), Date.UTC(2026, 10, 20, 3));
  assert.equal(comecoDoDia("2026-11-20"), Date.UTC(2026, 10, 20, 3), "sem fuso vale São Paulo");
  assert.equal(comecoDoDia("2026-11-20", "Nao/Existe"), Date.UTC(2026, 10, 20, 3), "fuso desconhecido vale São Paulo");
  assert.equal(comecoDoDia("2026-11-20", "UTC"), Date.UTC(2026, 10, 20));
  assert.equal(comecoDoDia("2026-11-20", "Asia/Tokyo"), Date.UTC(2026, 10, 19, 15));
  assert.equal(comecoDoDia("2018-11-04", "America/Sao_Paulo"), Date.UTC(2018, 10, 4, 3), "a meia-noite não existiu: o dia começa à 01:00");
  assert.equal(comecoDoDia("2011-12-30", "Pacific/Apia"), Date.UTC(2011, 11, 30, 10), "Samoa pulou o dia 30: vale o primeiro instante do dia 31");
  for (const ruim of ["2026-02-30", "2026-13-01", "lixo", "", null, undefined, 20261120, "2026-1-1", "2026-11-20T00:00"]) assert.ok(Number.isNaN(comecoDoDia(ruim)), String(ruim));
  assert.equal(fusoValido("Nao/Existe"), "America/Sao_Paulo");
  for (const [d, n, esperado] of [["2026-11-20", 14, "2026-12-04"], ["2026-12-25", 14, "2027-01-08"], ["2024-02-28", 1, "2024-02-29"], ["2026-02-28", 1, "2026-03-01"], ["2026-12-31", 1, "2027-01-01"], ["2026-03-01", -1, "2026-02-28"]]) assert.equal(maisDias(d, n), esperado, d);
});
