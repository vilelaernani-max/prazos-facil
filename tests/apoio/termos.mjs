// Termos proibidos nos textos (0.10.0, docs/spec/0.10.0.md, CA-100-10 a CA-100-12). Funções puras e a varredura dos catálogos e do HTML.
// A lista é dado: `termos-proibidos.json` (do molde) e, se existir, `termos-proibidos-do-app.json` (do app herdeiro; o molde não traz esse arquivo).
// Cada termo: { proibido, use, motivo, exceto?: [chave], idiomas?: [código] }. Palavra inteira, sem diferenciar maiúscula nem acento.
import { readFileSync, readdirSync, existsSync } from "node:fs";
import vm from "node:vm";
import path from "node:path";

const LETRA = "\\p{L}\\p{N}";

export function normalizar(texto) {
  return String(texto).normalize("NFD").replace(/\p{M}+/gu, "").toLowerCase().replace(/\s+/g, " ");
}

// Confere a lista: texto com sentido, sem repetição, e a sugestão não pode ser ela mesma proibida.
export function conferirLista(termos) {
  const erros = [], vistos = new Set();
  if (!Array.isArray(termos) || !termos.length) return ["a lista de termos está vazia ou não é uma lista"];
  termos.forEach((t, i) => {
    const onde = "termo " + (i + 1) + (t && t.proibido ? ' "' + t.proibido + '"' : "");
    if (!t || typeof t.proibido !== "string" || !normalizar(t.proibido).trim()) { erros.push(onde + ": falta `proibido`"); return; }
    if (typeof t.use !== "string" || !t.use.trim()) erros.push(onde + ": falta `use`");
    if (typeof t.motivo !== "string" || t.motivo.trim().split(/\s+/).length < 3) erros.push(onde + ": `motivo` com pelo menos 3 palavras");
    if (t.exceto !== undefined && !(Array.isArray(t.exceto) && t.exceto.every((x) => typeof x === "string"))) erros.push(onde + ": `exceto` é uma lista de chaves");
    if (t.idiomas !== undefined && !(Array.isArray(t.idiomas) && t.idiomas.length && t.idiomas.every((x) => typeof x === "string"))) erros.push(onde + ": `idiomas` é uma lista de códigos");
    const n = normalizar(t.proibido).trim();
    if (vistos.has(n)) erros.push(onde + ": repetido");
    vistos.add(n);
  });
  for (const t of termos) for (const u of termos) {
    if (t && u && typeof t.use === "string" && typeof u.proibido === "string" && casa(t.use, u.proibido)) erros.push('"' + t.proibido + '": o `use` ("' + t.use + '") traz o termo proibido "' + u.proibido + '"');
  }
  return erros;
}

function casa(texto, termo) {
  const re = new RegExp("(?<![" + LETRA + "])" + normalizar(termo).trim().replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/ /g, "\\s+") + "(?![" + LETRA + "])", "u");
  return re.test(normalizar(texto));
}

// textos: [{ arquivo, chave, texto, idioma }]. Devolve uma acusação por texto e termo.
export function acharTermos(textos, termos) {
  const achados = [];
  for (const x of textos) for (const t of termos) {
    if (t.idiomas && !t.idiomas.includes(x.idioma)) continue;
    if ((t.exceto || []).includes(x.chave) || (x.base && t.exceto && t.exceto.includes(x.base))) continue;
    if (typeof x.texto === "string" && casa(x.texto, t.proibido)) achados.push({ arquivo: x.arquivo, chave: x.chave, termo: t.proibido, use: t.use, motivo: t.motivo });
  }
  return achados;
}

export function formatarTermos(achados) {
  return achados.map((a) => 'termo proibido "' + a.termo + '" em ' + a.arquivo + ", " + (a.chave.startsWith("linha ") ? a.chave : 'chave "' + a.chave + '"') + ': use "' + a.use + '" (' + a.motivo + ")").join("\n");
}

// Todos os valores de um catálogo (texto e cada forma de plural).
export function textosDoCatalogo(arquivo, idioma, catalogo) {
  const saida = [];
  for (const [chave, v] of Object.entries(catalogo)) {
    if (typeof v === "string") saida.push({ arquivo, chave, texto: v, idioma });
    else if (v && typeof v === "object") for (const [forma, f] of Object.entries(v)) saida.push({ arquivo, chave: chave + "[" + forma + "]", base: chave, texto: f, idioma });
  }
  return saida;
}

// Textos que a pessoa lê num HTML: texto dos elementos (title incluído) e, nas tags, os atributos title, aria-label, aria-description, placeholder, alt, value e label
// (maiúscula, aspas simples ou sem aspas valem) e o content do meta de descrição ou de título, em qualquer ordem. Fora: script, style e comentário.
const ATRIBUTOS = /^(?:title|aria-label|aria-description|aria-placeholder|aria-roledescription|placeholder|alt|value|label)$/i;
const META_DE_TEXTO = /^(?:description|application-name|apple-mobile-web-app-title|og:title|og:description|og:site_name|twitter:title|twitter:description)$/i;
export function textosDoHtml(arquivo, idioma, html) {
  const limpo = html.replace(/<!--[\s\S]*?-->|<script\b[\s\S]*?<\/script>|<style\b[\s\S]*?<\/style>/gi, (m) => m.replace(/[^\n]/g, " "));
  const linha = (i) => "linha " + (limpo.slice(0, i).split("\n").length);
  const saida = [];
  for (const m of limpo.matchAll(/>([^<]+)</g)) if (m[1].trim()) saida.push({ arquivo, chave: linha(m.index + 1), texto: m[1], idioma });
  for (const tag of limpo.matchAll(/<([a-zA-Z][^\s>/]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>/g)) {
    const attrs = [...tag[2].matchAll(/([^\s"'<>/=]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g)].map((a) => ({ nome: a[1], valor: a[2] ?? a[3] ?? a[4], i: tag.index + 1 + tag[1].length + a.index }));
    const meta = tag[1].toLowerCase() === "meta" && attrs.some((a) => /^(?:name|property)$/i.test(a.nome) && META_DE_TEXTO.test(a.valor.trim()));
    for (const a of attrs) if (ATRIBUTOS.test(a.nome) || (meta && /^content$/i.test(a.nome))) saida.push({ arquivo, chave: linha(a.i), texto: a.valor, idioma });
  }
  return saida;
}

// Textos de um JSON da página (novidades.json, manifest.webmanifest): os campos que a pessoa lê. `campos` = nomes dos campos de texto; em novidades, cada item de `linhas`.
export function textosDoJson(arquivo, idioma, dado, campos = ["name", "short_name", "description", "linhas"]) {
  const saida = [];
  const andar = (v, caminho, campo) => {
    if (typeof v === "string") { if (campo) saida.push({ arquivo, chave: caminho, texto: v, idioma }); }
    else if (Array.isArray(v)) v.forEach((x, i) => andar(x, caminho + "[" + (i + 1) + "]", campo));
    else if (v && typeof v === "object") for (const [k, x] of Object.entries(v)) andar(x, caminho ? caminho + "." + k : k, campos.includes(k));
  };
  andar(dado, "", false);
  return saida;
}

const ARQUIVOS_DE_TERMOS = ["termos-proibidos.json", "termos-proibidos-do-app.json", "termos-proibidos-do-app.exemplo.json"];

// Lê uma lista dizendo QUAL arquivo está torto (JSON inválido, vazio, sem `termos`).
function lerLista(pasta, nome) {
  let dado;
  try { dado = JSON.parse(readFileSync(path.join(pasta, nome), "utf8")); }
  catch (e) { throw new Error(nome + ": " + (e instanceof SyntaxError ? "JSON inválido (" + e.message + ")" : "não foi possível ler (" + e.message + ")")); }
  if (!dado || !Array.isArray(dado.termos) || !dado.termos.length) throw new Error(nome + ': a lista `termos` está vazia ou ausente');
  return dado.termos;
}

export function listaDoMolde(pastaDosTermos) { return lerLista(pastaDosTermos, "termos-proibidos.json"); }

// Molde + app (se `termos-proibidos-do-app.json` existir).
export function listaDoApp(pastaDosTermos) {
  const extra = existsSync(path.join(pastaDosTermos, "termos-proibidos-do-app.json")) ? lerLista(pastaDosTermos, "termos-proibidos-do-app.json") : [];
  return [...listaDoMolde(pastaDosTermos), ...extra];
}

// Erros de configuração: arquivo com nome parecido que ninguém lê, JSON torto (diz qual), `idiomas` com código que não existe em src/idiomas e `exceto` com chave que não existe nos catálogos.
export function conferirApoio(pastaDosTermos, pastaDosIdiomas) {
  const erros = [];
  for (const n of readdirSync(pastaDosTermos)) if (/termo|proibid/i.test(n) && /\.json$/i.test(n) && !ARQUIVOS_DE_TERMOS.includes(n)) erros.push(n + ": nome fora do padrão, ninguém lê este arquivo (os nomes são " + ARQUIVOS_DE_TERMOS.slice(0, 2).join(" e ") + ")");
  const codigos = readdirSync(pastaDosIdiomas).filter((n) => n.endsWith(".js")).map((n) => n.replace(/\.js$/, ""));
  const chaves = new Set(codigos.flatMap((c) => Object.entries(catalogoDe(path.join(pastaDosIdiomas, c + ".js"))).flatMap(([k, v]) => [k, ...(v && typeof v === "object" ? Object.keys(v).map((f) => k + "[" + f + "]") : [])])));
  for (const nome of ARQUIVOS_DE_TERMOS.filter((n) => n !== "termos-proibidos-do-app.exemplo.json" && existsSync(path.join(pastaDosTermos, n)))) {
    let termos;
    try { termos = lerLista(pastaDosTermos, nome); } catch (e) { erros.push(e.message); continue; }
    for (const t of termos) {
      for (const c of (t && Array.isArray(t.idiomas) ? t.idiomas : [])) if (!codigos.includes(c)) erros.push(nome + ': termo "' + t.proibido + '": idioma "' + c + '" não existe em src/idiomas (' + codigos.join(", ") + ")");
      for (const k of (t && Array.isArray(t.exceto) ? t.exceto : [])) if (!chaves.has(k)) erros.push(nome + ': termo "' + t.proibido + '": a chave de `exceto` "' + k + '" não existe em nenhum catálogo');
    }
  }
  return erros;
}

// Lê o catálogo do arquivo (sem o cache do require: a prova planta o termo e lê de novo).
function catalogoDe(arquivo) {
  const modulo = { exports: {} };
  vm.runInNewContext(readFileSync(arquivo, "utf8"), { module: modulo });
  return modulo.exports;
}

// Todos os catálogos de uma pasta (src/idiomas/*.js), sem escolher idioma.
export function varrerCatalogos(pasta, termos) {
  const textos = readdirSync(pasta).filter((n) => n.endsWith(".js")).sort().flatMap((n) => textosDoCatalogo(path.relative(process.cwd(), path.join(pasta, n)) || n, n.replace(/\.js$/, ""), catalogoDe(path.join(pasta, n))));
  return acharTermos(textos, termos);
}
