// Ajudas dos testes de tela: servidor estático sem dependência e navegador via Playwright.
import http from "node:http";
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
// MOLDE_RAIZ aponta para uma cópia do molde (teste de mutação: o defeito é plantado na cópia, nunca no original).
const RAIZ = process.env.MOLDE_RAIZ ? path.resolve(process.env.MOLDE_RAIZ) : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");

const TIPOS = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".webmanifest": "application/manifest+json",
  ".json": "application/json",
  ".png": "image/png",
  ".svg": "image/svg+xml"
};

export function servir() {
  const servidor = http.createServer(async (req, res) => {
    try {
      let rel = decodeURIComponent(new URL(req.url, "http://x").pathname);
      if (rel.endsWith("/")) rel += "index.html";
      const arquivo = path.resolve(RAIZ, "." + rel);
      if (!arquivo.startsWith(RAIZ + path.sep)) { res.writeHead(403).end(); return; }
      const corpo = await readFile(arquivo);
      res.writeHead(200, { "content-type": TIPOS[path.extname(arquivo)] || "application/octet-stream", "cache-control": "no-store" });
      res.end(corpo);
    } catch (e) {
      // Como Netlify e GitHub Pages: endereço que não existe devolve o 404.html, com o código 404.
      const pagina404 = await readFile(path.join(RAIZ, "404.html")).catch(() => null);
      res.writeHead(404, pagina404 ? { "content-type": TIPOS[".html"] } : {}).end(pagina404 || "não encontrado");
    }
  });
  return new Promise((ok) => {
    servidor.listen(0, "127.0.0.1", () => ok({ url: "http://127.0.0.1:" + servidor.address().port + "/", fechar: () => new Promise((f) => servidor.close(f)) }));
  });
}

export async function abrirNavegador() {
  let chromium;
  try { ({ chromium } = require("playwright")); }
  catch (e) { throw new Error("Playwright não encontrado. Rode `npm install` (devDependency) ou defina NODE_PATH para a pasta que o contém."); }
  const opcoes = { headless: true, args: process.env.E2E_SEM_SANDBOX ? ["--no-sandbox"] : [] };
  if (process.env.CHROME_PATH) opcoes.executablePath = process.env.CHROME_PATH;
  else opcoes.channel = "chrome";
  return chromium.launch(opcoes);
}

export const TELAS = [
  { nome: "celular-320", largura: 320, altura: 640 },
  { nome: "celular-390", largura: 390, altura: 844 },
  { nome: "desktop-1280", largura: 1280, altura: 800 },
  { nome: "celular-deitado-844x390", largura: 844, altura: 390 },
  { nome: "tablet-768", largura: 768, altura: 1024 }
];
