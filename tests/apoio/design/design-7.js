// Número em destaque com contexto (design 7). Onde a descrição da regra e esta nota divergem, vale a nota: o contrato muda: `resumoReais(centavos)` do arquivo vira `formatarReaisD7(centavos, { resumo })`, que devolve a frase ou `{ erro }`, e o valor é sempre em centavos inteiros (nunca `reais / 100` de ponto flutuante). O código do arquivo falhava quando o valor não era um centavo inteiro certo (medido): `undefined`, texto e `NaN` saíam como "R$ NaN"; `Infinity` como "R$ ∞"; `null` virava "R$ 0,00" sem aviso; `1.5` virava "R$ 0,02" (centavo quebrado arredondado em silêncio); um `BigInt` lançava `TypeError`; e um valor acima de 2^53 saía com dígitos inventados. Agora só vale número inteiro seguro (ou `BigInt`) de até 10^16 centavos, e a conta é feita em `BigInt`. O painel arredonda ("R$ 15,3 mil", "R$ 1,2 mi", sem a vírgula quando a casa é zero, e 999.950 vira "R$ 1 mi" e não "R$ 1000 mil") e o detalhe é exato ("R$ 15.300,00"). `compararD7(atual, anterior, contra)` faz a frase de comparação ("12% a mais que outubro"): o código do arquivo não a trazia e a conta ingênua divide por zero ("Infinity% a mais"); aqui um período anterior zerado diz "sem valor para comparar com outubro", o resto é seta (`cima`, `baixo` ou `igual`) e palavra, nunca só cor. `montarDestaquesD7(doc, itens)` monta o `dl` da regra (rótulo, número com a unidade menor, comparação) com `textContent`, de 1 a 4 números por tela, e `conferirDestaquesD7(doc)` mede o que a regra pede: o número de 2 a 3,5 vezes o tamanho do texto, a comparação com palavra e seta, o rótulo no `dt`, no máximo 4 por tela e o número que não passa da largura. O token `--texto-2` do CSS do arquivo não existe no app (o rótulo ficava na cor do corpo): a nota usa `--muted`. Diferença em reais nunca vira "o mesmo que": abaixo de 0,5% a frase é "menos de 1% a mais (ou a menos) que ..." e a seta sobe ou desce; "o mesmo" só quando os centavos são iguais. Limites conhecidos: o resumo escreve "mil", "mi", "bi" e "tri" à mão (não depende do `Intl` do aparelho); real por real, o painel não é para conta; a moeda é só o real.
const ERRO_VALOR_D7 = 'Valor em centavos: passe um número inteiro (R$ 15,30 é 1530), de até 10^16.';
const ERRO_ITENS_D7 = 'Passe de 1 a 4 números em destaque: { rotulo, centavos, anterior?, contra? }.';
const ERRO_DOC_D7 = 'Não deu para conferir: passe a página (document) já montada.';
const LIMITE_D7 = 10n ** 16n;
const UNIDADES_D7 = [[1000n, 'mil'], [1000000n, 'mi'], [1000000000n, 'bi'], [1000000000000n, 'tri']];
const paraBigD7 = (v) => {
  if (typeof v === 'bigint') return v >= -LIMITE_D7 && v <= LIMITE_D7 ? v : null;
  if (typeof v === 'number' && Number.isSafeInteger(v)) { const b = BigInt(v); return b >= -LIMITE_D7 && b <= LIMITE_D7 ? b : null; }
  return null;
};
const pontosD7 = (n) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
const limparD7 = (t, max) => (typeof t === 'string' ? Array.from(t.normalize('NFC').replace(/[\p{Cc}\p{Cf}ㅤᅟᅠﾠ⠀͏]/gu, ' ').replace(/\s+/g, ' ').trim()).slice(0, max).join('').trim() : '');

// opcoes: { resumo: true } arredonda para o painel; sem ela, vale o valor exato do detalhe. Devolve a frase ou { erro }.
function formatarReaisD7(centavos, opcoes) {
  try {
    const c = paraBigD7(centavos);
    if (c === null) return { erro: ERRO_VALOR_D7 };
    let resumo = false;
    if (opcoes !== undefined) { if (opcoes === null || typeof opcoes !== 'object') return { erro: ERRO_VALOR_D7 }; resumo = opcoes.resumo === true; }
    const abs = c < 0n ? -c : c, sinal = c < 0n ? '-' : '';
    if (!resumo || abs < 1000000n) return sinal + 'R$ ' + pontosD7(abs / 100n) + ',' + String(abs % 100n).padStart(2, '0');
    let i = UNIDADES_D7.findLastIndex(([u]) => abs >= u * 100n), tenths;
    for (;; i++) {
      const n = abs * 10n, d = UNIDADES_D7[i][0] * 100n;
      tenths = (2n * n + d) / (2n * d);
      if (tenths < 10000n || i === UNIDADES_D7.length - 1) break;
    }
    const inteiro = tenths / 10n, casa = tenths % 10n;
    return sinal + 'R$ ' + pontosD7(inteiro) + (casa ? ',' + casa : '') + ' ' + UNIDADES_D7[i][1];
  } catch (e) { return { erro: ERRO_VALOR_D7 }; }
}

// Devolve { texto, seta: 'cima' | 'baixo' | 'igual' | '', pct } ou { erro }.
function compararD7(atual, anterior, contra) {
  try {
    const a = paraBigD7(atual), b = paraBigD7(anterior);
    if (a === null || b === null) return { erro: ERRO_VALOR_D7 };
    const nome = limparD7(contra === undefined ? 'o período anterior' : contra, 30) || 'o período anterior';
    if (b === 0n) return { texto: 'sem valor para comparar com ' + nome, seta: '', pct: null };
    const dif = a > b ? a - b : b - a, base = b < 0n ? -b : b, pct = (2n * dif * 100n + base) / (2n * base);
    if (dif === 0n) return { texto: 'o mesmo que ' + nome, seta: 'igual', pct: 0 };
    const mostra = pct === 0n ? 'menos de 1' : pct > 99999n ? 'mais de 99.999' : pontosD7(pct);   // diferença em reais nunca vira "o mesmo"
    return { texto: mostra + '% a ' + (a > b ? 'mais' : 'menos') + ' que ' + nome, seta: a > b ? 'cima' : 'baixo', pct: Number(pct > 99999n ? 99999n : pct) };
  } catch (e) { return { erro: ERRO_VALOR_D7 }; }
}

const SETA_D7 = { cima: '↑', baixo: '↓', igual: '=' };
// itens: [{ rotulo, centavos, anterior?, contra?, resumo? }]. Devolve o <dl class="destaques"> ou { erro }. Tudo entra por textContent.
function montarDestaquesD7(doc, itens) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.createElement !== 'function') return { erro: ERRO_DOC_D7 };
    if (!Array.isArray(itens) || itens.length < 1 || itens.length > 4) return { erro: ERRO_ITENS_D7 };
    const dl = doc.createElement('dl'), fazer = (tag, classe, texto) => { const e = doc.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
    dl.className = 'destaques';
    for (const it of itens) {
      if (it === null || typeof it !== 'object') return { erro: ERRO_ITENS_D7 };
      const rotulo = limparD7(it.rotulo, 60), valor = formatarReaisD7(it.centavos, { resumo: it.resumo !== false });
      if (!rotulo || valor.erro) return { erro: valor.erro || ERRO_ITENS_D7 };
      const grupo = fazer('div'), numero = fazer('dd', 'numero'), m = /^(-?R\$) (.*)$/.exec(valor);
      numero.append(fazer('span', 'unidade', m[1]), ' ' + m[2]);
      grupo.append(fazer('dt', '', rotulo), numero);
      if (it.anterior !== undefined) {
        const c = compararD7(it.centavos, it.anterior, it.contra);
        if (c.erro) return c;
        const comp = fazer('dd', 'comparacao');
        if (c.seta) { const s = fazer('span', 'seta', SETA_D7[c.seta]); s.setAttribute('aria-hidden', 'true'); comp.append(s, ' '); }
        comp.append(c.texto);
        grupo.append(comp);
      }
      dl.append(grupo);
    }
    return dl;
  } catch (e) { return { erro: ERRO_ITENS_D7 }; }
}

function conferirDestaquesD7(doc) {
  try {
    if (doc === null || typeof doc !== 'object' || !doc.body || !doc.defaultView || typeof doc.querySelectorAll !== 'function') return { erro: ERRO_DOC_D7 };
    const win = doc.defaultView, achados = [], numeros = [...doc.querySelectorAll('.numero')].filter((e) => e.checkVisibility({ visibilityProperty: true })), corpo = parseFloat(win.getComputedStyle(doc.body).fontSize) || 16;
    if (numeros.length > 4) achados.push('A tela tem ' + numeros.length + ' números em destaque; o máximo é 4: o que se destaca em tudo não se destaca.');
    for (const n of numeros.slice(0, 50)) {
      const nome = (n.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 30), grupo = n.parentElement, razao = parseFloat(win.getComputedStyle(n).fontSize) / corpo;
      if (razao < 2) achados.push('"' + nome + '": o número tem só ' + razao.toFixed(1).replace('.', ',') + ' vez o tamanho do texto; precisa de 2 a 3.');
      else if (razao > 3.5) achados.push('"' + nome + '": o número tem ' + razao.toFixed(1).replace('.', ',') + ' vezes o tamanho do texto; passa de 3 e some o resto da tela.');
      if (!grupo || grupo.tagName !== 'DIV' || !grupo.parentElement || grupo.parentElement.tagName !== 'DL' || !grupo.querySelector(':scope > dt') || !grupo.querySelector(':scope > dt').textContent.trim()) achados.push('"' + nome + '": falta o rótulo (dt) no mesmo dl, para o leitor de tela ler os dois juntos.');
      else {
        const comp = grupo.querySelector(':scope > .comparacao');
        if (!comp) achados.push('"' + nome + '": falta a comparação que dá sentido ao número ("12% a mais que outubro").');
        else if (!/\p{L}/u.test(comp.textContent) || !/[↑↓=]|\bigual\b|\bsem valor\b|\bmais\b|\bmenos\b/u.test(comp.textContent)) achados.push('"' + nome + '": a comparação não tem palavra nem seta; só a cor não basta.');
      }
      const r = n.getBoundingClientRect();
      if (r.right > win.innerWidth + 0.5 || n.scrollWidth > n.clientWidth + 1) achados.push('"' + nome + '": o número passa da largura da tela.');
    }
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D7 }; }
}
