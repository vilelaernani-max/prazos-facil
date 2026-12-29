// Prepara o projeto Android gerado por `npx cap add android` (T-8). O workflow android.yml usa este script.
// Funções puras (texto entra, texto sai) para o teste rodar no Node sem Android; a linha de comando só lê e grava arquivos.
//
// Uso (na raiz do repositório, dentro do workflow):
//   node tools/preparar-android.mjs plugins             põe o Capacitor e o plugin de compras no package.json DA CÓPIA do workflow
//   node tools/preparar-android.mjs aplicar teste|producao   troca ícone, versão, permissões e assinatura em android/ e copia a peça de compras
//
// Nada daqui guarda senha: a assinatura lê as quatro variáveis de ambiente no momento do Gradle. Portado do Translado Fácil (LEVA-FACIL), sem App Link, aviso nem Drive.
import { readFileSync, writeFileSync, existsSync, copyFileSync, rmSync, readdirSync, mkdirSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), "..");

// Versões exatas. Capacitor 8 (e não o 6 que a tarefa citava): a Play exige API 36 desde 31/08/2026 e o Capacitor 8 é o que gera compileSdk e targetSdk 36; é o mesmo do Translado e do Prestação.
export const BASE = { "@capacitor/cli": "8.7.1", "@capacitor/core": "8.7.1", "@capacitor/android": "8.7.1" };
export const PLUGIN_COMPRAS = "capacitor-plugin-cdv-purchase";
export const PLUGINS = { [PLUGIN_COMPRAS]: "13.20.0" };   // MIT; aprovado pelo Ernani em 15/12/2026 para os apps da família. Só src/plano.js fala com ele
// Plugins oficiais de arquivo (MIT), aprovados pelo Ernani em 29/12/2026 ("Só salvar e compartilhar"); só src/arquivo-nativo.js fala com eles. O login do Google NÃO entra.
export const PLUGINS_ARQUIVO = { "@capacitor/filesystem": "8.1.7", "@capacitor/share": "8.0.4" };
export const BILLING_MIN = 8;   // biblioteca de faturamento da Play: a Play exige 8 ou mais
export const SDK_ALVO = 36;
export const MIN_SDK = 24;

const MARCA_BILLING = "<!-- prazos-facil: permissao de assinatura (Google Play Billing) -->";
const MARCA_ASSINATURA = "// prazos-facil: assinatura de producao (le so variaveis de ambiente)";

// "0.12.0" -> 1200 (maior*10000 + menor*100 + correção). Recusa o que não for MAIOR.MENOR.CORREÇÃO ou passar de 99 nas duas últimas partes.
export function codigoDaVersao(versao) {
  const m = /^(0|[1-9][0-9]{0,2})\.(0|[1-9][0-9]?)\.(0|[1-9][0-9]?)$/.exec(String(versao));
  if (!m) throw new Error("versão fora do formato MAIOR.MENOR.CORREÇÃO (partes menor e correção até 99): " + versao);
  return Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]);
}
function exigirModo(modo) { if (modo !== "teste" && modo !== "producao") throw new Error('modo deve ser "teste" ou "producao"'); }

// Soma o Capacitor e o plugin ao package.json DA CÓPIA DO WORKFLOW (`npx cap add` só liga ao Android o que está no package.json). O do repositório nunca leva isto.
export function comPlugins(textoPackage) {
  const p = JSON.parse(textoPackage);
  p.dependencies = Object.assign({}, p.dependencies, BASE, PLUGINS, PLUGINS_ARQUIVO);
  return JSON.stringify(p, null, 2) + "\n";
}

// Comentário de Java e de Gradle trocado por espaços (strings ficam; tamanho e quebras não mudam): o que só aparece em comentário não conta.
function mascarar(texto) {
  return String(texto).replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, (m) => (m[0] === "/" ? m.replace(/[^\n]/g, " ") : m));
}

// ---------- sem backup do Android ----------
// O app tem a própria exportação e a própria restauração: o Android não leva dado do app para o Google Drive nem para outro aparelho por conta própria.
const DOMINIOS_EXTRACAO = ["root", "file", "database", "sharedpref", "external"];
export function regrasExtracao() {
  const exclui = DOMINIOS_EXTRACAO.map((d) => '        <exclude domain="' + d + '" path="." />').join("\n");
  return '<?xml version="1.0" encoding="utf-8"?>\n<data-extraction-rules>\n    <cloud-backup>\n' + exclui + '\n    </cloud-backup>\n    <device-transfer>\n' + exclui + '\n    </device-transfer>\n</data-extraction-rules>\n';
}
function definirAtributo(tag, nome, valor) {
  const re = new RegExp("(\\s)android:" + nome + '="[^"]*"');
  if (re.test(tag)) return tag.replace(re, "$1android:" + nome + '="' + valor + '"');
  return tag.replace(/<application\b/, '<application\n        android:' + nome + '="' + valor + '"');
}
function semBackupDoAndroid(xml) {
  return xml.replace(/<application\b[^>]*>/, (tag) => {
    let t = definirAtributo(tag, "allowBackup", "false");
    t = definirAtributo(t, "fullBackupContent", "false");
    return definirAtributo(t, "dataExtractionRules", "@xml/regras_extracao");
  });
}

// ---------- AndroidManifest.xml ----------
export function aplicarManifest(xml) {
  let saida = String(xml);
  if (!/<\/manifest>/.test(saida) || !/<\/activity>/.test(saida)) throw new Error("AndroidManifest.xml inesperado: sem <activity> ou <manifest>");
  if (!/<application\b/.test(saida)) throw new Error("AndroidManifest.xml inesperado: sem <application>");
  saida = semBackupDoAndroid(saida);
  // A assinatura pela Google Play pede com.android.vending.BILLING (o plugin também a declara; aqui ela fica explícita e uma vez só).
  if (!saida.includes(MARCA_BILLING)) saida = saida.replace(/<\/manifest>/, "    " + MARCA_BILLING + '\n    <uses-permission android:name="com.android.vending.BILLING" />\n</manifest>');
  return saida;
}

// ---------- app/build.gradle ----------
export function aplicarGradle(gradle, { versao, modo }) {
  exigirModo(modo);
  const codigo = codigoDaVersao(versao);
  let saida = String(gradle);
  const nome = modo === "teste" ? versao + "-teste" : versao;
  if (!/versionCode\s+\d+/.test(saida) || !/versionName\s+"[^"]*"/.test(saida)) throw new Error("build.gradle inesperado: sem versionCode ou versionName");
  saida = saida.replace(/versionCode\s+\d+/, "versionCode " + codigo).replace(/versionName\s+"[^"]*"/, 'versionName "' + nome + '"');
  if (modo === "producao" && !saida.includes(MARCA_ASSINATURA)) {
    const assinatura =
      "    " + MARCA_ASSINATURA + "\n" +
      "    signingConfigs {\n" +
      "        release {\n" +
      '            storeFile file(System.getenv("ANDROID_KEYSTORE_ARQUIVO"))\n' +
      '            storePassword System.getenv("ANDROID_KEYSTORE_SENHA")\n' +
      '            keyAlias System.getenv("ANDROID_CHAVE_ALIAS")\n' +
      '            keyPassword System.getenv("ANDROID_CHAVE_SENHA")\n' +
      "        }\n" +
      "    }\n";
    if (!/\n\s*buildTypes\s*\{/.test(saida) || !/\n\s*release\s*\{/.test(saida)) throw new Error("build.gradle inesperado: sem buildTypes release");
    saida = saida.replace(/(\n)(\s*)buildTypes\s*\{/, "$1" + assinatura + "$2buildTypes {");
    saida = saida.replace(/(buildTypes\s*\{\s*release\s*\{)/, "$1\n            signingConfig signingConfigs.release");
  }
  return saida;
}

// ---------- variables.gradle: API 36 ----------
export function aplicarVariaveis(texto) {
  let saida = String(texto);
  const chave = (nome) => new RegExp("(\\b" + nome + "\\s*=\\s*)(\\d+)");
  for (const nome of ["compileSdkVersion", "targetSdkVersion", "minSdkVersion"]) {
    if (!chave(nome).test(mascarar(saida))) throw new Error("variables.gradle inesperado: sem " + nome);
  }
  if (Number(chave("minSdkVersion").exec(mascarar(saida))[2]) < MIN_SDK) throw new Error("variables.gradle: minSdk abaixo de " + MIN_SDK);
  for (const nome of ["compileSdkVersion", "targetSdkVersion"]) {
    const m = chave(nome).exec(mascarar(saida));
    saida = saida.slice(0, m.index) + m[1] + SDK_ALVO + saida.slice(m.index + m[0].length);
  }
  return saida;
}

// ---------- a peça de compras ----------
// Maior versão da biblioteca de faturamento (com.android.billingclient:billing) que o build.gradle do plugin declara; 0 se não achar.
export function versaoBilling(gradle) {
  const m = /com\.android\.billingclient:billing(?:-ktx)?:(\d+)\.\d+\.\d+/.exec(mascarar(gradle));
  return m ? Number(m[1]) : 0;
}
// Copia a peça (www/store.js do plugin) para peca/cdv-purchase.js no pacote do app (script comum; o app não tem build) e confere a biblioteca de faturamento 8 ou mais.
export function instalarPecaDeCompras(raiz = RAIZ, destino = join(raiz, "dist-app")) {
  const pasta = join(raiz, "node_modules", PLUGIN_COMPRAS);
  const loja = join(pasta, "www/store.js"), gradle = join(pasta, "android/build.gradle");
  if (!existsSync(loja) || !existsSync(gradle)) throw new Error(PLUGIN_COMPRAS + " não está em node_modules (o `npm install` dos plugins rodou antes?)");
  const v = versaoBilling(readFileSync(gradle, "utf8"));
  if (v < BILLING_MIN) throw new Error("a biblioteca de faturamento do plugin de compras é a " + (v || "desconhecida") + "; a Play exige " + BILLING_MIN + " ou mais");
  mkdirSync(join(destino, "peca"), { recursive: true });
  copyFileSync(loja, join(destino, "peca/cdv-purchase.js"));
  return { billing: v };
}

// Ícone do app no lugar do ícone padrão do Capacitor: o do molde (marca própria só com o sim do Ernani).
export function trocarIcones(androidDir, raiz = RAIZ) {
  const res = join(androidDir, "app/src/main/res");
  const origem = join(raiz, "icones/icone-192.png");
  if (!existsSync(origem)) throw new Error("icones/icone-192.png não existe");
  for (const d of readdirSync(res).filter((n) => /^mipmap-(m|h|xh|xxh|xxxh)dpi$/.test(n))) {
    copyFileSync(origem, join(res, d, "ic_launcher.png"));
    copyFileSync(origem, join(res, d, "ic_launcher_round.png"));
    rmSync(join(res, d, "ic_launcher_foreground.png"), { force: true });
  }
  rmSync(join(res, "mipmap-anydpi-v26"), { recursive: true, force: true });
}

export function aplicarTudo({ modo, raiz = RAIZ, androidDir = join(raiz, "android") }) {
  exigirModo(modo);
  const versao = JSON.parse(readFileSync(join(raiz, "package.json"), "utf8")).version;
  const manifesto = join(androidDir, "app/src/main/AndroidManifest.xml");
  const gradle = join(androidDir, "app/build.gradle");
  writeFileSync(manifesto, aplicarManifest(readFileSync(manifesto, "utf8")));
  writeFileSync(gradle, aplicarGradle(readFileSync(gradle, "utf8"), { versao, modo }));
  trocarIcones(androidDir, raiz);
  const variaveis = join(androidDir, "variables.gradle");
  if (existsSync(variaveis)) writeFileSync(variaveis, aplicarVariaveis(readFileSync(variaveis, "utf8")));
  const res = join(androidDir, "app/src/main/res");
  mkdirSync(join(res, "xml"), { recursive: true });
  writeFileSync(join(res, "xml/regras_extracao.xml"), regrasExtracao());
  return { versao, codigo: codigoDaVersao(versao), modo };
}

function principal(args) {
  const [comando, modo] = args;
  if (comando === "plugins") {
    const arq = join(RAIZ, "package.json");
    writeFileSync(arq, comPlugins(readFileSync(arq, "utf8")));
    console.log("Capacitor e plugins (compras, arquivo) no package.json da cópia do workflow: " + Object.keys({ ...BASE, ...PLUGINS, ...PLUGINS_ARQUIVO }).join(", "));
  } else if (comando === "aplicar") {
    const r = aplicarTudo({ modo });
    const c = instalarPecaDeCompras();
    console.log("android preparado (" + r.modo + "): versão " + r.versao + ", versionCode " + r.codigo + ", biblioteca de faturamento " + c.billing);
  } else {
    throw new Error("uso: node tools/preparar-android.mjs plugins | aplicar teste|producao");
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  try { principal(process.argv.slice(2)); } catch (e) { console.error("Erro: " + e.message); process.exit(1); }
}
