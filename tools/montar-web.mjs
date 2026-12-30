// Monta a pasta dist-app/ com só o que o app usa, para a casca do Android (Capacitor). A lista vem do sw.js: o CASCO (o que a instalação baixa)
// mais as peças TARDIO (plano, agenda, dossiê, ajuda...), que a página pede depois e no Android precisam estar dentro do pacote (não há rede para buscá-las).
// Uso: node tools/montar-web.mjs [destino]  (Android: dist-app/)  ou  node tools/montar-web.mjs --web [destino]  (site na web: dist-web/, com a página de volta do Drive, os cabeçalhos e o security.txt).
// O que vai para o ar é SEMPRE a pasta montada, nunca a raiz do repositório (a raiz traz docs, testes, ferramentas e os ganchos de teste do plano).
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
  const inicios = (texto.match(/@so-teste-inicio/g) || []).length, fins = (texto.match(/@so-teste-fim/g) || []).length;
  if (inicios !== 1 || fins !== 1) throw new Error("src/plano.js: esperava 1 par(es) de marcas @so-teste-inicio/@so-teste-fim, achei " + inicios + " e " + fins);
  const re = /[ \t]*\/\* @so-teste-inicio[^\n]*\*\/\r?\n([\s\S]*?)[ \t]*\/\* @so-teste-fim \*\/\r?\n?/g;
  const saida = texto.replace(re, (todo, miolo) => {
    // dentro das marcas só pode haver os ganchos (X.usarLoja / X.usarAmbiente); o resto é código de produção e nunca sai do pacote
    if (!/^(\s*X\.usar(Loja|Ambiente) = function[^\n]*\n)+\s*$/.test(miolo)) throw new Error("src/plano.js: há código de produção entre as marcas @so-teste");
    return "";
  });
  // Fora das marcas o nome do gancho só pode aparecer em linha de comentário: nem "||=", nem método de objeto, nem "usar"+"Loja" passam (achado 31 da Muse).
  const codigo = saida.split("\n").filter((l) => !/^\s*(\/\/|\/?\*)/.test(l)).join("\n");
  if (/usar\s*(Loja|Ambiente)|["'`]usar["'`]|["'`](Loja|Ambiente)["'`]/.test(codigo)) throw new Error("src/plano.js: sobrou gancho de teste no pacote");
  return saida;
}

// security.txt do pacote web: sem a linha Canonical enquanto o domínio do app não existe (o arquivo do repositório traz um endereço de exemplo).
export function securityDoPacote(texto) {
  const saida = texto.split("\n").filter((l) => !/^Canonical:/i.test(l)).join("\n");
  if (/\.example\b|<[^>]*>/.test(saida)) throw new Error(".well-known/security.txt: sobrou domínio de exemplo ou <...> no pacote");
  return saida;
}

// Os textos jurídicos do pacote seguem RASCUNHO, mas sem as notas ao advogado ("[Advogado: ...]" e a seção "Perguntas para o advogado"): isso é trabalho nosso, não do cliente (achado 10 da Muse).
export function juridicoDoPacote(html) {
  const saida = html
    .replace(/<section[^>]*aria-labelledby="t-adv"[\s\S]*?<\/section>\s*/g, "")
    .replace(/[ \t]*\[Advogado:[^\]]*\]/g, "")
    .replace(/<(p|li)>\s*<\/\1>\s*/g, "");
  if (/\[Advogado|Perguntas para o advogado|t-adv/.test(saida)) throw new Error("texto jurídico: sobrou nota ao advogado no pacote");
  if (!/RASCUNHO/.test(saida)) throw new Error("texto jurídico: o pacote precisa seguir marcado como RASCUNHO");
  return saida;
}

export function montar(destino = join(RAIZ, "dist-app"), raiz = RAIZ, web = false) {
  const licencas = readdirSync(join(raiz, "licencas")).map((f) => "licencas/" + f);
  const extras = web ? ["drive-retorno.html", "drive-retorno.js", "_headers", ".well-known/security.txt"] : [];
  const arquivos = [...new Set([...listaDo("CASCO", raiz), ...listaDo("TARDIO", raiz), "sw.js", ...licencas, ...extras])];
  rmSync(destino, { recursive: true, force: true });
  for (const f of arquivos) {
    mkdirSync(dirname(join(destino, f)), { recursive: true });
    if (f === "src/plano.js") writeFileSync(join(destino, f), semGanchosDeTeste(readFileSync(join(raiz, f), "utf8")));
    else if (/^docs\/juridico\/.*\.html$/.test(f)) writeFileSync(join(destino, f), juridicoDoPacote(readFileSync(join(raiz, f), "utf8")));
    else if (f === ".well-known/security.txt") writeFileSync(join(destino, f), securityDoPacote(readFileSync(join(raiz, f), "utf8")));
    else copyFileSync(join(raiz, f), join(destino, f));
  }
  return arquivos;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), web = args.includes("--web"), dest = args.find((a) => a !== "--web");
  console.log((web ? "dist-web: " : "dist-app: ") + montar(dest ? resolve(dest) : join(RAIZ, web ? "dist-web" : "dist-app"), RAIZ, web).length + " arquivos");
}
