# Regras do Repositório SoluFácil no molde

Mapa de 17/12/2026, atualizado em 26/12/2026 (0.12.0, peça sob demanda). O Repositório tem 500 regras prontas (código testado e atacado). Cruzadas com a triagem de 02/12/2026 (189 regras que valem para todo app, sem servidor), 172 são prontas e universais. O molde leva o código do item pronto, com os testes, em levas por assunto; cada leva tem um ataque independente. Regras "só com servidor" ficam fora (o molde é PWA sem servidor). "Já na skill" quer dizer que a skill fala do assunto, não que o molde tem o código.

| Leva | Assunto | Regras | Situação |
|---|---|---|---|
| feita (0.3.0 ou leva 1) | | 18 | feita |
| L2 testes | | 45 | em andamento: 7, 9, 13, 15, 18, 20, 24 e 92 feitas; o resto a fazer |
| L3 interface | | 18 | 12 feitas (0.5.0); 6 já na skill |
| L4 acessibilidade | | 32 | 32 feitas (0.5.0, levas 4 e 4b); leva 7 (0.6.0): peças 70 e 74 ligadas no molde, achados fechados |
| L5 design | | 28 | 28 feitas (0.5.0, levas 5 e 5b); 404.html feita na leva 7 (0.6.0) |
| L6 segurança e privacidade | | 23 | 13 feitas (12 na 0.5.0, leva 6; segurança 11 na 0.7.0); 10 ficam para a 6b ou para o Ernani |
| não leva | | 9 | fora |

Leva 1 (0.5.0): testes 2, 8, 11 e 96 e acessibilidade 1. Já estavam no molde: interface 6 e 8, design 36, segurança 8, 19 e 24, acessibilidade 4, 16, 78 e 96, testes 27, 73 e 82.

## não leva

- interface 1: Troca de tela animada (View Transitions) (Não levar)
- testes 1: A suíte roda em três fusos, e o resultado tem que ser o mesmo nos três (Não levar)
- testes 5: A suíte roda embaralhada: nenhum teste depende de outro ter rodado antes (Não levar)
- testes 34: Mutantes automáticos: troca de comparação e de lógica, sem await e sem return, e cada um tem que morrer (Não levar)
- testes 69: O mesmo teste roda no Chromium e no WebKit, o motor do iPhone (Não levar)
- testes 76: Print comparado com tolerância, e a diferença sai numa imagem marcada (Não levar)
- testes 80: Print de referência só muda com aprovação, num commit separado com o antes e o depois (Não levar)
- testes 94: Teste instável é medido: roda 20 vezes e sai com a taxa de acerto (Não levar)
- testes 97: O código só usa recurso que o navegador mais antigo prometido tem (Não levar)

## L3 interface

- interface 4: Rascunho que não se perde (Feita na leva 3, 0.5.0)
- interface 5: Botão que não envia duas vezes (Feita na leva 3, 0.5.0)
- interface 9: Teclado certo pra cada campo (Já na skill)
- interface 12: Tela vazia que ensina (Já na skill)
- interface 13: Aviso de versão nova (Feita na leva 3, 0.5.0; reforçada na 0.10.0: procura versão ao abrir e ao voltar à aba, Atualizar sem recarregar a velha, `updateViaCache: "none"`, `_headers` sem cache no `sw.js`; `docs/ATUALIZACAO.md`, teste do fluxo real `tests/e2e/atualizacao-real.e2e.mjs`)
- interface 14: Lista que lembra onde você parou (Já na skill)
- interface 15: Dado que o iPhone não apaga (Feita na leva 3, 0.5.0)
- interface 16: Compartilhar pelo menu do celular (Já na skill)
- interface 21: Atalho ao segurar o ícone (Feita na leva 3, 0.5.0)
- interface 22: Convite para instalar (Feita na leva 3, 0.5.0)
- interface 23: Data que fala como gente (Já na skill)
- interface 25: Filtro que fica no link (Já na skill)
- interface 30: Voltar que fecha a janela (Feita na leva 3, 0.5.0)
- interface 58: Erro que dá para resolver (Feita na leva 3, 0.5.0)
- interface 60: Campo com limite que conta as letras (Feita na leva 3, 0.5.0)
- interface 105: Nome que se arruma quando vem todo em maiúscula (Feita na leva 3, 0.5.0)
- interface 112: Texto colado que chega limpo, sem caractere invisível (Feita na leva 3, 0.5.0)
- interface 113: Tela de hoje que vira o dia sozinha (Feita na leva 3, 0.5.0)

## feita (0.3.0 ou leva 1)

- interface 6: Erro que leva até o campo (Já no molde)
- interface 8: Desfazer no lugar de "tem certeza?" (Já no molde)
- acessibilidade 1: Link Pular para o conteúdo (Entra no PR do molde)
- acessibilidade 4: Anel de foco igual em todo o app, que nunca fica escondido (Já no molde)
- acessibilidade 16: Palavra comprida quebra em vez de empurrar a tela (Já no molde)
- acessibilidade 78: Com "reduzir movimento" ligado, nada desliza, gira ou rola sozinho: o app troca por esmaecer, e o CI acusa o que escapa (Já no molde)
- acessibilidade 96: A pinça e o Ctrl + roda são da pessoa: nada no CSS nem no JS trava o zoom da página, e só a área com zoom próprio (mapa, planta, assinatura) fica com o gesto (Já no molde)
- design 36: Modo escuro feito de verdade (Feita na leva 5, 0.5.0: já no molde; conferência no e2e)
- seguranca 8: Texto digitado por alguém sempre entra na tela como texto, nunca como código (Já no molde)
- seguranca 19: Script de fora entra só com a impressão digital conferida, ou copiado para dentro do app (Já no molde)
- seguranca 24: O cache do app guarda só o próprio app, nunca dado de cliente (Já no molde)
- testes 2: Data e hora paradas no teste: o relógio é fixado em cada caso, nunca o de agora (Entra no PR do molde)
- testes 8: test.only esquecido derruba o CI (Entra no PR do molde)
- testes 11: Teste de unidade nunca sai para a internet (Entra no PR do molde)
- testes 27: Coleção de backups de todas as versões publicadas, e a versão nova abre todos (Já no molde)
- testes 73: Com a rede cortada depois da primeira visita, toda tela do app abre (Já no molde)
- testes 82: Toda var(--) usada no CSS tem valor nos dois temas (Já no molde)
- testes 96: Os links internos do app e do site apontam para algo que existe (Entra no PR do molde)

## L4 acessibilidade

- acessibilidade 2: Troca de tela que o leitor de tela percebe (Feita na leva 4, 0.5.0: peça `src/anuncio-de-tela.js`)
- acessibilidade 3: Um lugar só para os avisos falados (Feita na leva 4, 0.5.0: peça `src/aviso-falado.js`)
- acessibilidade 7: Ajuda sempre no mesmo lugar (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde)
- acessibilidade 11: Títulos que servem de índice da tela (Feita na leva 4, 0.5.0: conferência no e2e, h1 no main)
- acessibilidade 20: Texto que aguenta espaçamento maior sem cortar (Feita na leva 4, 0.5.0: conferência no e2e)
- acessibilidade 21: Campo obrigatório dito em palavras, não só com asterisco vermelho (Feita na leva 4, 0.5.0: conferência no e2e)
- acessibilidade 22: Foco que não se perde quando a linha some (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde)
- acessibilidade 23: A ordem do HTML é a ordem da tela (Feita na leva 4, 0.5.0: conferência no e2e)
- acessibilidade 28: Janela que começa no lugar certo e devolve o foco para onde faz sentido (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde)
- acessibilidade 33: A mesma ação tem o mesmo nome e o mesmo ícone em todo o app (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde)
- acessibilidade 36: Regiões da página que o leitor de tela lista e deixa pular (Feita na leva 4, 0.5.0: conferência no e2e, barra de ação virou região)
- acessibilidade 40: Erro do campo que diz como acertar, com exemplo (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde)
- acessibilidade 43: O que está fechado na tela não recebe o Tab (Feita na leva 4, 0.5.0: conferência no e2e)
- acessibilidade 54: Link leva, botão faz: nada de div, span ou link sem endereço fazendo papel de botão (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde)
- acessibilidade 60: Todo campo tem rótulo à vista e ligado a ele; o placeholder só mostra um exemplo (Feita na leva 4, 0.5.0: conferência no e2e)
- acessibilidade 61: Formulário com vários erros mostra no topo o que falta, com um link que leva a cada campo (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde)
- acessibilidade 63: Instrução que se entende sem ver a cor, o lado ou a forma (Feita na leva 4, 0.5.0: conferência no e2e)
- acessibilidade 64: Nada de "repita o e-mail": o app mostra o que foi digitado para conferir, e colar sempre funciona (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde)
- acessibilidade 65: Preço, horário, telefone e aviso vão em texto, nunca só dentro de uma imagem (Feita na leva 4, 0.5.0: conferência no e2e)
- acessibilidade 69: Texto cortado com reticências sempre tem onde ser lido inteiro, no toque e no teclado (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde)
- acessibilidade 70: Com zoom grande ou letra grande, as barras presas soltam e o conteúdo ganha a tela (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde; leva 7, 0.6.0: `src/barras-soltas.js` liga a classe `barras-soltas` ao abrir e o achado fechou)
- acessibilidade 73: Campo que o navegador preencheu continua legível no modo escuro: o fundo e o texto seguem o tema do app (Feita na leva 4, 0.5.0: conferência no CSS, regra do autofill)
- acessibilidade 74: A resposta aparece onde a pessoa tocou: "Salvo", "Copiado" e "Não salvou" ficam ao lado do botão, à vista de quem usa lupa ou zoom (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde; leva 7, 0.6.0: `src/aviso-perto.js` põe o "Item salvo." ao lado do Salvar nas cinco telas e o achado fechou)
- acessibilidade 75: O campo se vê como campo: o contorno tem 3:1 contra o fundo e o cartão, nos dois temas, parado, com o mouse e com erro (Feita na leva 4, 0.5.0: conferência no CSS)
- acessibilidade 79: Nenhuma letra abaixo de 12 px na tela de 320 px: selo, legenda, rótulo da barra de baixo e texto de gráfico também (Feita na leva 4, 0.5.0: conferência no e2e e no CSS)
- acessibilidade 81: Ícone que é o único sinal se vê: lixeira, lápis, fechar e ícone de aviso têm 3:1 contra o fundo, nos dois temas (Feita na leva 4, 0.5.0: conferência no e2e)
- acessibilidade 82: Os dados da própria pessoa o navegador preenche: nome, e-mail, celular, CEP, endereço e cartão têm o autocomplete certo, e dado de outra pessoa leva "off" (Feita na leva 4, 0.5.0: conferência no e2e)
- acessibilidade 85: Erro que vem do servidor aparece no campo certo, em português: "E-mail já cadastrado" vai no e-mail, com o foco nele, o que foi digitado fica, e o resto vai no topo do formulário (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde)
- acessibilidade 86: Campo que recusa uma tecla diz o que recusou: a letra no telefone, no CPF ou no valor sai com um aviso ao lado, e nunca some calada (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde)
- acessibilidade 88: O Enter num campo faz o que o botão principal diz: todo botão do formulário que não envia tem type="button", o Salvar é o primeiro de enviar, e o CI acusa o resto (Feita na leva 4, 0.5.0: conferência no e2e)
- acessibilidade 89: O cursor não pula sozinho: data, celular, validade do cartão, CEP e código são um campo só, e nenhum campo manda o foco para o próximo ao encher (Feita na leva 4, 0.5.0: conferência no e2e)
- acessibilidade 91: O Esc fecha só o que está por cima: o menu dentro da janela fecha primeiro, o foco volta para quem o abriu, e o CI acusa o Esc que fecha tudo de uma vez (Feita na leva 4b, 0.5.0: nota em `tests/apoio/acessibilidade/`, conferência no molde)

## L5 design

- design 1: Cores na proporção 60-30-10 (Feita na leva 5, 0.5.0: conferência no e2e (proporção) e no `npm test` (pares de cor))
- design 2: Perto é junto, longe é separado (Feita na leva 5, 0.5.0: conferência no e2e)
- design 3: Uma borda só para alinhar (Feita na leva 5, 0.5.0: conferência no e2e)
- design 5: O caminho do olho, em F ou em Z (Feita na leva 5, 0.5.0: conferência (peça do app) no e2e e no `npm test` (começo da frase))
- design 7: Número em destaque com contexto (Feita na leva 5, 0.5.0: conferência (peça do app) no e2e)
- design 8: Tabela que se lê (Feita na leva 5b, 0.5.0: nota em `tests/apoio/design/`, conferência na página de prova)
- design 10: Botões em três níveis (Feita na leva 5, 0.5.0: conferência no e2e; `data-tela` nos blocos de confirmação)
- design 11: Formulário em uma coluna (Feita na leva 5, 0.5.0: conferência no e2e)
- design 16: Barra de navegação embaixo (Feita na leva 5b, 0.5.0: nota em `tests/apoio/design/`, conferência na página de prova)
- design 22: Cor com significado fixo (Feita na leva 5, 0.5.0: conferência no e2e e no `npm test` (pares))
- design 26: Página que não pula ao carregar (Feita na leva 5, 0.5.0: conferência e medida do pulo no e2e)
- design 28: Imagem nítida em qualquer tela (Feita na leva 5, 0.5.0: conferência no e2e)
- design 29: Recurso novo que se apresenta sozinho (Feita na leva 5b, 0.5.0: nota em `tests/apoio/design/`, conferência na página de prova)
- design 30: Topo de tela com título e uma ação (Feita na leva 5, 0.5.0: conferência (peça do app) no e2e)
- design 33: Página não encontrada que leva de volta (Feita na leva 5, 0.5.0: conferência (peça do app) no e2e e no `npm test` (`_redirects`); leva 7, 0.6.0: `404.html` na raiz e no `CASCO`, com texto pelo catálogo e os dois caminhos de volta)
- design 38: Texto corrido com largura boa de ler (Feita na leva 5, 0.5.0: conferência no e2e)
- design 40: Barra de baixo que vira menu lateral no computador (Feita na leva 5b, 0.5.0: nota em `tests/apoio/design/`, conferência na página de prova)
- design 42: O tipo de escolha certo para cada número de opções (Feita na leva 5, 0.5.0: conferência no e2e e no `npm test`)
- design 47: Ficha com o mais importante no topo (Feita na leva 5, 0.5.0: conferência (peça do app) no e2e)
- design 48: Tela de ajustes em grupos que se acham (Feita na leva 5, 0.5.0: conferência (peça do app) no e2e)
- design 54: Ícone que vem com o nome escrito (Feita na leva 5, 0.5.0: conferência no e2e)
- design 60: Edição que salva sozinha e mostra que salvou (Feita na leva 5b, 0.5.0: nota em `tests/apoio/design/`, conferência na página de prova)
- design 66: Linha de lista com o mesmo desenho em todo o app (Feita na leva 5b, 0.5.0: nota em `tests/apoio/design/`, conferência na página de prova)
- design 71: Tela que funciona no tablet e com o celular deitado (Feita na leva 5, 0.5.0: conferência no e2e e no `npm test` (manifesto))
- design 98: O que mudou nesta versão, em até três linhas, mostrado uma vez só depois de atualizar (Feita na leva 5, 0.5.0: peça `src/novidades.js` e `novidades.json`)
- design 105: Tons da cor da marca tirados de uma cor só, com os pares de texto que passam no contraste (Feita na leva 5, 0.5.0: conferência no `npm test` (a nota é o gerador; escala não entra no app))
- design 110: Ícone da aba: favicon em SVG que aparece na aba clara e na escura, com .ico de 32 px (Feita na leva 5, 0.5.0: `favicon.ico` de 32 px e conferência do `<head>` e do SVG; o ícone da aba da marca pende de decisão do Ernani)

## L6 segurança e privacidade

- privacidade 42: Campo de observação livre avisa que não é lugar de dado sensível (Feita na leva 6, 0.5.0: nota em `tests/apoio/privacidade/` (aviso e bloqueio, NFKC, sem invisíveis) e conferência de que todo campo livre tem a ajuda; o molde não tem campo livre)
- privacidade 43: Foto enviada perde a localização e os dados da câmera (Feita na leva 6, 0.5.0: nota de limpeza de JPEG e PNG em `tests/apoio/privacidade/` e conferência de que quem aceita foto limpa antes; o molde não tem foto)
- privacidade 49: Os eventos de uso do app não levam dado pessoal (Feita na leva 6, 0.5.0: nota com a lista fechada de eventos e conferência do código; o molde não registra evento de uso)
- privacidade 50: O que a pessoa digita na busca não fica guardado (Feita na leva 6, 0.5.0: nota do buscador sem guardar o termo e conferência do código; o molde não tem busca)
- privacidade 52: O aparelho esquece o dado pessoal ao sair da conta (Feita na leva 6, 0.5.0: catálogo `docs/guardado-no-aparelho.json`, conferência do código e do navegador contra ele e nota `limparAparelho`)
- seguranca 1: Cabeçalhos de segurança no site (Feita na leva 6, 0.5.0: `_headers` com CSP igual à da página, HSTS e outros 4 cabeçalhos, conferidos por nota)
- seguranca 3: Nenhuma chave secreta no código, com uma busca automática em cada envio (Feita na leva 6, 0.5.0: busca de chave no molde inteiro e `.env` no `.gitignore` (achado real))
- seguranca 6: Pacotes do app conferidos toda semana, com atualização em PR e trava para falha grave (leva 6b: workflow novo gasta Actions e pede o sim do Ernani)
- seguranca 7: Verificação em duas etapas em todas as contas que mexem nos apps, com os códigos de recuperação guardados fora do computador (ficou para o Ernani: processo de conta, não é código do molde)
- seguranca 11: Arquivo de backup baixado do app sai trancado com uma senha que a pessoa escolhe (Feita na 0.7.0, 25/12/2026, com o sim do Ernani: senha opcional, PBKDF2 600 mil voltas + AES-256-GCM, trazida do Prestação de Contas Fácil 1.15.0; spec em `docs/spec/0.7.0.md`)
- seguranca 12: Erro mostrado à pessoa sem detalhe interno, e registro de erro sem dado pessoal (Feita na leva 6, 0.5.0: achados reais: `traduzir` vazava a mensagem do navegador e `limparTexto` deixava passar chave com prefixo e credencial de outro protocolo)
- seguranca 13: Domínio do app protegido contra e-mail falso, com SPF, DKIM e DMARC (ficou para o Ernani: processo de domínio)
- seguranca 14: Trava do app com a digital ou o rosto ao voltar, em app com dado sensível (leva 6b: trava biométrica, o molde não tem dado sensível que a peça proteja)
- seguranca 21: A main de cada repositório é protegida (ficou para o Ernani: processo do repositório no GitHub)
- seguranca 22: As automações do GitHub rodam com o mínimo de permissão e com versões travadas (leva 6b: workflow novo gasta Actions e pede o sim do Ernani)
- seguranca 42: Planilha que o app exporta nunca leva fórmula escondida (Feita na leva 6, 0.5.0: conferência de CSV e planilha sem a peça (passa vazia) e nota em `tests/apoio/seguranca/`)
- seguranca 44: Notificação no celular nunca mostra dado sensível (leva 6b: o molde não tem notificação)
- seguranca 46: O domínio de cada app fica protegido contra perda e sequestro (ficou para o Ernani: processo de domínio)
- seguranca 90: Link que a pessoa digita só vira link se for https (Feita na leva 6, 0.5.0: nota do link https e conferência de `href` sem conferir; o molde não mostra link digitado)
- seguranca 102: Pacote recém-publicado espera 7 dias, e nenhum pacote roda script ao instalar sem aprovação (leva 6b: workflow novo gasta Actions e pede o sim do Ernani)
- seguranca 104: Mensagem entre janelas só vale da origem conferida e só sai para uma origem exata (leva 6b: o molde não usa postMessage)
- seguranca 111: Expressão regular que lê texto de fora não trava o app (Feita na leva 6, 0.5.0: nota de regex lenta, varredura de `src/` e `sw.js` e achado real: `limparTexto` quadrático (200.000 letras levavam cerca de 30 s))
- seguranca 112: Quem acha uma falha sabe para onde escrever, pelo security.txt (Feita na leva 6, 0.5.0: `.well-known/security.txt` com prazo conferido pelo relógio real e nota geradora)

## L2 testes

- testes 3: Espera do app (busca que aguarda, aviso que some, nova tentativa) testada com temporizador falso, sem esperar de verdade (Molde, próxima leva)
- testes 4: O sorteio do teste tem semente: a falha mostra a semente e se repete igual (Molde, próxima leva)
- testes 6: Teste não deixa rastro: armazenamento, temporizadores, ouvintes e globais conferidos no fim (Molde, próxima leva)
- testes 7: Teste sem conferência não vale: o CI acusa o teste que não conferiu nada (Feita na leva 2, 0.5.0)
- testes 9: Nada fica pulado sem motivo e prazo: skip, todo e quarentena levam data e dono, e o CI acusa o vencido (Feita na leva 2, 0.5.0)
- testes 10: Erro e aviso inesperados no console derrubam o teste de unidade (Molde, próxima leva)
- testes 12: A suíte rápida cabe em 30 segundos, e o CI mostra os 5 testes mais lentos (Molde, próxima leva)
- testes 13: Cada módulo de src tem seu arquivo de teste, e o CI acusa o módulo sem teste (Feita na leva 2, 0.5.0)
- testes 14: O nome do teste diz em português o que a pessoa ganha, e a falha mostra o esperado e o recebido (Molde, próxima leva)
- testes 15: O ambiente do teste é conferido no começo: versão do Node, fuso aplicado, idioma e versão das ferramentas de teste (Feita na leva 2, 0.5.0)
- testes 16: Fábrica de dados: cada peça tem um construtor válido, e o teste só escreve o que importa (Molde, próxima leva)
- testes 17: Nomes e textos difíceis passam por todo teste de cadastro (Molde, próxima leva)
- testes 18: Datas de risco num calendário só: 29 de fevereiro, virada do ano, meia-noite e fim de mês (Feita na leva 2, 0.5.0)
- testes 20: Texto formatado pelo Intl é conferido sem o espaço invisível (Feita na leva 2, 0.5.0)
- testes 24: Cada arquivo de exemplo da pasta de testes tem motivo escrito e alguém que o usa (Feita na leva 2, 0.5.0)
- testes 28: Os geradores do domínio ficam num arquivo só, e todo teste de propriedade usa os mesmos (Molde, próxima leva)
- testes 32: Arquivo cortado em qualquer ponto é recusado e não muda nada (Molde, próxima leva)
- testes 33: Antes de reescrever uma conta, o resultado de hoje vira teste de caracterização (Molde, próxima leva)
- testes 36: Cobertura por arquivo crítico, sem meta global, para achar o que nunca rodou (Molde, próxima leva)
- testes 37: O dado guardado no aparelho por uma versão abre na seguinte (Molde, próxima leva)
- testes 38: Teste de tela no jsdom usa o index.html de verdade do app (Molde, próxima leva)
- testes 39: Digitar no teste dispara os eventos na ordem do navegador (Molde, próxima leva)
- testes 40: Os cinco estados de cada tela: carregando, vazia, com um, com muitos e com erro (Molde, próxima leva)
- testes 41: Nenhuma tela mostra undefined, null, NaN ou [object Object] (Molde, próxima leva)
- testes 42: Abrir e fechar a tela 100 vezes não acumula ouvintes nem nós (Molde, próxima leva)
- testes 43: Toda rota do app tem um teste de fumaça gerado da lista de rotas (Molde, próxima leva)
- testes 59: Procure pelo que a pessoa vê: papel e nome, nunca classe CSS (Molde, próxima leva)
- testes 60: Espere pelo que aparece, nunca por tempo fixo (Molde, próxima leva)
- testes 66: Falhou, guarda a prova: print, trace e console só do teste que falhou (Molde, próxima leva)
- testes 67: Relógio e fuso do navegador fixados no teste de tela (Molde, próxima leva)
- testes 68: Toque de verdade no teste de celular: tela do aparelho e toque, não clique de mouse (Molde, próxima leva)
- testes 71: Fechar e reabrir o app no mesmo perfil: o que foi salvo continua lá (Molde, próxima leva)
- testes 72: Atualização do PWA de ponta a ponta: versão 1 no ar, sobe a 2, o aviso aparece e nada se perde (Molde, próxima leva)
- testes 77: O que muda sozinho fica mascarado no print (Molde, próxima leva)
- testes 78: Print só depois das fontes e imagens carregadas e das animações paradas (Molde, próxima leva)
- testes 79: Um print por tema e por largura: claro e escuro em 320, 390 e 1280 (Molde, próxima leva)
- testes 87: Placar em português no resumo do PR, com o comando para repetir a falha (Molde, próxima leva)
- testes 88: Bug consertado ganha teste com o nome do bug, e o CI cobra pelo CHANGELOG (Molde, próxima leva)
- testes 91: Fumaça depois de publicar: o site no ar abre, mostra a versão certa e o service worker responde (Molde, próxima leva)
- testes 92: O app tem um teto de peso, e o CI acusa quando passa (Feita na leva 2, 0.5.0)
- testes 93: Teste à mão de 10 minutos antes de publicar, com roteiro fixo no Android e no iPhone (Molde, próxima leva)
- testes 95: Testes em paralelo sem pisar: cada arquivo usa sua pasta temporária e sua porta (Molde, próxima leva)
- testes 98: O texto da Ajuda bate com a tela: todo botão citado na Ajuda existe com o mesmo nome (Molde, próxima leva)
- testes 99: Ordem do CI: o mais barato primeiro, e o grupo vermelho para os seguintes (Molde, próxima leva)
- testes 100: Um comando só roda todas as conferências desta lista no app (Molde, próxima leva)

## Leva 7 (0.6.0, 24/12/2026)
- `404.html` (design 33), `src/aviso-perto.js` (acessibilidade 74) e `src/barras-soltas.js` (acessibilidade 70), as três que a 0.5.0 deixou para esta leva. O teto de peso da página inicial subiu de 133 para 140 KB com o sim do Ernani.
- Peças de tela da 0.9.0 (Comece por aqui, faixa de avisos, item de menu com dica, confirmação com prévia e lista de cartões no lugar de tabela), do layout que o Ernani aprovou no Gestão Matilha (PRs 94 e 97) e no Cuida Fácil (PR 28): `docs/PADRAO-VISUAL-AGENDA.md`; não vêm do Repositório SoluFácil.
- Padrão de telas com resumo no topo (`src/resumo.js`, 0.8.0: resumo, período, filtros, listas recolhidas), blocos recolhidos (`src/blocos.js`) e cartão de horário (`src/cartao-horario.js`), do visual da Agenda Fácil (`docs/PADRAO-VISUAL-AGENDA.md`); não vêm do Repositório SoluFácil, vêm do pedido do Ernani.
- Ficam para depois: 6b (as da segurança que pedem workflow e trava biométrica; o backup com senha entrou na 0.7.0) e o resto de L2, L3 e L6 que o mapa lista.

## Segurança 11, backup com senha (0.7.0, 25/12/2026)
- `src/backup.js` (`exportarCifrado`, `importarCifrado`, `erroDaSenha`, `temSenha`) e o bloco de senha no cartão Backup do `index.html` e do `src/app.js`. Opcional: sem a caixa ligada o arquivo é o de sempre. Arquivo cifrado: cabeçalho claro (`app`, `formato`, `cifrado`, `versaoApp`, `kdf`, `iter`, `sal`, `iv`) e `dados` cifrados; o GCM autentica o cabeçalho; a cópia sem senha da 0.6.1 e das anteriores continua restaurando.
- O que vem do Prestação 1.15.0 e o que ficou de fora (lista de senhas fracas, aviso de aspas e espaços, janela própria): `docs/spec/0.7.0.md`, "Fora desta versão".
- Como levar para um app existente: copie `src/backup.js` (a parte de senha), o bloco de senha do `index.html` e do `src/app.js` e as chaves `backup.*` novas e `senha.*` dos três catálogos; o teste de unidade é `tests/senha.test.mjs` (com a segunda implementação em `node:crypto`) e o de tela, `tests/e2e/senha.e2e.mjs`. Correções da 0.7.1 (cancelar durante a derivação, regra da senha, Enter, acessibilidade): ver "Como levar" do `CHANGELOG.md` 0.7.1; trocar o nome do app pede também `APP` em `src/app.js` e refazer as fixtures cifradas.

## Prévia do PDF antes de salvar (0.11.0, 25/12/2026)
- **Regra nova do molde: todo botão de PDF mostra a prévia do PDF antes de salvar** (pedido do Ernani: uns apps mostram e outros não). Peça `src/previa-pdf.js` (`PreviaPdf.abrir`, `gerarEPrevia`, `usarRenderizador`), janela "PDF pronto" com Salvar no aparelho, Compartilhar (só se o aparelho compartilha arquivo) e Fechar. A prévia é escolhida por detecção (`navigator.pdfViewerEnabled` -> iframe; senão o renderizador do app; senão "Ver o PDF" em outra aba com aviso), nunca por user-agent. O molde não tem gerador de PDF: a demonstração usa um PDF mínimo escrito à mão. O que o app copia, quando precisa do pdf.js e o que falta provar em aparelho: `docs/PREVIA-PDF.md`. Spec: `docs/spec/0.11.0.md`.
- A CSP ganhou `frame-src blob:` (sem ela o iframe do blob fica em branco). Teste de unidade `tests/previa-pdf.test.mjs`, de navegador `tests/e2e/previa-pdf.e2e.mjs`, mutantes `PD1` a `PD42`.

## Atualização que chega e termos proibidos (0.10.0, 25/12/2026)
- Padrão de atualização do `sw.js` e da página (interface 13 reforçada), com o diagnóstico do que prendia a versão antiga, os cabeçalhos por hospedagem e o que o app herdeiro copia: `docs/ATUALIZACAO.md`. Teste do fluxo real com duas versões e duas abas: `tests/e2e/atualizacao-real.e2e.mjs`. Não vem do Repositório SoluFácil: vem da auditoria do Ernani (Hora Marcada e Translado).
- Termos proibidos nos textos (pedido do Ernani: no Translado a palavra do produto é "viagem", nunca "corrida"): `tests/apoio/termos-proibidos.json`, `tests/apoio/termos.mjs` e `tests/termos.test.mjs`; como o app acrescenta os dele: `docs/IDIOMAS.md`, seção 5.

## Peça sob demanda (0.12.0, 26/12/2026)
- **Padrão novo do molde: o que quase ninguém usa na abertura não entra no `index.html`; baixa quando a pessoa pede.** O teto de peso da página inicial (156 KB gzip) conta o que a abertura carrega, e na 0.12.0 estava a 251 bytes dele. Em vez de subir o teto, `src/backup-conferir.js` (o "Conferir um backup") e `src/restauro.js` (a confirmação do Restaurar, só usada ao restaurar) saíram do `index.html` e o `src/app.js` os baixa quando se toca em Restaurar ou Conferir (`baixar` e `pecas` no `app.js`).
- Como funciona: `<script>` criado pelo `app.js` com `src` da mesma origem (a CSP continua sem `unsafe-inline`, nada de CDN); o arquivo está no `CASCO` do `sw.js`, então funciona offline; cada arquivo baixa uma vez e, se falhar, a mensagem "Não foi possível abrir esta parte do app. Tente de novo." aparece e o toque seguinte tenta outra vez. O botão já começa o download enquanto o seletor de arquivo está aberto, e o arquivo só é lido depois que a peça chegou.
- Textos da peça: o catálogo dela fica em `src/idiomas/sob-demanda/<peça>.js` (pt-BR completo, en e es vazios, como os outros) e se junta aos catálogos da página quando baixa; assim as chaves da peça não pesam na abertura. Os testes de texto (`tests/textos.test.mjs`) tratam esse arquivo como parte do catálogo.
- Regras para uma peça nova: (1) fora do `index.html`, no `CASCO` e citada no `app.js` (o `tests/versao.test.mjs` confere os três); (2) só carrega no gesto da pessoa (toque no botão), nunca "depois de abrir, na folga"; (3) nunca no caminho de gravar dado: o que o app precisa para salvar fica na abertura; (4) o que a abertura precisa para mostrar o botão (rótulo, `data-t`) fica na abertura; (5) falha ao baixar tem frase e nova tentativa; (6) a decisão de peso vai em `docs/decisoes.md`.
- **Toda peça sob demanda declara a versão e a interface** (revisão da 0.12.0, aba antiga com peça nova): no fim do arquivo, depois de se expor, escreve `(raiz.PECAS = raiz.PECAS || {})["caminho/da-peca.js"] = "versão do app"`. O carregador do `app.js` só dá a peça por pronta se esse registro existe e é igual a `VERSAO`: sem registro (404, ou rodou e quebrou por falta de dependência) é "Tente de novo" e a peça sai do cache do carregador; registro com outra versão é "Atualize o app para usar isto." com o aviso de versão nova. `tests/conferir2.test.mjs` confere que a versão da peça acompanha `src/versao.js` (suba as duas juntas).
- Script criado por código roda fora de ordem: o carregador põe `async = false` e o teste atrasa a primeira peça para provar (sem isso, a peça que depende de outra dá "require is not defined" só às vezes).
- O teto da página NÃO subiu na 0.12.0 (156 KB; fica 44 bytes abaixo, 159.700 de 159.744, depois do 2º commit). Quem for acrescentar algo à abertura precisa antes tirar o que couber em peça sob demanda (candidatas: `src/previa-pdf.js`, `src/apagar.js`) ou pedir a decisão ao Ernani.

## Último backup, lembrete e Conferir um backup (0.12.0, 26/12/2026)
- Padrão (pedido do Ernani, vindo do relatório da Veeam: "confiança não é recuperação provada"): a tela de backup diz há quantos dias foi o último e lembra, sem insistir, depois de 7 dias; e deixa a pessoa conferir um arquivo de backup sem restaurar nada. Spec: `docs/spec/0.12.0.md`.
- Último backup (`PREFIXO_APP:backup:ultimo`, ms) só é gravado depois que os dados foram lidos e o download foi disparado (o app não sabe se o arquivo chegou: a tela convida a conferir); o lembrete usa a faixa de avisos (`PREFIXO_APP:backup:lembrete`, ms) e volta 7 dias depois de dispensado. Regra única e com relógio de fora: `Backup.situacao(ultimo, dispensado, agora, temDados)`; dias de calendário em hora local: `Datas.diasEntre`.
- O arquivo de backup ganhou `totais` e `selo` (FNV-1a de 32 bits). `formato` continua 1, a cópia antiga abre igual e a conferência diz que ela não tem selo. O selo acusa cópia estragada, não alteração de propósito (para isso, a senha).
- Conferir: só lê e mostra (data, versão do app, contagem por tipo e total, comparação com o aparelho). Nunca grava (teste: foto do armazenamento igual, byte a byte, e a peça não pode conter nenhuma chamada de escrita). **O que o app herdeiro copia:** `src/backup-conferir.js` e `src/idiomas/sob-demanda/conferir.js` (troque `Ponto.validar`, `Ponto.contar` (cada tipo com `lista`, o nome da lista em `dados`: lista sem tipo é avisada, e sem `contar` a conferência para com `backup-conferir:ponto-sem-contar`), `Ponto.aparelho` e `Ponto.selo`, a versão do app que passou a gravar o selo, no alto do arquivo; o `src/faixa-avisos.js` ganhou `rotuloVisto` e `rotuloLer`; a Ajuda do app novo diz em uma frase que o selo só detecta dano por acidente e não prova quem fez o arquivo, como o painel), os trechos de `src/backup.js` (`totais`, `selo`, `situacao`, `envelope` no `importar`) e de `src/datas.js` (`diasEntre`), no `src/app.js` o bloco "Último backup e lembrete", `baixar`/`pecas`, o `destino`/`origem` e o Conferir, no `index.html` o `#ultimo-backup`, o botão e o segundo `input type=file`, as chaves `backup.*` novas dos catálogos, as duas linhas de `docs/guardado-no-aparelho.json`, a fixture `tests/fixtures/copia-0.12.0.json` e os testes. Trocou `PREFIXO_APP` ou `APP`: refazer as cópias cifradas das fixtures.
- **O herdeiro dispara `dados-gravados` em cada gravação** (salvar, apagar, apagar tudo, desfazer: `document.dispatchEvent(new CustomEvent("dados-gravados"))`, como `gravou()` em `src/demo.js`). É ele que refaz o lembrete e o "Último backup" aqui e nas outras abas (`BroadcastChannel`; o evento `storage` não vê o banco). Não escute esse evento para limpar a tela: quem fecha a edição é `dados-mudaram` (restaurar). Faixa de avisos com `aoLer` troca o link por botão e vira a ação cheia; restaurar não conta como backup. Peça sob demanda sem resposta em 10 s dá "Sem resposta. Tente de novo." e solta a promessa. `Backup.exportar` recusa o que o `importar` recusaria.

## Saídas iguais, aba velha e teto do dinheiro (0.13.0, 26/12/2026)
Spec: `docs/spec/0.13.0.md`. Origem: Translado 0.49.9, a aba velha que apaga a nova e o Orçamento 1.5.11.
- **Saídas iguais.** Todo rótulo de dinheiro tem UMA linha em `src/rotulos-de-dinheiro.js` (`{rotulo, calcula, saidas}`) e toda saída (tela, CSV, WhatsApp, PDF) escreve o que `linhas()` devolve; ninguém soma por conta própria. O teste (`tests/saidas-iguais.test.mjs` e o e2e) gera as quatro saídas do cenário fixo `tests/cenarios/saidas-iguais.json`, com relógio parado, e confere o número final de cada rótulo; rótulo novo sem linha no registro, soma fora do registro e texto fixo com número fora do catálogo falham. **O herdeiro copia:** o registro, o cenário (troca pelos casos dele: pago, cancelado, vencido, valor com milhar e decimal, removido), o teste e `tests/apoio/pdf-simples.mjs`. As cobranças da demonstração (`src/demo-dinheiro.js`) só existem para o teste ter o que ler: o herdeiro apaga o arquivo e a linha que o carrega em `src/demo-agenda.js`.
- **Extrator do PDF.** Com `pdftotext` (poppler) na máquina, ele é o leitor; sem ele, o leitor próprio, que só entende o PDF escrito à mão do molde. PDF de outro gerador (jsPDF, pdf-lib) FALHA com a mensagem que diz o que fazer: instalar `poppler-utils` no CI ou trocar `lerComLeitorProprio` por uma função que devolve `{ paginas: [{ largura, altura, itens: [{ x, y, corpo, texto }] }] }`. Nunca pular em silêncio.
- **Regra A: aba velha não grava.** Todo item tem `rev` inteira (1 na criação, +1 a cada gravação; sem `rev` vale 0). Gravar, apagar item e Apagar tudo conferem a `rev` lida; se mudou, recusam sem gravar com "Este registro mudou em outra aba. Recarregar" e a tela mantém o digitado, põe foco e `aria-invalid` no campo e mostra o botão Recarregar. Restaurar dá `rev` nova acima de qualquer uma (senão a aba velha passa). A `rev` não vai no arquivo de backup (formato só soma) e a do arquivo não vale.
- **Regra D: campo pesado se mescla.** A gravação só troca o que traz; foto, assinatura e outros campos pesados que ela não traz nunca são apagados (`null` apaga de propósito). O molde usa `anexo` de exemplo (`EXTRA` em `src/armazenamento.js`).
- **Inventário de escritores** (`docs/INVENTARIO-DE-ESCRITORES.md`): toda função que escreve no banco (gravar, importar, restaurar, apagar item, Apagar tudo, rascunho, migração, desfazer) com "passa pela trava?" e "atualiza a rev?", e dois testes por escritor (aba única sem alarme falso; duas abas, duas páginas do mesmo contexto do Chromium, sem perda). Escritor novo no código sem linha no inventário falha o teste. Ao copiar: um item de banco antigo sem `rev` tem de abrir e gravar.
- **Aba velha de verdade (2º commit).** O token de conferência é composto: a gravação passa só se a `rev` E o `atualizadoEm` do item lido batem com os do banco; a aba ainda na 0.12.0 grava sem `rev` e muda o `atualizadoEm`, e só a `rev` a deixaria passar. Na atualização do app o herdeiro trata também essa aba velha (aviso de versão nova + Recarregar). A mensagem diz o que o Recarregar faz com o texto digitado ("o seu texto é descartado. Copie-o antes, se quiser guardar."), e item apagado em outra aba sai de "Editando" no Recarregar.
- **Painel que acompanha qualquer escritor (2º commit).** Tela que mostra dado de outra tela (o painel de cobranças e o link do WhatsApp) refaz tudo do banco quando QUALQUER escritor grava: `dados-gravados`, `dados-mudaram`, o canal entre abas e a virada do dia (`VigiarDia`); leitura velha que chega atrasada não desfaz a nova. Escritor que não fecha a edição aberta dispara `dados-gravados`, nunca `dados-mudaram` (que só o restaurar e o Apagar tudo usam: ele fecha a edição). O teste confere tela = WhatsApp = CSV = PDF = banco depois de cada escritor, também com outra aba e na virada do dia.
- **PDF sem emoji (2º commit).** O PDF da demonstração usa a Helvetica padrão, que não tem emoji: o emoji é trocado por `[emoji]` (um por emoji) para o documento não perder o dado em silêncio (antes saía `??`); o CSV guarda o emoji. É um limite do gerador de exemplo: o herdeiro que embute uma fonte com emoji tira `semEmoji` de `src/demo-dinheiro.js`. 3º commit: o PDF é escrito em WinAnsi e leva certos © ® ™ € “ ” ‘ ’ — – … • e o resto da faixa 0x80 a 0x9F (tabela `WIN` e larguras do AFM em `src/demo-dinheiro.js`; o emoji pictográfico NÃO inclui © ® ™); o que o WinAnsi não tem e não é emoji (CJK, árabe) vira `[?]` por letra, nunca `?` calado. O leitor próprio dos testes lê o PDF como windows-1252. O leitor próprio de PDF dos testes confere o `/Count` e falha, em vez de devolver texto parcial, se houver texto em operador que ele não lê (`TJ`).
- **Regra B (link público), só texto.** Todo link com token (pedido, convite, assinatura) tem, na spec do app, uma linha dizendo o que quem tem o link pode fazer e o que nunca pode (ver outro registro, apagar, listar); essa linha vira teste no app. O molde não tem link público, por isso não há código.
- **Teto do dinheiro.** `VALOR_MAXIMO` (centavos) existe só em `src/limite.js` e é o que o campo, a importação, o restaurar e a caixa de texto usam; nenhum outro arquivo escreve o número. O Exportar passa pela mesma validação do Restaurar e recusa em vez de gerar arquivo que o Restaurar recusaria. O teste confere teto exato aceito e teto + 1 centavo recusado nos três caminhos.
- **Regra C: medir o pior caso.** O teste de PDF e de tabela usa o pior caso (R$ 999.999,99, nº 1234, nome de 40 letras largas) e confere margem, pé da página e que nome, nº e valor não se encostam (a tabela de larguras da Helvetica é conferida contra o AFM e contra o `pdftotext`).

