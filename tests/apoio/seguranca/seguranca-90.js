// Link digitado só vira link se for https (segurança 90). Diferenças para o código do arquivo de regras: (1) a tela conferia com `new URL`, e o navegador tira tab e quebra de linha de dentro do endereço, aceita
// domínio com ponto no fim, com ponto duplo ou com hífen na ponta, domínio acentuado (vira punycode), barra invertida (vira `/`) e porta fora da faixa, enquanto o banco recusa tudo isso: o link aparecia na tela
// e não gravava (ou o contrário). Agora a tela usa a MESMA expressão do banco (`link_ok`), com o mesmo limite de 500 letras, e o `href` é o texto conferido, nunca o que o `URL` reescreve;
// (2) o banco só excluía `[:space:]` e `[:cntrl:]`, que não pegam o espaço duro, o espaço de largura zero, as marcas de direção e outros invisíveis: `https://exemplo.com/a<NBSP>b` passava e a tela mostrava dois
// endereços diferentes; a lista de invisíveis (`INVISIVEIS_LINK`, abaixo, mais os espaços Unicode) está nos dois lados, escrita como \uXXXX (nenhum invisível literal no arquivo); (3) `texto.trim()` rodava dentro da conferência: o banco recebia o texto com espaço e recusava
// o que a tela aceitava; agora `prepararLink` apara as bordas ANTES de gravar e `linkSeguro` não apara nada; (4) valor que não é texto (número, objeto, `null`) não quebra mais a tela; (5) a expressão do navegador não leva a opção de maiúsculas e minúsculas: com `i` e `u` juntos o JavaScript aceita o K do Kelvin (U+212A) e o s longo (U+017F) onde está `[a-z]`; as duas caixas estão escritas (`[a-zA-Z0-9]`); (6) o texto do link na tela é só
// o domínio, por `textContent`, e o link abre em outra aba com `rel="noopener noreferrer"`; (7) host só de números ("https://1.1") não é endereço: ou são os quatro números de um IPv4 (0 a 255, sem zero à esquerda) ou o último pedaço do domínio começa por letra; (8) porta só até 65535;
// (9) pedaço de domínio com `--` na 3ª e 4ª letras (`xn--`, punycode) é recusado: a regra já recusa domínio acentuado, e um `xn--a.com` inválido não vira link. Os dois lados (tela e `link_ok` do banco, no .sql desta nota) têm de dar a mesma resposta para o mesmo texto.
const INVISIVEIS_LINK = '\\u0000-\\u0020\\u007f-\\u00a0\\u00ad\\u034f\\u0600-\\u0605\\u061c\\u06dd\\u070f\\u115f\\u1160\\u1680\\u17b4\\u17b5\\u180b-\\u180f\\u2000-\\u206f\\u2800\\u3000\\u3164\\ufe00-\\ufe0f\\ufeff\\uffa0\\ufff9-\\ufffc\\u{e0000}-\\u{e007f}\\u{e0100}-\\u{e01ef}';
const ROTULO = '(?![a-zA-Z0-9]{2}--)[a-zA-Z0-9]([a-zA-Z0-9-]*[a-zA-Z0-9])?';
const ULTIMO = '(?![a-zA-Z0-9]{2}--)[a-zA-Z]([a-zA-Z0-9-]*[a-zA-Z0-9])?';
const OCTETO = '(25[0-5]|2[0-4][0-9]|1[0-9]{2}|[1-9]?[0-9])';
const PORTA = '(:([0-9]{1,4}|[1-5][0-9]{4}|6[0-4][0-9]{3}|65[0-4][0-9]{2}|655[0-2][0-9]|6553[0-5]))?';
const LINK = new RegExp('^[Hh][Tt][Tt][Pp][Ss]://((?:' + OCTETO + '\\.){3}' + OCTETO + '|(?:' + ROTULO + '\\.)+' + ULTIMO + ')' + PORTA + '([/?#][^' + INVISIVEIS_LINK + '<>"\'\\\\`]*)?$', 'u');

// Aparar só as bordas (espaço comum, espaço duro e invisível das pontas); vale para o que vai para o banco e para a tela.
function prepararLink(texto) { return typeof texto === 'string' ? texto.replace(new RegExp('^[' + INVISIVEIS_LINK + ']+|[' + INVISIVEIS_LINK + ']+$', 'gu'), '') : ''; }

// Devolve o endereço conferido (o mesmo texto) ou null. Mesma conta do `link_ok` do banco.
function linkSeguro(texto) {
  if (typeof texto !== 'string' || texto.length > 500) return null;
  return LINK.test(texto) ? texto : null;
}

function mostrarLink(el, texto) {
  const href = linkSeguro(texto);
  el.textContent = '';
  if (!href) { el.textContent = typeof texto === 'string' ? texto : ''; return; }     // nunca HTML montado como texto
  const a = el.ownerDocument.createElement('a');
  a.href = href;
  a.textContent = LINK.exec(href)[1].toLowerCase();
  a.target = '_blank';
  a.rel = 'noopener noreferrer';                            // a página aberta não mexe na do app
  el.append(a);
}
