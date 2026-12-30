// Quem acha uma falha sabe para onde escrever, pelo security.txt (segurança 112). AINDA NÃO PROVADO: o arquivo no ar de verdade (o `Content-Type` que o Netlify devolve, a regra de redirecionamento que engole o caminho e o `_headers`), o build que gera o arquivo a cada publicação, o CI de segunda-feira e a página /seguranca; aqui o arquivo é um TEXTO de exemplo (domínio `.test`, valores de mentira), a data de hoje é sempre passada de fora e o "no ar" é uma resposta de mentira. O código do Ernani, rodado assim, gera e confere o arquivo do caso comum; onde ele falha: (1) a validade é calculada no dia do relógio universal, não no dia daqui: com o app gerado às 23h30 de 31/12/2026 em Brasília (já 1º de janeiro no relógio universal) o `Expires` sai em 01/01/2028, 366 dias locais à frente, e o conferidor deixa passar até 366 dias e 23 horas (e `Date.parse` aceita `2027-02-30`, que vira 2 de março), apesar de a regra dizer 365; (2) o `Contact` aceita qualquer e-mail (`mailto:vendas@outro.test` passa) e a geração aceita uma quebra de linha dentro do contato, que escreve um segundo `Expires` ou outro campo no arquivo; a regra do Ernani manda para o `seguranca@` do domínio, e neste app o único contato é `contato.prazosfacil@gruposolufacil.com.br` (regra de 29/11/2026), então o conferidor tem uma lista de contatos aceitos; (3) o `Policy` pode apontar para outro site (`https://evil.test/x` é escrito sem aviso), o `site` em `http://` gera um `Policy` que o próprio conferidor recusa, e `dias` negativo gera arquivo já vencido; (4) valor hostil (`site` nulo, `agora` NaN, `dias` enorme) dá erro do motor (`TypeError`, `RangeError`) e a busca de rede que falha sai como exceção do CI; (5) a mensagem "vence em 30 dia(s)" acompanha um aviso de menos de 30 dias (o `Math.ceil` arredonda para cima e se contradiz); (6) o arquivo que começa com a marca BOM tem a primeira linha lida como erro sem dizer a causa, e o `charset` do `Content-Type` não é conferido (a RFC 9116 manda UTF-8); a resposta é lida inteira, sem limite de tamanho. Onde a descrição da regra e esta nota divergem, vale a nota: `gerarSecurityTxt({ site, contato, politica, idiomas, agora, dias, contatos })` devolve `{ texto }` ou `{ erro }`, com `agora` OBRIGATÓRIO (a nota não lê o relógio), `dias` inteiro de 1 a 365 (padrão 365), validade à meia-noite de Brasília (UTC-3, sem horário de verão desde 2019) do dia daqui mais `dias` (e nunca menos de 24 horas: `dias` 1 às 23h59 vale até a meia-noite seguinte, não por um minuto), `site` só `https://`, `politica` só um caminho do mesmo site, contato só da lista `contatos` (padrão `mailto:contato.prazosfacil@gruposolufacil.com.br`; escrever sem o `mailto:` também vale) e `idiomas` em formato `pt-BR`, com `pt-BR` presente; `lerSecurityTxt(texto)` lista os campos com a linha; `conferirSecurityTxt(texto, { site, agora, aviso, contatos })` devolve a lista de frases (vazia = em ordem): campo desconhecido ou linha fora do formato, `Contact` fora da lista aceita, `Expires` ausente, repetido, fora do formato `AAAA-MM-DDTHH:MM:SSZ`, data que não existe, vencido, a mais de 365 dias ou a menos de `aviso` dias (padrão 30), `Policy`, `Canonical`, `Encryption` e `Acknowledgments` só `https://`, falta de `Policy`, de `Preferred-Languages` com `pt-BR` e `Canonical` diferente do endereço oficial do `site`; `conferirNoAr(site, { buscar, agora, contatos, tempoMs })` (assíncrona; `buscar` é passada de fora) confere que o endereço responde 200, como `text/plain` e, se disser o `charset`, UTF-8, e passa pela conferência acima, e nunca lança nem fica esperando: a resposta e a leitura do corpo têm teto de tempo próprio (`tempoMs`, padrão 15.000, de 1 a 60.000), mesmo se `buscar` ignorar o sinal de cancelamento ou o corpo nunca terminar, e o corpo é lido aos pedaços e cortado em 20.000 letras (vira um achado, em vez de ser lido inteiro). Valor hostil volta como frase, nunca como erro do motor. Limites conhecidos: o arquivo assinado (PGP) é lido pelo miolo sem conferir a assinatura (texto antes do bloco ou depois da assinatura é acusado, porque a assinatura não o cobre); uma resposta sem `body` com leitura em pedaços (um objeto de teste com só `text()`) é lida inteira; o endereço do `Canonical` é comparado letra por letra; a hora de verão voltando ao Brasil muda a constante de UTC-3. Não cobre: a página /seguranca, o `_headers` e o redirecionamento do Netlify, o CI agendado e o e-mail que chega.
const DIA_G112 = 86400000;
const FUSO_G112 = 3 * 3600000;
const MAX_G112 = 20000;
const ILEGIVEL_G112 = 'Não deu para ler: o arquivo security.txt precisa ser um texto de até 20.000 letras.';
const CONTATOS_G112 = ['mailto:contato.prazosfacil@gruposolufacil.com.br'];
const CAMPOS_G112 = ['Acknowledgments', 'Canonical', 'Contact', 'Encryption', 'Expires', 'Hiring', 'Policy', 'Preferred-Languages', 'CSAF'];
function origemHttpsG112(site) {
  try { const u = new URL(site); return u.protocol === 'https:' && !u.username && !u.password ? u.origin : null; } catch (e) { return null; }
}
function contatosG112(c) {
  return Array.isArray(c) && c.length >= 1 && c.length <= 10 && c.every((x) => typeof x === 'string' && /^mailto:[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(x)) ? c.map((x) => x.toLowerCase()) : CONTATOS_G112;
}
function dataExisteG112(valor) {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})Z$/.exec(valor);
  if (!m) return NaN;
  const [a, me, d, h, mi, s] = m.slice(1).map(Number), t = Date.UTC(a, me - 1, d, h, mi, s), x = new Date(t);
  return x.getUTCFullYear() === a && x.getUTCMonth() === me - 1 && h < 24 && mi < 60 && s < 60 ? t : NaN;
}
function gerarSecurityTxtG112(opcoes) {
  const erro = (m) => ({ erro: 'Não deu para gerar o security.txt: ' + m });
  try {
    if (!opcoes || typeof opcoes !== 'object') return erro('passe { site, contato, politica, agora }.');
    const { site, contato, politica, idiomas = ['pt-BR', 'en'], agora, dias = 365 } = opcoes, base = origemHttpsG112(site), aceitos = contatosG112(opcoes.contatos);
    if (!base) return erro('o site tem de ser um endereço https:// (sem usuário nem senha).');
    if (!Number.isFinite(agora) || Math.abs(agora) > 8.64e15 / 2) return erro('diga a data de hoje (agora, em milissegundos).');
    if (!Number.isInteger(dias) || dias < 1 || dias > 365) return erro('dias tem de ser um número inteiro de 1 a 365.');
    const c = typeof contato === 'string' ? (contato.startsWith('mailto:') ? contato : 'mailto:' + contato).toLowerCase() : '';
    if (!aceitos.includes(c)) return erro('o contato tem de ser um destes: ' + aceitos.join(', ') + '.');
    if (typeof politica !== 'string' || !/^\/(?!\/)[A-Za-z0-9._~\/-]{0,200}$/.test(politica)) return erro('a política tem de ser um caminho do próprio site, como /seguranca.');
    if (!Array.isArray(idiomas) || idiomas.length > 5 || !idiomas.every((i) => typeof i === 'string' && /^[a-z]{2,3}(?:-[A-Z]{2})?$/.test(i)) || !idiomas.includes('pt-BR')) return erro('idiomas tem de ser uma lista de até 5 como pt-BR e en, com pt-BR dentro.');
    const dd = new Date(agora - FUSO_G112), fim = Date.UTC(dd.getUTCFullYear(), dd.getUTCMonth(), dd.getUTCDate() + dias) + FUSO_G112, expira = new Date(fim - agora < DIA_G112 ? fim + DIA_G112 : fim);
    return { texto: ['# Achou uma falha de segurança? Escreva para o contato abaixo. Respondemos em até 5 dias úteis.', 'Contact: ' + c, 'Expires: ' + expira.toISOString().replace('.000Z', 'Z'), 'Policy: ' + base + politica, 'Preferred-Languages: ' + idiomas.join(', '), 'Canonical: ' + base + '/.well-known/security.txt', ''].join('\n') };
  } catch (e) { return erro('algum valor não pôde ser lido.'); }
}
function lerSecurityTxtG112(texto) {
  if (typeof texto !== 'string' || texto.length > MAX_G112) return null;
  const m = /-----BEGIN PGP SIGNED MESSAGE-----\r?\nHash:[^\n]*\r?\n\r?\n([\s\S]*?)-----BEGIN PGP SIGNATURE-----/.exec(texto), corpo = m ? m[1] : texto, campos = [];
  corpo.split(/\r?\n/).forEach((l, i) => {
    if (!l.trim() || l.startsWith('#')) return;
    const c = /^([A-Za-z-]+):\s*(.+?)\s*$/.exec(l);
    campos.push(c ? { nome: c[1], valor: c[2], linha: i + 1 } : { erro: true, linha: i + 1 });
  });
  return campos;
}
function conferirSecurityTxtG112(texto, opcoes) {
  try {
    const o = opcoes && typeof opcoes === 'object' ? opcoes : {}, agora = o.agora, aviso = Number.isInteger(o.aviso) && o.aviso >= 0 && o.aviso <= 365 ? o.aviso : 30, aceitos = contatosG112(o.contatos);
    if (typeof texto !== 'string' || texto.length > MAX_G112) return [ILEGIVEL_G112];
    if (!Number.isFinite(agora)) return ['Não deu para conferir: diga a data de hoje (agora, em milissegundos).'];
    const achados = [], campos = lerSecurityTxtG112(texto), assinado = /-----BEGIN PGP SIGNED MESSAGE-----/.exec(texto), fimAssinatura = texto.indexOf('-----END PGP SIGNATURE-----'), de = (n) => campos.filter((c) => c.nome && c.nome.toLowerCase() === n.toLowerCase());
    if (assinado && texto.slice(0, assinado.index).replace(/^\ufeff/, '').trim()) achados.push('há texto antes do bloco assinado (PGP): só vale o que está dentro da assinatura, e o resto engana quem lê');
    if (assinado && fimAssinatura >= 0 && texto.slice(fimAssinatura + 27).trim()) achados.push('há texto depois da assinatura (PGP): só vale o que está dentro dela');
    if (texto.charCodeAt(0) === 0xfeff) achados.push('o arquivo começa com a marca BOM: salve em UTF-8 sem BOM, senão a primeira linha não é lida');
    for (const c of campos) {
      if (c.erro) { if (!(c.linha === 1 && texto.charCodeAt(0) === 0xfeff)) achados.push('linha ' + c.linha + ': não é "Campo: valor"'); }
      else if (!CAMPOS_G112.some((n) => n.toLowerCase() === c.nome.toLowerCase())) achados.push('linha ' + c.linha + ': campo desconhecido ' + c.nome.slice(0, 40));
    }
    const contatos = de('Contact');
    if (!contatos.length && !(texto.charCodeAt(0) === 0xfeff && campos[0] && campos[0].erro)) achados.push('falta Contact');
    for (const c of contatos) if (!aceitos.includes(c.valor.toLowerCase())) achados.push('linha ' + c.linha + ': Contact tem de ser ' + aceitos.join(' ou '));
    const expira = de('Expires');
    if (expira.length !== 1) achados.push(expira.length ? 'Expires aparece mais de uma vez' : 'falta Expires');
    else {
      const v = expira[0].valor, t = dataExisteG112(v);
      if (Number.isNaN(t)) achados.push('Expires fora do formato ou data que não existe (use 2027-12-01T03:00:00Z): ' + v.slice(0, 40));
      else if (t <= agora) achados.push('security.txt venceu em ' + v + '; publique de novo');
      else if (t - agora > 365 * DIA_G112) achados.push('Expires a mais de 365 dias (' + v + '); use até 365 dias');
      else if (t - agora < aviso * DIA_G112) achados.push('security.txt vence em ' + Math.floor((t - agora) / DIA_G112) + ' dia(s); publique de novo');
    }
    for (const c of [...de('Policy'), ...de('Canonical'), ...de('Encryption'), ...de('Acknowledgments')]) if (!/^https:\/\//.test(c.valor)) achados.push('linha ' + c.linha + ': ' + c.nome + ' tem de ser https://');
    if (o.exigirPolicy && !de('Policy').length) achados.push('falta Policy (a página que diz o que pode testar e o que não pode)');   // só com { exigirPolicy: true }: Policy que aponta para página que não existe é pior que nenhuma
    const hostDe = (v) => ((/^https:\/\/([^/\s?#]+)/i.exec(v) || [])[1] || '').toLowerCase(), ref = o.site !== undefined ? hostDe(origemHttpsG112(o.site) || '') : hostDe((de('Canonical')[0] || {}).valor || '');   // texto, não URL: o <dominio-do-app> do molde também vale
    for (const c of de('Policy')) { const h = hostDe(c.valor); if (ref && h && h !== ref) achados.push('linha ' + c.linha + ': Policy é de outro site (' + h.slice(0, 60) + '); tem de ser do site ' + ref); }
    if (!de('Preferred-Languages').some((c) => /(?:^|[\s,])pt(?:-BR)?(?:[\s,]|$)/i.test(c.valor))) achados.push('falta Preferred-Languages com pt-BR');
    if (o.site !== undefined) {
      const base = origemHttpsG112(o.site);
      if (!base) achados.push('o site para conferir tem de ser um endereço https://');
      else if (!de('Canonical').some((c) => c.valor === base + '/.well-known/security.txt')) achados.push('Canonical não é ' + base + '/.well-known/security.txt');
    }
    return achados;
  } catch (e) { return [ILEGIVEL_G112]; }
}
const TEMPO_PADRAO_G112 = 15000;
function comTetoG112(promessa, ms) {
  let relogio;
  return Promise.race([promessa, new Promise((ok, no) => { relogio = setTimeout(() => no(new Error('tempo')), ms); })]).finally(() => clearTimeout(relogio));
}
async function lerCorpoG112(r) {
  if (r.body && typeof r.body.getReader === 'function') {
    const leitor = r.body.getReader(), dec = new TextDecoder('utf-8');
    let texto = '';
    for (;;) {
      const { done, value } = await leitor.read();
      if (done) return texto + dec.decode();
      texto += dec.decode(value, { stream: true });
      if (texto.length > MAX_G112) { try { await leitor.cancel(); } catch (e) { /* já fechou */ } return null; }
    }
  }
  const t = typeof r.text === 'function' ? await r.text() : '';
  return typeof t === 'string' ? t : '';
}
async function conferirNoArG112(site, opcoes) {
  try {
    const o = opcoes && typeof opcoes === 'object' ? opcoes : {}, base = origemHttpsG112(site), ms = Number.isInteger(o.tempoMs) && o.tempoMs >= 1 && o.tempoMs <= 60000 ? o.tempoMs : TEMPO_PADRAO_G112;
    if (!base) return ['o site para conferir tem de ser um endereço https://'];
    if (typeof o.buscar !== 'function') return ['Não deu para conferir o que está no ar: falta a função que busca o endereço (buscar).'];
    const url = base + '/.well-known/security.txt';
    let r;
    try { r = await comTetoG112(Promise.resolve(o.buscar(url, { redirect: 'manual', signal: typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined })), ms); } catch (e) { return [url + ' não respondeu (rede, certificado ou tempo esgotado)']; }
    if (!r || r.status !== 200) return [url + ' respondeu ' + (r && Number.isInteger(r.status) ? r.status : 'nada')];
    const tipo = String(r.headers && typeof r.headers.get === 'function' ? r.headers.get('content-type') || '' : ''), achados = [];
    if (!/^text\/plain\b/i.test(tipo)) achados.push(url + ' veio como ' + (tipo.slice(0, 60) || 'sem tipo') + '; tem de ser text/plain');
    else if (/charset\s*=\s*(?!["']?utf-8\b)/i.test(tipo)) achados.push(url + ' veio com charset que não é UTF-8 (' + tipo.slice(0, 60) + ')');
    let corpo;
    try { corpo = await comTetoG112(lerCorpoG112(r), ms); } catch (e) { if (e && e.message === 'tempo') return achados.concat([url + ' respondeu mas o corpo não chegou a tempo']); throw e; }
    if (corpo === null) return achados.concat([url + ' tem mais de 20.000 letras (o corpo foi lido só até o limite)']);
    return achados.concat(conferirSecurityTxtG112(corpo, { site: base, agora: o.agora, contatos: o.contatos }));
  } catch (e) { return ['Não deu para conferir o que está no ar.']; }
}
