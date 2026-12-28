// Leva 3 do molde 0.5.0 (interface): regras 4, 5, 13, 15, 21, 22, 30, 58, 60, 105, 112 e 113 do Repositório SoluFácil medidas na tela real, em 320, 390x844 e 1280:
// sem rolagem lateral, controles de 44 px, sem erro de console. O que não tem tela própria (58, 113) tem teste de unidade em tests/erro.test.mjs e tests/dia-vira.test.mjs.
import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { servirHospedeira as servir, abrirNavegador, TELAS } from "./ajuda.mjs";
import { medirLayout } from "./medidas.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
let site, navegador;
before(async () => { site = await servir(); navegador = await abrirNavegador(); });
after(async () => { await navegador?.close(); await site?.fechar(); });

async function abrir(tela, opcoes = {}) {
  const { url = site.url, init, tema, ...ctx } = opcoes;
  const contexto = await navegador.newContext({ viewport: { width: tela.largura, height: tela.altura }, deviceScaleFactor: 1, ...ctx });
  if (init) await contexto.addInitScript(init);
  const pagina = await contexto.newPage();
  const problemas = [];
  pagina.on("pageerror", (e) => problemas.push("erro de página: " + e.message));
  pagina.on("console", (m) => { if (m.type() === "error") problemas.push("console: " + m.text()); });
  await pagina.goto(url);
  await pagina.waitForSelector('html[data-pronto="1"]');
  if (tema === "escuro") await pagina.click("#tema-escuro");
  return { contexto, pagina, problemas };
}
const caixa = (pagina, sel) => pagina.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return { top: r.top, bottom: r.bottom, left: r.left, right: r.right, h: r.height }; }, sel);
async function semRolagem(pagina, onde) {
  const m = await medirLayout(pagina);
  assert.ok(m.sw <= m.w, `${onde}: rolagem lateral ${m.sw} > ${m.w}`);
  assert.deepEqual(m.fora, [], `${onde}: elemento fora da janela`);
  assert.deepEqual(m.estoura, [], `${onde}: texto estoura a própria caixa`);
}
async function controlesGrandes(pagina, escopo, onde) {
  const pequenos = await pagina.evaluate((s) => [...document.querySelectorAll(s + " button, " + s + " input, " + s + " textarea, " + s + " a[href]")].filter((e) => e.checkVisibility()).map((e) => ({ el: e.tagName.toLowerCase() + (e.id ? "#" + e.id : ""), h: e.getBoundingClientRect().height })).filter((x) => x.h < 44), escopo);
  assert.deepEqual(pequenos, [], `${onde}: controle abaixo de 44 px`);
}
const guardadoNoAparelho = (pagina, chave) => pagina.evaluate((k) => localStorage.getItem(k), chave);
const MAX = 200;

for (const tela of TELAS) {
  for (const tema of ["claro", "escuro"]) {
    const nome = `[${tela.nome}/${tema}]`;

    test(`${nome} regra 4: o que foi digitado volta depois de recarregar; salvar apaga o rascunho; senha e documento nunca são guardados`, async () => {
      const { contexto, pagina, problemas } = await abrir(tela, { tema });
      try {
        await pagina.fill("#item-texto", "Rascunho do Rex");
        await pagina.waitForFunction(() => localStorage.getItem("prazos-facil:rascunho:item-novo") !== null);
        assert.equal(JSON.parse(await guardadoNoAparelho(pagina, "prazos-facil:rascunho:item-novo")).dados.texto, "Rascunho do Rex");
        await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]');
        assert.equal(await pagina.inputValue("#item-texto"), "Rascunho do Rex");
        assert.equal(await pagina.textContent("#status-itens"), "Recuperamos o que você estava preenchendo.");
        await semRolagem(pagina, nome + " com rascunho");
        // o aviso de saída passa a valer: o texto recuperado ainda não foi salvo
        const prevenido = await pagina.evaluate(() => { const ev = new Event("beforeunload", { cancelable: true }); window.dispatchEvent(ev); return ev.defaultPrevented; });
        assert.equal(prevenido, true);
        await pagina.click("#salvar-item");
        await pagina.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
        assert.equal(await guardadoNoAparelho(pagina, "prazos-facil:rascunho:item-novo"), null, "salvou: o rascunho some");
        await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]');
        assert.equal(await pagina.inputValue("#item-texto"), "");
        assert.deepEqual(problemas, []);
      } finally { await contexto.close(); }
    });

    test(`${nome} regra 4: rascunho com mais de 7 dias é jogado fora; editar um item não mexe no rascunho`, async () => {
      const velho = { dados: { texto: "velho" }, em: Date.now() - 8 * 24 * 3600 * 1000 }; // relógio-livre: teste de tela, o relógio é do navegador
      const { contexto, pagina } = await abrir(tela, { tema, init: `if (!localStorage.getItem("prazos-facil:rascunho:item-novo") && !sessionStorage.getItem("semeado")) { sessionStorage.setItem("semeado", "1"); localStorage.setItem("prazos-facil:rascunho:item-novo", ${JSON.stringify(JSON.stringify(velho))}); }` });
      try {
        assert.equal(await pagina.inputValue("#item-texto"), "", "vencido: não volta");
        assert.equal(await guardadoNoAparelho(pagina, "prazos-facil:rascunho:item-novo"), null, "e é apagado");
      } finally { await contexto.close(); }
    });

    test(`${nome} regra 60: contador depois de 80%, "N a mais" sem cortar o texto, Salvar barrado e foco devolvido ao campo`, async () => {
      const { contexto, pagina, problemas } = await abrir(tela, { tema });
      try {
        assert.equal(await pagina.evaluate(() => document.getElementById("contador-limite").hidden), true, "vazio: sem contador");
        await pagina.fill("#item-texto", "a".repeat(150));
        assert.equal(await pagina.evaluate(() => document.getElementById("contador-limite").hidden), true, "75%: sem contador");
        await pagina.fill("#item-texto", "a".repeat(170));
        assert.equal(await pagina.textContent("#contador-limite"), `170 de ${MAX}`);
        assert.equal(await pagina.getAttribute("#contador-limite", "aria-hidden"), "true", "o leitor de tela ouve o aviso, não o contador");
        assert.equal(await pagina.textContent("#aviso-limite"), "Faltam 30 letras.");
        await pagina.fill("#item-texto", "a".repeat(MAX + 8));
        assert.equal(await pagina.textContent("#contador-limite"), "8 a mais");
        assert.equal(await pagina.inputValue("#item-texto").then((v) => v.length), MAX + 8, "nada é cortado");
        assert.equal(await pagina.getAttribute("#item-texto", "aria-invalid"), "true");
        assert.equal(await pagina.getAttribute("#salvar-item", "aria-disabled"), "true");
        const cor = await pagina.evaluate(() => getComputedStyle(document.getElementById("contador-limite")).color);
        assert.equal(cor, await pagina.evaluate(() => { const e = document.createElement("i"); e.style.color = "var(--bad)"; document.body.appendChild(e); const c = getComputedStyle(e).color; e.remove(); return c; }), "passou: o contador usa a cor de erro");
        await semRolagem(pagina, nome + " contador");
        await pagina.focus("#salvar-item");
        await pagina.click("#salvar-item", { force: true }); // aria-disabled: o Playwright não clica, a pessoa clica
        assert.equal(await pagina.evaluate(() => document.activeElement.id), "item-texto", "o foco volta ao campo");
        assert.equal(await pagina.evaluate(() => Armazenamento.listarItens().then((l) => l.length)), 0, "não salvou");
        await pagina.keyboard.press("Enter");
        assert.equal(await pagina.evaluate(() => Armazenamento.listarItens().then((l) => l.length)), 0, "Enter também não salva");
        const c = await caixa(pagina, "#item-texto"), b = await caixa(pagina, ".barra-fixa");
        assert.ok(c.top >= 0 && c.bottom <= b.top, "o campo fica entre o topo e a barra fixa: " + JSON.stringify([c, b]));
        await pagina.fill("#item-texto", "a".repeat(MAX));
        assert.equal(await pagina.textContent("#aviso-limite"), "Limite atingido.");
        await pagina.click("#salvar-item");
        await pagina.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
        assert.equal(await pagina.evaluate(() => document.getElementById("contador-limite").hidden), true, "salvou e limpou: o contador some");
        assert.deepEqual(problemas, []);
      } finally { await contexto.close(); }
    });

    test(`${nome} regra 5: dois envios seguidos gravam uma vez só; o botão diz "Salvando…" e fica ocupado; depois volta`, async () => {
      const { contexto, pagina, problemas } = await abrir(tela, { tema });
      try {
        await pagina.evaluate(() => {
          window.__gravacoes = 0;
          const original = Armazenamento.salvarItem;
          window.__espera = new Promise((r) => { window.__liberar = r; });   // a gravação só termina quando o teste manda (nada de janela de tempo fixa)
          Armazenamento.salvarItem = (e, o) => { window.__gravacoes++; return window.__espera.then(() => original(e, o)); };
        });
        await pagina.fill("#item-texto", "Envio duplo");
        await pagina.evaluate(() => { const f = document.getElementById("form-item"); f.requestSubmit(); f.requestSubmit(); });
        await pagina.waitForFunction(() => document.getElementById("salvar-item").getAttribute("aria-busy") === "true");
        const durante = await pagina.evaluate(() => { const b = document.getElementById("salvar-item"); return { texto: b.textContent, ocupado: b.getAttribute("aria-busy"), desabilitado: b.disabled, status: document.getElementById("status-itens").textContent }; });
        assert.deepEqual(durante, { texto: "Salvando…", ocupado: "true", desabilitado: true, status: "Salvando…" });
        await semRolagem(pagina, nome + " salvando");
        await pagina.evaluate(() => window.__liberar());
        await pagina.waitForFunction(() => !document.getElementById("salvar-item").hasAttribute("aria-busy") && document.querySelectorAll("#lista-itens > li").length === 1);   // a condição final (botão livre e lista pronta), não o aviso, que vem antes da lista e do botão
        const depois = await pagina.evaluate(() => { const b = document.getElementById("salvar-item"); return { texto: b.textContent, ocupado: b.getAttribute("aria-busy"), desabilitado: b.disabled, n: window.__gravacoes, itens: document.querySelectorAll("#lista-itens > li").length }; });
        assert.deepEqual(depois, { texto: "Salvar item", ocupado: null, desabilitado: false, n: 1, itens: 1 });
        assert.deepEqual(problemas, []);
      } finally { await contexto.close(); }
    });

    test(`${nome} regra 5: se a gravação falha o botão volta, o erro fica junto do campo e o texto digitado continua`, async () => {
      const { contexto, pagina } = await abrir(tela, { tema });
      try {
        await pagina.evaluate(() => { Armazenamento.salvarItem = () => Promise.reject(new Error("disco com defeito")); });
        await pagina.fill("#item-texto", "Não perder");
        await pagina.click("#salvar-item");
        await pagina.waitForFunction(() => document.getElementById("erro-texto").textContent.includes("disco com defeito"));
        const r = await pagina.evaluate(() => ({ botao: document.getElementById("salvar-item").textContent, ocupado: document.getElementById("salvar-item").getAttribute("aria-busy"), status: document.getElementById("status-itens").textContent, valor: document.getElementById("item-texto").value }));
        assert.deepEqual(r, { botao: "Salvar item", ocupado: null, status: "", valor: "Não perder" });
      } finally { await contexto.close(); }
    });

    test(`${nome} regra 112: texto colado no campo chega sem espaço duro nem caractere invisível`, async () => {
      const { contexto, pagina } = await abrir(tela, { tema });
      try {
        await pagina.evaluate(() => {
          const campo = document.getElementById("item-texto"); campo.focus();
          const dt = new DataTransfer(); dt.setData("text/plain", "Ana\u00A0Souza\u200B  Lima\n");
          campo.dispatchEvent(new ClipboardEvent("paste", { clipboardData: dt, bubbles: true, cancelable: true }));
        });
        assert.equal(await pagina.inputValue("#item-texto"), "Ana Souza Lima");
      } finally { await contexto.close(); }
    });

    test(`${nome} regra 105: nome todo em maiúscula se arruma ao sair do campo, com Desfazer; nome misto fica como está`, async () => {
      const { contexto, pagina, problemas } = await abrir(tela, { tema });
      try {
        await pagina.evaluate(() => {
          const campo = Dom.el("input", { id: "nome-teste", type: "text", autocomplete: "off", autocapitalize: "words", "aria-label": "Nome de teste" });
          const aviso = Dom.el("p", { classe: "dica nome-aviso", id: "nome-aviso" });
          document.getElementById("app").prepend(Dom.el("div", { classe: "campo", id: "nome-caixa" }, campo, aviso));
          Nome.ligarCampoNome(campo, aviso);
        });
        await pagina.fill("#nome-teste", "MARIA DA SILVA"); await pagina.press("#nome-teste", "Tab");
        assert.equal(await pagina.inputValue("#nome-teste"), "Maria da Silva");
        assert.equal(await pagina.textContent("#nome-aviso"), "Arrumei as maiúsculas. Desfazer");
        assert.equal(await pagina.getAttribute("#nome-aviso", "role"), "status");
        await controlesGrandes(pagina, "#nome-caixa", nome + " nome");
        await semRolagem(pagina, nome + " nome arrumado");
        await pagina.click("#nome-aviso button");
        assert.equal(await pagina.inputValue("#nome-teste"), "MARIA DA SILVA");
        assert.equal(await pagina.evaluate(() => document.activeElement.id), "nome-teste", "o Desfazer devolve o foco ao campo");
        await pagina.press("#nome-teste", "Tab");
        assert.equal(await pagina.inputValue("#nome-teste"), "MARIA DA SILVA", "desfeito vale até a pessoa mudar o texto");
        await pagina.fill("#nome-teste", "Ana McLaren"); await pagina.press("#nome-teste", "Tab");
        assert.equal(await pagina.inputValue("#nome-teste"), "Ana McLaren"); assert.equal(await pagina.textContent("#nome-aviso"), "", "o aviso velho some quando a pessoa volta a digitar");
        assert.deepEqual(problemas, []);
      } finally { await contexto.close(); }
    });

    test(`${nome} regra 30: o Voltar fecha só a janela; com texto escrito pergunta antes; o Esc faz o mesmo`, async () => {
      const { contexto, pagina, problemas } = await abrir(tela, { tema });
      try {
        await pagina.evaluate(() => {
          const fechar = Dom.el("button", { type: "button", classe: "btn sm", id: "folha-fechar", texto: "Fechar" });
          const texto = Dom.el("textarea", { id: "folha-texto", rows: "3", "aria-labelledby": "folha-rotulo" });
          const dlg = Dom.el("dialog", { id: "folha", classe: "folha", "aria-labelledby": "folha-titulo" },
            Dom.el("div", { classe: "folha-topo" }, Dom.el("h2", { id: "folha-titulo", texto: "Recado" }), fechar),
            Dom.el("div", { classe: "campo" }, Dom.el("label", { classe: "rotulo", id: "folha-rotulo", for: "folha-texto", texto: "Escreva o recado" }), texto));
          fechar.addEventListener("click", () => Janela.fechar(dlg));
          Janela.ligar(dlg); window.__fechou = 0; dlg.addEventListener("close", () => { window.__fechou++; }); // depois do ouvinte da Janela: vale quando ela já tratou o fechamento
          document.body.appendChild(dlg);
          window.__abrir = () => Janela.abrir(dlg);
        });
        const aberta = () => pagina.evaluate(() => document.getElementById("folha").open);
        const url = await pagina.evaluate(() => location.href);
        // sem nada escrito: o Voltar fecha a janela e não sai da tela
        await pagina.evaluate(() => window.__abrir()); assert.equal(await aberta(), true);
        await semRolagem(pagina, nome + " janela aberta"); await controlesGrandes(pagina, "#folha", nome + " janela");
        await pagina.goBack().catch(() => {});
        await pagina.waitForFunction(() => window.__fechou === 1);
        assert.equal(await pagina.evaluate(() => location.href), url, "continua na mesma tela");
        // com texto: o Voltar pergunta
        await pagina.evaluate(() => window.__abrir()); await pagina.fill("#folha-texto", "recado importante");
        await pagina.evaluate(() => history.back());
        await pagina.waitForSelector("#descartar-aviso");
        assert.equal(await aberta(), true, "a janela fica aberta enquanto pergunta");
        assert.equal(await pagina.textContent("#descartar-aviso p"), "Descartar o que você escreveu?");
        assert.equal(await pagina.getAttribute("#descartar-aviso", "data-tela"), "", "B8: a pergunta é uma tela própria para a conferência 10");
        assert.equal(await pagina.evaluate(() => document.activeElement.id), "descartar-continuar");
        await semRolagem(pagina, nome + " pergunta"); await controlesGrandes(pagina, "#folha", nome + " pergunta");
        await pagina.evaluate(() => history.back()); // segundo Voltar com a pergunta aberta é ignorado
        await pagina.waitForTimeout(150);
        assert.equal(await pagina.locator("#descartar-aviso").count(), 1);
        await pagina.click("#descartar-continuar");
        assert.equal(await aberta(), true); assert.equal(await pagina.inputValue("#folha-texto"), "recado importante");
        // o Esc também pergunta; descartar fecha
        await pagina.keyboard.press("Escape"); await pagina.waitForSelector("#descartar-aviso");
        await pagina.click("#descartar-sim");
        await pagina.waitForFunction(() => window.__fechou === 2);
        assert.equal(await pagina.evaluate(() => location.href), url);
        assert.deepEqual(problemas, []);
      } finally { await contexto.close(); }
    });

    test(`${nome} regra 13: o aviso "Versão nova pronta" fica acima da barra fixa, sem cobrir o fim da página, com Atualizar de 44 px`, async () => {
      const { contexto, pagina, problemas } = await abrir(tela, { tema });
      try {
        await pagina.evaluate(() => { window.__atualizou = 0; Atualizacao.mostrar(() => { window.__atualizou++; }); });
        assert.equal(await pagina.textContent("#aviso-versao p"), "Versão nova pronta");
        assert.equal(await pagina.getAttribute("#aviso-versao", "role"), "region");
        const a = await caixa(pagina, "#aviso-versao"), b = await caixa(pagina, ".barra-fixa");
        assert.ok(a.bottom <= b.top + 0.5, `o aviso fica acima da barra: ${a.bottom} > ${b.top}`);
        assert.ok(a.left >= 0 && a.right <= tela.largura);
        await controlesGrandes(pagina, "#aviso-versao", nome + " aviso de versão");
        await semRolagem(pagina, nome + " aviso de versão");
        // o fim da página continua alcançável: o último cartão rola até ficar acima do aviso
        await pagina.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        const ultimo = await pagina.evaluate(() => { const r = document.querySelector("main > section:last-of-type").getBoundingClientRect(); return r.bottom; });
        assert.ok(ultimo <= a.top + 0.5, `o fim da página não pode ficar atrás do aviso: ${ultimo} > ${a.top}`);
        await pagina.click("#aviso-versao button");
        assert.equal(await pagina.evaluate(() => window.__atualizou), 1);
        await pagina.evaluate(() => Atualizacao.mostrar(() => {}));
        assert.equal(await pagina.locator("#aviso-versao").count(), 1, "um aviso só");
        assert.deepEqual(problemas, []);
      } finally { await contexto.close(); }
    });

    test(`${nome} regra 22: o convite aparece só no segundo uso, quando dá para instalar; "Agora não" some por 30 dias; Instalar chama o pedido do sistema`, async () => {
      const init = `if (!sessionStorage.getItem("semeado")) { sessionStorage.setItem("semeado", "1"); if (!localStorage.getItem("prazos-facil:instalar.usos")) localStorage.setItem("prazos-facil:instalar.usos", "1"); }`;
      const { contexto, pagina, problemas } = await abrir(tela, { tema, init });
      try {
        assert.equal(await pagina.evaluate(() => Instalar.atual().usos()), 2, "o segundo uso foi contado");
        assert.equal(await pagina.locator("#aviso-instalar").count(), 0, "sem pedido do navegador não há como instalar: não convida");
        assert.equal(await pagina.evaluate(() => document.getElementById("btn-instalar").hidden), true);
        await pagina.evaluate(() => {
          window.__pediu = 0;
          const ev = new Event("beforeinstallprompt", { cancelable: true });
          ev.prompt = () => { window.__pediu++; return Promise.resolve(); }; ev.userChoice = Promise.resolve({ outcome: "dismissed" });
          window.dispatchEvent(ev);
        });
        await pagina.waitForSelector("#aviso-instalar");
        assert.equal(await pagina.textContent("#aviso-instalar p"), "Instalar o app neste aparelho?");
        const a = await caixa(pagina, "#aviso-instalar"), b = await caixa(pagina, ".barra-fixa");
        assert.ok(a.bottom <= b.top + 0.5 && a.left >= 0 && a.right <= tela.largura, "acima da barra e dentro da tela: " + JSON.stringify([a, b]));
        await controlesGrandes(pagina, "#aviso-instalar", nome + " convite"); await semRolagem(pagina, nome + " convite");
        assert.equal(await pagina.evaluate(() => document.getElementById("btn-instalar").hidden), false, "em Aparelho o botão fica");
        await pagina.fill("#item-texto", "x"); await pagina.focus("#item-texto");
        assert.equal(await pagina.locator("#aviso-instalar").count(), 0, "entrou num campo: o convite sai da frente");
        await pagina.click("#btn-instalar");
        await pagina.waitForFunction(() => window.__pediu === 1);
        await pagina.waitForFunction(() => document.getElementById("btn-instalar").hidden, null, { timeout: 2000 });
        assert.notEqual(await guardadoNoAparelho(pagina, "prazos-facil:instalar.dispensouEm"), null, "recusou no sistema: lembra por 30 dias");
        await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]');
        assert.equal(await pagina.locator("#aviso-instalar").count(), 0);
        assert.deepEqual(problemas, []);
      } finally { await contexto.close(); }
    });

    test(`${nome} regra 22: no iPhone o convite mostra os dois passos (sem pedido do navegador)`, async () => {
      const init = `if (!sessionStorage.getItem("semeado")) { sessionStorage.setItem("semeado", "1"); if (!localStorage.getItem("prazos-facil:instalar.usos")) localStorage.setItem("prazos-facil:instalar.usos", "1"); }`;
      const { contexto, pagina, problemas } = await abrir(tela, { tema, init, userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148" });
      try {
        await pagina.waitForSelector("#aviso-instalar");
        await pagina.click("#aviso-instalar button:first-of-type");
        assert.equal(await pagina.locator("#aviso-instalar ol li").count(), 2);
        assert.equal(await pagina.textContent("#aviso-instalar button"), "Entendi");
        await controlesGrandes(pagina, "#aviso-instalar", nome + " passos"); await semRolagem(pagina, nome + " passos do iPhone");
        const a = await caixa(pagina, "#aviso-instalar"), b = await caixa(pagina, ".barra-fixa");
        assert.ok(a.bottom <= b.top + 0.5 && a.top >= 0, "os passos cabem acima da barra: " + JSON.stringify([a, b]));
        await pagina.click("#aviso-instalar button");
        assert.equal(await pagina.locator("#aviso-instalar").count(), 0);
        assert.deepEqual(problemas, []);
      } finally { await contexto.close(); }
    });
  }

  test(`[${tela.nome}] regra 15: o estado de "guardado de vez" aparece em Neste aparelho e o navegador é perguntado uma vez só, depois da primeira gravação`, async () => {
    const init = `window.__persist = 0; if (navigator.storage) { navigator.storage.persist = () => { window.__persist++; return Promise.resolve(false); }; navigator.storage.persisted = () => Promise.resolve(false); }`;
    const { contexto, pagina, problemas } = await abrir(tela, { init });
    try {
      await pagina.waitForFunction(() => document.getElementById("guardado-estado").textContent !== "");
      assert.match(await pagina.textContent("#guardado-estado"), /^Guardado de vez: ainda não\./);
      assert.equal(await pagina.evaluate(() => window.__persist), 0, "nunca pede ao abrir");
      for (const texto of ["Primeiro", "Segundo"]) {
        await pagina.fill("#item-texto", texto); await pagina.click("#salvar-item");
        await pagina.waitForFunction((t) => [...document.querySelectorAll(".item-texto")].some((e) => e.textContent === t), texto);
      }
      assert.equal(await pagina.evaluate(() => window.__persist), 1, "pediu uma vez só");
      await pagina.waitForFunction(() => document.getElementById("status").textContent.includes("Para não perder seus dados"));
      assert.equal(await pagina.getAttribute("#status", "role"), "status");
      await semRolagem(pagina, `[${tela.nome}] guardado de vez`); await controlesGrandes(pagina, "main", `[${tela.nome}] Neste aparelho`);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });

  test(`[${tela.nome}] M5: o aviso do nome arrumado não empurra o botão que a pessoa está apertando (mouse e toque)`, async () => {
    for (const toque of [false, true]) {
      const { contexto, pagina, problemas } = await abrir(tela, toque ? { hasTouch: true } : {});
      try {
        await pagina.evaluate(() => {
          const campo = Dom.el("input", { id: "nome-teste", type: "text", autocomplete: "off", "aria-label": "Nome de teste" });
          const aviso = Dom.el("p", { classe: "dica nome-aviso", id: "nome-aviso" });
          const abaixo = Dom.el("button", { type: "button", classe: "btn", id: "abaixo", texto: "Botão logo abaixo" });
          window.__cliques = 0; abaixo.addEventListener("click", () => { window.__cliques++; });
          document.getElementById("app").prepend(Dom.el("div", { classe: "campo", id: "nome-caixa" }, campo, aviso, abaixo));
          Nome.ligarCampoNome(campo, aviso);
        });
        await pagina.fill("#nome-teste", "MARIA DA SILVA");
        const b = await caixa(pagina, "#abaixo"), x = (b.left + b.right) / 2, y = (b.top + b.bottom) / 2;
        if (toque) await pagina.touchscreen.tap(x, y);
        else { await pagina.mouse.move(x, y); await pagina.mouse.down(); await pagina.waitForTimeout(150); await pagina.mouse.up(); }
        assert.equal(await pagina.evaluate(() => window.__cliques), 1, (toque ? "toque" : "mouse") + ": o botão foi clicado, o aviso não o empurrou entre apertar e soltar");
        await pagina.waitForFunction(() => document.getElementById("nome-aviso").textContent.startsWith("Arrumei as maiúsculas"));
        assert.equal(await pagina.inputValue("#nome-teste"), "Maria da Silva");
        assert.deepEqual(problemas, []);
      } finally { await contexto.close(); }
    }
  });

  test(`[${tela.nome}] regra 30 (correções): fechar A e abrir B não fecha B; Esc de novo continua escrevendo; fechar por código limpa a pergunta; Descartar reabre limpa; select e caixa contam; campo preenchido por código não pergunta; recarregar limpa o histórico`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela);
    try {
      await pagina.evaluate(() => {
        const nova = (id, ...filhos) => { const dlg = Dom.el("dialog", { id, classe: "folha", "aria-label": id }, ...filhos); Janela.ligar(dlg); document.body.appendChild(dlg); return dlg; };
        nova("folha-a", Dom.el("textarea", { id: "a-texto", "aria-label": "texto a" }));
        nova("folha-b", Dom.el("textarea", { id: "b-texto", "aria-label": "texto b" }),
          Dom.el("select", { id: "b-lista", "aria-label": "lista" }, Dom.el("option", { value: "1", selected: true, texto: "Um" }), Dom.el("option", { value: "2", texto: "Dois" })),
          Dom.el("input", { id: "b-caixa", type: "checkbox", "aria-label": "caixa" }), Dom.el("input", { id: "b-codigo", type: "text", "aria-label": "preenchido por código" }));
        window.__a = document.getElementById("folha-a"); window.__b = document.getElementById("folha-b");
      });
      const url = await pagina.evaluate(() => location.href);
      const aberta = (id) => pagina.evaluate((i) => document.getElementById(i).open, id);
      const modal = () => pagina.evaluate(() => !!history.state?.modal);
      // A fecha e B abre logo depois: o Voltar que a Janela pede ao fechar A não pode fechar B
      await pagina.evaluate(() => { Janela.abrir(window.__a); window.__a.close(); Janela.abrir(window.__b); });
      await pagina.waitForTimeout(300);
      assert.equal(await aberta("folha-b"), true, "B continua aberta depois do histórico de A voltar");
      await pagina.evaluate(() => history.back());
      await pagina.waitForFunction(() => !document.getElementById("folha-b").open);
      assert.equal(await pagina.evaluate(() => location.href), url, "o Voltar fechou só a janela B");
      // fechar por código: o estado do histórico não fica preso
      await pagina.evaluate(() => { Janela.abrir(window.__a); window.__a.close(); });
      await pagina.waitForFunction(() => !history.state?.modal);
      assert.equal(await modal(), false, "fechar por dlg.close() devolve o histórico");
      // Esc de novo = continuar escrevendo, e o foco volta ao campo
      await pagina.evaluate(() => Janela.abrir(window.__b)); await pagina.fill("#b-texto", "recado");
      await pagina.keyboard.press("Escape"); await pagina.waitForSelector("#descartar-aviso");
      await pagina.keyboard.press("Escape");
      await pagina.waitForFunction(() => !document.getElementById("descartar-aviso"));
      assert.equal(await aberta("folha-b"), true); assert.equal(await pagina.inputValue("#b-texto"), "recado");
      assert.equal(await pagina.evaluate(() => document.activeElement.id), "b-texto", "Continuar escrevendo devolve o foco ao campo");
      // "Continuar" pelo botão também devolve o foco
      await pagina.keyboard.press("Escape"); await pagina.click("#descartar-continuar");
      assert.equal(await pagina.evaluate(() => document.activeElement.id), "b-texto");
      // fechada por código com a pergunta aberta: a faixa não volta na próxima abertura
      await pagina.keyboard.press("Escape"); await pagina.waitForSelector("#descartar-aviso");
      await pagina.evaluate(() => window.__b.close());
      await pagina.waitForFunction(() => !history.state?.modal);
      assert.equal(await pagina.locator("#descartar-aviso").count(), 0, "fechou por código: a pergunta some");
      await pagina.evaluate(() => Janela.abrir(window.__b));
      assert.equal(await pagina.locator("#descartar-aviso").count(), 0, "reabriu sem a pergunta velha");
      // Descartar reabre limpa e sem perguntar de novo
      await pagina.keyboard.press("Escape"); await pagina.waitForSelector("#descartar-aviso"); await pagina.click("#descartar-sim");
      await pagina.waitForFunction(() => !document.getElementById("folha-b").open);
      await pagina.evaluate(() => Janela.abrir(window.__b));
      assert.equal(await pagina.inputValue("#b-texto"), "", "Descartar limpou a janela");
      await pagina.keyboard.press("Escape"); await pagina.waitForFunction(() => !document.getElementById("folha-b").open);
      assert.equal(await pagina.locator("#descartar-aviso").count(), 0, "limpa: fecha direto");
      // lista e caixa contam como escrever
      for (const [acao, id] of [["lista", "#b-lista"], ["caixa", "#b-caixa"]]) {
        await pagina.evaluate(() => Janela.abrir(window.__b));
        if (acao === "lista") await pagina.selectOption(id, "2"); else await pagina.check(id);
        await pagina.keyboard.press("Escape"); await pagina.waitForSelector("#descartar-aviso");
        await pagina.click("#descartar-sim"); await pagina.waitForFunction(() => !document.getElementById("folha-b").open);
      }
      // campo preenchido por código não pergunta
      await pagina.evaluate(() => { Janela.abrir(window.__b); document.getElementById("b-codigo").value = "veio do código"; });
      await pagina.keyboard.press("Escape"); await pagina.waitForFunction(() => !document.getElementById("folha-b").open);
      assert.equal(await pagina.locator("#descartar-aviso").count(), 0, "preenchido por código: fecha direto");
      // recarregar com a janela "aberta" no histórico: o estado volta limpo
      await pagina.waitForFunction(() => !history.state?.modal);   // o Voltar da janela que acabou de fechar já foi
      await pagina.evaluate(() => history.pushState({ modal: true }, ""));
      await pagina.reload(); await pagina.waitForSelector('html[data-pronto="1"]');
      assert.equal(await modal(), false, "recarregar limpa o estado da janela");
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });

  test(`[${tela.nome}] M2: Atualizar com texto digitado pergunta antes; continuar escrevendo não perde nada nem trava o botão; sair atualiza`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela);
    try {
      await pagina.evaluate(() => { window.__atualizou = 0; Atualizacao.mostrar(() => { window.__atualizou++; }); });
      await pagina.fill("#item-texto", "digitado e ainda não salvo");
      await pagina.click("#aviso-versao button");
      await pagina.waitForSelector("#aviso-sair:not([hidden])");
      assert.equal(await pagina.evaluate(() => window.__atualizou), 0, "não atualizou com texto sem salvar");
      assert.equal(await pagina.isDisabled("#aviso-versao button"), false, "o botão não fica travado");
      await pagina.click("#aviso-sair-continuar");
      assert.equal(await pagina.inputValue("#item-texto"), "digitado e ainda não salvo");
      assert.equal(await pagina.evaluate(() => window.__atualizou), 0);
      await pagina.click("#aviso-versao button"); await pagina.waitForSelector("#aviso-sair:not([hidden])");
      await pagina.click("#aviso-sair-sair");
      await pagina.waitForFunction(() => window.__atualizou === 1);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });

  test(`[${tela.nome}] M9 e R6: o texto digitado durante a gravação não deixa o rascunho antigo para trás; editar um item nunca grava rascunho de item novo`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela);
    try {
      await pagina.evaluate(() => {
        window.__espera = new Promise((r) => { window.__liberar = r; });
        const original = Armazenamento.salvarItem; Armazenamento.salvarItem = (e, o) => window.__espera.then(() => original(e, o));
      });
      await pagina.fill("#item-texto", "abc");
      await pagina.waitForFunction(() => localStorage.getItem("prazos-facil:rascunho:item-novo") !== null);
      await pagina.click("#salvar-item");
      await pagina.waitForFunction(() => document.getElementById("salvar-item").getAttribute("aria-busy") === "true");
      await pagina.fill("#item-texto", "abcd");                      // durante a gravação, antes do rascunho novo ser gravado
      await pagina.evaluate(() => window.__liberar());
      await pagina.waitForFunction(() => document.getElementById("status-itens").textContent.startsWith("Item salvo"));
      await pagina.waitForTimeout(700);                               // passa o meio segundo do rascunho: nada pode ser gravado
      assert.equal(await guardadoNoAparelho(pagina, "prazos-facil:rascunho:item-novo"), null, "nem o rascunho velho nem um novo de item que agora está em edição");
      // R6: um item aberto para editar não grava rascunho de item novo
      await pagina.evaluate(() => { document.getElementById("btn-novo").click(); });
      await pagina.fill("#item-texto", "outro item"); await pagina.click("#salvar-item");
      await pagina.waitForFunction(() => document.getElementById("status-itens").textContent === "Item salvo.");
      await pagina.click("#lista-itens .item .btn:not(.perigo)");
      await pagina.waitForFunction(() => document.getElementById("modo-item").textContent.startsWith("Editando"));
      await pagina.fill("#item-texto", "editando isto"); await pagina.waitForTimeout(700);
      assert.equal(await guardadoNoAparelho(pagina, "prazos-facil:rascunho:item-novo"), null, "edição não vira rascunho");
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });

  test(`[${tela.nome}] A1 e A2 no navegador de verdade: campos de mesmo name, caixas, lista múltipla e botões de opção voltam no lugar; senha, cartão e código de uso único nunca são guardados`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela);
    try {
      const resultado = await pagina.evaluate(async () => {
        const f = Dom.el("form", { id: "f-grupo" },
          Dom.el("input", { name: "tel[]", value: "" }), Dom.el("input", { name: "tel[]", value: "" }),
          Dom.el("input", { type: "checkbox", name: "c" }), Dom.el("input", { type: "checkbox", name: "c" }), Dom.el("input", { type: "checkbox", name: "c" }),
          Dom.el("select", { name: "t", multiple: true }, Dom.el("option", { value: "a", texto: "a" }), Dom.el("option", { value: "b", texto: "b" }), Dom.el("option", { value: "c", texto: "c" })),
          Dom.el("input", { type: "radio", name: "v", value: "x" }), Dom.el("input", { type: "radio", name: "v", value: "y" }),
          Dom.el("input", { name: "senha-nova", type: "text", autocomplete: "new-password" }), Dom.el("input", { name: "cartao", autocomplete: "cc-number" }), Dom.el("input", { name: "codigo", autocomplete: "one-time-code" }), Dom.el("input", { name: "oculto", type: "hidden", value: "OCULTO_Z9" }));
        document.body.appendChild(f);
        const E = f.elements;
        const poe = () => { E["tel[]"][0].value = "111"; E["tel[]"][1].value = "222"; E.c[0].checked = true; E.c[2].checked = true; E.t.options[0].selected = true; E.t.options[2].selected = true; E.v[1].checked = true; E["senha-nova"].value = "SEGREDO_1"; E.cartao.value = "4111SEGREDO_2"; E.codigo.value = "SEGREDO_3"; };
        poe();
        const r = Rascunho.ligar(f, { chave: "e2e-grupo" });
        E["tel[]"][0].dispatchEvent(new Event("input", { bubbles: true }));
        await new Promise((ok) => setTimeout(ok, 700));
        const guardado = localStorage.getItem("prazos-facil:rascunho:e2e-grupo");
        f.reset();
        const r2 = Rascunho.ligar(f, { chave: "e2e-grupo" }); const voltou = r2.recuperar();
        return { guardado, voltou, tel: [E["tel[]"][0].value, E["tel[]"][1].value], c: [...E.c].map((x) => x.checked), t: [...E.t.options].map((o) => o.selected), v: [...E.v].map((x) => x.checked), senha: E["senha-nova"].value + E.cartao.value + E.codigo.value };
      });
      assert.ok(!/SEGREDO_|OCULTO_Z9/.test(resultado.guardado), "nada sensível no aparelho: " + resultado.guardado);
      assert.deepEqual([resultado.voltou, resultado.tel, resultado.c, resultado.t, resultado.v, resultado.senha], [true, ["111", "222"], [true, false, true], [true, false, true], [false, true], ""]);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
  });

  test(`[${tela.nome}] regra 15 (correção): passou de 80% do espaço do navegador, o app avisa; abaixo disso, não`, async () => {
    for (const [usado, avisa] of [[85, true], [79, false]]) {
      const init = `if (navigator.storage) navigator.storage.estimate = () => Promise.resolve({ usage: ${usado}, quota: 100 });`;
      const { contexto, pagina, problemas } = await abrir(tela, { init });
      try {
        await pagina.waitForTimeout(300);
        assert.equal((await pagina.textContent("#status")).includes("Falta pouco espaço"), avisa, usado + "% do espaço");
        assert.deepEqual(problemas, []);
      } finally { await contexto.close(); }
    }
  });

  test(`[${tela.nome}] regra 21: o atalho do ícone "Novo item" abre a tela com o foco no campo`, async () => {
    const { contexto, pagina, problemas } = await abrir(tela, { url: site.url + "#item-texto" });
    try {
      assert.equal(await pagina.evaluate(() => document.activeElement.id), "item-texto");
      const manifest = await (await pagina.request.get(site.url + "manifest.webmanifest")).json();
      assert.deepEqual(manifest.shortcuts.map((a) => a.url), ["./#item-texto", "./#t-backup"]);
      assert.deepEqual(problemas, []);
    } finally { await contexto.close(); }
    // o navegador também foca o alvo do # sozinho: por isso se conta quem chama `focus()` (o app tem de chamar para o campo)
    const outra = await abrir(tela, { init: `window.__focos = []; const f = HTMLElement.prototype.focus; HTMLElement.prototype.focus = function (...a) { window.__focos.push(this.id); return f.apply(this, a); }; history.replaceState(null, "", "#item-texto");` });
    try { assert.ok((await outra.pagina.evaluate(() => window.__focos)).includes("item-texto"), "o app dá o foco ao ver #item-texto"); } finally { await outra.contexto.close(); }
  });
}

// ---------- regra 13 de ponta a ponta: service worker de verdade, numa cópia do molde ----------
test("regra 13: versão nova no ar: o aviso aparece, nada recarrega sozinho, e o Atualizar troca a versão e recarrega uma vez só", async () => {
  const copia = mkdtempSync(path.join(tmpdir(), "molde-sw-"));
  cpSync(RAIZ, copia, { recursive: true, filter: (o) => !/[\\/](node_modules|test-results|\.git)([\\/]|$)/.test(o) });
  process.env.MOLDE_RAIZ = copia;
  const { servirHospedeira: servirCopia } = await import("./ajuda.mjs?copia-sw");
  delete process.env.MOLDE_RAIZ;
  const servidor = await servirCopia();
  const { contexto, pagina, problemas } = await abrir(TELAS[1], { url: servidor.url });
  try {
    await pagina.evaluate(() => navigator.serviceWorker.ready);
    await pagina.reload(); await pagina.waitForFunction(() => !!navigator.serviceWorker.controller);
    assert.equal(await pagina.locator("#aviso-versao").count(), 0, "a versão atual não avisa");
    await pagina.fill("#item-texto", "digitado antes da versão nova");
    // publica a versão nova: o sw.js muda
    const arq = path.join(copia, "tests/apoio/hospedeira/sw.js");   // a página de demonstração tem o sw.js dela
    writeFileSync(arq, readFileSync(arq, "utf8").replace('const VERSAO = "0.1.0";', 'const VERSAO = "9.9.9";'));
    await pagina.evaluate(() => { window.__marca = "mesma-pagina"; return navigator.serviceWorker.getRegistration().then((r) => r.update()); });
    await pagina.waitForSelector("#aviso-versao");
    assert.equal(await pagina.evaluate(() => window.__marca), "mesma-pagina", "a página não recarregou sozinha");
    assert.equal(await pagina.inputValue("#item-texto"), "digitado antes da versão nova", "e o que está digitado continua aí");
    assert.deepEqual(await pagina.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => [!!r.waiting, new URL(r.active.scriptURL).pathname])), [true, "/sw.js"], "a versão nova espera, a antiga segue servindo");
    assert.ok((await pagina.evaluate(() => caches.keys())).includes("prazos-facil-0.1.0"), "o cache da versão em uso continua");
    const navegou = pagina.waitForNavigation({ waitUntil: "load" });
    await pagina.click("#aviso-versao button");
    await pagina.click("#aviso-sair-sair");   // há texto digitado e não salvo: o Atualizar pergunta antes (M2)
    await navegou; await pagina.waitForSelector('html[data-pronto="1"]');
    assert.equal(await pagina.evaluate(() => window.__marca), undefined, "recarregou");
    await pagina.waitForFunction(() => caches.keys().then((k) => k.join() === "prazos-facil-9.9.9"));
    assert.equal(await pagina.locator("#aviso-versao").count(), 0, "depois de atualizar o aviso some");
    assert.deepEqual(problemas, []);
  } finally { await contexto.close(); await servidor.fechar(); rmSync(copia, { recursive: true, force: true }); }
});
