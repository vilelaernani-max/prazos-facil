// Resumo no topo da tela: o número que mais importa, em destaque, com título, detalhe e período. Texto por textContent; valor por Formatos; textos fixos pelo catálogo.
// Uso: var r = Resumo.montar({ id: "falta-receber", titulo, valor: 115, detalhe, periodo }); pai.prepend(r.elemento); r.atualizar({ valor: 200, periodo: "Semana" });
// id repetido na mesma página é erro de quem monta (o rótulo ligado ao título deixa de ser único): o componente não confere.
// valor: número finito (moeda do país), { numero: n } (número simples) ou outra coisa (traço). Detalhe e período vazios não aparecem. Não tem controle: período e filtros vêm depois dele.
(function (raiz) {
  var t = raiz.Idioma.t;

  function no(tag, classe) {
    var e = raiz.document.createElement(tag);
    e.className = classe;
    return e;
  }

  function texto(v) { return v === undefined || v === null || v === false || v !== v ? "" : String(v); }

  function poe(e, txt) { if (e.textContent !== txt) e.textContent = txt; }   // só escreve se mudou: a leitora de tela não repete o que é igual

  // Valor: o espaço depois do R$ (U+00A0 do Intl) vira espaço comum, e cada metade fica num span sem quebra; só entre elas o texto pode quebrar (zoom extremo), nunca dentro do número.
  function poeValor(e, f) {
    var m = /(\D)\u00a0(\d)|(\d)\u00a0(\D)/.exec(f), i = m ? m.index + 1 : -1;
    var txt = i < 0 ? f : f.slice(0, i) + " " + f.slice(i + 1);
    if (e.textContent === txt) return;
    e.textContent = "";
    (i < 0 ? [txt] : [f.slice(0, i), " ", f.slice(i + 1)]).forEach(function (parte) {
      if (parte === " ") { e.appendChild(raiz.document.createTextNode(" ")); return; }
      var sp = raiz.document.createElement("span");
      sp.textContent = parte;
      e.appendChild(sp);
    });
  }

  function formatar(v) {
    if (typeof v === "number" && isFinite(v)) return raiz.Formatos.moeda(v);
    if (v && typeof v === "object" && typeof v.numero === "number" && isFinite(v.numero)) return raiz.Formatos.numero(v.numero);
    return t("resumo.sem-valor");
  }

  function montar(d) {
    var id = d && d.id;
    if (typeof id !== "string" || !/^[a-z0-9-]{1,40}$/.test(id)) throw new RangeError("resumo:id-invalido");
    var s = no("section", "resumo");
    s.setAttribute("aria-labelledby", "resumo-t-" + id);
    var titulo = no("p", "resumo-titulo");
    titulo.id = "resumo-t-" + id;
    var valor = no("p", "resumo-valor");
    valor.setAttribute("aria-live", "polite");
    var detalhe = no("p", "resumo-detalhe");
    var periodo = no("p", "resumo-periodo");
    s.appendChild(titulo);
    s.appendChild(valor);
    s.appendChild(detalhe);
    s.appendChild(periodo);

    function atualizar(c) {
      c = c || {};
      var tem = function (k) { return Object.prototype.hasOwnProperty.call(c, k); };
      if (tem("titulo")) poe(titulo, texto(c.titulo));
      if (tem("valor")) { poeValor(valor, formatar(c.valor)); valor.style.setProperty("--n", String(valor.textContent.length)); }
      if (tem("detalhe")) { poe(detalhe, texto(c.detalhe)); detalhe.hidden = !detalhe.textContent; }
      if (tem("periodo")) { poe(periodo, texto(c.periodo) ? t("resumo.periodo", { periodo: texto(c.periodo) }) : ""); periodo.hidden = !periodo.textContent; }
      rolagem();
    }
    // O valor só rola quando não cabe (tela abaixo de 240 px): então vira região com foco e nome (o título); cabendo, o Tab passa direto.
    function rolagem() {
      var rola = valor.scrollWidth > valor.clientWidth;
      if (rola === valor.hasAttribute("tabindex")) return;
      if (rola) { valor.tabIndex = 0; valor.setAttribute("role", "group"); valor.setAttribute("aria-labelledby", titulo.id); }
      else ["tabindex", "role", "aria-labelledby"].forEach(function (a) { valor.removeAttribute(a); });
    }
    if (raiz.ResizeObserver) new raiz.ResizeObserver(rolagem).observe(valor);
    atualizar({ titulo: d.titulo, valor: d.valor, detalhe: d.detalhe, periodo: d.periodo });
    return { elemento: s, atualizar: atualizar };
  }

  raiz.Resumo = { montar: montar };
})(this);
