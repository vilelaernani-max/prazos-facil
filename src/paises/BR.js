// Perfil do Brasil: tudo o que é só do Brasil (moeda, telefone, documentos, CEP, Pix, feriados) mora aqui.
// Nenhum outro arquivo de src/ cita CPF, CNPJ, CEP, Pix, R$ ou +55: quem precisa pergunta ao perfil (Pais.atual().tem("pix")).
// Dados de teste sempre fictícios. Como criar o perfil de outro país: docs/IDIOMAS.md.
(function (raiz, fabrica) {
  var node = typeof module === "object" && module.exports;
  var P = fabrica(raiz.Datas || require("../datas.js"), raiz.Idioma || require("../idioma.js"));
  if (node) module.exports = P;
  else { raiz.Paises = raiz.Paises || {}; raiz.Paises.BR = P; }
})(this, function (Datas, Idioma) {
  var RECURSOS = ["pix", "cpf", "cnpj", "cep"];
  var DDDS = "11 12 13 14 15 16 17 18 19 21 22 24 27 28 31 32 33 34 35 37 38 41 42 43 44 45 46 47 48 49 51 53 54 55 61 62 63 64 65 66 67 68 69 71 73 74 75 77 79 81 82 83 84 85 86 87 88 89 91 92 93 94 95 96 97 98 99".split(" ");

  function texto(v) { return typeof v === "string" ? v : ""; }
  function todosIguais(s) { return /^(.)\1*$/.test(s); }

  // Dígito verificador (módulo 11) de `base`, com os pesos dados. Cada caractere vale o código ASCII menos 48 (dígito = ele mesmo, A = 17).
  function digito(base, pesos) {
    var soma = 0;
    for (var i = 0; i < base.length; i++) soma += (base.charCodeAt(i) - 48) * pesos[i];
    var r = soma % 11;
    return r < 2 ? 0 : 11 - r;
  }
  var PESOS_CPF = [11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
  var PESOS_CNPJ = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];

  // ---------- CPF ----------
  var MASCARA_CPF = /^(\d{3})\.?(\d{3})\.?(\d{3})-?(\d{2})$/;
  function cpfValido(v) {
    var m = MASCARA_CPF.exec(texto(v));
    if (!m) return false;
    var n = m[1] + m[2] + m[3] + m[4];
    if (todosIguais(n)) return false;
    return digito(n.slice(0, 9), PESOS_CPF.slice(1)) === +n[9] && digito(n.slice(0, 10), PESOS_CPF) === +n[10];
  }
  function cpfFormatar(v) {
    var m = MASCARA_CPF.exec(texto(v));
    return cpfValido(v) ? m[1] + "." + m[2] + "." + m[3] + "-" + m[4] : v;
  }

  // ---------- CNPJ (numérico e alfanumérico, formato da Receita em vigor desde julho de 2026) ----------
  // Minúsculas digitadas valem e saem em maiúsculas; o dígito verificador é sempre dígito.
  var MASCARA_CNPJ = /^([0-9A-Za-z]{2})\.?([0-9A-Za-z]{3})\.?([0-9A-Za-z]{3})\/?([0-9A-Za-z]{4})-?(\d{2})$/;
  function cnpjValido(v) {
    var m = MASCARA_CNPJ.exec(texto(v));
    if (!m) return false;
    var n = (m[1] + m[2] + m[3] + m[4] + m[5]).toUpperCase();
    if (todosIguais(n)) return false;
    return digito(n.slice(0, 12), PESOS_CNPJ.slice(1)) === +n[12] && digito(n.slice(0, 13), PESOS_CNPJ) === +n[13];
  }
  function cnpjFormatar(v) {
    var m = MASCARA_CNPJ.exec(texto(v));
    return cnpjValido(v) ? (m[1] + "." + m[2] + "." + m[3] + "/" + m[4] + "-" + m[5]).toUpperCase() : v;
  }

  // ---------- CEP ----------
  var MASCARA_CEP = /^(\d{5})-?(\d{3})$/;
  function cepValido(v) {
    var m = MASCARA_CEP.exec(texto(v));
    return !!m && m[1] + m[2] !== "00000000";
  }
  function cepFormatar(v) { return cepValido(v) ? MASCARA_CEP.exec(v)[1] + "-" + MASCARA_CEP.exec(v)[2] : v; }

  // ---------- Telefone: fixo (8 dígitos, começa em 2 a 5) e celular (9 dígitos, começa em 9), sempre com DDD ----------
  var MASCARA_TEL = /^(?:\+?55 ?)?(?:\((\d{2})\) ?|(\d{2}) ?)(\d{4,5})-?(\d{4})$/;
  function telefonePartes(v) {
    var m = MASCARA_TEL.exec(texto(v));
    if (!m) return null;
    var ddd = m[1] || m[2], numero = m[3] + m[4];
    if (DDDS.indexOf(ddd) === -1) return null;
    var celular = numero.length === 9 && numero[0] === "9";
    var fixo = numero.length === 8 && "2345".indexOf(numero[0]) !== -1;
    return celular || fixo ? { ddd: ddd, numero: numero } : null;
  }
  function telefoneValido(v) { return telefonePartes(v) !== null; }
  function telefoneFormatar(v) {
    var p = telefonePartes(v);
    if (!p) return v;
    var corte = p.numero.length - 4;
    return "(" + p.ddd + ") " + p.numero.slice(0, corte) + "-" + p.numero.slice(corte);
  }

  // ---------- Feriados nacionais ----------
  // Páscoa (algoritmo de Meeus, Jones e Butcher); a Sexta-feira Santa é dois dias antes.
  function pascoa(ano) {
    var a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
    var d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
    var g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30;
    var i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7;
    var m = Math.floor((a + 11 * h + 22 * l) / 451);
    var mes = Math.floor((h + l - 7 * m + 114) / 31), dia = ((h + l - 7 * m + 114) % 31) + 1;
    return { mes: mes, dia: dia };
  }
  var FIXOS = [[1, 1, "feriado.confraternizacao"], [4, 21, "feriado.tiradentes"], [5, 1, "feriado.trabalho"], [9, 7, "feriado.independencia"],
    [10, 12, "feriado.aparecida"], [11, 2, "feriado.finados"], [11, 15, "feriado.republica"], [11, 20, "feriado.consciencia", 2024], [12, 25, "feriado.natal"]];   // 4º item: primeiro ano em que vale (Dia da Consciência Negra: feriado nacional desde a Lei 14.759/2023)

  // [{ data: "AAAA-MM-DD" (local), nome }] em ordem de data. Ano fora de 1900 a 2199 devolve lista vazia.
  function feriados(ano) {
    if (typeof ano !== "number" || Math.floor(ano) !== ano || ano < 1900 || ano > 2199) return [];
    var p = pascoa(ano);
    var lista = FIXOS.filter(function (f) { return !f[3] || ano >= f[3]; }).map(function (f) { return { data: Datas.hojeLocal(new Date(ano, f[0] - 1, f[1])), chave: f[2] }; });
    lista.push({ data: Datas.hojeLocal(new Date(ano, p.mes - 1, p.dia - 2)), chave: "feriado.sexta-santa" });
    lista.sort(function (x, y) { return x.data < y.data ? -1 : 1; });
    return lista.map(function (f) { return { data: f.data, nome: Idioma.t(f.chave) }; });
  }

  var cep = { valido: cepValido, formatar: cepFormatar };
  var cpf = { valido: cpfValido, formatar: cpfFormatar };
  var cnpj = { valido: cnpjValido, formatar: cnpjFormatar };

  // O que o registro de erro (src/erro.js) tira do texto antes de sair do aparelho. `antes`: documento de empresa, que vale antes do teste de cartão (14 dígitos
  // às vezes parecem cartão); `depois`: documento de pessoa e telefone. A ordem dentro de cada lista é a ordem de uso.
  // Sem `(?<!...)` (o Safari anterior ao 16.4 não abre o app com ele): o caractere antes do número entra no `$1` da troca e volta. Documento e telefone com qualquer separador (ponto, traço, espaço, barra) e
  // colados em letras ou `_` (`cpf_12345678901`); o CNPJ aceita letras (formato novo); o celular sem DDD só vale com o traço ou o espaço (`98765-4321`), para um número comprido qualquer não virar telefone.
  var numerosSensiveis = {
    antes: [[/(^|[^0-9A-Za-z])[0-9A-Z]{2}[.\s]?[0-9A-Z]{3}[.\s]?[0-9A-Z]{3}[/\s]?[0-9A-Z]{4}[-\s]?\d{2}(?![0-9A-Za-z])/g, "$1[cnpj]"]], // texto-tecnico: marca do registro que o suporte lê, não é tela
    depois: [[/(^|\D)\d{3}[.\s-]?\d{3}[.\s-]?\d{3}[-.\s]?\d{2}(?!\d)/g, "$1[cpf]"], [/(^|\D)(?:(?:\+?55[\s-]?)?\(?\d{2}\)?[\s-]?9?\s?\d{4}[-\s]?\d{4}|9\d{4}[-\s]\d{4})(?!\d)/g, "$1[telefone]"]] // texto-tecnico: marca do registro que o suporte lê, não é tela
  };

  return {
    codigo: "BR",
    moeda: "BRL",
    ddi: "55",
    primeiroDiaDaSemana: 0,
    telefone: { valido: telefoneValido, formatar: telefoneFormatar },
    cep: cep,
    cpf: cpf,
    cnpj: cnpj,
    // Nomes neutros: o código do app usa estes, para não citar o Brasil fora daqui.
    documentos: { pessoa: cpf, empresa: cnpj },
    codigoPostal: cep,
    numerosSensiveis: numerosSensiveis,
    tem: function (recurso) { return RECURSOS.indexOf(recurso) !== -1; },
    feriados: feriados
  };
});
