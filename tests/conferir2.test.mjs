// 0.12.0, 2º commit (correções do ataque e da revisão visual): o que se prova sem navegador. O resto está em tests/e2e/conferir.e2e.mjs.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";

const require = createRequire(import.meta.url);
const Backup = require("../src/backup.js");
const Conferir = require("../src/backup-conferir.js");
const { t } = require("../src/idioma.js");
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const APP = "prazos-facil";
const OPCOES = { app: APP, versaoApp: "0.12.0", criadoEm: "2026-12-26T10:00:00-03:00" };
const itens = (n) => Array.from({ length: n }, (_, i) => ({ id: "s" + String(i + 1).padStart(3, "0"), texto: "Item " + (i + 1), criadoEm: 1700000000000 + i, atualizadoEm: 1700000000000 + i }));
const aberto = (texto) => Backup.importar(texto, { app: APP });
const VERSAO = /VERSAO = "([^"]+)"/.exec(ler("src/versao.js"))[1];

// ---------- M2: Backup.importar nunca lança ----------
const aninhado = (n, obj) => { let v = 1; for (let i = 0; i < n; i++) v = obj ? { a: v } : [v]; return v; };
test("M2: dados com 20.000 níveis de aninhamento (listas e objetos) viram erro claro, nunca exceção; 50 níveis ainda valem", () => {
  for (const obj of [false, true]) {
    const fundo = "[".repeat(20000) + "1" + "]".repeat(20000);
    const texto = obj ? '{"app":"prazos-facil","formato":1,"dados":{"itens":[],"x":' + '{"a":'.repeat(20000) + "1" + "}".repeat(20000) + "}}" : '{"app":"prazos-facil","formato":1,"dados":{"itens":[],"x":' + fundo + "}}";
    let r; assert.doesNotThrow(() => { r = aberto(texto); }, "20.000 níveis, " + (obj ? "objetos" : "listas"));
    assert.equal(r.ok, false);
    assert.match(r.erro, /backup válido/, "frase clara, sem pilha nem JSON");
  }
  for (const obj of [false, true]) assert.equal(aberto(JSON.stringify({ app: APP, formato: 1, dados: { itens: [], x: aninhado(50, obj) } })).ok, true, "50 níveis");
  assert.equal(aberto(JSON.stringify({ app: APP, formato: 1, dados: { itens: [], x: aninhado(300, false) } })).ok, false, "300 níveis: acima do limite");
});
test("M2: chave proibida em qualquer profundidade (e dentro de lista) continua recusada, com a frase das chaves", () => {
  const com = (v) => aberto('{"app":"prazos-facil","formato":1,"dados":' + v + "}");
  for (const v of ['{"itens":[{"__proto__":1}]}', '{"a":{"b":[{"constructor":2}]}}', '{"prototype":3}']) { const r = com(v); assert.equal(r.ok, false, v); assert.match(r.erro, /chaves proibidas/); }
  assert.equal(com('{"itens":[],"a":[[{"b":1}]]}').ok, true);
});
test("M2: versaoApp que não é texto (objeto com toString/valueOf, lista, número, null) vale como vazio e não lança", () => {
  for (const v of ['{"toString":"x"}', '{"valueOf":1,"toString":2}', '["0.12.0"]', "12", "null", "true", '{"a":1}']) {
    let r; assert.doesNotThrow(() => { r = aberto('{"app":"prazos-facil","formato":1,"versaoApp":' + v + ',"dados":{"itens":[]}}'); }, v);
    assert.equal(r.ok, true, v); assert.equal(r.versaoApp, "", v);
    assert.doesNotThrow(() => Conferir.analisar(r), v);
  }
  assert.equal(aberto('{"app":"prazos-facil","formato":1,"versaoApp":"0.11.0","dados":{"itens":[]}}').versaoApp, "0.11.0");
});
test("M2: o arquivo com senha com dados fundos demais também vira erro (importarCifrado não rejeita nem lança)", async () => {
  // Desde o 3º commit o exportar recusa dados fundos (tests/lembrete.test.mjs): o arquivo fundo é fabricado com um getter que só mostra o fundo depois da conferência.
  let leituras = 0; const fundo = aninhado(500, false);
  const texto = await Backup.exportarCifrado({ itens: [], get x() { return leituras++ ? fundo : 1; } }, OPCOES, "frase longa de teste");
  const r = await Backup.importarCifrado(texto, "frase longa de teste", { app: APP });
  assert.equal(r.ok, false); assert.match(r.erro, /backup válido/);
});
test("M2: o leitor do app nunca deixa a tela vazia: erro 'Arquivo inválido' no padrão (faixa vermelha) quando a leitura lança", () => {
  const app = ler("src/app.js") + ler("src/app-restaurar.js");
  const onload = /leitor\.onload = function \(\) \{([\s\S]*?)\n {4,6}\};/.exec(app)[1];
  assert.match(onload, /try \{[\s\S]*Backup\.importar[\s\S]*\} catch \(e\) \{ mostrar\(t\("backup\.recusado", \{ erro: t\("backup\.erro\.invalido"\) \}\), true\); \}/);
  assert.equal(t("backup.recusado", { erro: t("backup.erro.invalido") }), "Backup recusado: arquivo inválido.");
});

// ---------- B2: selo ausente em quem diz ser da versão que sempre grava ----------
const semSelo = (versao) => { const o = JSON.parse(Backup.exportar({ itens: itens(2) }, { ...OPCOES, versaoApp: versao })); delete o.selo; return JSON.stringify(o); };
test("B2: versão declarada >= 0.12.0 sem selo é 'incompleto ou alterado' (nunca 'versão antiga'); abaixo disso segue 'sem selo' e a conferência passa", () => {
  for (const v of ["0.1.0", "0.1.1", "0.12.0", "0.100.0", "1.0.0", "v0.1.0"]) {
    const a = Conferir.analisar(aberto(semSelo(v)));
    assert.equal(a.erro, "sem-selo", v);
    const frase = Conferir.linhas(a, 1).join(" ");
    assert.match(frase, /incompleto ou foi alterado/, v); assert.match(frase, /Não use para restaurar/); assert.doesNotMatch(frase, /antiga/i);
  }
  for (const v of ["0.0.9", "0.0.1", "0.0.6", "", "lixo"]) {   // sem selo não passa por "versão antiga" no Prazos Fácil (ataque 2, item 6): só com um ponto sem `semAntigo`
    assert.equal(Conferir.analisar(aberto(semSelo(v))).erro, "sem-selo", "contornar apagando ou baixando a versão: " + v);
    const a = Conferir.analisar(aberto(semSelo(v)), { ...Conferir.ponto, semAntigo: false });
    assert.equal(a.erro, "", v); assert.equal(a.selo, "ausente", v);
    assert.match(Conferir.linhas(a, 2)[0], /versão antiga/);
  }
  const antiga = JSON.parse(readFileSync(new URL("./fixtures/copia-0.6.1.json", import.meta.url), "utf8")); antiga.versaoApp = "0.0.6";   // a cópia do molde vale como "de antes do selo" deste app
  assert.equal(Conferir.analisar(aberto(JSON.stringify(antiga)), { ...Conferir.ponto, semAntigo: false }).erro, "", "a cópia antiga do molde (fixture) segue aberta quando o ponto admite versão antiga");
  assert.equal(Conferir.ponto.selo, "0.1.0", "o Prazos Fácil grava o selo desde a 0.1.0 (a constante 0.12.0 era do molde)");
});
test("B2: o limite vem do app (Ponto.selo), não do código da conferência", () => {
  const o = { ...Conferir.ponto, selo: "2.0.0", semAntigo: false };
  assert.equal(Conferir.analisar(aberto(semSelo("1.9.0")), o).erro, "");
  assert.equal(Conferir.analisar(aberto(semSelo("2.0.0")), o).erro, "sem-selo");
});

// ---------- B5: lembrete só com dados ----------
test("B5: o lembrete nunca aparece com o aparelho sem item (nem com 7 dias, 400 dias ou nunca)", () => {
  const agora = new Date(2026, 11, 26, 10).getTime(), dia = 864e5;
  for (const ultimo of [0, agora - 7 * dia, agora - 400 * dia, "lixo"]) {
    assert.equal(Backup.situacao(ultimo, 0, agora, false).lembrar, false, String(ultimo));
    assert.equal(Backup.situacao(ultimo, 0, agora, 0).lembrar, false);
    assert.equal(Backup.situacao(ultimo, 0, agora).lembrar, false, "sem o 4º argumento também");
  }
  assert.equal(Backup.situacao(agora - 7 * dia, 0, agora, true).lembrar, true);
  assert.equal(Backup.situacao(0, 0, agora, true).lembrar, true);
});

// ---------- B8: o herdeiro ----------
test("B8: herdeiro sem Ponto.contar falha claro (nunca 'undefined is not a function')", () => {
  const { contar, ...semContar } = Conferir.ponto;
  assert.throws(() => Conferir.analisar(aberto(Backup.exportar({ itens: itens(1) }, OPCOES)), semContar), /backup-conferir:ponto-sem-contar/);
});
test("B8: listas em dados que ninguém conta são avisadas (nome limpo, até 5, listas vazias não)", () => {
  const dados = { itens: itens(2), tarefas: [1, 2], vazia: [], "nome com <b>html</b>": [1], outro: { a: [1] } };
  const a = Conferir.analisar(aberto(Backup.exportar(dados, OPCOES)));
  assert.deepEqual(a.extras, ["tarefas", "?"]);
  const frase = Conferir.linhas(a, 2).join("\n");
  assert.match(frase, /Atenção: o backup traz listas que esta conferência não conta: tarefas, \?\./);
  assert.doesNotMatch(frase, /<b>/);
  assert.deepEqual(Conferir.analisar(aberto(Backup.exportar({ itens: itens(2), vazia: [] }, OPCOES))).extras, []);
  const muitas = Object.fromEntries(Array.from({ length: 9 }, (_, i) => ["l" + i, [1]]));
  assert.equal(Conferir.analisar(aberto(Backup.exportar({ itens: [], ...muitas }, OPCOES))).extras.length, 5);
  const herdeiro = { ...Conferir.ponto, contar: (d) => [{ rotulo: "Itens", lista: "itens", n: d.itens.length }, { rotulo: "Tarefas", lista: "tarefas", n: d.tarefas.length }] };
  assert.deepEqual(Conferir.analisar(aberto(Backup.exportar({ itens: itens(1), tarefas: [1] }, OPCOES)), herdeiro).extras, [], "quem conta a lista não é avisado");
});

// ---------- Painel: ordem das frases e próximo passo (revisão visual 1) ----------
test("Visual 1: 'Nada foi gravado nem restaurado' é a 2ª frase (logo abaixo do título) e a última diz o próximo passo; erro vem sozinho", () => {
  const a = Conferir.analisar(aberto(Backup.exportar({ itens: itens(3) }, OPCOES)));
  for (const n of [3, 5, false]) {
    const l = Conferir.linhas(a, n);
    assert.equal(l[1], "Nada foi gravado nem restaurado.");
    assert.equal(l[l.length - 1], "Para usar este backup, toque em Restaurar backup.");
    assert.equal(l.filter((x) => /Nada foi gravado/.test(x)).length, 1);
  }
  assert.equal(t("backup.restaurar"), "Restaurar backup", "a frase cita o rótulo real do botão");
  const velho = Conferir.linhas(Conferir.analisar(aberto(semSelo("0.0.6")), { ...Conferir.ponto, semAntigo: false }), 2);
  assert.equal(velho[1], "Nada foi gravado nem restaurado.");
  for (const e of [{ erro: "selo" }, { erro: "sem-selo" }, { erro: "totais" }, { erro: "itens", motivo: "x" }]) {
    const l = Conferir.linhas(e, 1); assert.equal(l.length, 1); assert.doesNotMatch(l[0], /toque em Restaurar/);
  }
});
test("B7: o painel diz que o selo só detecta dano por acidente e não prova quem fez o arquivo", () => {
  const l = Conferir.linhas(Conferir.analisar(aberto(Backup.exportar({ itens: itens(1) }, OPCOES))), 1);
  assert.match(l[0], /O selo só detecta dano por acidente; não prova quem fez o arquivo\./);
});

// ---------- B1, B3: textos ----------
test("B1 e B3: 'Backup exportado' convida a conferir (com o rótulo real do botão); nunca promete 'entregue'; o 'nunca' diz 'registrado neste aparelho'", () => {
  const botao = t("backup.conferir");
  for (const k of ["backup.exportado", "backup.exportado-senha"]) assert.match(t(k), new RegExp("Toque em " + botao + " para ter certeza de que o arquivo abre\\.$"), k);
  assert.match(t("backup.exportado"), /^Backup exportado\./);
  assert.equal(t("backup.nunca"), "Nenhum backup registrado neste aparelho.");
  for (const arq of ["CHANGELOG.md", "docs/REGRAS-NO-MOLDE.md", "docs/spec/0.12.0.md"]) assert.doesNotMatch(ler(arq), /depois que o arquivo foi entregue|entregue \(o download/, arq + ": o app só sabe que o download foi disparado");
  assert.match(ler("docs/spec/0.12.0.md"), /depois que o download foi disparado/);
});

// ---------- M4: peça sob demanda declara versão ----------
const PECAS = { "src/restauro.js": "Restauro", "src/backup-conferir.js": "BackupConferir", "src/idiomas/sob-demanda/conferir.js": "" };
test("M4: cada peça sob demanda se registra no fim com a versão do app e o caminho dela (a versão sobe junto com src/versao.js)", () => {
  for (const arq of Object.keys(PECAS)) {
    const m = /\(raiz\.PECAS = raiz\.PECAS \|\| \{\}\)\["([^"]+)"\] = "([^"]+)"/.exec(ler(arq));
    assert.ok(m, arq + ": sem registro");
    assert.deepEqual([m[1], m[2]], [arq, VERSAO], arq);
    const ordem = ler(arq);   // o registro vem depois de a peça se expor
    if (PECAS[arq]) assert.ok(ordem.indexOf("raiz." + PECAS[arq] + " = ") < ordem.indexOf("raiz.PECAS"), arq + ": registra antes de se expor");
  }
});
test("M4: o carregador confere o registro (existe e é a versão do app), tira do cache o que falhou e mostra frases diferentes para 'não abriu' e 'atualize o app'", () => {
  const app = ler("src/app.js");
  assert.match(app, /v === VERSAO \? 0 : v \? 2 : 1/);
  assert.match(app, /if \(v\) \{ e\.remove\(\); delete baixados\[src\]; \}/);
  assert.match(app, /backup\.peca-versao/);
  assert.equal(t("backup.peca-versao"), "Atualize o app para usar isto.");
  assert.match(ler("docs/REGRAS-NO-MOLDE.md"), /peça sob demanda declara a versão e a interface/i);
});

// ---------- Z15: Restaurar não recusa por selo ----------
test("Z15: Backup.importar (o caminho do Restaurar) não recusa selo que não bate nem arquivo sem selo; quem olha o selo é só a conferência", () => {
  const o = JSON.parse(Backup.exportar({ itens: itens(2) }, OPCOES)); o.selo = "00000000"; o.totais = { itens: 99 };
  const r = aberto(JSON.stringify(o));
  assert.equal(r.ok, true);
  assert.equal(Conferir.analisar(r).erro, "selo");
  assert.equal(aberto(semSelo("0.12.0")).ok, true);
  assert.ok(!/selo|totais/.test(ler("src/armazenamento.js")), "a restauração não olha o selo");
  const fonteApp = ler("src/app.js"), continuar = /function continuar\(r\) \{[\s\S]*?\n  \}\n/.exec(fonteApp)[0];
  assert.ok(/BackupConferir\.analisar/.test(continuar), "continuar (Restaurar) confere o selo e o total (ataque 1, M1, leva T-7)");
});

// ---------- Visual 3: contraste do painel ----------
const css = ler("estilo.css");
const tokens = (sel) => { const i = css.indexOf(sel + "{"); const c = css.slice(i + sel.length + 1, css.indexOf("}", i)); return Object.fromEntries([...c.matchAll(/--([a-z-]+):(#[0-9A-Fa-f]{6})/g)].map((m) => [m[1], m[2]])); };
const lum = (h) => { const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const razao = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
test("Visual 3: o aviso 'sem selo' (painel âmbar) lê com 5:1 ou mais nos dois temas, usando o token --ink que já existe; o âmbar comum (.banner.warn) segue em 4,5:1 ou mais", () => {
  const claro = tokens(":root"), escuro = { ...claro, ...tokens(':root[data-theme="dark"]') };
  assert.match(css, /#resultado-conferir\.warn\{color:var\(--ink\)\}/);
  for (const [nome, tk] of [["claro", claro], ["escuro", escuro]]) {
    assert.ok(razao(tk.ink, tk["warn-soft"]) >= 5, nome + ": painel " + razao(tk.ink, tk["warn-soft"]).toFixed(2));
    assert.ok(razao(tk.warn, tk["warn-soft"]) >= 4.5, nome + ": banner âmbar " + razao(tk.warn, tk["warn-soft"]).toFixed(2));
  }
});

// ---------- buracos achados pelos mutantes CG17 e CG18 ----------
test("CG17: relógio do aparelho um dia à frente do último backup (dentro da tolerância de 1 dia) vale 0 dias, nunca negativo", () => {
  const agora = new Date(2026, 11, 26, 10).getTime();
  for (const adiante of [20 * 3600e3, 23 * 3600e3, 864e5]) {
    const s = Backup.situacao(agora + adiante, 0, agora, true);
    assert.deepEqual(s, { dias: 0, lembrar: false }, "último " + adiante / 3600e3 + " h no futuro");
  }
});
test("CG18: a versão que o arquivo declara só vai para a tela se tiver forma de versão (até 32 letras e sem espaço nem marcação)", () => {
  const com = (v) => Conferir.analisar(aberto(Backup.exportar({ itens: itens(1) }, { ...OPCOES, versaoApp: v })));
  assert.equal(com("0.12.0").versaoApp, "0.12.0");
  assert.equal(com("0." + "0".repeat(29) + "1").versaoApp.length, 32);
  for (const v of ["0.12.0" + "x".repeat(30), "<img src=x onerror=alert(1)>", "0.12.0 beta", "x".repeat(120)]) assert.equal(com(v).versaoApp, "", v);
});
test("CG24: a comparação de versões olha os três números (0.12.1 é mais nova que 0.12.0; 0.10.0 que 0.9.0; 1.0.0 que 0.99.99)", () => {
  for (const [a, b, esperado] of [["0.12.1", "0.12.0", true], ["0.12.0", "0.12.1", false], ["0.10.0", "0.9.0", true], ["1.0.0", "0.99.99", true], ["0.12.0", "0.12.0", false], ["0.12", "0.12.0", false], ["0.12.0.1", "0.12.0", true]])
    assert.equal(Conferir.maisNova(a, b), esperado, a + " > " + b);
  const nova = Conferir.analisar(aberto(Backup.exportar({ itens: itens(1) }, { ...OPCOES, versaoApp: "0.12.1" })), { ...Conferir.ponto, versao: "0.12.0" });
  assert.equal(nova.versaoNova, true);
});
