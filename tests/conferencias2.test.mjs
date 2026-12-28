// Conferências do repositório que rodam no `npm test`, leva 2 (regras 7, 9, 13, 15, 18, 20, 24 e 92 de testes do Repositório SoluFácil).
// Cada conferência roda no molde inteiro e também contra um exemplo com o defeito, para provar que pega.
// Os exemplos com defeito são montados em pedaços, para a conferência do próprio arquivo não acusá-los.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, existsSync, mkdtempSync, mkdirSync, writeFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { exigirConferencia } from "./apoio/contar-conferencias.mjs";
import { pulosSemPrazo, pular, quarentena } from "./apoio/pulos-com-prazo.mjs";
import { modulosSemTeste, conferirProjeto } from "./apoio/modulos-com-teste.mjs";
import { conferirAmbiente, conferirFuso, conferirIdioma, conferirNode, conferirFerramentas, nodeAceito } from "./apoio/ambiente-do-teste.mjs";
import { conferirCalendario, rodarNasDatasDeRisco, CALENDARIO_DE_RISCO, DIAS_QUE_NAO_EXISTEM } from "./apoio/calendario-de-risco.mjs";
import { igualNaTela, invisivelColadoNosTestes } from "./apoio/texto-da-tela.mjs";
import { conferirExemplos, lerDoDisco } from "./apoio/conferir-exemplos.mjs";
import { pesar, conferirPeso, resumoDoPeso } from "./apoio/peso-do-app.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const Datas = createRequire(import.meta.url)("../src/datas.js");
const PREPARO_CONFERENCIA = fileURLToPath(new URL("./apoio/preparo-conferencia.mjs", import.meta.url));
const listar = (pasta) => readdirSync(path.join(RAIZ, pasta), { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? (e.name === "node_modules" ? [] : listar(path.join(pasta, e.name))) : [path.join(pasta, e.name)]);
const arquivosJs = listar("tests").filter((f) => /\.m?js$/.test(f));
const comPasta = (fn) => { const d = mkdtempSync(path.join(tmpdir(), "molde-conf2-")); try { return fn(d); } finally { rmSync(d, { recursive: true, force: true }); } };
const escrever = (raiz, rel, conteudo) => { mkdirSync(path.dirname(path.join(raiz, rel)), { recursive: true }); writeFileSync(path.join(raiz, rel), conteudo); };

// Regra 7: teste sem conferência não vale.
test("regra 7: a suíte do molde roda com a contagem ligada (os testes de datas passam e cada um confere)", () => {
  const pacote = JSON.parse(readFileSync(path.join(RAIZ, "package.json"), "utf8"));
  assert.match(pacote.scripts.test, /--import \.\/tests\/apoio\/preparo\.mjs/);
  assert.match(readFileSync(path.join(RAIZ, "tests/apoio/preparo.mjs"), "utf8"), /import "\.\/preparo-conferencia\.mjs"/);
  const r = spawnSync(process.execPath, ["--import", PREPARO_CONFERENCIA, "--test", "tests/datas.test.mjs"], { cwd: RAIZ, encoding: "utf8", env: { ...process.env, NODE_TEST_CONTEXT: undefined } });
  assert.equal(r.status, 0, r.stdout.slice(-1500));
});

test("regra 7: o caso sem nenhum assert falha com o nome; o que confere passa", async () => {
  // O erro é lido antes de qualquer assert deste caso, para a contagem do próprio caso não contar pelo exemplo.
  const erroDe = async (p) => { try { await p; } catch (e) { return String(e.message); } return "passou"; };
  const sem1 = await erroDe(exigirConferencia(() => { 1 + 1; })());
  const sem2 = await erroDe(exigirConferencia(async () => { await Promise.resolve(); })());
  assert.match(sem1, /o teste não conferiu nada/);
  assert.match(sem2, /o teste não conferiu nada/);
  await exigirConferencia((t) => { t.assert.ok(true); })({ assert: { ok: () => true } });
  comPasta((d) => {
    const exemplo = (corpo) => {
      escrever(d, "caixa.test.mjs", 'import { test } from "node:test";\nimport assert from "node:assert/strict";\nconst soma = (a, b) => a + b;\n' + corpo);
      return spawnSync(process.execPath, ["--import", PREPARO_CONFERENCIA, "--test", "caixa.test.mjs"], { cwd: d, encoding: "utf8", env: { ...process.env, NODE_TEST_CONTEXT: undefined } });
    };
    const sem = exemplo('test("a soma roda", () => { soma(1, 2); });\n');
    assert.equal(sem.status, 1);
    assert.match(sem.stdout, /not ok 1 - a soma roda[\s\S]*o teste não conferiu nada/);
    const com = exemplo('test("a soma soma", () => { assert.equal(soma(1, 2), 3); });\n');
    assert.equal(com.status, 0, com.stdout);
    // subteste sem assert, (t, done) sem assert e assert pelo createRequire
    const sub = exemplo('test("pai", async (t) => { assert.ok(true); await t.test("filho vazio", () => { soma(1, 2); }); });\n');
    assert.equal(sub.status, 1);
    assert.match(sub.stdout, /not ok 1 - filho vazio[\s\S]*o teste não conferiu nada/);
    const feito = exemplo('test("cb", (t, done) => { soma(1, 2); done(); });\n');
    assert.match(feito.stdout, /not ok 1 - cb[\s\S]*o teste não conferiu nada/);
    assert.equal(exemplo('test("cb", (t, done) => { assert.equal(soma(1, 2), 3); done(); });\n').status, 0);
    const req = exemplo('import { createRequire } from "node:module";\ntest("req", () => { createRequire(import.meta.url)("node:assert").equal(soma(1, 2), 3); });\n');
    assert.equal(req.status, 0, req.stdout);
    // test.mock, describe, before e skip continuam valendo no test embrulhado
    const props = exemplo('import { describe, it } from "node:test";\ntest("props", () => { const f = test.mock.fn(() => 1); f(); assert.equal(f.mock.callCount(), 1); assert.equal(typeof test.describe + typeof test.before + typeof test.afterEach, "functionfunctionfunction"); });\ndescribe("g", () => { it("i", () => assert.ok(1)); });\ntest.skip("p", () => {});\n');
    assert.equal(props.status, 0, props.stdout);
    // assert.ok sem mensagem mostra a expressão do teste, não a do embrulho
    const ok = exemplo('test("ok", () => { const v = 2; assert.ok(v === 1); });\n');
    assert.match(ok.stdout, /assert\.ok\(v === 1\)/);
    assert.doesNotMatch(ok.stdout, /fn\.apply/);
  });
});

// Regra 9: nada fica pulado sem motivo, dono e prazo.
test("regra 9: nenhum teste do molde está pulado sem motivo, dono e prazo, ou com prazo vencido", () => {
  const achados = arquivosJs.filter((f) => /\.(test|e2e)\.mjs$/.test(f)).flatMap((f) => pulosSemPrazo(readFileSync(path.join(RAIZ, f), "utf8"), f));
  assert.deepEqual(achados.map((a) => `${a.arquivo}:${a.linha} ${a.motivo}`), []);
});

test("regra 9: a conferência acusa pulo sem prazo, vencido e longo demais; o certo passa", () => {
  const hoje = "2026-12-01";
  const pulo = (opcoes) => 'test("x", { sk' + "ip: " + opcoes + " }, () => {});\n";
  const quar = 'test("x", ' + "quarentena" + '("instável", { dono: "Ernani", ate: "' + "ATE" + '" }), () => {});\n';
  assert.equal(pulosSemPrazo(pulo("true"), "a", { hoje }).length, 1, "pulo seco");
  assert.equal(pulosSemPrazo('test.to' + 'do("x");\n', "a", { hoje }).length, 1, "todo seco");
  assert.equal(pulosSemPrazo(pulo('pular("motivo", { dono: "Ernani", ate: "2026-12-15" })'), "a", { hoje }).length, 0);
  assert.equal(pulosSemPrazo(pulo('pular("motivo", { dono: "Ernani", ate: "2026-11-30" })'), "a", { hoje }).length, 1, "vencido");
  assert.equal(pulosSemPrazo(pulo('pular("motivo", { dono: "Ernani", ate: "2027-03-01" })'), "a", { hoje }).length, 1, "mais de 60 dias");
  assert.equal(pulosSemPrazo(quar.replace("ATE", "2026-12-10"), "a", { hoje }).length, 0);
  assert.equal(pulosSemPrazo(quar.replace("ATE", "2026-11-01"), "a", { hoje }).length, 1, "quarentena vencida");
  assert.equal(pulosSemPrazo("// test.sk" + "ip('comentado')\n", "a", { hoje }).length, 0);
});

test("regra 9: a conferência pega o pulo eterno disfarçado (shorthand, chave com aspas, colchete, quebra de linha, // em texto) e o prazo falso", () => {
  const hoje = "2026-12-01", sk = "sk" + "ip", td = "to" + "do";
  const acusa = (fonte, n = 1) => assert.equal(pulosSemPrazo(fonte, "a", { hoje }).length, n, fonte);
  const prazoOk = 'pular("m", { dono: "E", ate: "2026-12-15" })';
  acusa(`const ${sk} = true;\ntest("x", { ${sk} }, () => {});`);
  acusa(`test("x", {"${sk}": true}, () => {});`);
  acusa(`test["${sk}"]("x", () => {});`);
  acusa(`test.${sk}\n("x", () => {});`);
  acusa(`const u = "http://x"; test.${sk}("y", () => {});`);
  acusa(`test("x", { ${sk}: true /* ${prazoOk} */ }, () => {});`);
  acusa(`test("x", { ${sk}: true }, () => {}); const s = '${prazoOk}';`);
  acusa(`test("x", { ${sk}: "(dono: E, até 2026-12-15)" }, () => {});`);
  acusa(`test("x", { ${sk}: pular("m", { dono: "E", ate: "2026-12-32" }) }, () => {});`);
  acusa(`test("x", { ${td}: true }, () => {});`);
  // o certo passa, até com // e quebra de linha dentro do trecho
  acusa(`test("x", {\n  ${sk}: pular("http://m", { dono: "E",\n ate: "2026-12-15" }),\n}, () => {});`, 0);
  acusa(`test.${sk}("x", () => {}); // ${prazoOk}`);
  acusa(`const t = 'test.${sk}(x)'; // ${sk}: true`, 0);
});

test("regra 9: o pulo vencido volta a rodar e a quarentena vira todo até a data", () => {
  const marcar = quarentena;
  assert.equal(pular("motivo", { dono: "Ernani", ate: "2026-12-15", hoje: "2026-12-01" }), "motivo (dono: Ernani, até 2026-12-15)");
  assert.equal(pular("motivo", { dono: "Ernani", ate: "2026-11-30", hoje: "2026-12-01" }), false);
  assert.deepEqual(marcar("instável", { dono: "Ernani", ate: "2026-12-10", hoje: "2026-12-01" }), { ["to" + "do"]: "quarentena: instável (dono: Ernani, até 2026-12-10)" });
  assert.throws(() => pular("", { dono: "Ernani", ate: "2026-12-15" }), /sem motivo/);
  assert.throws(() => pular("x", { ate: "2026-12-15" }), /sem dono/);
  assert.throws(() => pular("x", { dono: "Ernani", ate: "15/12/2026" }), /sem prazo/);
});

// Regra 13: cada módulo de src tem teste.
test("regra 13: todo módulo de src/ tem teste (ou exceção com motivo em tests/sem-teste.json)", () => {
  assert.deepEqual(conferirProjeto(RAIZ), []);
});

test("regra 13: a conferência acusa módulo sem teste, exceção sem arquivo, exceção sobrando e exceção para módulo que sumiu", () => {
  const testes = [{ texto: 'import "../src/a.js";' }];
  const achar = (modulos, excecoes = {}, existe = () => true) => modulosSemTeste({ modulos, testes, excecoes, existe });
  assert.deepEqual(achar(["a.js"]), []);
  assert.equal(achar(["a.js", "b.js"]).length, 1, "b.js sem teste");
  assert.match(achar(["b.js"])[0].motivo, /nenhum teste importa/);
  assert.match(achar(["b.js"], { "src/b.js": "não precisa" })[0].motivo, /sem o arquivo de teste que cobre/);
  assert.deepEqual(achar(["b.js"], { "src/b.js": "coberto por tests/e2e/telas.e2e.mjs" }), []);
  assert.match(achar(["b.js"], { "src/b.js": "coberto por tests/e2e/telas.e2e.mjs" }, () => false)[0].motivo, /que não existe/);
  assert.match(achar(["a.js"], { "src/a.js": "coberto por tests/e2e/telas.e2e.mjs" })[0].motivo, /exceção sobrando/);
  assert.match(achar(["a.js"], { "src/velho.js": "coberto por tests/e2e/telas.e2e.mjs" })[0].motivo, /o módulo não existe mais/);
});

test("regra 13: menção em comentário ou em texto solto não é teste; import, require, import(), new URL e leitura do arquivo são; exceção só com teste real fora de tests/apoio", () => {
  const acha = (texto) => modulosSemTeste({ modulos: ["novo.js"], testes: [{ texto }] }).length === 0;
  for (const texto of ['// testar "src/novo.js" um dia', '/* import "../src/novo.js" */', 'const LISTA = ["src/novo.js"];', 'assert.ok(ok, "faltou src/novo.js");']) assert.equal(acha(texto), false, texto);
  for (const texto of ['import "../src/novo.js";', 'import x from "../src/novo.js";', 'const x = require("../src/novo.js");', 'const m = await import("../src/novo.js");', 'new URL("../src/novo.js", import.meta.url)', 'readFileSync(path.join(RAIZ, "src/novo.js"), "utf8")', 'ler("src/novo.js")']) assert.equal(acha(texto), true, texto);
  const ex = (motivo) => modulosSemTeste({ modulos: ["novo.js"], testes: [], excecoes: { "src/novo.js": motivo } })[0]?.motivo;
  assert.match(ex("nada, ver tests/apoio/preparo.mjs"), /sem o arquivo de teste/);
  assert.match(ex("ver tests/leia-me.md"), /sem o arquivo de teste/);
  assert.equal(ex("coberto por tests/e2e/pecas.e2e.mjs"), undefined);
});

// Regra 15: o ambiente do teste é conferido no começo.
test("regra 15: o ambiente desta execução (Node, fuso, idioma, ferramentas) está como o molde combina", () => {
  assert.deepEqual(conferirAmbiente({ raiz: RAIZ }), []);
  assert.equal(process.env.TZ, "America/Sao_Paulo");
  assert.equal(new Date(2026, 0, 15).getTimezoneOffset(), 180);
});

test("regra 15: a conferência acusa Node errado, fuso com erro de grafia, Node sem idiomas e ferramenta sem versão exata", () => {
  assert.deepEqual([nodeAceito("22", "22.4.0"), nodeAceito("22.x", "22.4.0"), nodeAceito("^22", "22.4.0"), nodeAceito(">=22", "24.0.0"), nodeAceito("20.x", "22.4.0"), nodeAceito("lts/*", "22.4.0")], [true, true, true, true, false, null]);
  comPasta((d) => {
    escrever(d, "package.json", JSON.stringify({ engines: { node: "20.x" } }));
    assert.deepEqual(conferirNode(d, "22.23.5"), ["Node 22.23.5 rodando, o projeto pede 20.x"]);
    escrever(d, "package.json", JSON.stringify({}));
    assert.match(conferirNode(d)[0], /versão do Node não declarada/);
    escrever(d, "package.json", JSON.stringify({ devDependencies: { playwright: "^1.0.0" } }));
    assert.match(conferirFerramentas(d)[1], /playwright pede "\^1\.0\.0": use a versão exata/);
    // Ferramenta ainda não instalada (o CI roda npm test antes do npm install) não é versão errada; instalada com outra versão é.
    escrever(d, "package.json", JSON.stringify({ devDependencies: { playwright: "1.0.0" } }));
    escrever(d, "package-lock.json", JSON.stringify({ packages: { "node_modules/playwright": { version: "1.0.0" } } }));
    assert.deepEqual(conferirFerramentas(d), []);
    escrever(d, "node_modules/playwright/package.json", JSON.stringify({ version: "1.0.1" }));
    assert.match(conferirFerramentas(d)[0], /playwright: instalado 1\.0\.1, pedido 1\.0\.0/);
  });
  const fuso = (tz) => spawnSync(process.execPath, ["--input-type=module", "-e",
    `import { conferirFuso } from ${JSON.stringify(new URL("./apoio/ambiente-do-teste.mjs", import.meta.url).href)}; console.log(JSON.stringify(conferirFuso()));`],
    { encoding: "utf8", env: { ...process.env, TZ: tz } });
  assert.deepEqual(JSON.parse(fuso("America/Sao_Paulo").stdout), []);
  assert.match(JSON.parse(fuso("America/Sao_Paul").stdout)[0], /não foi aplicado/);
  assert.match(conferirFuso({ env: {} })[0], /TZ não definido/);
  const intlPobre = {
    NumberFormat: Object.assign(function () { return { format: () => "R$1,234.50" }; }, { supportedLocalesOf: () => [] }),
    DateTimeFormat: function () { return { format: () => "January" }; },
  };
  assert.equal(conferirIdioma({ intl: intlPobre }).length, 3);
});

// Regra 18: o calendário de datas de risco.
test("regra 18: o calendário de risco se confere sozinho e as datas do molde (src/datas.js) passam em todas as pontas", async () => {
  assert.deepEqual(conferirCalendario(), []);
  const falhas = await rodarNasDatasDeRisco(({ dia, hora, quando }) => {
    assert.equal(Datas.hojeLocal(quando), dia);
    assert.equal(Datas.agoraLocalISO(quando).slice(0, 16), dia + "T" + hora, "a hora local sai sem virar o dia");
  }, { calendario: CALENDARIO_DE_RISCO.filter((c) => c.tipo !== "horário de verão") });
  assert.deepEqual(falhas, []);
});

test("regra 18: a conferência acusa data que não existe, repetida, sem motivo, tipo que falta e conta que erra no fim do mês", async () => {
  const base = CALENDARIO_DE_RISCO;
  assert.match(conferirCalendario({ calendario: [...base, { dia: "2027-02-29", tipo: "bissexto", porque: "não existe em 2027" }] })[0], /esta data não existe/);
  assert.match(conferirCalendario({ calendario: [...base, base[0]] })[0], /está repetida/);
  assert.match(conferirCalendario({ calendario: [...base, { dia: "2030-01-01", tipo: "virada do ano", porque: "" }] })[0], /falta escrever o motivo/);
  assert.match(conferirCalendario({ calendario: base.filter((c) => c.tipo !== "fim de mês") })[0], /falta data de risco do tipo "fim de mês"/);
  assert.match(conferirCalendario({ naoExistem: [...DIAS_QUE_NAO_EXISTEM, "2026-03-31"] })[0], /está em "não existem", mas existe/);
  const somaUmMesErrada = ({ quando }) => { const r = new Date(quando); r.setMonth(r.getMonth() + 1); assert.equal(r.getMonth(), (quando.getMonth() + 1) % 12); };
  const falhas = await rodarNasDatasDeRisco(somaUmMesErrada);
  assert.ok(falhas.some((f) => f.startsWith("2026-01-31 00:00")), falhas.slice(0, 2).join("\n"));
  assert.ok(!falhas.some((f) => f.startsWith("2026-12-31")), "31 de dezembro mais um mês cai em janeiro e está certo");
});

// Regra 20: texto do Intl sem espaço invisível.
test("regra 20: nenhum teste do molde tem espaço ou caractere invisível colado no texto", () => {
  const arquivos = arquivosJs.map((c) => ({ caminho: c, texto: readFileSync(path.join(RAIZ, c), "utf8") }));
  assert.deepEqual(invisivelColadoNosTestes(arquivos), []);
});

test("regra 20: a conferência acusa o invisível colado, e igualNaTela ignora o espaço do Intl mas não o espaço que falta", () => {
  const colado = (c) => [{ caminho: "x.test.mjs", texto: 'assert.equal(v, "R$' + c + '1,00");\n' }];
  for (const c of ["\u00A0", "\u202F", "\u200B", "\u3164", "\u2800", "\uFEFF", "\u2028", "\u2029", "\uFE0F", "\u180B"]) assert.equal(invisivelColadoNosTestes(colado(c)).length, 1, c.codePointAt(0).toString(16));
  assert.equal(invisivelColadoNosTestes(colado(" ")).length, 0, "espaço comum passa");
  assert.equal(invisivelColadoNosTestes([{ caminho: "x.js", texto: colado("\u00A0")[0].texto }]).length, 0, "só arquivo de teste");
  const real = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(1234.5);
  assert.equal(igualNaTela(real, "R$ 1.234,50"), true);
  assert.equal(igualNaTela("1\u202F234", "1 234"), true);
  assert.throws(() => igualNaTela("R$1.234,50", "R$ 1.234,50"), /\[U\+0020\]|diferente na tela/);
  assert.throws(() => igualNaTela("R$\u200B1.234,50", "R$ 1.234,50"), /\[U\+200B\]/);
});

// Regra 24: arquivos de exemplo com motivo. O molde não tem tests/fixtures: a conferência passa vazia.
test("regra 24: a pasta de exemplos do molde (se existir) tem motivo para cada arquivo; sem a pasta, passa vazia", () => {
  const pasta = path.join(RAIZ, "tests", "fixtures");
  const dados = existsSync(pasta) ? lerDoDisco(pasta, path.join(RAIZ, "tests")) : { arquivos: [], leiame: "", testes: [] };
  assert.deepEqual(conferirExemplos(dados), []);
});

test("regra 24: a conferência acusa arquivo sem motivo, motivo vago, ninguém usa, linha de arquivo que não existe, igual e grande", () => {
  const arq = (caminho, texto = "a") => ({ caminho, bytes: Buffer.from(texto) });
  const testes = [{ caminho: "t.test.mjs", texto: 'ler("clientes.csv"); ler("pasta-a");' }];
  const achar = (arquivos, leiame) => conferirExemplos({ arquivos, leiame, testes, maxBytes: 100 });
  const motivo = "- `clientes.csv`: planilha do Excel do Windows, para o importador\n";
  assert.deepEqual(achar([arq("clientes.csv"), arq("LEIAME.md")], motivo), []);
  assert.match(achar([arq("clientes.csv"), arq("sobra.json", "b")], motivo)[0], /sobra\.json: sem motivo no LEIAME/);
  assert.match(achar([arq("clientes.csv")], "- `clientes.csv`: teste\n")[0], /motivo vago/);
  assert.match(achar([arq("novo.json", "b")], "- `novo.json`: arquivo que ninguém usa mais, de outra época\n")[0], /nenhum teste cita "novo\.json"/);
  assert.match(achar([arq("clientes.csv")], motivo + "- `fantasma.csv`: arquivo que sumiu e ficou no LEIAME\n")[0], /fantasma\.csv, que não existe/);
  assert.match(achar([arq("clientes.csv"), arq("pasta-a/clientes.csv")], motivo + "- `pasta-a/`: cópia usada pela segunda conferência do importador\n")[0], /igual a clientes\.csv/);
  assert.match(achar([arq("clientes.csv", "x".repeat(200))], motivo)[0], /acima de 0 kB|escreva "grande: por quê"/);
  assert.deepEqual(achar([arq("clientes.csv", "x".repeat(200))], "- `clientes.csv`: grande: planilha real de 200 bytes para o importador\n"), []);
});

// Regra 92: teto de peso do app (o que o celular baixa).
// O molde pesa hoje 154,6 KB no CASCO e 98,8 KB na página inicial (gzip nos textos). Teto folgado, escrito aqui: um app
// novo que passar disso mostra o que engordou, e subir o número é decisão do Ernani, não do construtor.
// Teto da página inicial: 130 KB na leva 2, 132 e 133 KB nas correções dos ataques das levas 4 e 5, 140 KB na 0.6.0 (decisão do Ernani de 24/12/2026: blocos, cartão de horário, aviso perto e barras soltas) 150 KB na 0.7.0 (decisão do Ernani de 25/12/2026: backup com senha) e 156 KB na 0.9.1 (decisão delegada pelo Ernani em 25/12/2026: correções das peças da 0.9.0; ver CHANGELOG).
const TETO_DO_MOLDE = { casco: 216 * 1024, paginaInicial: 168 * 1024, texto: 30 * 1024, binario: 60 * 1024 };

test("regra 92: o molde está abaixo do teto de peso (CASCO e página inicial)", () => {
  const medida = pesar(RAIZ);
  assert.deepEqual(conferirPeso(medida, TETO_DO_MOLDE), []);
  assert.match(resumoDoPeso(medida), /^CASCO: \d+,\d KB em \d+ arquivos .*Página inicial: \d+,\d KB/);
});

test("regra 92: a conferência acusa CASCO pesado, página inicial pesada, texto grande, imagem grande e arquivo pedido que falta", () => {
  const ruido = (n) => { const b = Buffer.alloc(n); let x = 7; for (let i = 0; i < n; i++) { x = (Math.imul(x, 1103515245) + 12345) >>> 0; b[i] = x >>> 24; } return b; };
  const app = (d, { casco, html = "<!doctype html><html><body></body></html>", arquivos = {} }) => {
    escrever(d, "sw.js", "const CASCO = [" + casco.map((c) => JSON.stringify(c)).join(", ") + "];\n");
    escrever(d, "index.html", html);
    for (const [rel, conteudo] of Object.entries(arquivos)) escrever(d, rel, conteudo);
    return pesar(d);
  };
  const teto = { casco: 20 * 1024, paginaInicial: 8 * 1024, texto: 6 * 1024, binario: 12 * 1024 };
  comPasta((d) => assert.deepEqual(conferirPeso(app(d, { casco: ["./", "a.js"], arquivos: { "a.js": ruido(1024).toString("base64") } }), teto), []));
  comPasta((d) => assert.match(conferirPeso(app(d, { casco: ["./", "a.bin.png", "b.bin.png"], arquivos: { "a.bin.png": ruido(11 * 1024), "b.bin.png": ruido(11 * 1024) } }), teto)[0], /o CASCO baixa 2\d,\d KB, e o teto é 20,0 KB/));
  comPasta((d) => assert.match(conferirPeso(app(d, { casco: ["./"], html: '<script src="g.js"></script>', arquivos: { "g.js": ruido(9 * 1024).toString("base64") } }), teto).join("\n"), /a página inicial baixa .* o teto é 8,0 KB/));
  comPasta((d) => assert.match(conferirPeso(app(d, { casco: ["./", "t.js"], arquivos: { "t.js": ruido(7 * 1024).toString("base64") } }), teto).join("\n"), /t\.js tem .* comprimido, e o teto por arquivo de texto é 6,0 KB/));
  comPasta((d) => assert.match(conferirPeso(app(d, { casco: ["./", "f.png"], arquivos: { "f.png": ruido(13 * 1024) } }), teto).join("\n"), /f\.png tem .*, e o teto por imagem ou fonte é 12,0 KB/));
  comPasta((d) => assert.deepEqual(conferirPeso(app(d, { casco: ["./", "some.js"] }), teto), ['"some.js" é pedido e não existe']));
});

test("regra 92: CASCO que não dá para ler (let sem lista, spread, concat, crase, nome, vazio) é acusado, nunca medido como 0 KB", () => {
  const sw = (corpo) => comPasta((d) => { escrever(d, "sw.js", corpo); escrever(d, "index.html", "<html></html>"); return conferirPeso(pesar(d)); });
  for (const corpo of ['let CASCO;\n', 'const CASCO = [...BASE, "a.js"];\n', 'const CASCO = ["a.js"].concat(MAIS);\n', 'const CASCO = [`a${1}.js`];\n', 'const CASCO = [ARQ, "a.js"];\n', 'const CASCO = [];\n', 'const CASCO = ["a.js"]\n  .concat(["b.js"]);\n']) {
    assert.match(sw(corpo).join("\n"), /não consegui ler o CASCO/, corpo);
  }
  assert.deepEqual(sw('var CASCO = ["./", \'a]b.js\']; // [x]\n').filter((x) => /CASCO/.test(x)), []);
});

