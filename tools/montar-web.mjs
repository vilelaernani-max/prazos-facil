// Monta a pasta dist-app/ com só o que o app usa, para a casca do Android (Capacitor). A lista vem do sw.js: o CASCO (o que a instalação baixa)
// mais as peças TARDIO (plano, agenda, dossiê, ajuda...), que a página pede depois e no Android precisam estar dentro do pacote (não há rede para buscá-las).
// Uso: node tools/montar-web.mjs [destino]
import { readFileSync, writeFileSync, mkdirSync, copyFileSync, rmSync, readdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export function listaDo(nome, raiz = RAIZ) {
  const sw = readFileSync(join(raiz, "sw.js"), "utf8");
  const m = new RegExp("const " + nome + " = (\\[[^\\]]*\\]);").exec(sw);
  if (!m) throw new Error(nome + " não encontrado no sw.js");
  const lista = JSON.parse(m[1]).filter((f) => f !== "./");
  for (const f of lista) {
    if (typeof f !== "string" || f.startsWith("/") || f.includes("\\") || f.split("/").includes("..")) throw new Error(nome + " tem caminho fora da pasta do app: " + f);
  }
  return lista;
}

// Os ganchos de teste do plano (Plano.usarLoja e Plano.usarAmbiente, que trocam a loja da Play por uma falsa) existem só no código-fonte,
// para os testes. O pacote nunca os leva (auditoria 30/12/2026, B01 do portão). Sem as marcas, a montagem falha em vez de empacotar o gancho.
export function semGanchosDeTeste(texto) {
  const re = /[ \t]*\/\* @so-teste-inicio[^\n]*\*\/[\s\S]*?\/\* @so-teste-fim \*\/\n?/;
  if (!re.test(texto)) throw new Error("src/plano.js: marcas @so-teste-inicio/@so-teste-fim não encontradas");
  const saida = texto.replace(re, "");
  if (/usar(Loja|Ambiente)\s*=/.test(saida)) throw new Error("src/plano.js: sobrou gancho de teste no pacote");
  return saida;
}

export function montar(destino = join(RAIZ, "dist-app"), raiz = RAIZ) {
  const licencas = readdirSync(join(raiz, "licencas")).map((f) => "licencas/" + f);
  const arquivos = [...new Set([...listaDo("CASCO", raiz), ...listaDo("TARDIO", raiz), "sw.js", ...licencas])];
  rmSync(destino, { recursive: true, force: true });
  for (const f of arquivos) {
    mkdirSync(dirname(join(destino, f)), { recursive: true });
    if (f === "src/plano.js") writeFileSync(join(destino, f), semGanchosDeTeste(readFileSync(join(raiz, f), "utf8")));
    else copyFileSync(join(raiz, f), join(destino, f));
  }
  return arquivos;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  console.log("dist-app: " + montar(process.argv[2] ? resolve(process.argv[2]) : undefined).length + " arquivos");
}
