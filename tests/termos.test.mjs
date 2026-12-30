// 0.10.0 (docs/spec/0.10.0.md, CA-100-10 a CA-100-12): termos proibidos nos catálogos de texto e no HTML. A lista é dado (tests/apoio/termos-proibidos.json).
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdtempSync, writeFileSync, rmSync, cpSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { normalizar, conferirLista, acharTermos, formatarTermos, textosDoCatalogo, textosDoHtml, textosDoJson, listaDoApp, listaDoMolde, conferirApoio, varrerCatalogos } from "./apoio/termos.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const APOIO = path.join(RAIZ, "tests/apoio");
const ler = (p) => readFileSync(path.join(RAIZ, p), "utf8");
const IDIOMAS = path.join(RAIZ, "src/idiomas");
const molde = () => listaDoMolde(APOIO);   // só a lista do molde: as asserções de tamanho e de conteúdo valem para ela, não para o que o app acrescenta
const lista = () => listaDoApp(APOIO);     // molde + app: a varredura de verdade
const um = (termo, texto, extra = {}) => acharTermos([{ arquivo: "a.js", chave: "x.y", texto, idioma: "pt-BR", ...extra }], [{ proibido: termo, use: "viagem", motivo: "A palavra do produto.", ...(extra.termo || {}) }]);

test("CA-100-10: a lista do molde é pequena, neutra, bem formada e sem repetição; o exemplo do herdeiro também", () => {
  const termos = molde();
  assert.ok(termos.length >= 3 && termos.length <= 12, "lista pequena: " + termos.length);
  assert.deepEqual(conferirLista(termos), []);
  const exemplo = JSON.parse(readFileSync(path.join(APOIO, "termos-proibidos-do-app.exemplo.json"), "utf8")).termos;
  assert.deepEqual(conferirLista(exemplo), []);
  assert.ok(exemplo.some((t) => t.proibido === "corrida" && t.use === "viagem"), "o exemplo traz corrida -> viagem");
  assert.ok(!termos.some((t) => /corrida/.test(t.proibido)), "o molde não cita app: corrida só no exemplo");
});

test("CA-100-10: lista torta é acusada (sem use, motivo curto, repetido, use que traz outro proibido, vazia)", () => {
  assert.match(conferirLista([{ proibido: "a", motivo: "um dois três" }]).join(), /falta `use`/);
  assert.match(conferirLista([{ proibido: "a", use: "b", motivo: "curto" }]).join(), /3 palavras/);
  assert.match(conferirLista([{ proibido: "Ação", use: "b", motivo: "um dois três" }, { proibido: "acao", use: "b", motivo: "um dois três" }]).join(), /repetido/);
  assert.match(conferirLista([{ proibido: "a", use: "b c", motivo: "um dois três" }, { proibido: "c", use: "d", motivo: "um dois três" }]).join(), /traz o termo proibido "c"/);
  assert.match(conferirLista([]).join(), /vazia/);
  assert.match(conferirLista([{ proibido: "a", use: "b", motivo: "um dois três", exceto: "x" }]).join(), /exceto/);
});

test("CA-100-11: nenhum catálogo de src/idiomas/ (todas as chaves, plurais incluídos) nem o index.html e o 404.html traz termo proibido", () => {
  const termos = lista();
  const achados = varrerCatalogos(IDIOMAS, termos);
  const html = ["index.html", "404.html"].flatMap((f) => textosDoHtml(f, "pt-BR", ler(f)));
  assert.ok(html.length > 15, "leu os textos do HTML: " + html.length);
  const json = [...textosDoJson("novidades.json", "pt-BR", JSON.parse(ler("novidades.json"))), ...textosDoJson("manifest.webmanifest", "pt-BR", JSON.parse(ler("manifest.webmanifest")))];
  assert.ok(json.some((x) => x.arquivo === "novidades.json") && json.length > 5 && json.some((x) => x.arquivo === "manifest.webmanifest" && x.chave === "short_name"), "leu novidades e manifest: " + json.length);
  assert.equal(formatarTermos([...achados, ...acharTermos(html, termos), ...acharTermos(json, termos)]), "");
});

test("CA-100-12: palavra inteira, sem diferenciar maiúscula, acento nem espaço repetido", () => {
  assert.equal(um("corrida", "Nova corrida criada").length, 1);
  assert.equal(um("corrida", "NOVA CORRIDA.").length, 1, "maiúsculas");
  assert.equal(um("corrida", "a córrida chegou").length, 1, "acento a mais");
  assert.equal(um("corrída", "a corrida chegou").length, 1, "acento no termo");
  assert.equal(um("corrida", "(corrida)").length, 1, "pontuação ao redor");
  assert.equal(um("corrida", "incorrida").length, 0, "dentro de outra palavra: não");
  assert.equal(um("corrida", "corridas").length, 0, "plural é outra palavra (entra na lista se precisar)");
  assert.equal(um("corrida", "recorrida e corridao").length, 0);
  assert.equal(um("corrida", "Nova viagem criada").length, 0);
  assert.equal(um("clique aqui", "Clique   aqui\npara sair").length, 1, "termo de duas palavras, espaço e quebra de linha");
  assert.equal(um("corrida", "corrida", { termo: { exceto: ["x.y"] } }).length, 0, "exceto libera a chave");
  assert.equal(um("corrida", "corrida", { termo: { exceto: ["outra.chave"] } }).length, 1);
  assert.equal(um("corrida", "corrida", { idioma: "en", termo: { idiomas: ["pt-BR"] } }).length, 0, "termo só de um idioma");
  assert.equal(normalizar("  Ação   ÉPICA "), " acao epica ");
});

test("CA-100-12: a mensagem diz o termo, o arquivo, a chave e o que usar", () => {
  const msg = formatarTermos(um("corrida", "Nova corrida"));
  assert.equal(msg, 'termo proibido "corrida" em a.js, chave "x.y": use "viagem" (A palavra do produto.)');
});

test("CA-100-12: catálogo com o termo falha, em qualquer idioma da pasta e em chave de plural", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "molde-termos-"));
  try {
    cpSync(path.join(RAIZ, "src/idiomas"), dir, { recursive: true });
    const termos = molde();
    assert.deepEqual(varrerCatalogos(dir, termos), [], "a cópia limpa passa");
    const pt = readFileSync(path.join(dir, "pt-BR.js"), "utf8");
    writeFileSync(path.join(dir, "pt-BR.js"), pt.replace("\n});", ',\n  "teste.novo": "Clique aqui para deletar",\n  "teste.plural": { "one": "{n} deletado", "other": "{n} logar" }\n});'));
    assert.notEqual(pt, readFileSync(path.join(dir, "pt-BR.js"), "utf8"), "o defeito foi plantado");
    const msg = formatarTermos(varrerCatalogos(dir, termos));
    for (const esperado of ['"clique"', '"deletar"', '"deletado"', '"logar"', 'chave "teste.novo"', 'chave "teste.plural[one]"', 'chave "teste.plural[other]"', 'use "toque"', 'use "apagar"']) assert.ok(msg.includes(esperado), esperado + "\n" + msg);
    writeFileSync(path.join(dir, "pt-BR.js"), pt);
    const es = readFileSync(path.join(dir, "es.js"), "utf8");
    writeFileSync(path.join(dir, "es.js"), es.replace("\n});", ',\n  "teste.es": "Haga clique"\n});'));
    assert.match(formatarTermos(varrerCatalogos(dir, termos)), /es\.js.*chave "teste\.es".*use "toque"/s, "o catálogo es também é varrido");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("CA-100-12: HTML com o termo falha (texto, aria-label, title, placeholder, alt e descrição), com a linha; script, estilo e comentário não contam", () => {
  const html = '<p>ok</p>\n<button aria-label="Deletar tudo">x</button>\n<p>Clique aqui</p>\n<input placeholder="logar">\n<img alt="clicar" title="deletado">\n<meta name="description" content="Clique">\n<!-- clique -->\n<script>var clique = 1;</script><style>/* clique */</style>';
  const achados = acharTermos(textosDoHtml("p.html", "pt-BR", html), molde());
  assert.deepEqual(achados.map((a) => a.chave + ":" + a.termo).sort(), ["linha 2:deletar", "linha 3:clique", "linha 4:logar", "linha 5:clicar", "linha 5:deletado", "linha 6:clique"]);
});

test("CA-100-12: app herdeiro que acrescenta termos (termos-proibidos-do-app.json): os do molde seguem valendo e os dele passam a valer", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "molde-termos-app-"));
  try {
    cpSync(path.join(APOIO, "termos-proibidos.json"), path.join(dir, "termos-proibidos.json"));
    assert.equal(listaDoApp(dir).length, molde().length, "sem arquivo do app: só a lista do molde");
    cpSync(path.join(APOIO, "termos-proibidos-do-app.exemplo.json"), path.join(dir, "termos-proibidos-do-app.json"));
    const termos = listaDoApp(dir);
    assert.deepEqual(conferirLista(termos), []);
    assert.ok(termos.length > molde().length);
    const catalogo = { "viagem.nova": "Nova corrida", "viagem.ok": "Nova viagem", "viagem.velha": "Clique na incorrida", "nav.inicio": "O cliente aceita", "app.cliente": "O cliente chegou" };
    const msg = formatarTermos(acharTermos(textosDoCatalogo("pt-BR.js", "pt-BR", catalogo), termos));
    assert.match(msg, /"corrida" em pt-BR\.js, chave "viagem\.nova": use "viagem"/);
    assert.match(msg, /"clique" em pt-BR\.js, chave "viagem\.velha"/, "o termo do molde continua valendo");
    assert.match(msg, /"cliente" em pt-BR\.js, chave "app\.cliente"/);
    assert.ok(!msg.includes("viagem.ok") && !msg.includes("incorrida") && !msg.includes('"nav.inicio"'), msg);
    assert.equal(msg.split("\n").length, 3);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("CA-100-12: o doc diz como o app herdeiro acrescenta termos", () => {
  const d = ler("docs/IDIOMAS.md");
  for (const t of ["Termos proibidos", "termos-proibidos-do-app.json", "termos-proibidos-do-app.exemplo.json", "exceto", "palavra inteira"]) assert.ok(d.includes(t), "falta no docs/IDIOMAS.md: " + t);
});

test("CA-100-10: a configuração real está certa (nenhum arquivo de nome torto, idiomas e exceto existem) e a lista molde+app não se repete", () => {
  assert.deepEqual(conferirApoio(APOIO, IDIOMAS), []);
  assert.deepEqual(conferirLista(lista()), []);
});

test("CA-100-10: erro de configuração acusa e diz o arquivo: nome parecido, JSON inválido ou vazio, idioma que não existe, exceto de chave que não existe", () => {
  const dir = mkdtempSync(path.join(tmpdir(), "molde-termos-cfg-"));
  const termo = (extra) => ({ termos: [{ proibido: "corrida", use: "viagem", motivo: "A palavra do produto.", ...extra }] });
  const com = (nome, conteudo) => { writeFileSync(path.join(dir, nome), typeof conteudo === "string" ? conteudo : JSON.stringify(conteudo)); };
  const erros = () => conferirApoio(dir, IDIOMAS).join("\n");
  try {
    cpSync(path.join(APOIO, "termos-proibidos.json"), path.join(dir, "termos-proibidos.json"));
    assert.equal(erros(), "", "só o molde: sem erro");
    for (const nome of ["termo-proibidos-do-app.json", "termos-proibido-do-app.json", "termos-do-app.json", "Termos-Proibidos-do-App.json"]) {
      com(nome, termo({}));
      assert.match(erros(), new RegExp(nome.replace(/\./g, "\\.") + ".*nome fora do padrão"), nome);
      rmSync(path.join(dir, nome));
    }
    com("termos-proibidos-do-app.json", termo({ idiomas: ["pt-br", "pt-BR"] }));
    assert.match(erros(), /idioma "pt-br" não existe em src\/idiomas \(.*pt-BR/, "código de idioma que não existe");
    assert.ok(!erros().includes('"pt-BR" não existe'));
    com("termos-proibidos-do-app.json", termo({ exceto: ["nav.inicio", "app.nao-existe"] }));
    assert.match(erros(), /"app\.nao-existe" não existe em nenhum catálogo/);
    assert.ok(!erros().includes('"nav.inicio" não existe'));
    com("termos-proibidos-do-app.json", "{ \"termos\": [ ");
    assert.match(erros(), /^termos-proibidos-do-app\.json: JSON inválido/, "JSON inválido diz qual arquivo");
    assert.throws(() => listaDoApp(dir), /termos-proibidos-do-app\.json: JSON inválido/);
    com("termos-proibidos-do-app.json", "");
    assert.match(erros(), /^termos-proibidos-do-app\.json: JSON inválido/, "arquivo vazio");
    com("termos-proibidos-do-app.json", { termos: [] });
    assert.match(erros(), /^termos-proibidos-do-app\.json: a lista `termos` está vazia/);
    assert.throws(() => listaDoApp(dir), /termos-proibidos-do-app\.json: a lista `termos` está vazia/);
    com("termos-proibidos.json", "x");
    assert.throws(() => listaDoMolde(dir), /^Error: termos-proibidos\.json: JSON inválido/, "o do molde também diz qual");
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test("CA-100-12: exceto de uma chave de plural libera todas as formas dela (k libera k[one] e k[other]); exceto de uma forma libera só ela", () => {
  const cat = textosDoCatalogo("pt-BR.js", "pt-BR", { "viagem.n": { one: "{n} corrida", other: "{n} corrida" }, "viagem.outra": "corrida" });
  const termos = (exceto) => [{ proibido: "corrida", use: "viagem", motivo: "A palavra do produto.", exceto }];
  assert.deepEqual(acharTermos(cat, termos(["viagem.n"])).map((a) => a.chave), ["viagem.outra"], "a chave base libera as duas formas");
  assert.deepEqual(acharTermos(cat, termos(["viagem.n[one]"])).map((a) => a.chave), ["viagem.n[other]", "viagem.outra"], "uma forma libera só ela");
  assert.equal(acharTermos(cat, termos([])).length, 3);
});

test("CA-100-12: HTML: atributos em maiúscula, sem aspas, value, label e content do meta em qualquer ordem; JSON: novidades e manifest", () => {
  const html = '<p>ok</p>\n<A TITLE="Deletar">x</A>\n<input value=logar>\n<option label="clicar">x</option>\n<meta content="Clique aqui" name="description">\n<META PROPERTY="og:title" CONTENT=\'deletado\'>\n<meta name="theme-color" content="clique">\n<TITLE>Clicar</TITLE>\n<button title=\'clique\'>x</button>';
  const achados = acharTermos(textosDoHtml("p.html", "pt-BR", html), molde());
  assert.deepEqual(achados.map((a) => a.chave + ":" + a.termo).sort(), ["linha 2:deletar", "linha 3:logar", "linha 4:clicar", "linha 5:clique", "linha 6:deletado", "linha 8:clicar", "linha 9:clique"]);
  const nov = acharTermos(textosDoJson("novidades.json", "pt-BR", [{ versao: "1.0.0", linhas: ["Fica fácil", "Clique em salvar"] }, { versao: "clique", outro: "clique" }]), molde());
  assert.deepEqual(nov.map((a) => a.chave), ["[1].linhas[2]"], "só os campos de texto: o número da versão e outros campos não contam");
  const man = acharTermos(textosDoJson("manifest.webmanifest", "pt-BR", { name: "Deletar", short_name: "Logar", description: "Clique", lang: "clicar", shortcuts: [{ name: "Deletado", url: "./clique" }] }), molde());
  assert.deepEqual(man.map((a) => a.chave), ["name", "short_name", "description", "shortcuts[1].name"]);
});
