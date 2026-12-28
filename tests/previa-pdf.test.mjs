// 0.11.0 (docs/spec/0.11.0.md, CA-110-1 a CA-110-9): a prévia do PDF sem navegador: nome sanitizado, camada escolhida por detecção, blob revogado, chamada dupla, botão que gera.
// O navegador de verdade (iframe, Esc, foco, medidas) está em tests/e2e/previa-pdf.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const Idioma = require("../src/idioma.js");
const { nomeSeguro, escolherCamada } = require("../src/previa-pdf.js");

// Navegador de mentira: só o que a peça usa.
class No {
  constructor(tag, doc) { this.tagName = tag.toUpperCase(); this.doc = doc; this.attrs = {}; this.filhos = []; this.parentNode = null; this.ouvintes = {}; this.dataset = {}; this.className = ""; this.open = false; this.disabled = false; this._t = ""; this.id = ""; }
  setAttribute(k, v) { this.attrs[k] = String(v); if (k === "id") this.id = String(v); }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  removeAttribute(k) { delete this.attrs[k]; }
  appendChild(f) { f.parentNode = this; this.filhos.push(f); return f; }
  removeChild(f) { this.filhos = this.filhos.filter((x) => x !== f); f.parentNode = null; return f; }
  get textContent() { return this.filhos.map((f) => f.textContent).join(""); }
  set textContent(v) { this.filhos.forEach((f) => { f.parentNode = null; }); this.filhos = []; if (v !== "") this.appendChild({ textContent: String(v), parentNode: null }); }
  get childNodes() { return this.filhos; }
  get nextElementSibling() { const p = this.parentNode; return p ? p.filhos.filter((x) => x.tagName)[p.filhos.filter((x) => x.tagName).indexOf(this) + 1] || null : null; }
  get classList() { return { contains: (c) => this.className.split(" ").includes(c) }; }
  contains(n) { return n === this || this.todos().includes(n); }
  after(n) { const p = this.parentNode; n.parentNode = p; p.filhos.splice(p.filhos.indexOf(this) + 1, 0, n); }
  getClientRects() { return this.doc.escondido?.has(this) ? [] : [{}]; }
  addEventListener(n, f) { (this.ouvintes[n] ||= []).push(f); }
  disparar(n, ev = {}) { (this.ouvintes[n] || []).forEach((f) => f(ev)); }
  clicar() { this.disparar("click", {}); }
  focus() { this.doc.activeElement = this; }
  get isConnected() { let n = this; while (n.parentNode) n = n.parentNode; return n === this.doc.body; }
  showModal() { this.open = true; }
  close() { if (!this.open) return; this.open = false; this.disparar("close"); }
  todos() { return this.filhos.flatMap((f) => (f.tagName ? [f, ...f.todos()] : [])); }
  querySelectorAll() { return this.todos().filter((x) => (x.tagName === "A" && x.attrs.href) || (x.tagName === "BUTTON" && !x.disabled)); }
  achar(id) { return this.todos().find((x) => x.id === id) || null; }
}
function mundo({ nav = {}, usarJanela = false } = {}) {
  const doc = { activeElement: null };
  doc.body = new No("body", doc);
  doc.createElement = (t) => new No(t, doc);
  doc.createTextNode = (s) => ({ textContent: String(s), parentNode: null });
  const urls = [], blobs = [], revogadas = [];
  const raiz = vm.createContext({ document: doc });
  vm.runInContext(ler("src/dom.js"), raiz);
  raiz.Idioma = Idioma;
  const compartilhados = [], avisosPerto = [], avisosFalados = [];
  Object.assign(raiz, { navigator: nav, Blob, File, document: doc, setTimeout, clearTimeout,
    URL: { createObjectURL: (b) => { blobs.push(b); const u = "blob:teste/" + (urls.length + 1); urls.push(u); return u; }, revokeObjectURL: (u) => { revogadas.push(u); } },
    AvisoPerto: { avisar: (b, txt, o) => { avisosPerto.push({ b, txt, o }); } }, AvisoFalado: { avisar: (txt, o) => { avisosFalados.push({ txt, o }); } } });
  const P = require("../src/previa-pdf.js").criar(raiz);
  const pdf = () => new Blob(["%PDF-1.4"], { type: "application/pdf" });
  return { P, doc, raiz, urls, blobs, revogadas, compartilhados, avisosPerto, avisosFalados, pdf, janela: () => doc.body.filhos.filter((x) => x.tagName === "DIALOG") };
}

test("CA-110-1: nome do arquivo sanitizado (barras, invisíveis, nome reservado, tamanho, NFC, .pdf duplicado)", () => {
  const casos = [
    ["Relatório/final", "Relatório-final.pdf"], ["../../etc/passwd", "etc-passwd.pdf"], ["C:\\temp\\a.pdf", "C--temp-a.pdf"],
    ["a\u202eb\u200bc\u0000d", "abcd.pdf"], ["CON", "_CON.pdf"], ["lpt1.pdf", "_lpt1.pdf"], ["x.pdf.PDF", "x.pdf"],
    ["nome   com \t espaços", "nome com espaços.pdf"], ["  . ", "documento.pdf"], ["", "documento.pdf"], [null, "documento.pdf"], [42, "documento.pdf"], [undefined, "documento.pdf"],
    ["a?b*c\"d<e>f|g", "a-b-c-d-e-f-g.pdf"], ["cac\u0327a\u0303o", "cação.pdf"], ["x".repeat(300), "x".repeat(116) + ".pdf"], ["x".repeat(112) + "\u{1F600}\u{1F600}", "x".repeat(112) + "\u{1F600}.pdf"], ["\u00e9".repeat(100), "\u00e9".repeat(58) + ".pdf"],
    ["nome.", "nome.pdf"], [".oculto", "oculto.pdf"], ["...", "documento.pdf"],
    ["a.pdf.", "a.pdf"], ["a.pdf .pdf", "a.pdf"], ["a.PDF.pdf.", "a.pdf"], ["a. pdf .", "a. pdf.pdf"], ["relatorio.pdf.exe", "relatorio.pdf.exe.pdf"],
    ["NUL", "_NUL.pdf"], ["com1", "_com1.pdf"], ["Lpt9.txt", "_Lpt9.txt.pdf"], ["aux.relatorio", "_aux.relatorio.pdf"], ["COM\u00b9", "_COM\u00b9.pdf"], ["COM0", "COM0.pdf"], ["console", "console.pdf"], ["CON.", "_CON.pdf"],
    ["a\u061cb", "ab.pdf"], ["a\u200bb\u200fc\u202ad\u2066e\u2069f\u180eg", "abcdefg.pdf"],
  ];
  for (const [entrada, esperado] of casos) assert.equal(nomeSeguro(entrada), esperado, JSON.stringify(entrada));
  for (const [entrada] of casos) assert.match(nomeSeguro(entrada), /^[^\\\/:*?"<>|\u0000-\u001f]+\.pdf$/);
});

test("CA-110-2: a camada vem de detecção de recurso, nunca do user-agent", () => {
  const fn = () => {};
  const tabela = [
    [{ pdfViewerEnabled: true }, undefined, "iframe"], [{ pdfViewerEnabled: true }, fn, "iframe"],
    [{ pdfViewerEnabled: false }, fn, "renderizador"], [{ pdfViewerEnabled: false }, undefined, "fora"],
    [{}, fn, "renderizador"], [{}, undefined, "fora"], [null, undefined, "fora"], [undefined, fn, "renderizador"],
    [{ pdfViewerEnabled: "true" }, undefined, "fora"], [{ pdfViewerEnabled: 1 }, undefined, "fora"],
    [{ pdfViewerEnabled: false, userAgent: "Chrome/120 Desktop" }, undefined, "fora"],
    [{ pdfViewerEnabled: true, userAgent: "iPhone Safari Mobile" }, undefined, "iframe"],
    [{ pdfViewerEnabled: false }, "não é função", "fora"],
  ];
  for (const [nav, rend, esperado] of tabela) assert.equal(escolherCamada(nav, rend), esperado, JSON.stringify(nav) + " / " + typeof rend);
});

test("CA-110-3: iframe, renderizador e sem prévia montam o que dizem; só o blob URL vai no endereço", () => {
  let m = mundo({ nav: { pdfViewerEnabled: true } });
  m.P.abrir({ blob: m.pdf(), nome: "a", titulo: "Meu PDF" });
  const quadro = () => m.janela()[0].achar("previa-pdf-iframe");
  assert.equal(quadro().attrs.src, "blob:teste/1"); assert.equal(quadro().attrs.title, "Meu PDF");
  assert.equal(m.janela()[0].achar("previa-pdf-ver"), null);

  m = mundo({ nav: { pdfViewerEnabled: false } });
  m.P.abrir({ blob: m.pdf(), nome: "a" });
  const ver = m.janela()[0].achar("previa-pdf-ver");
  assert.equal(ver.attrs.target, "_blank"); assert.equal(ver.attrs.rel, "noopener"); assert.equal(ver.attrs.href, "blob:teste/1");
  assert.equal(m.janela()[0].achar("previa-pdf-iframe"), null);
  assert.equal(m.janela()[0].achar("previa-pdf-fora").textContent, "Neste aparelho a prévia abre em outra aba.");
  const acoes = m.janela()[0].todos().find((x) => /previa-pdf-acoes/.test(x.className)).filhos.map((x) => x.id);
  assert.deepEqual(acoes, ["previa-pdf-salvar", "previa-pdf-ver"], "Salvar primeiro, Ver o PDF depois");
});

test("CA-110-4: renderizador registrado recebe o blob e um contêiner; se falhar (síncrono ou assíncrono), cai para 'Ver o PDF'", async () => {
  const m = mundo({ nav: { pdfViewerEnabled: false } });
  const chamadas = [];
  m.P.usarRenderizador(async (blob, c) => { chamadas.push([blob, c]); c.appendChild(m.doc.createElement("canvas")); });
  m.P.abrir({ blob: m.pdf(), nome: "a", titulo: "Meu relatório" });
  assert.equal(chamadas[0][1].attrs.role, "region"); assert.equal(chamadas[0][1].attrs["aria-label"], "Meu relatório"); assert.equal(chamadas[0][1].attrs.tabindex, "0", "região das páginas: nome e tabindex (X18)");
  assert.equal(chamadas.length, 1); assert.equal(chamadas[0][0].type, "application/pdf");
  assert.equal(m.janela()[0].todos().find((x) => x.className === "previa-pdf-quadro").dataset.camada, "renderizador");
  assert.equal(m.janela()[0].achar("previa-pdf-ver"), null);
  m.P.usarRenderizador(async () => { throw new Error("pdf.js quebrou"); });
  m.P.abrir({ blob: m.pdf(), nome: "b" });
  await new Promise((r) => setImmediate(r));
  assert.ok(m.janela()[0].achar("previa-pdf-ver"), "assíncrono: caiu para Ver o PDF");
  m.P.usarRenderizador(() => { throw new Error("síncrono"); });
  m.P.abrir({ blob: m.pdf(), nome: "c" });
  await new Promise((r) => setImmediate(r));
  assert.ok(m.janela()[0].achar("previa-pdf-ver"), "síncrono: caiu para Ver o PDF");
  // renderizador que falha depois de a janela fechar não mexe em mais nada
  let falhar; m.P.usarRenderizador(() => new Promise((_, rej) => { falhar = rej; }));
  m.P.abrir({ blob: m.pdf(), nome: "d" });
  m.janela()[0].achar("previa-pdf-fechar").clicar();
  falhar(new Error("tarde")); await new Promise((r) => setImmediate(r));
  assert.equal(m.janela().length, 0);
});

test("B3/B4: renderizador que termina sem desenhar ou que trava cai para 'Ver o PDF', anuncia e nunca deixa o foco no body", async () => {
  for (const [rend, limite] of [[async () => {}, undefined], [() => new Promise(() => {}), 20]]) {
    const m = mundo({ nav: { pdfViewerEnabled: false } });
    m.P.usarRenderizador(rend);
    m.P.abrir({ blob: m.pdf(), nome: "a", limite });
    assert.equal(m.janela()[0].achar("previa-pdf-ver"), null, "ainda não caiu");
    m.janela()[0].achar("previa-pdf-iframe") || m.janela()[0].todos().find((x) => x.className === "previa-pdf-paginas").focus();
    await new Promise((r) => setTimeout(r, 60));
    assert.ok(m.janela()[0].achar("previa-pdf-ver"), "caiu para Ver o PDF");
    assert.equal(m.doc.activeElement, m.janela()[0].achar("previa-pdf-salvar"), "o foco saiu da região que sumiu para o Salvar");
    assert.equal(m.avisosFalados.length, 1); assert.equal(m.avisosFalados[0].txt, Idioma.t("previa-pdf.fora"));
  }
});

test("CA-110-5: o blob URL é revogado ao fechar (uma vez só, mesmo com o close chegando depois do fechar por código)", () => {
  const m = mundo({ nav: { pdfViewerEnabled: true } });
  const dlg = m.P.abrir({ blob: m.pdf(), nome: "a" });
  assert.deepEqual(m.revogadas, []);
  m.janela()[0].achar("previa-pdf-fechar").clicar();
  assert.deepEqual(m.revogadas, ["blob:teste/1"]);
  dlg.disparar("close"); dlg.disparar("close");
  assert.deepEqual(m.revogadas, ["blob:teste/1"], "uma vez só");
  assert.equal(m.janela().length, 0);
  assert.equal(m.P.aberta(), false);
  // fechada pelo navegador (Esc, Voltar): o evento close leva ao mesmo caminho
  const d2 = m.P.abrir({ blob: m.pdf(), nome: "b" });
  d2.close();
  assert.deepEqual(m.revogadas, ["blob:teste/1", "blob:teste/2"]);
});

test("CA-110-6: chamada dupla fecha a anterior (revoga, tira do corpo) e fica uma janela só", () => {
  const m = mundo({ nav: { pdfViewerEnabled: true } });
  m.P.abrir({ blob: m.pdf(), nome: "a" });
  m.P.abrir({ blob: m.pdf(), nome: "b" });
  assert.equal(m.janela().length, 1);
  assert.deepEqual(m.revogadas, ["blob:teste/1"]);
  assert.equal(m.janela()[0].achar("previa-pdf-salvar").attrs.download, "b.pdf");
  m.P.abrir({ blob: m.pdf(), nome: "c" });
  assert.equal(m.janela().length, 1);
  m.janela()[0].achar("previa-pdf-fechar").clicar();
  assert.deepEqual(m.revogadas.sort(), m.urls.slice().sort(), "tudo o que foi criado foi revogado");
});

test("CA-110-7: Compartilhar só com navigator.canShare({files}) verdadeiro; o Salvar leva o nome sanitizado e chama aoSalvar", () => {
  const casos = [[{ canShare: () => true, share: async () => {} }, true], [{ canShare: () => false }, false], [{}, false], [{ canShare: () => { throw new Error("x"); } }, false], [{ canShare: () => "sim" }, false]];
  for (const [nav, quer] of casos) {
    const m = mundo({ nav: { pdfViewerEnabled: true, ...nav } });
    m.P.abrir({ blob: m.pdf(), nome: "a" });
    assert.equal(!!m.janela()[0].achar("previa-pdf-compartilhar"), quer, JSON.stringify(Object.keys(nav)));
  }
  const dados = [];
  const m = mundo({ nav: { pdfViewerEnabled: true, canShare: (d) => { dados.push(d); return d.files.length === 1 && d.files[0].type === "application/pdf"; }, share: async (d) => { dados.push(["share", d.files[0].name]); } } });
  m.P.abrir({ blob: m.pdf(), nome: "../Fatura 12" });
  m.janela()[0].achar("previa-pdf-compartilhar").clicar();
  assert.equal(dados[1][1], "Fatura 12.pdf");
  const salvos = [];
  const n = mundo({ nav: { pdfViewerEnabled: true } });
  n.P.abrir({ blob: n.pdf(), nome: "x/y", aoSalvar: (b, nome) => salvos.push(nome) });
  const salvar = n.janela()[0].achar("previa-pdf-salvar");
  assert.equal(salvar.attrs.download, "x-y.pdf"); assert.equal(salvar.attrs.href, "blob:teste/1");
  salvar.clicar(); assert.deepEqual(salvos, ["x-y.pdf"]);
});

test("CA-110-8: blob sem tipo ou text/html vira application/pdf; o que não é Blob de verdade ou está vazio não abre nada; título hostil entra como texto", () => {
  const m = mundo({ nav: { pdfViewerEnabled: true } });
  for (const lixo of [null, "texto", { size: 5, type: "application/pdf" }, new Blob([]), 42, undefined]) assert.equal(m.P.abrir({ blob: lixo, nome: "a" }), null, String(lixo));
  assert.equal(m.P.abrir(), null);
  assert.equal(m.urls.length, 0, "nada criado");
  for (const tipo of ["text/html", "", "image/png"]) { m.P.abrir({ blob: new Blob(["<script>x</script>"], { type: tipo }), nome: "a" }); assert.equal(m.blobs.at(-1).type, "application/pdf", "tipo " + tipo + " forçado"); }
  const pdf = m.pdf(); m.P.abrir({ blob: pdf, nome: "a" }); assert.equal(m.blobs.at(-1), pdf, "blob que já é PDF segue sem cópia");
  const ruim = "<img src=x onerror=alert(1)>";
  m.P.abrir({ blob: new Blob(["x"]), nome: ruim, titulo: ruim });
  const j = m.janela()[0];
  assert.equal(j.todos().filter((x) => x.tagName === "IMG").length, 0);
  assert.ok(j.todos().some((x) => x.textContent === ruim));
  assert.equal(j.attrs["aria-labelledby"], "previa-pdf-titulo");
});

// botão de verdade do app: ícone e rótulo com data-t dentro
function botaoComIcone(m, rotulo = "Gerar PDF") {
  const botao = m.doc.createElement("button"), svg = m.doc.createElement("svg"), span = m.doc.createElement("span");
  span.setAttribute("data-t", "app.pdf"); span.textContent = rotulo;
  botao.appendChild(svg); botao.appendChild(span); m.doc.body.appendChild(botao);
  return { botao, svg, span };
}

test("CA-110-9 (M1): gerarEPrevia trava o botão (aria-disabled, sem perder o foco), ignora o segundo toque, abre a janela e devolve o foco; ícone e data-t voltam os mesmos nós", async () => {
  const m = mundo({ nav: { pdfViewerEnabled: true } });
  const { botao, svg, span } = botaoComIcone(m); botao.focus();
  let chamadas = 0, soltar;
  const gerar = () => { chamadas++; return new Promise((r) => { soltar = r; }); };
  const a = m.P.gerarEPrevia(botao, gerar, { nome: "r" });
  assert.equal(botao.getAttribute("aria-disabled"), "true"); assert.equal(botao.disabled, false, "sem disabled: o foco fica"); assert.equal(botao.getAttribute("aria-busy"), "true"); assert.equal(botao.textContent, Idioma.t("previa-pdf.gerando"));
  assert.equal(await m.P.gerarEPrevia(botao, gerar), null, "segundo toque ignorado");
  assert.equal(chamadas, 1);
  soltar(m.pdf()); await a;
  assert.equal(botao.getAttribute("aria-disabled"), null); assert.equal(botao.getAttribute("aria-busy"), null);
  assert.deepEqual(botao.childNodes, [svg, span], "os mesmos nós de volta, na ordem"); assert.equal(span.getAttribute("data-t"), "app.pdf"); assert.equal(botao.textContent, "Gerar PDF");
  assert.equal(m.janela().length, 1);
  m.janela()[0].achar("previa-pdf-fechar").clicar();
  assert.equal(m.doc.activeElement, botao, "o foco volta ao botão");
});

test("CA-110-9 (M2, M3, B5, B9): erro (assíncrono, síncrono, sem blob, vazio, não-Blob) avisa junto do botão e falado, restaura o botão com os nós, devolve o foco perdido e não abre janela", async () => {
  const mau = [async () => { throw new Error("boom"); }, () => { throw new Error("boom"); }, async () => null, async () => "texto", async () => new Blob([]), async () => ({ size: 9 })];
  for (const gerar of mau) {
    const m = mundo({ nav: { pdfViewerEnabled: true } });
    const { botao, svg, span } = botaoComIcone(m); const antes = m.doc.createElement("input"); m.doc.body.appendChild(antes);
    antes.focus();
    assert.equal(await m.P.gerarEPrevia(botao, async () => { m.doc.activeElement = m.doc.body; return gerar(); }), null);   // o app tirou o foco do botão durante a geração
    assert.equal(botao.getAttribute("aria-disabled"), null); assert.deepEqual(botao.childNodes, [svg, span]);
    assert.equal(m.doc.activeElement, botao, "foco perdido volta ao botão (M3)");
    assert.equal(m.avisosPerto.length, 1); assert.equal(m.avisosPerto[0].txt, Idioma.t("previa-pdf.erro")); assert.equal(m.avisosPerto[0].o.tipo, "erro"); assert.equal(m.avisosPerto[0].b, botao);
    assert.equal(m.avisosFalados[0].o.urgente, true);
    assert.equal(m.janela().length, 0); assert.equal(m.urls.length, 0, "nunca janela com lixo");
  }
  // quem moveu o foco para outro campo durante a geração não perde o foco
  const m = mundo({ nav: { pdfViewerEnabled: true } });
  const { botao } = botaoComIcone(m); const campo = m.doc.createElement("input"); m.doc.body.appendChild(campo);
  await m.P.gerarEPrevia(botao, async () => { campo.focus(); throw new Error("x"); });
  assert.equal(m.doc.activeElement, campo, "foco não é roubado");
  // M2: o erro da tentativa anterior some ao recomeçar
  const aviso = m.doc.createElement("span"); aviso.className = "aviso-perto"; botao.after(aviso);
  let soltar; const p = m.P.gerarEPrevia(botao, () => new Promise((r) => { soltar = r; }));
  assert.equal(aviso.hidden, true, "erro antigo escondido ao recomeçar"); soltar(null); await p;
  // B9: o que já estava aria-disabled volta como estava
  botao.setAttribute("aria-disabled", "true");
  await m.P.gerarEPrevia(botao, async () => { throw new Error("x"); });
  assert.equal(botao.getAttribute("aria-disabled"), "true");
  botao.disabled = true;
  await m.P.gerarEPrevia(botao, async () => m.pdf());
  assert.equal(botao.disabled, true, "disabled nativo nunca é mexido");
});

test("B1: geração que termina depois de a pessoa sair da tela (botão fora do documento ou escondido) não abre janela nem rouba foco nem avisa", async () => {
  for (const sair of [(m, b) => { m.doc.body.removeChild(b); }, (m, b) => { m.doc.escondido = new Set([b]); }]) {
    for (const gerar of [async () => new Blob(["%PDF-1.4"]), async () => { throw new Error("x"); }]) {
      const m = mundo({ nav: { pdfViewerEnabled: true } });
      const { botao } = botaoComIcone(m); const campo = m.doc.createElement("input"); m.doc.body.appendChild(campo); campo.focus();
      const p = m.P.gerarEPrevia(botao, async () => { sair(m, botao); return gerar(); });
      assert.equal(await p, null);
      assert.equal(m.janela().length, 0); assert.equal(m.urls.length, 0); assert.equal(m.avisosPerto.length, 0); assert.equal(m.avisosFalados.length, 0); assert.equal(m.doc.activeElement, campo);
      assert.equal(botao.getAttribute("aria-busy"), null, "o botão volta ao normal mesmo assim");
    }
  }
});

test("B2: geração que trava passa do limite (padrão 60 s, parâmetro `limite`) e vira o erro no padrão; resultado tardio não abre nada", async () => {
  const m = mundo({ nav: { pdfViewerEnabled: true } });
  const { botao, svg, span } = botaoComIcone(m);
  let tarde;
  assert.equal(await m.P.gerarEPrevia(botao, () => new Promise((r) => { tarde = r; }), { limite: 20 }), null);
  assert.equal(m.avisosPerto.length, 1); assert.equal(m.avisosPerto[0].txt, Idioma.t("previa-pdf.erro")); assert.deepEqual(botao.childNodes, [svg, span]);
  tarde(m.pdf()); await new Promise((r) => setTimeout(r, 10));
  assert.equal(m.janela().length, 0, "o PDF que chegou tarde não abre");
  const rapida = await m.P.gerarEPrevia(botao, async () => m.pdf(), { limite: 5000 });
  assert.ok(rapida && m.janela().length === 1, "dentro do limite abre");
  assert.match(ler("src/previa-pdf.js"), /LIMITE = 60000/);
});

test("X15/X17/B8: Compartilhar usa o compartilhar do app; cancelar (AbortError) é silencioso; outra falha vira mensagem junto do botão; aoSalvar e compartilhar que lançam não viram erro solto", async () => {
  const nav = { pdfViewerEnabled: true, canShare: () => true, share: async () => { throw Object.assign(new Error("cancelou"), { name: "AbortError" }); } };
  const tentar = async (compartilhar, aoSalvar) => {
    const m = mundo({ nav }); m.P.abrir({ blob: m.pdf(), nome: "a", compartilhar, aoSalvar });
    const j = m.janela()[0]; j.achar("previa-pdf-compartilhar").clicar(); j.achar("previa-pdf-salvar").clicar();
    await new Promise((r) => setImmediate(r)); return m;
  };
  const chamadas = [];
  let m = await tentar((b, nome) => { chamadas.push(nome); }); assert.deepEqual(chamadas, ["a.pdf"], "o compartilhar do app é o usado"); assert.equal(m.avisosPerto.length, 0);
  m = await tentar(undefined); assert.equal(m.avisosPerto.length, 0, "AbortError do navegador: silêncio"); assert.equal(m.avisosFalados.length, 0);
  m = await tentar(async () => { throw Object.assign(new Error("x"), { name: "AbortError" }); }); assert.equal(m.avisosPerto.length, 0, "AbortError do app: silêncio");
  for (const falha of [async () => { throw new Error("sem rede"); }, () => { throw new TypeError("síncrono"); }, () => Promise.reject(null)]) {
    m = await tentar(falha);
    assert.equal(m.avisosPerto.length, 1); assert.equal(m.avisosPerto[0].txt, Idioma.t("previa-pdf.erro-compartilhar")); assert.equal(m.avisosPerto[0].b.id, "previa-pdf-compartilhar"); assert.equal(m.avisosFalados[0].o.urgente, true);
  }
  const antes = process.listenerCount("unhandledRejection"); let solto = null; const ouvinte = (e) => { solto = e; }; process.on("unhandledRejection", ouvinte);
  await tentar(undefined, () => { throw new Error("aoSalvar quebrou"); }); await tentar(undefined, async () => { throw new Error("aoSalvar assíncrono"); });
  await new Promise((r) => setTimeout(r, 20)); process.off("unhandledRejection", ouvinte);
  assert.equal(solto, null, "nenhum erro solto"); assert.equal(process.listenerCount("unhandledRejection"), antes);
});

test("a peça não usa innerHTML nem user-agent nem timer, e o texto da tela vem do catálogo", () => {
  const codigo = ler("src/previa-pdf.js").split("\n").filter((l) => !/^\s*\/\//.test(l)).join("\n");
  assert.doesNotMatch(codigo, /innerHTML|insertAdjacentHTML|outerHTML/);
  assert.doesNotMatch(codigo, /userAgent|platform|\bmatchMedia\b/);
  assert.doesNotMatch(codigo.replace(/raiz\.(set|clear)Timeout/g, ""), /setTimeout|setInterval|requestAnimationFrame/, "só o limite da geração usa relógio, e vem de `raiz`");
  for (const k of ["titulo", "salvar", "compartilhar", "ver", "fora", "gerando", "erro", "erro-compartilhar"]) assert.ok(Idioma.t("previa-pdf." + k) && !/^previa-pdf\./.test(Idioma.t("previa-pdf." + k)), k);
});
