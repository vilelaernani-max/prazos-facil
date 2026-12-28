# Idiomas e países (molde 0.3.0)

O molde nasce pronto para vários idiomas e países. Hoje só o pt-BR está completo e o país é o Brasil. Tudo o que a pessoa lê vem de um catálogo por idioma; tudo o que é só do Brasil mora num perfil de país.

Palavras usadas aqui (as mesmas de `docs/spec/0.3.0.md`):
- **Idioma**: a língua dos textos e a localidade dos formatos (`pt-BR`, `en`, `es`). Segue o aparelho, escolhido uma vez ao abrir.
- **Catálogo**: `src/idiomas/<idioma>.js`, uma chave por texto.
- **Chave**: o nome do texto, em minúsculas com pontos (`backup.exportado`).
- **Idioma pronto**: catálogo que, comparado ao pt-BR, tem exatamente as mesmas chaves, o mesmo tipo em cada chave (texto ou plural), todo valor em texto não vazio, só `{marcadores}` que existem no pt-BR para a chave (os mesmos, quando não é plural) e `other` em todo plural. Só idioma pronto entra em uso; o resto fica em pt-BR.
- **País**: onde o negócio funciona (moeda, telefone, documentos, CEP, Pix, feriados). Não depende do idioma.

## Como funciona
- `src/idioma.js` (`Idioma`): escolhe o idioma pelo aparelho (`navigator.languages`; casa o código inteiro e depois só a língua; `en-US` vira `en`, `pt-PT` vira `pt-BR`; sem nada pronto, `pt-BR`). `Idioma.t(chave, valores)` devolve o texto; `Idioma.tem(chave)` diz se a chave existe; `Idioma.aplicar(document)` preenche o HTML e deixa o texto que já está no HTML quando a chave não existe em nenhum catálogo (nunca troca texto bom por chave crua).
- `src/formatos.js` (`Formatos`): `moeda`, `numero`, `data`, `hora`, `dataHora` por `Intl`, com a localidade do idioma e a moeda do país. Nunca escreva "R$", vírgula ou ponto de milhar à mão. `Formatos.moeda` mostra o valor que arredonda para zero sem sinal (zero comum, nunca zero negativo) e lança `RangeError("formatos:valor-invalido")` para o que não é número finito (`NaN`, `Infinity`, texto, `null`, `undefined`), em vez de mostrar o símbolo e `NaN`.
- `src/pais.js` (`Pais`) e `src/paises/BR.js`: `Pais.atual()` devolve o perfil (hoje sempre `BR`).
- `tests/textos.test.mjs` falha se sobrar texto de tela fora do catálogo.

Ordem no `index.html`: catálogos, `idioma.js`, `tema.js` e `guarda.js` ficam no `<head>`; `paises/BR.js`, `pais.js` e `formatos.js` vêm depois de `datas.js`, antes de quem os usa. Todo arquivo novo entra no `CASCO` do `sw.js`.

## 1. Pôr um texto novo
1. Escolha a chave (`area.assunto`, minúsculas, pontos e hífen) e acrescente em `src/idiomas/pt-BR.js` com o texto em pt-BR.
2. Acrescente a mesma chave em `en.js` e `es.js` com valor `""` (plural: as formas obrigatórias do idioma, vazias; veja o passo 4). O teste recusa se faltar ou sobrar chave.
3. No código: `Idioma.t("area.assunto")`. Com valor no meio da frase: `"Backup recusado: {erro}."` e `Idioma.t("backup.recusado", { erro: texto })`. Nunca monte frase por soma de pedaços: a ordem das palavras muda de idioma para idioma.
4. Plural: o valor vira objeto, escolhido por `valores.n`. Forma exata (`"0"`, `"1"`) vence a regra; depois `one`, `few`, `other`... do `Intl.PluralRules`. Cada idioma precisa das formas que o `Intl.PluralRules` dele usa (`new Intl.PluralRules("ru").resolvedOptions().pluralCategories`), e `other` sempre; formas exatas numéricas são opcionais; forma que o idioma não usa é acusada. Em pt-BR use a forma `"0"` onde sai "0 itens" (para o CLDR do português, 0 é `one`); o pt-BR também tem `many` (milhões), com o mesmo texto de `other`.
   `"itens.contagem": { "0": "0 itens", "one": "{n} item", "many": "{n} itens", "other": "{n} itens" }`  (en: `one` e `other`; es: `one`, `many` e `other`; ru: `one`, `few`, `many` e `other`)
5. No HTML: o texto em pt-BR continua dentro do elemento (primeira pintura sem piscar), com `data-t="chave"`. Atributos: `data-t-aria-label`, `data-t-placeholder`, `data-t-title`, `data-t-alt`, `data-t-aria-description`, `data-t-aria-placeholder`, `data-t-aria-roledescription`, `data-t-aria-valuetext`. O nome do app e a versão são marca: `data-marca`, e só vale para o texto igual ao `<title>` ou à versão (`v0.3.0`). Botão com texto usa `<button data-t>`, nunca `<input type="button" value="...">`; `<meta name="description">` com texto e `content:` com texto no CSS não se traduzem e o teste acusa. O elemento com `data-t` só pode ter texto dentro, nunca outro elemento.
6. Texto que a pessoa digitou (nome, observação) nunca passa por `t` e entra na tela por `textContent`. O valor passado a `t` nunca é lido como HTML nem como outra chave.
7. Rode `npm test`. O teste acusa, com arquivo e linha: frase solta no JS (inclusive `sw.js`) ou no HTML; literal com letra, mesmo de uma palavra só ou em maiúsculas, que vai direto para `.textContent`, `.innerText`, `.title`, `.placeholder`, `.alt`, `setAttribute("title" | "aria-label" | ...)`, `alert`, `confirm` ou `prompt`; "3 itens", "salvo:", "OK!" e HTML com texto; chave usada que não existe, chave de `t()` montada por template ou soma, chave do pt-BR que ninguém usa, catálogo desalinhado; arquivo `.mjs` ou `.cjs` em `src/`.
8. Texto que não é de tela (nome de evento, seletor CSS) e que o teste acusa por engano: `// texto-tecnico: <motivo>` na mesma linha, com motivo de pelo menos 3 palavras. Use o mínimo possível e nunca para texto que chega à tela; mensagem de erro que chega à tela vai para o catálogo, mesmo vinda de módulo puro.

## 2. Completar um idioma (en ou es)
1. Abra `src/idiomas/en.js` (as chaves já estão lá, com `""`).
2. Preencha todos os valores, mantendo os `{marcadores}` de cada texto (um idioma só pode usar marcadores que o pt-BR usa naquela chave; fora de plural, os mesmos). Em plural use as formas do próprio idioma (`one` e `other` em inglês; `one`, `many` e `other` em espanhol; `one`, `few`, `many` e `other` em russo); `"0"` e outras formas exatas são opcionais.
3. Para a palavra de confirmação do apagar tudo, preencha `apagar.palavra` (a comparação continua literal).
4. Idioma torto não entra em uso: chave a mais ou a menos, valor vazio, marcador diferente do pt-BR ou plural no formato errado deixam o app inteiro em pt-BR até o catálogo ficar certo. Depois de completo, `en-US` e `en-GB` usam `en`.
5. Revisão por falante nativo antes de publicar. Confira em 320, 390×844 e 1280: texto em inglês e espanhol costuma ser mais longo.
6. Para provar a tela antes da tradução, `tests/e2e/idioma.e2e.mjs` gera um `en` de teste a partir do pt-BR (texto trocado e 40% mais longo) e passa a tela por todos os estados.

## 3. Criar um perfil de país
1. Copie `src/paises/BR.js` para `src/paises/<PAÍS>.js` (código de duas letras em maiúsculas).
2. O perfil devolve: `codigo`, `moeda` (código ISO 4217), `ddi`, `primeiroDiaDaSemana` (0 = domingo, como `Date#getDay`), `telefone`, `cep` (ou o código postal do país), `documentos.pessoa` e `documentos.empresa` e `codigoPostal` (cada um com `valido(texto)` e `formatar(texto)`; são os nomes que o código do app usa), `tem(recurso)` e `feriados(ano)`.
3. Documento que só existe no Brasil (CPF, CNPJ) fica fora do perfil dos outros países: quem usa pergunta antes com `Pais.atual().tem("cpf")`.
4. Nomes de feriado vão para o catálogo (`feriado.<nome>`), nunca como texto no perfil.
5. Ao ter o segundo país, `src/pais.js` passa a escolher o perfil por app (hoje devolve sempre `BR`). Fora de `src/paises/` e `src/idiomas/`, nenhum identificador, texto, atributo do `index.html` ou seletor e `content` do `estilo.css` pode ter um pedaço igual a cpf, cnpj, cep, pix ou brl (`validarCpf`, `pix_chave`, `campo-cep` são acusados; `pixel` e `concept` não), nem "R$" ou "+55". Os valores dos catálogos podem citar Pix, CPF e CEP (um app brasileiro mostra "Pagar com Pix"), e os nomes das chaves são livres. O nome do recurso em `Pais.atual().tem("pix")` é a única exceção, porque é a pergunta ao perfil. O teste confere.
6. Acrescente o arquivo ao `index.html` (antes de `pais.js`) e ao `CASCO` do `sw.js`.
7. Dados de teste sempre fictícios.

## 4. Levar para um app já nascido do molde 0.2.x
1. Copie `src/idioma.js`, `src/idiomas/` (os três), `src/formatos.js`, `src/pais.js` e `src/paises/BR.js`; acrescente-os ao `index.html` na ordem descrita acima e ao `CASCO`.
2. Copie os testes: `tests/idioma.test.mjs`, `tests/formatos.test.mjs`, `tests/pais.test.mjs`, `tests/textos.test.mjs`, `tests/apoio/`, `tests/e2e/idioma.e2e.mjs` e `tests/e2e/medidas.mjs`; nos testes que leem `src/`, leia também as subpastas (`tests/versao.test.mjs`).
3. Troque, nos módulos que você já tem, cada texto de tela por `Idioma.t("chave")` (veja o antes e depois no `CHANGELOG.md`, 0.3.0). No `index.html`, ponha `data-t` em cada texto e `data-marca` no nome do app.
4. No `app.js`, chame `Idioma.aplicar(document)` logo no começo.
5. Mensagens montadas por soma de pedaços viram uma chave com `{marcadores}` (e plural quando tem contagem).
6. Onde o app tem "R$", CPF, CNPJ, telefone ou feriado escritos à mão, troque por `Formatos.moeda`, `Pais.atual().documentos.pessoa.valido(...)`, `Pais.atual().codigoPostal`, `Pais.atual().telefone` e `Pais.atual().feriados(ano)`. O que só existe no Brasil aparece na tela só se `Pais.atual().tem("pix")`.
7. Rode `npm test`: a lista de acusações do `tests/textos.test.mjs` é o seu roteiro até zerar.

## 5. Termos proibidos (0.10.0)
Cada app tem a palavra do produto (no Translado é "viagem", nunca "corrida"). O `npm test` acusa o termo errado em TODOS os catálogos de `src/idiomas/` (todas as chaves e as formas de plural) e nos textos do `index.html` e do `404.html` (texto, `aria-label`, `title`, `placeholder`, `alt` e a descrição da página; script, estilo e comentário ficam de fora). A mensagem diz o termo, o arquivo, a chave (ou a linha do HTML) e o que usar.
- **Lista do molde:** `tests/apoio/termos-proibidos.json`, pequena e neutra (clique/clicar, deletar/deletado, logar). Não edite: o molde pode atualizá-la.
- **Como o app herdeiro acrescenta termos:** crie `tests/apoio/termos-proibidos-do-app.json` (o molde não traz esse arquivo) copiando `tests/apoio/termos-proibidos-do-app.exemplo.json` e trocando os termos. Cada termo: `{ "proibido": "corrida", "use": "viagem", "motivo": "frase com pelo menos 3 palavras", "exceto": ["chave.liberada"], "idiomas": ["pt-BR"] }`; `exceto` e `idiomas` são opcionais (`exceto`: chaves do catálogo onde o termo pode aparecer; `idiomas`: só vale nesses catálogos, o padrão é todos). O teste confere a lista (sem repetição, `use` que não traz outro termo proibido).
- **Erros de configuração acusam** (e dizem qual arquivo): JSON inválido ou lista vazia; arquivo `tests/apoio/termo*.json` ou `*proibid*.json` com nome fora do padrão (ninguém o lê); `idiomas` com código que não existe em `src/idiomas/`; `exceto` com chave que não existe em nenhum catálogo.
- **Exceto de plural:** `"exceto": ["viagem.n"]` libera todas as formas (`viagem.n[one]`, `viagem.n[other]`); `"viagem.n[one]"` libera só aquela.
- **Também varridos:** `novidades.json` (cada linha), `manifest.webmanifest` (`name`, `short_name`, `description`, inclusive nos atalhos) e, nos HTML, os atributos `title`, `aria-label`, `placeholder`, `alt`, `value` e `label` (maiúscula e sem aspas valem) e o `content` do meta de descrição e de título. Não varre flexões: `deletar` não pega `deletando`.
- **Como casa:** palavra inteira, sem diferenciar maiúscula, acento nem espaço repetido: "corrida" pega "Nova CORRIDA." e "córrida", e não pega "incorrida" nem "corridas" (plural é outra palavra: acrescente à lista se também for proibido).
- Provas: `tests/termos.test.mjs` (catálogo com o termo falha, app herdeiro simulado, HTML), `tests/termos-com-app.test.mjs` (roda a suíte de termos numa cópia com o arquivo do app: um termo, o exemplo copiado, 15 termos) e mutantes `TP1` a `TP12`.

## 6. Catálogo de peça sob demanda (0.12.0)
- Peça que baixa só quando a pessoa pede (`docs/REGRAS-NO-MOLDE.md`, "Peça sob demanda") leva os textos num arquivo próprio, `src/idiomas/sob-demanda/<peça>.js`, com os três idiomas dentro (`{ "pt-BR": {...}, en: {...}, es: {...} }`). Ele baixa junto com a peça e se junta aos catálogos da página, então `Idioma.t("conferir.total", ...)` funciona como qualquer outra chave e as chaves da peça não pesam na abertura. A subpasta existe para o catálogo da abertura (`src/idiomas/*.js`, um idioma por arquivo) continuar com o formato de sempre.
- As conferências de texto (`tests/textos.test.mjs`: chave usada existe, chave sobrando, en e es com as mesmas chaves e marcadores) tratam o arquivo como parte do catálogo; a lista de termos proibidos dele é conferida em `tests/conferir.test.mjs`. Peça nova: acrescente o arquivo à linha `SOB_DEMANDA` de `tests/textos.test.mjs` e à conferência de termos.
- Completar en e es: as chaves da peça entram no mesmo passo de sempre (seção 2), no arquivo da peça; o idioma só entra em uso quando os catálogos da abertura estão completos, e as chaves da peça ficam completas junto.

