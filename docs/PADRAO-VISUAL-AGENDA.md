# Padrão visual da Agenda Fácil

Aprovado pelo Ernani em 16/12/2026; entra no molde na 0.6.0 (o PR 18, que seria a 0.4.0, foi refeito sobre a 0.5.0). Cada app mantém a própria cor da marca; o que muda é o jeito de organizar a tela.

## Ordem da tela
1. **Resumo no topo** (um número ou uma frase: "3 horários hoje, 2 por pagar"). Peça pronta: `src/resumo.js` (`Resumo.montar`).
2. **Período** (hoje, semana, mês).
3. **Filtros** (situação, serviço, pago ou não).
4. **Listas recolhidas, com a contagem no título** ("Foi pago? (5)"). Começam recolhidas; o app lembra o que a pessoa deixou aberto. Peça pronta: `src/blocos.js` (`Blocos.montar`).

## Resumo no topo
Padrão entre as telas, na ordem: **1.** um resumo do que importa, com um número principal; **2.** os controles do período; **3.** os filtros; **4.** as listas recolhidas, com a contagem no título. A tela que não tem resumo começa pelo item 2.
- Peça pronta: `src/resumo.js`. `Resumo.montar({ id, titulo, valor, detalhe, periodo })` devolve `{ elemento, atualizar(campos) }`; `atualizar` troca só os campos recebidos.
- O valor é um número só: dinheiro (`valor: 115`, sai pela moeda do país) ou contagem (`valor: { numero: 12 }`); sem valor válido aparece o traço, nunca "NaN". Detalhe (uma frase curta) e período (o texto do período escolhido, que o app já tem) são opcionais e somem quando vazios.
- O resumo só mostra; não tem botão nem campo. Quem muda o período e os filtros são os controles que vêm logo abaixo (cada um com 44 px) e o app chama `atualizar` quando eles mudam.
- Texto como texto (nunca HTML), quebra em qualquer lugar (menos o valor: ele nunca quebra, valor, número e data não se cortam; o tamanho dele é em `rem` com teto de 2 rem e encolhe com a largura do cartão até caber em uma linha), só tokens da família, claro e escuro com 4,5:1 ou mais, sem rolagem lateral até com letra a 300% em 160 px.
- Um resumo por tela. Se a tela tem vários números, o resumo guarda o principal e os outros ficam nas listas.

## O que o padrão pede
- **Cartão grande do "próximo"** no Início (próximo atendimento, viagem, vistoria): borda da marca, hora grande e pílula "em 2h27". Um destaque por tela.
- **Cartões separados com respiro** no lugar de listas apertadas com divisórias (`.item.v-cartao`). Lista longa começa recolhida, com a contagem no título (`src/blocos.js`).
- **Cartão de horário** (`src/cartao-horario.js`, `CartaoHorario.montar`): início e fim à esquerda, barra de situação, nome, valor, serviço com duração e os selos de situação (confirmado, aguardando, cancelado, concluído) e de pago. Só tokens da família (`.selo` com `--ok`, `--warn`, `--bad` e `--accent` e os fundos `-soft`), texto que quebra em qualquer lugar. Demonstrado em `src/demo-agenda.js`.
- **Selos de situação e de pagamento**, sempre com a palavra escrita; a barrinha à esquerda (`sit-ok`, `sit-warn`, `sit-bad`, `sit-accent`) só reforça.
- **Observação em destaque** (caixa âmbar com alfinete) quando a ficha tem recado importante.
- **Linha do dia em barra** (vago, ocupado, concluído) quando o app tem horário.
- **Botão redondo "+"** pequeno embaixo, que não tampa nada, e **abas de baixo com o ícone em cima do nome** (SVG local).
- **Título de grupo fixo** (`.titulo-grupo`) em lista longa agrupada por data ("Hoje", "Amanhã", "Esta semana"): o título do grupo fica preso no topo ao rolar, com o fundo da página para o texto não passar por baixo (Repositório, Design 41).
- **Trecho achado na busca** (`mark.achado`): o que a pessoa digitou aparece em negrito com fundo leve no nome e no telefone; o texto entra como texto, nunca como HTML (Design 68).
- **Caixa e Financeiro**: Entrou, Saiu, Sobrou, A receber, A pagar, período e barras por mês, categoria ou serviço.

## Comece por aqui
Para o app ou a creche que ainda está vazia: uma lista numerada de passos, cada um com a tela certa e o selo "Feito" quando está pronto. Some sozinha quando todos estão feitos. Peça pronta: `src/comece-por-aqui.js`.
- `ComecePorAqui.montar({ id, passos })` devolve `{ elemento, atualizar(passos) }`. Cada passo: `{ titulo, texto?, feito?, links?: [{ href, texto }] }`. **Os passos de cada perfil são montados por quem chama** (o administrador vê 4, o gerente 2): a peça só recebe a lista.
- Só `feito === true` vale como feito; o selo diz a palavra "Feito" (não só a cor). Texto do usuário só por `textContent`; `javascript:` não vira link. `atualizar` com a mesma lista não mexe na tela, e com lista nova o foco continua no mesmo link.
- Onde pôr: no começo da tela inicial, abaixo do título e acima do resumo. A peça não tem região viva: ela só muda quando a pessoa volta de outra tela.

## Faixa de avisos
Avisos novos no topo da tela, para todo perfil (o aviso que chega não pode depender de um selo em outra aba). Peça pronta: `src/faixa-avisos.js`.
- `FaixaAvisos.montar({ id, ler, marcarVisto, haNovidade? })` devolve `{ elemento, atualizar(forcar?) }`; `ler()` devolve `[{ id, nome, texto?, href? }]`.
- Cada aviso tem **"Marcar como visto"** (botão **cheio**: é a ação principal do aviso; a 0.9.1 marca o `<li>` com `data-tela`, como o aviso do Apagar, para a regra de um cheio por tela valer por aviso) e **"Ler e responder"** (link **sem preenchimento**, sem a classe `primario`). Foco: depois de qualquer redesenho o botão é reencontrado pelo id do aviso; se o aviso some o foco vai para o título e, se a faixa some, para o `h1`; `marcarVisto` que não responde em 15 s volta como erro. **Os dois dizem o nome do item** no nome acessível ("Marcar como visto: Rex"), porque três avisos com o mesmo botão não se distinguem.
- **Depois de marcar visto o foco vai para o título da faixa** (para o `h1` se era o último) e o leitor de tela ouve "Aviso marcado como visto." pela região de `AvisoFalado`. Se grava com erro, o aviso fica, o foco volta ao botão e a mensagem aparece junto da faixa.
- **Só relê dados quando há o que mostrar**: `atualizar()` com a faixa vazia só lê se `haNovidade()` (o número de um selo que o app já tem) for verdadeiro; com a faixa aberta lê sempre, para poder tirar o que já foi visto. Resposta velha não vence a nova.

## Item de menu com dica
No menu "Mais", cada item ganha uma segunda linha (cinza, `--muted`) que diz o que a tela faz. Peça pronta: `src/item-menu.js` e as regras `.item-menu` do `estilo.css`. A seta à direita é CSS puro (borda com `--muted`) e o botão que vem depois do menu fica 24 px abaixo (`.menu-lista + .acoes`). Endereços aceitos nas três peças com link: só `#`, `/`, `./` e `https://` (`Dom.endereco`); item de menu com endereço recusado é descartado.
- `ItemMenu.montar({ href, titulo, dica? })` devolve um `li` com um link de 44 px; título em negrito, dica em até duas linhas que quebra em qualquer lugar. Sem dica o item fica de uma linha só.
- A dica diz o que a pessoa faz ali ("Guarde uma cópia dos dados"), não repete o título.

## Confirmação com prévia
Antes de uma ação em lote (gerar mensalidades, lançar, enviar), a confirmação diz **quanto vai acontecer** e quantos já nascem fora do prazo. Peças prontas: `src/previa.js` (a frase) e `Apagar.ligar` (a pergunta).
- A frase vem de `Previa.texto({ ate, destaque })`: **sempre "até N"**, porque a conta da tela é estimativa (o que o app não sabe contar, como contrato que começa depois ou item inativo, não entra). Singular e plural, e zero diz "Nada a fazer.". O `destaque` (quantos dos N já nascem atrasados) só aparece se for maior que 0. O app pode passar as próprias chaves do catálogo (`chaveAte`, `chaveDestaque`).
- A pergunta é `Apagar.ligar({ botao, descrever, apagar, aoApagar, rotulo, neutro: true })`: a faixa abre junto do botão, **o foco começa em Cancelar**, Esc cancela, toque duplo não confirma duas vezes, e o botão de confirmar leva o rótulo da ação (nunca "Apagar de vez" numa ação que não apaga). Sem `neutro` o botão segue em `perigo`.
- Se o app consegue a conta exata (precisa do banco), a frase passa a dizer o número sem o "até"; sem isso, nunca prometa o número exato.

## Lista de cartões no lugar de tabela
Tabela passa da largura em 320 px. O padrão é uma lista de cartões (`ul.lista` com `li.item.v-cartao`), um por linha da tabela: a primeira coluna vira o título e o valor principal fica à direita (`.cartao-topo`, `.cartao-titulo`, `.cartao-num`), e as outras colunas viram pares rótulo e valor num `dl` (`.cartao-campos`, um `div` por par).
- **Valor e data nunca quebram no meio**: levam a classe `cartao-num` (`white-space:nowrap`). Em tela mais estreita que ~240 px rolam dentro de si, e o cartão e a página nunca rolam para o lado. Texto livre (nome, serviço) quebra em qualquer lugar.
- Lista longa vai dentro de um bloco recolhido com a contagem no título (`Blocos.montar`). Demonstrado em `src/demo-agenda.js` ("Histórico").

## Onde está o código pronto
No molde: o CSS (`estilo.css`: `.v-cartao`, `sit-*`, `.avatar`, `.destaque`, `.pilula`, `.horario`, `.selo`, `.bloco`, `.titulo-grupo`, `mark.achado`), `src/blocos.js` e `src/cartao-horario.js`. As peças da 0.9.0 (Comece por aqui, faixa de avisos, item de menu e prévia) também estão aqui, em `src/`. O resto dos componentes (funções que recebem dados e devolvem um nó do DOM, sem banco nem relógio) está em `src/agenda/componentes/` do repositório `agenda-facil` (README ao lado, com props e acessibilidade) e vão para o Repositório SoluFácil. Aplicar só onde faz sentido: cada app escolhe o que é o "próximo" dele.

## Já aplicado
Agenda Fácil (origem), Translado Fácil, Prestação Fácil e Entrada e Saída Fácil (esses dois já tinham quase tudo).
