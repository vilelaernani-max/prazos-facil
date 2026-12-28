// Verificador de texto solto (critérios 13 e 14 da spec 0.3.0). Funções puras: recebem o texto do arquivo
// e devolvem acusações { arquivo, linha, motivo, texto }. Assim rodam contra os arquivos do molde e contra
// exemplos com defeito (tests/textos.test.mjs prova que o verificador pega).

// Texto que não é frase de tela e por isso passa mesmo sendo uma palavra com maiúscula (lista curta, cada um com motivo).
export const LIBERADOS = {
  Escape: "nome da tecla que o navegador manda em KeyboardEvent.key",
  Enter: "nome da tecla que o navegador manda em KeyboardEvent.key",
  QuotaExceededError: "nome do erro de disco cheio que o navegador devolve (DOMException.name)"
};

const CHAVE = /^[a-z][a-z0-9-]*(\.[a-z][a-z0-9-]*)+$/;
const MARCADOR = /\{([a-z][a-zA-Z0-9]*)\}/g;
const ACENTO = /[À-ÖØ-öø-ſ]/;
const PALAVRA = /^\p{L}[\p{L}'’-]*$/u;
const PALAVRA_CAPITAL = /^\p{Lu}\p{Ll}/u;

// ---------- JS: separa comentários, expressões regulares e textos literais ----------
const ANTES_DE_REGEX = new Set(["", "(", ",", "=", ":", "[", "!", "&", "|", "?", "{", "}", ";", "+", "-", "*", "%", "<", ">", "~", "^"]);
const PALAVRAS_ANTES_DE_REGEX = /(?:^|[^\w$])(return|typeof|case|in|of|delete|void|throw|new)$/;

function decodificar(cru) {
  return cru.replace(/\\u\{([0-9a-fA-F]+)\}|\\u([0-9a-fA-F]{4})|\\x([0-9a-fA-F]{2})|\\([\s\S])/g, (_, a, b, c, d) => {
    if (a || b || c) return String.fromCodePoint(parseInt(a || b || c, 16));
    return ({ n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v", 0: "\0" })[d] ?? d;
  });
}

export function lerJS(texto) {
  const literais = [];
  const comentarios = new Map(); // linha -> texto do comentário de linha
  let codigo = "";
  let linha = 1;
  let ultimo = ""; // último caractere significativo de código
  let ultimas = ""; // últimos caracteres de código, para ver a palavra antes de "/"

  function marcar(c) { if (c === "\n") linha++; }

  function varrer(i, emModelo) {
    let chaves = 0;
    while (i < texto.length) {
      const c = texto[i], n = texto[i + 1];
      if (c === "/" && n === "/") {
        const ini = i; while (i < texto.length && texto[i] !== "\n") i++;
        const t = texto.slice(ini, i);
        comentarios.set(linha, (comentarios.get(linha) || "") + t);
        continue;
      }
      if (c === "/" && n === "*") {
        const fim = texto.indexOf("*/", i + 2);
        const bloco = texto.slice(i, fim === -1 ? texto.length : fim + 2);
        for (const x of bloco) marcar(x);
        i += bloco.length;
        continue;
      }
      if (c === '"' || c === "'" || c === "`") {
        const aspa = c, linhaIni = linha;
        let cru = "", iniPeca = i; i++;
        while (i < texto.length && texto[i] !== aspa) {
          if (texto[i] === "\\") { cru += texto[i] + (texto[i + 1] ?? ""); marcar(texto[i + 1]); i += 2; continue; }
          if (aspa !== "`" && texto[i] === "\n") break;
          if (aspa === "`" && texto[i] === "$" && texto[i + 1] === "{") {
            if (cru) literais.push({ valor: decodificar(cru), linha: linhaIni, pos: iniPeca });
            cru = ""; i = varrer(i + 2, true); iniPeca = i; continue;
          }
          marcar(texto[i]); cru += texto[i]; i++;
        }
        i++;
        literais.push({ valor: decodificar(cru), linha: linhaIni, pos: iniPeca });
        codigo += aspa + aspa; ultimo = aspa; ultimas += aspa;
        continue;
      }
      if (c === "/" && (ANTES_DE_REGEX.has(ultimo) || PALAVRAS_ANTES_DE_REGEX.test(ultimas.slice(-12)))) {
        // expressão regular: pula até a "/" que fecha (fora de classe [...])
        i++; let classe = false;
        while (i < texto.length && texto[i] !== "\n") {
          if (texto[i] === "\\") { i += 2; continue; }
          if (texto[i] === "[") classe = true; else if (texto[i] === "]") classe = false;
          else if (texto[i] === "/" && !classe) break;
          i++;
        }
        i++;
        while (i < texto.length && /[a-z]/.test(texto[i])) i++;
        codigo += "/r/"; ultimo = ")"; ultimas += "/r/";
        continue;
      }
      if (emModelo) {
        if (c === "{") chaves++;
        else if (c === "}") { if (chaves === 0) return i + 1; chaves--; }
      }
      marcar(c);
      codigo += c;
      if (!/\s/.test(c)) { ultimo = c; ultimas += c; } else if (/\w/.test(ultimo)) ultimas += " ";
      i++;
    }
    return i;
  }
  varrer(0, false);
  return { literais, comentarios, codigo };
}

// ---------- decisão sobre um texto literal ----------
export function classesDoCSS(css) {
  return new Set([...css.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
}

function porQueEFrase(valor, classes) {
  if (!valor.trim() || Object.hasOwn(LIBERADOS, valor)) return null;
  const pedacos = valor.split(/\s+/).filter(Boolean);
  if (pedacos.every((p) => classes.has(p))) return null;
  if (ACENTO.test(valor)) return "texto com acento";
  const palavras = pedacos.map((p) => p.replace(/[.,;:!?]+$/, "")).filter((p) => PALAVRA.test(p));
  if (palavras.length >= 2) return "duas palavras ou mais";
  if (palavras.some((p) => PALAVRA_CAPITAL.test(p))) return "palavra com maiúscula inicial";
  if (/\d[\d.,]*\s+\p{L}{2,}/u.test(valor)) return "número seguido de palavra";
  if (/^[^\s:;]*\p{L}{2,}[.:!?;]\s*$/u.test(valor)) return "palavra seguida de pontuação de frase";
  if (/<[a-zA-Z][^>]*>[^<]*\p{L}/u.test(valor)) return "HTML com texto";
  return null;
}

// ---------- texto que vai direto para a tela (qualquer literal com letra) ----------
const ATRIBUTOS_DE_TELA = ["title", "aria-label", "placeholder", "alt", "aria-description", "aria-placeholder", "aria-roledescription", "aria-valuetext"];

// Posição onde a expressão que começa em `i` termina: `;` ou fim da linha, fora de textos.
function fimDaExpressao(t, i) {
  while (i < t.length) {
    const c = t[i];
    if (c === ";" || c === "\n") return i;
    if (c === '"' || c === "'" || c === "`") i = fimDoTexto(t, i);
    i++;
  }
  return i;
}
// Posição do ")" que fecha a chamada cujos argumentos começam em `i`.
function fimDosParenteses(t, i) {
  let prof = 0;
  while (i < t.length) {
    const c = t[i];
    if (c === '"' || c === "'" || c === "`") i = fimDoTexto(t, i);
    else if (c === "(") prof++;
    else if (c === ")") { if (prof === 0) return i; prof--; }
    i++;
  }
  return i;
}
function fimDoTexto(t, i) {
  const aspa = t[i++];
  while (i < t.length && t[i] !== aspa && !(aspa !== "`" && t[i] === "\n")) i += t[i] === "\\" ? 2 : 1;
  return i;
}

// [{ ini, fim, onde }] dos lugares em que o texto vai direto para a tela.
function regioesDeTela(limpo) {
  const regioes = [];
  for (const m of limpo.matchAll(/\.(textContent|innerText|title|placeholder|alt)\s*=(?![=>])/g)) {
    const ini = m.index + m[0].length;
    regioes.push({ ini, fim: fimDaExpressao(limpo, ini), onde: "." + m[1] + " =" });
  }
  const attrs = ATRIBUTOS_DE_TELA.join("|");
  for (const m of limpo.matchAll(new RegExp("setAttribute\\(\\s*([\"'])(" + attrs + ")\\1\\s*,", "g"))) {
    const ini = m.index + m[0].length;
    regioes.push({ ini, fim: fimDosParenteses(limpo, ini), onde: 'setAttribute("' + m[2] + '")' });
  }
  for (const m of limpo.matchAll(/(?<![\w$])(alert|confirm|prompt)\s*\(/g)) {
    const ini = m.index + m[0].length;
    regioes.push({ ini, fim: fimDosParenteses(limpo, ini), onde: m[1] + "()" });
  }
  return regioes;
}

// O motivo do `// texto-tecnico: <motivo>` precisa de pelo menos 3 palavras.
const motivoValido = (comentario) => { const m = /texto-tecnico(.*)/.exec(comentario || ""); return !!m && /^:/.test(m[1]) && m[1].slice(1).trim().split(/\s+/).filter(Boolean).length >= 3; };

// Acusa texto de tela escrito no código (fora do catálogo). Linha com `// texto-tecnico: <motivo>` passa.
export function acharTextoSolto(arquivo, texto, classes) {
  const { literais, comentarios } = lerJS(texto);
  const acusacoes = [];
  const vistos = new Set();
  const acusar = (linha, valor, motivo) => {
    const id = linha + "|" + valor;
    if (vistos.has(id)) return;
    vistos.add(id);
    acusacoes.push({ arquivo, linha, texto: valor.slice(0, 60), motivo });
  };
  for (const [linha, comentario] of comentarios) {
    const m = /texto-tecnico(.*)/.exec(comentario);
    if (m && !motivoValido(comentario)) acusar(linha, comentario.trim(), "texto-tecnico sem motivo (use `// texto-tecnico: <motivo>` com pelo menos 3 palavras)");
  }
  const limpo = tirarComentarios(texto);
  const regioes = regioesDeTela(limpo);
  for (const l of literais) {
    if (motivoValido(comentarios.get(l.linha))) continue;
    const motivo = porQueEFrase(l.valor, classes);
    if (motivo) { acusar(l.linha, l.valor, "texto solto no código (" + motivo + ")"); continue; }
    const regiao = regioes.find((r) => l.pos >= r.ini && l.pos < r.fim);
    if (!regiao || !/\p{L}/u.test(l.valor)) continue;
    if (/(?<![\w$])(?:t|getAttribute|hasAttribute|getElementById|querySelector|querySelectorAll|closest|matches)\(\s*$/.test(limpo.slice(Math.max(0, l.pos - 30), l.pos))) continue; // chave de t("...") ou nome de atributo/seletor
    if (l.valor === "v" && /\bVERSAO\b/.test(limpo.slice(regiao.ini, regiao.fim))) continue; // "v" + VERSAO: a versão é marca
    acusar(l.linha, l.valor, "texto de tela direto no código (" + regiao.onde + ")");
  }
  return acusacoes;
}

// CSS: `content:` com letra é texto de tela em pseudo-elemento (não se traduz). Escapes como "\201C" não contam.
export function acharTextoSoltoCss(arquivo, css) {
  const limpo = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  const acusacoes = [];
  for (const m of limpo.matchAll(/(?<![\w-])content\s*:\s*([^;}]*)/g)) {
    for (const t of m[1].matchAll(/"([^"]*)"|'([^']*)'/g)) {
      const valor = (t[1] ?? t[2]).replace(/\\[0-9a-fA-F]{1,6}\s?|\\[\s\S]/g, "");
      if (/\p{L}/u.test(valor)) acusacoes.push({ arquivo, linha: limpo.slice(0, m.index).split("\n").length, texto: t[0].slice(0, 60), motivo: "texto de tela em content: do CSS (pseudo-elemento não se traduz)" });
    }
  }
  return acusacoes;
}

// Arquivos .mjs e .cjs dentro de src/: o molde só carrega .js.
export function acharArquivosFora(arquivos) {
  return arquivos.filter((f) => /^src\/.*\.(mjs|cjs)$/.test(f)).map((f) => ({ arquivo: f, linha: 1, texto: f, motivo: "arquivo .mjs/.cjs em src/ (o molde só carrega .js; não entra na varredura nem no CASCO)" }));
}

// Chaves pedidas por t("...") no código e todos os textos literais (uma chave do catálogo escrita numa tabela também conta como usada).
export function chavesNoCodigo(texto) {
  const limpo = tirarComentarios(texto);
  const pedidas = [...limpo.matchAll(/\bt\(\s*(["'])([^"'\n]*)\1/g)].map((m) => ({ chave: m[2], linha: limpo.slice(0, m.index).split("\n").length }));
  return { pedidas, literais: new Set(lerJS(texto).literais.map((l) => l.valor)) };
}

function tirarComentarios(texto) {
  // Troca cada comentário de linha ou de bloco por espaços (mantém as quebras, para a linha continuar certa).
  let saida = "", i = 0;
  while (i < texto.length) {
    const c = texto[i], n = texto[i + 1];
    if (c === '"' || c === "'" || c === "`") {
      let j = i + 1; while (j < texto.length && texto[j] !== c && !(c !== "`" && texto[j] === "\n")) j += texto[j] === "\\" ? 2 : 1;
      saida += texto.slice(i, j + 1); i = j + 1; continue;
    }
    if (c === "/" && n === "/") { while (i < texto.length && texto[i] !== "\n") { saida += " "; i++; } continue; }
    if (c === "/" && n === "*") { const fim = texto.indexOf("*/", i + 2); const b = texto.slice(i, fim === -1 ? texto.length : fim + 2); saida += b.replace(/[^\n]/g, " "); i += b.length; continue; }
    saida += c; i++;
  }
  return saida;
}

// ---------- HTML ----------
const VAZIOS = new Set(["meta", "link", "input", "br", "img", "hr", "source", "area", "base", "col", "embed", "param", "track", "wbr"]);
const ATRIBUTOS_DE_TEXTO = ["aria-label", "placeholder", "title", "alt", "aria-description", "aria-placeholder", "aria-roledescription", "aria-valuetext"];

function decodificarHtml(s) {
  return s.replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, "&");
}

export function lerHTML(html) {
  const eventos = []; // { tipo: "abre"|"fecha"|"texto", ... , linha }
  const re = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][\w-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|([^<]+)/g;
  for (const m of html.matchAll(re)) {
    const lead = m[4] === undefined ? 0 : m[4].length - m[4].trimStart().length;
    const linha = html.slice(0, m.index + lead).split("\n").length;
    if (m[4] !== undefined) { eventos.push({ tipo: "texto", texto: m[4], linha }); continue; }
    if (!m[2]) continue;
    const nome = m[2].toLowerCase();
    if (m[1]) { eventos.push({ tipo: "fecha", nome, linha }); continue; }
    const attrs = {};
    for (const a of m[3].matchAll(/([^\s"'=<>\/]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g)) attrs[a[1].toLowerCase()] = decodificarHtml(a[2] ?? a[3] ?? a[4] ?? "");
    eventos.push({ tipo: "abre", nome, attrs, linha });
  }
  return eventos;
}

const normalizar = (s) => s.replace(/\s+/g, " ").trim();

// Texto visível, aria-label, placeholder, title, alt (e aria-description e afins) do HTML precisam ter data-t e bater com o pt-BR.
// data-marca só vale para o nome do app (igual ao <title>) e para a versão ("v" + versao).
export function acharTextoSoltoHtml(arquivo, html, ptBR, versao) {
  const acusacoes = [];
  const pilha = [];
  const acusar = (linha, texto, motivo) => acusacoes.push({ arquivo, linha, texto: String(texto).slice(0, 60), motivo });
  const eventos = lerHTML(html);
  const iTitulo = eventos.findIndex((e) => e.tipo === "abre" && e.nome === "title");
  const titulo = iTitulo >= 0 && eventos[iTitulo + 1] && eventos[iTitulo + 1].tipo === "texto" ? normalizar(decodificarHtml(eventos[iTitulo + 1].texto)) : null;
  const ehMarca = (t) => t !== "" && (t === titulo || (versao !== undefined && t === "v" + versao));
  for (const ev of eventos) {
    if (ev.tipo === "abre") {
      const { attrs } = ev;
      const pai = pilha[pilha.length - 1];
      if (pai && Object.hasOwn(pai.attrs, "data-t")) acusar(ev.linha, "<" + ev.nome + ">", "elemento com data-t tem elemento dentro (Idioma.aplicar apagaria)");
      for (const a of ATRIBUTOS_DE_TEXTO) {
        if (!attrs[a] || attrs[a].trim() === "") continue;
        const chave = attrs["data-t-" + a];
        if (chave === undefined) { if (!(Object.hasOwn(attrs, "data-marca") && ehMarca(normalizar(attrs[a])))) acusar(ev.linha, attrs[a], a + " sem data-t-" + a); continue; }
        const esperado = ptBR[chave];
        if (typeof esperado !== "string") acusar(ev.linha, chave, "chave de data-t-" + a + " inexistente no pt-BR");
        else if (attrs[a] !== esperado) acusar(ev.linha, attrs[a], a + " diferente do catálogo pt-BR (" + chave + ")");
      }
      if (ev.nome === "input" && /^(button|submit|reset)$/i.test(attrs.type || "") && /\p{L}/u.test(attrs.value || "")) acusar(ev.linha, attrs.value, "value de botão com texto (use <button data-t>; value não se traduz)");
      if (ev.nome === "meta" && (attrs.name || "").toLowerCase() === "description" && /\p{L}/u.test(attrs.content || "")) acusar(ev.linha, attrs.content, "meta description com texto (não se traduz)");
      if (!VAZIOS.has(ev.nome)) pilha.push({ nome: ev.nome, attrs, linha: ev.linha, texto: "" });
    } else if (ev.tipo === "fecha") {
      while (pilha.length && pilha[pilha.length - 1].nome !== ev.nome) pilha.pop();
      const el = pilha.pop();
      if (el && Object.hasOwn(el.attrs, "data-t") && !["script", "style", "title"].includes(el.nome)) {
        const esperado = ptBR[el.attrs["data-t"]];
        if (typeof esperado !== "string") acusar(el.linha, el.attrs["data-t"], "chave de data-t inexistente no pt-BR");
        else if (normalizar(el.texto) !== esperado) acusar(el.linha, normalizar(el.texto), "texto diferente do catálogo pt-BR (" + el.attrs["data-t"] + ")");
      } else if (el && Object.hasOwn(el.attrs, "data-marca") && normalizar(el.texto) !== "" && !ehMarca(normalizar(el.texto))) {
        acusar(el.linha, normalizar(el.texto), "data-marca só vale para o nome do app (igual ao <title>) e para a versão (v + versão)");
      }
    } else {
      const el = pilha[pilha.length - 1];
      if (!el || ["script", "style", "title"].includes(el.nome)) continue;
      el.texto += decodificarHtml(ev.texto);
      const t = normalizar(decodificarHtml(ev.texto));
      if (t && !Object.hasOwn(el.attrs, "data-t") && !Object.hasOwn(el.attrs, "data-marca")) acusar(ev.linha, t, "texto visível sem data-t nem data-marca");
    }
  }
  return acusacoes;
}

export function chavesNoHtml(html) {
  const chaves = [];
  for (const ev of lerHTML(html)) {
    if (ev.tipo !== "abre") continue;
    for (const [k, v] of Object.entries(ev.attrs)) if (k === "data-t" || /^data-t-/.test(k)) chaves.push({ chave: v, linha: ev.linha });
  }
  return chaves;
}

// ---------- chaves usadas x chaves do catálogo ----------
// fontes: { arquivo: texto } (JS fora de src/idiomas/). Acusa chave pedida que não existe e chave do pt-BR que ninguém usa.
export function conferirChaves(fontes, html, ptBR, arquivoCatalogo, textoCatalogo) {
  const acusacoes = [];
  const usadas = new Set();
  for (const [arquivo, texto] of Object.entries(fontes)) {
    const sem = tirarComentarios(texto);
    for (const m of sem.matchAll(/(?<![\w$])t\(\s*(?:`[^`]*\$\{|(["'])[^"'\n]*\1\s*\+)/g)) acusacoes.push({ arquivo, linha: linhaEm(sem, m.index), texto: m[0].slice(0, 60), motivo: "chave de t() montada por template ou soma (a chave tem de ser um literal inteiro)" });
    const r = chavesNoCodigo(texto);
    for (const p of r.pedidas) {
      usadas.add(p.chave);
      if (!Object.hasOwn(ptBR, p.chave)) acusacoes.push({ arquivo, linha: p.linha, texto: p.chave, motivo: "chave usada no código não existe no pt-BR" });
    }
    for (const v of r.literais) usadas.add(v);
  }
  for (const c of chavesNoHtml(html)) {
    usadas.add(c.chave);
    if (!Object.hasOwn(ptBR, c.chave)) acusacoes.push({ arquivo: "index.html", linha: c.linha, texto: c.chave, motivo: "chave usada no HTML não existe no pt-BR" });
  }
  for (const chave of Object.keys(ptBR)) {
    if (!usadas.has(chave)) acusacoes.push({ arquivo: arquivoCatalogo, linha: linhaDaChave(textoCatalogo, chave), texto: chave, motivo: "chave do pt-BR não é usada em lugar nenhum" });
  }
  return acusacoes;
}

function linhaDaChave(texto, chave) {
  const i = (texto || "").indexOf('"' + chave + '"');
  return i === -1 ? 0 : texto.slice(0, i).split("\n").length;
}

// ---------- catálogos alinhados ----------
function marcadores(s) { return [...new Set([...s.matchAll(MARCADOR)].map((m) => m[1]))].sort(); }
const ehPlural = (v) => v !== null && typeof v === "object";
// Formas obrigatórias de plural de cada idioma (Intl.PluralRules; sempre inclui other). Formas exatas numéricas ("0", "1") são opcionais.
const formasDoIdioma = (idioma) => new Intl.PluralRules(idioma).resolvedOptions().pluralCategories;

// catalogos: { "pt-BR": objeto, en: objeto, es: objeto }; textos: { "pt-BR": texto do arquivo, ... } (só para achar a linha).
export function conferirCatalogos(catalogos, textos = {}, arquivos = {}) {
  const acusacoes = [];
  const pt = catalogos["pt-BR"];
  const arq = (c) => arquivos[c] || "src/idiomas/" + c + ".js";
  const acusar = (c, chave, motivo) => acusacoes.push({ arquivo: arq(c), linha: linhaDaChave(textos[c], chave), texto: chave, motivo });
  function conferirFormas(c, chave, v) {
    const obrigatorias = formasDoIdioma(c);
    for (const f of obrigatorias) if (typeof v[f] !== "string") acusar(c, chave, 'plural sem a forma obrigatória "' + f + '" do idioma ' + c);
    for (const f of Object.keys(v)) if (!obrigatorias.includes(f) && !/^\d+$/.test(f)) acusar(c, chave, 'forma desconhecida "' + f + '" no plural do idioma ' + c + " (vale " + obrigatorias.join("/") + " e números exatos)");
  }
  for (const [chave, v] of Object.entries(pt)) {
    if (!CHAVE.test(chave)) acusar("pt-BR", chave, "nome de chave fora do padrão (minúsculas com pontos)");
    if (ehPlural(v)) {
      conferirFormas("pt-BR", chave, v);
      for (const [f, s] of Object.entries(v)) if (s === "") acusar("pt-BR", chave, 'valor vazio na forma "' + f + '"');
    } else if (typeof v !== "string" || v === "") acusar("pt-BR", chave, "o pt-BR tem valor vazio");
  }
  for (const c of Object.keys(catalogos)) {
    if (c === "pt-BR") continue;
    const cat = catalogos[c];
    for (const chave of Object.keys(pt)) if (!Object.hasOwn(cat, chave)) acusar(c, chave, "chave faltando no " + c);
    for (const chave of Object.keys(cat)) {
      if (!Object.hasOwn(pt, chave)) { acusar(c, chave, "chave a mais no " + c + " (não existe no pt-BR)"); continue; }
      const a = pt[chave], b = cat[chave];
      if (ehPlural(a) !== ehPlural(b)) { acusar(c, chave, "plural de um lado só"); continue; }
      if (ehPlural(a)) {
        conferirFormas(c, chave, b);
        // Cada forma só usa marcadores que existem em alguma forma do pt-BR para a chave.
        const permitidos = new Set(Object.values(a).flatMap(marcadores));
        for (const f of Object.keys(b)) if (typeof b[f] === "string" && b[f] !== "" && marcadores(b[f]).some((m) => !permitidos.has(m))) acusar(c, chave, 'marcadores diferentes do pt-BR na forma "' + f + '"');
      } else if (b !== "" && marcadores(b).join() !== marcadores(a).join()) acusar(c, chave, "marcadores {nome} diferentes do pt-BR");
    }
  }
  return acusacoes;
}

// ---------- critério 12: o Brasil só mora no perfil de país ----------
// Pedaço de identificador ou de texto igual (sem diferenciar maiúsculas) a uma destas palavras é acusado. "R$" e "+55" valem em qualquer lugar.
const PALAVRAS_DO_BRASIL = new Set(["cpf", "cnpj", "cep", "pix", "brl"]);
function pedacos(s) {
  return s.replace(/([a-z\d])([A-Z])/g, "$1 $2").replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2").split(/[^A-Za-z]+/).filter(Boolean);
}
function marcaDoBrasil(s) {
  if (s.includes("R$")) return "R$";
  if (s.includes("+55")) return "+55";
  return pedacos(s).find((p) => PALAVRAS_DO_BRASIL.has(p.toLowerCase())) || null;
}
const linhaEm = (texto, i) => texto.slice(0, i).split("\n").length;

// JS: identificadores e textos literais (comentários ficam fora). Literal que é nome de chave do catálogo (`chaves`) é livre.
export function acharBrasilNoJS(arquivo, texto, chaves = new Set()) {
  const { literais, codigo } = lerJS(texto);
  const acusacoes = [];
  for (const m of codigo.matchAll(/[A-Za-z_$][\w$]*|R\$|\+55/g)) {
    const marca = marcaDoBrasil(m[0]);
    if (marca) acusacoes.push({ arquivo, linha: linhaEm(codigo, m.index), texto: m[0], motivo: "o Brasil fora de src/paises/ (" + marca + ") no código" });
  }
  const limpo = tirarComentarios(texto);
  for (const l of literais) {
    if (/\.tem\(\s*$/.test(limpo.slice(Math.max(0, l.pos - 10), l.pos))) continue; // Pais.atual().tem("pix"): a pergunta ao perfil
    const marca = chaves.has(l.valor) ? null : marcaDoBrasil(l.valor);
    if (marca) acusacoes.push({ arquivo, linha: l.linha, texto: l.valor.slice(0, 60), motivo: "o Brasil fora de src/paises/ (" + marca + ") em texto" });
  }
  return acusacoes;
}

// HTML: atributos (id, name, class, data-*...) e texto. Chaves de data-t* são livres; o texto que espelha o catálogo (elemento com data-t, ou atributo com data-t-<atributo>) também.
export function acharBrasilNoHtml(arquivo, html) {
  const acusacoes = [];
  const pilha = [];
  const acusar = (linha, texto, marca) => acusacoes.push({ arquivo, linha, texto: String(texto).slice(0, 60), motivo: "o Brasil fora de src/paises/ (" + marca + ") no HTML" });
  for (const ev of lerHTML(html)) {
    if (ev.tipo === "abre") {
      for (const [k, v] of Object.entries(ev.attrs)) {
        if (/^data-t(-|$)/.test(k)) continue;
        if (ATRIBUTOS_DE_TEXTO.includes(k) && Object.hasOwn(ev.attrs, "data-t-" + k)) continue;
        const marca = marcaDoBrasil(k + " " + v);
        if (marca) acusar(ev.linha, k + '="' + v + '"', marca);
      }
      if (!VAZIOS.has(ev.nome)) pilha.push({ nome: ev.nome, attrs: ev.attrs });
    } else if (ev.tipo === "fecha") {
      while (pilha.length && pilha[pilha.length - 1].nome !== ev.nome) pilha.pop();
      pilha.pop();
    } else {
      const el = pilha[pilha.length - 1];
      if (el && Object.hasOwn(el.attrs, "data-t")) continue;
      const marca = marcaDoBrasil(decodificarHtml(ev.texto));
      if (marca) acusar(ev.linha, normalizar(ev.texto), marca);
    }
  }
  return acusacoes;
}

// CSS: seletores (e condições de @media) e valores de content; "R$" e "+55" em qualquer lugar. Comentários ficam fora.
export function acharBrasilNoCss(arquivo, css) {
  const limpo = css.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "));
  const acusacoes = [];
  const acusar = (i, texto, marca) => acusacoes.push({ arquivo, linha: linhaEm(limpo, i), texto: texto.trim().slice(0, 60), motivo: "o Brasil fora de src/paises/ (" + marca + ") no CSS" });
  for (const m of limpo.matchAll(/([^{}]+)\{/g)) { const marca = marcaDoBrasil(m[1]); if (marca) acusar(m.index + m[1].search(/\S|$/), m[1], marca); }
  for (const m of limpo.matchAll(/content\s*:\s*([^;}]*)/g)) { const marca = marcaDoBrasil(m[1]); if (marca) acusar(m.index, m[0], marca); }
  for (const m of limpo.matchAll(/R\$|\+55/g)) acusar(m.index, m[0], m[0]);
  return acusacoes;
}

export function formatar(acusacoes) {
  return acusacoes.map((a) => a.arquivo + ":" + a.linha + " " + a.motivo + ' "' + a.texto + '"').join("\n");
}
