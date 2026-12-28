// Gera os PNGs do PWA a partir dos SVG em icones/. Uso: node tools/gerar-icones.mjs
// Ao criar um app novo, edite icones/icone.svg e icones/icone-maskable.svg e rode de novo.
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const { chromium } = require("playwright");
const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

// favicon.ico (design 110): o PNG de 32 px do icone.svg dentro de um .ico, pela nota da fábrica (tests/apoio/design/design-110.js).
const { icoDePngD110 } = new Function(readFileSync(path.join(raiz, "tests/apoio/design/design-110.js"), "utf8") + "\nreturn { icoDePngD110 };")();

const alvos = [
  { svg: "icone.svg", saida: "icone-192.png", lado: 192 },
  { svg: "icone.svg", saida: "favicon.ico", lado: 32, ico: true },
  { svg: "icone.svg", saida: "icone-512.png", lado: 512 },
  { svg: "icone-maskable.svg", saida: "apple-touch-icon.png", lado: 180 },
  { svg: "icone-maskable.svg", saida: "icone-maskable-512.png", lado: 512 }
];

const opcoes = { headless: true, args: process.env.E2E_SEM_SANDBOX ? ["--no-sandbox"] : [] };
if (process.env.CHROME_PATH) opcoes.executablePath = process.env.CHROME_PATH; else opcoes.channel = "chrome";
const navegador = await chromium.launch(opcoes);
for (const a of alvos) {
  const svg = readFileSync(path.join(raiz, "icones", a.svg), "utf8");
  const pagina = await navegador.newPage({ viewport: { width: a.lado, height: a.lado }, deviceScaleFactor: 1 });
  await pagina.setContent(`<style>html,body{margin:0;background:transparent}svg{display:block;width:${a.lado}px;height:${a.lado}px}</style>${svg}`);
  const png = await pagina.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: a.lado, height: a.lado } });
  writeFileSync(path.join(raiz, "icones", a.saida), a.ico ? icoDePngD110(new Uint8Array(png), a.lado) : png);
  await pagina.close();
  console.log("gerado icones/" + a.saida, png.length + " bytes");
}
await navegador.close();
