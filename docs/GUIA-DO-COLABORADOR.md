# Guia do colaborador: como criar um app a partir do molde e como mudar o molde

Para quem ajuda o Ernani a construir os apps da família (por exemplo, a Caroline). Leia inteiro uma vez; depois use as listas como checklist.

O `APP-MOLDE` é o ponto de partida de todo app novo. Ele já vem com: PWA offline, identidade visual da família (cores, fontes, ícones, tema claro/escuro), backup exportar/restaurar, datas em hora local, testes automáticos e CI. A ideia é nunca começar do zero e nunca perder esses padrões.

---

## Parte 1 — Criar um app novo

### 1. Pedir o repositório (quem cria é o Ernani)
O molde vive na conta pessoal `vilelaernani-max`. Colaborador não consegue criar repositório dentro de conta pessoal de outra pessoa. Então:

1. O Ernani abre o `APP-MOLDE` no GitHub e toca em **Use this template → Create a new repository**.
2. Dono: `vilelaernani-max`. Nome em MAIÚSCULAS com hífen (ex.: `RN-FACIL`). Visibilidade: **Private**.
3. Em **Settings → Collaborators**, ele adiciona você com permissão de escrita.

Alternativa (se ele preferir): você cria pelo template na sua conta e depois transfere o repositório para `vilelaernani-max` em **Settings → Danger Zone → Transfer**.

### 2. Clonar e conferir que tudo passa antes de mexer
Requisitos: Node 22 e Git.

```
git clone https://github.com/vilelaernani-max/<NOME-DO-APP>.git
cd <NOME-DO-APP>
npm test              # testes unitários: precisam passar
npm install           # uma vez só (instala o Playwright)
npm run test:e2e      # testes de tela em 320, 390 e 1280 px: precisam passar
```
Se algo falhar aqui, pare e avise o Ernani: o problema é do molde, não seu.

### 3. Trocar o nome do molde pelo nome do app
Procure todas as ocorrências de `prazos-facil` e `Prazos Fácil` (no VS Code: Ctrl+Shift+F) e troque:

| Arquivo | O que trocar |
|---|---|
| `package.json` | `"name"` e `"description"` |
| `manifest.webmanifest` | `name`, `short_name`, `description` |
| `index.html` | `<title>`, `<h1>` (marca) e o texto de boas-vindas (o mesmo texto vai em `app.vazio` de `src/idiomas/pt-BR.js`) |
| `sw.js` | `PREFIXO` (ex.: `"rn-facil-"`) e o comentário |
| `src/app.js` | `var APP = "..."` (vira o nome do arquivo de backup) |
| `src/armazenamento.js` | `NOME_BANCO` (nome do banco IndexedDB) |
| `icones/icone.svg` e `icone-maskable.svg` | `aria-label` |
| `tests/sw.test.mjs` e `tests/e2e/telas.e2e.mjs` | os textos `prazos-facil` esperados pelos testes |
| `README.md`, `DESIGN.md`, `CHANGELOG.md` | título e primeira entrada |
| `CLAUDE.md` | troque os `<...>` e escreva em "Regras do projeto" só as regras próprias do app (as gerais ficam em `modelos/CLAUDE-pessoal.md` no JERVIS-CRADIO) |

Rode `npm test` e `npm run test:e2e` de novo: os dois têm de passar.

### 4. Ícone do app
Troque o glifo (a "mira") dentro de `icones/icone.svg` e `icones/icone-maskable.svg`, **mantendo** o fundo na cor de marca `#1D6B58` e o enquadramento. Depois gere os PNG:
```
node tools/gerar-icones.mjs
```

### 5. Escrever o que o app tem de fazer, antes de programar
Copie `docs/spec/SPEC-modelo.md` para `docs/spec/1.0.md` e preencha os **critérios de aceite** (frases do tipo "Dado… quando… então…", que dá para testar). O Ernani aprova a spec antes de começar a construir.

### 6. Construir em tarefas pequenas
Para cada tarefa:
1. Escreva primeiro o teste que **falha** (prova que o comportamento ainda não existe).
2. Implemente até o teste passar.
3. Rode as duas suítes **3 vezes seguidas**; todas verdes.
4. Arquivo novo em `src/`? Acrescente ao `CASCO` em `sw.js` (o teste avisa se esquecer) e ao `index.html`.
5. Tela nova? Confira em 320, 390×844 e 1280 px, claro e escuro: sem rolagem para o lado, botões com pelo menos 44 px, sem erro no console.

### 7. Publicar uma versão
1. Suba a versão nos **cinco lugares**: `src/versao.js`, `package.json`, `sw.js`, `index.html` e `CHANGELOG.md` (o teste confere que são iguais).
2. Escreva a entrada no `CHANGELOG.md` em português simples.
3. Abra um Pull Request. Quem aprova e faz o merge é o Ernani (regra: quem constrói não aprova).
4. Depois do merge, o Ernani cria a tag com o número da versão.

---

## Regras que não mudam (valem em todo app)

**Sempre**
- PWA sem build e sem CDN: nada de `<script src="https://...">`; bibliotecas, se forem mesmo necessárias, vão copiadas para `vendor/`.
- CSP no `index.html` sem `unsafe-inline`: nada de `<script>` ou `style=""` dentro do HTML.
- Texto vindo do usuário entra na tela por `textContent`, **nunca** por `innerHTML` (o teste recusa `innerHTML`, `eval`, `document.write`).
- Datas e horas pelo `src/datas.js` (hora local). Nunca `toISOString().slice(...)` — em São Paulo à noite isso dá o dia seguinte.
- Todo app tem backup exportar/restaurar. Restaurar pede confirmação na tela antes de substituir os dados (`src/restauro.js`, desde o molde 0.2.0).
- Erro de gravação aparece na tela; nunca some em silêncio.
- Textos jurídicos (termos, privacidade) ficam marcados como RASCUNHO até revisão de profissional.

**Perguntar ao Ernani antes**
- Dependência nova (`npm install` de qualquer pacote), servidor, login, gasto, publicar para clientes, apagar dados.
- Qualquer mudança de cor, fonte, tamanho de botão ou ícone da família (ver `FAMILIA-VISUAL.md`).

**Nunca**
- Senha, chave de API ou token no repositório.
- Dado real de cliente em teste.
- Dizer que o app "está conforme" a Marinha, a LGPD ou outra norma sem a evidência em mãos.

---

## Parte 2 — Como mudar o molde

O molde é a base de todos os apps, então muda com mais cuidado.

### Quando mudar
- Um padrão novo apareceu num app e serve para todos (ex.: barra fixa com o botão Salvar, aviso de "alterações não salvas", controle de duas abas abertas).
- Um defeito foi achado num app e também existe no molde.
- A família visual mudou com aprovação do Ernani.

### Como mudar
1. Crie um branch no `APP-MOLDE`: `git checkout -b melhoria/<assunto>`.
2. Faça a mudança com teste que falha antes e passa depois. Se mexe em tela, confira 320/390/1280 nos dois temas.
3. Rode `npm test` e `npm run test:e2e` 3 vezes seguidas.
4. Escreva no `CHANGELOG.md` do molde **o que mudou e como levar para um app existente** (passo a passo curto, com os arquivos envolvidos).
5. Abra Pull Request; o Ernani revisa e faz o merge.
6. Mudança de cor, fonte ou tamanho de toque: antes de tudo, uma proposta curta ao Ernani (o que muda, por quê, print antes/depois). Só depois do "sim" vira código, atualizando `FAMILIA-VISUAL.md` e `estilo.css` juntos (o teste de contraste confere os dois temas).

### Atenção: o template não atualiza os apps antigos
Um app criado pelo template é uma **cópia**. Melhorar o molde não muda os apps que já existem. Para levar a melhoria a um app:
1. Leia a entrada do `CHANGELOG.md` do molde.
2. Aplique a mudança no app, com o teste correspondente.
3. Registre no `CHANGELOG.md` do app: "Trazido do molde x.y.z: …".

---

## Onde está cada coisa

| Arquivo | Para que serve |
|---|---|
| `CLAUDE.md` | Regras do repositório (valem para pessoas e para o Claude) |
| `FAMILIA-VISUAL.md` | Identidade visual da família: cores, fontes, botões, ícone |
| `DESIGN.md` | O que é específico do app (telas, componentes próprios) |
| `docs/spec/` | Critérios de aceite de cada versão |
| `docs/anexos.md` | Módulos opcionais (Supabase, PDF) e quando usar |
| `src/backup.js`, `src/datas.js`, `src/tema.js` | Peças prontas: backup, datas locais, tema claro/escuro |
| `src/idioma.js`, `src/idiomas/`, `src/formatos.js`, `src/pais.js`, `src/paises/` | Idiomas, formatos e país (guia em `docs/IDIOMAS.md`) |
| `tests/` | Testes unitários (`*.test.mjs`) e de tela (`e2e/*.e2e.mjs`) |
| `tools/gerar-icones.mjs` | Gera os PNG do ícone a partir dos SVG |

Dúvida que este guia não responde: pergunte ao Ernani antes de decidir sozinha.
