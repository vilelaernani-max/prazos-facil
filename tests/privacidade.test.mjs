// Leva 6 do molde 0.5.0 (privacidade): aviso no campo livre (42), foto sem localização (43), eventos de uso sem dado pessoal (49), busca que não fica guardada (50) e o aparelho que esquece (52).
// As notas são as do Repositório SoluFácil (tools/notas/, copiadas sem mudança de lógica em tests/apoio/privacidade/) e os casos vêm de tests/referencia6, 9 e 18 de lá (adaptados: o molde não tem servidor,
// então o banco é de mentira). O molde não tem busca, evento de uso, foto nem planilha: as conferências do código passam vazias e a prova é o exemplo com o defeito.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { nota, semSufixo } from "./apoio/carregar-nota.mjs";
import { hostil, revogado, getterQueLanca, ms1 } from "./apoio/valores-hostis.mjs";
import { semComentarios } from "./apoio/sem-comentarios.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ler = (p) => readFileSync(path.join(RAIZ, p), "utf8");
const U = (...c) => String.fromCodePoint(...c);
const plano = (x) => JSON.parse(JSON.stringify(x));
const listarSrc = (d) => readdirSync(path.join(RAIZ, d), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? listarSrc(d + "/" + e.name) : [d + "/" + e.name]));
const ARQUIVOS_DO_APP = () => listarSrc("src").filter((f) => f.endsWith(".js")).concat(["sw.js"]).map((f) => ({ caminho: f, texto: ler(f) }));
const rodar = (prefixo, casos, m) => { for (const [nome, fn] of Object.entries(casos)) test(prefixo + ": " + nome, () => fn(m)); };

// ---------- Privacidade 42: campo de observação livre avisa que não é lugar de dado sensível ----------
const P42 = nota("privacidade", 42);
// A lista de exemplo do Repositório (a mesma do SQL de lá); o app com servidor carrega a dele. O molde não tem observação livre: a lista só prova a nota.
const PALAVRAS = [
  { padrao: "\\m(alergi\\w*|al[eé]rgic\\w*|diab[eé]t\\w*|hipertens\\w*|gr[aá]vid\\w*|gestant\\w*|hiv|aids|c[aâ]ncer|depress\\w*|ansiedade|autis\\w*|epil[eé]p\\w*|asma|rem[eé]dio\\w*|medicament\\w*|cirurgi\\w*|diagn[oó]stic\\w*|laudo\\w*|cid ?[a-z][0-9]{2})\\M", categoria: "saude", bloqueia: false },
  { padrao: "\\m(evang[eé]lic\\w*|cat[oó]lic\\w*|esp[ií]rita|umband\\w*|candombl[eé]|judeu|judia|mu[cç]ulman\\w*|ateu|ateia)\\M", categoria: "religiao", bloqueia: false },
  { padrao: "\\m(petista|bolsonarista|filiad[oa] ao|sindicalizad\\w*)\\M", categoria: "politica", bloqueia: false },
  { padrao: "\\m(gay|l[eé]sbica|bissexual|homossexual|transexual)\\M", categoria: "sexualidade", bloqueia: false },
  { padrao: "\\m[0-9]{3}[ .]?[0-9]{3}[ .]?[0-9]{3}[ .-]?[0-9]{2}\\M", categoria: "documento", bloqueia: true },
  { padrao: "\\m[0-9]{2}[ .]?[0-9]{3}[ .]?[0-9]{3}[ /]?[0-9]{4}[ -]?[0-9]{2}\\M", categoria: "documento", bloqueia: true },
  { padrao: "\\m[0-9]{4}[ -]?[0-9]{4}[ -]?[0-9]{4}[ -]?[0-9]{4}\\M", categoria: "documento", bloqueia: true },
  { padrao: "\\m[0-9]{4}[ -]?[0-9]{6}[ -]?[0-9]{5}\\M", categoria: "documento", bloqueia: true },
  { padrao: "\\m(senhas?|password)\\M", categoria: "documento", bloqueia: true },
].map((p) => ({ ...p, re: P42.paraRegexJs(p.padrao) }));

test("privacidade 42: o aviso olha o texto em NFKC e sem invisíveis: documento, cartão e senha bloqueiam; saúde, religião, política e vida sexual só avisam; o resto passa", () => {
  const aviso = (t) => P42.avisoDoCampo(t, PALAVRAS), bloqueia = (t) => aviso(t)?.bloqueia === true;
  for (const t of ["12345678909", "123.456.789-09", "123 456 789 09", "senha", "SENHAS", "senhas do wifi", "pass" + U(0x200B) + "word", U(0xFF53, 0xFF45, 0xFF4E, 0xFF48, 0xFF41), "CPF " + U(0xFF11, 0xFF12, 0xFF13) + "45678909", "12.345.678/0001-95", "55.123.456/0001-95", "5555 5555 5555 5555", "3782 822463 10005"]) assert.ok(bloqueia(t), JSON.stringify(t) + " devia bloquear");
  assert.equal(aviso("Não escreva senha").mensagem, "Não escreva documento, cartão ou senha aqui. Isso não pode ser salvo.");
  for (const t of ["gosta de sentar atrás", "ligar às 10h30", "nota 1234", "", null, undefined]) assert.equal(aviso(t), null, String(t));
  for (const [t, categoria] of [["é diabético", "saúde"], ["cliente evangélico", "religião"], ["é petista", "política"], ["é gay", "vida sexual"], ["diabe" + U(0x301) + "tico".replace("tico", "tico"), "saúde"], ["dia" + U(0x200b) + "bético", "saúde"]]) { const a = aviso(t); assert.ok(a && !a.bloqueia && a.mensagem.includes(categoria), t + " -> " + JSON.stringify(a)); }
  assert.match(aviso("é diabético e evangélico").mensagem, /saúde e religião/);
  assert.equal(P42.paraRegexJs("\\mcasa\\M").test("a casa."), true); assert.equal(P42.paraRegexJs("\\mcasa\\M").test("casamento"), false, "\\M fecha a palavra");
  assert.match(P42.AJUDA_DO_CAMPO, /Saúde, religião e documentos não entram aqui/);
});

test("privacidade 42: a lista que o servidor devolve vira palavras; erro do servidor volta lista vazia (o campo segue sem aviso, nunca quebra)", async () => {
  const ok = await P42.carregarPalavras({ rpc: async () => ({ data: [{ padrao: "\\mhiv\\M", categoria: "saude", bloqueia: false }], error: null }) });
  assert.equal(ok.length, 1); assert.ok(P42.avisoDoCampo("tem HIV", ok));
  assert.deepEqual(await P42.carregarPalavras({ rpc: async () => ({ data: null, error: new Error("x") }) }), []);
  assert.deepEqual(await P42.carregarPalavras({ rpc: async () => ({ data: null, error: null }) }), []);
});

// A conferência do app (no navegador, em tests/e2e/leva6.e2e.mjs): todo campo de texto livre (textarea ou [data-campo-livre]) tem ajuda ligada por aria-describedby que diz o que não entra.
// Aqui, a mesma regra sobre o texto do HTML, para o `npm test` pegar antes de abrir o navegador. O molde não tem textarea: passa vazio.
const CAMPO_LIVRE = /<textarea\b[^>]*>|<[a-z]+\b[^>]*\bdata-campo-livre\b[^>]*>/gi;
function campoLivreSemAjuda(html) {
  const achados = [];
  for (const m of html.matchAll(CAMPO_LIVRE)) {
    const ids = (/aria-describedby="([^"]*)"/.exec(m[0]) || [, ""])[1].split(/\s+/).filter(Boolean);
    const textos = ids.map((id) => { const e = new RegExp('id="' + id + '"[^>]*>([^<]*)<').exec(html); return e ? e[1] : ""; }).join(" ");
    if (!/sa[úu]de/i.test(textos) || !/documento/i.test(textos)) achados.push(m[0].slice(0, 60));
  }
  return achados;
}
test("privacidade 42: o molde não tem campo de observação livre sem a ajuda; um textarea sem ela (ou com ajuda que não diz o que não entra) é acusado", () => {
  assert.deepEqual(campoLivreSemAjuda(ler("index.html")), []);
  const bom = '<textarea id="obs" aria-describedby="obs-ajuda"></textarea><p id="obs-ajuda">' + P42.AJUDA_DO_CAMPO + '</p>';
  assert.deepEqual(campoLivreSemAjuda(bom), []);
  assert.equal(campoLivreSemAjuda('<textarea id="obs"></textarea>').length, 1);
  assert.equal(campoLivreSemAjuda('<textarea id="obs" aria-describedby="x"></textarea><p id="x">Escreva à vontade.</p>').length, 1);
  assert.equal(campoLivreSemAjuda('<textarea id="obs" aria-describedby="semid"></textarea>').length, 1);
  assert.equal(campoLivreSemAjuda('<div data-campo-livre contenteditable></div>').length, 1);
});

// ---------- Privacidade 43: foto enviada perde a localização e os dados da câmera ----------
const P43 = semSufixo(nota("privacidade", 43));
const assertEq = assert.equal;

const B = (...a) => Uint8Array.from(a.flat()), SEG = (tipo, dados) => B(0xff, tipo, (dados.length + 2) >> 8, (dados.length + 2) & 255, [...dados]);
const EXIF = (orient, le = false) => { const w16 = (v) => (le ? [v & 255, v >> 8] : [v >> 8, v & 255]), w32 = (v) => (le ? [v & 255, (v >> 8) & 255, 0, 0] : [0, 0, v >> 8, v & 255]); return B([0x45, 0x78, 0x69, 0x66, 0, 0], le ? [0x49, 0x49] : [0x4d, 0x4d], w16(42), w32(8), w16(2), w16(0x0112), w16(3), [0, 0, 0, 1], w16(orient), [0, 0], w16(0x8825), w16(4), [0, 0, 0, 1], [0, 0, 0, 0], [71, 80, 83, 45, 50, 51]); };
const SOS = B(0xff, 0xda, 0, 8, 1, 1, 0, 0, 63, 0), DADOS = B(1, 2, 0xff, 0, 3, 0xff, 0xd0, 4, 0xff, 0xff);
const JPG = ({ antes = [], depois = [], dados = DADOS, eoi = true, cauda = [], extraScan = [] } = {}) => B(0xff, 0xd8, ...antes.map((x) => [...x]), [...SOS], [...dados], ...extraScan.map((x) => [...x]), eoi ? [0xff, 0xd9] : [], [...cauda]);
const JFIF = SEG(0xe0, [74, 70, 73, 70, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0]), DQT = SEG(0xdb, [0, 1, 2, 3]), DHT = SEG(0xc4, [0, 5, 6]);
const PNGC = (nome, dados) => B([0, 0, 0, dados.length], [...nome].map((c) => c.charCodeAt(0)), [...dados], [9, 9, 9, 9]), PNGH = B(137, 80, 78, 71, 13, 10, 26, 10);
const PNG = (...cs) => B([...PNGH], ...cs.map((c) => [...c]));
const IEND = PNGC("IEND", []), IDAT = PNGC("IDAT", [1, 2, 3]);
const UU = "123e4567-e89b-42d3-a456-426614174000", UU2 = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee", IL43 = "Não deu para ler: a foto precisa ser um arquivo de até 30 MB.";
const igual = (a, b) => a.length === b.length && a.every((v, i) => v === b[i]);
const bat43 = (X) => {
  const j = X.tirarMetadadosJpeg, p = X.tirarMetadadosPng, limpa = JPG({ antes: [JFIF, DQT, DHT] });
  const suja = JPG({ antes: [JFIF, SEG(0xe1, EXIF(6)), DQT, SEG(0xe2, [1, 2]), SEG(0xed, [3]), SEG(0xfe, [65, 66]), SEG(0xef, [9]), DHT] });
  let r = j(suja); assert.ok(igual(r.bytes, limpa)); assert.equal(r.orientacao, 6); assert.equal(r.removidos, suja.length - limpa.length); assert.ok(r.removidos > 0);
  r = j(limpa); assert.ok(igual(r.bytes, limpa)); assert.equal(r.removidos, 0); assert.equal(r.orientacao, 1); assert.equal(X.temMetadados(limpa), false); assert.equal(X.temMetadados(suja), true);
  assert.equal(j(JPG({ antes: [SEG(0xe1, EXIF(8, true))] })).orientacao, 8); assert.equal(j(JPG({ antes: [SEG(0xe1, EXIF(3, false))] })).orientacao, 3);
  for (const o of [0, 9, 99, 65535]) assert.equal(j(JPG({ antes: [SEG(0xe1, EXIF(o))] })).orientacao, 1, "orientação " + o);
  assert.equal(j(JPG({ antes: [SEG(0xe1, [..."http://ns.adobe.com/xap/1.0/\0<x:xmpmeta/>"].map((c) => c.charCodeAt(0)))] })).orientacao, 1);
  const cauda = JPG({ antes: [DQT], cauda: [...suja] }); r = j(cauda); assert.ok(igual(r.bytes, JPG({ antes: [DQT] })), "o que vem depois do FFD9 sai"); assert.equal(X.temMetadados(cauda), true); assert.ok(r.removidos >= suja.length);
  const prog = JPG({ antes: [DQT], extraScan: [SEG(0xe1, EXIF(6)), DHT, SOS, B(7, 8, 0xff, 0, 9)] }); r = j(prog); assert.ok(igual(r.bytes, JPG({ antes: [DQT], extraScan: [DHT, SOS, B(7, 8, 0xff, 0, 9)] })), "bloco entre duas varreduras sai"); assert.ok(r.removidos > 0);
  for (const f of [[0xff, 0xff, 0xff]]) { const preen = B(0xff, 0xd8, f, [...DQT].slice(1), [...SOS], [...DADOS], 0xff, 0xd9); assert.ok(!j(preen).erro, "FF de enchimento antes do marcador"); }
  assert.ok(!j(B(0xff, 0xd8, [0xff, 0xd0], [...DQT], [...SOS], [...DADOS], 0xff, 0xd9)).erro, "RST antes da varredura é marcador sem tamanho");
  const E = (x) => ({ erro: x });
  assert.deepEqual(j(B(1, 2, 3)), E("Não é JPEG.")); assert.deepEqual(j(B(0xff, 0xd8)), E("JPEG cortado.")); assert.deepEqual(j(B(0xff, 0xd8, 0xff)), E("JPEG cortado.")); assert.deepEqual(j(B(0xff, 0xd8, 1, 2, 3, 4)), E("JPEG quebrado.")); assert.deepEqual(j(B(0xff, 0xd8, 0xff, 0xe1, 0xff, 0xff, 1)), E("JPEG cortado.")); assert.deepEqual(j(B(0xff, 0xd8, 0xff, 0xe1, 0, 1, 0)), E("JPEG cortado.")); assert.deepEqual(j(B(0xff, 0xd8, 0xff, 0xd9)), E("JPEG sem imagem.")); assert.deepEqual(j(B(0xff, 0xd8, 0xff, 0xd8, 0, 0)), E("JPEG quebrado."));
  assert.deepEqual(j(JPG({ eoi: false })), E("JPEG cortado.")); assert.deepEqual(j(B(0xff, 0xd8, [...SOS])), E("JPEG cortado.")); assert.equal(X.temMetadados(JPG({ eoi: false })), true);
  assert.deepEqual(j(JPG({ antes: [SEG(0xe1, [1, 2, 3])] })).orientacao, 1); assert.deepEqual(j(JPG({ antes: [SEG(0xe1, [0x45, 0x78, 0x69, 0x66, 0, 0, 0x4d, 0x4d, 0, 42, 255, 255, 255, 255, 0, 5])] })).orientacao, 1, "o bloco aponta para fora"); assert.equal(j(JPG({ antes: [SEG(0xe1, [...EXIF(6)].slice(0, 20))] })).orientacao, 1, "bloco cortado");
  const l = { erro: IL43 }; for (const t of [null, undefined, "x", 5, [1, 2], {}, new Uint8Array(0), new Uint8Array(1), revogado(), new Uint8Array(31457281), new ArrayBuffer(8), Object.create(null), getterQueLanca(["length"])]) { assert.deepEqual(j(t), l, typeof t); assert.deepEqual(p(t), l, typeof t); assert.equal(X.temMetadados(t), true); }
  // PNG
  const limpoP = PNG(PNGC("IHDR", [1, 2, 3]), PNGC("PLTE", [4]), IDAT, IEND), sujoP = PNG(PNGC("IHDR", [1, 2, 3]), PNGC("tEXt", [65, 0, 66]), PNGC("eXIf", [1, 2, 3, 4]), PNGC("zTXt", [1]), PNGC("iTXt", [2]), PNGC("tIME", [1, 2, 3, 4, 5, 6, 7]), PNGC("PLTE", [4]), IDAT, IEND);
  r = p(sujoP); assert.ok(igual(r.bytes, limpoP)); assert.equal(r.removidos, sujoP.length - limpoP.length); assert.ok(r.removidos > 0); r = p(limpoP); assert.equal(r.removidos, 0); assert.equal(X.temMetadados(limpoP), false); assert.equal(X.temMetadados(sujoP), true);
  assert.ok(igual(p(B([...limpoP], 1, 2, 3, 4)).bytes, limpoP), "o que vem depois do IEND sai"); assert.equal(X.temMetadados(B([...limpoP], 1, 2, 3)), true, "a cauda depois do IEND conta como sujeira");
  assert.deepEqual(p(B(1, 2, 3, 4, 5, 6, 7, 8, 9)), E("Não é PNG.")); assert.deepEqual(p(B(137, 80, 78)), E("Não é PNG.")); assert.deepEqual(p(PNG(PNGC("IHDR", [1]), IDAT)), E("PNG cortado.")); assert.deepEqual(p(B([...PNGH], 0, 0, 0, 200, 73, 68, 65, 84, 1, 2, 3, 4, 5, 6)), E("PNG cortado.")); assert.deepEqual(p(B([...PNGH], 0xff, 0xff, 0xff, 0xff, 73, 68, 65, 84, 1, 2, 3, 4, 5, 6, 7, 8)), E("PNG cortado.")); assert.deepEqual(p(PNGH), E("PNG cortado."));
  assert.equal(X.temMetadados(B(0x47, 0x49, 0x46, 0x38, 0x39)), true, "formato que o app não sabe limpar conta como sujo"); assert.equal(X.temMetadados(B(0x52, 0x49, 0x46, 0x46)), true);
  // nome
  assert.deepEqual(X.nomeSorteado(UU, "image/jpeg", UU2), { nome: UU + "/" + UU2 + ".jpg" }); assert.deepEqual(X.nomeSorteado(UU, "image/png", UU2), { nome: UU + "/" + UU2 + ".png" }); assert.match(X.nomeSorteado(UU, "image/jpeg").nome, /^123e4567-e89b-42d3-a456-426614174000\/[0-9a-f-]{36}\.jpg$/); assert.notEqual(X.nomeSorteado(UU, "image/png").nome, X.nomeSorteado(UU, "image/png").nome);
  for (const c of ["../x", "", "x", UU.toUpperCase(), UU + "/", "/" + UU, UU + "\n", null, undefined, 5, {}, revogado(), "a".repeat(5000)]) assert.deepEqual(X.nomeSorteado(c, "image/jpeg", UU2), { erro: "A conta precisa ser um identificador sorteado (UUID)." }, typeof c);
  for (const m of ["image/heic", "image/webp", "IMAGE/JPEG", "", "__proto__", "constructor", "toString", null, undefined, 5, {}, revogado()]) assert.deepEqual(X.nomeSorteado(UU, m, UU2), { erro: "Formato não aceito: use JPEG ou PNG." }, typeof m);
  for (const u of ["x", "../../a", 5, null, {}, UU2 + "x"]) assert.deepEqual(X.nomeSorteado(UU, "image/png", u), { erro: "O identificador sorteado precisa ser um UUID." }, String(u).slice(0, 12));
  const ok = X.nomeDeFotoOk; assert.equal(ok(UU + "/" + UU2 + ".jpg"), true); assert.equal(ok(UU + "/" + UU2 + ".png"), true); for (const n of [UU + "/IMG_2041.jpg", UU + "/" + UU2 + ".gif", UU + "/" + UU2 + ".JPG", UU + "/" + UU2 + ".jpg.exe", UU + "/" + UU2, UU2 + ".jpg", "", null, 5, {}, revogado(), "x".repeat(200) + "/" + UU2 + ".jpg", UU + "/" + UU2 + ".jpg\n"]) assert.equal(ok(n), false, String(typeof n));
  assert.equal(ok(UU + "/" + UU2 + ".jpeg"), false); assert.equal(ok("x".repeat(120 - 41) + "/" + UU2 + ".jpg"), false, "a pasta é o UUID da conta, não qualquer texto"); assert.equal(ok("x".repeat(121 - 41) + "/" + UU2 + ".jpg"), false);
  assert.equal(j(JPG({ antes: [SEG(0xe1, EXIF(6).map((v, i) => (i === 6 ? 0x58 : v)))] })).orientacao, 1, "ordem de bytes que não existe");
};
test("privacidade 43: a limpeza deixa só o que a imagem precisa (JPEG e PNG montados byte a byte), o nome é sorteado dentro da pasta da conta e valor hostil volta como frase", () => {
  bat43(P43);
  const suja = JPG({ antes: [SEG(0xe1, EXIF(6))] });
  hostil("jpeg", (b) => P43.tirarMetadadosJpeg(b), [suja]); hostil("png", (b) => P43.tirarMetadadosPng(b), [PNG(PNGC("IHDR", [1]), IDAT, IEND)]);
  hostil("conta", (c) => P43.nomeSorteado(c, "image/png", UU2), [UU]); hostil("nome", (m) => P43.nomeDeFotoOk(m), [UU + "/" + UU2 + ".jpg"]);
  const muitos = PNG(...Array.from({ length: 50000 }, () => PNGC("tEXt", [1])), IEND); assert.ok(ms1(() => P43.tirarMetadadosPng(muitos)) < 3000);
});

test("privacidade 43: tabela, intervalo, número de linhas e condicionamento com texto escondido a mais perdem a sobra; o bloco certo, o Adobe (cores CMYK) e o JFIF ficam; bloco PNG com nome em maiúscula não passa", () => {
  const texto = [..."GPS-23.5-46.6"].map((c) => c.charCodeAt(0)), tabela = [0, ...Array(64).fill(7)], duas = [0, ...Array(64).fill(7), 1, ...Array(64).fill(9)], tem = (r) => Buffer.from(r.bytes).includes("GPS-23");
  for (const [nome, certo, sujo] of [["DQT (uma tabela)", SEG(0xdb, tabela), SEG(0xdb, [...tabela, ...texto])], ["DQT (duas tabelas)", SEG(0xdb, duas), SEG(0xdb, [...duas, ...texto])], ["DQT de 16 bits", SEG(0xdb, [16, ...Array(128).fill(3)]), SEG(0xdb, [16, ...Array(128).fill(3), ...texto])],
    ["DRI", SEG(0xdd, [0, 8]), SEG(0xdd, [0, 8, ...texto])], ["DNL", SEG(0xdc, [1, 0]), SEG(0xdc, [1, 0, ...texto])], ["DAC", SEG(0xcc, [0, 1, 16, 2]), SEG(0xcc, [0, 1, 16, 2, ...texto])]]) {
    const limpo = P43.tirarMetadadosJpeg(JPG({ antes: [certo] })), r = P43.tirarMetadadosJpeg(JPG({ antes: [sujo] }));
    assert.equal(limpo.removidos, 0, nome + ": o bloco certo fica"); assert.ok(!tem(r), nome + ": a sobra ficou"); assert.ok(igual(r.bytes, limpo.bytes), nome + ": sai igual ao certo"); assert.equal(r.removidos, texto.length, nome); assert.equal(P43.temMetadados(JPG({ antes: [sujo] })), true, nome);
  }
  const adobe = SEG(0xee, [..."Adobe"].map((c) => c.charCodeAt(0)).concat([0, 100, 0, 0, 0, 0, 2])), adobeSujo = SEG(0xee, [..."Adobe"].map((c) => c.charCodeAt(0)).concat([0, 100, 0, 0, 0, 0, 2, ...texto]));
  assert.equal(adobe.length, 16); assert.ok(igual(P43.tirarMetadadosJpeg(JPG({ antes: [adobe] })).bytes, JPG({ antes: [adobe] })), "APP14 Adobe fica (sem ele o CMYK sai com as cores trocadas)"); assert.equal(P43.tirarMetadadosJpeg(JPG({ antes: [adobe] })).removidos, 0);
  assert.ok(igual(P43.tirarMetadadosJpeg(JPG({ antes: [adobeSujo] })).bytes, JPG({ antes: [] })), "Adobe com texto a mais sai inteiro");
  const maiusculo = PNG(PNGC("IHDR", [1, 2, 3]), PNGC("EXIF", texto), PNGC("TEXT", texto), PNGC("GPS1", texto), PNGC("ZTXT", texto), IDAT, IEND), r = P43.tirarMetadadosPng(maiusculo);
  assert.ok(!tem(r), "bloco com nome em maiúscula ficou"); assert.ok(igual(r.bytes, PNG(PNGC("IHDR", [1, 2, 3]), IDAT, IEND))); assert.equal(P43.temMetadados(maiusculo), true);
});

// A conferência do app: quem aceita foto (input de arquivo de imagem, câmera ou canvas.toBlob) tem de tirar a localização antes de enviar. O molde não tem foto: passa vazio.
const ACEITA_FOTO = /type=["']file["'][^>]*accept=["'][^"']*image|accept=["'][^"']*image[^"']*["'][^>]*type=["']file["']|capture=|\.toBlob\(|createImageBitmap\(|readAsDataURL\(/i;
const LIMPA_FOTO = /\b(?:tirarMetadadosJpeg|tirarMetadadosPng|Privacidade43|FotoSemMetadados)\b/;
const fotoSemLimpeza = (arquivos) => { const sem = arquivos.map((a) => semComentarios(a.texto, a.caminho)); return arquivos.filter((a, i) => ACEITA_FOTO.test(sem[i]) && !LIMPA_FOTO.test(sem.join("\n"))).map((a) => a.caminho); };
test("privacidade 43: o molde não aceita foto sem a limpeza; um app que aceita foto e não limpa é acusado (exemplo com o defeito)", () => {
  assert.deepEqual(fotoSemLimpeza(ARQUIVOS_DO_APP().concat([{ caminho: "index.html", texto: ler("index.html") }])), []);
  const INPUT = '<input type="file" accept="image/*" id="foto">';
  assert.deepEqual(fotoSemLimpeza([{ caminho: "index.html", texto: INPUT }]), ["index.html"]);
  assert.deepEqual(fotoSemLimpeza([{ caminho: "src/f.js", texto: "canvas.toBlob(cb, 'image/jpeg')" }]), ["src/f.js"]);
  assert.deepEqual(fotoSemLimpeza([{ caminho: "index.html", texto: INPUT }, { caminho: "src/f.js", texto: "const r = Privacidade43.tirarMetadadosJpeg(bytes);" }]), []);
  assert.deepEqual(fotoSemLimpeza([{ caminho: "index.html", texto: '<input type="file" accept="application/json" id="a">' }]), [], "arquivo que não é imagem não conta");
  assert.deepEqual(fotoSemLimpeza([{ caminho: "src/f.js", texto: "// depois: tirarMetadadosJpeg(bytes)\ncanvas.toBlob(cb, 'image/jpeg');" }]), ["src/f.js"], "o nome da peça só em comentário não conta");
  assert.deepEqual(fotoSemLimpeza([{ caminho: "src/f.js", texto: "/* Privacidade43 */ canvas.toBlob(cb);" }]), ["src/f.js"]);
  assert.deepEqual(fotoSemLimpeza([{ caminho: "index.html", texto: INPUT + "<!-- tirarMetadadosPng -->" }]), ["index.html"], "nem em comentário de HTML");
});

// ---------- Privacidade 49: eventos de uso sem dado pessoal ----------
const N49 = nota("privacidade", 49);

// As linhas que `public.eventos_permitidos()` devolve com a semente do arquivo de regras.
const TELAS49 = ["inicio", "clientes", "agenda", "ajustes", "ajuda"], ERROS49 = ["sem_rede", "sem_permissao", "nao_encontrado", "duplicado", "interno"];
const LINHAS49 = [["abriu_tela", "tela", "codigo", TELAS49], ["erro_na_tela", "codigo_do_erro", "codigo", ERROS49], ["erro_na_tela", "tela", "codigo", TELAS49], ["salvou_cadastro", "campos_preenchidos", "numero", null], ["salvou_cadastro", "pelo_atalho", "sim_nao", null], ["salvou_cadastro", "tipo", "codigo", ["cliente", "item", "conta"]]]
  .map(([evento, chave, forma, valores]) => ({ evento, chave, forma, valores }));
const rpc49 = (linhas, resposta = {}) => ({ chamadas: [], async rpc(nome, args) { this.chamadas.push([nome, args]); if (nome === "eventos_permitidos") return { data: linhas, error: null }; return resposta.travar ? new Promise(() => {}) : resposta.lancar ? Promise.reject(new Error("rede")) : { data: null, error: resposta.erro ?? null }; } });
const lista49 = async (m, linhas = LINHAS49) => m.carregarEventos(rpc49(linhas));
const C49 = {
  "só sai o que a lista permite, com a forma certa: nome do cliente, texto fora da forma, número grande e código fora da lista fechada ficam no aparelho": async (m) => {
    const l = await lista49(m);
    assert.deepEqual(plano(m.limparEvento("salvou_cadastro", { tipo: "cliente", pelo_atalho: true, campos_preenchidos: 5, nome_do_cliente: "Ana Souza", cliente_id: 7 }, l)), { tipo: "cliente", pelo_atalho: true, campos_preenchidos: 5 });
    assert.deepEqual(plano(m.limparEvento("salvou_cadastro", { tipo: "maria", pelo_atalho: "sim", campos_preenchidos: 10001 }, l)), {}); assert.deepEqual(plano(m.limparEvento("salvou_cadastro", { tipo: "Cliente", campos_preenchidos: NaN }, l)), {});
    assert.deepEqual(plano(m.limparEvento("abriu_tela", { tela: "inicio" }, l)), { tela: "inicio" }); assert.deepEqual(plano(m.limparEvento("abriu_tela", { tela: "Ana Souza" }, l)), {}); assert.deepEqual(plano(m.limparEvento("abriu_tela", { tela: { a: 1 } }, l)), {}); assert.deepEqual(plano(m.limparEvento("abriu_tela", { tela: "Inicio" }, l)), {});
    assert.deepEqual(plano(m.limparEvento("salvou_cadastro", { campos_preenchidos: -10000 }, l)), { campos_preenchidos: -10000 });
  },
  "evento fora da lista nem sai, e propriedades nulas ou de outro tipo viram evento sem propriedades": async (m) => { const l = await lista49(m); assert.equal(m.limparEvento("abriu_a_ficha_da_ana", { tela: "x" }, l), null); for (const p of [null, undefined, "abc", [1, 2]]) assert.deepEqual(plano(m.limparEvento("abriu_tela", p, l)), {}); },
  "chave como constructor e __proto__ não passa por propriedade da lista": async (m) => { const l = await lista49(m); const p = JSON.parse('{"__proto__": {"x": 1}, "constructor": "a", "tela": "inicio", "toString": "x"}'); const r = plano(m.limparEvento("abriu_tela", p, l)); assert.deepEqual(r, { tela: "inicio" }); },
  "uma forma que o app não conhece não derruba a tela nem deixa passar qualquer valor": async (m) => { const l = await lista49(m, [...LINHAS49, { evento: "abriu_tela", chave: "extra", forma: "toString", valores: null }, { evento: "abriu_tela", chave: "outra", forma: "xyz", valores: null }]); assert.deepEqual(plano(m.limparEvento("abriu_tela", { tela: "inicio", extra: "qualquer coisa", outra: 1 }, l)), { tela: "inicio" }); },
  "registrarEvento manda só o limpo, diz verdadeiro se gravou e falso com erro do servidor ou com exceção": async (m) => {
    const l = await lista49(m), s = rpc49(LINHAS49); assert.equal(await m.registrarEvento(s, "abriu_tela", { tela: "inicio", nome: "Ana" }, l), true); assert.deepEqual(plano(s.chamadas.at(-1)), ["registrar_evento", { p_evento: "abriu_tela", p_propriedades: { tela: "inicio" } }]);
    assert.equal(await m.registrarEvento(rpc49(LINHAS49, { erro: { message: "x" } }), "abriu_tela", {}, l), false); assert.equal(await m.registrarEvento(rpc49(LINHAS49, { lancar: true }), "abriu_tela", {}, l), false);
    const t = rpc49(LINHAS49); assert.equal(await m.registrarEvento(t, "evento_que_nao_existe", { tela: "x" }, l), false); assert.equal(t.chamadas.length, 0, "evento fora da lista saiu do aparelho");
  },
  "sem resposta do servidor o evento se perde depois de alguns segundos e a tela não fica esperando": async (m) => {
    const l = await lista49(m); const r = await Promise.race([m.registrarEvento(rpc49(LINHAS49, { travar: true }), "abriu_tela", { tela: "x" }, l, 100).catch(() => "erro"), new Promise((ok) => setTimeout(() => ok("preso"), 1500))]); assert.equal(r, false, "a tela ficou esperando");
  },
  "o CI acha e-mail, nome, telefone, id de pessoa, o que a pessoa digitou e o endereço da página em evento e em métrica": (m) => {
    for (const c of ["registrarEvento('abriu_tela', { email: usuario.email })", "track('x', { nome: nome })", "gtag('event', 'x', { telefone })", "analytics.track('x', { id: user.id })", "posthog.capture('x', { q: campo.value })", "mixpanel.track('x', { url: location.href })", "registrarEvento('x', { c: cliente.nome })"]) assert.equal(m.eventoComDadoPessoalNoCodigo(c).length, 1, c);
    assert.deepEqual(plano(m.eventoComDadoPessoalNoCodigo("registrarEvento('abriu_tela', { tela: 'inicio' });\ntrack('salvou', { tipo: 'cliente', campos: 5 });\n")), []);
  },
  "o CI acha o dado dentro de nome composto (nome_do_cliente, telefoneCliente, userEmail, cpfDoTutor)": (m) => { for (const c of ["registrarEvento('x', { nome_do_cliente: n })", "track('x', { telefoneCliente: t })", "track('x', { userEmail: e })", "gtag('event', 'x', { cpfDoTutor: c })"]) assert.equal(m.eventoComDadoPessoalNoCodigo(c).length, 1, c); },
  "o CI lê a chamada inteira, mesmo com parênteses dentro dos argumentos, e ignora o que está em comentário": (m) => {
    assert.equal(m.eventoComDadoPessoalNoCodigo("registrarEvento('x', { a: String(1), b: f(g(2)), nome_x: n });").length, 1); assert.equal(m.eventoComDadoPessoalNoCodigo("// registrarEvento('x', { email: e })\n * track('x', { nome: n })\n").length, 0);
    assert.equal(m.eventoComDadoPessoalNoCodigo("registrarEvento('x', { a: String(1), b: f(g(2)) });\nregistrarEvento('y', { email: e });").length, 1);
  },
};

rodar("privacidade 49", C49, N49);
const C49N = {
  "o número é inteiro: um CPF com ponto (123.45678909) e 5.5 ficam no aparelho, 10000 passa": async (m) => {
    const l = await lista49(m); for (const v of [123.45678909, 5.5, 0.1, 10000.5, 1e21]) assert.deepEqual(plano(m.limparEvento("salvou_cadastro", { campos_preenchidos: v }, l)), {}, String(v));
    for (const v of [0, 5, -3, 10000, -10000]) assert.deepEqual(plano(m.limparEvento("salvou_cadastro", { campos_preenchidos: v }, l)), { campos_preenchidos: v }, String(v));
  },
  "código só sai com lista de valores: sem lista nada sai, e maria_da_silva e cpf12345678909 não estão na lista": async (m) => {
    const sem = await lista49(m, [{ evento: "abriu_tela", chave: "tela", forma: "codigo", valores: null }]); assert.deepEqual(plano(m.limparEvento("abriu_tela", { tela: "inicio" }, sem)), {});
    const l = await lista49(m); for (const v of ["maria_da_silva", "cpf12345678909", "Inicio"]) assert.deepEqual(plano(m.limparEvento("abriu_tela", { tela: v }, l)), {}, v); assert.deepEqual(plano(m.limparEvento("abriu_tela", { tela: "agenda" }, l)), { tela: "agenda" });
    const mai = await lista49(m, [{ evento: "abriu_tela", chave: "tela", forma: "codigo", valores: ["Inicio", "agenda"] }]); assert.deepEqual(plano(m.limparEvento("abriu_tela", { tela: "Inicio" }, mai)), {}, "maiúscula na lista");
  },
  "o erro ao carregar a lista sobe (a tela decide), não é engolido": async (m) => { await assert.rejects(m.carregarEventos({ rpc: async () => ({ data: null, error: new Error("falhou") }) }), /falhou/); },
  "o CI acha nome, telefone e endereço da página em ferramentas e chamadas que o primeiro conferidor não via": (m) => {
    const sim = ["registrarEvento(s,'a',{ n: c.name })", "registrarEvento(s,'a',{ n: user.phone })", "registrarEvento(s,'a',{ n: window.location.toString() })", "registrarEvento(s,'a',{ n: document.title })", "track('x',{t:document.URL})", "trackEvent('x',{e:userMail})", "plausible('x',{props:{e:u.email}})", "fbq('track','x',{e:email})",
      "gtag('event','x',{ca:cliente.id})", "registrarEvento(s,'a',{ n: dados.nome })", "registrarEvento(s,'a',{ n: nascimento })", "registrarEvento(s,'a',{ n: aluno.endereco })", "posthog.identify(user.id)", "amplitude.logEvent('x',{u:id})", "registrarEvento(\n s,\n 'a',\n { n: c.name }\n)",
      "registrarEvento(s,'a',{ t: `${cpf}` })", "const p = { n: c.name };\nregistrarEvento(s, 'a', p);", "dataLayer.push({ e: email })", "ga('send','event','x',{ l: user.id })", "logEvent('x', { endereco })"];
    for (const c of sim) assert.ok(m.eventoComDadoPessoalNoCodigo(c).length >= 1, "passou: " + c);
    for (const c of ["const p = { tela: 'inicio' };\nregistrarEvento(s, 'a', p);", "registrarEvento(s, 'abriu_tela', { tela: 'inicio' });\ntrack('salvou', { tipo: 'cliente', campos: 5 });", "plausible('x', { props: { tela: 'inicio' } });", "// fbq('x', email)\n"]) assert.deepEqual(plano(m.eventoComDadoPessoalNoCodigo(c)), [], "acusou à toa: " + c);
  },
};

rodar("privacidade 49 (rodada 2)", C49N, N49);

test("privacidade 49: o molde não registra evento de uso com dado da pessoa (nem ferramenta de métrica); o que registra com e-mail, nome ou endereço da página é acusado", () => {
  for (const a of ARQUIVOS_DO_APP().concat([{ caminho: "index.html", texto: ler("index.html") }])) assert.deepEqual(N49.eventoComDadoPessoalNoCodigo(a.texto), [], a.caminho);
  assert.equal(N49.eventoComDadoPessoalNoCodigo("registrarEvento('x', { email: " + "usuario.email })").length, 1);
});

// ---------- Privacidade 50: o que a pessoa digita na busca não fica guardado ----------
const N50 = (() => { const m = nota("privacidade", 50); return { ...m, novoBuscador: (s) => m.criarBuscador(s) }; })();
const sup50 = (resposta = [{ id: 1, nome: "Ana", telefone: "1" }], atraso = () => 0) => ({ chamadas: [], async rpc(nome, args) { this.chamadas.push([nome, args]); await new Promise((ok) => setTimeout(ok, atraso(args.termo))); return { data: typeof resposta === "function" ? resposta(args.termo) : resposta, error: null }; } });
const endereco50 = (href) => { const hist = { state: { x: 1 }, trocas: [], replaceState(s, t, url) { this.trocas.push(url); } }; return { loc: { href }, hist }; };
const C50 = {
  "buscar manda o termo no corpo da chamada (rpc com argumentos, nunca no endereço), devolve a lista e não chama com termo curto": async (m) => {
    const s = sup50(); assert.deepEqual(plano(await m.buscar(s, "  Ana  ")), [{ id: 1, nome: "Ana", telefone: "1" }]); assert.deepEqual(plano(s.chamadas), [["buscar_clientes", { termo: "Ana" }]]);
    assert.deepEqual(plano(await m.buscar(s, "a")), []); assert.deepEqual(plano(await m.buscar(s, null)), []); assert.deepEqual(plano(await m.buscar(s, "   ")), []); assert.equal(s.chamadas.length, 1);
    await assert.rejects(m.buscar({ rpc: async () => ({ data: null, error: new Error("falhou") }) }, "Ana"), /falhou/);
  },
  "o termo vai limpo: NFC, sem invisível, com um espaço só e até 100 letras": async (m) => {
    const s = sup50(); await m.buscar(s, "Jose" + U(0x301) + U(0x200b) + "  " + U(0xa0) + "Silva" + U(0xad)); assert.deepEqual(plano(s.chamadas.at(-1)[1]), { termo: "Jos" + U(0xe9) + " Silva" });
    await m.buscar(s, "x".repeat(300)); assert.equal(s.chamadas.at(-1)[1].termo.length, 100); await m.buscar(s, U(0x200b) + "a" + U(0x200b)); assert.equal(s.chamadas.length, 2, "termo de uma letra depois de limpo não sai");
  },
  "a resposta lenta de um termo antigo não passa por cima da resposta do novo": async (m) => {
    const s = sup50((t) => [{ nome: t }], (t) => (t === "an" ? 120 : 5)), busca = m.novoBuscador(s); const [a, b] = await Promise.all([busca("an"), (async () => { await new Promise((ok) => setTimeout(ok, 10)); return busca("ana"); })()]);
    assert.equal(a, null, "a resposta velha ficou valendo"); assert.deepEqual(plano(b), [{ nome: "ana" }]);
  },
  "buscas recentes: as últimas cinco, sem repetir, só na memória, e esquecer limpa": (m) => {
    const r = m.criarRecentes(); r.lembrar("ana"); r.lembrar("bia"); r.lembrar("ana"); assert.deepEqual(plano(r.ver()), ["ana", "bia"]); for (const t of ["caio", "dani", "eva", "fabi", "g"]) r.lembrar(t); assert.deepEqual(plano(r.ver()), ["fabi", "eva", "dani", "caio", "ana"]); r.ver().push("x"); assert.equal(r.ver().length, 5); r.esquecer(); assert.deepEqual(plano(r.ver()), []);
  },
  "o link antigo com ?q= perde o termo no endereço (o resto fica) e o histórico daquela entrada é trocado": (m) => {
    const { loc, hist } = endereco50("https://app.exemplo.com/clientes?q=Ana+Souza&pagina=2#topo"); assert.equal(m.tirarTermoDoEndereco(loc, hist), "Ana Souza"); assert.deepEqual(hist.trocas, ["/clientes?pagina=2#topo"]);
    const b = endereco50("https://app.exemplo.com/?busca=a&termo=b&search=c"); assert.equal(m.tirarTermoDoEndereco(b.loc, b.hist), "a"); assert.deepEqual(b.hist.trocas, ["/"]);
  },
  "endereço sem termo não mexe no histórico": (m) => { const { loc, hist } = endereco50("https://app.exemplo.com/clientes?pagina=2"); assert.equal(m.tirarTermoDoEndereco(loc, hist), null); assert.deepEqual(hist.trocas, []); },
  "o termo também sai de uma rota por # (#/clientes?q=ana) e do nome escrito com maiúscula (Q=)": (m) => {
    const a = endereco50("https://app.exemplo.com/#/clientes?q=Ana%20Souza&pagina=2"); assert.equal(m.tirarTermoDoEndereco(a.loc, a.hist), "Ana Souza"); assert.deepEqual(a.hist.trocas, ["/#/clientes?pagina=2"]);
    const b = endereco50("https://app.exemplo.com/clientes?Q=ana"); assert.equal(m.tirarTermoDoEndereco(b.loc, b.hist), "ana"); assert.deepEqual(b.hist.trocas, ["/clientes"]);
    const c = endereco50("https://app.exemplo.com/#/busca?termo=x"); assert.equal(m.tirarTermoDoEndereco(c.loc, c.hist), "x"); assert.deepEqual(c.hist.trocas, ["/#/busca"]);
  },
  "o CI acha filtro com o termo, rpc com get, termo guardado no aparelho e termo no endereço da página": (m) => {
    const casos = ["const r = await supabase.from('cliente').select().ilike('nome', `%${termo}%`);", "await supabase.rpc('buscar_clientes', { termo }, { get: true });", "localStorage.setItem('buscas_recentes', JSON.stringify(lista));", "url.searchParams.set('q', termo);", "location.hash = '#/busca?q=' + termo;"];
    for (const c of casos) assert.equal(plano(m.buscaGuardadaNoCodigo(c)).length, 1, c);
  },
  "o CI acha .or com modelo de texto, fetch com ?q=, history.pushState e rpc com parênteses dentro dos argumentos": (m) => {
    const casos = ["const r = await supabase.from('cliente').select().or(`nome.ilike.%${termo}%,telefone.ilike.%${termo}%`);", "const r = await fetch('/buscar?q=' + termo);", "history.pushState({}, '', `?q=${termo}`);", "await supabase.rpc('buscar_clientes', { termo: t.trim() }, { get: true });"];
    for (const c of casos) assert.equal(plano(m.buscaGuardadaNoCodigo(c)).length, 1, c);
  },
  "o CI não acusa a busca certa nem o que está só em comentário": (m) => { assert.deepEqual(plano(m.buscaGuardadaNoCodigo("const { data } = await supabase.rpc('buscar_clientes', { termo: t });\nconst x = arr.filter((c) => c.nome.includes(a));\n// localStorage.setItem('buscas', 1)\n * supabase.rpc('x', {}, { get: true })\n")), []); },
};

rodar("privacidade 50", C50, N50);
const C50N = {
  "tab, quebra de linha, U+2028 e U+0085 viram espaço (não juntam as palavras) e a marca de tag some": async (m) => {
    const s = sup50(); for (const sep of ["\t", "\n", U(0x2028), U(0x85), U(0x2029), "\r\n"]) { await m.buscar(s, "Ana" + sep + "Souza"); assert.equal(s.chamadas.at(-1)[1].termo, "Ana Souza", JSON.stringify(sep)); }
    await m.buscar(s, "A" + U(0xe0041, 0xe007f) + "na" + U(0xe0100) + "Souza"); assert.equal(s.chamadas.at(-1)[1].termo, "AnaSouza"); await m.buscar(s, "Jo" + U(0xfeff) + "se"); assert.equal(s.chamadas.at(-1)[1].termo, "Jose");
  },
  "o corte em 100 conta letras inteiras: 150 emojis dão 100 emojis, sem par partido": async (m) => {
    const s = sup50(); await m.buscar(s, U(0x1f600).repeat(150)); const termo = s.chamadas.at(-1)[1].termo; assert.ok(termo.isWellFormed(), "meio par de letras"); assert.equal([...termo].length, 100);
    await m.buscar(s, "a" + U(0x1f600).repeat(100)); const t2 = s.chamadas.at(-1)[1].termo; assert.ok(t2.isWellFormed()); assert.equal([...t2].length, 100);
  },
  "o link antigo perde o termo em query, pesquisa, s, filtro, nome, cpf, q[] e #q=, e o resto do endereço fica como veio (~, %20)": (m) => {
    for (const href of ["https://a.com/?query=ana", "https://a.com/?pesquisa=ana", "https://a.com/?s=ana", "https://a.com/?filtro=ana", "https://a.com/?nome=ana", "https://a.com/?cpf=12345678909", "https://a.com/?q[]=ana", "https://a.com/?%71=ana", "https://a.com/#q=ana", "https://a.com/#/c?s=ana", "https://a.com/?q=a#/c?busca=b"]) {
      const { loc, hist } = endereco50(href); assert.notEqual(m.tirarTermoDoEndereco(loc, hist), null, href); assert.equal(hist.trocas.length, 1, href); assert.doesNotMatch(hist.trocas[0], /ana|12345678909|[?&#](q|s|query|filtro|nome|cpf)=/i, href + " -> " + hist.trocas[0]);
    }
    const a = endereco50("https://a.com/c?r=~1&q=x&t=a%20b+c#/rota?p=%7E"); assert.equal(m.tirarTermoDoEndereco(a.loc, a.hist), "x"); assert.deepEqual(a.hist.trocas, ["/c?r=~1&t=a%20b+c#/rota?p=%7E"]);
    const b = endereco50("https://a.com/#q=ana&p=2"); m.tirarTermoDoEndereco(b.loc, b.hist); assert.deepEqual(b.hist.trocas, ["/#p=2"]);
  },
  "a resposta superada que falha (rede) não rejeita; a resposta que vale e falha rejeita": async (m) => {
    const chamadas = []; const sup = { rpc: (n, a) => new Promise((ok, no) => chamadas.push({ a, ok, no })) }; const busca = m.criarBuscador(sup);
    const p1 = busca("ana1"), p2 = busca("ana2"); chamadas[0].no(new Error("rede")); chamadas[1].ok({ data: [1], error: null }); assert.equal(await p1, null); assert.deepEqual(plano(await p2), [1]);
    const p3 = busca("ana3"); chamadas[2].no(new Error("rede")); await assert.rejects(p3, /rede/);
  },
  "o CI acha o termo no endereço com os nomes novos (query, nome, pesquisa) e no #q=": (m) => {
    for (const c of ["const r = await fetch('/buscar?query=' + t);", "const r = await fetch('/clientes?nome=' + t);", "location.hash = '#q=' + termo;", "history.pushState({}, '', `#/c?s=${termo}`);", "url.searchParams.set('filtro', termo);"]) assert.equal(plano(m.buscaGuardadaNoCodigo(c)).length, 1, c);
  },
};
rodar("privacidade 50 (rodada 2)", C50N, N50);
test("privacidade 50: a chamada quebrada em duas ou três linhas é lida como uma só (e o achado vale na primeira linha), sem acusar o que está só em linhas vizinhas", () => {
  for (const c of ["await supabase.rpc('buscar_clientes', { termo: t },\n  { get: true });", "localStorage.setItem(\n  'buscas', t);", "const r = await fetch(\n  '/buscar?q=' + t);", "history.pushState({}, '',\n  `?q=${termo}`);", "const r = await supabase.from('c').select().ilike(\n  'nome',\n  `%${termo}%`\n);"])
    assert.deepEqual(plano(N50.buscaGuardadaNoCodigo(c)).map((x) => x.linha), [1], c);
  assert.deepEqual(plano(N50.buscaGuardadaNoCodigo("const a = 1;\nlocalStorage.setItem(\n  'buscas', t);")).map((x) => x.linha), [2], "a linha certa");
  assert.deepEqual(plano(N50.buscaGuardadaNoCodigo("localStorage.getItem('tema');\nconst r = buscar(termo);\nfunc(\n  a,\n  b);")), [], "linhas vizinhas que fecham os parênteses não se misturam");
  assert.deepEqual(plano(N50.buscaGuardadaNoCodigo("foo(\n  // localStorage.setItem('buscas', t)\n  a);")), [], "comentário dentro da chamada");
});


// `// busca-ok: motivo` na linha: lida à mão, não guarda busca (a palavra "buscar" de fetch parece "busca").
const SEM_BUSCA_OK = (t) => t.split("\n").map((l) => (/\/\/ busca-ok: \S/.test(l) ? "" : l)).join("\n");
test("privacidade 50: o molde não guarda busca no aparelho nem no endereço (a única linha parecida é de fetch e está marcada), e a marca sem motivo não vale", () => {
  for (const a of ARQUIVOS_DO_APP()) assert.deepEqual(N50.buscaGuardadaNoCodigo(SEM_BUSCA_OK(a.texto)), [], a.caminho);
  const achados = ARQUIVOS_DO_APP().filter((a) => N50.buscaGuardadaNoCodigo(a.texto).length > 0).map((a) => a.caminho);
  assert.deepEqual(achados, ["src/novidades.js"], "a marca só existe onde a nota acusa à toa");
  assert.equal(N50.buscaGuardadaNoCodigo(SEM_BUSCA_OK("localStorage.setItem('buscas', t); // busca-ok:")).length, 1, "sem motivo não vale");
  assert.equal(N50.buscaGuardadaNoCodigo(SEM_BUSCA_OK("localStorage.setItem('buscas', t); // busca-ok: só o idioma")).length, 0);
});



// ---------- Privacidade 52: o aparelho esquece o dado pessoal ----------
const N52 = nota("privacidade", 52);
const LISTA52 = [{ lugar: "localstorage", chave: "sb-*-auth-token" }, { lugar: "localstorage", chave: "tema" }, { lugar: "localstorage", chave: "limpeza_pendente" }, { lugar: "sessionstorage", chave: "rascunho-*" }, { lugar: "indexeddb", chave: "app-dados" }, { lugar: "cache", chave: "app-v*" }];
const C52CI = {
  "acha no código o que é guardado fora da lista e passa o que está nela (nome literal, constante e modelo com ${})": (m) => {
    const fonte = "const BANCO = 'app-dados';\nlocalStorage.setItem('tema', 'claro');\nsessionStorage.setItem(`rascunho-${id}`, t);\nindexedDB.open(BANCO, 1);\ncaches.open('app-v3');\nlocalStorage.setItem('ficha_cliente', x);\nsessionStorage.setItem('buscas', x);\nindexedDB.open('outro');\ncaches.open('dados');\n";
    assert.deepEqual(plano(m.guardadoForaDoCatalogo(fonte, LISTA52)).map((p) => p.lugar + ":" + p.chave), ["localstorage:ficha_cliente", "sessionstorage:buscas", "indexeddb:outro", "cache:dados"]);
  },
  "nome montado em tempo de execução pede conferência à mão": (m) => { const r = plano(m.guardadoForaDoCatalogo("localStorage.setItem('c_' + id, x);\n", LISTA52)); assert.equal(r.length, 1); assert.match(r[0].problema, /montado/); },
  "escrita por colchetes, por propriedade, cookie e openDB também são achados": (m) => {
    const r = plano(m.guardadoForaDoCatalogo("localStorage['ficha'] = x;\nlocalStorage.ultimo = y;\nsessionStorage['rascunho-9'] = z;\nawait openDB('clientes', 1);\ndocument.cookie = 'a=1';\n", LISTA52));
    assert.deepEqual(r.map((p) => p.lugar + ":" + p.chave), ["localstorage:ficha", "localstorage:ultimo", "indexeddb:clientes", "cookie:document.cookie"]);
  },
  "linha de comentário não gera alarme, e comparar com == não é escrita": (m) => { assert.deepEqual(plano(m.guardadoForaDoCatalogo("// localStorage.setItem('ficha', x)\n * sessionStorage['y'] = 1\nif (localStorage.tema == 'claro') {}\nif (localStorage['tema'] === 'claro') {}\n", LISTA52)), []); },
};

rodar("privacidade 52 (conferência do código)", C52CI, N52);
const loja52 = (init = {}, cheio = () => false) => { const d = new Map(Object.entries(init)); return { get length() { return d.size; }, key: (i) => [...d.keys()][i] ?? null, getItem: (k) => d.get(k) ?? null, setItem(k, v) { if (cheio(d)) throw Object.assign(new Error("cheio"), { name: "QuotaExceededError" }); d.set(k, String(v)); }, removeItem: (k) => { d.delete(k); }, _d: d }; };
const G52 = [{ lugar: "localstorage", chave: "cliente:*", apaga_ao_sair: true }, { lugar: "indexeddb", chave: "app-dados", apaga_ao_sair: true }];
const sair52n = (m, a, extra = {}) => { const c = { signOut: 0, irPara: 0 }; return m.sairDaConta({ supabase: { auth: { signOut: async () => { c.signOut++; } } }, guardados: G52, irPara: () => { c.irPara++; }, a, prazo: 100, espera: 30, ...extra }).then((r) => ({ r, c })); };
const bancoQueFica = () => ({ deleteDatabase() { const req = {}; setTimeout(() => req.onblocked?.(), 0); return req; } });
const C52N = {
  "armazenamento cheio: a marca não cabe, mas a saída não rejeita: sai do login, apaga o dado e vai ao login": async (m) => {
    const ls = loja52({ "cliente:ana": "x", "cliente:bia": "y", tema: "claro" }, () => true), a = { localStorage: ls, sessionStorage: loja52(), indexedDB: { deleteDatabase() { const r = {}; setTimeout(() => r.onsuccess?.(), 0); return r; } } };
    const { r, c } = await sair52n(m, a); assert.equal(c.signOut, 1); assert.equal(c.irPara, 1); assert.deepEqual([...ls._d.keys()], ["tema"]); assert.equal(r.falhas.length + r.pendentes.length, 0);
  },
  "apaga primeiro e marca depois: com o armazenamento cheio e um banco que ficou, a marca entra assim que o espaço volta": async (m) => {
    const ls = loja52({ "cliente:ana": "x", "cliente:bia": "y", tema: "claro" }, (d) => d.size >= 3), a = { localStorage: ls, sessionStorage: loja52(), indexedDB: bancoQueFica() };
    const { r } = await sair52n(m, a); assert.equal(r.pendentes.length, 1); assert.equal(ls.getItem("limpeza_pendente"), "1", "a marca devia existir: o banco local ficou"); assert.deepEqual([...ls._d.keys()].sort(), ["limpeza_pendente", "tema"]);
  },
  "a chave com * casa o que tem quebra de linha, U+2028 e espaço no fim": async (m) => {
    const ls = loja52({ ["cliente:Ana\nSouza"]: "1", ["cliente:A" + U(0x2028) + "B"]: "2", "cliente:Bia ": "3", "cliente:ok": "4", tema: "claro" }); const r = await m.limparAparelho(G52.slice(0, 1), { localStorage: ls, sessionStorage: loja52() });
    assert.deepEqual([...ls._d.keys()], ["tema"]); assert.equal(r.apagados.length, 4);
  },
  "sem indexedDB.databases() o padrão com * fica pendente (não dá como apagado) e a marca não sai": async (m) => {
    const a = { localStorage: loja52({ limpeza_pendente: "1" }), sessionStorage: loja52(), indexedDB: { deleteDatabase() { throw new Error("não devia apagar nada"); } } }; const g = [{ lugar: "indexeddb", chave: "app-*", apaga_ao_sair: true }];
    const r = await m.limparAparelho(g, a); assert.equal(r.pendentes.length, 1); assert.equal(r.falhas.length, 0); assert.equal(await m.terminarLimpezaPendente(g, a), true); assert.equal(a.localStorage.getItem("limpeza_pendente"), "1", "a marca saiu sem apagar");
  },
  "o conferidor do CI acha setItem com espaço, ?.setItem, Object.assign, colchetes com texto, cópia do armazenamento numa variável e Dexie, e não acusa o que já estava certo": (m) => {
    for (const c of ["localStorage.setItem ('seg', 1)", "localStorage?.setItem('seg', 1)", "Object.assign(localStorage, { seg: 1 })", "window['localStorage'].setItem('tema', 'x')", "const s = localStorage;", "const s = window.sessionStorage;", "const db = new Dexie('seg');", "self.localStorage.seg2 = 1", "localStorage .setItem('seg',1)"])
      assert.ok(m.guardadoForaDoCatalogo(c, LISTA52).length >= 1, "passou: " + c);
    for (const c of ["localStorage.setItem('tema', 'claro');", "if (x === localStorage) {}", "const igual = a == localStorage;", "localStorage.getItem('seg');", "// const s = localStorage;\n", "const lista = Object.assign({}, outra);"]) assert.deepEqual(plano(m.guardadoForaDoCatalogo(c, LISTA52)), [], "acusou à toa: " + c);
  },
};

rodar("privacidade 52", C52N, N52);
test("privacidade 52: o cache marcado sai (só o que casa), o sessionStorage é o da lista e não o do localStorage, e a falha de uma chave é contada e deixa a marca", async () => {
  const apagou = [], a = { localStorage: loja52({ "cliente:a": "1", "app-v1": "x" }), sessionStorage: loja52({ "cliente:a": "2", outra: "3" }), caches: { keys: async () => ["app-v1", "app-v2", "outro"], delete: async (n) => { apagou.push(n); return true; } } };
  const r = await N52.limparAparelho([{ lugar: "cache", chave: "app-v*", apaga_ao_sair: true }, { lugar: "sessionstorage", chave: "cliente:*", apaga_ao_sair: true }, { lugar: "cache", chave: "outro", apaga_ao_sair: false }], a);
  assert.deepEqual(apagou, ["app-v1", "app-v2"], "o cache que a lista manda sair, só ele"); assert.deepEqual([...a.sessionStorage._d.keys()], ["outra"]); assert.deepEqual([...a.localStorage._d.keys()].sort(), ["app-v1", "cliente:a"], "o localStorage não foi tocado"); assert.equal(r.apagados.length, 3);
  const b = { localStorage: loja52({ "cliente:a": "1" }), sessionStorage: loja52({ "cliente:a": "2" }) };
  await N52.limparAparelho([{ lugar: "localstorage", chave: "cliente:*", apaga_ao_sair: true }], b); assert.deepEqual([...b.localStorage._d.keys()], []); assert.deepEqual([...b.sessionStorage._d.keys()], ["cliente:a"], "o sessionStorage não foi tocado");
  const ruim = loja52({ "cliente:x": "1" }); ruim.removeItem = () => { throw new Error("travou"); };
  const f = await N52.limparAparelho([G52[0]], { localStorage: ruim, sessionStorage: loja52() }); assert.equal(f.falhas.length, 1); assert.match(f.falhas[0], /travou/);
  const { r: saida } = await sair52n(N52, { localStorage: ruim, sessionStorage: loja52() }); assert.equal(saida.falhas.length, 1); assert.equal(ruim.getItem("limpeza_pendente"), "1", "com falha a marca fica");
});

test("privacidade 52: a marca de limpeza pendente sai quando tudo foi apagado (na saída e na abertura) e a abertura sem marca não apaga nada", async () => {
  const banco = { deleteDatabase() { const q = {}; setTimeout(() => q.onsuccess?.(), 0); return q; } };
  const ls = loja52({ "cliente:a": "1", tema: "claro" }), { r } = await sair52n(N52, { localStorage: ls, sessionStorage: loja52(), indexedDB: banco });
  assert.equal(r.falhas.length + r.pendentes.length, 0); assert.equal(ls.getItem("limpeza_pendente"), null, "saída que deu certo tira a marca"); assert.deepEqual([...ls._d.keys()], ["tema"]);
  const aberta = loja52({ limpeza_pendente: "1", "cliente:b": "2", tema: "claro" }); assert.equal(await N52.terminarLimpezaPendente(G52, { localStorage: aberta, sessionStorage: loja52(), indexedDB: banco }), true);
  assert.equal(aberta.getItem("limpeza_pendente"), null, "abertura que terminou a limpeza tira a marca"); assert.deepEqual([...aberta._d.keys()], ["tema"]);
  const presa = loja52({ limpeza_pendente: "1", "cliente:c": "3" }); assert.equal(await N52.terminarLimpezaPendente(G52, { localStorage: presa, sessionStorage: loja52(), indexedDB: bancoQueFica() }, { espera: 30 }), true); assert.equal(presa.getItem("limpeza_pendente"), "1", "banco que ficou: a marca fica");
  const semMarca = loja52({ "cliente:d": "4" }); assert.equal(await N52.terminarLimpezaPendente(G52, { localStorage: semMarca, sessionStorage: loja52(), indexedDB: banco }), false); assert.deepEqual([...semMarca._d.keys()], ["cliente:d"], "sem marca não apaga");
});

test("privacidade 52: sair da conta avisa as outras abas, que fecham o banco; outra mensagem, e depois de desligar o ouvinte, não fecham nada", async () => {
  const canais = []; class Canal { constructor(nome) { this.nome = nome; canais.push(this); } postMessage(d) { for (const c of canais) if (c !== this && !c.fechado && c.nome === this.nome) c.onmessage?.({ data: d }); } close() { this.fechado = true; } }
  let fechou = 0; const parar = N52.ouvirSaidaEmOutraAba(() => fechou++, { BroadcastChannel: Canal }), outra = new Canal("conta");
  outra.postMessage("outra coisa"); assert.equal(fechou, 0, "só a mensagem 'saiu' fecha"); outra.postMessage("saiu"); assert.equal(fechou, 1);
  await N52.sairDaConta({ supabase: { auth: { signOut: async () => {} } }, guardados: [], a: { localStorage: loja52(), sessionStorage: loja52(), BroadcastChannel: Canal } }); assert.equal(fechou, 2, "sair da conta avisa as outras abas");
  parar(); outra.postMessage("saiu"); assert.equal(fechou, 2, "ouvinte desligado");
  assert.equal(typeof N52.ouvirSaidaEmOutraAba(() => {}, {})(), "undefined", "sem BroadcastChannel não quebra");
});

test("privacidade 52: o armazenamento com outro nome (guardar.setItem), indexedDB?.open, cookieStore e a chamada quebrada em duas linhas também são vistos", () => {
  const ve = (t) => plano(N52.guardadoForaDoCatalogo(t, LISTA52)).map((p) => p.lugar + ":" + p.chave);
  assert.deepEqual(ve("guardar.setItem('ficha_cliente', x);"), ["localstorage:ficha_cliente"]);
  assert.deepEqual(ve("armazem?.setItem('ficha', x);"), ["localstorage:ficha"]);
  assert.deepEqual(ve("guardar.setItem('tema', 'claro');"), [], "nome que está na lista");
  assert.equal(ve("guardar.setItem(chave, x);").length, 1, "nome montado: confira à mão");
  assert.deepEqual(ve("indexedDB?.open('outro', 1);"), ["indexeddb:outro"]);
  assert.deepEqual(ve("raiz.indexedDB\n  .open('outro');"), []);   // ponto no começo da linha de baixo: o conferidor lê a chamada na linha que abre os parênteses; sem parêntese aberto, é o limite conhecido
  assert.equal(plano(N52.guardadoForaDoCatalogo("cookieStore.set('a', 'b');", LISTA52)).length, 1);
  assert.equal(plano(N52.guardadoForaDoCatalogo("await cookieStore?.set({ name: 'a', value: 'b' });", LISTA52)).length, 1);
  assert.deepEqual(ve("localStorage.setItem(\n  'ficha', x);"), ["localstorage:ficha"]);
  assert.deepEqual(ve("caches.open(\n  'dados');"), ["cache:dados"]);
  assert.deepEqual(plano(N52.guardadoForaDoCatalogo("a(\n  localStorage.setItem('ficha', x));", LISTA52)).map((p) => p.linha), [2], "o achado vale na linha onde ele está");
  assert.deepEqual(ve("localStorage.setItem('tema',\n  'claro');\nconst z = f(\n  1);"), [], "chamada que já está na lista, quebrada");
});


// O que o molde guarda no aparelho está em docs/guardado-no-aparelho.json (lugar, nome, arquivo que escreve, se sai com o dado pessoal e por quê). A chave {PREFIXO} é o PREFIXO_APP de src/versao.js.
const PREFIXO_APP = /PREFIXO_APP = "([^"]+)"/.exec(ler("src/versao.js"))[1];
const CATALOGO = JSON.parse(ler("docs/guardado-no-aparelho.json"));
const GUARDADOS = CATALOGO.map((g) => ({ ...g, chave: g.nome.replace("{PREFIXO}", PREFIXO_APP) })); // a nota espera o campo "chave"; no JSON é "nome" para o conferidor de segredos não ler "{PREFIXO}:..." como chave
const ONDE = { localStorage: "localstorage", sessionStorage: "sessionstorage", indexedDB: "indexeddb", caches: "cache" };
// A nota acusa "nome montado: confira à mão" quando o nome vem de variável; aceito só se o arquivo está no catálogo para aquele lugar.
const foraDoCatalogo = (arquivos, guardados) => arquivos.flatMap((a) => N52.guardadoForaDoCatalogo(a.texto, guardados)
  .filter((p) => !(/nome montado/.test(p.problema) && guardados.some((g) => g.arquivo === a.caminho && g.lugar === p.lugar)))
  .map((p) => a.caminho + ":" + p.linha + ": " + p.lugar + " " + p.chave + " (" + p.problema + ")"));

test("privacidade 52: tudo o que o molde grava no aparelho (localStorage, sessionStorage, IndexedDB, cache) está no catálogo, e cada entrada do catálogo ainda existe no arquivo que cita", () => {
  assert.deepEqual(foraDoCatalogo(ARQUIVOS_DO_APP(), GUARDADOS), []);
  for (const g of CATALOGO) {
    assert.ok(typeof g.apaga_ao_sair === "boolean" && g.motivo && g.motivo.length > 15 && ["localstorage", "sessionstorage", "indexeddb", "cache"].includes(g.lugar), "entrada sem motivo ou com lugar torto: " + g.nome);
    const f = ARQUIVOS_DO_APP().find((a) => a.caminho === g.arquivo); assert.ok(f, "o arquivo do catálogo não existe: " + g.arquivo);
    const resto = g.nome.replace("{PREFIXO}", "").replace(/^\W+|\W+$/g, ""); // nome escrito por variável (guardar.setItem) a nota não vê: vale o nome no texto do arquivo
    assert.ok((resto ? f.texto.includes(resto) : N52.guardadoForaDoCatalogo(f.texto, []).some((p) => p.lugar === g.lugar)), "entrada que não vale mais (o arquivo não grava em " + g.lugar + "): " + g.nome);
  }
  assert.ok(ONDE.localStorage);
});

test("privacidade 52: no catálogo do molde, o que é dado do usuário sai ao sair da conta e o que é só do aparelho (tema, convite, sessão do convite, novidades, cache) fica, cada um no lugar certo", () => {
  const ESPERADO = [["indexeddb", "{PREFIXO}", true], ["localstorage", "{PREFIXO}:rascunho:*", true], ["localstorage", "familia:tema", false], ["localstorage", "{PREFIXO}:instalar.*", false], ["sessionstorage", "{PREFIXO}:instalar.sessao", false], ["localstorage", "{PREFIXO}:persist-pedido", false], ["localstorage", "{PREFIXO}:versao-vista", false], ["cache", "{PREFIXO}-*", false]];
  for (const [lugar, nome, sai] of ESPERADO) { const g = CATALOGO.find((x) => x.nome === nome); if (g) assert.deepEqual([g.lugar, g.apaga_ao_sair], [lugar, sai], "catálogo trocado: " + nome); }   // o app herdeiro pode ter tirado ou acrescentado entradas; as que ficaram não mudam de lugar nem de destino
});

test("privacidade 52: gravação nova fora do catálogo é acusada (exemplo com o defeito), inclusive em arquivo que o catálogo já cita para outro lugar", () => {
  const um = (texto, caminho = "src/novo.js") => foraDoCatalogo([{ caminho, texto }], GUARDADOS);
  assert.equal(um("localStorage.setItem('ficha_cliente', x);").length, 1);
  assert.equal(um("sessionStorage.setItem(nome, x);").length, 1, "nome montado em arquivo que o catálogo não cita");
  assert.equal(um("localStorage.setItem(chave, x);", "src/tema.js").length, 0, "nome montado em arquivo do catálogo para o mesmo lugar");
  assert.equal(um("sessionStorage.setItem(chave, x);", "src/tema.js").length, 1, "o tema só cita localStorage: sessionStorage nele é acusado");
  assert.equal(um("indexedDB.open('outro-banco', 1);").length, 1);
  assert.equal(um("caches.open('dados');").length, 1);
  assert.equal(um("document.cookie = 'a=1';").length, 1);
  assert.equal(um("localStorage.setItem('" + PREFIXO_APP + ":rascunho:ficha', x);").length, 0, "nome que está no catálogo");
});

test("privacidade 52: o que sai com o dado pessoal sai (rascunho e itens) e o que é só do aparelho fica (tema, convite, novidades), com a marca de limpeza pendente se algo não saiu", async () => {
  const dados = new Map([[PREFIXO_APP + ":rascunho:ficha-nova", "{}"], [PREFIXO_APP + ":rascunho:outra", "{}"], ["familia:tema", "escuro"], [PREFIXO_APP + ":instalar.usos", "3"], [PREFIXO_APP + ":versao-vista", "0.5.0"]]);
  const ls = { get length() { return dados.size; }, key: (i) => [...dados.keys()][i] ?? null, getItem: (k) => dados.get(k) ?? null, setItem: (k, v) => { dados.set(k, String(v)); }, removeItem: (k) => { dados.delete(k); } };
  const apagou = [];
  const banco = { deleteDatabase(n) { apagou.push(n); const r = {}; setTimeout(() => r.onsuccess?.(), 0); return r; } };
  const r = await N52.limparAparelho(GUARDADOS, { localStorage: ls, sessionStorage: { length: 0, key: () => null, removeItem() {} }, indexedDB: banco, caches: { keys: async () => [PREFIXO_APP + "-0.5.0"], delete: async () => true } });
  assert.deepEqual([...dados.keys()].sort(), ["familia:tema", PREFIXO_APP + ":instalar.usos", PREFIXO_APP + ":versao-vista"].sort());
  assert.deepEqual(apagou, [PREFIXO_APP]); assert.deepEqual(r.falhas, []); assert.deepEqual(r.pendentes, []);
  assert.equal(r.apagados.filter((x) => x.includes("rascunho")).length, 2);
});
