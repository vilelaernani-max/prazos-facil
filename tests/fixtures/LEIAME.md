# Arquivos de exemplo

- `copia-0.6.1.json`: backup sem senha gerado pela 0.6.1, para provar que a cópia da versão anterior ainda restaura na 0.7.0 (`tests/senha.test.mjs`)
- `copia-0.7.0-com-senha.json`: backup com senha gerado pela 0.7.0 (senha "senha de teste 0.7.0", dois itens fictícios); guarda o formato: se um dia a cifra mudar, este arquivo precisa continuar abrindo (`tests/senha.test.mjs`)
- O nome do app (`prazos-facil`; as cópias nasceram com o nome do molde, `app-molde`, e foram refeitas com o nome do app) está dentro das duas cópias; a cifrada o leva também no cabeçalho autenticado, então um app herdeiro que troca `PREFIXO_APP` e `APP` precisa refazer a cópia cifrada (não basta editar o texto).
- `peso-sem-perda.json`: impressão dos três `.woff` (hash de cada tabela descomprimida) e dos quatro PNG de `icones/` (hash dos pixels RGBA no Chromium), tirada da 0.7.2; prova que a recompressão da 0.8.0 não mudou nada que se vê (`tests/leva8.test.mjs`, `tests/e2e/leva8.e2e.mjs`)
- `copia-0.12.0.json`: backup sem senha gerado pela 0.12.0 (selo recalculado para o nome `prazos-facil`, que entra na conta), o primeiro com `totais` e `selo` (3 itens fictícios, um com acento, CJK e emoji); guarda a conta do selo: se ela mudar um dia, este arquivo precisa continuar conferindo como "confere" (`tests/conferir.test.mjs`)
