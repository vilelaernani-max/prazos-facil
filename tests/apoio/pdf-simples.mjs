// Lê o texto de um PDF para os testes de "saídas iguais" (docs/REGRAS-NO-MOLDE.md, "Saídas iguais").
// 1) Se `pdftotext` (poppler) existe na máquina, ele é o leitor: é um programa de verdade, que não sabe como o nosso PDF foi escrito.
// 2) Se não existe (o CI do molde não tem), vale o leitor próprio abaixo, que só entende o PDF do molde: escrito à mão, sem compressão, uma operação `BT /F1 <corpo> Tf <x> <y> Td (<texto>) Tj ET` por texto.
// Nunca pula em silêncio: PDF que nenhum dos dois entende FALHA com a mensagem que diz o que fazer.
// COMO O HERDEIRO TROCA O EXTRATOR: o app com PDF de outro gerador (jsPDF, pdf-lib, fluxos comprimidos) instala o `pdftotext` no CI (`apt-get install poppler-utils`) ou troca `lerComLeitorProprio` por uma
// função que devolve o mesmo formato { paginas: [{ largura, altura, itens: [{ x, y, corpo, texto }] }] } (por exemplo, com pdf.js). O resto dos testes só usa `textoDoPdf` e `itensDoPdf`.
import { spawnSync } from "node:child_process";
import { mkdtempSync, writeFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export function temPdftotext() { return spawnSync("pdftotext", ["-v"], { encoding: "utf8" }).error === undefined; }

function desescapar(s) {
  return s.replace(/\\([nrtbf()\\]|[0-7]{1,3})/g, (_, c) => (/^[0-7]/.test(c) ? String.fromCharCode(parseInt(c, 8)) : { n: "\n", r: "\r", t: "\t", b: "\b", f: "\f" }[c] ?? c));
}

// Leitor próprio: só o PDF do molde. Devolve { paginas: [{ largura, altura, itens: [{ x, y, corpo, texto }] }] }.
export function lerComLeitorProprio(bytes) {
  const x = new TextDecoder("windows-1252").decode(bytes);   // o PDF é WinAnsi: 0x80 a 0x9F são € “ ” ™ …
  if (!x.startsWith("%PDF-") || /\/Filter\b/.test(x)) throw new Error("PDF que o leitor próprio do molde não entende (comprimido ou de outro gerador): instale o pdftotext no CI ou troque o extrator (tests/apoio/pdf-simples.mjs)");
  const paginas = [];
  for (const m of x.matchAll(/\/Type \/Page \/Parent 2 0 R \/MediaBox \[0 0 (\d+) (\d+)\] \/Contents (\d+) 0 R/g)) {
    const conteudo = new RegExp("\\n" + m[3] + " 0 obj\\n<< /Length (\\d+) >>\\nstream\\n").exec(x);
    if (!conteudo) throw new Error("conteúdo da página " + m[3] + " não encontrado");
    const corpo = x.slice(conteudo.index + conteudo[0].length, conteudo.index + conteudo[0].length + +conteudo[1]);
    const itens = [...corpo.matchAll(/BT \/F1 ([\d.]+) Tf ([\d.-]+) ([\d.-]+) Td \(((?:\\.|[^\\)])*)\) Tj ET/g)].map((t) => ({ corpo: +t[1], x: +t[2], y: +t[3], texto: desescapar(t[4]) }));
    const operadores = corpo.replace(/\((?:\\.|[^\\)])*\)/g, "()");   // sem o texto entre parênteses: só os operadores
    if ((operadores.match(/\bBT\b/g) || []).length !== itens.length) throw new Error("texto em operador que o leitor próprio não lê (TJ, ' ou \"): não devolvo texto parcial; instale o pdftotext no CI ou troque o extrator");   // todo bloco BT tem de ser um Tj que o regex acima leu
    paginas.push({ largura: +m[1], altura: +m[2], itens });
  }
  if (!paginas.length) throw new Error("nenhuma página no PDF");
  const objetos = x.replace(/stream\n[\s\S]*?\nendstream/g, ""), contagem = /\/Type \/Pages \/Kids \[[^\]]*\] \/Count (\d+)/.exec(objetos);
  if (!contagem || +contagem[1] !== paginas.length || (objetos.match(/\/Type \/Page\b(?!s)/g) || []).length !== paginas.length) throw new Error("o PDF diz ter " + (contagem ? contagem[1] : "?") + " páginas e o leitor próprio achou " + paginas.length + ": não devolvo texto parcial");
  return { paginas };
}

// Texto do PDF, uma linha por linha da página.
export function textoDoPdf(bytes) {
  if (temPdftotext()) {
    const dir = mkdtempSync(path.join(os.tmpdir(), "pdf-"));
    try {
      writeFileSync(path.join(dir, "a.pdf"), bytes);
      const r = spawnSync("pdftotext", ["-layout", "-enc", "UTF-8", path.join(dir, "a.pdf"), "-"], { encoding: "utf8" });
      if (r.status !== 0) throw new Error("pdftotext falhou: " + r.stderr);
      return r.stdout;
    } finally { rmSync(dir, { recursive: true, force: true }); }
  }
  return lerComLeitorProprio(bytes).paginas.map((p) => p.itens.map((i) => i.texto).join("\n")).join("\n");
}

// Posição de cada texto (para medir margem), sempre pelo leitor próprio.
export const itensDoPdf = (bytes) => lerComLeitorProprio(bytes);
