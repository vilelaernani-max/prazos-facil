# Estado do Prazos Fácil

Atualizado em: 2026-12-30 (versão 0.1.1, em PR de rascunho). Atualizar a cada entrega.

## No ar
- Nada publicado. O repositório remoto existe, com a entrega em PR de rascunho.

## Em andamento
- T-1 do plano (`docs/plano.md`) feita: base do APP-MOLDE 0.13.0 com o nome "Prazos Fácil", versão 0.1.0 nos cinco lugares, spec em `docs/spec/0.1.0.md`. T-2 e T-3 feitas (prazos, dados e backup). T-4, T-5, T-6 e T-7 feitas (a T-7 com a leva de correções do ataque e da revisão visual): as telas reais (Início com Decisões do dia, Chamados, Itens, item com garantias e comprovantes, Mais, Backup, Plano, Ajuda, Meus dados) e o .ics substituíram a demonstração do molde. T-10 feita (Ajuda completa em peça sob demanda `src/ajuda.js`, Meus dados completo, política e termos em RASCUNHO em `docs/juridico/`); a abertura de 3,0 s e a marca entraram na 0.1.0 (30/12/2026, em PR de rascunho): frase "Prazos e protocolos no bolso" (a que estava sugerida aqui; o Ernani ainda confirma). A caixa de aceite dos termos (grava versão e data) é pendência documentada, não implementada. Faltam T-8 (cobrança) e T-9; quando a T-9 entrar, trocar o texto "Drive ainda não existe" na Ajuda, em Meus dados e na política (`tests/ajuda-dados.test.mjs` falha de propósito se o Drive aparecer como disponível). Peso: CASCO 220868 B de 221184 B (margem de 316 B); o dossiê usa o gerador de PDF do molde (sem jsPDF) e `ics.js`, `dossie.js` e o catálogo dele ficam na lista `TARDIO` do `sw.js`: offline só depois da primeira visita online. Limites do dossiê (só jsPDF faria): sem imagens, sem tabelas desenhadas, sem negrito, sem número de página; emoji vira "[emoji]" e o que não é WinAnsi vira "[?]". Os testes e2e antigos do molde rodam contra `tests/apoio/hospedeira/` (cópia do app demonstração de f8b0911). O teste de saídas iguais do dossiê está em `tests/dossie.test.mjs` e `tests/e2e/dossie.e2e.mjs` (prévia = PDF lido de volta).

- T-8 feita (cobrança pela Play, mensal e anual, preço lido da Play; casca Android com Capacitor 8.7.1; workflow `android.yml` só manual ou em tag): ver `docs/android.md`. Não foi compilado o APK (sem Android SDK no ambiente). Falta no aparelho: compra real, acknowledge, restaurar, pendente.

## Pendências conhecidas
- Ícone e marca: selo de garantia com visto, musgo `#47650B` (pacote oficial aprovado em 29/12/2026), em `icones/`; abertura de 3,0 s em `src/abertura.js`. Os tokens de cor do app seguem os do molde (`#1D6B58`): trocar pede proposta (ver `docs/decisoes.md`).
- Nome fechado em 29/12: Prazos Fácil. Sem busca de INPI nem domínio; e-mail `contato.prazosfacil@gruposolufacil.com.br`. Sem id no MONITOR DEV.
- O histórico do molde (até a 0.13.0) está no fim do `CHANGELOG.md`; `docs/spec/0.2.1.md` a `0.13.0.md` e `docs/REGRAS-NO-MOLDE.md` são do molde.
- Risco conhecido herdado do molde (0.13.0): uma aba de versão anterior apaga campos que não conhece (`docs/decisoes.md` do molde, resumido em `docs/INVENTARIO-DE-ESCRITORES.md`). Não vale para este app, que nasce na 0.1.0.

## O que o molde fez até a 0.13.0 (herdado)
Uma linha por versão do APP-MOLDE (detalhes no fim do `CHANGELOG.md`); o estado do molde em si ficou para trás quando o Prazos Fácil nasceu.

- 0.13.0 (2026-12-26): Saídas iguais, aba velha e limite do dinheiro. Spec em `docs/spec/0.13.0.md`, padrões em `docs/REGRAS-NO-MOLDE.md`. Origem: Translado 0.49.9 (número diferente por saída), aba velha que apaga a nova e
- 0.12.0 (2026-12-26): Backup que se prova. Spec em `docs/spec/0.12.0.md`, padrão em `docs/REGRAS-NO-MOLDE.md`. Origem: pedido do Ernani (relatório da Veeam: confiança não é recuperação provada). Sem dependência nova.
- 0.11.0 (2026-12-25): Prévia do PDF antes de salvar. Spec em `docs/spec/0.11.0.md`, guia em `docs/PREVIA-PDF.md`. Origem: pedido do Ernani (uns apps mostram a prévia ao apertar PDF e outros não). Sem dependência nova (nem
- 0.10.0 (2026-12-25): A atualização que chega. Spec em `docs/spec/0.10.0.md`, padrão e diagnóstico em `docs/ATUALIZACAO.md`. Origem: a auditoria do Ernani achou "a atualização que não chega" em dois apps (Hora Marcada pres
- 0.9.1 (2026-12-25): Correções do ataque e da revisão visual da 0.9.0. Spec em `docs/spec/0.9.1.md`. **Decisão de 25/12/2026 (delegada pelo Ernani): o teto da página inicial sobe de 150 KB para 156 KB** (a página estava e
- 0.9.0 (2026-12-25): Cinco peças de tela que o Ernani aprovou nos apps (Gestão Matilha, PRs 94 e 97, e Cuida Fácil, PR 28), escritas de forma ampla, sem citar app. Spec em `docs/spec/0.9.0.md`. Sem dependência nova, sem t
- 0.8.2 (2026-12-25): Achado da revisão visual da 0.8.1: em 160 e 195 px o valor do resumo encolhia para 5 a 12 px. Spec em `docs/spec/0.8.2.md`. Sem dependência nova, sem token novo; nenhum teto subiu (página 150 KB, CASC
- 0.8.1 (2026-12-25): Correções dos achados do ataque e da revisão visual da 0.8.0. Spec em `docs/spec/0.8.1.md`. Sem dependência nova, sem token novo; nenhum teto subiu (página inicial 150 KB, CASCO 202 KB). Cada item tem
- 0.8.0 (2026-12-25): Peso aberto sem perda e componente "resumo no topo". Spec em `docs/spec/0.8.0.md`. Sem dependência nova no app, sem token novo, sem mudar o desenho; nenhum teto subiu (página inicial 150 KB, CASCO 202
- 0.7.2 (2026-12-25): Correções dos achados do reataque da 0.7.1 (backup com senha). Spec em `docs/spec/0.7.2.md`. Sem dependência nova, sem token novo; o formato do arquivo não muda. Cada item tem teste que falha na 0.7.1
- 0.7.1 (2026-12-25): Correções dos achados do ataque e da revisão visual da 0.7.0 (backup com senha). Spec em `docs/spec/0.7.1.md`. Sem dependência nova, sem token novo; o formato do arquivo não muda (a cópia da 0.7.0 e a
- 0.7.0 (2026-12-25): Backup com senha, opcional, trazido do Prestação de Contas Fácil 1.15.0 (já atacado lá), e teto de peso da página em 150 KB. Spec em `docs/spec/0.7.0.md`. Sem dependência nova (só WebCrypto), sem toke
- 0.6.1 (2026-12-24): Correções dos achados do ataque e da revisão visual da 0.6.0. Sem dependência nova, sem token novo; formato do backup igual (o da 0.5.0 e o da 0.6.0 restauram). Cada item com teste que falha na 0.6.0
- 0.6.0 (2026-12-24): Três pedidos do Ernani de 24/12/2026 e uma decisão: blocos recolhidos com a contagem no título, o cartão de horário do visual da Agenda Fácil e a leva 7 de `docs/REGRAS-NO-MOLDE.md`. **Decisão do Erna
- 0.5.0 (2026-12-17): Regras testadas do Repositório SoluFácil que valem para todo app, em levas por assunto (pedido do Ernani de 17/12/2026). Sem dependência nova e sem token novo. Spec em `docs/spec/0.5.0.md`; o mapa de
- 0.3.0 (2026-12-06): Molde pronto para vários idiomas e países. Esta versão só prepara: não traduz nada e não publica nada. Spec em `docs/spec/0.3.0.md`, guia em `docs/IDIOMAS.md`. Sem dependência nova; o formato do backu
- 0.2.1 (2026-11-28): - Erro de campo: o campo nasce com `aria-invalid="false"` e volta a `"false"` quando a pessoa corrige (antes o atributo era removido). No Safari e no Firefox, campo obrigatório sem o atributo é anunci
- 0.2.0 (2026-11-02): Peças genéricas trazidas do RN Fácil, sem cor, fonte ou tamanho de toque novo. Cada peça tem teste unitário e teste de tela medido (320×640, 390×844, 1280×800, claro e escuro). Mutações em `tests/muta
- 0.1.0 (2026-11-01): - Primeira versão do molde: PWA sem build, CSP sem inline, service worker versionado que invalida o cache antigo, versão visível e conferida por teste.

## Leva de correções (29/12/2026)
Revisor de contas e ataque 2 tratados (ver `CHANGELOG.md`, entrada "Leva de correções"). Suíte unitária e e2e novos em `tests/contas.test.mjs`, `tests/e2e/contas.e2e.mjs` e `tests/e2e/android.e2e.mjs`. Não validado em aparelho: Android sem Drive/downloads.

## Leva do Android: salvar e compartilhar (29/12/2026)
Aprovada pelo Ernani por cartão ("Só salvar e compartilhar"): `@capacitor/filesystem` 8.1.7 e `@capacitor/share` 8.0.4 só na cópia do workflow; o Drive segue escondido no Android. Backup (com e sem senha), Baixar meus dados, dossiê em PDF, .ics e Abrir comprovante saem pela ponte `src/arquivo-nativo.js` (`TARDIO`). Testes: `tests/arquivo-nativo.test.mjs`, `tests/e2e/arquivo-nativo.e2e.mjs`, mutantes AN1 a AN10. Não validado em aparelho: o que está no item 10 de `docs/android.md` (folha de compartilhar, "Salvar em Arquivos", seletor de arquivo do Restaurar, tecla virtual).

## Revisão visual 2 tratada (29/12/2026)
Itens (a) a (h) do relatório 2 (`/mnt/project-files/prazos-facil/revisao-visual/relatorio-2.md`) com teste de navegador cada (`tests/e2e/visual2.e2e.mjs`). Peso: CASCO 215,6 KB de 216 KB (margem de uns 400 B; o teto não subiu): a próxima mudança no CASCO precisa tirar bytes de outro lugar. Fica para aparelho real: datas dd/mm/aaaa e seletor de arquivo em português no Android (V1), teclado virtual (V3) e a parada do Tab no fim da página (V2, comportamento do navegador).

## 0.1.1: correções dos leitores de código e da auditoria externa (30/12/2026)
Achados A1 a A25, R1 a R29 e E1 a E6 tratados (ver `CHANGELOG.md`), com teste que falhava na 0.1.0 (`tests/leitores-011.test.mjs`, `tests/e2e/leitores-011.e2e.mjs`). Decisões tomadas para tornar o texto verdadeiro em `docs/decisoes.md`. Só no aparelho: lembrete da agenda, seletor de data do Android e as duas regras do Drive (o `CLIENT_ID` ainda é de exemplo).
