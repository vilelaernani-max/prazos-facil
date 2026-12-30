# Android do Prazos Fácil: chave, segredos, Play e o que só se prova no aparelho

Para o Ernani. Nada daqui entra no repositório: **a chave e as senhas ficam só com você e nos segredos do GitHub.** Nada foi enviado à Play (conta e envio só com o sim dele). O `appId` `app.prazosfacil` é provisório: o Ernani confirma o final antes do primeiro envio (depois de publicado na Play, não muda).

## Como o app vira Android
- Casca do Capacitor 8.7.1 (e não a 6: a Play exige API 36 desde 31/08/2026, e só o 8 gera `compileSdk` e `targetSdk` 36). `capacitor.config.json` aponta `webDir` para `dist-app/`.
- `node tools/montar-web.mjs` monta `dist-app/` com o CASCO e as peças TARDIO do `sw.js` (no Android não há rede para buscar as peças sob demanda).
- `node tools/preparar-android.mjs plugins` põe o Capacitor, o plugin `capacitor-plugin-cdv-purchase` 13.20.0 e os plugins de arquivo `@capacitor/filesystem` 8.1.7 e `@capacitor/share` 8.0.4 no `package.json` DA CÓPIA do workflow (o do repositório não os leva, como no Translado). `aplicar teste|producao` troca ícone (o do molde), versão, permissão `BILLING`, desliga o backup automático do Android e copia a peça de compras para `dist-app/peca/`.
- O workflow `.github/workflows/android.yml` só roda por "Run workflow" ou em tag `v*`: nunca a cada push. "teste" gera APK de depuração sem segredo; "producao" gera AAB e APK assinados e só roda a partir do `main`.

## Chave de assinatura (uma vez)
1. Fora do projeto: `keytool -genkeypair -v -keystore prazos-facil-upload.jks -alias prazos-facil -keyalg RSA -keysize 2048 -validity 10000` (JDK 21). Use a mesma senha para o keystore e para a chave.
2. `base64 -w0 prazos-facil-upload.jks > prazos-facil-upload.jks.base64.txt`; copie o conteúdo e apague o `.txt`.
3. No GitHub: Settings > Environments > New environment `producao`, só o ramo `main`, com você como revisor. Nele, 4 segredos: `ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_SENHA`, `ANDROID_CHAVE_ALIAS` (`prazos-facil`), `ANDROID_CHAVE_SENHA` (igual à do keystore).
4. Guarde o `.jks` e as senhas em dois lugares seguros. Se vazar, avise antes de publicar. O `.gitignore` ignora `*.jks`, `*.keystore` e `*.base64.txt`, mas não confie nisso.

## Play Console: o produto da assinatura
- Um produto de assinatura com id **`prazos_facil_assinatura`** e dois planos base: **mensal** (cobrança a cada 1 mês) e **anual** (a cada 1 ano). O app acha o preço pelo período (P1M e P1Y), não pelo nome do plano.
- Preço (decisão do Ernani de 30/12/2026, tabela em `docs/precos.json`): R$ 39,90 por mês no lançamento e depois R$ 49,90; anual com 20% de desconto, R$ 383,04 no lançamento e depois R$ 479,04. **Esse valor só existe na Play**: o app lê o preço de lá e nenhum arquivo do app o traz (um teste varre todos).
- Sem oferta de teste grátis: o plano grátis (5 itens, chamado sem limite) já faz esse papel; o app nunca escolhe oferta com fase grátis. O preço de lançamento é uma oferta do plano base com 2 fases (lançamento por alguns ciclos, depois o cheio): o app a escolhe primeiro e mostra o preço de depois. Sem essa oferta, usa a sem promoção.
- Conta de teste de licença e faixa de teste interno antes de qualquer publicação.

## O que só se prova no aparelho (lista do aceite)
Com um APK de teste instalado por uma conta de teste de licença da Play:
1. Plano grátis: 5 itens, o 6º recusado; Plano mostra os dois preços lidos da Play e nenhum valor fixo.
2. Assinar mensal: folha da Play, pagar, voltar; o plano vira pago, o 6º item entra, o Dossiê abre. Conferir no Play Console que a compra saiu **confirmada** (acknowledge em até 3 dias; o app a confirma na hora).
3. Assinar anual em outra conta de teste; conferir a economia mostrada.
4. Pagamento pendente (cartão de teste "lento"): aparece "Pagamento em análise", nada libera; depois que aprovar, libera sem reabrir o app.
5. Cancelar na folha da Play: sem erro, nada muda.
6. Restaurar em aparelho novo (mesma conta Google): "Restaurar assinatura" traz o plano; sem assinatura diz "Não achamos assinatura nesta conta Google".
7. Cancelar a assinatura na Play: segue pago até a data de fim; depois volta a grátis, com os itens acima de 5 ainda visíveis e editáveis, só o item novo recusado, Dossiê bloqueado, chamado livre.
8. Modo avião: abre com o último estado guardado; "Conferir agora" diz que não falou com a Play.
9. Relógio do aparelho adiantado e atrasado: não prolonga nem apaga a assinatura.
10. Salvar e compartilhar (decisão do Ernani de 29/12/2026, cartão "Só salvar e compartilhar"): dependência nova aprovada, SÓ os plugins oficiais `@capacitor/filesystem` 8.1.7 e `@capacitor/share` 8.0.4 (versões exatas, MIT, só na cópia do workflow, como o Capacitor e o cdv-purchase). **O login do Google (Drive) NÃO entra:** o Drive segue escondido no Android, com o texto "ainda não está disponível". A ponte `src/arquivo-nativo.js` (lista `TARDIO`, só o Android a baixa) escreve o arquivo na pasta de cache do app (`compartilhar/<nome>`, só o último fica) e abre a folha de compartilhar do Android, onde a pessoa escolhe "Salvar em Arquivos", o Drive ou o WhatsApp. Vale para o backup (com ou sem senha), "Baixar meus dados", o dossiê em PDF, o .ics ("Pôr na agenda") e "Abrir" de um comprovante. Cancelar a folha é silêncio; sem espaço dá frase clara; nada é escrito sem o toque. **Só o aparelho prova:**
    - A folha de compartilhar abre com o arquivo (o `FileProvider` do Capacitor cobre a pasta de cache) e "Salvar em Arquivos" grava de fato, com o nome certo, para backup, PDF e .ics.
    - `Capacitor.Plugins.Filesystem` e `Capacitor.Plugins.Share` existem no WebView sem pacote de JavaScript (assim como o `PurchasePlugin`); se um dia faltarem, a tela diz "Não foi possível preparar o arquivo" e nada quebra.
    - O Drive e o WhatsApp aceitam o .json, o .pdf e o .ics recebidos (o tipo vem da extensão do nome).
    - "Sem espaço": a mensagem do Android varia; só "No space left" e "ENOSPC" dão a frase de espaço, o resto dá a frase geral.
    - Restaurar: o seletor de arquivo do WebView (`<input type="file">`) abre os Arquivos do Android e entrega o .json; os testes cobrem o app depois que o arquivo chega, não o seletor do sistema.
    - Datas dos campos de formulário em dd/mm/aaaa e seletor de arquivo em português no Android pt-BR (a revisão visual viu o inglês do Chromium de teste).
    - Teclado virtual real em 320 e 390 px de largura: "Salvar chamado" e os campos de erro continuam visíveis.
    - A cópia no cache fica no aparelho até o Android limpar ou até o próximo arquivo (a pasta é esvaziada a cada novo compartilhar); "Apagar tudo" não a apaga.
