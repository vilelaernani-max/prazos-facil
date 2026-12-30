// Design 98 (chave com PREFIXO_APP, texto pelo catálogo). Provas: tests/novidades.test.mjs e leva5.e2e.mjs.
(function (raiz, fabrica) {
  var X = fabrica(raiz.Idioma || (typeof require === "function" ? require("./idioma.js") : null), raiz.PREFIXO_APP || "app");
  if (typeof module === "object" && module.exports) module.exports = X;
  else raiz.Novidades = X;
})(this, function (Idioma, PREFIXO) {
// Até três linhas de novidades.json ([{ versao, linhas }]), uma vez só depois de atualizar; falha não marca a versão como vista.
const numeroDaVersao = (v) => String(v ?? '').trim().replace(/^v/i, '').split('.').map((p) => { const n = parseInt(p, 10); return Number.isFinite(n) && n >= 0 ? n : 0; });
function versaoMaior(a, b) { // "1.10" é maior que "1.9"; comparar como texto erra
  const x = numeroDaVersao(a), y = numeroDaVersao(b);
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  }
  return false;
}
const formatoCerto = (n) => n && typeof n.versao === 'string' && Array.isArray(n.linhas);
// Até 3 linhas das versões depois da `vista` e até a `atual`, a mais nova primeiro.
function linhasDasNovidades(novidades, vista, atual) {
  if (!Array.isArray(novidades)) return [];
  return novidades
    .filter((n) => formatoCerto(n) && versaoMaior(n.versao, vista) && !versaoMaior(n.versao, atual))
    .sort((a, b) => (versaoMaior(a.versao, b.versao) ? -1 : versaoMaior(b.versao, a.versao) ? 1 : 0))
    .flatMap((n) => n.linhas.filter((t) => typeof t === 'string' && t.trim()).map((t) => t.trim()))
    .slice(0, 3);
}
// Devolve 'primeiro-uso', 'sem-mudanca', 'mostrou', 'nada-para-mostrar' ou 'falhou'.
async function mostrarNovidades(versaoApp, { chave = PREFIXO + ':versao-vista', url = 'novidades.json', caixa, guardar, buscar, doc, prazo = 10000 } = {}) {
  let vista;
  try {
    guardar = guardar || localStorage; buscar = buscar || fetch; doc = doc || document; caixa = caixa || doc.getElementById('novidades'); // busca-ok: buscar é o fetch do JSON de novidades, sem termo digitado
    vista = guardar.getItem(chave);
  } catch { return 'falhou'; }
  const gravar = () => { try { guardar.setItem(chave, versaoApp); } catch { /* sem espaço ou bloqueado: tenta de novo na próxima abertura */ } };
  if (!vista) { gravar(); return 'primeiro-uso'; }
  if (!versaoMaior(versaoApp, vista)) return 'sem-mudanca';
  let novidades, timer;
  try {
    // Sem rede que responda a busca ficaria pendurada para sempre: depois do prazo vale 'falhou' e tenta de novo na próxima abertura.
    const limite = new Promise((_, nok) => { timer = setTimeout(() => nok(new Error('prazo')), prazo); });   // texto-tecnico: erro interno que a tela nunca mostra
    const resposta = await Promise.race([buscar(url), limite]);
    if (!resposta.ok) { clearTimeout(timer); return 'falhou'; }
    novidades = await Promise.race([resposta.json(), limite]);
    clearTimeout(timer);
  } catch { clearTimeout(timer); return 'falhou'; }
  if (!Array.isArray(novidades) || (novidades.length && !novidades.some(formatoCerto))) return 'falhou';
  const linhas = linhasDasNovidades(novidades, vista, versaoApp);
  if (!linhas.length || !caixa) { gravar(); return 'nada-para-mostrar'; }
  const fechar = doc.createElement('button');
  fechar.type = 'button'; fechar.className = 'btn sm'; fechar.textContent = Idioma.t('novidades.entendi');
  const criar = (tag, textContent) => Object.assign(doc.createElement(tag), { textContent });
  fechar.onclick = () => { caixa.replaceChildren(); gravar(); doc.getElementById('app')?.focus({ preventScroll: true }); };
  doc.defaultView?.addEventListener('storage', (e) => { if (e.key === chave && e.newValue === versaoApp) caixa.replaceChildren(); });
  caixa.replaceChildren(criar('h2', Idioma.t('novidades.titulo')), ...linhas.map((t) => criar('p', t)), fechar);
  return 'mostrou';
}
return { mostrar: mostrarNovidades, versaoMaior, linhasDasNovidades };
});
