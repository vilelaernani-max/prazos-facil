// Página não encontrada que leva de volta (design 33). Onde a descrição da regra e esta nota divergem, vale a nota: o HTML do arquivo de regras põe a navegação "Preços · Contato · Ajuda" em links soltos no texto, que no navegador têm cerca de 20 px de altura (o toque pede 44 × 44), e os botões usam uma classe `btn` que a página 404, sozinha, não define; os caminhos `/busca`, `/precos`, `/contato` e `/ajuda` são escritos como se existissem, e uma página de "não achei" que leva a outra página que não existe fecha o ciclo; e o endereço que a pessoa digitou nunca aparece, então ela não vê se errou uma letra. A conta da regra também é de decisão ("uma frase", "dois caminhos", "o código 404 de verdade"), que o código não conferia. `montarNaoAchouD33(doc, { frase, caminho, inicio, buscar, populares })` monta a peça com `textContent` (frase até 140 letras, caminho digitado até 200 letras em `code` que quebra em qualquer lugar, `inicio` e `buscar` como endereços do próprio site que começam com `/` ou `#`, até 5 `populares` com `{ texto, href }`) e recusa em português o que passa disso, inclusive endereço de outro site e `javascript:`. `conferirNaoAchouD33(doc, { rotas })` mede a peça pronta: um só `h1` com texto de gente (não "404", "erro" nem "not found" sozinhos), o caminho de volta ao início, um segundo caminho (busca ou os mais procurados), toque de 44 px em cada link, a peça sem passar da largura da tela e, se `rotas` for dada, cada link levando a uma página que existe. `conferirRedirectsD33(texto, { tem404 })` lê o `_redirects` do Netlify: linha com mais de três colunas ou status que não é número de três dígitos, origem que não começa com `/`, origem repetida e, o erro que mais custa, `/*` mandando tudo para `/index.html` com 200 (o servidor nunca mais responde 404 e o Google guarda os endereços errados). Limites conhecidos: a linha `/*  /  200` e a `/*  /app.html  200`, que também engolem o 404, passam sem achado, e a linha válida com condição ou consulta (`Country=br`, `id=:id`) é acusada de "três colunas"; o código de resposta 404 vem do servidor e esta conferência só lê o arquivo de redirecionamento, não a resposta de verdade; "frase em uma linha" é medida só pelo tamanho; o app instalado (PWA) abre qualquer endereço no `index.html`, então lá quem faz o papel do 404 é a rota `#/` desconhecida, e esta peça serve a ela também.
const ERRO_DOC_D33 = 'Não deu para conferir: passe a página (document) já montada.';
const ERRO_PECA_D33 = 'Página não encontrada inválida: passe { frase (até 140 letras), inicio (endereço do site, como "/"), buscar? (endereço do site), caminho? (até 200 letras), populares? ([{ texto, href }], até 5) }.';
const ERRO_TEXTO_D33 = 'Passe o texto do arquivo _redirects (até 20.000 letras).';
const docOkD33 = (d) => d !== null && typeof d === 'object' && d.body && d.defaultView && typeof d.querySelectorAll === 'function';
const vistoD33 = (el) => { try { const r = el.getBoundingClientRect(); return el.checkVisibility({ visibilityProperty: true }) && r.width > 0 && r.height > 0; } catch (e) { return false; } };
const limparD33 = (t) => (typeof t === 'string' ? t.normalize('NFC').replace(/[\p{Cc}\p{Cf}ㅤᅟᅠﾠ⠀͏]/gu, ' ').replace(/\s+/g, ' ').trim() : '');
const nossoD33 = (h) => typeof h === 'string' && h.length > 0 && h.length <= 200 && /^[/#]/.test(h) && !h.startsWith('//') && !/[\p{Cc}\s"'<>\\]/u.test(h);
const nomeD33 = (el) => (el.getAttribute('aria-label') || el.textContent || el.tagName).replace(/\s+/g, ' ').trim().slice(0, 30);

function montarNaoAchouD33(doc, dados) {
  try {
    if (doc === null || typeof doc !== 'object' || typeof doc.createElement !== 'function') return { erro: ERRO_DOC_D33 };
    if (dados === null || typeof dados !== 'object') return { erro: ERRO_PECA_D33 };
    const frase = limparD33(dados.frase), caminho = dados.caminho === undefined ? '' : limparD33(dados.caminho), populares = dados.populares === undefined ? [] : dados.populares;
    if (!frase || Array.from(frase).length > 140 || Array.from(caminho).length > 200 || (dados.caminho !== undefined && typeof dados.caminho !== 'string')) return { erro: ERRO_PECA_D33 };
    if (!nossoD33(dados.inicio) || (dados.buscar !== undefined && !nossoD33(dados.buscar))) return { erro: ERRO_PECA_D33 };
    if (!Array.isArray(populares) || populares.length > 5 || populares.some((p) => p === null || typeof p !== 'object' || !limparD33(p.texto) || Array.from(limparD33(p.texto)).length > 30 || !nossoD33(p.href))) return { erro: ERRO_PECA_D33 };
    const fazer = (tag, classe, texto) => { const e = doc.createElement(tag); if (classe) e.className = classe; if (texto !== undefined) e.textContent = texto; return e; };
    const link = (classe, texto, href) => { const a = fazer('a', classe, texto); a.setAttribute('href', href); return a; };
    const peca = fazer('main', 'nao-achou-d33'), acoes = fazer('div', 'acoes-d33');
    peca.append(fazer('h1', '', frase));
    if (caminho) { const p = fazer('p', 'caminho-d33'); p.append('Endereço digitado: ', fazer('code', '', caminho)); peca.append(p); }
    acoes.append(link('principal-d33', 'Ir para o início', dados.inicio));
    if (dados.buscar !== undefined) acoes.append(link('', 'Buscar no site', dados.buscar));
    peca.append(acoes);
    if (populares.length) { const nav = fazer('nav', 'populares-d33'); nav.setAttribute('aria-label', 'Mais procurados'); populares.forEach((p) => nav.append(link('', limparD33(p.texto), p.href))); peca.append(nav); }
    return peca;
  } catch (e) { return { erro: ERRO_PECA_D33 }; }
}

// opcoes: { rotas: lista de endereços que existem no site }. Devolve a lista de achados ou { erro }.
function conferirNaoAchouD33(doc, opcoes) {
  try {
    if (!docOkD33(doc)) return { erro: ERRO_DOC_D33 };
    let rotas = null;
    if (opcoes !== undefined) {
      if (opcoes === null || typeof opcoes !== 'object' || (opcoes.rotas !== undefined && (!Array.isArray(opcoes.rotas) || opcoes.rotas.length > 500 || opcoes.rotas.some((r) => typeof r !== 'string')))) return { erro: ERRO_DOC_D33 };
      rotas = opcoes.rotas === undefined ? null : opcoes.rotas;
    }
    const peca = [...doc.querySelectorAll('.nao-achou-d33, .nao-achou, [data-nao-achou]')].find(vistoD33);
    if (!peca) return ['Não achei a página de "não encontrada" (.nao-achou-d33, .nao-achou ou [data-nao-achou]).'];
    const achados = [], h1s = [...peca.querySelectorAll('h1')].filter((h) => vistoD33(h) && h.textContent.trim());
    if (h1s.length !== 1) achados.push('A página tem ' + h1s.length + ' títulos (h1); precisa de um, com a frase "essa página não existe".');
    else if (/^\W*(?:(?:404|not found|erro|error)\W*)+$/i.test(h1s[0].textContent.trim())) achados.push('O título "' + h1s[0].textContent.trim().slice(0, 30) + '" é só o código: diga em uma frase que a página não existe ou mudou de lugar.');
    const links = [...peca.querySelectorAll('a[href], button')].filter(vistoD33);
    const volta = links.find((a) => /in[ií]cio|home|p[aá]gina inicial/i.test(a.textContent) || ['/', '#/', '#'].includes(a.getAttribute('href')));
    if (!volta) achados.push('Falta o caminho de volta ao início.');
    const outros = links.filter((a) => a !== volta);
    if (!outros.length) achados.push('Falta um segundo caminho (buscar ou os mais procurados): só o início deixa a pessoa sem saída se o início não era o que ela queria.');
    const P = peca.getBoundingClientRect(), vw = doc.defaultView.innerWidth;
    for (const a of links) {
      const r = a.getBoundingClientRect();
      if (r.width < 43.5 || r.height < 43.5) achados.push('O link "' + nomeD33(a) + '" tem ' + Math.round(r.width) + ' × ' + Math.round(r.height) + ' px; o toque pede 44 × 44.');
      const h = a.getAttribute('href');
      if (rotas && h && h.startsWith('/') && !rotas.includes(h.split(/[?#]/)[0])) achados.push('O link "' + nomeD33(a) + '" leva a ' + h.slice(0, 40) + ', que não está entre as páginas do site: a página de "não achei" não pode levar a outra página que não existe.');
    }
    if (peca.scrollWidth > peca.clientWidth + 1 || P.right > vw + 0.5 || P.left < -0.5 || [...peca.querySelectorAll('*')].some((e) => vistoD33(e) && e.getBoundingClientRect().right > vw + 0.5)) achados.push('A página passa da largura da tela (' + vw + ' px): algum texto ou endereço não quebra.');
    return achados;
  } catch (e) { return { erro: ERRO_DOC_D33 }; }
}

// opcoes: { tem404: falso se não existe o 404.html }. Devolve a lista de achados ou { erro }.
function conferirRedirectsD33(texto, opcoes) {
  try {
    if (typeof texto !== 'string' || texto.length > 20000) return { erro: ERRO_TEXTO_D33 };
    if (opcoes !== undefined && (opcoes === null || typeof opcoes !== 'object' || (opcoes.tem404 !== undefined && typeof opcoes.tem404 !== 'boolean'))) return { erro: ERRO_TEXTO_D33 };
    const achados = [], vistas = new Set();
    if (opcoes && opcoes.tem404 === false) achados.push('Falta o 404.html na raiz: sem ele o servidor mostra a página padrão dele.');
    texto.replace(/\r/g, '').split('\n').forEach((bruta, i) => {
      const linha = bruta.replace(/#.*/, '').trim();
      if (!linha) return;
      const c = linha.split(/\s+/), n = 'Linha ' + (i + 1) + ' ("' + linha.slice(0, 30) + '")';
      if (c.length < 2 || c.length > 3) return achados.push(n + ': precisa de origem, destino e, se quiser, o código (três colunas).');
      if (!c[0].startsWith('/')) achados.push(n + ': a origem precisa começar com /.');
      if (c[2] !== undefined && !/^\d{3}!?$/.test(c[2])) achados.push(n + ': o código "' + c[2].slice(0, 10) + '" não é um número de três dígitos.');
      if (vistas.has(c[0])) achados.push(n + ': a origem ' + c[0].slice(0, 30) + ' já apareceu antes; só a primeira vale.');
      vistas.add(c[0]);
      if (/^\/\*$/.test(c[0]) && /index\.html$/.test(c[1]) && (c[2] === undefined || /^200/.test(c[2]))) achados.push(n + ': manda todo endereço para o index.html com 200, e o servidor nunca mais responde 404 (o Google guarda os endereços errados): liste só as rotas do app.');
    });
    return achados;
  } catch (e) { return { erro: ERRO_TEXTO_D33 }; }
}
