// Leva 6 do molde 0.5.0 (segurança), parte 2: erro sem detalhe interno (12), planilha sem fórmula escondida (42) e link só https (90).
// Casos do Repositório SoluFácil (tests/referencia7b.test.mjs e referencia9.test.mjs), adaptados. Os módulos de 42 e 90 são as notas em tests/apoio/seguranca/ (o app que exporta planilha
// ou aceita link digitado as copia para src/); a de 12 já vive no molde (src/erro.js e src/armazenamento.js), e aqui se confere que ela cumpre a regra.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nota, semSufixo } from "./apoio/carregar-nota.mjs";
import { hostil, ms1 } from "./apoio/valores-hostis.mjs";
import { pararRelogio } from "./apoio/relogio.mjs";
import { semComentarios } from "./apoio/sem-comentarios.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => readFileSync(path.join(RAIZ, p), "utf8");
const U = (...c) => String.fromCodePoint(...c);
const require = createRequire(import.meta.url);

// ---------- Segurança 12: erro sem detalhe interno e registro sem dado pessoal ----------
const CPF = "123.456.789-09", EMAIL = "ana.souza@exemplo.com";
const Erro = require("../src/erro.js");
const Armazenamento = require("../src/armazenamento.js");

test("12: o erro do navegador (com e-mail, CPF ou nome na mensagem) nunca chega à tela: a frase é a do catálogo", () => {
  for (const msg of ["Key (cpf)=(" + CPF + ") already exists", 'invalid input syntax for type uuid: "' + EMAIL + '"', "falhou em /app/functions/salvar/index.ts:12 para Ana Souza", "UnknownError: Internal error opening backing store"]) {
    const e = Armazenamento.traduzir(new Error(msg));
    assert.match(e.message, /Nada foi alterado/);
    for (const proibido of [CPF, EMAIL, "Ana", "/app/", "UnknownError", "backing store", "uuid"]) assert.ok(!e.message.includes(proibido), "vazou para a tela: " + proibido + " em " + e.message);
  }
  assert.equal(Armazenamento.traduzir(undefined).message, Armazenamento.traduzir(new Error("x")).message, "sem erro ou com erro, a mesma frase");
  for (const [erro, esperado] of [[{ code: "23505", message: "dup " + CPF }, /já existe|cadastro/i], [{ status: 403, message: "permission denied for table tutores" }, /permissão/]]) {
    const f = Erro.fraseDoErro(erro), t = f.o_que + " " + f.fazer;
    assert.match(t, esperado); assert.ok(!t.includes(CPF) && !t.includes("tutores"), t);
  }
});

test("12: o registro de erro tira chave, Bearer, credencial em endereço de qualquer protocolo, e-mail (também %40 e com acento), CPF e telefone", () => {
  const VAZA = [["Invalid API key: sb_" + "secret_AbCdEfGhIjKlMnOpQr", "AbCdEf"], ["Authorization: Bearer abcDEF123token", "abcDEF123"], ["Basic dXNlcjpwYXNz falhou", "dXNlcjpwYXNz"], ["falha ftp://u:pw@host/a", "pw@host"],
    ["postgres://user:senha@db.exemplo.com:5432/app", "senha"], ["ana%40exemplo.com falhou", "ana"], [U(0x6a, 0x6f, 0xe3, 0x6f) + ".silva@exemplo.com.br inválido", "silva"], ["token sk_" + "live_abc123 vazou", "abc123"],
    ["chave eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiIxMjM0NTYifQ.abc", "eyJ"], ["cpf 123.456.789-09", "123"], ["tel 11 91234-5678", "91234"], ["gh gh" + "p_abcdefghijklmnop", "abcdef"], ["senha=abc123&x=1", "abc123"]];
  for (const [texto, proibido] of VAZA) { const r = Erro.limparTexto(texto, 2000); assert.ok(!r.includes(proibido), JSON.stringify(texto) + " deixou " + proibido + " em " + JSON.stringify(r)); }
});

test("12: o registro de erro tira cada prefixo de chave conhecido, a credencial em TODOS os endereços e o valor de client_secret, pwd e secret_key", () => {
  const J = (...p) => p.join("");
  const VAZA = [[J("rk_", "live_Ab1Cd2"), "Ab1Cd2"], [J("gh", "o_Ab1Cd2Ef3"), "Ab1Cd2"], [J("gh", "s_Ab1Cd2Ef3"), "Ab1Cd2"], [J("gh", "u_Ab1Cd2Ef3"), "Ab1Cd2"], [J("github_", "pat_Ab1Cd2Ef3"), "Ab1Cd2"], [J("xo", "xb-123-456-abc"), "123-456"], [J("xo", "xp-123-456-abc"), "123-456"],
    [J("pk_", "live_Ab1Cd2Ef3"), "Ab1Cd2"], [J("gl", "pat-Ab1Cd2Ef3Gh4"), "Ab1Cd2"], [J("AK", "IAABCDEFGHIJKLMNOP"), "ABCDEFGH"], [J("sk-", "ant-api03-Ab1Cd2Ef3"), "Ab1Cd2"], [J("sk-", "proj-abc123DEF456"), "abc123"], [J("wh", "sec_Ab1Cd2Ef3Gh4"), "Ab1Cd2"],
    ["client_secret=segredo1", "segredo1"], ["pwd=segredo1&x=1", "segredo1"], [J('{"secret_', 'key":"segredo1"}'), "segredo1"], [J('"private_', 'key": "segredo1"'), "segredo1"], ["access_key=segredo1", "segredo1"],
    [J("postgres", "://a:um1@h/x e postgres", "://b:dois2@h/y e ftp://c:tres3@h/z"), "dois2"], [J("postgres", "://a:um1@h/x e postgres", "://b:dois2@h/y e ftp://c:tres3@h/z"), "tres3"]];
  for (const [texto, proibido] of VAZA) { const r = Erro.limparTexto(texto, 2000); assert.ok(!r.includes(proibido), JSON.stringify(texto) + " deixou " + proibido + " em " + JSON.stringify(r)); }
  assert.equal(Erro.limparTexto("falhou em pk_usuarios(app.js:3:1) e at pk_index (app.js:3:1)", 2000), "falhou em [token](app.js:3:1) e at [token] (app.js:3:1)", "o nome com prefixo para onde acaba, o endereço do arquivo fica");
});

test("12: o segredo na borda de um texto enorme que encolhe é limpo inteiro (nada de CPF, e-mail ou senha de endereço partidos) e 200.000 letras seguidas limpam em menos de 1,5 s", () => {
  const enc = "Bearer " + "a".repeat(15900) + " ";   // vira "[token] ": o texto encolhe e o que era a borda de 16.000 letras passa para o começo
  for (const [segredo, ficou] of [["123.456.789-09", "123.456"], ["ana.souza@exemplo.com", "ana.souza@exemp"], ["post" + "gres://ana:segredo1@db.com", "ana:segredo"]]) {
    const r = Erro.limparTexto(enc + " ".repeat(16000 - enc.length - 7) + segredo, 2000);
    assert.ok(!r.includes(ficou) && !r.includes("segredo1"), segredo + " ficou partido: " + JSON.stringify(r.slice(-40)));
  }
  for (const [nome, t] of [["a", "a".repeat(200000)], ["1", "1".repeat(200000)], ["a.", "a.".repeat(100000)], ["a@a-", "a@" + "a-".repeat(100000)], ["http://", "http://".repeat(30000)], ["barras", "\\".repeat(200000)], ["0-", "0-".repeat(100000)], ["token", "token".repeat(40000)], ["ã", "ã".repeat(200000)]]) assert.ok(ms1(() => Erro.limparTexto(t, 2000)) < 1500, "limparTexto trava com " + nome);
});

test("12: o registro enviado leva só código, tela, versão, tipo e pilha limpa, e a falha do envio nunca derruba a resposta", async (ctx) => {
  pararRelogio(ctx, "2026-12-22 10:00", { apis: ["setTimeout"] });   // o registro guarda o erro por 60 s (setTimeout): o relógio parado não deixa o teste esperar
  const log = [];
  const erro = Object.assign(new Error("duplicate key Key (cpf)=(" + CPF + ") " + EMAIL), { name: "PostgresError", stack: "PostgresError: duplicate key Key (cpf)=(" + CPF + ") " + EMAIL + "\n    at salvar (https://app.exemplo.com/assets/app.js?usuario=ana:10:5)" });
  const r = await Erro.registrarErro(erro, "itens", { enviar: async (x) => { log.push(x); return {}; }, versao: "0.5.0", aparelho: "Android" });
  assert.equal(r.enviado, true); assert.match(r.codigo, /^[A-HJKMNP-Z2-9]{4}$/);
  const t = JSON.stringify(log);
  for (const proibido of [CPF, EMAIL, "duplicate", "Ana", "usuario=ana"]) assert.ok(!t.includes(proibido), "o registro leva: " + proibido);
  for (const k of Object.keys(log[0])) assert.ok(["codigo", "tela", "versao", "aparelho", "tipo", "pilha"].includes(k), "campo fora da lista: " + k);
  let n = 0;
  for (const v of [null, undefined, "falhou: ana@exemplo.com", 42, Object.create(null), { get message() { throw new Error("boom"); } }]) {
    const x = await Erro.registrarErro(v, "tela" + ++n, { enviar: async () => { throw new Error("log fora do ar"); } });
    assert.ok(x.codigo && x.enviado === false, "erro que não é Error ou envio que falha ainda devolve o código");
  }
});

// ---------- Segurança 42: planilha sem fórmula escondida ----------
const G42 = nota("seguranca", 42);
const BOM = U(0xfeff);
function lerCsv(texto) {   // leitor independente de CSV (ponto e vírgula, aspas dobradas, CRLF): outro caminho, para a prova não confirmar o próprio erro
  const linhas = []; let l = [], c = "", q = false; const t = texto.startsWith(BOM) ? texto.slice(1) : texto;
  for (let i = 0; i < t.length; i++) { const x = t[i]; if (q) { if (x === '"' && t[i + 1] === '"') { c += '"'; i++; } else if (x === '"') q = false; else c += x; } else if (x === '"') q = true; else if (x === ";") { l.push(c); c = ""; } else if (x === "\r" && t[i + 1] === "\n") { l.push(c); linhas.push(l); l = []; c = ""; i++; } else c += x; }
  l.push(c); linhas.push(l); return linhas;
}
const GATILHOS = "=+-@\t\r";
const m42 = { celula: G42.celula, gerarCsv: G42.gerarCsv, celulaXlsx: G42.celulaXlsx, celulaImportada: G42.celulaImportada, textoSeguro: G42.textoSeguro, ehFormula: G42.ehFormula };

test("42: texto que começa com igual, mais, menos, arroba, tab ou retorno ganha apóstrofo; texto comum e número não", () => {
  for (const t of ["=1+1", "+55 11 91234-5678", "-1", "@SUM(A1)", "\tx", "\rx", "=HYPERLINK(\"http://site.exemplo\")", "=cmd|' /C calc'!A0"]) assert.equal(m42.celula(t), '"\'' + t.replace(/"/g, '""') + '"', JSON.stringify(t));
  assert.equal(m42.celula("Ana"), '"Ana"'); assert.equal(m42.celula("a=b"), '"a=b"'); assert.equal(m42.celula(12.5), "12,5"); assert.equal(m42.celula(-5), "-5"); assert.equal(m42.celula(0), "0"); assert.equal(m42.celula(null), ""); assert.equal(m42.celula(undefined), "");
});

test("42: o arquivo leva BOM, ponto e vírgula e CRLF, dobra as aspas, guarda quebra de linha na célula e, lido de volta, nada começa com gatilho (300 sorteios com semente fixa)", () => {
  const csv = m42.gerarCsv(["Nome", "Telefone", "Obs"], [["Ana \"A\" Souza", "(11) 90000-0001", "linha 1\nlinha 2"], ["=1+1", "-5,00", "x;y"]]);
  assert.ok(csv.startsWith(BOM + '"Nome";"Telefone";"Obs"\r\n'));
  assert.deepEqual(lerCsv(csv), [["Nome", "Telefone", "Obs"], ['Ana "A" Souza', "(11) 90000-0001", "linha 1\nlinha 2"], ["'=1+1", "'-5,00", "x;y"]]);
  let a = 42; const r = () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const pedacos = ["=", "+", "-", "@", "\t", "\r", "Ana", " ", "1", "x", "\n", ";", '"', "é", "SUM(A1)", "|"];
  for (let k = 0; k < 300; k++) {
    const textos = Array.from({ length: 1 + Math.floor(r() * 5) }, () => Array.from({ length: Math.floor(r() * 6) }, () => pedacos[Math.floor(r() * pedacos.length)]).join(""));
    const lidos = lerCsv(m42.gerarCsv(textos.map((_, i) => "C" + i), [textos]))[1];
    textos.forEach((t, i) => { assert.ok(!GATILHOS.includes(lidos[i][0] ?? "x"), "ainda começa com gatilho: " + JSON.stringify(lidos[i])); assert.equal(lidos[i], /^[\t\r]/.test(t) || /^\s*[=+\-@]/.test(t) ? "'" + t : t); });
  }
});

test("42: espaço, espaço invisível ou BOM na frente do igual também ganha apóstrofo; data, verdadeiro/falso e lixo não viram texto estranho", () => {
  for (const t of [" =1+1", U(0xa0) + "=1", U(0x200b) + "+55", U(0xfeff) + "=1", "  \t-1"]) assert.equal(m42.celula(t), '"\'' + t + '"', JSON.stringify(t));
  assert.equal(m42.celula("Ana =x"), '"Ana =x"');
  assert.equal(m42.celula(new Date(2026, 11, 3, 8)), '"03/12/2026"'); assert.equal(m42.celula(new Date(NaN)), '""'); assert.equal(m42.celula(true), '"Sim"'); assert.equal(m42.celula(false), '"Não"');
  for (const v of [{ a: 1 }, [1, 2], NaN, Infinity, -Infinity]) assert.doesNotMatch(m42.celula(v), /object|NaN|Infinity|GMT/, String(v));
});

test("42: .xlsx feito no servidor leva texto em linha (nunca fórmula), XML escapado e sem os caracteres que o XML não aceita; a importação entra como texto e volta com apóstrofo", () => {
  assert.equal(m42.celulaXlsx("A2", "=1+1"), '<c r="A2" t="inlineStr"><is><t xml:space="preserve">=1+1</t></is></c>'); assert.equal(m42.celulaXlsx("B2", 12.5), '<c r="B2"><v>12.5</v></c>');
  const c = m42.celulaXlsx("A3", "Ana <b>&\"Souza\"" + U(0) + U(8) + U(0x1f) + "!");
  assert.equal(c, '<c r="A3" t="inlineStr"><is><t xml:space="preserve">Ana &lt;b&gt;&amp;&quot;Souza&quot;!</t></is></c>'); assert.ok(!/<f>|<f /.test(c));
  assert.equal(m42.celulaXlsx("C1", null), '<c r="C1" t="inlineStr"><is><t xml:space="preserve"></t></is></c>'); assert.match(m42.celulaXlsx("D1", true), />Sim</);
  assert.equal(m42.celulaImportada("=1+1"), "=1+1"); assert.equal(m42.celulaImportada({ f: "SUM(A1:A2)", v: "3" }), "3"); assert.equal(m42.celulaImportada(null), ""); assert.equal(m42.celulaImportada(7), "7"); assert.equal(m42.celulaImportada(new Date(2026, 11, 3)), "03/12/2026");
  assert.equal(m42.celula(m42.celulaImportada("=HYPERLINK(\"http://site.exemplo\")")), '"\'=HYPERLINK(""http://site.exemplo"")"');
});

// A conferência do app: quem monta CSV ou planilha em src/ tem de passar o texto por TextoSeguro (ou pela peça `celula` da nota). O molde não exporta planilha: passa vazio.
const FAZ_PLANILHA = /text\/csv|\.csv\b|\.xlsx\b|\.xls\b|\.tsv\b|spreadsheetml|ms-excel|tab-separated/i;
const USA_A_PECA = /\b(?:textoSeguro|celulaXlsx|gerarCsv|CsvSeguro|TextoSeguro)\b/;
const planilhaSemPeca = (arquivos) => arquivos.filter((a) => { const t = semComentarios(a.texto, a.caminho); return FAZ_PLANILHA.test(t) && !USA_A_PECA.test(t); }).map((a) => a.caminho);   // o nome da peça só em comentário não conta
const listarSrc = (d) => readdirSync(path.join(RAIZ, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listarSrc(d + "/" + e.name) : [d + "/" + e.name]));

test("42: o molde não exporta planilha sem a peça; um arquivo que gera CSV ou .xlsx sem a peça é acusado (exemplo com o defeito)", () => {
  assert.deepEqual(planilhaSemPeca(listarSrc("src").filter((f) => f.endsWith(".js")).map((f) => ({ caminho: f, texto: ler(f) }))), []);
  const MIME = "text/" + "csv", PECA = "const s = TextoSeguro.textoSeguro(v);";
  assert.deepEqual(planilhaSemPeca([{ caminho: "src/exportar.js", texto: "new Blob([linhas], { type: '" + MIME + "' });" }]), ["src/exportar.js"]);
  assert.deepEqual(planilhaSemPeca([{ caminho: "src/x.js", texto: "a.download = 'lista." + "xlsx';" }]), ["src/x.js"]);
  assert.deepEqual(planilhaSemPeca([{ caminho: "src/exportar.js", texto: "new Blob([l], { type: '" + MIME + "' }); " + PECA }]), []);
  assert.deepEqual(planilhaSemPeca([{ caminho: "src/x.js", texto: "// o backup não é um .csv" }]), [], "comentário não conta");
  for (const [nome, t] of [["tsv", "a.download = 'lista." + "tsv';"], ["tipo tsv", "new Blob([l], { type: 'text/tab-" + "separated-values' });"], ["ms-excel", "new Blob([l], { type: 'application/vnd.ms-" + "excel' });"], ["xls", "a.download = 'lista." + "xls';"]]) assert.deepEqual(planilhaSemPeca([{ caminho: "src/x.js", texto: t }]), ["src/x.js"], nome);
  assert.deepEqual(planilhaSemPeca([{ caminho: "src/x.js", texto: "// TextoSeguro fica para depois\nnew Blob([l], { type: '" + MIME + "' });" }]), ["src/x.js"], "o nome da peça só em comentário não vale");
  assert.deepEqual(planilhaSemPeca([{ caminho: "src/x.js", texto: "/* gerarCsv */ new Blob([l], { type: '" + MIME + "' });" }]), ["src/x.js"]);
  assert.deepEqual(planilhaSemPeca([{ caminho: "src/x.js", texto: "new Blob([l], { type: '" + MIME + "' }); // TextoSeguro" }]), ["src/x.js"]);
});

// ---------- Segurança 90: link digitado só vira link se for https ----------
const G90 = semSufixo(nota("seguranca", 90));
const L = "https://exemplo.com/";
// A tabela única: o mesmo texto, a mesma resposta no navegador (`linkSeguro`) e, no app com banco, no `link_ok` do SQL (o app que tem banco roda esta mesma tabela lá).
const CASOS90 = [
  ["https://exemplo.com", true], ["https://www.exemplo.com.br/caminho?x=1#topo", true], ["HTTPS://EXEMPLO.COM", true], ["https://exemplo.com:8443/a", true], ["https://a-b.co", true], ["https://1.2.3.4/", true],
  [L + "caminho/" + U(0xe9), true], [L + "a%20b", true], [L + "a".repeat(480), true], ["https://x.co/" + "a".repeat(487), true],
  ["http://exemplo.com", false], ["javascript:alert(1)", false], ["JAVASCRIPT:alert(1)", false], ["data:text/html,x", false], ["ftp://exemplo.com", false], ["//exemplo.com", false], ["https:/exemplo.com", false], ["https://exemplo", false], ["exemplo.com", false], ["", false],
  [L + "a b", false], [L + 'a"b', false], [L + "a<b", false], [L + "a>b", false], [L + "a'b", false], [L + "a\\b", false], [L + "a`b", false], ["https://user:senha@exemplo.com", false], ["https://exemplo.com@outro.com", false], ["https://outro.com\\@exemplo.com", false],
  [L + "a\tb", false], [L + "a\nb", false], ["https://exemplo.com\n", false], [L + "a" + U(7) + "b", false], [L + "a" + U(0xa0) + "b", false], [L + "a" + U(0x2003) + "b", false], [L + "a" + U(0x200b) + "b", false], [L + "a" + U(0x202e) + "b", false],
  [L + "a" + U(0x2028) + "b", false], [L + "a" + U(0xfeff) + "b", false], [L + "a" + U(0xad) + "b", false], [L + "a" + U(0x3000) + "b", false], [L + "a" + U(0xe0041) + "b", false], [L + "a" + U(0x85) + "b", false], [L + "a" + U(0x2800) + "b", false],
  ["https://exemplo.com.", false], ["https://a..com", false], ["https://-a.com", false], ["https://a-.com", false], ["https://exemplo.com:/", false], ["https://exemplo.com:123456/", false], ["https://" + U(0x212a) + "elvin.com", false], ["https://" + U(0x17f) + "ite.com", false],
  ["https://" + U(0x43f, 0x440, 0x438, 0x43c, 0x435, 0x440) + ".com", false], ["https://exemplo" + U(0x2024) + "com", false], ["https://exemplo.com" + U(0xa0), false], [" https://exemplo.com", false], ["https://exemplo.com ", false],
  ["https://x.co/" + "a".repeat(488), false], [L + "a".repeat(481), false],
  ["https://1.1", false], ["https://1.2.3", false], ["https://256.1.1.1", false], ["https://1.2.3.4.5", false], ["https://1.2.3.04", false], ["https://255.255.255.255:8080/x", true], ["https://exemplo.1com", false], ["https://a.b.9", false],
  ["https://exemplo.com:65535", true], ["https://exemplo.com:65536", false], ["https://exemplo.com:99999", false], ["https://exemplo.com:080", true], ["https://exemplo.com:00080", false], ["https://exemplo.com:8080/a", true],
  ["https://xn--a.com", false], ["https://www.xn--80ak6aa92e.com", false], ["https://XN--a.com", false], ["https://ab--c.com", false], ["https://a-b--c.com", true], [L + "xn--a", true],
];

test("90: a tabela de casos (domínio, porta, IPv4, invisíveis, punycode, tamanho): o que é aceito volta como o mesmo texto e o resto é recusado", () => {
  for (const [t, esperado] of CASOS90) assert.equal(G90.linkSeguro(t) !== null, esperado, JSON.stringify(t));
  assert.equal(G90.linkSeguro("HTTPS://EXEMPLO.COM/Pasta?A=1"), "HTTPS://EXEMPLO.COM/Pasta?A=1", "o navegador não reescreve o endereço");
  for (const v of [null, undefined, 5, {}, [], true, { toString: () => "https://exemplo.com" }]) assert.equal(G90.linkSeguro(v), null, String(v));
  assert.equal(G90.prepararLink("  https://exemplo.com/a" + U(0xa0) + U(0x200b)), "https://exemplo.com/a", "apara só as bordas, também o invisível");
  assert.equal(G90.prepararLink(5), "");
  hostil("linkSeguro", (t) => G90.linkSeguro(t), [L]); hostil("prepararLink", (t) => G90.prepararLink(t), [L]);
});

// Elemento de mentira que guarda texto e filhos (basta para `mostrarLink`).
function elemento() {
  const novo = (tag) => ({ tag, children: [], ownerDocument: null, append(...f) { this.children.push(...f); } });
  const el = novo("span"); el.ownerDocument = { createElement: novo };
  Object.defineProperty(el, "textContent", { get() { return this._t ?? ""; }, set(v) { this._t = v; if (v === "") this.children.length = 0; } });
  return el;
}
test("90: na tela o link mostra só o domínio em minúsculas, abre em outra aba isolada, e o que não é link entra como texto, nunca como HTML", () => {
  let el = elemento(); G90.mostrarLink(el, "HTTPS://EXEMPLO.COM/Pasta?A=1");
  const a = el.children[0]; assert.equal(a.textContent, "exemplo.com"); assert.equal(a.target, "_blank"); assert.equal(a.rel, "noopener noreferrer"); assert.equal(a.href, "HTTPS://EXEMPLO.COM/Pasta?A=1");
  el = elemento(); G90.mostrarLink(el, "<img src=x onerror=alert(1)>"); assert.equal(el.children.length, 0); assert.equal(el.textContent, "<img src=x onerror=alert(1)>");
  G90.mostrarLink(el, 'https://a.com/"><img src=x>'); assert.equal(el.children.length, 0); assert.equal(el.textContent, 'https://a.com/"><img src=x>');
  G90.mostrarLink(el, 5); assert.equal(el.textContent, "");
});

// A conferência do app: href montado com texto de fora tem de passar por linkSeguro. Aceita texto fixo, a URL de um Blob lido na mesma linha ou no mesmo arquivo e o que já passou por LinkSeguro.
const ATRIBUI_HREF = /(?:\.href\s*=(?!=)\s*|\[\s*["']href["']\s*\]\s*=(?!=)\s*|setAttribute\(\s*["']href["']\s*,\s*|\bhref\s*:\s*|(?<![\w$.])location\s*=(?!=)\s*|\blocation\.(?:assign|replace)\(\s*|(?<![\w$.])(?:window\.)?open\(\s*)([^;\n,)}]+)/g;
const TEXTO_FIXO = /^(["'`])(?:(?!\1)[^\\$]|\\.)*\1$/;   // um texto só, sem ${} e sem outra aspa igual dentro
const HTML_COM_HREF = /(?:\binnerHTML\s*\+?=|\binsertAdjacentHTML\()[^;]*\bhref\s*=/g;
// `// link-ok: motivo` na linha: lida à mão (link de e-mail, de WhatsApp, rota do app); sem o motivo não vale.
function hrefSemConferir(arquivos) {
  const achados = [];
  for (const a of arquivos) {
    const texto = a.texto.split("\n").map((l) => (/^\s*(\/\/|\*|\/\*)/.test(l) || /\/\/ link-ok: \S/.test(l) ? "" : l.replace(/\s\/\/ .*$/, ""))).join("\n");
    const linhaDe = (i) => texto.slice(0, i).split("\n").length;
    for (const m of texto.matchAll(HTML_COM_HREF)) achados.push(a.caminho + ":" + linhaDe(m.index) + ": HTML montado com href (crie o <a> e passe o endereço por linkSeguro)");
    for (const m of texto.matchAll(ATRIBUI_HREF)) {
      const v = m[1].trim();
      if (TEXTO_FIXO.test(v) && !/^["'`]\s*(?:javascript:|data:|vbscript:|http:|\/\/)/i.test(v)) continue;   // texto fixo (que não é javascript:, data:, http: nem //)
      if (/linkSeguro\(|LinkSeguro\./.test(v)) continue;
      if (/^[A-Za-z_$][\w$]*$/.test(v) && new RegExp("(?:const|let|var)\\s+" + v.replace(/\$/g, "\\$") + "\\s*=\\s*(?:URL|window\\.URL)\\.createObjectURL\\(").test(texto)) continue;
      achados.push(a.caminho + ":" + linhaDe(m.index) + ": href montado com " + v.slice(0, 40));
    }
  }
  return achados;
}
test("90: o molde não monta href com texto de fora (só texto fixo ou URL de arquivo gerado); o que monta sem linkSeguro é acusado (exemplo com o defeito)", () => {
  assert.deepEqual(hrefSemConferir(listarSrc("src").filter((f) => f.endsWith(".js")).map((f) => ({ caminho: f, texto: ler(f) }))), []);
  const um = (t) => hrefSemConferir([{ caminho: "src/x.js", texto: t }]);
  assert.deepEqual(um("a.href = item.site;"), ["src/x.js:1: href montado com item.site"]);
  assert.deepEqual(um("a.setAttribute('href', digitado);"), ["src/x.js:1: href montado com digitado"]);
  assert.deepEqual(um("Dom.el('a', { href: it.link })"), ["src/x.js:1: href montado com it.link"]);
  assert.equal(um("a.href = 'javascript:alert(1)';").length, 1);
  assert.deepEqual(um("a.href = LinkSeguro.linkSeguro(it.link);"), []);
  assert.deepEqual(um("const url = URL.createObjectURL(b);\na.href = url;"), []);
  assert.deepEqual(um("a.href = url;"), ["src/x.js:1: href montado com url"], "url sem createObjectURL no arquivo");
  assert.deepEqual(um("a.href = '#app';"), []); assert.deepEqual(um("// a.href = x;"), []);
  // o que a conferência antiga deixava passar (cada defeito acusado, e o que é certo não)
  for (const [nome, t, onde] of [["window.open", "window.open(it.link);", "it.link"], ["open sem window", "open(it.link, '_blank');", "it.link"], ["location =", "location = it.link;", "it.link"], ["location.href =", "location.href = it.link;", "it.link"], ["location.assign", "location.assign(it.link);", "it.link"], ["colchetes", "a['href'] = it.link;", "it.link"],
    ["http:// fixo", "a.href = 'http://exemplo.test';", "'http://exemplo.test'"], ["// fixo", "a.href = '//exemplo.test';", "'//exemplo.test'"], ["data: fixo", "a.href = 'data:text/html,x';", "'data:text/html"], ["texto fixo emendado com o digitado", "a.href = 'https://' + item.site + '/';", "'https://' + item.site + '/'"], ["crase com ${}", "a.href = `https://${item.site}`;", "`https://${item.site"],
    ["valor na linha de baixo", "a.href =\n  it.link;", "it.link"], ["setAttribute com várias linhas", "a.setAttribute('href',\n it.link);", "it.link"]]) assert.deepEqual(um(t), ["src/x.js:1: href montado com " + onde], nome);
  assert.equal(um("el.innerHTML = '<a href=\"' + it.link + '\">x</a>';").length, 1, "innerHTML com href"); assert.equal(um("el.insertAdjacentHTML('beforeend', `<a href=${it.link}>`);").length, 1);
  assert.deepEqual(um("window.open('about:blank');"), [], "texto fixo seguro"); assert.deepEqual(um("indexedDB.open(nome, 1); caches.open(CACHE);"), [], "open de outra coisa não é link"); assert.deepEqual(um("a.href = 'mailto:contato@gruposolufacil.com.br';"), []);
  // marca de exceção lida à mão: vale com o motivo, o de e-mail, de WhatsApp e de rota do app; sem o motivo, não
  for (const t of ["a.href = ErroResolvivel.linkSuporte(email, codigo, tela, versao); // link-ok: mailto montado pelo molde, sem dado pessoal", "a.href = 'mailto:' + EMAIL_DO_APP; // link-ok: e-mail do próprio app", "a.href = `https://wa.me/${fone}`; // link-ok: wa.me com o número já validado", "a.href = '#/item/' + id; // link-ok: rota do próprio app"]) assert.deepEqual(um(t), [], t);
  assert.equal(um("a.href = '#/item/' + id; // link-ok:").length, 1, "sem motivo não vale"); assert.equal(um("a.href = '#/item/' + id;").length, 1);
});
