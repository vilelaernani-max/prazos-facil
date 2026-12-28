# DESIGN — Prazos Fácil

Segue a `FAMILIA-VISUAL.md` (cores, fontes, tema, alvos de toque, componentes e ícone). Este arquivo guarda só o que é específico do app. No molde há **Aparência** (tema claro/escuro), **Backup** (exportar e restaurar, com confirmação) e a tela de demonstração **Itens**, que exercita as peças abaixo.

Modo: **Operar** (como no Cuida Fácil): leitura rápida, consistência, nada de enfeite.

## Piso de qualidade (conferido por teste)
- Contraste AA em todos os pares de texto, nos dois temas (`tests/contraste.test.mjs`).
- Controles de 44 px ou mais, sem rolagem horizontal e sem erro de console em 320, 390 e 1280 px (`tests/e2e/`).
- Texto de tela só pelo catálogo de idiomas; a tela de demonstração passa em 320, 390 e 1280 com um catálogo `en` de teste 40% mais longo (`tests/e2e/idioma.e2e.mjs`, regras em `docs/IDIOMAS.md`).
- Fontes da família carregadas dos arquivos locais.
- Tema padrão claro; escolha guardada no aparelho.

## Estados (toda tela)
Ideia tirada do sistema de design da Meta (meta/astryx, MIT), lido em 28/11/2026. Cada regra tem um jeito de conferir.
- **E1. Situação nunca só pela cor.** "Vencido", "Pago", "Erro" levam palavra ou ícone junto da cor. Conferir: a tela em escala de cinza ainda diz a situação.
- **E2. Carregar não empurra a tela.** Lista ou cartão que espera dado reserva a altura (ou mostra o texto "Carregando…" no lugar) e não pula quando o dado chega. Conferir: nenhum botão muda de lugar entre o primeiro desenho e o dado pronto.
- **E3. Botão ocupado diz o que faz.** Durante a gravação o botão fica desabilitado com o texto da ação em andamento ("Salvando…") e volta ao normal no fim, com ou sem erro. Toque duplo grava uma vez.
- **E4. Aviso fica ou some conforme a urgência.** Erro que exige ação fica junto do campo ou no topo até ser resolvido; confirmação de sucesso pode sumir, mas é anunciada em `role="status"`. Os dois usam as mesmas palavras e a mesma cor de família.
- **E5. Desabilitado não reage.** Controle desabilitado não muda de cor ao toque e diz por quê, perto dele, quando o motivo não é óbvio.

## Ao criar um app novo
Troque o glifo em `icones/*.svg`, o nome nos arquivos listados no README e escreva aqui as telas e os componentes do app.

## Peças prontas do molde 0.2.0 (como usar)
Cada peça é genérica, usa só os tokens da família e tem teste. A tela "Itens (demonstração)" (`src/demo.js` + seção do `index.html`) usa todas; apague-a ao criar o app e chame as peças nas telas reais.

- **Barra fixa de ação** (`src/barra.js`, regras `.barra-fixa` e `body.com-barra` no `estilo.css`): `Barra.montar({ rotulo: "Salvar", form: "id-do-form" })` cria a barra na base com o botão primário (submit do formulário, ou `aoClicar`). O corpo reserva a altura real da barra (`--barra-h`, medida), então nada fica escondido, nem com rótulo longo que quebra em linhas. Respeita `env(safe-area-inset-bottom)`; em tela baixa (até 500 px, teclado aberto) deixa de ser fixa.
- **Guarda de saída** (`src/guarda.js`, carregar ANTES do roteador): `var g = Guarda.observar(form)`. Marca sujo ao editar; navegação por hash e fechar a aba pedem confirmação (aviso na página, `beforeunload`). Ao gravar: `var ficha = g.iniciarGravacao(); ...; g.concluirGravacao(ficha)` só limpa se nada foi digitado durante a gravação (devolve `false` se ficou sujo). Roteador que navega sozinho chama `Guarda.pedirSaida(destino)` antes.
- **Duas abas** (`src/armazenamento.js`, store IndexedDB "itens"): `salvarItem(entrada, { esperado })`, com `esperado` = `atualizadoEm` lido (ou `null` para item novo). Se outra aba mudou o item, rejeita com `e.mudouEmOutraAba` e nada se perde; a tela mostra o erro junto do campo e mantém o texto. `apagarItem` e `apagarTudo` seguem o mesmo contrato. Ao criar o app, acrescente os campos em `validarItem`/`CAMPOS_ITEM` e troque `NOME_BANCO`.
- **Confirmação ao restaurar backup** (`src/restauro.js`): depois de `Backup.importar` e `Armazenamento.prepararImportacao` (valida tudo, recusa forjado), `Restauro.pedir({ onde, arquivo, atual, criadoEm, aoConfirmar })` mostra a contagem e a data do arquivo na página; sem "Substituir os dados" nada muda. Erro de gravação mantém a confirmação aberta e os dados antigos.
- **Apagar em dois passos** (`src/apagar.js`): `Apagar.ligar({ botao, descrever, apagar, aoApagar, exportar, exigir })`. "Apagar" abre o aviso ao lado com o que será apagado e o atalho "Exportar backup"; "Apagar de vez" executa. Com `exigir: "APAGAR"` o botão só vale com o texto literal (`===`). Erro (disco cheio) aparece no aviso e nada é apagado; toque duplo apaga uma vez.
- **Regra das @media**: toda `@media` de largura ou altura começa com `screen and (...)` (sem isso a regra vale também na impressão). `tests/css.test.mjs` falha se alguma ficar sem `screen`.
- **Erro de campo**: `aria-invalid="true"`, mensagem `.erro` logo abaixo, `scrollIntoView({ block: "center" })` e foco (ver `erroNoCampo` em `src/demo.js`).
- **Tela baixa (até 500 px de altura)**: a barra vira estática (fica no fim da página, não cobre nada) e, com lista longa, o botão Salvar fica longe do campo. O caminho é a tecla **Enter** no campo: o botão da barra está fora do `<form>`, ligado por `form="id-do-form"`, então Enter envia o formulário. Todo formulário novo deve manter esse vínculo (`Barra.montar({ form })`); testado em 390×420 com 30 itens.
- **Texto livre**: `Armazenamento.normalizarTexto` tira controles, preenchimentos sem glifo (Hangul U+3164/U+115F/U+1160/U+FFA0, braille vazio U+2800, U+034F, seletores de variação, U+061C, U+180B-180D, U+2060-206F, tags U+E0000-E007F, U+FFFC); texto obrigatório sem nenhum glifo (só controle, espaço ou marca solta) é recusado com "o texto precisa ter letras ou números visíveis", na tela e no backup (`validarItem`).
- **Restaurar backup com rascunho**: se o formulário tem texto digitado e não salvo, a restauração mantém o texto e a guarda de saída continua valendo; o item que estava aberto para edição perde o vínculo (salvar cria item novo).
