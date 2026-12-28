// Edição que salva sozinha e mostra que salvou (design 60). Diferenças para o código do arquivo de regras, que usa o `supabase`, o `campo`, o `estado` e o `id` da página: (1) o código só olhava o `{ error }`: se a rede caía a
// chamada lançava erro, `salvando` ficava verdadeiro para sempre, o texto ficava em "Salvando…" e a anotação nunca mais gravava; agora `salvando` sempre volta ao fim (try/finally) e a falha de rede vira "Não salvou, tentando
// de novo"; (2) "Salvo" só aparece quando o servidor confirma: um `update` que não achou a linha (permissão, linha apagada) volta sem erro e o código dizia "Salvo"; `gravar(texto)` tem de devolver a confirmação (use
// `.select('id')` no `update` e lance erro se vier sem linha) e a falha vira "Não salvou"; (3) sem internet o texto diz isso e a gravação sai na hora em que a conexão volta (`online`), sem esperar os 5 s; (4) ao sair da
// aba ou fechar o app no celular o campo não perde o foco, então o que está pendente é gravado quando a página fica escondida; (5) o aviso de sair da página vale só enquanto há o que perder, e `parar()` tira os
// ouvintes (o código acumulava um a cada tela). O que o arquivo já fazia certo (um pedido por vez, regravar o que mudou durante o pedido, "Salvo às HH:MM" na hora local) fica igual. Mais: (6) a gravação que nunca responde (rede pendurada) prendia "Salvando…" e a anotação nunca mais gravava: passou de `limite` (15 s) conta como falha e tenta de novo; (7) a falha que não passa (permissão, conta bloqueada)
// tentava a cada 5 s para sempre: o intervalo dobra a cada falha, até 60 s, e volta a 5 s no primeiro "Salvo"; (8) `parar()` no meio de uma gravação deixava "Salvando…" na tela: agora limpa; (9) o leitor de tela lia "Salvando…" e "Salvo às" a cada pausa de digitação:
// o texto da tela fica em `estado` (sem papel de aviso) e uma região escondida só fala o que importa (a falha, e o "Salvo" que volta depois de uma falha).
// Uso: const auto = autoSalvar(campo, { estado, gravar: async (texto) => { const { data, error } = await supabase.from('anotacao').update({ texto }).eq('id', id).select('id'); if (error || !data?.length) throw error || new Error('nenhuma linha'); } });
function autoSalvar(campo, { gravar, estado, esperar = 1000, tentarDe = 5000, limite = 15000, agora = () => new Date(), janela = window } = {}) {
  const doc = campo.ownerDocument;
  let espera = 0, retentativa = 0, pendente = false, salvando = false, falhou = false, parado = false, falhas = 0, tempoFalado = 0;
  const falado = doc.createElement('span'); falado.setAttribute('role', 'status');
  falado.style.cssText = 'position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap';
  estado.after(falado);
  const escrever = (t, falar = false) => {
    estado.textContent = t;
    if (!falar) return;
    janela.clearTimeout(tempoFalado); falado.textContent = ''; tempoFalado = janela.setTimeout(() => { falado.textContent = t; }, 50);   // limpa antes: o mesmo aviso duas vezes é falado duas vezes
  };
  async function salvar() {
    janela.clearTimeout(espera); janela.clearTimeout(retentativa);
    if (parado || !pendente || salvando) return;
    const texto = campo.value;
    pendente = false; salvando = true; escrever('Salvando…');
    const estavaFalhando = falhou; let corte;
    const sem = new Promise((_, nao) => { corte = janela.setTimeout(() => nao(new Error('sem resposta')), limite); });
    const pedido = (async () => gravar(texto))(); pedido.catch(() => {});
    try { await Promise.race([pedido, sem]); falhou = false; falhas = 0; }
    catch { falhou = true; falhas++; pendente = true; }
    finally { salvando = false; janela.clearTimeout(corte); }
    if (parado) return;
    if (falhou) {
      escrever(janela.navigator.onLine === false ? 'Sem internet, salva quando a conexão voltar' : 'Não salvou, tentando de novo', !estavaFalhando);
      retentativa = janela.setTimeout(salvar, Math.min(tentarDe * 2 ** (falhas - 1), 60000)); return;
    }
    if (pendente || campo.value !== texto) { pendente = true; return salvar(); }   // mudou enquanto salvava
    escrever('Salvo às ' + agora().toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }), estavaFalhando);
  }
  const aoDigitar = () => { pendente = true; janela.clearTimeout(espera); espera = janela.setTimeout(salvar, esperar); };
  const aoEscurecer = () => { if (doc.visibilityState === 'hidden') salvar(); };
  const aoSair = (e) => { if (pendente || salvando) e.preventDefault(); };
  campo.addEventListener('input', aoDigitar); campo.addEventListener('blur', salvar);
  doc.addEventListener('visibilitychange', aoEscurecer); janela.addEventListener('online', salvar); janela.addEventListener('beforeunload', aoSair);
  return {
    agora: salvar,
    parar() {
      parado = true; janela.clearTimeout(espera); janela.clearTimeout(retentativa); janela.clearTimeout(tempoFalado); falado.remove();
      if (salvando) estado.textContent = '';                                   // a resposta que ainda vem não escreve mais: não deixa "Salvando…" na tela
      campo.removeEventListener('input', aoDigitar); campo.removeEventListener('blur', salvar);
      doc.removeEventListener('visibilitychange', aoEscurecer); janela.removeEventListener('online', salvar); janela.removeEventListener('beforeunload', aoSair);
    },
  };
}
