// Leva de correções da revisão de contas (29/12/2026): o que as telas alimentam e mostram. Cada teste falhava em 821a530 e passa depois (saídas em tests/mutacoes.md).
import { test } from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const Idioma = require("../src/idioma.js");
Object.assign(Idioma.catalogos["pt-BR"], require("../src/idiomas/sob-demanda/telas.js")["pt-BR"]);
const R = require("../src/restauro.js");
const Backup = require("../src/backup.js");
const Conferir = require("../src/backup-conferir.js");

const chamado = (i) => ({ id: "c" + i, disse: "falei", instante: 1767000000000 + i, criadoEm: 1767000000000, atualizadoEm: 1767000000000 });

test("A1: restaurar e conferir um backup que só tem chamados dizem os chamados, nunca '0 itens'", () => {
  assert.equal(R.quanto({ itens: 0, garantias: 0, chamados: 2, comprovantes: 0 }), "2 chamados");
  assert.equal(R.quanto({ itens: 1, garantias: 2, chamados: 1, comprovantes: 3 }), "1 item, 2 garantias, 1 chamado e 3 comprovantes");
  assert.equal(R.quanto({ itens: 0, garantias: 0, chamados: 0, comprovantes: 0 }), "0 itens");
  assert.match(R.descrever({ itens: 0, garantias: 0, chamados: 2, comprovantes: 0 }, { itens: 1, garantias: 1, chamados: 0, comprovantes: 0, total: 2 }, "2026-11-01"), /traz 2 chamados, criado.*neste aparelho \(1 item e 1 garantia\)/);
  assert.match(R.descrever({ itens: 0, garantias: 0, chamados: 2, comprovantes: 0 }, { itens: 0, garantias: 0, chamados: 0, comprovantes: 0, total: 0 }, "2026-11-01"), /traz 2 chamados.*nada será apagado/);
  const a = Conferir.analisar(Backup.importar(Backup.exportar({ chamados: [chamado(1), chamado(2)] }, { app: "prazos-facil", versaoApp: "0.1.0", criadoEm: "2026-12-29T10:00:00-03:00" }), { app: "prazos-facil" }));
  assert.equal(a.erro, "");
  const l = Conferir.linhas(a, 2, [{ lista: "chamados", n: 2 }]).join("\n");
  assert.match(l, /Total no backup: 2 chamados\./);
  assert.doesNotMatch(l, /0 itens/);
  assert.match(l, /Neste aparelho agora há 2 chamados: a mesma quantidade\./);
});

// ---------- A5: dossiê lista os comprovantes dos chamados ----------
const Dossie = require("../src/dossie.js");
const textos = (e) => Dossie.paginar(Dossie.documento({ agora: 1767000000000, comprovantes: [], garantias: [], chamados: [], itens: [], ...e })).flat().map((o) => o.texto).join("\n");
const ITEM = { id: "i1", tipo: "compra", texto: "Geladeira", duravel: true, dataRecebimento: "2027-03-10" };
const CH = { id: "c1", itemId: "i1", instante: new Date(2026, 11, 22, 16, 10).getTime(), disse: "Falei", criadoEm: 1, atualizadoEm: 1 };

test("A5: o dossiê do item lista o comprovante guardado no chamado e só diz 'Nenhum comprovante' quando a soma é zero", () => {
  const so = textos({ item: ITEM, chamados: [CH], comprovantes: [{ id: "p1", chamadoId: "c1", nome: "email-da-loja.pdf" }] });
  assert.match(so, /email-da-loja\.pdf/);
  assert.doesNotMatch(so, /Nenhum comprovante/);
  assert.match(textos({ item: ITEM, chamados: [CH], comprovantes: [{ id: "p2", itemId: "i1", nome: "nota.pdf" }] }), /- nota\.pdf/);
  assert.match(textos({ item: ITEM, chamados: [CH], comprovantes: [] }), /Nenhum comprovante/);
});
test("A5: o dossiê de chamados mostra os comprovantes de cada chamado", () => {
  const t = textos({ chamados: [CH, { ...CH, id: "c2" }], comprovantes: [{ id: "p1", chamadoId: "c1", nome: "foto-da-tela.jpg" }] });
  assert.match(t, /Comprovantes guardados: foto-da-tela\.jpg/);
  assert.equal((t.match(/Comprovantes guardados/g) || []).length, 1, "só o chamado que tem");
});

// ---------- M1: duas garantias do mesmo item no mesmo dia ----------
const Prazos = require("../src/prazos.js");
test("M1: contratual e estendida que acabam no mesmo dia viram duas decisões com chaves diferentes, cada uma com o id da sua garantia", () => {
  const item = { id: "i1", texto: "Geladeira", tipo: "compra", duravel: true, dataRecebimento: "2026-01-01" };
  const gs = [{ id: "gA", itemId: "i1", tipo: "contratual", inicio: "2026-01-01", fim: "2027-01-05" }, { id: "gB", itemId: "i1", tipo: "estendida", inicio: "2026-06-01", fim: "2027-01-05" }, { id: "gC", itemId: "i1", tipo: "estendida", inicio: "2026-02-01", fim: "2027-01-05" }];
  const d = Prazos.decisoesDosRegistros([item], gs, [], "2026-12-29").filter((x) => x.tipo === "garantia");
  assert.deepEqual(d.map((x) => x.garantiaId).sort(), ["gA", "gB", "gC"]);
  assert.equal(new Set(d.map((x) => x.chave)).size, 3, "uma chave por garantia: 'Já resolvi' de uma não cala a outra");
  assert.equal(d.find((x) => x.garantiaId === "gB").garantia, "estendida");
});

// ---------- B3 e B8: o .ics ----------
const Ics = require("../src/ics.js");
test("B3: o UID do evento não leva a data (mudou o prazo, o mesmo evento se atualiza) e B8: a garantia traz o lembrete 30 dias antes além do evento no dia", () => {
  const e = (data, antes) => Ics.evento({ id: "c1", titulo: "Garantia", descricao: "d", data, antes, agora: 1767000000000 });
  const uid = (x) => /UID:(.*)\r\n/.exec(x)[1];
  assert.equal(uid(e("2026-12-30")), uid(e("2027-01-15")));
  assert.doesNotMatch(e("2026-12-30"), /VALARM/, "o chamado segue sem alarme próprio");
  const g = e("2027-03-01", 30);
  assert.match(g, /DTSTART;VALUE=DATE:20270301/);
  assert.match(g, /BEGIN:VALARM\r\nACTION:DISPLAY\r\nDESCRIPTION:Garantia\r\nTRIGGER:-P30D\r\nEND:VALARM\r\nEND:VEVENT/);
  assert.doesNotMatch(e("2027-03-01", -3), /VALARM/);
});

// ---------- M3: o contador conta como a gravação ----------
const LimparTexto = require("../src/limpar-texto.js");
const Limite = require("../src/limite.js");
test("M3: campo de várias linhas conta as quebras como a gravação conta (umaLinha: false); o de uma linha continua juntando", () => {
  const txt = "a\n\n\nb";
  assert.equal(LimparTexto.contar(txt), 3);
  assert.equal(LimparTexto.contar(txt, { umaLinha: false }), [...LimparTexto.limparTexto(txt, { umaLinha: false })].length);
  assert.ok(LimparTexto.contar(txt, { umaLinha: false }) > LimparTexto.contar(txt));
  const Armazenamento = require("../src/armazenamento.js");
  const max = Armazenamento.MAX.disse, cheio = ("x\n\n").repeat(Math.floor(max / 3));   // passa de 2000 depois de limpo, não antes
  const gravavel = (s) => Armazenamento.textoOk(LimparTexto.limparTexto(s, { umaLinha: false }), max, false);
  assert.equal(Limite.estadoDoLimite(cheio, max, { umaLinha: false }).passou, !gravavel(cheio));
  assert.equal(Limite.estadoDoLimite(cheio + "x\n\nxx", max, { umaLinha: false }).passou, !gravavel(cheio + "x\n\nxx"));
});

// ---------- M8: Desfazer respeita o teto de 200 comprovantes ----------
import { carregarComBanco, carregarDados } from "./apoio/banco-falso.mjs";
test("M8: Desfazer apagar um comprovante não passa do teto de 200 (a vaga que o apagar liberou foi usada)", async () => {
  const c = carregarComBanco();
  const D = carregarDados(c.API);
  const item = await D.criarItem({ tipo: "servico", texto: "Pintura" }, { plano: "pago" });
  const PDF = new Uint8Array(Buffer.from("%PDF-1.4\n%%EOF\n"));
  const feitos = [];
  for (let i = 0; i < 200; i++) feitos.push(await D.criarComprovante({ itemId: item.id, tipo: "application/pdf", nome: "n" + i + ".pdf", conteudo: PDF }));
  const copia = await D.apagarComprovante(feitos[0].id, { esperado: feitos[0] });
  await D.criarComprovante({ itemId: item.id, tipo: "application/pdf", nome: "ocupou.pdf", conteudo: PDF });
  await assert.rejects(D.desfazer(copia, { plano: "pago" }), (e) => e.regra === true && /comprovantes/.test(e.message));
  assert.equal((await D.listarComprovantes()).length, 200);
  const copia2 = await D.apagarComprovante(feitos[1].id, { esperado: feitos[1] });
  await D.desfazer(copia2, { plano: "pago" });
  assert.equal((await D.listarComprovantes()).length, 200, "com vaga, volta");
});

// ---------- plano: relógio adiantado uma vez (M1 do ataque 2, M6 do revisor) ----------
const Plano = require("../src/plano.js");
const dia = (n, base = "2026-12-29") => { const d = new Date(Date.UTC(+base.slice(0, 4), +base.slice(5, 7) - 1, +base.slice(8, 10) + n)); return d.toISOString().slice(0, 10); };
test("plano: um relógio adiantado uma vez não prende o plano pago quando o relógio volta, nem deixa no grátis quem acabou de pagar", () => {
  const HOJE = "2026-12-29", FIM = dia(60);
  const antes = { v: 1, maior: HOJE, play: { estado: "ativo", em: HOJE, ate: FIM, plano: "mensal" } };
  const aberto = Plano.registrarDia(antes, dia(361));   // o app abriu uma vez com o relógio quase um ano adiante
  assert.ok(aberto.maior <= dia(63), "o maior visto nunca passa do fim + 3 dias: " + aberto.maior);
  const volta = Plano.situacao(aberto, dia(1), true);
  assert.deepEqual([volta.plano, volta.estado], ["pago", "ativo"], "relógio de volta: segue pago");
  assert.equal(volta.relogioSuspeito, true, "e a tela ainda avisa do relógio");
  // recém pago, com o maior já estragado: a resposta "ativo" da Play aceita a data do aparelho
  const estragado = { v: 1, maior: dia(361), play: { estado: "nenhuma", em: HOJE } };
  const pagou = Plano.aplicarResposta(estragado, { estado: "ativo", ate: dia(30), plano: "anual" }, dia(1));
  assert.equal(pagou.maior, dia(1), "a data nova é aceita");
  assert.deepEqual([Plano.situacao(pagou, dia(1), true).plano, Plano.situacao(pagou, dia(1), true).relogioSuspeito], ["pago", false]);
  // a Play diz ativo com fim curto: o maior fica limitado ao fim + 3 dias, nunca acima do piso
  assert.equal(Plano.aplicarResposta(estragado, { estado: "ativo", ate: dia(-10) }, dia(1)).maior, Plano.PISO, "fim + 3 dias (22/12) fica abaixo do piso da compilação: vale o piso");
  assert.equal(Plano.aplicarResposta(estragado, { estado: "ativo", ate: dia(5) }, dia(40)).maior, dia(8), "fim + 3 dias");
  assert.equal(Plano.aplicarResposta(null, { estado: "ativo" }, "2001-01-01").maior, Plano.PISO);
  assert.equal(Plano.aplicarResposta(estragado, { estado: "nenhuma" }, dia(1)).maior, estragado.maior, "resposta nenhuma não mexe no maior");
  // a defesa que existia continua: relógio para trás depois do fim não prolonga além da graça
  const vencido = Plano.registrarDia({ v: 1, maior: HOJE, play: { estado: "ativo", em: HOJE, ate: dia(-20) } }, dia(5));
  assert.equal(Plano.situacao(vencido, dia(5), true).plano, "gratis");
  assert.equal(Plano.situacao(vencido, dia(-30), true).plano, "gratis", "voltar o relógio não devolve o pago vencido");
});

// ---------- item 3 do ataque 2: os textos dizem a verdade sobre o Drive ----------
import { readFileSync } from "node:fs";
const ler = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
test("item 3: nenhum texto de tela diz que o Drive 'não existe' ou 'em breve'; 'sem conta nem login' sempre traz a ressalva do Drive; Apagar tudo avisa das cópias no Drive; a política diz o que vai e como apagar", () => {
  const todos = { ...require("../src/idiomas/sob-demanda/telas.js")["pt-BR"], ...require("../src/idiomas/sob-demanda/ajuda.js")["pt-BR"], ...require("../src/idiomas/sob-demanda/plano.js")["pt-BR"], ...require("../src/idiomas/sob-demanda/drive.js")["pt-BR"] };
  for (const [k, v] of Object.entries(todos)) {
    if (typeof v !== "string") continue;
    assert.doesNotMatch(v, /Drive[^.]*(em breve|ainda não existe|está em breve)|(em breve|ainda não existe)[^.]*Drive/i, k + ": o Drive existe");
    for (const frase of v.split(/(?<=[.!?])\s+/)) if (/nem login|não há conta/i.test(frase)) assert.match(v, /Drive/, k + ": 'sem login' sem a ressalva do Drive");
  }
  assert.match(todos["dados.descricao-apagar"], /Google Drive continuam lá[\s\S]*Gerenciar aplicativos/);
  assert.match(todos["ajuda.privacidade-texto"], /só o backup no Drive, se você ligar, usa o login do Google/);
  const pol = ler("docs/juridico/politica-de-privacidade.html").replace(/<[^>]+>/g, " ");
  assert.match(pol, /em texto comum ou, se você usar senha no backup, cifrada/);
  assert.match(pol, /apague-as pelo próprio Google Drive, em Gerenciar aplicativos/);
  assert.doesNotMatch(pol, /ainda não existe no app|Hoje o app não envia os seus dados para servidor nosso nem de terceiros/);
  assert.match(ler("docs/juridico/termos-de-uso.html"), /backup no Google Drive é opcional/);
});

// ---------- item 8: o registro do plano sai no Apagar tudo ----------
test("item 8: o registro do plano está marcado para sair no Apagar tudo (docs/guardado-no-aparelho.json) e o código o remove", () => {
  const g = JSON.parse(ler("docs/guardado-no-aparelho.json")).find((x) => x.nome === "{PREFIXO}:plano");
  assert.equal(g.apaga_ao_sair, true);
  assert.match(ler("src/telas.js"), /removeItem\("prazos-facil:plano"\)/);
});

test("ataque 2, item 6: arquivo vazio que apagaria tudo pede confirmação mais forte; vazio sobre aparelho vazio e arquivo com dados seguem como antes", async () => {
  const { default: Restauro } = await import("../src/restauro.js");
  const cheio = { itens: 3, garantias: 1, chamados: 0, comprovantes: 0, total: 4 };
  const vazio = { itens: 0, garantias: 0, chamados: 0, comprovantes: 0 };
  const d = Restauro.descrever(vazio, cheio, "2026-12-01");
  assert.match(d, /o arquivo está vazio/i); assert.match(d, /vai apagar tudo/); assert.match(d, /3 itens e 1 garantia/);
  assert.doesNotMatch(Restauro.descrever({ ...vazio, itens: 2 }, cheio, "2026-12-01"), /vazio/);
  assert.doesNotMatch(Restauro.descrever(vazio, { ...vazio, total: 0 }, "2026-12-01"), /vai apagar/);
});
