// Service worker: cache versionado só do casco do app. Nunca guarda dados do usuário (ficam no IndexedDB/localStorage).
// Ao criar um app novo, troque o prefixo "prazos-facil-" pelo nome do app e acrescente os arquivos novos em CASCO.
const VERSAO = "0.1.1";
const PREFIXO = "prazos-facil-";
const CACHE = PREFIXO + VERSAO;
const CASCO = ["./", "index.html", "404.html", "estilo.css", "manifest.webmanifest", "src/idiomas/pt-BR.js", "src/idiomas/en.js", "src/idiomas/es.js", "src/idioma.js", "src/versao.js", "src/datas.js", "src/paises/BR.js", "src/pais.js", "src/formatos.js", "src/prazos.js", "src/valor.js", "src/telas.js", "src/tela-chamados.js", "src/tela-itens.js", "src/idiomas/sob-demanda/telas.js", "src/idiomas/sob-demanda/prazos.js", "src/backup.js", "src/guarda.js", "src/armazenamento-validar.js", "src/armazenamento-regras.js", "src/armazenamento-gravar.js", "src/armazenamento.js", "src/dados.js", "src/barra.js", "src/restauro.js", "src/apagar.js", "src/dom.js", "src/blocos.js", "src/resumo.js", "src/aviso-perto.js", "src/barras-soltas.js", "src/envio.js", "src/persistencia.js", "src/rascunho.js", "src/limite.js", "src/limpar-texto.js", "src/erro.js", "src/dia-vira.js", "src/janela.js", "src/previa-pdf.js", "src/atualizacao.js", "src/anuncio-de-tela.js", "src/aviso-falado.js", "src/faixa-avisos.js", "src/item-menu.js", "src/novidades.js", "novidades.json", "src/instalar.js", "src/nao-achou.js", "src/tema.js", "src/abertura.js", "src/app-exportar.js", "src/app-restaurar.js", "src/app.js", "fonts/atkinson-hyperlegible-400.woff", "fonts/atkinson-hyperlegible-700.woff", "fonts/bricolage-grotesque-700.woff", "icones/icone.svg", "icones/favicon.ico", "icones/icone-192.png", "icones/icone-512.png", "icones/icone-maskable-512.png", "icones/apple-touch-icon.png"];
// Peças sob demanda de uso raro (agenda .ics, dossiê em PDF): fora do CASCO, que é o que a instalação baixa e tem teto de peso. A página as pede quando a pessoa toca no botão;
// o service worker as guarda em segundo plano logo depois de instalar (sem travar a instalação) e na primeira vez que a página as busca.
const TARDIO = ["src/backup-conferir.js", "src/idiomas/sob-demanda/conferir.js", "src/ics.js", "src/dossie.js", "src/idiomas/sob-demanda/dossie.js", "src/plano-loja.js", "src/plano.js", "src/tela-plano.js", "src/idiomas/sob-demanda/plano.js", "src/ajuda.js", "src/idiomas/sob-demanda/ajuda.js", "docs/juridico/politica-de-privacidade.html", "docs/juridico/termos-de-uso.html", "docs/juridico/juridico.css", "src/drive.js", "src/drive-tela.js", "src/idiomas/sob-demanda/drive.js", "src/arquivo-nativo.js", "src/idiomas/sob-demanda/arquivo-nativo.js"];

const pedir = (u) => new Request(u, { cache: "reload" });

self.addEventListener("install", (e) => {
  // Sem skipWaiting aqui: a versão nova espera e a página mostra "Versão nova pronta" (src/atualizacao.js); só a mensagem abaixo a ativa.
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CASCO.map(pedir)).then(() => { c.addAll(TARDIO.map(pedir)).catch(() => Promise.all(TARDIO.map((u) => c.addAll([pedir(u)]).catch(() => { /* melhor esforço: sem a peça tardia o app instala igual */ })))).catch(() => { /* melhor esforço: sem a peça tardia o app instala igual */ }); })));   // TARDIO: se uma falha, as outras entram uma a uma
});

self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((nomes) => Promise.all(nomes.filter((n) => n.startsWith(PREFIXO) && n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  // Só o cache desta versão (caches.match solto acharia o arquivo de uma versão velha ainda não apagada) e sem a query (./?origem=pwa abre o mesmo casco).
  e.respondWith(caches.open(CACHE).then((c) => c.match(e.request, { ignoreSearch: true })).then((r) => r || fetch(e.request).then((res) => { const copia = res.ok && res.clone(); if (copia && TARDIO.some((u) => new URL(e.request.url).pathname.endsWith("/" + u))) e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copia)).catch(() => { /* melhor esforço: sem a peça tardia o app instala igual */ })); return res; })));   // o clone sai antes de entregar a resposta: depois ela já foi lida
});
