# Prazos Fácil (nome provisório)

Regras gerais do Ernani: `modelos/CLAUDE-pessoal.md` no JERVIS-CRADIO (no PC, `~/.claude/CLAUDE.md`).

## O app
Para a pessoa física que compra produto e contrata serviço, no celular Android, sem internet obrigatória: guarda a nota, a garantia (legal, contratual e estendida) e o diário de cada contato com a empresa (protocolo, canal, o que falaram, prazo prometido), e avisa só quando há uma decisão a tomar. Registrar chamado é sempre grátis; o plano pago libera itens ilimitados, dossiê em PDF e backup no Drive. Nascido do APP-MOLDE 0.13.0 (versão 0.1.0, spec em `docs/spec/0.1.0.md`, plano em `docs/plano.md`). Stack: PWA sem build e sem CDN (JavaScript puro, `src/`), casca Android pelo Capacitor, dados no aparelho (IndexedDB), testes em Node e Playwright.

## Estrutura
- `src/`: código · `tests/`: testes (e2e em `tests/e2e/`) · `docs/spec/`: critérios de aceite por versão · `docs/juridico/`: política de privacidade e termos de uso (RASCUNHO, servidos pelo app) · `tools/`: ícones e mutações · `fonts/`, `icones/`, `estilo.css`: visual da família

## Regras do projeto
- Deste app: registrar chamado é sempre grátis e sem limite; o plano grátis guarda 5 itens; quem sai do pago mantém o que cadastrou. Garantia legal, contratual e estendida: texto de lei só com advogado, em RASCUNHO. Ajuda, Meus dados, política e termos não prometem o que o app não faz (sem preço escrito, Drive só como futuro até a T-9, nenhuma afirmação de conformidade); `tests/ajuda-dados.test.mjs` confere. A caixa de aceite dos termos (grava versão e data) ainda não existe: pendência para antes de lançar para cliente. Feriados e moeda só em `src/paises/BR.js`. Usar os nomes do Vocabulário da spec. Só entra o que está em `docs/spec/0.1.0.md`; funcionalidade nova vai primeiro para a spec. Tarefas em `docs/plano.md`.
- Não renomear (compatibilidade de dados e backups): o banco IndexedDB `prazos-facil`, as chaves `prazos-facil:*`, o `"app": "prazos-facil"` do backup e o prefixo `prazos-facil-` do cache. O molde se chamava `app-molde`; os testes de restauração usam cópias de backup refeitas com o nome do app (`tests/fixtures/LEIAME.md`).
- Nome provisório: busca de INPI, domínio, alias de e-mail, logo e ícone próprio só com o sim do Ernani (o ícone ainda é o do molde; só o `aria-label` mudou).
- Regras da fábrica herdadas do molde:
- Regras comuns da fábrica: antes de construir tela, formulário ou teste, usar a skill `regras-universais-dos-apps` (texto completo no Repositório SoluFácil).
- Linha de montagem: `docs/ROTEIRO-DE-SOFTWARE.md` no JERVIS-CRADIO. Ciclo completo onde há dinheiro, dado pessoal, backup, integridade ou permissão; ciclo leve no resto. Quem constrói não aprova; commit e publicação só pelo gerente.
- Critério de aceite testável escrito antes de construir (`docs/spec/<versão>.md`).
- Mudança de comportamento ganha teste que falha antes e passa depois; `npm test` e `npm run test:e2e` verdes em uma rodada (se falhar, rodar só o que falhou e, com tudo verde, mais 2 rodadas da suíte inteira; as 3 rodadas seguidas só na versão final antes de publicar).
- Toda tela nova passa em 320, 390×844 e 1280: sem rolagem horizontal, controles de 44 px, sem erro de console.
- Versão igual em `src/versao.js`, `package.json`, `sw.js`, `index.html`, `CHANGELOG.md` e na tag.
- Idiomas e países (0.3.0): todo texto de tela vem do catálogo (`Idioma.t("chave")` no código, `data-t` no HTML; `src/idiomas/`), formato de moeda, número e data por `Formatos`, e o que é só do Brasil (CPF, CNPJ, CEP, Pix, R$, +55, feriados) só em `src/paises/BR.js`; o `npm test` acusa texto solto. Guia: `docs/IDIOMAS.md`.
- Identidade visual (`FAMILIA-VISUAL.md`, `DESIGN.md`): nenhum token de cor, fonte ou tamanho de toque muda sem proposta aprovada pelo Ernani.
- CSP no `index.html` sem `unsafe-inline`; nenhuma chave no código.
- Texto do usuário entra na tela escapado (nunca `innerHTML` com dado do usuário).
- Corretor do aparelho (decisão do Ernani de 27/11/2026): `<html lang="pt-BR">`; texto livre com `spellcheck="true"`, `autocorrect="on"`, `autocapitalize="sentences"`; nome e endereço só `autocapitalize="words"`; senha, PIN, e-mail, CPF/CNPJ, telefone, valores, códigos e URLs com tudo desligado. Nunca API externa de correção (LGPD, offline).
- Datas em hora local (`src/datas.js`); nunca `toISOString().slice`.
- Backup exportar e restaurar, com teste do backup da versão anterior.
- Arquivo novo entra no `CASCO` do `sw.js`.
- Textos jurídicos ficam como RASCUNHO até revisão de profissional. Antes de lançar para cliente: Termos de Uso, anexo LGPD e caixa de aceite que grava versão e data (molde: Gestão Matilha).
- Perguntar antes: dependência nova, servidor ou login, publicação para clientes, gasto, apagar dados. Nunca dado real de cliente em teste; nunca afirmar conformidade (Marinha, LGPD) sem a evidência em mãos.
- Skills da fábrica: telas e páginas de venda, `design-impecavel`; textos de site, guia, Ajuda e roteiro, `humanizar-ptbr`; app ou preço novo, `validar-oferta`; mudança de risco ou de tela, `ciclo-completo`. Site de venda parte do modelo do Gestão Matilha (`site/`, `docs/SITE-DE-VENDA.md`). Em teste, fora do padrão: `seo-ai-visibility` e `competitive-brief`.

## Como rodar e testar
- Rodar: servir a raiz com um servidor estático (ex.: `python3 -m http.server 8080`).
- Testar: `npm test` e `npm run test:e2e`.

## Publicação
Ainda não publica. Android pela Google Play (casca Capacitor, tarefa T-8 do plano). Publicação, conta e envio à Play só com o sim do Ernani.

## Links
- Repositório: https://github.com/vilelaernani-max/prazos-facil
- MONITOR DEV: ainda sem id (cadastrar na primeira entrega, grupo `ecvv` ou `ernani`)
- E-mail de contato: `contato@gruposolufacil.com.br` (sem alias próprio; o alias `contato.prazosfacil@` só o Ernani cria, e só depois de o nome fechar: o nome do app é provisório). Está na Ajuda (`src/telas.js`), na política e nos termos (`docs/juridico/`) e no README.

## Mais detalhes
Estado atual: `docs/estado.md` · Decisões: `docs/decisoes.md` · Próximos passos: `docs/proximos-passos.md` · Spec: `docs/spec/0.1.0.md` · Plano: `docs/plano.md`
