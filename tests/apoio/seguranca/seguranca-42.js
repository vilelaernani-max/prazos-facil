// Planilha que o app exporta nunca leva fórmula escondida (segurança 42). Diferenças para o código do arquivo de regras: (1) data, verdadeiro/falso, lista e objeto saíam como "Thu Jan 01 1970 00:00:00 GMT...", "true" e
// "[object Object]" (e o número `NaN` ou infinito como texto): agora a data sai como dia/mês/ano de hora local, o booleano como Sim/Não, e o que não é texto nem número vira vazio em vez de lixo na planilha do dono;
// (2) espaço, espaço invisível ou BOM na frente do `=` não passava: alguns programas tiram o espaço da frente e rodam a fórmula, então a conferência olha o primeiro caractere de verdade (não conferido
// no Excel nem no Planilhas: aqui só existe o teste em texto); (3) o caminho do .xlsx feito no servidor (`celulaXlsx`) e o da importação (`celulaImportada`) não existiam, e a regra os pede: no .xlsx a célula vai como texto
// em linha (`t="inlineStr"`), com os caracteres que o XML não aceita já tirados (um nome com U+0000 estragava o arquivo inteiro); na importação o valor entra sempre como texto, nunca como fórmula, e na exportação seguinte
// ganha o apóstrofo de novo (no .xlsx o texto em linha já é texto: não leva apóstrofo). O uso do final do arquivo (a linha com `clientes`) é só o exemplo e não faz parte da peça.
const GATILHO = /^[=+\-@\t\r]/;
const INVISIVEIS_NA_FRENTE = /^[\s\u200B-\u200F\u2060\uFEFF\u00AD]+/;
const dois = (n) => String(n).padStart(2, '0');
const textoDaData = (d) => `${dois(d.getDate())}/${dois(d.getMonth() + 1)}/${d.getFullYear()}`;
function ehFormula(s) { return GATILHO.test(s) || GATILHO.test(s.replace(INVISIVEIS_NA_FRENTE, '')); }
// Tudo que sai numa célula de texto passa por aqui: igual, mais, menos, arroba, tabulação ou retorno na frente ganha um apóstrofo e vira texto comum.
function textoSeguro(v) {
  let s = v instanceof Date ? (Number.isNaN(v.getTime()) ? '' : textoDaData(v)) : typeof v === 'boolean' ? (v ? 'Sim' : 'Não') : (typeof v === 'string' ? v : '');
  return ehFormula(s) ? "'" + s : s;
}
function celula(v) {
  if (v == null) return '';
  if (typeof v === 'number') return Number.isFinite(v) ? String(v).replace('.', ',') : '';
  return '"' + textoSeguro(v).replace(/"/g, '""') + '"';
}

function gerarCsv(cabecalho, linhas) {
  const corpo = [cabecalho, ...linhas]
    .map(l => l.map(celula).join(';'))        // ponto e vírgula: Excel em português
    .join('\r\n');
  return '\uFEFF' + corpo;                    // BOM: acentos certos no Excel
}

// .xlsx feito no servidor: a célula de texto vai como texto em linha, nunca como fórmula (`<f>`), e sem os caracteres que o XML não aceita.
const XML_PROIBIDO = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g;
const escapeXml = (s) => s.replace(XML_PROIBIDO, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
function celulaXlsx(ref, v) {
  if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${ref}"><v>${v}</v></c>`;
  const s = v == null ? '' : typeof v === 'string' ? v : textoSeguro(v);
  return `<c r="${ref}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(s)}</t></is></c>`;
}
// Importação: o que chega é texto, mesmo que comece com igual; nada aqui avalia nem executa. `c` pode ser o valor ou, de uma leitura de .xlsx, { f: '...', v: '...' } (a fórmula é descartada e fica o valor).
function celulaImportada(c) { const v = c && typeof c === 'object' && !(c instanceof Date) ? c.v : c; return v == null ? '' : v instanceof Date ? textoDaData(v) : String(v); }
