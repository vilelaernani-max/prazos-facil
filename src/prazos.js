// Prazos (T-2): dias úteis, garantias e decisões do dia. Puro: sem DOM e sem relógio (`hoje` e as datas vêm de fora).
// Datas são texto "AAAA-MM-DD" (calendário, hora local do usuário; a conta é só de calendário, igual em qualquer fuso). Faixa válida: anos 1900 a 2199; data inválida devolve null.
// Peça sob demanda (docs/REGRAS-NO-MOLDE.md): fora do index.html; a tela que usar baixa com AppMolde.carregar(["src/idiomas/sob-demanda/prazos.js", "src/prazos.js"]).
// Feriados nacionais: só de Pais.atual().feriados(ano) (src/paises/BR.js). Nada de feriado neste arquivo.
//
// Formato dos dados (objetos simples; a T-3 define o armazenamento e adapta se precisar):
//   item     = { id, nome, tipo: "compra"|"servico", recebidoEm: "AAAA-MM-DD", duravel: true|false,
//                garantias: [{ tipo: "contratual"|"estendida", meses: 1..1200 | fim: "AAAA-MM-DD", inicio?: "AAAA-MM-DD", quem?: texto }] }
//   chamado  = { id, empresa, protocolo, itemId?, prazoPrometido?: "AAAA-MM-DD" (data confirmada), resolvido?: true }
//   garantia calculada = { tipo: "legal"|"contratual"|"estendida", inicio, fim, quem? }
//   decisão  = { tipo: "prazo"|"garantia", data, texto, chamadoId | itemId }   (texto é texto puro: a tela escapa)
//
// Regras: o dia de início é o dia 0 (legal: recebimento + 90 dias, ou + 30 se não durável; [CONFERIR com advogado]).
// Meses: soma o mês e mantém o dia, mas nunca passa do fim do mês (31/01 + 1 mês = 28/02, ou 29/02 em ano bissexto; 29/02 + 12 meses = 28/02).
// Dias úteis: contam a partir do dia seguinte à data-base; sábado, domingo e feriado nacional não contam; n = 0 devolve a própria data.
// Decisão de chamado: prazo prometido <= hoje e chamado não resolvido (atrasado continua aparecendo). Decisão de garantia: faltam de 0 a 30 dias para o fim (na garantia de menos de 45 dias, dois terços da duração).
(function (raiz, fabrica) {
  var node = typeof module === "object" && module.exports;
  var P = fabrica(raiz.Idioma || require("./idioma.js"), raiz.Pais || require("./pais.js"), raiz.Formatos || require("./formatos.js"));
  if (node) module.exports = P;
  else { raiz.Prazos = P; (raiz.PECAS = raiz.PECAS || {})["src/prazos.js"] = "0.1.1"; }   // peça sob demanda: versão e registro no fim (src/app.js confere)
})(this, function (Idioma, Pais, Formatos) {
  // Node (testes): os textos entram nos catálogos como entram no navegador.
  if (typeof module === "object" && module.exports) {
    var textos = require("./idiomas/sob-demanda/prazos.js");
    Object.keys(textos).forEach(function (l) { if (Idioma.catalogos[l]) Object.assign(Idioma.catalogos[l], textos[l]); });
  }
  var MS_DIA = 864e5, ANO_MIN = 1900, ANO_MAX = 2199, MAX_DIAS = 100000, MAX_UTEIS = 1000, MAX_MESES = 1200, ANTECEDENCIA = 30;
  var LEGAL = { duravel: 90, naoDuravel: 30 };
  var TIPOS = ["contratual", "estendida"];

  function inteiro(n) { return typeof n === "number" && isFinite(n) && Math.floor(n) === n; }
  function dois(n) { return (n < 10 ? "0" : "") + n; }

  // "AAAA-MM-DD" -> ms em UTC (só calendário), ou null.
  function ms(iso) {
    var m = typeof iso === "string" ? /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso) : null;
    if (!m) return null;
    var a = +m[1], mes = +m[2], d = +m[3];
    if (a < ANO_MIN || a > ANO_MAX || mes < 1 || mes > 12 || d < 1) return null;
    var t = Date.UTC(a, mes - 1, d);
    return new Date(t).getUTCDate() === d ? t : null;
  }
  function texto(t) {
    var x = new Date(t), a = x.getUTCFullYear();
    return a < ANO_MIN || a > ANO_MAX ? null : a + "-" + dois(x.getUTCMonth() + 1) + "-" + dois(x.getUTCDate());
  }

  function somarDias(iso, n) {
    var t = ms(iso);
    if (t === null || !inteiro(n) || Math.abs(n) > MAX_DIAS) return null;
    return texto(t + n * MS_DIA);
  }
  function somarMeses(iso, n) {
    var t = ms(iso);
    if (t === null || !inteiro(n) || Math.abs(n) > 12000) return null;
    var x = new Date(t), total = x.getUTCFullYear() * 12 + x.getUTCMonth() + n;
    var ano = Math.floor(total / 12), mes = total - ano * 12;
    var fim = new Date(Date.UTC(ano, mes + 1, 0)).getUTCDate();
    return texto(Date.UTC(ano, mes, Math.min(x.getUTCDate(), fim)));
  }
  function diasEntreDatas(de, ate) {
    var a = ms(de), b = ms(ate);
    return a === null || b === null ? null : Math.round((b - a) / MS_DIA);
  }

  var feriadosPorAno = {};
  function feriado(iso) {
    var ano = +iso.slice(0, 4);
    if (!feriadosPorAno[ano]) feriadosPorAno[ano] = Pais.atual().feriados(ano).map(function (f) { return f.data; });
    return feriadosPorAno[ano].indexOf(iso) !== -1;
  }
  function ehDiaUtil(iso) {
    var t = ms(iso);
    if (t === null) return false;
    var s = new Date(t).getUTCDay();
    return s !== 0 && s !== 6 && !feriado(iso);
  }
  function diasUteisA(base, n) {
    if (ms(base) === null || !inteiro(n) || n < 0 || n > MAX_UTEIS) return null;
    var d = base;
    while (n > 0) {
      d = somarDias(d, 1);
      if (d === null) return null;
      if (ehDiaUtil(d)) n--;
    }
    return d;
  }

  // Quantos dias úteis há depois de `de` até `ate`, quando `ate` é o dia que diasUteisA(de, n) daria; senão null.
  function uteisEntre(de, ate) {
    var dias = diasEntreDatas(de, ate), n = 0, d = de;
    if (dias === null || dias < 1 || dias > MAX_UTEIS * 2 || !ehDiaUtil(ate)) return null;
    while (d < ate) { d = somarDias(d, 1); if (ehDiaUtil(d)) n++; }
    return n <= MAX_UTEIS ? n : null;
  }

  // Prazo que a empresa prometeu: { diasUteis: N } a partir da data do chamado, ou { data } digitada (não pode ser antes do chamado).
  function prazoPrometido(dataDoChamado, entrada) {
    if (ms(dataDoChamado) === null || !entrada || typeof entrada !== "object") return null;
    if (entrada.diasUteis !== undefined) return diasUteisA(dataDoChamado, entrada.diasUteis);
    if (entrada.data === undefined || ms(entrada.data) === null) return null;
    return entrada.data >= dataDoChamado ? entrada.data : null;
  }

  function garantiaLegal(recebidoEm, duravel) {
    if (typeof duravel !== "boolean") return null;
    var dias = duravel ? LEGAL.duravel : LEGAL.naoDuravel, fim = somarDias(recebidoEm, dias);
    return fim === null ? null : { tipo: "legal", inicio: recebidoEm, fim: fim, dias: dias };
  }

  function fimDe(g, inicio) { return ms(g.fim) !== null ? g.fim : inteiro(g.meses) && g.meses >= 1 && g.meses <= MAX_MESES ? somarMeses(inicio, g.meses) : null; }
  function fimDigitado(g, item) { var i = ms(g.inicio) !== null ? g.inicio : ms(item.recebidoEm) !== null ? item.recebidoEm : null; return i === null ? null : fimDe(g, i); }
  function garantiasDoItem(item) {
    if (!item || typeof item !== "object") return [];
    var lista = [], legal = garantiaLegal(item.recebidoEm, item.duravel);
    if (legal) lista.push({ tipo: legal.tipo, inicio: legal.inicio, fim: legal.fim });
    var digitadas = Array.isArray(item.garantias) ? item.garantias : [];
    digitadas.forEach(function (g) {
      if (!g || (TIPOS.indexOf(g.tipo) === -1 && (g.tipo !== "legal" || legal))) return;   // a legal registrada (só vem de backup) vale quando faltam dados para calcular a do item
      var inicio = ms(g.inicio) !== null ? g.inicio : ms(item.recebidoEm) !== null ? item.recebidoEm : null;
      if (inicio === null) return;
      // A estendida que começa no dia seguinte ao fim da contratual continua dela: os meses contam do fim da contratual (12 + 12 meses = 24 meses, sem ganhar um dia).
      // Os dois em meses: a conta é uma só, a partir do início da contratual (31/01 + 1 + 1 meses = 31/03, e não 28/03 pelo fim de fevereiro).
      var contr = g.tipo === "estendida" ? digitadas.filter(function (c) { var f = c && c.tipo === "contratual" ? fimDigitado(c, item) : null; return f !== null && somarDias(f, 1) === inicio; })[0] : null;
      var emenda = contr ? fimDigitado(contr, item) : null, iniC = contr ? (ms(contr.inicio) !== null ? contr.inicio : item.recebidoEm) : null;
      var soMeses = contr && ms(contr.fim) === null && ms(g.fim) === null && inteiro(contr.meses) && contr.meses >= 1 && contr.meses <= MAX_MESES && inteiro(g.meses) && g.meses >= 1 && g.meses <= MAX_MESES;
      var fim = soMeses ? somarMeses(iniC, contr.meses + g.meses) : fimDe(g, emenda || inicio);
      if (fim === null || fim < inicio) return;
      var r = { tipo: g.tipo, inicio: inicio, fim: fim };
      if (typeof g.id === "string" && g.id) r.id = g.id;   // duas garantias do mesmo tipo e do mesmo dia só se distinguem pelo id do registro
      if (typeof g.quem === "string" && g.quem) r.quem = g.quem;
      lista.push(r);
    });
    return lista;
  }

  function dataTela(iso) { return Formatos.data(new Date(ms(iso)), "UTC"); }

  function decisoesDoDia(itens, chamados, hoje) {
    if (ms(hoje) === null) return [];
    var t = Idioma.t, r = [];
    (Array.isArray(chamados) ? chamados : []).forEach(function (c) {
      if (!c || typeof c !== "object" || c.resolvido || ms(c.prazoPrometido) === null || c.prazoPrometido > hoje) return;
      var protocolo = typeof c.protocolo === "string" ? c.protocolo : "";
      r.push({ tipo: "prazo", data: c.prazoPrometido, chamadoId: c.id, texto: protocolo
        ? t("decisao.prazo", { data: dataTela(c.prazoPrometido), protocolo: protocolo })
        : t("decisao.prazo-sem-protocolo", { data: dataTela(c.prazoPrometido) }) });
    });
    (Array.isArray(itens) ? itens : []).forEach(function (item) {
      garantiasDoItem(item).forEach(function (g) {
        var falta = diasEntreDatas(hoje, g.fim);
        if (falta < -1 || falta > Math.min(ANTECEDENCIA, Math.floor(diasEntreDatas(g.inicio, g.fim) * 2 / 3))) return;   // garantia curta (30 dias) só vira decisão depois do primeiro terço, não no dia em que começa
        var nome = typeof item.nome === "string" && item.nome ? item.nome : t("garantia.item-sem-nome");
        r.push({ tipo: "garantia", garantia: g.tipo, garantiaId: g.id, data: g.fim, itemId: item.id, venceuOntem: falta < 0 ? true : undefined, texto: t(falta < 0 ? "decisao.garantia-ontem" : item.tipo === "servico" ? "decisao.garantia-servico" : "decisao.garantia", { tipo: (g.tipo === "legal" ? t("garantia.tipo.legal") : g.tipo === "contratual" ? t("garantia.tipo.contratual") : t("garantia.tipo.estendida")), item: nome, data: dataTela(g.fim) }) });
      });
    });
    return r.map(function (d, i) { return { d: d, i: i }; }).sort(function (a, b) {
      return a.d.data < b.d.data ? -1 : a.d.data > b.d.data ? 1 : a.d.tipo < b.d.tipo ? -1 : a.d.tipo > b.d.tipo ? 1 : a.i - b.i;
    }).map(function (x) { return x.d; });
  }

  // Registros do banco (T-3) -> o formato das contas acima. item: { id, texto, dataRecebimento, duravel }; garantia: { itemId, tipo, inicio, fim | meses, quem }; chamado: { id, itemId, empresa, protocolo, prazo }.
  function paraCalculo(item, garantias) {
    return { id: item.id, nome: item.texto, tipo: item.tipo, recebidoEm: item.dataRecebimento, duravel: item.duravel,
      garantias: (Array.isArray(garantias) ? garantias : []).filter(function (g) { return g && g.itemId === item.id; }).map(function (g) { return { id: g.id, tipo: g.tipo, inicio: g.inicio, fim: g.fim, meses: g.meses, quem: g.quem }; }) };
  }
  // As decisões do dia a partir do que está guardado. Nada resolvido fica de fora aqui: quem dispensa uma decisão é a tela (a lista `vistas` guarda a chave de cada uma).
  function decisoesDosRegistros(itens, garantias, chamados, hoje) {
    var lista = (Array.isArray(itens) ? itens : []).filter(function (i) { return i && typeof i === "object"; }).map(function (i) { return paraCalculo(i, garantias); });
    var cs = (Array.isArray(chamados) ? chamados : []).filter(function (c) { return c && typeof c === "object"; }).map(function (c) { return { id: c.id, protocolo: c.protocolo, itemId: c.itemId, prazoPrometido: c.prazo }; });
    return decisoesDoDia(lista, cs, hoje).map(function (d) { return Object.assign({ chave: d.tipo + ":" + (d.garantia ? d.garantia + ":" + (d.garantiaId ? d.garantiaId + ":" : "") : "") + (d.chamadoId !== undefined ? d.chamadoId : d.itemId) + ":" + d.data }, d); });
  }
  // Situação de um prazo em relação a hoje: "vencido" (já passou), "hoje", "perto" (até 30 dias) ou "longe"; `dias` é quantos faltam (negativo se passou).
  function situacao(fim, hoje) {
    var dias = diasEntreDatas(hoje, fim);
    if (dias === null) return null;
    return { dias: dias, estado: dias < 0 ? "vencido" : dias === 0 ? "hoje" : dias <= ANTECEDENCIA ? "perto" : "longe" };
  }

  return { paraCalculo: paraCalculo, decisoesDosRegistros: decisoesDosRegistros, situacao: situacao, somarDias: somarDias, somarMeses: somarMeses, diasEntreDatas: diasEntreDatas, ehDiaUtil: ehDiaUtil, diasUteisA: diasUteisA, uteisEntre: uteisEntre,
    prazoPrometido: prazoPrometido, garantiaLegal: garantiaLegal, garantiasDoItem: garantiasDoItem, decisoesDoDia: decisoesDoDia };
});
