// Regra 3 (acessibilidade): AvisoFalado. O corpo é a nota da fábrica do Repositório SoluFácil (tools/notas/acessibilidade-3.js) sem mudança de lógica (só os textos saíram para o catálogo). Prova: tests/acessibilidade-pecas.test.mjs e tests/e2e/leva4.e2e.mjs.
(function (raiz, fabrica) {
  var X = fabrica(raiz.Idioma || (typeof require === "function" ? require("./idioma.js") : null));
  if (typeof module === "object" && module.exports) module.exports = X;
  else raiz.AvisoFalado = X;
})(this, function (Idioma) {
// Um lugar só para os avisos falados (acessibilidade 3): o texto entra numa região que já existe vazia (#aviso-falado, ou #alerta-falado com { urgente: true }); o mesmo aviso duas vezes é lido duas vezes e vários seguidos deixam só o último (nota da fábrica: tools/notas/acessibilidade-3.js).
// avisar('Item salvo');  avisar(`${n} itens`, { depois: 800 });  avisar('Sem internet', { urgente: true });
const esperaDoAviso = new Map();
// Com <dialog> aberto o que está fora fica inerte: a região fala de dentro dele (duas janelas: vale a última do documento).
function colocar(regiao) {
  const abertas = document.querySelectorAll('dialog[open]');
  const destino = abertas.length ? abertas[abertas.length - 1] : document.body;
  if (regiao.parentNode !== destino) destino.appendChild(regiao);
}
function avisar(texto, { urgente = false, depois = 0 } = {}) {
  const regiao = document.getElementById(urgente ? 'alerta-falado' : 'aviso-falado');
  if (!regiao) { console.warn(Idioma.t('aviso-falado.sem-regiao')); return false; }
  const antes = esperaDoAviso.get(regiao);
  if (antes) { clearTimeout(antes.fora); clearTimeout(antes.dentro); }   // vários avisos seguidos: só o último é lido
  const t = { fora: 0, dentro: 0 };
  esperaDoAviso.set(regiao, t);
  t.fora = setTimeout(() => {
    colocar(regiao);
    regiao.textContent = '';                         // limpa antes: o mesmo aviso duas vezes é lido duas vezes
    t.dentro = setTimeout(() => { colocar(regiao); regiao.textContent = texto; }, 50);
  }, depois);
  return true;
}
// avisar('Cliente salvo');
// avisar(`${n} clientes encontrados`, { depois: 800 });   // busca: lê quando a pessoa para de digitar
// avisar('Sem internet. O que você salvar fica guardado aqui.', { urgente: true });

// Só em desenvolvimento: acusa região de aviso que nasce já com o texto. Devolve a função que desliga a vigia.
function vigiarAvisosNovos() {
  const SEL = '[role="status"], [role="alert"], [aria-live]:not([aria-live="off"])';
  const vigia = new MutationObserver((mudancas) => {
    for (const m of mudancas) for (const n of m.addedNodes) {
      if (n.nodeType !== 1) continue;
      for (const el of [n, ...n.querySelectorAll(SEL)]) {
        if (el.matches(SEL) && el.textContent.trim()) console.warn(Idioma.t('aviso-falado.nasce-com-texto'), el.textContent.trim());
      }
    }
  });
  vigia.observe(document.body, { childList: true, subtree: true });
  return () => vigia.disconnect();
}
  return { avisar, vigiarAvisosNovos };
});
