// Botões em três níveis (design 10). Onde a descrição da regra e esta nota divergem, vale a nota: o CSS do arquivo de regras usa duas variáveis que ele mesmo não define, `--raio` e `--perigo` (medido num Chromium: sem elas o botão fica com canto reto, `border-radius: 0`, e o botão de perigo fica na cor do texto, igual a qualquer outro botão de contorno, sem nada de vermelho); o app já tem o par `.btn` e `.btn.primario` e o `.btn.perigo`, e a nota só acrescenta o que falta (o nível de texto, `.btn.texto`, em `design-10.css`). Como a regra é de decisão ("no máximo um botão cheio por tela"), a nota traz `conferirBotoesD10(doc)`: agrupa os botões por tela (o `main`, o `dialog` ou o `[data-tela]` mais perto) e mede na tela o que cada um é (cheio, de contorno ou de texto, pelo que o navegador pinta, não pela classe) e acusa: dois ou mais botões cheios na mesma tela; botão de perigo cheio (apagar não é o botão mais chamativo); botão de perigo sem cor de perigo (a variável que não existe); botões da mesma fila com altura ou canto diferente; e botão de texto (`.texto`) sem sublinhado, que se confunde com texto solto. `montarBotoesD10(doc, lista)` monta a fila (`.acoes`) de uma tela com textContent, de 1 a 5 botões, e recusa em português mais de um principal. Botão "cheio" é o de fundo opaco que se destaca da tela (contraste de 3:1 ou mais com o fundo dela): o chip de filtro com fundo de superfície e o botão sem estilo não contam; cor em `oklch()`, `color-mix()` ou `color()` é resolvida pelo próprio navegador, e a que nem ele lê vira o achado "Não conferido". Limites conhecidos: o botão com imagem de fundo ou gradiente conta como cheio; o botão de contorno sem borda visível conta como de texto; a distinção "mesma altura" tem tolerância de 2 px; um botão que fica `display: none` não conta; a cor "de perigo" é a do vermelho do app (o canal vermelho passa 40 pontos dos outros dois).
const ERRO_DOC_D10 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_LISTA_D10 = 'Passe de 1 a 5 botões: { texto, nivel: "principal" | "secundario" | "terciario" | "perigo", aoClicar? }.';
const NIVEIS_D10 = { principal: 'btn primario', secundario: 'btn', terciario: 'btn texto', perigo: 'btn perigo' };
const MAX_D10 = 300;
const docOkD10 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelectorAll === 'function';
const vistoD10 = (el) => { try { const r = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true }) && r.width > 0 && r.height > 0; } catch (e) { return false; } };
const CANVAS_D10 = new WeakMap();
// Cor calculada pelo navegador como { r, g, b, a }: rgb() lido direto; oklch(), color-mix(), color() e hsl() o navegador resolve num canvas. Devolve null quando nem ele lê.
function corD10(win, c) {
  const m = /^rgba?\(\s*(\d+)[\s,]+(\d+)[\s,]+(\d+)(?:[\s,/]+([\d.]+))?\s*\)$/.exec(c);
  if (m) return { r: +m[1], g: +m[2], b: +m[3], a: m[4] === undefined ? 1 : +m[4] };
  try {
    if (!CANVAS_D10.has(win)) CANVAS_D10.set(win, win.document.createElement('canvas').getContext('2d', { willReadFrequently: true }));
    const g = CANVAS_D10.get(win), ler = (base) => { g.fillStyle = base; g.fillStyle = c; g.clearRect(0, 0, 1, 1); g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; };
    const p = ler('#000000'), q = ler('#ffffff');
    return p.join() === q.join() ? { r: p[0], g: p[1], b: p[2], a: p[3] / 255 } : null;   // cor que o navegador recusa dá resultados diferentes sobre preto e sobre branco
  } catch (e) { return null; }
}
const brilhoD10 = (c) => { const [r, g, b] = [c.r, c.g, c.b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
const razaoD10 = (a, b) => { const [p, q] = [brilhoD10(a), brilhoD10(b)].sort((m, n) => n - m); return (p + 0.05) / (q + 0.05); };
// o fundo da tela em que o botão está: o do primeiro ancestral pintado (branco se nenhum)
function fundoDaTelaD10(win, b) {
  for (let e = b.parentElement; e; e = e.parentElement) { const k = corD10(win, win.getComputedStyle(e).backgroundColor); if (k && k.a >= 0.9) return k; }
  return { r: 255, g: 255, b: 255, a: 1 };
}
const rotuloD10 = (el) => (el.textContent || el.getAttribute('aria-label') || '').replace(/[\p{Cc}\p{Cf}]/gu, '').replace(/\s+/g, ' ').trim().slice(0, 30);
const vermelhoD10 = (c) => c.a > 0.3 && c.r > c.g + 40 && c.r > c.b + 40;

// Devolve a lista de achados ou { erro }.
function conferirBotoesD10(doc) {
  try {
    if (!docOkD10(doc)) return { erro: ERRO_DOC_D10 };
    const win = doc.defaultView, achados = [], telas = new Map();
    let lidos = 0;
    for (const b of doc.querySelectorAll('button, a.btn, [role=button], input[type=button], input[type=submit]')) {
      if (++lidos > MAX_D10) { achados.push('conferidos só os primeiros ' + MAX_D10 + ' botões'); break; }
      if (!vistoD10(b)) continue;
      const tela = b.closest('dialog, [role=dialog], [data-tela]') || doc.body;   // molde 0.5.0: o main e a barra fixa (que fica no body) são a mesma tela: o botão cheio da barra conta com o do main
      if (!telas.has(tela)) telas.set(tela, []);
      telas.get(tela).push(b);
    }
    for (const botoes of telas.values()) {
      const cheios = [];
      for (const b of botoes) {
        const cs = win.getComputedStyle(b), fundo = corD10(win, cs.backgroundColor), cor = corD10(win, cs.color), borda = corD10(win, cs.borderTopColor), pai = win.getComputedStyle(b.parentElement || doc.body), corPai = corD10(win, pai.color);
        if (!fundo || !cor || !borda || !corPai) { achados.push('Não conferido: o botão "' + rotuloD10(b) + '" usa uma cor que o navegador não soube ler.'); continue; }
        const alternador = b.hasAttribute('aria-pressed');   // molde 0.5.0: o alternador (tema, filtro) não é ação: não conta como botão cheio
        const cheio = !alternador && fundo.a >= 0.9 && razaoD10(fundo, fundoDaTelaD10(win, b)) >= 3, contorno = !cheio && parseFloat(cs.borderTopWidth) > 0 && borda.a > 0.1, nome = rotuloD10(b);
        const perigoDeClasse = /\b(perigo|danger)\b/i.test(b.className);
        if (cheio) cheios.push(nome);
        if (cheio && (vermelhoD10(fundo) || perigoDeClasse)) achados.push('O botão "' + nome + '" é cheio e de perigo: ação que apaga fica no contorno, nunca como o botão mais chamativo.');
        if (perigoDeClasse && !cheio && !vermelhoD10(cor) && !vermelhoD10(borda)) achados.push('O botão "' + nome + '" é de perigo mas não tem a cor de perigo (a variável da cor não existe?): hoje ele é igual a qualquer botão de contorno.');
        if (/\btexto\b|\bterciario\b/.test(b.className) && !cheio && !contorno && !/underline/.test(cs.textDecorationLine) && cor.r === corPai.r && cor.g === corPai.g && cor.b === corPai.b) achados.push('O botão "' + nome + '" é de texto sem sublinhado: parece texto solto, não botão.');
      }
      if (cheios.length > 1) achados.push('A tela tem ' + cheios.length + ' botões cheios (' + cheios.slice(0, 4).map((n) => '"' + n + '"').join(', ') + '): deixe um só para a ação principal e passe os outros para contorno ou texto.');
      const filas = new Map();
      for (const b of botoes) { const p = b.parentElement; if (!filas.has(p)) filas.set(p, []); filas.get(p).push(b); }
      for (const fila of filas.values()) {
        if (fila.length < 2) continue;
        const raios = fila.map((b) => win.getComputedStyle(b).borderTopLeftRadius), linhas = [];
        for (const b of fila) { const topo = b.getBoundingClientRect().top, l = linhas.find((x) => Math.abs(x.topo - topo) <= 2); if (l) l.botoes.push(b); else linhas.push({ topo, botoes: [b] }); }   // a altura só se compara na mesma linha: o texto que quebra em outra linha é outro caso
        for (const { botoes: junto } of linhas) {
          const alturas = junto.map((b) => b.getBoundingClientRect().height);
          if (junto.length > 1 && Math.max(...alturas) - Math.min(...alturas) > 2) achados.push('Os botões da fila "' + junto.slice(0, 3).map(rotuloD10).join('", "') + '" têm alturas diferentes (' + alturas.map((a) => Math.round(a)).join(', ') + ' px): a família tem a mesma altura.');
        }
        if (new Set(raios).size > 1) achados.push('Os botões da fila "' + fila.slice(0, 3).map(rotuloD10).join('", "') + '" têm cantos diferentes (' + [...new Set(raios)].join(', ') + '): a família tem o mesmo raio.');
      }
    }
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D10 }; }
}

// lista: [{ texto, nivel, aoClicar? }]. Devolve a fila (div.acoes) ou { erro }.
function montarBotoesD10(doc, lista) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.createElement !== 'function') return { erro: ERRO_DOC_D10 };
    if (!Array.isArray(lista) || lista.length < 1 || lista.length > 5) return { erro: ERRO_LISTA_D10 };
    if (lista.filter((b) => b && b.nivel === 'principal').length > 1) return { erro: 'Só um botão por tela pode ser o principal (cheio): passe os outros para secundário, terciário ou perigo.' };
    const fila = doc.createElement('div');
    fila.className = 'acoes niveis-d10';
    for (const b of lista) {
      if (b === null || typeof b !== 'object' || !Object.hasOwn(NIVEIS_D10, b.nivel) || typeof b.texto !== 'string') return { erro: ERRO_LISTA_D10 };
      const texto = b.texto.normalize('NFC').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim();
      if (!texto || texto.length > 40) return { erro: ERRO_LISTA_D10 };
      const el = doc.createElement('button');
      el.type = 'button'; el.className = NIVEIS_D10[b.nivel]; el.textContent = texto;
      if (typeof b.aoClicar === 'function') el.addEventListener('click', b.aoClicar);
      fila.append(el);
    }
    return fila;
  } catch (e) { return { erro: ERRO_LISTA_D10 }; }
}
