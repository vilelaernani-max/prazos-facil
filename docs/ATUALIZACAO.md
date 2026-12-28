# A atualização que chega (molde 0.10.0)

Padrão para a versão nova chegar ao aparelho sem a pessoa fechar o app, sem a página recarregar sozinha (regra 13: nunca com texto digitado e não salvo) e sem ficar presa na versão velha. Nasceu de dois apps que a auditoria pegou presos (Hora Marcada no Chrome do S25; Translado abrindo em v0.47.1 até recarregar).

## O fluxo
1. O `sw.js` instala a versão nova em segundo plano (casco inteiro, buscado com `cache: "reload"`, num cache de nome versionado `<prefixo>-<versão>`) e **espera**: nunca chama `skipWaiting()` na instalação.
2. A página (`src/atualizacao.js`) vê o service worker esperando e mostra "Versão nova pronta" com o botão Atualizar.
3. Atualizar manda `SKIP_WAITING`; a versão nova ativa, apaga os caches das versões anteriores do mesmo app e assume as abas (`clients.claim`); a aba que pediu recarrega **uma vez** no `controllerchange`. As outras abas abertas não recarregam sozinhas: mostram o aviso e passam para a nova com um toque.
4. Offline, o casco da versão em uso responde (só o cache da própria versão, ignorando a query: `./?origem=pwa` abre igual).

## O que prendia a versão antiga (provado em `tests/e2e/atualizacao-real.e2e.mjs`)
- **App aberto e quieto nunca procurava versão nova.** O navegador só confere o `sw.js` cerca de 2 s depois de uma navegação. Um app instalado que fica horas ou dias aberto em segundo plano (PWA no celular) nunca navega e nunca ficava sabendo. Agora a página chama `reg.update()` ao abrir e toda vez que a aba volta a ficar visível (`visibilitychange`).
- **Atualizar recarregava a versão velha.** Na primeira sessão depois da instalação o `clients.claim` dispara um `controllerchange` que a página guardava como "outra aba já ativou". Mais tarde, com uma versão nova esperando, o toque em Atualizar via essa marca velha, **não mandava `SKIP_WAITING`**, só recarregava, e a pessoa voltava à versão antiga com o aviso de novo. Agora o toque olha só se há algo esperando naquele instante.
- Defesas que não são o defeito medido, mas custam nada: o registro usa `updateViaCache: "none"` (o `sw.js` e o que ele importa nunca saem do cache HTTP; o Chrome atual já pula o cache no script principal, medido no teste com `Cache-Control: max-age=31536000, immutable`); o `fetch` do `sw.js` lê só o cache da própria versão (`caches.match` solto acha o arquivo de uma versão velha ainda não apagada).
- **Por que a navegação não é rede-primeiro:** `index.html` novo com `src/*.js` velhos do cache (mesmo nome) é uma mistura que quebra. A página e os scripts vêm do mesmo casco versionado; quem revalida é o service worker (o passo acima), não a página.

## Cabeçalhos por hospedagem
O `_headers` do molde manda `Cache-Control: no-cache` para `/`, `/index.html` e `/sw.js` (o navegador revalida a cada vez e usa o 304) e mantém os cabeçalhos de segurança do `/*`.
- **Cloudflare Pages e Netlify:** leem o `_headers` da raiz (formato igual).
  - Aviso (Cloudflare Pages, não validado no Cloudflare real): `/index.html` e `/404.html` redirecionam (308) para `/` e `/404`. O casco pode guardar uma resposta redirecionada (`response.redirected`) e o navegador recusa servir resposta redirecionada a uma navegação (`ERR_FAILED`). O `start_url` do molde é `./`, então só afeta um link ou favorito antigo para `/index.html`. O molde não muda o comportamento; se o app publicar lá, abrir `/index.html` offline no aparelho antes de confiar.
  - O prefixo do cache de cada app (`PREFIXO` do `sw.js`) tem de ser único e não pode ser prefixo do de outro app na mesma origem (`app-` apagaria os caches de `app-outro-`, porque a limpeza apaga tudo o que começa com o prefixo e não é a versão atual).
- **GitHub Pages:** não lê `_headers` e põe `Cache-Control: max-age=600` em tudo. Para o `sw.js` não importa (o `updateViaCache: "none"` do registro já o isenta); no máximo o HTML não fica mais velho que 10 minutos para quem não passa pelo service worker. Não há como mudar isso lá.
- Outro servidor: `Cache-Control: no-cache` (ou `max-age=0`) para `sw.js` e `index.html`; nunca `immutable` nem `max-age` longo neles. Os demais arquivos podem ter cache longo porque o casco é buscado com `cache: "reload"`.

## Como o app herdeiro copia
1. `src/atualizacao.js`, o trecho do `fetch` do `sw.js` (`caches.open(CACHE)` e `ignoreSearch`), `{ updateViaCache: "none" }` no `register` do `src/app.js` e as três linhas novas do `_headers` (mantendo o `/*` do app).
2. Testes: `tests/atualizacao-padrao.test.mjs`, `tests/e2e/atualizacao-real.e2e.mjs` (o servidor de teste copia o app e troca a versão em `sw.js`, `src/versao.js` e `index.html`; se o app guarda a versão em outro lugar, ajuste `copiaCom`; as constantes do teste esperam o prefixo `prazos-facil-`).
3. Mudar o prefixo do cache no `sw.js` e em `src/versao.js` (`tests/sw.test.mjs` confere que são iguais) e refletir no e2e.
4. Conferir em aparelho real (Chrome do Android): instalar a versão antiga, publicar a nova, deixar o app em segundo plano, voltar a ele: o aviso deve aparecer sem navegar.
