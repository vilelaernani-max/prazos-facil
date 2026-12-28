// Leva 4 (acessibilidade 2 e 3): as duas peças de src/ com navegador de mentira e relógio manual. Casos do Repositório SoluFácil (tests/e2e/referencia8.e2e.mjs, notas 2 e 3);
// o que precisa do navegador de verdade (foco, Voltar, região lida) está em tests/e2e/leva4.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";

const require = createRequire(import.meta.url);
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const Idioma = require("../src/idioma.js");

// Relógio manual: setTimeout guarda a tarefa, `passar(ms)` roda o que venceu, na ordem.
function relogioManual() {
  let agora = 0, id = 0; const fila = new Map();
  return {
    setTimeout: (f, ms = 0) => { fila.set(++id, { f, em: agora + ms }); return id; },
    clearTimeout: (i) => { fila.delete(i); },
    passar(ms) {
      const fim = agora + ms;
      for (;;) {
        const prox = [...fila].filter(([, t]) => t.em <= fim).sort((a, b) => a[1].em - b[1].em || a[0] - b[0])[0];
        if (!prox) break;
        fila.delete(prox[0]); agora = Math.max(agora, prox[1].em); prox[1].f();
      }
      agora = fim;
    },
  };
}

function avisoFalado({ regioes = true } = {}) {
  const r = relogioManual(), avisosDoConsole = [];
  const falado = [];                                                   // o que o leitor de tela falaria: cada vez que a região passa a ter texto
  // o leitor só fala quando o texto da região muda: escrever o mesmo texto por cima do mesmo texto não é falado
  const corpo = { appendChild(r) { r.parentNode = this; } }, janelas = [];   // janelas (<dialog open>) abertas: a região fala de dentro da última
  const regiao = (nome) => { let t = ""; return { parentNode: corpo, get textContent() { return t; }, set textContent(v) { const antes = t; t = v; if (v && v !== antes) falado.push(nome + ":" + v); } }; };
  const alvos = { "aviso-falado": regiao("a"), "alerta-falado": regiao("u") };
  const raiz = { Idioma, document: { body: corpo, querySelectorAll: () => janelas, getElementById: (id) => (regioes ? alvos[id] : null) || null }, setTimeout: r.setTimeout, clearTimeout: r.clearTimeout, console: { warn: (...a) => avisosDoConsole.push(a.join(" ")) } };
  vm.runInNewContext(ler("src/aviso-falado.js"), raiz);
  return { A: raiz.AvisoFalado, r, falado, alvos, avisosDoConsole, corpo, janelas };
}

test("acessibilidade 3: com janela aberta a região vai para dentro dela (fora dela o leitor não fala) e, fechada a janela, volta para o corpo", () => {
  const c = avisoFalado(), janela = { appendChild(r) { r.parentNode = this; } };
  c.janelas.push(janela);
  c.A.avisar("Salvo na janela"); c.A.avisar("Erro", { urgente: true }); c.r.passar(200);
  assert.equal(c.alvos["aviso-falado"].parentNode, janela); assert.equal(c.alvos["alerta-falado"].parentNode, janela);
  assert.deepEqual(c.falado, ["a:Salvo na janela", "u:Erro"]);
  c.janelas.length = 0;
  c.A.avisar("Depois de fechar"); c.r.passar(200);
  assert.equal(c.alvos["aviso-falado"].parentNode, c.corpo);
});

test("acessibilidade 3: o mesmo aviso dito duas vezes é lido duas vezes (a região esvazia entre eles)", () => {
  const c = avisoFalado();
  c.A.avisar("Item salvo"); c.r.passar(200); c.A.avisar("Item salvo"); c.r.passar(200);
  assert.deepEqual(c.falado, ["a:Item salvo", "a:Item salvo"]);
});

test("acessibilidade 3: vários avisos seguidos, só o último é lido (também quando o segundo vem 20 ms depois do primeiro)", () => {
  const c = avisoFalado();
  c.A.avisar("A"); c.r.passar(20); c.A.avisar("B"); c.r.passar(300);
  assert.deepEqual(c.falado, ["a:B"]);
  const d = avisoFalado();
  d.A.avisar("1"); d.A.avisar("2"); d.A.avisar("3"); d.r.passar(300);
  assert.deepEqual(d.falado, ["a:3"]);
});

test("acessibilidade 3: com `depois` o aviso espera a pessoa parar de digitar e lê só o último", () => {
  const c = avisoFalado();
  c.A.avisar("1 item", { depois: 200 }); c.r.passar(100); c.A.avisar("2 itens", { depois: 200 }); c.r.passar(240);
  assert.deepEqual(c.falado, [], "não leu antes de a pessoa parar");
  c.r.passar(120);
  assert.deepEqual(c.falado, ["a:2 itens"]);
});

test("acessibilidade 3: o urgente vai para a região alert, o comum para a status, e a outra não é tocada", () => {
  const c = avisoFalado();
  c.A.avisar("Sem internet", { urgente: true }); c.r.passar(200);
  assert.deepEqual(c.falado, ["u:Sem internet"]);
  assert.equal(c.alvos["aviso-falado"].textContent, "");
});

test("acessibilidade 3: sem a região no esqueleto o aviso não some calado: devolve false e avisa no console (texto do catálogo)", () => {
  const c = avisoFalado({ regioes: false });
  assert.equal(c.A.avisar("Item salvo"), false);
  assert.deepEqual(c.avisosDoConsole, [Idioma.t("aviso-falado.sem-regiao")]);
});

// ---------- acessibilidade 2 ----------
function anuncio({ titulo = "", comH1 = true, activeId = "" } = {}) {
  const ouvintes = new Map(), h1 = { tabIndex: 0, focado: 0, focus() { doc.activeElement = h1; h1.focado++; } };
  const main = { querySelector: (s) => (s === "h1" && comH1 ? h1 : null) };
  const doc = {
    title: "", activeElement: { id: activeId },
    querySelector: (s) => (s === "[data-titulo]" ? (titulo ? { dataset: { titulo } } : null) : null),
    getElementById: () => null, querySelectorAll: () => [],
    addEventListener: (n, f) => ouvintes.set(n, f), removeEventListener: (n) => ouvintes.delete(n),
  };
  const janela = { history: { state: null, replaceState(e) { this.state = e; } } };
  const raiz = {};
  vm.runInNewContext(ler("src/anuncio-de-tela.js"), raiz);
  return { A: raiz.AnuncioDeTela, doc, janela, h1, main, ouvintes };
}

test("acessibilidade 2: na abertura o foco não se mexe; numa tela nova o foco vai ao h1 da tela e o título da aba é o da rota", () => {
  const c = anuncio({ titulo: "Clientes" });
  const t = c.A.criarAnuncioDeTela({ nomeDoApp: "App Exemplo", principal: () => c.main, doc: c.doc, janela: c.janela });
  t.anunciarTela();
  assert.equal(c.h1.focado, 0, "abertura: o leitor já lê a página");
  assert.equal(c.doc.title, "Clientes · App Exemplo");
  t.anunciarTela();
  assert.equal(c.h1.focado, 1);
  assert.equal(c.h1.tabIndex, -1, "o título aceita foco por código");
});

test("acessibilidade 2: título sem nome do app não sai com ' ·'; sem rota fica só o nome do app", () => {
  const a = anuncio({ titulo: "Cliente" });
  a.A.criarAnuncioDeTela({ nomeDoApp: "", principal: () => a.main, doc: a.doc, janela: a.janela }).anunciarTela();
  assert.equal(a.doc.title, "Cliente");
  const b = anuncio({ titulo: "  " });
  b.A.criarAnuncioDeTela({ nomeDoApp: "App Exemplo", principal: () => b.main, doc: b.doc, janela: b.janela }).anunciarTela();
  assert.equal(b.doc.title, "App Exemplo");
});

test("acessibilidade 2: parar() solta o ouvinte de clique; tela sem h1 não quebra", () => {
  const c = anuncio({ comH1: false });
  const t = c.A.criarAnuncioDeTela({ nomeDoApp: "X", principal: () => c.main, doc: c.doc, janela: c.janela });
  assert.equal(c.ouvintes.has("click"), true);
  t.anunciarTela(); t.anunciarTela();
  t.parar();
  assert.equal(c.ouvintes.has("click"), false);
});
