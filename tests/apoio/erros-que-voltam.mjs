// Três testes reutilizáveis para os erros que voltam (análise de 31/12/2026, docs/ERROS-QUE-VOLTAM.md). Cada um EXECUTA o app; busca de texto não pega estes casos.
// O app herdeiro escreve só o adaptador (as funções dele) e chama o contrato dentro do próprio teste. Cada contrato devolve a lista de falhas (vazia = passou) e `exigir*` lança com a lista.

// 1. "Mesmo caso, todas as saídas": o mesmo registro, montado uma vez, dá o mesmo valor em toda saída que lê aquela regra.
//    `saidas` = { tela: (entrada) => valor, recibo: ..., pdf: ..., mensagem: ..., planilha: ..., servidor: ..., copia: ... }.
//    Toda saída da lista LUGARES precisa existir ou vir em `naoTem` com o motivo: "não sei se tem" não passa. É a lista de lugares que a correção precisa fechar.
export const LUGARES = ["tela", "recibo", "pdf", "mensagem", "planilha", "servidor", "copia"];
export function mesmoCasoTodasAsSaidas({ casos, saidas, naoTem = {}, normalizar = (v) => v }) {
  const falhas = [];
  for (const l of LUGARES) {
    const tem = typeof saidas[l] === "function", motivo = naoTem[l];
    if (!tem && !(typeof motivo === "string" && motivo.trim().length >= 5)) falhas.push(`lugar "${l}": nem existe saída nem "naoTem" com o motivo`);
    if (tem && motivo) falhas.push(`lugar "${l}": tem saída e também está em "naoTem"`);
  }
  if (!Array.isArray(casos) || casos.length === 0) falhas.push("nenhum caso: monte ao menos um registro");
  for (const c of casos || []) {
    const lidos = {};
    for (const l of LUGARES) if (typeof saidas[l] === "function") { try { lidos[l] = JSON.stringify(normalizar(saidas[l](c.entrada))); } catch (e) { lidos[l] = "ERRO: " + (e && e.message); } }
    const valores = Object.values(lidos);
    if (new Set(valores).size > 1) falhas.push(`caso "${c.nome}": as saídas divergem: ` + Object.entries(lidos).map(([l, v]) => `${l}=${v}`).join(" | "));
  }
  return falhas;
}

// 2. "Resposta atrasada": a resposta que demora não pode mexer na tela que já é outra.
//    Adaptador: criar() devolve { abrir(id) -> Promise<void> que só termina quando a resposta é aplicada ou descartada, resolver(id, valor), mudarPorOutroCaminho(), virarODia(), exibido() -> { id, valor } | null }.
//    A resposta de `abrir` fica SEGURADA até o contrato chamar resolver; `exibido()` diz o que a tela mostra.
//    Caso que não se aplica ao app: `{ naoSeAplica: { "<nome do caso>": "motivo de pelo menos 5 letras" } }`. Nome desconhecido ou motivo curto lança; "resposta sem mudança vale" (o controle) nunca se dispensa.
export const CASOS_ATRASADA = ["troca de registro", "resposta velha chega antes da nova", "mudança em outra aba", "o dia virou", "resposta sem mudança vale"];
export async function respostaAtrasada(criar, { naoSeAplica = {} } = {}) {
  const falhas = [], tick = () => new Promise((r) => setTimeout(r, 0));
  for (const [nome, motivo] of Object.entries(naoSeAplica)) {
    if (CASOS_ATRASADA.indexOf(nome) === -1) throw new Error(`naoSeAplica: caso desconhecido "${nome}" (valem: ${CASOS_ATRASADA.join(", ")})`);
    if (nome === "resposta sem mudança vale") throw new Error('naoSeAplica: o controle "resposta sem mudança vale" não se dispensa');
    if (typeof motivo !== "string" || motivo.trim().length < 5) throw new Error(`naoSeAplica: o caso "${nome}" precisa de um motivo de pelo menos 5 letras`);
  }
  async function caso(nome, roda) { if (naoSeAplica[nome]) return; try { const a = criar(); await roda(a); await tick(); } catch (e) { falhas.push(`${nome}: ${e && e.message}`); } }
  const igual = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  await caso("troca de registro", async (a) => {
    const pA = a.abrir("A"); const pB = a.abrir("B");
    a.resolver("B", "valor-B"); await pB; a.resolver("A", "valor-A"); await pA;
    if (!igual(a.exibido(), { id: "B", valor: "valor-B" })) throw new Error("a resposta velha de A mexeu na tela de B: " + JSON.stringify(a.exibido()));
  });
  await caso("resposta velha chega antes da nova", async (a) => {
    const pA = a.abrir("A"); const pB = a.abrir("B");
    a.resolver("A", "valor-A"); await pA; a.resolver("B", "valor-B"); await pB;
    if (!igual(a.exibido(), { id: "B", valor: "valor-B" })) throw new Error("mostrou " + JSON.stringify(a.exibido()));
  });
  await caso("mudança em outra aba", async (a) => {
    const pA = a.abrir("A"); a.mudarPorOutroCaminho(); a.resolver("A", "valor-A"); await pA;
    if (a.exibido() && a.exibido().valor === "valor-A") throw new Error("a resposta anterior à mudança foi aplicada por cima dela");
  });
  await caso("o dia virou", async (a) => {
    const pA = a.abrir("A"); a.virarODia(); a.resolver("A", "valor-de-ontem"); await pA;
    if (a.exibido() && a.exibido().valor === "valor-de-ontem") throw new Error("a resposta do dia anterior foi aplicada");
  });
  await caso("resposta sem mudança vale", async (a) => {
    const pA = a.abrir("A"); a.resolver("A", "valor-A"); await pA;
    if (!igual(a.exibido(), { id: "A", valor: "valor-A" })) throw new Error("a resposta boa foi descartada: " + JSON.stringify(a.exibido()));
  });
  return falhas;
}

// 3. "Cada resultado, sua frase": para cada ação que grava, envia ou apaga, força cada resultado e confere a frase e o campo marcado.
//    Adaptador: { acao: nome, forcar(resultado) -> Promise<{ frase, marcado }> (resultado: "ok" | "cancelou" | "falhou" | "parcial"), esperado: { ok: { frase: RegExp, marcado }, ... } }.
//    Além do esperado de cada um: a frase de sucesso nunca aparece nos outros três, frases vazias não passam e "parcial" diz quantos.
export const RESULTADOS = ["ok", "cancelou", "falhou", "parcial"];
//    Só "parcial" se dispensa, quando a ação é tudo ou nada: `naoSeAplica: { parcial: "motivo de pelo menos 5 letras" }`. Outro nome ou motivo curto lança; ok, cancelou e falhou são sempre obrigatórios.
export async function cadaResultadoSuaFrase({ acao, forcar, esperado, naoSeAplica = {} }) {
  for (const [nome, motivo] of Object.entries(naoSeAplica)) {
    if (nome !== "parcial") throw new Error(`naoSeAplica: só "parcial" se dispensa, não "${nome}"`);
    if (typeof motivo !== "string" || motivo.trim().length < 5) throw new Error(`naoSeAplica: o resultado "parcial" precisa de um motivo de pelo menos 5 letras`);
  }
  const falhas = [], vistos = {};
  for (const r of RESULTADOS) {
    if (r === "parcial" && naoSeAplica.parcial) continue;
    if (!esperado || !esperado[r]) { falhas.push(`${acao}: falta o esperado para "${r}"`); continue; }
    let saida; try { saida = await forcar(r); } catch (e) { falhas.push(`${acao}/${r}: a ação lançou em vez de contar o resultado: ${e && e.message}`); continue; }
    vistos[r] = saida;
    if (!saida || typeof saida.frase !== "string" || saida.frase.trim() === "") { falhas.push(`${acao}/${r}: frase vazia`); continue; }
    if (!esperado[r].frase.test(saida.frase)) falhas.push(`${acao}/${r}: a frase "${saida.frase}" não diz o esperado (${esperado[r].frase})`);
    if (JSON.stringify(saida.marcado) !== JSON.stringify(esperado[r].marcado)) falhas.push(`${acao}/${r}: campo marcado ${JSON.stringify(saida.marcado)}, esperado ${JSON.stringify(esperado[r].marcado)}`);
  }
  if (vistos.ok && esperado && esperado.ok) for (const r of RESULTADOS.filter((x) => x !== "ok")) if (vistos[r] && vistos[r].frase === vistos.ok.frase) falhas.push(`${acao}/${r}: usa a mesma frase do sucesso ("${vistos.ok.frase}")`);
  if (vistos.parcial && !/\d/.test(vistos.parcial.frase)) falhas.push(`${acao}/parcial: a frase não diz quantos deram certo`);
  return falhas;
}

export function exigir(falhas, titulo) { if (falhas.length) throw new Error(`${titulo}:\n - ` + falhas.join("\n - ")); }
