# Decisões do Prazos Fácil

O que foi decidido e por quê. Só entra o que foi dito ou feito de fato. A mais nova no topo. As decisões do molde até a 0.13.0 estão no histórico do `CHANGELOG.md` e em `docs/REGRAS-NO-MOLDE.md`.

## 2026-12-29: cobrança pela Play e casca Android (T-8)
- **Dependências novas (aprovadas pelo Ernani para a família, 15/12/2026):** `capacitor-plugin-cdv-purchase` 13.20.0 e o Capacitor. Versões exatas, instaladas só na cópia do workflow (`tools/preparar-android.mjs plugins`), nada no `package.json` do repositório (como no Translado). **Capacitor 8.7.1, não o 6.x pedido:** a Play exige API 36 desde 31/08/2026 e só o 8 gera `compileSdk` e `targetSdk` 36; é o mesmo do Translado e do Prestação.
- **Preço só na Play:** o app lê mensal e anual da loja e nunca escreve o valor; na web a tela diz "No app do Android". Um produto de assinatura com dois planos base (mensal P1M, anual P1Y), achados pelo período.
- **Sem teste grátis de 7 dias:** o plano grátis (5 itens, chamado sem limite) faz esse papel; quem não assina é `gratis`, nada trava. Plano vencido ou cancelado volta a `gratis` e mantém os itens (CA-17).
- **`appId` `app.prazosfacil` é provisório.** Ícone do molde. Nada enviado à Play.
- **Peso:** `plano.js`, `tela-plano.js` e o catálogo ficam na lista `TARDIO` (fora do CASCO); o pacote do Android as leva (`tools/montar-web.mjs`). O que entrou no CASCO é só o carregador em `app.js`, a tela Plano refeita para atualizar sozinha e uma linha de CSS.

## 2026-12-28: decisões da spec 0.1.0 (seção "Já decidido")
- **Escopo da 0.1.0 (27/12):** chamados mais garantias; assinaturas ficam para a 0.2.0. Registrar chamado é sempre grátis, sem limite, mesmo depois de qualquer teste (25/12).
- **Plano pago (25/12 e 27/12):** itens ilimitados, dossiê em PDF e backup no Drive. O grátis guarda 5 itens. Preço: R$ 39,90 por mês no lançamento e depois R$ 49,90; anual pago de uma vez com 20% de desconto (R$ 383,04 e depois R$ 479,04). Decisão do Ernani de 29/12 para toda a linha Fácil, depois de 12 meses de cada assinante; substitui R$ 9,90 e R$ 79,90.
- **Cobrança e Drive na 0.1.0 (28/12):** entram já na 0.1.0, contra a recomendação do gerente (a versão fica maior e sai depois). Plugin de compra `capacitor-plugin-cdv-purchase` 13.20.0 e login do Google só para o Drive, escopo da pasta privada do app. Dossiê em PDF com jsPDF.
- **Garantia (25/12):** três tipos, legal, contratual e estendida. Texto de lei só com advogado, em RASCUNHO.
- **Aviso (27/12):** "Pôr na minha agenda" (arquivo de agenda) mais a lista "Decisões do dia" ao abrir o app.
- **Prazo prometido (27/12):** a pessoa digita a data ou "em N dias úteis"; o app calcula e mostra a data para conferir.
- **Nome (27/12):** "Prazos Fácil", provisório, escolhido por cartão. Sem INPI, domínio nem alias.
- **Nomes técnicos (28/12, T-1):** banco, chaves, `app` do backup e prefixo do cache passam a `prazos-facil`; as cópias de backup de teste foram refeitas com esse nome (a cifrada com a mesma senha e os mesmos itens).
- **Leva de correções (29/12, reversíveis):** plano vencido: pago vale até o fim informado pela Play + 3 dias; sem fim, 35 dias desde a última conferência; depois volta a `gratis` mantendo os itens (reverter = tirar `GRACA_ATE`/`DIAS_SEM_FIM` em `src/plano.js`). No Android, Drive e downloads ficam escondidos até haver plugin de arquivos (decisão do Ernani). A garantia que acompanha o recebimento só se move para garantias com `meses` que começavam no recebimento antigo; estendida sugere o dia seguinte ao fim da contratual. Aviso de peso com senha usa 4/3 e anexo é recusado com folga de 1 MiB do teto. UID do .ics sem data; chave de decisão da garantia leva o id dela. Contato do chamado em `datetime-local`.

## 2026-12-29: salvar e compartilhar no Android (cartão do Ernani: "Só salvar e compartilhar")
- **Dependência nova aprovada (29/12/2026, Ernani, cartão "Só salvar e compartilhar"):** só os plugins oficiais de arquivo do Capacitor, `@capacitor/filesystem` 8.1.7 e `@capacitor/share` 8.0.4, versões exatas e compatíveis com o Capacitor 8.7.1 (peer `>=8.0.0`), só na cópia do workflow (`tools/preparar-android.mjs plugins`); o `package.json` do repositório continua sem dependência.
- **O login do Google NÃO entra:** o Drive segue escondido no Android com texto honesto. O backup chega ao Drive, se a pessoa quiser, pela folha de compartilhar.
- **Como:** ponte `src/arquivo-nativo.js` sob demanda (lista `TARDIO`, fora do CASCO; teto de peso não subiu). Escreve em cache e abre a folha de compartilhar; no web o download de sempre. Um botão só ("Salvar ou compartilhar") no PDF do Android: a folha já faz as duas coisas.

