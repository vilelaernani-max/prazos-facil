# Prazos Fácil

Guarda nota, garantia e o diário de cada contato com empresa (protocolo, canal, prazo prometido) e avisa só quando há uma decisão a tomar. Para quem compra produto e contrata serviço, no celular, sem internet obrigatória. Versão 0.1.1, nascida do APP-MOLDE 0.13.0. Spec: `docs/spec/0.1.0.md`; plano: `docs/plano.md`; estado: `docs/estado.md`.

## O que o app faz hoje
- Chamados (sempre grátis, sem limite), itens com garantias legal, contratual e estendida, comprovantes em foto ou PDF, prazo prometido em data ou em dias úteis, decisões do dia, "Pôr na minha agenda" (.ics), dossiê em PDF (plano pago), backup exportar e restaurar (com senha opcional).
- Ajuda (`src/ajuda.js`) e Meus dados (baixar, apagar item, apagar tudo digitando APAGAR). Dados só neste aparelho; sem conta e sem login.
- Política de privacidade e termos de uso em RASCUNHO, sem revisão de advogado: `docs/juridico/` (servidos pelo app e linkados na Ajuda).
- Já existem, ainda sem publicar: cobrança pela Google Play e casca Android (T-8) e o backup no Drive (T-9, ligado só depois que o Ernani criar o projeto no Google). Plano grátis: 5 itens; chamado sem limite. Ainda não existem: a loja (Play e App Store) e o aviso fora do app (o app mostra as decisões ao abrir).

## Estrutura
`src/` código · `tests/` testes (e2e em `tests/e2e/`) · `docs/spec/` critérios de aceite · `docs/juridico/` política e termos · `tools/` ícones e mutações · `fonts/`, `icones/`, `estilo.css` visual da família. Peças de uso raro (agenda, dossiê, Ajuda, páginas legais) ficam na lista `TARDIO` do `sw.js`, fora do `CASCO`.

## Rodar e testar
- Rodar: `python3 -m http.server 8080` e abrir `http://localhost:8080`.
- Testar: `npm test` e, uma vez antes, `npm install` e `npm run test:e2e` (telas em 320, 390×844 e 1280, claro e escuro).

## Contato
`contato.prazosfacil@gruposolufacil.com.br`.

O restante deste arquivo descreve a base herdada do molde.

Base: PWA sem build (HTML/JS puro), offline, sem servidor e sem login. Módulos opcionais (Supabase, PDF) entram só quando o app pedir, conforme `docs/anexos.md`.

**Colaboradores:** comecem por [`docs/GUIA-DO-COLABORADOR.md`](docs/GUIA-DO-COLABORADOR.md) — como criar um app a partir do molde e como mudar o molde.

## O que já vem pronto
- **PWA offline:** `sw.js` com cache versionado (versão nova apaga o cache antigo) e `manifest.webmanifest`.
- **CSP no `index.html`** sem `unsafe-inline` e sem recurso externo; o teste recusa os dois.
- **Versão única:** `src/versao.js` = `package.json` = `sw.js` = `index.html` = `CHANGELOG.md`; o teste confere.
- **Backup exportar/restaurar:** `src/backup.js`, com validação na importação e teste de arquivo forjado.
- **Data local:** `src/datas.js`; o teste proíbe `toISOString().slice`.
- **Testes e CI:** `npm test` (unitários, Node 22, sem dependências) e `npm run test:e2e` (telas em 320, 390×844 e 1280 com Playwright e Chrome). GitHub Actions roda os dois a cada push.
- **Identidade da família:** `FAMILIA-VISUAL.md`, `estilo.css` com os tokens do Cuida Fácil nos temas claro e escuro, fontes Bricolage Grotesque e Atkinson Hyperlegible em `fonts/` (licenças em `licencas/`), `src/tema.js` e teste de contraste AA.
- **Ícones do PWA:** `icones/` (192, 512, maskable e apple-touch), gerados por `node tools/gerar-icones.mjs` a partir dos SVG.
- **Backup na tela:** botões Exportar e Restaurar já ligados em `src/app.js`, com teste de arquivo forjado.
- **Peças da 0.2.0:** barra fixa de ação (`src/barra.js`), guarda de saída (`src/guarda.js`), controle de duas abas em IndexedDB (`src/armazenamento.js`), confirmação ao restaurar backup (`src/restauro.js`) e apagar em dois passos (`src/apagar.js`); uso no `DESIGN.md`, como levar a um app existente no `CHANGELOG.md`. A tela `src/demo.js` é só demonstração: apague ao criar o app.
- **Idiomas e países (0.3.0):** `src/idioma.js` e `src/idiomas/` (catálogos `pt-BR` completo, `en` e `es` com as chaves e valores vazios; idioma pelo aparelho, pt-BR de reserva), `src/formatos.js` (moeda, número, data e hora por `Intl`) e `src/pais.js` com o perfil `src/paises/BR.js` (telefone, CPF, CNPJ, CEP, Pix, feriados). O teste acusa texto solto. Guia: `docs/IDIOMAS.md`.
- **Docs:** `CLAUDE.md` (regras), `FAMILIA-VISUAL.md`, `DESIGN.md`, `docs/spec/SPEC-modelo.md`, `docs/anexos.md`, `docs/IDIOMAS.md`.

## Como começar um app novo (resumo; detalhes no guia)
1. Crie o repositório pelo template e inclua-o no acesso do Claude.
2. Troque `prazos-facil` pelo nome do app em `package.json`, `manifest.webmanifest`, `index.html`, `sw.js` (`PREFIXO`), `src/app.js` (`APP`), `src/armazenamento.js` (`NOME_BANCO`), `aria-label` dos ícones e nos testes `tests/sw.test.mjs` e `tests/e2e/telas.e2e.mjs`.
3. Copie `docs/spec/SPEC-modelo.md` para `docs/spec/<versão>.md` e escreva os critérios de aceite.
4. Rode `npm test`: precisa estar verde antes da primeira mudança.
5. Acrescente cada arquivo novo ao `CASCO` do `sw.js`; o teste avisa se esquecer.
6. Troque os SVG em `icones/` e rode `node tools/gerar-icones.mjs`.

## Rodar
- Local: `python3 -m http.server 8080` e abra `http://localhost:8080`.
- Testes unitários: `npm test`.
- Testes de tela: `npm install` (uma vez, para o Playwright) e `npm run test:e2e`. As capturas ficam em `test-results/` (fora do git).

## Ao publicar uma versão
Sobe a versão nos cinco lugares, escreve a entrada no `CHANGELOG.md`, confere CI verde e cria a tag igual à versão.

## O que o molde ainda não traz
- Ícone próprio: o glifo atual (mira) é neutro; cada app troca o seu.
- Comparação de captura com imagem de referência (baseline visual): hoje a captura é salva, mas não comparada.
