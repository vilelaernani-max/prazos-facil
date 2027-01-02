# Mutações (0.2.0)

Cada linha é um defeito plantado numa cópia do molde (`python3 tools/mutar.py`, uma por vez; o original nunca é alterado). "Pegou" = pelo menos um teste falha na cópia e todos passam no original. Rodada de 02/11/2026 (Chrome headless, TZ do aparelho).

| # | Defeito plantado | Quem pegou |
|---|---|---|
| M1 | `.btn` sem `overflow-wrap:anywhere` | unit `css.test` (botão e campos quebram texto longo); e2e: barra fixa com rótulo de 120 caracteres (6 falhas) |
| M2 | corpo sem `padding-bottom` da altura da barra | unit `css.test` (barra fixa); e2e: conteúdo atrás da barra (6 falhas) |
| M3 | `@media (max-height:500px)` sem `screen and` | unit `css.test` (toda @media de largura/altura) |
| M4 | barra deixa de ser `position:fixed` | unit `css.test`; e2e barra fixa (6 falhas) |
| M5 | `concluirGravacao` limpa mesmo com digitação durante a gravação | unit `guarda.test` (2); e2e guarda (texto digitado durante a gravação) |
| M6 | guarda não barra o hashchange para o roteador (`stopImmediatePropagation` removido) | e2e guarda (o roteador vê a navegação barrada) |
| M7 | `conferirEsperado` aceita sempre (duas abas) | unit `armazenamento.test`; e2e duas abas |
| M8 | apagar sem trava de toque duplo (flag e `disabled` removidos) | e2e apagar item (conta chamadas a `apagarItem`) |
| M9 | "APAGAR" comparado com `trim().toUpperCase()` | unit `apagar.test`; e2e apagar tudo |
| M10 | restauração aplica antes da confirmação | e2e restaurar (3 falhas) |
| M12 | restaurar sem validar os itens do arquivo | e2e arquivo forjado |
| M14 | `.item-texto` sem `overflow-wrap` (e-mail de 120 caracteres) | e2e tudo aberto + barra (19 falhas) |
| M15 | `.banner` sem `overflow-wrap` | e2e apagar item / tudo aberto (7 falhas) |
| M16 | apagar tudo sem conferir a assinatura (dados mudaram em outra aba) | e2e apagar tudo com outra aba |
| M17 | `Date.now() \| 0` ao gravar | só o e2e do carimbo (a primeira versão do teste NÃO pegou: o valor truncado ainda cabia na faixa; o teste "carimbo é a hora real" foi acrescentado e agora pega) |
| M18 | restauração engole o erro de gravação (parcial) | e2e restaurar com disco cheio |
| A5 | `apagarItem` ignora `esperado` (achado do atacante) | unit `armazenamento.test` (2, com IndexedDB falso); e2e "Apagar" na aba B depois de editar na A |
| M20 | classe de invisíveis antiga (sem Hangul, braille vazio, tags, U+034F, U+061C, U+180B-D) | unit `armazenamento.test` (tabela de invisíveis); o e2e não pega sozinho |
| M21 | texto sem glifo aceito pela validação | unit `armazenamento.test` (2) |
| M24 | `prepararImportacao` volta a usar objeto (`vistos = {}`): id `constructor` dá "id repetido" falso | unit `armazenamento.test` |
| M25 | fuso `+99:99` aceito em `formatarData` | unit `restauro.test` |
| M26 | rótulo longo em "Exportar backup" (quebra em 2 linhas em 320) | e2e aviso de apagar em 320 (altura ≤ 48 px) |

Observações
- M8 só passou a ser pego depois de contar chamadas a `Armazenamento.apagarItem`: apagar duas vezes é idempotente no banco, então contar `delete` não bastava.
- M14 e M15 provam o teste visual: com os casos difíceis semeados (e-mail de 120 caracteres sem espaço, frase de 200, data de backup de 300 caracteres, tudo aberto ao mesmo tempo), o defeito plantado derruba o teste de rolagem lateral/estouro.
- A5 a M27 (leva curta, 02/11/2026): rodados com `python3 tools/mutar.py A5 M20 ... M27`; todas pegas. M27 e o teste de Enter: com um só campo de texto o Enter já envia o formulário mesmo sem botão associado, então o teste guarda contra quem bloqueie o Enter, não contra a perda do `form=`.

## 0.3.0 (idiomas e países)

Rodada de 06/12/2026 com `python3 tools/mutar.py N1 ... N14` (cada defeito numa cópia de nome único fora do repositório; Chrome headless). Todas pegas, nenhuma exigiu teste novo depois da rodada. N15 a N45 vieram da rodada de correções do mesmo dia (tabela abaixo). N13 e N14 rodam o grupo `idioma` (unitários + `tests/e2e/idioma.e2e.mjs`).

| # | Defeito plantado | Quem pegou |
|---|---|---|
| N1 | `t` sem cair no pt-BR (chave ausente no idioma em uso) | unit `idioma.test` (critério 7) |
| N2 | idioma incompleto entra em uso (`completo` sempre verdadeiro) | unit `idioma.test` (critérios 2 e 4); e2e `idioma.e2e` (3 falhas nos testes do aparelho em en-US, es-MX e pt-PT) |
| N3 | plural sem a forma exata (`"0"` não vence a regra do Intl) | unit `idioma.test` (critério 6) e `restauro.test` ("traz 0 itens") |
| N4 | moeda fixa em BRL em vez da do país | unit `formatos.test` (critério 9, perfil de país em dólar) |
| N5 | dígito verificador do CPF aceito errado (só o primeiro conferido) | unit `pais.test` (tabela de CPF) |
| N6 | `aplicar` não troca atributo (`aria-label`, `placeholder`, `title`, `alt`) | unit `idioma.test` (aplicar) |
| N7 | frase solta no código (`mostrar("Backup exportado.")`) | unit `textos.test` (critério 13: texto solto e chave sem uso) |
| N8 | chave sobrando no pt-BR | unit `textos.test` (chave que ninguém usa e `en`/`es` desalinhados) |
| N9 | `en` com chave a mais | unit `textos.test` (catálogos alinhados) |
| N10 | frase solta no HTML (`data-t` removido de um título) | unit `textos.test` (HTML) |
| N11 | data do restauro convertida para o fuso do aparelho (sem `timeZone: "UTC"`) | unit `formatos.test` e `compat.test` (trocam o `TZ` do processo) |
| N12 | valor passado a `t` lido como chave | unit `idioma.test` (critério 5) |
| N14 | `.banner` sem `overflow-wrap` (e-mail de 120 caracteres no aviso de apagar, catálogo `en` 40% mais longo) | unit `css.test`; e2e `idioma.e2e` (3 falhas, uma por tamanho de tela) |

Observações
- N6 só vale como mutação se a troca deixar o código válido: a primeira versão apagava a instrução e quebrava a sintaxe (todos os arquivos de teste falhavam por isso, não pelo defeito); passou a trocar por `void 0;`.
- N11 só é pego porque os testes trocam `process.env.TZ` (o Node refaz o fuso em execução). No fuso UTC do contêiner, sem essa troca, o defeito passava.
- M26 passou a mudar o catálogo (`backup.exportar`), porque o rótulo agora vem de lá; continua pego pelo e2e do aviso de apagar em 320.

### Rodada de correções (06/12/2026): N15 a N45

N1 a N14 rodadas de novo depois das correções: todas pegas (N1 agora só pelo teste que apaga uma chave do catálogo já em uso, porque idioma incompleto nem entra mais em uso; N2 pelos mesmos testes do critério 2 e 4 e pelo e2e).

| # | Defeito plantado | Quem pegou |
|---|---|---|
| N15 | `t` com duas passadas de `interpolar` | unit `idioma.test` ("numa passada só") |
| N16 | `completo` aceita valor que não é texto (número, array, `null`) | unit `idioma.test` (idioma pronto só se bater com o pt-BR; `completo` sem referência) |
| N17 | idioma com chave a mais ou a menos entra em uso | unit `idioma.test` (3 falhas, inclui `aplicar` com `en` sem uma chave) |
| N18 | idioma com marcador diferente entra em uso | unit `idioma.test` (marcador `{limit}`, `t` que não lança) |
| N19 | `aplicar` troca texto bom por chave crua | unit `idioma.test` (catálogos vazios) |
| N20 | `aplicar` sem `aria-description` e afins | unit `idioma.test` |
| N21 | `idioma.js` lança sem `window.Idiomas` | unit `idioma.test` (carrega num contexto sem `Idiomas`) |
| N22 | verificador não exige forma obrigatória de plural | unit `textos.test` (catálogo desalinhado e plural por idioma) |
| N23 | `Formatos.moeda` com zero negativo | unit `formatos.test` |
| N24 | `Formatos.moeda` aceita `NaN` | unit `formatos.test` |
| N25 | CNPJ formatado sem maiúsculas | unit `pais.test` |
| N26 | CNPJ minúsculo não vale | unit `pais.test` |
| N27 | `validarCpf` em `src/app.js` | unit `textos.test` (critério 12) |
| N28 | `data-pix` no `index.html` | unit `textos.test` (critério 12) |
| N29 | `.campo-cep` no `estilo.css` | unit `textos.test` (critério 12) |
| N31 | `setAttribute("aria-label", ... "barra")` | unit `textos.test` (5a) |
| N32 | `alert("ok")` | unit `textos.test` (5a) |
| N33 | `"3 itens"` no código | unit `textos.test` (5b) |
| N34 | `texto-tecnico` com motivo de uma palavra | unit `textos.test` (5c) |
| N35 | `content:"Fechar"` no CSS | unit `textos.test` (5d) |
| N36 | `<input type="button" value="Enviar">` | unit `textos.test` (5e) |
| N37 | `<meta name="description" content="App legal">` | unit `textos.test` (5e) |
| N38 | `<h1 data-marca>Meu App</h1>` (diferente do `<title>`) | unit `textos.test` (5f) |
| N39 | frase solta no `sw.js` | unit `textos.test` (5g) |
| N40 | `t("item." + "salvo")` | unit `textos.test` (5h, e também 5b pela pontuação) |
| N41 | `idioma.js` carregado depois de quem o usa | unit `ordem.test` |
| N42 | `app.js` sem `Idioma.aplicar(document)` | unit `ordem.test` |
| N43 | `apagar.js` com a palavra de confirmação fixa (`"APAGAR"`) | unit `ordem.test` (nenhum literal igual à palavra do catálogo) |
| N44 | pt-BR sem a forma `many` do plural | unit `textos.test` (plural por idioma) |
| N45 | `item.salvo` e `item.apagado` trocados entre si no pt-BR | só o e2e `pecas.e2e` (11 falhas); nenhum unit, de propósito: um teste que fixasse os textos duplicaria o catálogo |

Observações
- N1 virou defesa em profundidade: com a regra nova de idioma pronto, a queda no pt-BR só acontece se uma chave sumir do catálogo depois de escolhido (o teste do critério 7 apaga a chave na mão).
- N40 também é pega pela regra de pontuação (`"item."` parece frase); a regra 5h sozinha é provada pelo exemplo de `conferirChaves` em `textos.test`.
- N45: nenhum teste unitário pega, e isso é decisão registrada; quem pega é o e2e, que conta com os textos reais do pt-BR na tela.

## 0.5.0 (leva 1: regras do Repositório)

| Mutante | Quem pega |
|---|---|
| Pular sem `preventDefault` (o link troca o `#`) | e2e "Pular" (3 de 3 falham) |
| `main` sem `tabindex="-1"` | e2e "Pular" (3 de 3 falham) |
| Conferências (relógio, `.only`, links, rede) | cada uma tem teste contra exemplo com o defeito em `tests/conferencias.test.mjs` |
| Caso sem nenhum `assert`; `skip` sem prazo, vencido ou longo; módulo de `src/` sem teste; `TZ` com erro de grafia; data de fim de mês errada; espaço invisível colado; arquivo de exemplo sem motivo; CASCO ou página inicial acima do teto | cada conferência tem exemplo com o defeito em `tests/conferencias2.test.mjs` (leva 2) |
| Pulo eterno disfarçado (`{ skip }`, `{"skip": true}`, `test["skip"](`, `test.skip` com `(` na linha de baixo, `//` em texto), prazo falso em comentário ou texto, data 2026-12-32 | `regra 9: a conferência pega o pulo eterno disfarçado` (`conferencias2.test.mjs`) |
| `let CASCO`, spread, `.concat`, crase, lista vazia lidos como 0 KB | `regra 92: CASCO que não dá para ler` |
| `t.test` sem assert; `(t, done)` sem assert; assert pelo `createRequire`; `test.mock` perdido; mensagem `fn.apply` no `assert.ok` | `regra 7: o caso sem nenhum assert...` (exemplos rodados com o preparo) |
| Módulo "testado" só por comentário, lista ou mensagem; exceção citando `tests/apoio/` ou arquivo que não é de teste | `regra 13: menção em comentário ou em texto solto...` |
| U+2028, U+2029, U+FE0F, U+180B colados num teste | `invisível colado` (`conferencias2.test.mjs`) |

Cada linha acima foi provada rodando o teste novo contra os módulos da leva 2 sem a correção: 5 testes falham; com a correção, passam.

## 0.5.0 (leva 3: regras de interface)

| Mutante | Quem pega |
|---|---|
| O1 rascunho guarda a senha | unit `rascunho` |
| O2 rascunho nunca vence | unit `rascunho` |
| O3 envio sem trava | unit `envio` e e2e regra 5 |
| O4 chave ignora o relógio que voltou | unit `envio` |
| O5 `sw.js` assume sozinho ao instalar | unit `sw` |
| O6 aviso de versão recarrega sozinho | unit `atualizacao` |
| O7 aviso de versão já na primeira visita | unit `atualizacao` |
| O8 pede o armazenamento fixo a cada gravação | unit `persistencia` |
| O9 atalho do ícone que apaga | unit `atalhos-do-icone` |
| O10 recusa do convite vale 3 dias | unit `instalar` |
| O11 convida já no primeiro uso | unit `instalar` |
| O12 janela fecha sem perguntar | e2e `leva3` (regra 30) |
| O13 código do erro com o zero | unit `erro` |
| O14 registro do erro leva a mensagem | unit `erro` |
| O15 limite conta sem normalizar | unit `limite` |
| O16 limite não barra o clique | unit `limite` (o e2e não pega, de propósito: o clique barrado é medido no unit) |
| O17 nome sai sem NFC | unit `nome` |
| O18 colado: invisível não sai | unit `limpar-texto` |
| O19 dia vira por baixo do formulário aberto | unit `dia-vira` |
| O20 aviso de versão atrás da barra fixa | e2e `leva3` (regra 13) |
| O21 campo de item sem contador de limite | e2e `leva3` (regra 60) |
| O22 salvar não apaga o rascunho | e2e `leva3` (regra 4) |
| O23 item grava duas vezes no duplo envio | e2e `leva3` (regra 5) |
| O24 pede o armazenamento fixo ao abrir | e2e `leva3` (regra 15) |
| O25 `sw.js` sem o arquivo novo no CASCO | unit `sw` |

Todos pegos com `python3 tools/mutar.py O1 ... O25` (modos unit, e2e `leva3` ou os dois).

### Correções do ataque da leva 3 (22/12/2026)
Os 12 mutantes que sobreviveram ao ataque (R6, J2, J4, J5, X3, X4, X5, N3, T4, D4, G1, G2) agora morrem, mais 12 novos das correções (prefixo Q nos que repetiam número). Rodados com `python3 tools/mutar.py R6 J2 J4 J5 J6 X3 X4 X5 QN3 T4 D4 G1 G2 QA1 QA2 QA3 QM1 QM2 QM5 QM7 QM8 QM9`; cada mutante e o teste que o pega:

| Mutante | Quem pega |
|---|---|
| R6 edição grava rascunho de item novo (`ativo` sempre verdadeiro) | e2e `leva3` (M9 e R6: editar não vira rascunho) |
| J2 `close` não devolve o histórico | e2e `leva3` (regra 30, correções) |
| J4 caixa marcada não conta como escrito | e2e `leva3` (regra 30, correções) |
| J5 recarregar com a janela no histórico não limpa o estado | e2e `leva3` (regra 30, correções; espera o Voltar da janela anterior para não depender de tempo) |
| J6 fechar A e abrir B fecha B (popstate próprio não ignorado) | e2e `leva3` (regra 30, correções) |
| X3 registro de erro sem trava de laço | unit `erro` (X3) |
| X4 `tela` sem limpar no registro | unit `erro` (M6: a tela) |
| X5 JWT não mascarado | unit `erro` (tabela M6, com JWT curto: o "código longo" não o esconde) |
| N3 ("QN3") "DE PAULA" fica "de Paula" | unit `nome` |
| T4 senha passa pela limpeza de colar | unit `limpar-texto` |
| D4 vigia do dia sem o minuto | unit `dia-vira` (D4) |
| G1 atalho `#item-texto` não dá foco | e2e `leva3` (regra 21: conta as chamadas a `focus()`, porque o navegador também foca o alvo do `#` sozinho; a primeira versão do teste não pegava) |
| G2 aviso de pouco espaço nunca sai | e2e `leva3` (regra 15, correção: 85% avisa, 79% não) |
| QA1 caixas de mesmo name se misturam | unit `rascunho` (A1) |
| QA2 senha em `type=text` guardada | unit `rascunho` (A2) |
| QA3 lookbehind volta em `BR.js` | unit `navegadores` e `erro` |
| QM1 `sw.js` sem `cache: "reload"` | unit `sw` |
| QM2 Atualizar sem perguntar com texto digitado | e2e `leva3` (M2) |
| QM5 aviso do nome empurra o botão apertado | e2e `leva3` (M5, mouse) |
| QM7 hora do servidor nula vira 1970 | unit `dia-vira` (M7) |
| QM8 gravação conta em unidades UTF-16 | unit `limite` (M8) |
| QM9 rascunho velho fica depois de digitar durante a gravação | e2e `leva3` (M9) |

Observação: rodando dois `mutar.py` ao mesmo tempo a máquina fica lenta e testes de tempo (o "regra 5", o "regra 30") falham por atraso, não pelo mutante; cada mutante foi conferido sozinho (`--test-name-pattern`) antes de entrar na tabela.

## 0.5.0 (leva 4: acessibilidade)
Rodados com `python3 tools/mutar.py Y1 Y2 Y3 Y4 Y5 Y6 Y7 Y8 Y9 Y10 Y11 Y12 Y13`; cada mutante planta o defeito numa cópia do molde e a suíte indicada tem de falhar.

| Mutante | Quem pega |
|---|---|
| Y1 barra de ação volta a ser `group` (botão fora de região) | e2e `leva4` (36 nada solto; estrutura) |
| Y2 nome do app volta a ser `h1` no topo | e2e `leva4` (11: h1 fora do main) |
| Y3 sem a regra `:-webkit-autofill` | unit `acessibilidade` (73) e e2e `leva4` |
| Y4 letra do `.versao` a .6rem (10,2 px) | unit `acessibilidade` (79, texto do CSS) e e2e `leva4` (79, medida) |
| Y5 aviso falado sem esvaziar a região antes | unit `acessibilidade-pecas` e e2e `leva4` (o teste modela que texto igual por cima de texto igual não é falado; a primeira versão não pegava) |
| Y6 aviso falado não cancela o segundo tempo do aviso anterior | unit `acessibilidade-pecas` e e2e `leva4` |
| Y7 anúncio de tela move o foco na abertura | unit `acessibilidade-pecas` e e2e `leva4` |
| Y8 anúncio de tela guarda o foco do documento e não o link tocado | e2e `leva4` (clique sem foco no link) |
| Y9 título da tela sem `tabindex` | unit `acessibilidade-pecas` e e2e `leva4` |
| Y10 região do aviso falado sem `role="status"` | e2e `leva4` (estrutura) |
| Y11 `sw.js` sem o aviso falado no CASCO | unit (`sw`: todo script do index no casco) |
| Y12 `main` sem `h1` | e2e `leva4` (11) |
| Y13 contorno do campo com `--line` (menos de 3:1) | unit `acessibilidade` (75) |

### Correções do ataque da leva 4 (Z1 a Z36, `python3 tools/mutar.py Z1 ...`; Y8 passou a mexer na linha nova de `guardarFoco`)

| Mutante | Quem pega |
|---|---|
| Z1 aviso: não move a região para a janela | unit `acessibilidade-pecas` e e2e `leva4` (janela modal) |
| Z2 versão: role=status | unit `atualizacao` e e2e `leva4` (aviso de versão) |
| Z3 versão: não fala | unit `atualizacao` e e2e `leva4` (aviso de versão) |
| Z4 anuncio: não usa o botão tocado | e2e `leva4` (foco do Voltar com botão) |
| Z5 anuncio: não limpa foco antigo | e2e `leva4` (foco do Voltar com botão) |
| Z6 36: região viva acusada | e2e `leva4` (36 na tela e região viva na página bem montada) |
| Z7 36: botão em região viva isento | e2e `leva4` (36: botão em `role=status`) |
| Z8 82: cartão de ponto | e2e `leva4` (página bem montada com os nomes que eram falso positivo) |
| Z9 82: observação sobre a rua | e2e `leva4` (página bem montada com os nomes que eram falso positivo) |
| Z10 63: legenda de gráfico | e2e `leva4` (página bem montada com os nomes que eram falso positivo) |
| Z11 index: aviso com aria-live=off | e2e `leva4` (árvore de acessibilidade: região falada) |
| Z12 index: aviso com hidden | e2e `leva4` (árvore de acessibilidade: região falada) |
| Z13 index: aviso com aria-hidden | e2e `leva4` (árvore de acessibilidade: região falada) |
| Z14 css: so-leitor display:none | e2e `leva4` (árvore de acessibilidade: região falada) |
| Z15 pulo de nível não acusa | e2e `leva4` (exemplo com defeito da conferência) |
| Z16 só acusa estouro > 100 | e2e `leva4` (exemplo com defeito da conferência) |
| Z17 obrigatório que não diz passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z18 tabindex positivo passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z19 busca fora de role=search passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z20 controle solto (input) passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z21 aria-hidden com foco passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z22 hidden que não esconde passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z23 campo só com aria-label/sem nada passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z24 rótulo solto passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z25 nome lido diferente passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z26 nome de banner passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z27 texto transparente passa | unit `acessibilidade` (73 e 75) |
| Z28 estado de erro não medido | unit `acessibilidade` (73 e 75) |
| Z29 ::before passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z30 escuro não medido | e2e `leva4` (exemplo com defeito da conferência) |
| Z31 autocomplete errado passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z32 de outra pessoa passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z33 Enter aperta Cancelar passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z34 type errado passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z35 sem botão de enviar passa | e2e `leva4` (exemplo com defeito da conferência) |
| Z36 vale só 3+ caixas | e2e `leva4` (exemplo com defeito da conferência) |

Observação: Z1 a Z3 morrem também no unit; Z27 e Z28 (CSS) só no unit; todos os outros só no e2e `leva4`. P3 e P4 do ataque (link sem id e o resto do `history.state`) agora morrem no e2e `leva4`; P10 (`anunciarTela()` na abertura do `app.js`) segue vivo, como limite.

## 0.5.0 (leva 5: design)
Rodados com `python3 tools/mutar.py V1 V2 ... V88 U1 ... U30` (U10 foi tirado: a guarda `6 + n * 16 > bytes.length` do `lerIcoD110` é redundante, o `DataView` lança `RangeError` e a nota devolve o mesmo `{ erro }`; mutante equivalente). Cada mutante planta o defeito numa cópia do molde e a suíte indicada tem de falhar; rodei em três grupos ao mesmo tempo (a observação acima vale: o que falhou foi conferido pelo nome do teste que acusou, sempre o do defeito, nunca um de tempo). Sobreviveram na primeira rodada e foram corrigidos: V80 (faltava o exemplo "ação à esquerda, fora do fim do Z"), V28 e V79 (só o unit pega; a suíte do mutante estava marcada só e2e) e U29 (nenhum teste olhava `novidades.json` no CASCO).

| Mutante | Quem pega |
|---|---|
| U1 71: manifesto com paisagem travada passa | unit `design` (71 e 33) |
| U2 33: código de redirecionamento ruim passa | unit `design` (71 e 33) |
| U3 33: origem repetida passa | unit `design` (71 e 33) |
| U4 33: /* para o index com 200 passa | unit `design` (71 e 33) |
| U5 33: falta o 404.html passa | unit `design` (71 e 33) |
| U6 42: quatro opções já viram lista | unit `design` (42, 105) |
| U7 105: par que falha conta como ok | unit `design` (42, 105) |
| U8 105: cor quase cinza aceita | unit `design` (42, 105) |
| U9 110: .ico que mente o tamanho | unit `design` (110, .ico) |
| U11 98: quarta linha entra | unit `novidades` e e2e `leva5` (98) |
| U12 98: versão 1.10 menor que 1.9 | unit `novidades` e e2e `leva5` (98) |
| U13 98: primeiro uso não guarda a versão | unit `novidades` e e2e `leva5` (98) |
| U14 98: resposta ruim vira linhas | unit `novidades` |
| U15 98: Entendi não marca como visto | unit `novidades` e e2e `leva5` (98) |
| U16 98: chave sem o nome do app | unit `novidades` e e2e `leva5` (98) |
| U17 98: versão que ainda não saiu aparece | unit `novidades` |
| U18 98: as mais velhas primeiro | unit `novidades` |
| U19 98: falha de rede marca como visto | unit `novidades` e e2e `leva5` (98) |
| U20 98: cartão vazio ocupa lugar | e2e `leva5` (98: cartão vazio e linha comprida) |
| U21 98: linha comprida sem quebra | e2e `leva5` (98: cartão vazio e linha comprida) |
| U22 110: favicon.ico fora do head | e2e `leva5` (110: head do index.html) |
| U23 110: .ico sem sizes | e2e `leva5` (110: head do index.html) |
| U24 10: confirmar apagar deixa de ser outra tela | unit `design` (10: data-tela em cada bloco) e e2e `leva5` (tudo aberto) |
| U25 10: confirmar restauro deixa de ser outra tela | unit `design` (10: data-tela em cada bloco) |
| U26 10: aviso de sair sem salvar deixa de ser outra tela | unit `design` (10: data-tela em cada bloco) |
| U27 10: aviso de versão deixa de ser outra tela | unit `design` (10: data-tela em cada bloco) e e2e `leva5` (tudo aberto) |
| U28 10: convite de instalar deixa de ser outra tela | unit `design` (10: data-tela em cada bloco) |
| U29 98: novidades.json fora do CASCO | unit `design` (CASCO) |
| U30 110: favicon.ico fora do CASCO | unit `sw` (todo arquivo do index.html está no CASCO) |
| V1 2: rótulo longe do campo passa | e2e `leva5` (exemplo com defeito da conferência) |
| V2 2: título longe do texto passa | e2e `leva5` (exemplo com defeito da conferência) |
| V3 2: legenda longe da foto passa | e2e `leva5` (exemplo com defeito da conferência) |
| V4 3: texto justificado passa | e2e `leva5` (exemplo com defeito da conferência) |
| V5 3: número que não alinha à direita passa | e2e `leva5` (exemplo com defeito da conferência) |
| V6 3: título de coluna fora do alinhamento passa | e2e `leva5` (exemplo com defeito da conferência) |
| V7 3: três bordas esquerdas passam | e2e `leva5` (exemplo com defeito da conferência) |
| V8 10: dois cheios passam | e2e `leva5` (exemplo com defeito da conferência) |
| V9 10: perigo cheio passa | e2e `leva5` (exemplo com defeito da conferência) |
| V10 10: perigo sem cor passa | e2e `leva5` (exemplo com defeito da conferência) |
| V11 10: botão de texto sem sublinhado passa | e2e `leva5` (exemplo com defeito da conferência) |
| V12 10: alturas diferentes passam | e2e `leva5` (exemplo com defeito da conferência) |
| V13 10: cantos diferentes passam | e2e `leva5` (exemplo com defeito da conferência) |
| V14 11: campo sem rótulo passa | e2e `leva5` (exemplo com defeito da conferência) |
| V15 11: rótulo ao lado passa | e2e `leva5` (exemplo com defeito da conferência) |
| V16 11: campo além da tela passa | e2e `leva5` (exemplo com defeito da conferência) |
| V17 11: campo fora do formulário passa | e2e `leva5` (exemplo com defeito da conferência) |
| V18 11: campos sobrepostos passam | e2e `leva5` (exemplo com defeito da conferência) |
| V19 11: três campos na linha passam | e2e `leva5` (exemplo com defeito da conferência) |
| V20 11: dois que não andam juntos passam | e2e `leva5` (exemplo com defeito da conferência) |
| V21 11: formulário sem grupo passa | e2e `leva5` (exemplo com defeito da conferência) |
| V22 22: cor de sentido de enfeite passa | e2e `leva5` (exemplo com defeito da conferência) |
| V23 22: marca igual a sentido passa | e2e `leva5` (exemplo com defeito da conferência) |
| V24 22: aviso sem cor de sentido passa | e2e `leva5` (exemplo com defeito da conferência) |
| V25 22: aviso sem ícone passa | e2e `leva5` (exemplo com defeito da conferência) |
| V26 22: aviso sem palavra passa | e2e `leva5` (exemplo com defeito da conferência) |
| V27 22: cor e palavra que se contradizem passam | e2e `leva5` (exemplo com defeito da conferência) |
| V28 22: par de sentido abaixo do piso passa | unit `design` (exemplo com defeito) |
| V29 26: imagem sem tamanho passa | e2e `leva5` (exemplo com defeito da conferência) |
| V30 26: área sem altura mínima passa | e2e `leva5` (exemplo com defeito da conferência) |
| V31 26: pulo de 100 px passa | e2e `leva5` (exemplo com defeito da conferência) |
| V32 26: elemento que some passa | e2e `leva5` (exemplo com defeito da conferência) |
| V33 28: logo em imagem de pontos passa | e2e `leva5` (exemplo com defeito da conferência) |
| V34 28: srcset sem sizes passa | e2e `leva5` (exemplo com defeito da conferência) |
| V35 28: foto borrada passa | e2e `leva5` (exemplo com defeito da conferência) |
| V36 28: SVG de logo sem viewBox passa | e2e `leva5` (exemplo com defeito da conferência) |
| V37 28: SVG de logo com tamanho fixo passa | e2e `leva5` (exemplo com defeito da conferência) |
| V38 36: escuro sem color-scheme passa | e2e `leva5` (exemplo com defeito da conferência) |
| V39 36: claro com color-scheme escuro passa | e2e `leva5` (exemplo com defeito da conferência) |
| V40 36: cor igual nos dois temas passa | e2e `leva5` (exemplo com defeito da conferência) |
| V41 36: preto puro passa | e2e `leva5` (exemplo com defeito da conferência) |
| V42 36: branco puro passa | e2e `leva5` (exemplo com defeito da conferência) |
| V43 36: cartão que não sobe passa | e2e `leva5` (exemplo com defeito da conferência) |
| V44 36: destaque igual de saturado passa | e2e `leva5` (exemplo com defeito da conferência) |
| V45 36: contraste do tema passa | e2e `leva5` (exemplo com defeito da conferência) |
| V46 36: token ausente passa | e2e `leva5` (exemplo com defeito da conferência) |
| V47 38: linha comprida passa | e2e `leva5` (exemplo com defeito da conferência) |
| V48 38: linha curta com sobra passa | e2e `leva5` (exemplo com defeito da conferência) |
| V49 38: entrelinha fora de 1,5 a 1,7 passa | e2e `leva5` (exemplo com defeito da conferência) |
| V50 38: palavra que não quebra passa | e2e `leva5` (exemplo com defeito da conferência) |
| V51 42: grupo de uma opção passa | e2e `leva5` (exemplo com defeito da conferência) |
| V52 42: mais de cinco opções passa | e2e `leva5` (exemplo com defeito da conferência) |
| V53 42: sim ou não em rádio passa | e2e `leva5` (exemplo com defeito da conferência) |
| V54 42: grupo sem legend passa | e2e `leva5` (exemplo com defeito da conferência) |
| V55 42: toque pequeno passa | e2e `leva5` (exemplo com defeito da conferência) |
| V56 42: lista de poucas opções passa | e2e `leva5` (exemplo com defeito da conferência) |
| V57 42: lista de opções demais passa | e2e `leva5` (exemplo com defeito da conferência) |
| V58 42: lista sem rótulo passa | e2e `leva5` (exemplo com defeito da conferência) |
| V59 42: campo que filtra poucas opções passa | e2e `leva5` (exemplo com defeito da conferência) |
| V60 42: interruptor sem nome passa | e2e `leva5` (exemplo com defeito da conferência) |
| V61 42: opções que passam da largura passam | e2e `leva5` (exemplo com defeito da conferência) |
| V62 54: botão sem nome passa | e2e `leva5` (exemplo com defeito da conferência) |
| V63 54: ícone sozinho passa | e2e `leva5` (exemplo com defeito da conferência) |
| V64 54: aba sem nome à vista passa | e2e `leva5` (exemplo com defeito da conferência) |
| V65 54: desenho que não existe passa | e2e `leva5` (exemplo com defeito da conferência) |
| V66 54: nome em letra pequena passa | e2e `leva5` (exemplo com defeito da conferência) |
| V67 54: nome que passa da aba passa | e2e `leva5` (exemplo com defeito da conferência) |
| V68 54: palavra quebrada passa | e2e `leva5` (exemplo com defeito da conferência) |
| V69 54: toque pequeno passa | e2e `leva5` (exemplo com defeito da conferência) |
| V70 71: rolagem de lado passa | e2e `leva5` (exemplo com defeito da conferência) |
| V71 71: lista e detalhe empilhados passam | e2e `leva5` (exemplo com defeito da conferência) |
| V72 71: coluna que não rola passa | e2e `leva5` (exemplo com defeito da conferência) |
| V73 71: barras fixas comendo a janela passam | e2e `leva5` (exemplo com defeito da conferência) |
| V74 71: ação escondida passa | e2e `leva5` (exemplo com defeito da conferência) |
| V75 1: destaque demais passa | e2e `leva5` (exemplo com defeito da conferência) |
| V76 1: fundo pequeno passa | e2e `leva5` (exemplo com defeito da conferência) |
| V77 1: apoio demais passa | e2e `leva5` (exemplo com defeito da conferência) |
| V78 1: cor fora da paleta passa | e2e `leva5` (exemplo com defeito da conferência) |
| V79 1: par de papéis abaixo do piso passa | unit `design` (exemplo com defeito) |
| V80 5: ação fora do fim do Z passa | e2e `leva5` (exemplo com defeito da conferência) |
| V81 5: ação baixa passa | e2e `leva5` (exemplo com defeito da conferência) |
| V82 5: frase com artigo passa | e2e `leva5` (exemplo com defeito da conferência) |
| V83 7: número pequeno passa | e2e `leva5` (exemplo com defeito da conferência) |
| V84 7: número sem rótulo passa | e2e `leva5` (exemplo com defeito da conferência) |
| V85 30: topo sem título passa | e2e `leva5` (exemplo com defeito da conferência) |
| V86 33: título só com o código passa | e2e `leva5` (exemplo com defeito da conferência) |
| V87 47: ficha sem nome passa | e2e `leva5` (exemplo com defeito da conferência) |
| V88 48: botão Salvar nos ajustes passa | e2e `leva5` (exemplo com defeito da conferência) |

Observação: os V1 a V88 plantam o defeito na nota copiada (`tests/apoio/design/design-N.js`); o exemplo com defeito de `tests/e2e/leva5.e2e.mjs` (ou o teste de `tests/design.test.mjs`) tem de acusá-lo.

## 0.5.0 (ataque da leva 5)
Rodados um de cada vez com `python3 tools/mutar.py W1 ... W28` (a suíte `rapido5` roda o unit inteiro e só os testes do e2e `leva5` que o mutante mira, cerca de 1 minuto cada; a suíte inteira do e2e roda uma vez no fim). Os C1 a C15 do relatório do ataque são W1 a W15, W16 e W17 são o M3, W18 é o B7. Mais dois que rodei à mão e valem como prova: P6 (`favicon.ico` com o cabeçalho certo e a imagem zerada, morre no e2e `leva5`, B2) e P7 (W27). U15 mudou de texto (o `fechar.onclick` agora também devolve o foco), sem mudar o que ele prova.

| Mutante | Quem pega |
|---|---|
| W1 22: cor de sentido no fundo passa | e2e `leva5` (exemplo com defeito da conferência) |
| W2 22: cor de sentido na borda passa | e2e `leva5` (exemplo com defeito da conferência) |
| W3 71: largura da lista fora de 280 a 480 passa | e2e `leva5` (exemplo com defeito da conferência) |
| W4 71: página que rola além das colunas passa | e2e `leva5` (exemplo com defeito da conferência) |
| W5 71: detalhe escondido passa | e2e `leva5` (exemplo com defeito da conferência) |
| W6 28: imagem que não carregou passa | e2e `leva5` (exemplo com defeito da conferência) |
| W7 28: densidade da própria tela não confere | e2e `leva5` (exemplo com defeito da conferência) |
| W8 42: campo que filtra sem rótulo passa | e2e `leva5` (exemplo com defeito da conferência) |
| W9 42: lista com toque pequeno passa | e2e `leva5` (exemplo com defeito da conferência) |
| W10 42: interruptor com toque pequeno passa | e2e `leva5` (exemplo com defeito da conferência) |
| W11 10: cor que o navegador não leu passa | e2e `leva5` (exemplo com cor trocada por `banana`) |
| W12 36: token com transparência passa | e2e `leva5` (exemplo com defeito da conferência) |
| W13 1: cor de fundo que o navegador não leu passa | e2e `leva5` (exemplo com cor trocada por `banana`) |
| W14 3: três bordas no próprio main passam | e2e `leva5` (exemplo com defeito da conferência) |
| W15 11: campo que sai pela esquerda passa | e2e `leva5` (exemplo com defeito da conferência) |
| W16 10: botão cheio da barra fixa não conta com o do main | e2e `leva5` (exemplo com defeito da conferência) |
| W17 10: alternador (aria-pressed) conta como botão cheio | e2e `leva5` (exemplo que deve passar) |
| W18 1: tons -soft acusados como cor fora da paleta | e2e `leva5` (exemplo que deve passar: faixa de aviso numa tela curta) |
| W19 98: Entendi sem proteção contra falta de espaço | unit `novidades` (B3) |
| W20 98: JSON com formato errado marca como visto | unit `novidades` (B4) |
| W21 98: foco se perde depois de Entendi | unit `novidades` (B1) e e2e `leva5` |
| W22 98: Entendi em outra aba não fecha este cartão | unit `novidades` (B6) e e2e `leva5` (duas abas) |
| W23 98: cartão sem título à vista | unit `novidades` e e2e `leva5` (B12) |
| W24 26: cartão de novidades volta para o alto do main (empurra a página) | e2e `leva5` (26 com o JSON atrasado, nas cinco telas) |
| W25 71: barra de ação continua fixa no celular deitado | e2e `leva5` (medida da barra a 844×390) |
| W26 71: .barra-fixa não é barra para a conferência | e2e `leva5` (exemplo com defeito da conferência) |
| W27 10: data-tela do convite só em comentário | unit `design` (a checagem de código ignora comentário) |
| W28 10: pergunta Descartar? sem data-tela | unit `design` e e2e `leva3` |
| L6_1 segurança 12/111: limparTexto sem cortar antes de trocar (quadrático) | unit `seguranca` (200.000 letras) |
| L6_2 segurança 12: chave com prefixo `sk_` sai na mensagem de erro | unit `seguranca2` |
| L6_3 segurança 12: mensagem do navegador volta para a tela | unit `seguranca2` |
| L6_4 segurança 1: cabeçalho sem HSTS | unit `seguranca` |
| L6_5 segurança 3: `.env` fora do `.gitignore` | unit `seguranca` |
| L6_6 segurança 112: `security.txt` vencido | unit `seguranca` |
| L6_7 segurança 112: nota aceita prazo acima de 365 dias | unit `seguranca` |
| L6_8 privacidade 49: nota deixa passar chave herdada (`constructor`) | unit `privacidade` |
| L6_9 privacidade 43: nota não confere o começo do JPEG | unit `privacidade` |
| L6_10 privacidade 42: aviso não normaliza NFKC | unit `privacidade` |
| L6_11 privacidade 52: limpeza não apaga o que sai com o dado pessoal | unit `privacidade` |
| L6_12 privacidade 52: catálogo esquece o tema | unit `privacidade` |
| L6_13 privacidade 50: marca `busca-ok` tirada | unit `privacidade` |
| L6_14 privacidade 52: catálogo esquece o convite de instalar | e2e `leva6` (o navegador vê a chave fora do catálogo) |
| L6B_1 12: erro sem rk_ | unit `seguranca2`, `erro` |
| L6B_2 12: erro sem gho_ (gh[pousr]_ vira gh[pusr]_) | unit `seguranca2`, `erro` |
| L6B_3 12: erro sem github_pat_ | unit `seguranca2`, `erro` |
| L6B_4 12: erro sem xox | unit `seguranca2`, `erro` |
| L6B_5 12: erro sem pk_ | unit `seguranca2`, `erro` |
| L6B_6 12: credencial em endereço só na 1ª ocorrência (sem g) | unit `seguranca2`, `erro` |
| L6B_7 12: erro sem a chave AKIA | unit `seguranca2`, `erro` |
| L6B_8 12: limparTexto corta antes de limpar (segredo partido na borda) | unit `seguranca2`, `erro` |
| L6B_9 12: client_secret= e pwd= sem prefixo na lista | unit `seguranca2`, `erro` |
| L6B_10 112: limpar-texto volta ao \\s*\\n\\s* (quadrático) | unit `limpar-texto`, `seguranca` |
| L6B_11 111: conferência não acusa letra que cabe entre duas repetições | unit `limpar-texto`, `seguranca` |
| L6B_12 1: _headers sem includeSubDomains | unit `seguranca` |
| L6B_13 1: _headers com max-age=0 repetido | unit `seguranca` |
| L6B_14 1: _headers sem object-src | unit `seguranca` |
| L6B_15 1: <meta> do index.html sem object-src | unit `seguranca` |
| L6B_16 1: nota 1 não acusa script de http:// | unit `seguranca` |
| L6B_17 1: nota 1 não acusa style-src-elem com unsafe-inline | unit `seguranca` |
| L6B_18 1: nota 1 não acusa CSP frouxa em outro bloco | unit `seguranca` |
| L6B_19 3: .gitignore reabre o .env.production | unit `seguranca` |
| L6B_20 112: Policy de outro site no security.txt | unit `seguranca` |
| L6B_21 52: catálogo marca a sessão do convite como a que apaga | unit `privacidade` |
| L6B_22 52: catálogo troca o lugar da sessão do convite | unit `privacidade` |
| L6B_23 52: o cache marcado nunca é apagado | unit `privacidade` |
| L6B_24 52: falha engolida (parece limpo) | unit `privacidade` |
| L6B_25 52: a saída com sucesso nunca tira a marca | unit `privacidade` |
| L6B_26 52: a abertura nunca tira a marca | unit `privacidade` |
| L6B_27 52: outra aba não fecha ao sair (ouvinte) | unit `privacidade` |
| L6B_28 52: sair da conta não avisa as outras abas | unit `privacidade` |
| L6B_29 52: sessionStorage limpo no lugar errado (apaga no localStorage) | unit `privacidade` |
| L6B_30 52: conferência não vê guardar.setItem | unit `privacidade` |
| L6B_31 50: conferência não junta a chamada quebrada em linhas | unit `privacidade` |
| L6B_32 43: Adobe APP14 sai (cores CMYK) | unit `privacidade` |
| L6B_33 43: tabela de quantização com sobra passa | unit `privacidade` |
| L6B_34 43: bloco PNG com nome em maiúscula passa | unit `privacidade` |
| L6B_35 3: workflow sem gitleaks passa | unit `seguranca` |
| L6B_36 3: senha curta (8 letras com número) passa | unit `seguranca` |
| L6B_37 3: .jks e .keystore não são arquivo de chave | unit `seguranca` |
| L6B_38 e2e leva6: IndexedDB fora do catálogo não conta | e2e `leva6` |
| L6B_39 e2e leva6: cache fora do catálogo não conta | e2e `leva6` |

## 0.5.0 (levas 4b e 5b: acessibilidade e design que ficaram)

Rodados um por vez (`python3 tools/mutar.py P1 ... P41 S1 ... S22`), cada um numa cópia; todos morrem. Nos `P` e `S` a coluna diz qual suíte pega primeiro (a unitária roda sempre; pode haver mais de uma).

| Mutante | O que se planta | Pega |
|---|---|---|
| P1 | 70: aviso de versão não solta (`estilo.css`) | unit `leva4b5b` |
| P2 | 70: a barra solta vira relative (`estilo.css`) | unit `leva4b5b` |
| P3 | 70: barra fixa não solta (`estilo.css`) | e2e `leva4b` |
| P4 | 7: Ajuda não precisa ser a última (`acessibilidade-7.js`) | e2e `leva4b` |
| P5 | 7: duas Ajudas passam (`acessibilidade-7.js`) | e2e `leva4b` |
| P6 | 28: foco no botão que apaga passa (`acessibilidade-28.js`) | e2e `leva4b` |
| P7 | 28: clique duplo reabre a janela (`acessibilidade-28.js`) | e2e `leva4b` |
| P8 | 33: ícone igual em duas ações passa (`acessibilidade-33.js`) | e2e `leva4b` |
| P9 | 33: botão sem nome passa (`acessibilidade-33.js`) | e2e `leva4b` |
| P10 | 40: erro genérico passa (`acessibilidade-40.js`) | e2e `leva4b` |
| P11 | 40: formato sem exemplo passa (`acessibilidade-40.js`) | e2e `leva4b` |
| P12 | 54: delegação não avisa (`acessibilidade-54.js`) | e2e `leva4b` |
| P13 | 54: javascript: leva a lugar nenhum (`acessibilidade-54.js`) | e2e `leva4b` |
| P14 | 54: onclick por propriedade não é visto (`acessibilidade-54.js`) | e2e `leva4b` |
| P15 | 61: conta errada no resumo passa (`acessibilidade-61.js`) | e2e `leva4b` |
| P16 | 61: resumo fora do topo passa (`acessibilidade-61.js`) | e2e `leva4b` |
| P17 | 64: mesmo autocomplete passa (`acessibilidade-64.js`) | e2e `leva4b` |
| P18 | 64: digite novamente não é pedido de repetir (`acessibilidade-64.js`) | e2e `leva4b` |
| P19 | 69: o que coube também é acusado (`acessibilidade-69.js`) | e2e `leva4b` |
| P20 | 69: botão cortado passa (`acessibilidade-69.js`) | e2e `leva4b` |
| P21 | 70: a conferência não solta antes de olhar (`acessibilidade-70.js`) | e2e `leva4b` |
| P22 | 70: a vigia nunca solta (`acessibilidade-70.js`) | e2e `leva4b` |
| P23 | 74: aviso longe do botão passa (`acessibilidade-74.js`) | e2e `leva4b` |
| P24 | 85: formulário sem lugar do erro geral passa (`acessibilidade-85.js`) | e2e `leva4b` |
| P25 | 85: texto técnico duplicate passa (`acessibilidade-85.js`) | unit `leva4b5b` |
| P26 | 86: letra apagada sem aviso passa (`acessibilidade-86.js`) | e2e `leva4b` |
| P27 | 86: marca g guarda estado (`acessibilidade-86.js`) | e2e `leva4b` |
| P28 | 91: Esc que fecha duas passa (`acessibilidade-91.js`) | e2e `leva4b` |
| P29 | 91: Esc que não fecha passa (`acessibilidade-91.js`) | e2e `leva4b` |
| P30 | 91: o Esc chega às duas camadas (`acessibilidade-91.js`) | e2e `leva4b` |
| P31 | 22: tecla repetida apaga duas linhas (`acessibilidade-22.js`) | e2e `leva4b` |
| P32 | 61: um erro só também vira resumo (`acessibilidade-61.js`) | e2e `leva4b` |
| P33 | 64: senha também mostra o que digitou (`acessibilidade-64.js`) | e2e `leva4b` |
| P34 | 74: o erro some sozinho (`acessibilidade-74.js`) | e2e `leva4b` |
| P35 | 85: campo do erro sem aria-invalid (`acessibilidade-85.js`) | e2e `leva4b` |
| P36 | 28: confirmar apagar começa no apagar (`acessibilidade-28.js`) | e2e `leva4b` |
| P37 | 7: Ajuda com aria-hidden passa (`acessibilidade-7.js`) | e2e `leva4b` |
| P38 | 22: foco perdido não vai ao título (`acessibilidade-22.js`) | e2e `leva4b` |
| P39 | 69: título virou botão solto (`acessibilidade-69.js`) | e2e `leva4b` |
| P40 | 28 no molde: Janela.abrir deixa o foco no Apagar (`janela.js`) | e2e `leva4b` |
| P41 | 28 no molde: Janela.abrir ignora o autofocus (`janela.js`) | e2e `leva4b` |
| S1 | 8: cabeçalho não fica no topo (`design-8.css`) | e2e `leva5b` |
| S2 | 8: número à esquerda (`design-8.css`) | e2e `leva5b` |
| S3 | 8: cabeçalho fixo transparente (`design-8.css`) | e2e `leva5b` |
| S4 | 16: duas opções montam a barra (`design-16.js`) | e2e `leva5b` |
| S5 | 16: sete itens na barra (`design-16.js`) | e2e `leva5b` |
| S6 | 16: link de outro site passa (`design-16.js`) | unit `leva4b5b` |
| S7 | 16: colunas 1fr alargam a barra (`design-16.css`) | e2e `leva5b` |
| S8 | 16: o conteúdo fica por baixo do menu no computador (`design-16.css`) | e2e `leva5b` |
| S9 | 29: tempo que não é número vale (`design-29.js`) | e2e `leva5b` |
| S10 | 29: dois selos na mesma tela (`design-29.js`) | e2e `leva5b` |
| S11 | 29: id constructor nasce visto (`design-29.js`) | e2e `leva5b` |
| S12 | 29: selo vale 15 dias (`design-29.js`) | e2e `leva5b` |
| S13 | 40: faixa de 64 px no tablet (`design-40.css`) | e2e `leva5b` |
| S14 | 40: coluna do conteúdo alarga (`design-40.css`) | e2e `leva5b` |
| S15 | 60: Salvando… nunca sai (`design-60.js`) | e2e `leva5b` |
| S16 | 60: avisa ao sair sem nada a perder (`design-60.js`) | e2e `leva5b` |
| S17 | 60: o Salvo depois da falha não é falado (`design-60.js`) | e2e `leva5b` |
| S18 | 66: link com usuário e senha vale (`design-66.js`) | unit `leva4b5b` |
| S19 | 66: nome só de invisível dá iniciais vazias (`design-66.js`) | unit `leva4b5b` |
| S20 | 66: valor quebra a linha (`design-66.css`) | e2e `leva5b` |
| S21 | 66: coluna do meio alarga (`design-66.css`) | e2e `leva5b` |
| S22 | 66: nome sem reticências (`design-66.css`) | e2e `leva5b` |


### Correções do ataque das levas 4b e 5b (Q1 a Q34, `python3 tools/mutar.py Q1 ...`)
Os mutantes do ataque independente (Opus) que sobreviveram na primeira rodada, mais os das conferências novas. Cada um roda sozinho numa cópia e hoje morre; antes das correções todos os de Q1 a Q24 sobreviviam (Q25, Q26 já morriam e ficam de regressão). Q27 a Q34 são dos defeitos que a rodada de correções fechou.

| # | Mutante | Pega |
|---|---|---|
| Q1 | janela: Cancelar leva o foco mesmo sem data-perigoso (`janela.js`) | e2e `leva4b` |
| Q2 | css: corpo mantem o respiro com barras soltas (`estilo.css`) | e2e `leva4b` |
| Q3 | css: scroll-padding fica com barras soltas (`estilo.css`) | e2e `leva4b` |
| Q25 | barras: .a vale por .ab (`barras-soltas.mjs`) | unit `leva4b5b` |
| Q4 | barras: seletor soltas em qualquer lugar (`barras-soltas.mjs`) | unit `leva4b5b` |
| Q5 | opacity 0 passa (`acessibilidade-7.js`) | e2e `leva4b` |
| Q6 | visibility hidden passa (`acessibilidade-7.js`) | e2e `leva4b` |
| Q7 | inert passa (`acessibilidade-7.js`) | e2e `leva4b` |
| Q8 | coberta por outro elemento passa (`acessibilidade-7.js`) | e2e `leva4b` |
| Q9 | alertdialog feita a mao passa (`acessibilidade-28.js`) | e2e `leva4b` |
| Q10 | xlink:href nao lido (`acessibilidade-33.js`) | e2e `leva4b` |
| Q26 | hidden conta como uso (`acessibilidade-33.js`) | e2e `leva4b` |
| Q11 | data-acao em div passa (`acessibilidade-54.js`) | e2e `leva4b` |
| Q12 | href vazio passa (`acessibilidade-54.js`) | e2e `leva4b` |
| Q13 | div com papel sem tecla (keydown por propriedade) (`acessibilidade-54.js`) | e2e `leva4b` |
| Q14 | link para campo de outro form passa (`acessibilidade-61.js`) | e2e `leva4b` |
| Q15 | erro em caixa hidden conta (`acessibilidade-61.js`) | e2e `leva4b` |
| Q16 | ondrop nao visto (`acessibilidade-64.js`) | e2e `leva4b` |
| Q17 | campo escondido acusado (`acessibilidade-64.js`) | e2e `leva4b` |
| Q18 | th cortado passa (`acessibilidade-69.js`) | e2e `leva4b` |
| Q19 | role=alert cortado passa (`acessibilidade-69.js`) | e2e `leva4b` |
| Q20 | classe fica ligada depois da conferencia (`acessibilidade-70.js`) | e2e `leva4b` |
| Q21 | sticky dentro de caixa que rola acusado (`acessibilidade-70.js`) | e2e `leva4b` |
| Q22 | campo nao volta ao valor (`acessibilidade-86.js`) | e2e `leva4b` |
| Q23 | foco preso no que fechou passa (`acessibilidade-91.js`) | e2e `leva4b` |
| Q24 | menu nao e camada (`acessibilidade-91.js`) | e2e `leva4b` |
| Q27 | 40: a dica junto esconde o erro (ids juntados) (`acessibilidade-40.js`) | e2e `leva4b` |
| Q28 | 64: campo fora de <form> passa (`acessibilidade-64.js`) | e2e `leva4b` |
| Q29 | 28: Cancelar desligado passa (`acessibilidade-28.js`) | e2e `leva4b` |
| Q30 | barras: -webkit-sticky não vale (`barras-soltas.mjs`) | unit `leva4b5b` |
| Q31 | barras: :root.barras-soltas não vale (`barras-soltas.mjs`) | unit `leva4b5b` |
| Q32 | barras: nav.topo (tag com classe) não vale (`barras-soltas.mjs`) | unit `leva4b5b` |
| Q33 | alvo: AbortSignal.timeout passa (`alvo-navegadores.mjs`) | unit `leva4b5b` |
| Q34 | 40: o erro sem marca vira o primeiro id (`acessibilidade-40.js`) | e2e `leva4b` |

## 0.6.0 (mutantes L7, `python3 tools/mutar.py L7-1 ... L7-25`)
Os 25 mutantes de blocos, cartão de horário, 404.html, aviso perto, barras soltas, teto de peso e catálogo do aparelho foram pegos (unit `leva7` e outras, e2e `leva7`; o L7-11, L7-13, L7-24 e L7-25 só pela unidade, o L7-1, L7-3, L7-5, L7-6, L7-10, L7-14 a L7-22 só pelo e2e).

## 0.6.1 (mutantes L7-26 a L7-37, `python3 tools/mutar.py L7-26 ... L7-37`)
Os 12 foram pegos pelo e2e `leva7` (o L7-37 também pelo unit `leva7`). Os quatro primeiros eram os que sobreviveram ao ataque da 0.6.0: L7-26 (`[hidden]` não esconde o aviso, antes M25), L7-27 (ramo "digitando" sem aviso, antes M27), L7-28 e L7-29 (limite das barras soltas e barra sticky, antes M17 e M18). O L7-10 (hora em cima do corpo) foi atualizado para o CSS novo do `.horario`. Do ataque, M11 e M12 (duração e valor do cartão) agora morrem no teste "dado torto"; ficaram de fora M28 (teto do CASCO no mutante) e M30 (`nao-achou` sem idioma), que o pedido não incluía.

## 0.7.0 (mutantes SN1 a SN28, `python3 tools/mutar.py SN1 ... SN28`)
Backup com senha. Cada um planta o defeito numa cópia; "unit" = `tests/senha.test.mjs` (e as outras), "e2e" = `tests/e2e/senha.e2e.mjs`. Resultado da rodada de 25/12/2026 na tabela abaixo.

| # | Defeito plantado | Quem pegou |
|---|---|---|
| SN1 | GCM sem autenticar o cabeçalho (sem `additionalData` nos dois lados) | unit `senha` (segunda implementação e adulteração do cabeçalho); e2e `senha` |
| SN2 | voltas baixas (1000 em vez de 600000) | unit `senha`; e2e `senha` (8 falhas) |
| SN3 | sal fixo | unit `senha` (sal novo a cada cópia); e2e `senha` |
| SN4 | iv fixo | unit `senha` (o e2e não pega sozinho) |
| SN5 | senha errada grava (devolve cópia vazia como se tivesse aberto) | unit `senha`; e2e `senha` (7 falhas) |
| SN6 | voltas sem teto | unit `senha`; e2e `senha` (cabeçalho estranho) |
| SN7 | voltas sem piso | unit `senha`; e2e `senha` |
| SN8 | cópia cifrada acima do limite sai | unit `senha` (o e2e não pega) |
| SN9 | senha de 7 caracteres vale | unit `senha` (tabela da regra); e2e `senha` |
| SN10 | senha sem NFC | unit `senha` (NFC e NFD) |
| SN11 | importar não reconhece o cifrado | unit `senha`; e2e `senha` |
| SN12 | cifrado dentro de cifrado passa | unit `senha` |
| SN13 | AAD sem a versão do app | unit `senha`; e2e `senha` |
| SN15 | (saiu na 0.7.1: a regra mudou e o mutante foi trocado pelo SN35) | |
| SN16 | tamanho da senha em unidades UTF-16 (emoji vale 2) | unit `senha` (tabela) |
| SN17 | campo com erro sem `aria-invalid` | e2e `senha` |
| SN18 | erro de senha sem `scrollIntoView` | e2e `senha` (tela baixa); a primeira troca do mutante não aplicava (texto do trecho errado) e foi corrigida |
| SN19 | erro de senha sem foco no campo | e2e `senha` |
| SN20 | a senha vai para o `localStorage` | unit `privacidade 52` (catálogo do que o app grava no aparelho) e e2e `senha` |
| SN21 | as duas senhas não precisam ser iguais | e2e `senha` |
| SN22 | fechar o bloco não apaga a senha digitada | e2e `senha` |
| SN23 | Mostrar senha não troca o tipo do campo | e2e `senha` |
| SN24 | campo sem `autocomplete="new-password"` | e2e `senha` |
| SN25 | campo de senha vira texto aberto | e2e `senha` |
| SN26 | cancelar deixa o arquivo esperando senha | e2e `senha` (a primeira versão do teste NÃO pegava; o clique depois de cancelar foi acrescentado e agora pega) |
| SN27 | senha errada fecha o bloco (sem nova tentativa) | e2e `senha` |
| SN28 | cópia sem senha vira cifrada (caixa ignorada) | e2e `senha` |

O SN14 (cabeçalho sem conferir o tamanho do sal) saiu: com sal ou iv de tamanho errado a chave ou a autenticação já falham e dá a mesma recusa, então a conferência de tamanho não mudava nada e foi retirada do código (equivalente). Para rodar com o CASCO acima do teto (ver CHANGELOG), a rodada subiu o teto do CASCO nos testes de peso só dentro da cópia de trabalho e voltou depois.

## 0.7.1 (achados do ataque e da revisão visual da 0.7.0)
Os sobreviventes do ataque (B, E, F, J, O, P, S) e os defeitos que as correções fecham. Suíte `senha` (unitários e `tests/e2e/senha.e2e.mjs`). `python3 tools/mutar.py SN29 SN30 ...` (com `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`).

| Mutante | Defeito plantado | Quem pega |
|---|---|---|
| SN29 | a resposta tardia da derivação vale depois de Cancelar ou de outro arquivo | e2e `senha` (arquivo de 5 milhões de voltas; três testes) |
| SN30 | cancelar deixa o botão Abrir desabilitado | e2e `senha` |
| SN31 | restaurar outro arquivo durante a derivação não descarta a tentativa | e2e `senha` |
| SN32 | abrir sem "Abrindo…" | e2e `senha` |
| SN33 | Enter nos campos de senha não exporta | e2e `senha` |
| SN34 | `importar` não confere sal de 16 e iv de 12 bytes | unit `senha` |
| SN35 | a regra da senha conta espaços e invisíveis | unit `senha` (tabela) e e2e |
| SN36 | campo de abrir sem `aria-required` | e2e `senha` |
| SN37 | `aria-invalid` some em vez de voltar a `false` | e2e `senha` |
| SN38, SN39 | dica fora do `aria-describedby` (senha-1, senha-abrir) | e2e `senha` |
| SN40 | ligar a senha sem `scrollIntoView` nos dois campos | **sobrevive de propósito**: no Chromium o `focus()` já centra o campo e os dois cabem; o teste "ao ligar a senha com a tela baixa" fica como guarda do resultado, não da linha |
| SN41 | sal tirado de `Date.now()` | unit `senha` (Date.now fixo) |
| SN42, SN43 | senha aparada ou cortada em 64 caracteres | unit `senha` (a segunda implementação em `node:crypto`) |
| SN44 | senha no endereço (hash) | e2e `senha` |
| SN45 | senha no console | e2e `senha` |
| SN46 | Exportar não desabilita durante a derivação | e2e `senha` |

## 0.7.2 (SN47 a SN59)
Achados do reataque da 0.7.1. Suíte `senha`. `python3 tools/mutar.py SN47 SN48 ...` (com `PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers`).

| Mutante | Defeito plantado | Quem pega |
|---|---|---|
| SN47 | Esc só vale dentro do bloco (não no documento) | e2e `senha` (foco solto no body) |
| SN48 | Abrir deixa o foco cair no body | e2e `senha` |
| SN49 | Exportar deixa o foco cair no body | e2e `senha` |
| SN50 | leitura de arquivo antigo vale (`onload`) | e2e `senha` |
| SN51 | erro de leitura de arquivo antigo vale (`onerror`) | e2e `senha` |
| SN52 | abrir sem `.catch` | e2e `senha` |
| SN53 | o catch deixa "Abrindo…" no aviso | e2e `senha` |
| SN54 | o fim do abrir apaga o aviso do exportar | e2e `senha` |
| SN55 | o fim do exportar apaga o aviso do abrir | e2e `senha` |
| SN56 | Enter vale em Mostrar senha e em Cancelar | e2e `senha` |
| SN57 | Enter no campo exporta com a derivação em andamento | e2e `senha` |
| SN58, SN59 | U+115F e U+FFA0 contam como caractere da senha | unit `senha` (tabela) |

## 0.8.0: resumo no topo (`RS1` a `RS12`)

| Mutante | Defeito plantado | Quem pega |
|---|---|---|
| RS1 | `Resumo.montar` aceita qualquer id | e2e `leva8` (ids inválidos) |
| RS2 | valor NaN ou infinito vira moeda | e2e `leva8` (valor torto) |
| RS3 | título entra como HTML | e2e `leva8` (HTML vira texto) |
| RS4 | detalhe e período sem `overflow-wrap:anywhere` | unit `leva8` (CSS) e e2e `leva8` (texto de 120 letras) |
| RS5 | detalhe vazio continua à vista | e2e `leva8` (atualizar) |
| RS6 | `atualizar` troca também o que não veio | e2e `leva8` (atualizar) |
| RS8 | `src/resumo.js` fora do CASCO | unit `leva8` e `sw` |
| RS9 | detalhe e período com cor sem contraste | e2e `leva8` (contraste nos dois temas) |
| RS10 | valor sem `aria-live` | e2e `leva8` |
| RS11 | período mostra o texto cru, sem o catálogo | e2e `leva8` |
| RS12 | resumo sem `aria-labelledby` | e2e `leva8` |

Peso sem perda (CA-1 e CA-2): os arquivos são binários, o `mutar.py` troca texto; a prova é a execução dos testes `leva8` com os `.woff` e PNG da 0.7.2 (vermelho: CA-1 e CA-2 falham por tamanho) e com os novos (verde).

## 0.8.1: valor do resumo, menores do ataque (`RV1` a `RV13`)

| Mutante | Defeito plantado | Quem pega |
|---|---|---|
| RV1 | valor volta a `overflow-wrap:anywhere` (sem `nowrap`) | unit `leva8` e `leva81` (CSS). No navegador é equivalente: com o tamanho encolhido o valor cabe e `anywhere` só age quando não cabe; o teste do CSS é quem guarda |
| RV2 | valor sem o encolher pela largura do cartão | unit `leva81` e e2e `leva81` (14 falhas: 160, 195, 320 e 390 px) |
| RV3 | teto do valor em `px` | e2e `leva81` (cresce com a letra) |
| RV4 | tamanho não depende do tamanho do texto (`--n` não posto) | e2e `leva81` (curto maior que longo) |
| RV5 | cartão sem `container-type` | unit e e2e `leva81` |
| RV6 | `atualizar` escreve sempre | e2e `leva81` (MutationObserver) |
| RV7, RV8, RV9 | `texto(false)` vira "false"; `texto(NaN)` vira "NaN"; `texto(0)` vira vazio | e2e `leva81` |
| RV10 | `Formatos.numero` devolve `-0` | unit `leva81` e e2e `leva81` |
| RV11 | `Formatos.numero` só trata o zero exato | unit `leva81` (o que arredonda para zero) |
| RV12 | arquivo da fonte do título errado | e2e `leva81` (`document.fonts`) e unit (links e peso) |
| RV13 | detalhe escrito mesmo igual | e2e `leva81` |

## 0.8.2: piso do valor do resumo (`RW1` a `RW5`; `RV1` a `RV3` acompanharam o CSS novo)

| Mutante | Defeito plantado | Quem pega |
|---|---|---|
| RW1 | valor sem o piso de 1 rem | e2e `leva82` (6 falhas: tamanho abaixo de 16 px) |
| RW2 | número pode quebrar (spans sem `nowrap`) | unit `leva81` e e2e `leva82` |
| RW3 | espaço do R$ volta a ser U+00A0 | e2e `leva82` (piso: o R$ não desce para a linha de baixo) |
| RW4 | fator de 0,55 para 0,4 (valor longo não cabe em uma linha a 320 px) | e2e `leva82` |
| RW5 | valor sem rolagem própria (passa do cartão a 160 px) | e2e `leva82` |

## 0.9.0: cinco peças de tela (`CP1` a `CP12`, `FA1` a `FA22`, `IM1` a `IM7`, `PV1` a `PV13`, `LC1` a `LC4`, `LC6`, `LC7`)

Todos rodam `tests/leva9.test.mjs` (sem navegador) e, se ele não pegar, `tests/e2e/leva9.e2e.mjs`. Os marcados "e2e" foram provados só no navegador (`leva9e` no `tools/mutar.py`), porque o teste sem navegador também os pega pelo texto do CSS e o navegador é a prova do comportamento. Um mutante de `LC5` (regra `min-width:0` do par do cartão) foi tirado: a regra era redundante (o `dd` com `overflow-wrap:anywhere` já encolhe) e saiu do CSS.

| Mutante | Defeito plantado | Quem pega |
|---|---|---|
| CP1, FA1 | peça aceita qualquer id | e2e (RangeError) |
| CP4, FA18, FA21 | passo sem título, aviso sem nome ou sem id entra | e2e |
| CP6, FA19 | mesma lista reescreve a tela (o foco se perde) | e2e CA-5 e CA-9 |
| CP9, FA20, IM5 | texto do usuário entra como HTML | e2e (nenhum `img`, texto igual ao digitado) |
| CP10 | lista sem número | e2e CA-2 |
| CP11, IM6, LC3, LC4 | texto longo sem quebra | e2e (160 a 1280 px, texto fora da caixa) |
| CP12, PV12 | arquivo fora do `index.html` ou do CASCO | unit |
| FA2, FA3 | botão sem o nome do item | e2e CA-7 |
| FA4 | "Ler e responder" com preenchimento | e2e CA-7 |
| FA5, FA6 | foco depois de marcar visto vai a lugar nenhum ou ao título escondido | e2e CA-8 |
| FA7 | marcar visto não fala | e2e CA-8 |
| FA8, FA9, FA10 | erro ao marcar: sem mensagem, sem foco de volta, botão desligado (o teste tira o foco antes da falha) | e2e CA-8 |
| FA11, FA12 | relê sempre; faixa aberta não relê | e2e CA-9 |
| FA13, FA14 | resposta velha vence; leitura em andamento traz o aviso de volta | e2e CA-9 |
| FA15, FA16 | aviso novo não é falado; primeira leitura é falada | e2e CA-10 |
| FA17 | falha ao ler apaga a tela | e2e CA-9 |
| FA22 | título da faixa no singular com texto de plural | e2e CA-10 |
| IM1, IM2, IM7 | item de menu sem href, com `javascript:` ou sem título não lança | e2e CA-11 |
| IM3 | dica sem o token cinza | e2e (cor medida) |
| IM4 | item sem altura mínima de 44 px | e2e (item sem dica) |
| PV1, PV10, PV11 | prévia sem "até", singular no plural, zero sem frase própria | unit CA-12 |
| PV2, PV3, PV4, PV5 | destaque passa do total, zero aparece, decimal arredonda para cima, texto numérico vale | unit CA-12 |
| PV7, PV8 | confirmação neutra continua em perigo; rótulo do app ignorado | e2e CA-13 |
| PV9 | `Apagar` sem opções vira neutro (regressão) | e2e CA-13 |
| PV13 | o foco da confirmação não começa em Cancelar | e2e CA-13 |
| LC1 | valor e data podem quebrar | e2e (e unit) |
| LC2 | valor sem rolagem própria (passa do cartão a 160 px) | e2e |
| LC6 | link com cara de botão volta a ficar sublinhado | e2e CA-3 |

## 0.9.1: correções do ataque e da revisão visual da 0.9.0 (`RA2` a `RA25`; o RA1, "clique repetido chama `marcarVisto` de novo", é defesa dupla: o botão pendente já está desligado, então o mutante não muda nada que se veja)

Rodam `tests/leva91.test.mjs` (sem navegador) e, se ele não pegar, `tests/e2e/leva91.e2e.mjs` (`leva91` no `tools/mutar.py`).

| Mutante | Defeito plantado | Quem pega |
|---|---|---|
| RA2 | redesenho religa o botão pendente (o clique repetido chama `marcarVisto` de novo) | e2e M1 |
| RA3, RA4 | foco não acompanha o aviso; foco perdido vai ao body | e2e M2 (faixa) |
| RA5, RA6 | foco do Comece por posição; tudo feito deixa o foco no link escondido | e2e M2 (Comece) |
| RA7, RA8 | id NaN ou repetido entra | e2e m1 |
| RA9 | `haNovidade` que lança lança | e2e m2 |
| RA10, RA11, RA12 | erro fica depois que o aviso some; erro escondido não é falado; `marcarVisto` mudo prende o botão | e2e m4 |
| RA13, RA14 | `Dom.endereco` aceita `http:` e `//`; aceita controle | unit (tabela) |
| RA15, RA16 | item de menu com endereço ruim lança; Comece aceita `javascript:` | e2e m5 |
| RA17 | faixa remove o aviso pelo nome e não pelo id | e2e m12 (N15) |
| RA18 | confirmação neutra não devolve o foco | e2e m8 |
| RA19 | valor do resumo sempre com foco | e2e V9 |
| RA20 | "Marcar como visto" vazado | e2e V8 |
| RA21, RA22, RA23 | Histórico volta a parágrafo; menu sem seta; menu colado no botão seguinte | e2e V5 e V6 |
| RA24 | tela estreita sem menos recuo (palavra partida em 160 e 195 px) | e2e V1 e V2 |

## 0.10.0: atualização que chega e termos proibidos (rodada de 25/12/2026, um por vez com `python3 tools/mutar.py AT1 ...`)
Cada defeito foi plantado numa cópia. "unit" = `tests/atualizacao-padrao.test.mjs`, `sw.test`, `atualizacao.test` e `seguranca.test` (ou `termos.test` nos TP); "e2e" = `tests/e2e/atualizacao-real.e2e.mjs`.

| # | Defeito plantado | Quem pegou |
|---|---|---|
| AT1 | registro sem `updateViaCache: "none"` | unit (CA-100-1); e2e (`registration.updateViaCache`) |
| AT2 | ativar sem apagar os caches velhos | unit `sw` (ativar apaga); e2e (só o cache novo existe) |
| AT3 | recarrega no `controllerchange` sem ninguém pedir | unit (CA-100-6) e `atualizacao`; e2e (a outra aba mantém a marca) |
| AT4 | sem `reg.update()` ao voltar para a aba | unit (CA-100-4); e2e (o aviso não chega: Timeout) |
| AT5 | `skipWaiting()` na instalação | unit `sw` e CA-100-5; e2e (a versão nova tem de ficar esperando e o cache em uso ficar) |
| AT6 | sem `clients.claim()` | unit (CA-100-5); e2e (a primeira aba não é controlada, 3 falhas) |
| AT7 | `fetch` com `caches.match` global | unit (CA-100-3); e2e (cache de outro nome, criado antes, com a página velha: o reload mostrava a velha) |
| AT8 | `fetch` sem `ignoreSearch` | unit (CA-100-3); e2e (offline em `/?origem=pwa`) |
| AT9 | Atualizar com a marca velha do `clients.claim` (o defeito achado na 0.9.1) | unit (CA-100-6); e2e (o toque recarrega a versão velha) |
| AT10 | `reg.update()` sem tratar a falha de rede | unit (CA-100-4); e2e (servidor que derruba a conexão: a rejeição solta vira erro da página) |
| AT11 | `_headers` sem `no-cache` no `/sw.js` | unit (CA-100-2) só: o servidor do e2e não lê o `_headers` (a spec seção 2 diz isso) |
| AT12 | `install` com `.catch(() => {})` (casco incompleto aceito) | unit (CA-100-5, o install tem de rejeitar); e2e (versão com `src/demo.js` 404 virava aviso) |
| AT13 | rede que falha fora do casco vira o `index.html` | unit (CA-100-5); e2e (offline, `fetch` fora do casco resolvia em vez de dar erro de rede) |
| TP1 | termos sem ignorar acento | unit `termos` (palavra inteira e lista) |
| TP2 | termos sem palavra inteira (`incorrida` casa) | unit `termos` (2) |
| TP3 | varredura só do catálogo pt-BR | unit `termos` (catálogo es com o termo) |
| TP4 | HTML sem varredura de texto | unit `termos` (2) |
| TP5 | `exceto` ignorado | unit `termos` (2) |
| TP6 | `exceto` da chave base não libera `k[one]`/`k[other]` | unit `termos` (plural) |
| TP7 | atributo em maiúscula (`TITLE=`) não é lido | unit `termos` (HTML) |
| TP8 | `content` do meta (qualquer ordem) não é lido | unit `termos` (HTML) |
| TP9 | atributo sem aspas não é lido | unit `termos` (HTML) |
| TP10 | arquivo `termos*.json` com nome torto não acusa | unit `termos` (configuração) |
| TP11 | `idiomas` com código inexistente não acusa | unit `termos` (configuração) |
| TP12 | JSON inválido sem o nome do arquivo | unit `termos` (configuração) |

Antes de existir o código novo, na 0.9.1: o teste do fluxo real falha em "voltar à aba mostra o aviso" (Timeout de 20 s) e o teste CA-100-6 falha no `SKIP_WAITING` que não foi enviado.

## 0.11.0: prévia do PDF (`python3 tools/mutar.py PD1 PD2 ...`)
Cada linha: o resultado da rodada de 25/12/2026 está no relatório da entrega; "pegou" = unit (`tests/previa-pdf.test.mjs`) ou e2e (`tests/e2e/previa-pdf.e2e.mjs`) falha.

| # | Defeito plantado | Quem pega |
|---|---|---|
| PD1 | o blob URL não é revogado ao fechar | unit (CA-110-5); e2e (`URL.revokeObjectURL` espiado) |
| PD2 | `pdfViewerEnabled` ausente promete iframe | unit (tabela de camadas) |
| PD3 | iframe sempre, sem detecção | unit; e2e (forçado falso mostra iframe) |
| PD4 | renderizador que falha não cai para "Ver o PDF" | unit (CA-110-3); e2e |
| PD5 | chamada dupla não fecha a anterior | unit (CA-110-6); e2e |
| PD6 | `gerarEPrevia` não desabilita o botão | unit (CA-110-7); e2e |
| PD7 | `gerarEPrevia` sem trava de toque duplo | unit; e2e (a geração roda uma vez) |
| PD8 | Compartilhar aparece sempre | unit (tabela de `canShare`) |
| PD9 | nome do arquivo sem sanitizar | unit (`download` e `File` com o nome limpo) |
| PD10 | erro de geração sem aviso junto do botão | unit; e2e |
| PD11 | o foco não volta ao botão | unit; e2e (Esc devolve o foco) |
| PD12 | "Ver o PDF" sem `noopener` | unit; e2e (`window.opener`) |
| PD13 | título de 120 caracteres sem quebra | e2e (medidas em 320) |
| PD14 | o botão Fechar não fecha | unit; e2e |
| PD15 | CSP sem `frame-src blob:` | e2e (iframe bloqueado, erro de console) |
| PD17 | botões da janela de 30 px | e2e (alvos de 44 px) |
| PD18 | título entra por `innerHTML` | unit (peça sem `innerHTML`; título hostil) |
| PD19 | o foco não fica preso na janela | e2e (Tab e Shift+Tab) |
| PD20 | Esc e Voltar não passam pela `Janela` | e2e (Voltar fecha) |
| PD21 | `gerarEPrevia` perde o ícone e o `data-t` do botão | unit (botão com `<svg>` e `<span data-t>`); e2e |
| PD22 | o erro antigo continua ao recomeçar | unit; e2e |
| PD23 | foco perdido não volta ao botão na falha | unit |
| PD24 | topo da janela deixa de ser fixo | e2e (844x390, 640x400, 160x320: título e Fechar à vista) |
| PD25 | geração que acaba depois de sair da tela abre a janela | unit |
| PD26 | geração sem limite de tempo | unit (`limite`) |
| PD27 | renderizador que não desenha nada não cai | unit |
| PD28 | renderizador que trava não tem limite | unit |
| PD29 | foco fica no `body` quando a prévia sai | unit |
| PD30 | blob vazio aceito | unit |
| PD31 | qualquer objeto com `size` vale como blob | unit |
| PD32 | nome com extensão dupla (`a.pdf.`, `a.pdf .pdf`) | unit (tabela de nomes) |
| PD33 | nome reservado do Windows só sem extensão | unit |
| PD34 | nome sem limite de 120 bytes | unit |
| PD35 | nome com U+061C | unit |
| PD36 | cancelar o compartilhar vira erro | unit |
| PD37 | `aoSalvar` que lança vira erro solto | unit (`unhandledRejection`) |
| PD38 | botão que já estava `aria-disabled` volta habilitado | unit |
| PD39 | blob `text/html` segue com o tipo errado | unit |
| PD40 | "Ver o PDF" fora da faixa de ações, antes do Salvar | unit (ordem) |
| PD41 | região das páginas sem `tabindex` | unit |
| PD42 | faixa de ações deixa de ser fixa (Salvar sai da tela) | e2e (telas baixas) |



## 0.12.0: último backup, lembrete e Conferir um backup (CF1 a CF25)

Rodados com `python3 tools/mutar.py CF1 ... CF25` no código final: os 37 mutantes foram pegos (nenhum sobreviveu). "unit" = `npm test`; "e2e" = só o e2e de conferir, que roda quando o unit não pega.

| Mutante | O que muda | Quem pegou |
|---|---|---|
| CF1 | conferir que grava (localStorage direto na peça) | unit |
| CF2 | aceita arquivo corrompido (sem conferir o selo) | unit |
| CF3 | confia no total declarado em vez de contar | unit |
| CF4 | marca backup feito ao só abrir a tela | e2e |
| CF5 | dias com toISOString().slice | unit |
| CF6 | lembrete só depois de 8 dias | unit |
| CF7 | lembrete ignora a dispensa | unit |
| CF8 | selo que não olha os dados | unit |
| CF9 | instante lixo vale | unit |
| CF10 | versão comparada como texto | unit |
| CF1b | conferir que grava por caminho que a leitura do código não vê | e2e |
| CF1c | conferir que apaga um item do aparelho (IndexedDB) | e2e |
| CF11 | item inválido passa | unit |
| CF12 | aparelho mostrado igual ao backup | unit |
| CF3b | não confere o total declarado (só o selo) | unit |
| CF13 | peça sob demanda vira estática | unit |
| CF4b | marca backup feito ao exportar com senha recusada | e2e |
| CF4c | restaurar conta como backup feito | e2e |
| CF14 | exportar sem selo | unit |
| CF5b | dias contados em horas (sem calendário) | unit |
| CF15 | exportar sem totais | unit |
| CF6b | lembrete com 6 dias | unit |
| CF6c | nunca fez backup lembra mesmo sem dados | unit |
| CF16 | cancelar leva o foco ao Restaurar | e2e |
| CF7b | dispensa volta no dia seguinte | unit |
| CF7c | dispensar não grava | e2e |
| CF17 | resultado velho não sai ao escolher outro arquivo | e2e |
| CF8b | selo que olha só o começo do arquivo | unit |
| CF18 | conferir abre o Restaurar (confirmação que grava) | e2e |
| CF9b | instante no futuro vale | unit |
| CF19 | resultado sem quebra de linha longa | e2e |
| CF20 | a peça não baixa o restauro (Restaurar sem a peça) | e2e |
| CF21 | senha errada do Conferir não fica junto do campo | e2e |
| CF22 | peça que falha ao baixar fica presa (sem tentar de novo) | e2e |
| CF23 | resultado sem foco | e2e |
| CF24 | resultado centrado sem descontar a barra (começo cortado em tela baixa) | e2e |
| CF25 | peças dinâmicas rodam fora de ordem (sem `async = false`) | e2e |

## 0.12.0, 2º commit: correções do ataque e da revisão visual (CG1 a CG24)

Rodados com `python3 tools/mutar.py CG1 ... CG24` (51 mutantes, `CG1e`, `CG1f`, `CG1g` e `CG13c` repetem os de unit só pelo e2e para provar que o comportamento também é pego): todos pegos. Cinco sobreviveram na 1ª rodada e ganharam teste: **CG3c** (dia comparado em UTC: 22h em São Paulo + 3 h; teste `M3` com `timezoneId`), **CG17** (sem o piso em 0 dias com o relógio um dia à frente), **CG18** e **CG22** (versão do arquivo sem o limite de 32 letras), **CG24** (comparação de versão sem o terceiro número). Os nomes `Z1`, `Z2`, `Z15` do ataque estão nos testes `Z1 e Z2` e `Z15 e B2`; `Z5`, `Z6` e `Z7` não vieram com definição: ver CHANGELOG.

| Mutante | O que muda | Quem pegou |
|---|---|---|
| CG1, CG1b, CG1c | carregador marca pronta sem conferir o registro; peça que falhou fica no cache; peça de outra versão vale | unit (`M4`: carregador) |
| CG1e, CG1f, CG1g | os mesmos, só pelo navegador | e2e (`M1`, `M4`) |
| CG1d | versão errada sem o aviso "Versão nova pronta" | e2e (`M4`) |
| CG2, CG2b, CG2c | sem limite de profundidade; limite de 100 mil ou 400 níveis | unit (`M2`: 20.000 e 300 níveis) |
| CG2d | `versaoApp` por `String()` | unit (`M2`: `toString`/`valueOf`) |
| CG2e | leitor do arquivo sem `try/catch` | unit (`M2`: leitor) |
| CG3, CG3b, CG3c | o dia não vira sozinho; vira e nada se refaz; dia comparado em UTC | e2e (`M3`, 2 testes) |
| CG4 | lembrete ignora o aparelho vazio | unit (`B5`) |
| CG5, CG5b, CG5c | sem selo de versão nova vira "versão antiga"; limite invertido; ">" no lugar de ">=" | unit (`B2`) |
| CG6, CG6b | outra aba exporta e esta não percebe; dados mudam e o lembrete não se refaz | e2e (`B6`, `B5`) |
| CG7, CG7b | conferência velha vence a troca de arquivo; trocar de arquivo não fecha a conferência | e2e (`B4`, `CA-11`) |
| CG8, CG8b, CG8c | herdeiro sem `contar`; listas sem contagem sem aviso; lista vazia avisada | unit (`B8`) |
| CG9, CG9b | "Nada foi gravado" no fim; sem o próximo passo | unit (`Visual 1`) |
| CG9c | "Nada foi gravado" sem destaque | e2e (`Visual 1 e 3`) |
| CG10, CG10b, CG10c | lembrete sem o botão que leva ao backup; com "Marcar como visto"; faixa sem rótulo próprio | e2e (`Visual 2`, `CA-4`) |
| CG11 | aviso âmbar do painel volta a 4,51:1 | unit (`Visual 3`) |
| CG12, CG12b, CG12c | grava "último backup" antes de ler os dados, antes do download, ou mesmo se o clique falhar | e2e (`Z1 e Z2`) |
| CG13, CG13b | Restaurar recusa selo ruim; `Backup.importar` recusa arquivo sem selo | unit (`Z15`) |
| CG13c | Restaurar recusa selo ruim | e2e (`Z15 e B2`) |
| CG14, CG14b | "Backup exportado" sem o convite; "nunca" com o texto antigo | unit (`B1 e B3`) |
| CG15 | peça com a versão esquecida | unit (`M4`: registro) |
| CG16 | total declarado não conferido quando falta o selo | unit (`CA-8`) |
| CG17 | sem o piso em 0 dias (relógio à frente) | unit (`CG17`) |
| CG18, CG22 | versão do arquivo sem o limite ou sem limpar | unit (`CG18`) |
| CG19, CG20, CG21, CG23 | instante não inteiro vale; dispensa com lixo vale; totais conta não-lista; motivo sem limite | unit (`CA-3`, `CA-12`, `CA-9`) |
| CG24 | comparação de versão sem o terceiro número | unit (`CG24`) |

## Correções do 3º commit (CH1 a CH26)
Rodados com `python3 tools/mutar.py CH1 ... CH26` (suíte `lembrete`: `tests/lembrete.test.mjs` e `tests/e2e/lembrete.e2e.mjs`): todos pegos. O `CH4` sobreviveu na 1ª rodada (o teste digitava texto, e com texto digitado a demonstração já mantém o campo) e ganhou teste com um item aberto para editar.

| Mutante | O que muda | Quem pegou |
|---|---|---|
| CH1, CH2, CH3 | salvar, apagar item ou Apagar tudo não avisa o lembrete | e2e (A1) |
| CH5, CH6 | a gravação não avisa as outras abas; a aba não as ouve | e2e (A1, duas abas) |
| CH7 | o lembrete não ouve `dados-gravados` | e2e (A1) |
| CH8, CH9, CH10, CH11, CH12 | "Fazer backup agora" volta a ser link com `#`; sem foco; sem rolar; muda a rota; seção sem `tabindex` | e2e (A2) |
| CH13, CH14, CH15 | botão de ação não é o cheio; "Dispensar" continua cheio; `aoLer` perdido na normalização | e2e (A5, A2) |
| CH16 | restaurar passa a contar como backup | e2e (A5) |
| CH17, CH18, CH19 | peça sem limite de tempo; 30 s em vez de 10 s; promessa que não respondeu fica presa | e2e (A3) |
| CH20, CH21, CH22 | sem "Carregando…"; "Carregando…" sobra; frase de falha comum no lugar de "Sem resposta" | e2e (A3) |
| CH23 | registro velho da peça não apagado antes de baixar | e2e (X2) |
| CH24, CH25, CH26 | exportar sem conferir a profundidade; fronteira deslocada em um nível; frase errada para chave proibida | unit (A4) |

## 0.13.0: saídas iguais, aba velha e teto do dinheiro (CI1 a CI14)
Rodados um por vez com `python3 tools/mutar.py CI1 ... CI14` (suítes `ciu`, `cia` e `cis`: a suíte sem navegador e, se ela não pegou, o e2e de aba velha ou de saídas iguais): todos pegos. `CI11` foi escrito errado na 1ª vez (equivalente, não mudava nada) e `CI12` sobreviveu até o teste passar a exigir o texto do link codificado. O `M18` ganhou o texto novo do restaurar.

| Mutante | O que muda | Quem pegou |
|---|---|---|
| CI3 | sem a conferência da `rev` | unit (`E1b`) |
| CI4 | restaurar não atualiza a `rev` | unit (`E4a e E4b`) |
| CI5 | a mescla apaga o campo pesado | unit (`CA-9`) |
| CI6 | o Exportar não passa pela validação do Restaurar | unit (`CA-20`) |
| CI7, CI8 | teto com 1 centavo a mais; teto de outro valor | unit (`CA-18`, `CA-19`, `CA-21`, Regra C) |
| CI13 | `rev` sempre 1 | unit (`CA-8`, `E1a`) |

## 0.13.0, 2º commit: token composto, painel que acompanha e saídas iguais mais duras (CJ1 a CJ33)
Rodados um por vez com `python3 tools/mutar.py CJ1 ... CJ33` (suítes `ciu`, `cia` e `cis`: a suíte sem navegador e, se ela não pegou, o e2e de aba velha ou de saídas iguais). Resultado: todos pegos. `CJ4` (o painel sem ouvir `dados-gravados`: o canal entre abas cobria), `CJ20` (o `innerText` de elemento escondido devolve o texto) e `CJ33` (a leitura lenta era a de outro leitor) sobreviveram na 1ª rodada e ganharam teste (e2e sem `BroadcastChannel`, `isVisible` da nota e leitura lenta por bandeira). O `CI3` e o `CI10` foram reescritos para o código novo (a troca não se aplicava mais) e seguem pegos.

| Mutante | O que muda | Quem pegou |
|---|---|---|
| CJ1 | confere só a `rev` (sem o `atualizadoEm`) | unit (`A2`) |
| CJ2, CJ3 | Apagar item e Editar guardam só a `rev` | e2e (`A2`, aba 0.12.0) |
| CJ4, CJ5, CJ6 | o painel não ouve `dados-gravados`, outra aba nem a virada do dia | e2e (`A1`) |
| CJ9 | Exportar sem conferir o tamanho do arquivo | unit (`M2`) |
| CJ12, CJ13 | emoji vai ao PDF sem aviso; quebra de linha antes da troca | unit (emoji no PDF) |
| CJ14, CJ15 | leitor de PDF sem `/Count`; ignora texto em `TJ` | unit (leitor de PDF) |
| CJ16, CJ17 | soma própria no CSV com `+=` e com `reduce` | unit (só o registro soma) |
| CJ18, CJ19 | CSV sem marcar o cancelado; some a cobrança sem `vence` | unit (`M3`) |
| CJ20 a CJ23 | sem nota do cancelado, sem confirmação falada, sem confirmação visível, formulário colado no cartão | e2e (`M3`, `B6`, margem) |
| CJ24, CJ25 | Exportar sem a guarda só sem senha / só com senha | e2e (`B2`) |
| CJ27, CJ28 | recusa de itens demais e aba velha sem dizer o que fazer | unit (`B3`, texto da aba velha) |
| CJ29, CJ30, CJ31 | escritor novo (função, seta) fora do inventário; outro arquivo abre o banco | unit (`CA-14`) |

## 0.13.0, 3º commit: bytes do backup, texto mantido, PDF em WinAnsi (CK)
Os mutantes `M23`, `CH4`, `CJ9`, `CJ10`, `CJ11`, `CJ12` e `CJ26` tiveram o trecho de código atualizado (o texto trocado mudou de lugar); a defesa é a mesma.
| mutante | o que planta | quem pega |
|---|---|---|
| CK1 | Exportar mede caracteres e não bytes UTF-8 | unit (`M1`, acentos no teto) |
| CK2, CK3 | Recarregar de item apagado perde o texto / sem a frase nova | e2e (`B4`) |
| CK5, CK6 | PDF sem o mapa WinAnsi / código deslocado | unit (`M3`, pdftotext e leitor próprio) |
| CK11, CK12 | o aviso de 90% apaga o "Item salvo." / volta a dizer "antes de chegar" | e2e (`B3`) |
| CK13, CK14 | CSV soma com `s = s + Number(...)` / com for-of e `+=` | unit (só o registro soma) |
| CK16 | leitor próprio de PDF lê como latin1 | unit (`M3`) |

## T-2: prazos (PZ1 a PZ16, `python3 tools/mutar.py PZ1 ... PZ16`; todos pelo unit `tests/prazos.test.mjs` e `tests/pais.test.mjs`)
| mutante | o que planta |
|---|---|
| PZ1 | soma de meses passa do fim do mês (31/01 + 1 mês) |
| PZ2, PZ3 | feriado ou sábado conta como dia útil |
| PZ4 | legal: 90 e 30 dias trocados |
| PZ5 | antecedência da garantia de 31 dias |
| PZ6 | prazo prometido para hoje só aparece amanhã |
| PZ7 | `diasUteisA` conta um dia a menos |
| PZ8 | Consciência Negra feriado também antes de 2024 |
| PZ9 | data 30/02 aceita |
| PZ10 | garantia com fim antes do início aceita |
| PZ11 | prazo digitado antes do chamado aceito |
| PZ12 | chamado resolvido ainda aparece como Decisão |
| PZ13 | garantia vencida ontem ainda avisa |
| PZ14 | Sexta-feira Santa um dia depois |
| PZ15 | número fracionário de dias aceito |
| PZ16 | `diasUteisA` sem teto de dias |

## T-3 (dados e backup, `python3 tools/mutar.py T3-1 ...`; escopo `t3`: testes de dados; `t3e2e`: também `tests/e2e/dados.e2e.mjs`)

Todas pegas na rodada de 28/12/2026 (T3-39 só passou na 1ª rodada: o teste trocava o 1º caractere do base64 e o tipo já barrava; o teste passou a trocar um caractere do meio). T3-40 e T3-26 são pegas pelo e2e (banco real e botão Exportar).

| # | Defeito plantado |
|---|---|
| T3-1 | limite: o 6º passa (> no lugar de >=) |
| T3-2 | limite ignorado na transação |
| T3-3 | plano grátis guarda 6 |
| T3-4 | podeCadastrarItem aceita o 6º |
| T3-5 | data aceita ano 0000 |
| T3-6 | data aceita 30 de fevereiro |
| T3-7 | comprovante de 3 MiB cabe |
| T3-8 | JPEG de 2 bytes passa |
| T3-9 | tipo declarado não confere com o conteúdo |
| T3-10 | SVG aceito (tipo na lista e sem conferir o conteúdo) |
| T3-11 | garantia com fim e meses juntos |
| T3-12 | garantia com fim antes do início |
| T3-13 | protocolo de 61 cabe |
| T3-14 | apagar item deixa as garantias |
| T3-15 | apagar item deixa o chamado ligado a um item que não existe |
| T3-16 | desfazer não religa os chamados |
| T3-17 | desfazer esquece que tinha mais itens (veio do pago) |
| T3-18 | desfazer por cima de registro existente |
| T3-19 | apagar tudo só apaga os itens |
| T3-20 | assinatura de tudo só olha os itens |
| T3-21 | backup com garantia de item que não está |
| T3-22 | gravar registro sem conferir o pai |
| T3-23 | restaurar só devolve os itens |
| T3-24 | restaurar com a mesma rev em todos |
| T3-25 | selo da conferência volta à constante do molde |
| T3-26 | Exportar só leva os itens |
| T3-27 | recebimento antes da compra aceito |
| T3-28 | texto sem normalizar aceito |
| T3-29 | Dados não limpa o texto |
| T3-30 | instante com Date.now()|0 |
| T3-31 | meses até 601 |
| T3-32 | gravar registro sem conferir a rev |
| T3-33 | apagar registro sem conferir a rev |
| T3-34 | comprovantes sem teto de quantidade |
| T3-35 | campo em branco não apaga |
| T3-36 | desligar chamado não desliga |
| T3-37 | linha do tempo do mais velho para o mais novo |
| T3-38 | compra sem durável aceita |
| T3-39 | base64 sem conferir |
| T3-40 | o banco volta à versão 1 (lojas novas não são criadas) |
| T3-41 | limite não vale no desfazer |
| T3-42 | apagar chamado deixa os comprovantes |

| PT1 | ics: vírgula sem escapar | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT2 | ics: ponto e vírgula sem escapar | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT3 | ics: quebra de linha vira linha do arquivo | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT4 | ics: linha longa sem dobrar | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT5 | ics: dia inclusivo vira intervalo vazio (DTEND = início) | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT6 | ics: controles passam | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT7 | valor: ponto decimal aceito | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT8 | 'Já resolvi' não grava | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT9 | Apagar tudo deixa as decisões vistas | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT10 | erro de campo sem scrollIntoView | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT11 | erro de campo sem aria-invalid | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT12 | erro de campo sem foco | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT13 | foto guarda o arquivo original (com EXIF) | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT14 | foto sem limite de 1600 px | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT15 | busca sem tirar acento | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT16 | 'disse' entra como HTML | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT17 | dias úteis aceita zero | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT18 | plano grátis com 6 itens | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT19 | menu sem aria-current | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT20 | decisão só no dia seguinte ao prazo | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT21 | salvar deixa o rascunho renascer | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT23 | Recarregar de item apagado perde o texto digitado | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |
| PT24 | aba velha sem aria-invalid no campo (item) | testes das telas (`tests/telas-prazos`, unit `ics`/`valor`/`prazos`); provado com `tools/mutar.py` |

## Leva de correções da T-7 e dossiê (manuais, em cópia; cada um confirmado como mudança de comportamento antes)
Parte A: os 15 testes novos de `tests/e2e/correcoes-t7.e2e.mjs` rodaram contra a cópia do código anterior (`b789699`): 15 falharam, 0 passaram (`# pass 0 / # fail 15`); com a correção, 15 passam. Parte B: mutantes em `src/dossie.js`, todos pegos por `tests/dossie.test.mjs` (`node --test`):
| id | mutante | pego por |
|---|---|---|
| DS1 | margem ignora `P.util` (linha 200 pt mais larga) | pior caso (40 W, protocolo de 60) e paginação, 2 falhas |
| DS2 | `esc` sem escapar parênteses e barra | texto hostil, 2 falhas |
| DS3 | `limpo` sem tratar emoji | texto hostil, 1 falha |
| DS4 | `limpo` sem tirar invisíveis | teste de invisíveis, 1 falha (achou também U+202A a U+202E sem tratamento, corrigido) |
| DS5 | linha do tempo em ordem inversa | conteúdo do dossiê, 2 falhas |
| DS6 | `startxref` errado | estrutura do PDF, 2 falhas |
| DS7 | título sem ficar junto da linha seguinte | paginação sem título órfão, 1 falha |
| DS8 | `par` volta a imprimir `false` ("Item: false") | teste de "Item: false", 1 falha |
| DS9 | garantia sem o tipo | conteúdo, 7 falhas |
| DS10 | quebra de linha por caractere, não por palavra | teste de palavras, 3 falhas |

## T-8: plano e cobrança pela Play (`python3 tools/mutar.py PL1 ... PL17`, com `CDV_PURCHASE_DIR` apontando para o pacote 13.20.0 desempacotado)
Cada defeito numa cópia; suíte `pl` = `tests/plano.test.mjs` + `tests/cobranca-real.test.mjs`; `ple` = também o e2e. Rodada de 29/12/2026: PL1 a PL17 pegos (PL1 a PL16 pela suíte unitária; PL17 só pelo e2e, 6 falhas). PL9 só foi pego depois de o teste de ciclo inválido passar a olhar o que chega à loja (antes passava por acaso: a loja de teste lançava erro). Um 18º mutante (descartar resposta velha guardando "ativo") era equivalente e saiu.
| id | mutante |
|---|---|
| PL1 | relógio para trás recua a maior data vista |
| PL2 | assinatura que a Play não renovou continua paga |
| PL3 | carência não conta como pago |
| PL4 | consulta velha apaga a compra recém-feita |
| PL5 | erro do initialize da peça vira "nenhuma assinatura" |
| PL6 | acknowledge que não termina conta como confirmado |
| PL7 | na web o plano vem pago |
| PL8 | falha de rede no restaurar diz "Não achamos assinatura" |
| PL9 | ciclo inválido vira pedido |
| PL10 | preço escrito no catálogo |
| PL11 | compra pendente conta como assinatura |
| PL12 | ciclo lido errado (período) |
| PL13 | a web baixa a cobrança |
| PL14 | workflow roda a cada push de ramo |
| PL15 | plugin com versão solta |
| PL16 | peça do plano fora da lista TARDIO |
| PL17 | preço longo da Play estoura a tela (e2e) |

## T-9: backup no Drive (`python3 tools/mutar.py DR1 ... DR13`; suíte `drive` = unit + segurança + sw, `drivee` = também o e2e)
Rodada de 29/12/2026. Todas pegas; DR10 só depois de acrescentar ao teste a conferência de que o nome com data absurda não vira cópia.
| id | defeito plantado | quem pegou |
|---|---|---|
| DR1 | token vai para o localStorage | unit (2) |
| DR2 | retorno do login sem conferir o `state` | unit (login estranho) |
| DR3 | versões: nunca apaga as velhas | unit (2) |
| DR4 | enviar sem a pessoa ter ligado | unit (2) |
| DR5 | arquivo enviado difere do exportado (um espaço a mais) | unit (arquivo idêntico) |
| DR6 | desconectar mantém a escolha de ligado | unit |
| DR7 | 401 não esquece o token | unit |
| DR8 | escopo largo (todo o Drive) | unit |
| DR9 | CSP aceita qualquer https no `connect-src` | unit (CSP, 2) |
| DR10 | lista aceita data absurda no nome | unit (arquivos de fora) |
| DR11 | plano grátis vê o botão Ligar | e2e (convite) |
| DR12 | restaurar do Drive sem a confirmação do app | e2e (nada muda antes de confirmar) |
| DR13 | erro 500 despeja o corpo na tela | unit (erros claros) |

## Leva de correções de 29/12/2026
Prova por antes/depois, não por mutante: os testes novos (`contas`, `conferir2`, `drive`, `plano`, `valor`, `ics`, e2e `contas` e `android`) falham no HEAD 821a530 e passam agora. Mutantes de bolso rodados à mão (cada um derrubou 1 teste e foi desfeito): `semAntigo: false`, Drive sem `createdTime`, descrição de arquivo vazio desligada. Não rodei mutantes do valor, do UID do .ics nem do teto de `registrarDia`: a prova deles é só o antes/depois.

## Ponte de arquivos do Android (29/12/2026; `python3 tools/mutar.py AN1 ... AN10`, suíte `an` = unit `arquivo-nativo` e, se o unit não pegar, o e2e)
Todas pegas na primeira rodada. Antes/depois: os 9 testes de tela novos (e o item 1 do `android.e2e`) falham no HEAD 9e69eb7 e passam agora.
| id | defeito plantado | quem pegou |
|---|---|---|
| AN1 | cancelar a folha vira erro | unit |
| AN2 | base64 perde um byte por pedaço | unit (arquivo de 300 mil bytes) |
| AN3 | backup marcado como feito mesmo cancelado | e2e (cancelar é silêncio) |
| AN4 | não limpa o arquivo anterior do cache | unit (ordem das chamadas) |
| AN5 | a web baixa a ponte | e2e (web sem a ponte) |
| AN6 | nome com barra sai da pasta | unit |
| AN7 | ponte fora da lista TARDIO | unit (pacote do Android) |
| AN8 | comprovante no Android segue link de Blob | e2e |
| AN9 | sem espaço dá a frase geral | unit |
| AN10 | PDF do Android segue link de baixar | e2e |

## Revisão visual 2 (29/12/2026; `python3 tools/mutar.py VA1 ... VH1`, suíte `v2` = unit dos textos do Drive e e2e `visual2`)
Todas pegas. Antes/depois: os 8 testes de `tests/e2e/visual2.e2e.mjs` falham no HEAD 29cfda5 e passam agora.
| id | defeito plantado | quem pegou |
|---|---|---|
| VA1 | frase vaga "quando disponível neste app" volta no Plano | unit (textos x CLIENT_ID) e e2e (a) |
| VB1 | cartão do aparelho volta a falar em navegador no Android | e2e (b) e o unit de chaves |
| VC1 | `.bloco` dentro do cartão volta a ser caixa | e2e (c) |
| VC2 | seção do Drive volta a ser cartão | e2e (c) |
| VD1 | botão do convite colado ao texto | e2e (d) |
| VD2 | título do Drive com a folga do `h3` | e2e (d) |
| VD3 | Drive sem ID diz "disponível" | unit e e2e (d) |
| VE1 | garantias do mesmo item não se juntam | e2e (e) |
| VE2 | grupo junta itens diferentes | e2e (e) |
| VF1 | dica volta com dois-pontos solto | e2e (f) |
| VG1 | foco por Tab sem folga na borda | e2e (g) |
| VH1 | "Apagar de vez" desabilitado volta a 80% de opacidade | e2e (h) |


## Revisão do atacante nas levas A, B e C (30/12/2026; `python3 tools/mutar.py LR1 ... LR13`, suíte `rv1`)
Antes/depois: os testes novos e os alterados de `plano`, `cobranca-real`, `drive`, `dados`, `leva-b` e `leva-c` falham no HEAD 6f35f38 (10 falhas) e passam agora.
| id | defeito plantado | quem pegou |
|---|---|---|
| LR1 | teto total (PISO + 730 dias) fora de `aplicarResposta` | unit `plano` (M1) |
| LR2 | resposta "nenhuma" com relógio absurdo sem o teto | unit `plano` (M1) |
| LR3 | troca de ciclo desconhecido não manda o token | unit `plano` e `cobranca-real` (M2) |
| LR4 | "já assina" sem ciclo vira "aprovada" | unit `plano` e `cobranca-real` (M2) |
| LR5 | queda de rede no envio volta a "sem-rede" | unit `drive` (B7) |
| LR6 | 2xx ilegível no envio volta a "resposta" | unit `drive` (B7) |
| LR7 | restaurar acima do limite com a frase seca | unit `leva-b` (B8) |
| LR8 | oferta com fase grátis escolhida | unit `plano` (MA2) |
| LR9 | `criarGarantia` aceita a segunda legal | unit `dados` (M10) |
| LR10 a LR12 | `Dom` sem `srcset`, sem `cite` e `longdesc`, sem `ping`, `background` e `data` | unit `leva-c` (M12) |
| LR14 | o pago vence de novo passado PISO + 730 dias (quem paga vira grátis em 2029) | unit `plano` (teto do relógio) |
| LR15 | a virada do dia ignora o formulário com texto não salvo (muda a tela sem avisar) | e2e `dia-vira` (`python3 tools/mutar.py LR15`) |
| LR16 | a garantia que venceu ontem some no dia seguinte, sem dizer "venceu ontem" | unit `prazos` (CA-6) |
| LR13 | frase ambígua "toque em Gerenciar ou cancelar na Google Play" de volta | unit `plano` (M2) |

## Terceira revisão do atacante (02/01/2027; `python3 tools/mutar.py LR17 ... LR27`, suíte `rv2`)
Todas pegas. Antes/depois: os testes novos (unit `plano` x2; e2e `plano` 15/06/2029, `telas-prazos` "Grupo de garantias", `dia-vira` x5) falham no HEAD 4faadbf e passam agora. X8 = LR22, X11 = LR23, X12 = LR24, X13 = LR25, X16 = LR26.
| id | defeito plantado | quem pegou |
|---|---|---|
| LR17 (X1) | `preso` ignora a data de fim da Play (o teto esconde `ate + 3`) | unit `plano` |
| LR18 (X2) | o dia exato do teto já pede atualizar o app | unit `plano` |
| LR19 (X3) | `preso` vale para conferência dentro da vida da compilação | unit `plano` |
| LR20 (X4) | aviso de atualizar também na web e no Windows | unit `plano` |
| LR21 (X7) | a tela do plano nunca mostra o aviso | e2e `plano` |
| LR22 (X8) | cartão de grupo que venceu ontem volta a dizer "acabando" | e2e `telas-prazos` |
| LR23 (X11) | salvar ou sair sem salvar não tira o aviso da virada | e2e `dia-vira` |
| LR24 (X12) | tocar no aviso não vira o dia | e2e `dia-vira` |
| LR25 (X13) | a segunda virada empilha avisos | e2e `dia-vira` |
| LR26 (X16) | a região de status some (botão solto) | e2e `dia-vira` |
| LR27 | o foco cai no BODY ao tocar no aviso | e2e `dia-vira` |
