// Cabeçalhos de segurança em todo o site (segurança 1). AINDA NÃO PROVADO: o que aparece de verdade no Netlify ou no GitHub Pages, a nota do securityheaders.com e o aviso de CSP no console do app publicado só se provam publicando numa prévia; aqui se confere o TEXTO do arquivo `_headers` e os cabeçalhos de uma resposta (num servidor local de teste). O código do Ernani é configuração, sem função para atacar; onde ele falha: (1) o `SEU-PROJETO` do `connect-src` é um lugar a trocar, e esquecido ele deixa o app sem falar com o Supabase (o navegador bloqueia) e deixa passar a cópia sem o endereço de verdade: a nota acusa o que sobrou de modelo; (2) o arquivo só vale com o recuo certo: linha de cabeçalho sem recuo vira nome de caminho no Netlify e o cabeçalho some em silêncio, e a nota acusa a linha solta; (3) o mesmo cabeçalho repetido pode ser juntado ou escolhido o mais frouxo, e a nota acusa. O resto o código do Ernani já cumpre e a nota aceita igual. Onde a descrição da regra e esta nota divergem, vale a nota: `conferirCabecalhos(texto)` lê o `_headers` e `conferirResposta(cabecalhos)` lê os cabeçalhos de uma resposta (objeto, `Headers` ou `Map`) e as duas devolvem a lista de frases do que falta (vazia = como a regra manda): CSP com `default-src`, valendo também para `script-src-elem` e `script-src-attr` (o Chrome olha esses antes do `script-src`), sem `'unsafe-inline'`, `'unsafe-eval'`, `'unsafe-hashes'`, `blob:` (nos scripts) nem origem solta (`*`, `https:`, `https://*`, `http:`, `ws:`, `wss:`; `img-src` e `media-src` podem ter `https:`), `frame-ancestors` só `'none'` ou `'self'`, `base-uri` e `form-action`; HSTS com `max-age` de 31536000 ou mais; `nosniff`; `Referrer-Policy` só entre as que não vazam o endereço inteiro; `Permissions-Policy` falando de câmera, microfone e localização e sem `*`. Texto que não é texto, com mais de 20.000 letras, `Symbol` ou objeto hostil volta como frase pronta, nunca como erro do motor. Limites conhecidos (leitura de texto, não de um navegador): o CSP numa `<meta>` do HTML não vale para `frame-ancestors` (só o cabeçalho vale) e esta nota não lê o HTML; a origem do `connect-src` é só conferida contra o modelo e contra o curinga, não contra o app; `X-Frame-Options` não é exigido (o `frame-ancestors` cobre os navegadores atuais). Não cobre: se a hospedagem aplica mesmo o arquivo, caminhos que não sejam o `/*`, e o serviço novo (Supabase, ViaCEP, fonte) entrar no CSP no mesmo PR.
const MAX_G1 = 20000;
const IL_G1 = 'Não deu para ler: o arquivo de cabeçalhos precisa ser um texto de até 20.000 letras.';
const IL_RESP_G1 = 'Não deu para ler: os cabeçalhos da resposta precisam ser um objeto com nome e valor.';
const REFERRER_G1 = ['no-referrer', 'same-origin', 'strict-origin', 'strict-origin-when-cross-origin'];
const FORA_G1 = /^(?:https?|wss?):\/\/\*(?::[\d*]+)?$|^(?:https?|wss?):\/\/\*\.(?:[a-z]{2,}|(?:com|net|org|gov|edu)\.[a-z]{2})(?::[\d*]+)?$/;   // https://*:443, https://*.com, https://*.com.br: o domínio de topo inteiro
const SOLTAS_G1 = ['*', 'https:', 'http:', 'ws:', 'wss:', 'https://*', 'http://*', 'wss://*', 'ws://*'];
function lerCabecalhosG1(texto) {
  if (typeof texto !== 'string' || texto.length > MAX_G1) return null;
  const blocos = [], soltas = [];
  let atual = null;
  for (const bruta of texto.split(/\r?\n/)) {
    const linha = bruta.replace(/\s+$/, '');
    if (!linha.trim() || linha.trim().startsWith('#')) continue;
    if (/^\s/.test(linha)) {
      const i = linha.indexOf(':');
      if (!atual || i < 1) { soltas.push(linha.trim().slice(0, 60)); continue; }
      atual.cab.push([linha.slice(0, i).trim().toLowerCase(), linha.slice(i + 1).trim()]);
    } else if (/^[\w-]+\s*:\s*\S/.test(linha) && !/^(?:https?:\/\/|\/)/.test(linha)) soltas.push(linha.trim().slice(0, 60));
    else { atual = { caminho: linha.trim(), cab: [] }; blocos.push(atual); }
  }
  return { blocos, soltas };
}
function verificarG1(cab) {
  const f = [], v = (n) => cab.filter((c) => c[0] === n).map((c) => c[1]);
  for (const n of new Set(cab.map((c) => c[0]))) if (v(n).length > 1) f.push(n + ': aparece mais de uma vez (o navegador pode juntar ou ficar com o mais frouxo)');
  const csp = v('content-security-policy')[0];
  if (csp === undefined) f.push('falta Content-Security-Policy');
  else {
    const d = new Map();
    for (const parte of csp.split(';')) { const p = parte.trim().split(/\s+/); if (p[0] && !d.has(p[0].toLowerCase())) d.set(p[0].toLowerCase(), p.slice(1).map((x) => x.toLowerCase())); }
    if (/SEU[-_ ]|<[^>]*>|EXEMPLO|\bXXX+/i.test(csp)) f.push('Content-Security-Policy: sobrou o endereço de modelo (SEU-PROJETO): troque pelo endereço de verdade');
    if (!d.has('default-src')) f.push('Content-Security-Policy: falta default-src');
    for (const [nome, fontes] of d) {
      if (!['img-src', 'media-src'].includes(nome) && !nome.startsWith('frame-ancestors')) for (const s of fontes) if (SOLTAS_G1.includes(s) || FORA_G1.test(s)) f.push('Content-Security-Policy: ' + nome + ' aceita ' + s + ' (origem solta)'); else if (/^(?:http|ws):\/\//.test(s)) f.push('Content-Security-Policy: ' + nome + ' aceita ' + s + ' (endereço sem https)');
    }
    // script-src-elem e script-src-attr mandam no <script> e no onclick="" (o Chrome olha eles antes do script-src): valem as mesmas regras
    for (const nome of ['script-src', 'script-src-elem', 'script-src-attr', 'style-src', 'style-src-elem', 'style-src-attr']) for (const s of (d.get(nome) || (/-(?:elem|attr)$/.test(nome) ? [] : d.get('default-src')) || [])) if (s === "'unsafe-inline'" || (!nome.startsWith('style-src') && ["'unsafe-eval'", "'unsafe-hashes'", 'data:', 'blob:'].includes(s))) f.push('Content-Security-Policy: ' + nome + ' aceita ' + s);
    const fa = d.get('frame-ancestors');
    if (!fa) f.push("Content-Security-Policy: falta frame-ancestors 'none' (ou 'self')");
    else if (fa.length !== 1 || !["'none'", "'self'"].includes(fa[0])) f.push("Content-Security-Policy: frame-ancestors precisa ser só 'none' ou 'self'");
    for (const nome of ['base-uri', 'form-action']) if (!d.has(nome)) f.push('Content-Security-Policy: falta ' + nome + ' (não herda do default-src)');
    for (const s of d.get('base-uri') || []) if (!["'none'", "'self'"].includes(s)) f.push("Content-Security-Policy: base-uri aceita " + s + " (só 'none' ou 'self')");
    for (const s of d.get('form-action') || []) if (!["'none'", "'self'"].includes(s) && !/^https:\/\/[a-z0-9.-]+(?::\d+)?(?:\/\S*)?$/.test(s) && !SOLTAS_G1.includes(s) && !FORA_G1.test(s)) f.push("Content-Security-Policy: form-action aceita " + s + " (só 'none', 'self' ou um site https)");
    const objeto = d.get('object-src');
    if (!objeto || objeto.length !== 1 || objeto[0] !== "'none'") f.push("Content-Security-Policy: falta object-src 'none' (plugins e <object> não herdam o 'none')");
  }
  const h = v('strict-transport-security')[0], idades = h === undefined ? [] : [...h.matchAll(/(?:^|;)\s*max-age=(\d{1,15})(?!\d)/gi)];
  if (h === undefined) f.push('falta Strict-Transport-Security');
  else {
    if (idades.length > 1) f.push('Strict-Transport-Security: max-age aparece mais de uma vez (o navegador ignora o cabeçalho inteiro)');
    else if (!idades.length || Number(idades[0][1]) < 31536000) f.push('Strict-Transport-Security: max-age precisa ser 31536000 ou mais (1 ano)');
    if (!/(?:^|;)\s*includeSubDomains\s*(?:;|$)/i.test(h)) f.push('Strict-Transport-Security: falta includeSubDomains');
  }
  const n = v('x-content-type-options')[0];
  if (n === undefined || n.trim().toLowerCase() !== 'nosniff') f.push('falta X-Content-Type-Options: nosniff');
  const r = v('referrer-policy')[0];
  if (r === undefined) f.push('falta Referrer-Policy'); else if (!r.split(',').every((x) => REFERRER_G1.includes(x.trim().toLowerCase()))) f.push('Referrer-Policy: ' + r.slice(0, 60) + ' vaza o endereço inteiro');
  const pp = v('permissions-policy')[0];
  if (pp === undefined) f.push('falta Permissions-Policy');
  else for (const nome of ['camera', 'microphone', 'geolocation']) {
    const m = new RegExp('(?:^|,)\\s*' + nome + '\\s*=\\s*(\\*|\\([^)]*\\))').exec(pp);
    if (!m) f.push('Permissions-Policy: não fala de ' + nome); else if (m[1] === '*') f.push('Permissions-Policy: ' + nome + ' liberado para qualquer site');
  }
  return f;
}
function conferirCabecalhosG1(texto) {
  const l = lerCabecalhosG1(texto);
  if (!l) return [IL_G1];
  const f = l.soltas.map((s) => 'linha de cabeçalho sem caminho ou sem recuo (some em silêncio): ' + s);
  const todos = l.blocos.filter((b) => b.caminho === '/*');
  if (todos.length === 0) f.push('falta o bloco /* (cabeçalhos para o site inteiro)');
  const SEGURANCA_G1 = ['content-security-policy', 'strict-transport-security', 'x-content-type-options', 'referrer-policy', 'permissions-policy'];
  for (const b of l.blocos) if (b.caminho !== '/*') for (const [n] of b.cab) if (SEGURANCA_G1.includes(n)) f.push('bloco ' + b.caminho.slice(0, 60) + ': ' + n + ' aqui se soma ao do /* e pode afrouxá-lo; deixe os cabeçalhos de segurança só no bloco /*');
  return f.concat(verificarG1(todos.flatMap((b) => b.cab)));
}
function conferirRespostaG1(cabecalhos) {
  let cab;
  try {
    if (!cabecalhos || typeof cabecalhos !== 'object') return [IL_RESP_G1];
    cab = [];
    if (typeof cabecalhos.forEach === 'function') cabecalhos.forEach((valor, nome) => { if (typeof valor === 'string' && typeof nome === 'string') cab.push([nome.toLowerCase(), valor.trim()]); });
    else for (const nome of Object.keys(cabecalhos)) if (typeof cabecalhos[nome] === 'string') cab.push([nome.toLowerCase(), cabecalhos[nome].trim()]);
  } catch (e) { return [IL_RESP_G1]; }
  return verificarG1(cab);
}
