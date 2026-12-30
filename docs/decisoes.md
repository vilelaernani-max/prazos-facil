# Decisões do Prazos Fácil

O que foi decidido e por quê. Só entra o que foi dito ou feito de fato. A mais nova no topo. As decisões do molde até a 0.13.0 estão no histórico do `CHANGELOG.md` e em `docs/REGRAS-NO-MOLDE.md`.

## 2026-12-30: leva C da auditoria da Muse (o Ernani decide o que está marcado)
- **Feito, reversível:** pacote web próprio (`--web`), notas ao advogado fora do pacote, "Apagar tudo" com as quatro contagens, soma de meses na garantia emendada, endereços de atributo só da lista, texto do plano pago sem "renova sozinha", prazo de 10 s nas novidades, filtro de caminhos do CI, README, spec e ficha da Play.
- **DECISÃO (achado 6):** a garantia que venceu ontem some das "Decisões do dia" (o chamado com prazo vencido não some até ser resolvido). Menor correção proposta: manter a garantia por 1 dia depois do fim, com a frase "venceu ontem" (`falta >= -1` em `decisoesDoDia`). Sem notificação por desenho (só ao abrir).
- **DECISÃO (achado 15):** o chamado não leva alarme na agenda (decidido na leva de contas: "o chamado segue sem alarme próprio") e dia passado não oferece agenda (R19). Alarme de 1 dia antes para o chamado é possível; é desenho de aviso.
- **DECISÃO (achado 38):** a virada de dia refaz a tela sem aviso; o aviso "Já é dd/mm" existe em `VigiarDia` e não está ligado. Desenho de aviso.
- **Já decidido (achado 14):** Carnaval e Corpus Christi não são feriado nacional por lei e ficam fora dos dias úteis (spec CA-3, Ajuda e `tests/prazos.test.mjs`); mudar isso é decisão do Ernani.
- **Código morto (achado 18):** `src/erro.js` (`ErroResolvivel`) está no `index.html` e no CASCO e ninguém o chama.
- **Não mudado:** 19 (a peça de compras é arquivo local do pacote; sem prazo no script, só travaria se o WebView nunca terminasse de ler o arquivo), 20 (o navegador também não põe prazo na busca que o service worker repassa), 36 e 37 (cobertura e documento de estado).
- **Pacote no portão:** `pre-release.json` segue apontando o pacote do Android (`dist-app`); o web (`dist-web`) sai da mesma função e dos mesmos testes. O portão ainda não sabe de dois pacotes.

## 2026-12-30: leva B da auditoria da Muse (o Ernani decide o que está marcado)
- **Feito, reversível:** teto das "já resolvi" em 2000; envio ao Drive com 120 s; escopo exato no login; restaurar no grátis até 5 itens (ou o que a pessoa já tem); garantia legal repetida recusa o backup; teto de comprovantes conta a senha (4/3: cabem cerca de 36 MB de comprovantes, não 48).
- **DECISÃO (achado 4):** o plano pago só existe no Android e o Drive só carrega fora dele (o login do Google por janela não funciona na casca). Os textos já dizem "ainda não está ligado", então nada engana hoje, mas ninguém consegue usar o Drive do plano pago. Antes de ligar o `CLIENT_ID`: escolher o canal (cliente OAuth do tipo Android com plugin de login, que é dependência nova, ou vender o Drive também na web). Há uma trava em `tests/leva-b.test.mjs` (B4) que falha se o ID for ligado com os dois trincos de hoje.
- **DECISÃO (achado 13):** o rascunho é por desenho do molde (regra 4): vence quem grava por último e um carimbo no futuro (relógio adiantado mais de 5 min) é jogado fora ao abrir, o que apaga texto digitado. Mudar isso quebra testes que fixam a regra (`tests/rascunho.test.mjs`, "gravado no futuro"). Proposta: guardar até 7 dias além de agora em vez de jogar fora, e um rascunho por aba.
- **DECISÃO (achado 40):** conferir o conteúdo do comprovante (PNG com IHDR e IEND, PDF com `%%EOF`) recusaria cópias antigas legítimas (a `copia-0.1.0.json` tem PNG só com o começo). Mantida a conferência pela assinatura.
- **Não feito:** erro "resposta" no envio ao Drive (2xx com corpo estranho) ainda diz "nada foi alterado"; fica para quando o Google real puder ser testado.

## 2026-12-29: cobrança pela Play e casca Android (T-8)
- **Dependências novas (aprovadas pelo Ernani para a família, 15/12/2026):** `capacitor-plugin-cdv-purchase` 13.20.0 e o Capacitor. Versões exatas, instaladas só na cópia do workflow (`tools/preparar-android.mjs plugins`), nada no `package.json` do repositório (como no Translado). **Capacitor 8.7.1, não o 6.x pedido:** a Play exige API 36 desde 31/08/2026 e só o 8 gera `compileSdk` e `targetSdk` 36; é o mesmo do Translado e do Prestação.
- **Preço só na Play:** o app lê mensal e anual da loja e nunca escreve o valor; na web a tela diz "No app do Android". Um produto de assinatura com dois planos base (mensal P1M, anual P1Y), achados pelo período.
- **Sem teste grátis de 7 dias:** o plano grátis (5 itens, chamado sem limite) faz esse papel; quem não assina é `gratis`, nada trava. Plano vencido ou cancelado volta a `gratis` e mantém os itens (CA-17).
- **`appId` `app.prazosfacil` é provisório.** Ícone do molde. Nada enviado à Play.
- **Peso:** `plano.js`, `tela-plano.js` e o catálogo ficam na lista `TARDIO` (fora do CASCO); o pacote do Android as leva (`tools/montar-web.mjs`). O que entrou no CASCO é só o carregador em `app.js`, a tela Plano refeita para atualizar sozinha e uma linha de CSS.

## 2026-12-28: decisões da spec 0.1.0 (seção "Já decidido")
- **Escopo da 0.1.0 (27/12):** chamados mais garantias; assinaturas ficam para a 0.2.0. Registrar chamado é sempre grátis, sem limite, mesmo depois de qualquer teste (25/12).
- **Plano pago (25/12 e 27/12):** itens ilimitados, dossiê em PDF e backup no Drive. O grátis guarda 5 itens. Preço: a partir de 30/12/2026 o da linha (Ernani): R$ 39,90 por mês no lançamento e depois R$ 49,90, anual com 20% de desconto (`docs/precos.json`); substitui o R$ 9,90 e R$ 79,90 de 27/12.
- **Cobrança e Drive na 0.1.0 (28/12):** entram já na 0.1.0, contra a recomendação do gerente (a versão fica maior e sai depois). Plugin de compra `capacitor-plugin-cdv-purchase` 13.20.0 e login do Google só para o Drive, escopo da pasta privada do app. Dossiê em PDF com jsPDF.
- **Garantia (25/12):** três tipos, legal, contratual e estendida. Texto de lei só com advogado, em RASCUNHO.
- **Aviso (27/12):** "Pôr na minha agenda" (arquivo de agenda) mais a lista "Decisões do dia" ao abrir o app.
- **Prazo prometido (27/12):** a pessoa digita a data ou "em N dias úteis"; o app calcula e mostra a data para conferir.
- **Nome (27/12; fechado em 29/12):** "Prazos Fácil", escolhido por cartão. Alias de e-mail `contato.prazosfacil@gruposolufacil.com.br` criado. Sem INPI nem domínio.
- **Nomes técnicos (28/12, T-1):** banco, chaves, `app` do backup e prefixo do cache passam a `prazos-facil`; as cópias de backup de teste foram refeitas com esse nome (a cifrada com a mesma senha e os mesmos itens).
- **Leva de correções (29/12, reversíveis):** plano vencido: pago vale até o fim informado pela Play + 3 dias; sem fim, 35 dias desde a última conferência; depois volta a `gratis` mantendo os itens (reverter = tirar `GRACA_ATE`/`DIAS_SEM_FIM` em `src/plano.js`). No Android, Drive e downloads ficam escondidos até haver plugin de arquivos (decisão do Ernani). A garantia que acompanha o recebimento só se move para garantias com `meses` que começavam no recebimento antigo; estendida sugere o dia seguinte ao fim da contratual. Aviso de peso com senha usa 4/3 e anexo é recusado com folga de 1 MiB do teto. UID do .ics sem data; chave de decisão da garantia leva o id dela. Contato do chamado em `datetime-local`.

## 2026-12-29: salvar e compartilhar no Android (cartão do Ernani: "Só salvar e compartilhar")
- **Dependência nova aprovada (29/12/2026, Ernani, cartão "Só salvar e compartilhar"):** só os plugins oficiais de arquivo do Capacitor, `@capacitor/filesystem` 8.1.7 e `@capacitor/share` 8.0.4, versões exatas e compatíveis com o Capacitor 8.7.1 (peer `>=8.0.0`), só na cópia do workflow (`tools/preparar-android.mjs plugins`); o `package.json` do repositório continua sem dependência.
- **O login do Google NÃO entra:** o Drive segue escondido no Android com texto honesto. O backup chega ao Drive, se a pessoa quiser, pela folha de compartilhar.
- **Como:** ponte `src/arquivo-nativo.js` sob demanda (lista `TARDIO`, fora do CASCO; teto de peso não subiu). Escreve em cache e abre a folha de compartilhar; no web o download de sempre. Um botão só ("Salvar ou compartilhar") no PDF do Android: a folha já faz as duas coisas.


- **Marca e cor (30/12/2026):** ícone, logo e abertura de 3,0 s do pacote oficial (selo de garantia com visto, musgo `#47650B`, claro; `#CCE699`, escuro; texto `#1B2608`), aprovados pelo Ernani em 29/12. Só a abertura e os ícones usam o musgo; os tokens do app (`--accent` `#1D6B58` e `#98D1AD`, `theme-color`, `manifest`) NÃO mudaram, porque mudar token pede proposta do Ernani. Resultado: ícone musgo com telas verde-azuladas. Proposta pendente: trocar `--accent` e `theme-color` para o musgo (a cor musgo já está no registro de cores do JERVIS). Os testes de CSS liberam só as duas linhas de cor da abertura em `estilo.css`.
- **Ícones em PNG pequenos:** os PNG gerados pelo Chromium pesavam 57 KB e estouravam o teto do CASCO; foram reduzidos a 32 cores com Pillow (11,5 KB, sem diferença visível). `node tools/gerar-icones.mjs` volta a gerar PNG grandes: repetir a redução depois.
- **Metadados C2PA dos SVG:** o pacote traz um bloco `<metadata>` de 8 KB em cada SVG; foi retirado de `icones/*.svg` (só peso; o desenho é o mesmo).

## 2026-12-30: 0.1.1, escolhas que tornam o texto verdadeiro (reversíveis; o Ernani confirma)
- **Lembrete da garantia na agenda:** 30, 7 ou 1 dia antes, o primeiro que ainda não passou; no último dia, só o evento (`T.agendaDaGarantia`, `src/telas.js`).
- **Garantia curta:** a decisão entra nos últimos 30 dias ou em 2/3 da duração, o menor (garantia de 30 dias avisa nos últimos 20; `src/prazos.js`).
- **Anual sem data de fim da Play:** vale 370 dias sem conferir (`DIAS_SEM_FIM_ANUAL`, `src/plano.js`); o mensal segue em 35.
- **"Já resolvi" vai no backup** (lista `vistas`, opcional: backup sem ela restaura) e marca o chamado como Resolvido.
- **Apagar tudo sem internet:** o assinante cai no grátis até conectar, com aviso; o registro do plano não fica guardado porque a tela promete apagar tudo.
- **Drive:** as 3 cópias são por aparelho, reconhecido por um código aleatório (`prazos-facil:aparelho`) que vai junto da cópia; cópia vazia não é enviada.
- **Estendida emendada:** só acompanha a contratual quando começa no dia seguinte ao fim dela.

## 2026-12-30: revisão do atacante nas levas A, B e C (o que foi decidido e o que fica para o Ernani)
- **Teto total do relógio (M1):** sem servidor não há hora de confiança; então nenhuma conferência com a Play leva `maior` e `play.em` além de `PISO + 730 dias` (`VIDA_DA_COMPILACAO`, `src/plano.js`). Dez conferências com o relógio em 2099, ou passos de 399 dias em cadeia, param em PISO + 730 (hoje 29/12/2028); com o relógio certo, quem cancelou e segue offline perde o pago no mais tardar 35 dias depois disso (antes: 2037). Preço: quem usa uma compilação com mais de 2 anos e relógio certo cai no aviso de relógio suspeito (o plano pago segue). Reverter = tirar o `menor(..., maisDias(PISO, VIDA_DA_COMPILACAO))` das duas linhas de `aplicarResposta`.
- **Resto da M1, para o Ernani:** com o relógio do aparelho parado muito à frente (2036 em diante, mais de 400 dias além do `maior`), `situacao` usa `maior` como referência e não vence nada; o aviso "precisa conectar" aparece, mas o pago não cai. Fechar de vez só com hora de servidor (validador de recibo da Play ou uma data assinada), que o app não tem.
- **Celular novo sem ciclo (M2/B3):** a transação local da peça (13.20.0) só traz `productId` e o produto tem dois planos base, então o ciclo não dá para descobrir na restauração (B3 não é resolvível sem validador). Troca de ciclo com ciclo desconhecido passa a mandar o token da compra conhecida à Play; se ela ainda disser "já assina", o app não responde "aprovada" e diz que não conseguiu ver o ciclo (`plano.ja-assina-sem-ciclo`). Consequência aceita: o anual restaurado em celular novo vale 35 dias sem conferir (não 370) até a primeira compra ou troca guardar o ciclo. Só o aparelho prova se a Play aceita o token quando o ciclo pedido é o mesmo que a conta já tem.
- **Só validável no aparelho (Baixo 4):** a carência (`isBillingRetryPeriod`) e o estado `DEFERRED` da troca do mensal para o anual não têm como ser provados em Node; ficam na lista de conferência de `docs/android.md`.
- **Relógio atrasado (Baixo 6):** relógio para trás por muito tempo só mostra o aviso; não prolonga o pago (o `maior` não recua). Não mudou.
- **Lista "Já resolvi" (Menor 11):** sem teto de itens na tela. O teto está no backup; decidir se a tela também limita.
- **Economia do anual (Menor 14):** `economiaAnual` compara o preço de lançamento de um ciclo com o do outro; enquanto os dois lançamentos têm durações diferentes a conta mistura fases. Vale rever quando o lançamento acabar.
- **Envio ao Drive (B7):** qualquer falha do `fetch` depois de o pedido sair e qualquer resposta 2xx ilegível no envio dizem "incerto" (a cópia pode já estar no Drive); a leitura (listar e baixar) segue com "sem rede" e "resposta".
- **Garantia legal repetida (M10):** `Dados.criarGarantia` recusa a segunda legal do mesmo item com o mesmo erro do backup. `editarGarantia` (trocar o tipo de uma garantia para legal num item que já tem uma) ainda não confere; o backup pega na volta.
