// Linha de lista com o mesmo desenho em todo o app (design 66). O arquivo de regras traz o HTML de uma linha com a foto fixa e o CSS; aqui entra a montagem, para toda lista sair igual: foto (ou, sem foto, as iniciais
// no mesmo lugar), nome em destaque, detalhe cinza, e à direita o valor, a data ou a situação (sempre com a palavra, a cor só ajuda). O texto entra por `textContent` (nome com `<img onerror>` é só texto); o `href` só
// pode ser do próprio app (`/caminho`, `#/rota` ou `https://` da mesma origem da página, sem espaço, controle, barra invertida nem usuário e senha no endereço) e a foto só `/caminho`, `https://` da mesma origem, `blob:` da página ou imagem `data:` (o resto fica sem foto, com as iniciais; foto de outro site
// carregava sozinha e entregava o acesso à imagem); a linha toda é o link e nunca leva botão dentro. O texto passa pela
// lista de invisíveis (o `U+202E` virava o nome ao contrário), e um nome só de invisível mostra `?` nas iniciais; o valor e a data (a direita só com número) levam a classe `valor`, que não deixa a quebra de linha partir o número. Diferenças no CSS (e o nome da classe, `linha-lista`, porque `.linha` é de outra peça do app): design-66.css.
const INVISIVEL_66 = /[\u0000-\u001F\u007F-\u009F\u00AD\u034F\u0600-\u0605\u061C\u06DD\u070F\u115F\u1160\u17B4\u17B5\u180B-\u180F\u200B-\u200F\u2028\u2029\u202A-\u202E\u2060-\u206F\u2800\u3164\uFE00-\uFE0F\uFEFF\uFFA0\uFFF9-\uFFFC\u{E0000}-\u{E007F}\u{E0100}-\u{E01EF}\u{1D173}-\u{1D17A}]/gu;
const textoDaLinha = (t) => String(t ?? '').normalize('NFC').replace(/[\s\u0085]+/g, ' ').replace(INVISIVEL_66, '').trim();
const noApp = (s, origem) => { if (/[\x00-\x20\x7f-\x9f\\]/.test(s)) return false; if (/^\/(?![\/\\])/.test(s)) return true; try { const u = new URL(s); return u.protocol === 'https:' && u.origin === origem && !u.username && !u.password; } catch { return false; } };
const hrefDaLinha = (h, origem = globalThis.location?.origin) => { const s = String(h ?? ''); return /^#\//.test(s) && !/[\x00-\x20\x7f-\x9f\\]/.test(s) || noApp(s, origem) ? s : '#/'; };
const fotoDaLinha = (f, origem = globalThis.location?.origin) => { const s = String(f ?? ''); return noApp(s, origem) || (!!origem && s.startsWith('blob:' + origem + '/') && !/[\x00-\x20\x7f-\x9f\\]/.test(s)) || /^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+\/=]+$/.test(s) ? s : ''; };
const EH_VALOR = /^(?:R\$)?[^\p{L}]*\d[^\p{L}]*$/u;   // valor ou data ("R$ 1.234,56", "12/12/2026"): não se parte; texto de situação quebra
const iniciaisDe = (nome) => { const p = textoDaLinha(nome).split(/\s+/).filter((x) => /[\p{L}\p{N}]/u.test(x)); if (!p.length) return '?'; const letra = (x) => Array.from(x.replace(/^[^\p{L}\p{N}]+/u, ''))[0].toLocaleUpperCase('pt-BR'); return p.length === 1 ? letra(p[0]) : letra(p[0]) + letra(p[p.length - 1]); };
// dados: { href, nome, detalhe, direita, foto, situacao: { texto, tom: 'ok' | 'atencao' | 'erro' } }. Um dos dois, `direita` ou `situacao`.
function linhaDeLista(dados, doc = document) {
  const el = (tag, classe, texto) => { const e = doc.createElement(tag); if (classe) e.className = classe; if (texto != null) e.textContent = texto; return e; };
  const a = el('a', 'linha-lista'); a.href = hrefDaLinha(dados.href);
  const foto = fotoDaLinha(dados.foto);
  if (foto) { const img = doc.createElement('img'); img.alt = ''; img.width = 40; img.height = 40; img.src = foto; a.append(img); }
  else { const av = el('span', 'avatar', iniciaisDe(dados.nome)); av.setAttribute('aria-hidden', 'true'); a.append(av); }
  const meio = el('span', 'meio'); meio.append(el('span', 'nome', textoDaLinha(dados.nome)), el('span', 'detalhe', textoDaLinha(dados.detalhe))); a.append(meio);
  const dir = el('span', 'direita');
  if (dados.situacao && textoDaLinha(dados.situacao.texto)) dir.append(el('span', 'situacao ' + (['ok', 'atencao', 'erro'].includes(dados.situacao.tom) ? dados.situacao.tom : 'atencao'), textoDaLinha(dados.situacao.texto)));
  else { dir.textContent = textoDaLinha(dados.direita); if (EH_VALOR.test(dir.textContent)) dir.classList.add('valor'); }
  a.append(dir);
  return a;
}
