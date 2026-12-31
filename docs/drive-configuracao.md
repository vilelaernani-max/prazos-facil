# Backup no Drive: o que o Ernani precisa criar no Google (T-9, CA-18)

Sem isto o app funciona normalmente, mas a seção "Backup no Drive" diz que ainda não está disponível e não abre nenhum login. O código não tem segredo: só o ID público do cliente.

## O que o app faz
- Login do Google só para o backup, com um único escopo: `https://www.googleapis.com/auth/drive.appdata` (pasta privada do app no Drive da pessoa; o app não vê nenhum outro arquivo dela).
- O arquivo é o mesmo backup do app (com ou sem a senha dela). Ficam no máximo 3 cópias; a mais velha sai ao enviar uma nova.
- O token só existe na memória da aba (vale cerca de 1 hora). Depois disso o app pede o login de novo. Não há servidor nosso.

## Passo a passo (console.cloud.google.com)
Escrito de memória do console do Google; os nomes dos menus mudam. Conferir cada passo na tela e na documentação atual do Google antes de depender dele.
1. Criar um projeto (ex.: "Prazos Facil").
2. Ativar a API "Google Drive API" para o projeto.
3. Tela de consentimento OAuth: tipo Externo; nome do app, e-mail de suporte e e-mail do desenvolvedor; link da política de privacidade e dos termos (os rascunhos de `docs/juridico/`, depois de revisados). Em "Escopos", adicionar só `.../auth/drive.appdata`.
4. Verificação do app: o Google pode exigir verificação para publicar além de poucos usuários de teste. O escopo `drive.appdata` é, pelo que sei, classificado como não sensível, o que costuma dispensar a revisão longa, mas só o Google confirma: conferir na tela de consentimento ao publicar. Enquanto o app está em "Teste", só entram as contas listadas como usuários de teste (e a autorização vence em 7 dias).
5. Credenciais > Criar credenciais > ID do cliente OAuth > tipo "Aplicativo da Web".
   - Origens JavaScript autorizadas: o endereço em que o app é servido (https, sem barra no fim). Para teste local, `http://localhost:8080`.
   - URIs de redirecionamento autorizados: o endereço exato da janela de volta, `<endereço do app>/drive-retorno.html`.
6. Copiar o ID do cliente (termina em `.apps.googleusercontent.com`) para a constante `CLIENT_ID` no começo de `src/drive.js`. Não há client secret neste fluxo: nunca colocar um no repositório.

## O que não está resolvido (e por quê)
- No Android (casca Capacitor) a janela de login por `window.open` não se prova no aparelho. A rota provável é um cliente OAuth do tipo Android e abrir o login pelo navegador do sistema com retorno por link do app; isso pede um plugin nativo (dependência nova: só com o sim do Ernani, tarefa T-8). O resto do código (`src/drive.js`) já separa a entrada (`entrar`) do restante.
- O fluxo usado devolve o token no endereço de volta (sem código nem renovação). A alternativa com código e PKCE exige, até onde sei, o client secret para clientes do tipo Web, e segredo no repositório está fora de questão. Confirmar na documentação atual do Google que este fluxo continua aceito para clientes Web antes de publicar; se não for, a troca é só dentro de `entrar` e `lerRetorno`.
- A política de privacidade e os termos (T-10) precisam citar o Drive só depois de a função estar publicada; hoje os rascunhos dizem "em breve".
- Apagar as cópias do Drive: o app não tem botão para isso; a pessoa as vê e apaga pelo próprio Drive (Configurações, aplicativos). Conferir o caminho no Drive antes de escrever isso para a pessoa.

## CSP
`connect-src` ganhou só `https://www.googleapis.com` (Drive) e `https://oauth2.googleapis.com` (cancelar o token ao desconectar), em `index.html` e `_headers`. A janela de login é uma navegação, que o `connect-src` não restringe. `drive-retorno.html` tem a própria CSP (`default-src 'none'; script-src 'self'`).
- Se trocar `CLIENT_ID` de exemplo por um de verdade, trocar também os textos "ainda não está ligado neste app" (`plano.pago-texto`, `plano.drive-futuro`, `dados.drive`, `drive.sem-config`, `ajuda.plano-texto`): `tests/drive.test.mjs` falha se um dos dois ficar para trás.
