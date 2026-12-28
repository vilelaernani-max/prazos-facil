# Página hospedeira dos testes das peças do molde

O Prazos Fácil nasceu do APP-MOLDE 0.13.0, e as peças do molde (barra fixa, apagar com confirmação, guarda, rascunho, restauro, backup com senha, resumo, janela, prévia do PDF, idioma...) eram testadas de ponta a ponta numa página de demonstração (itens, cobranças e agenda). Na T-4/T-5 essa demonstração saiu do app e deu lugar às telas reais.

Esta pasta guarda a demonstração do molde (a versão do commit `f8b0911`, antes das telas) **só para os testes**: `servirHospedeira()` (em `tests/e2e/ajuda.mjs`) serve o que está aqui no lugar do que o app trocou, e todo o resto vem de `src/`. Ou seja, as peças testadas são as do app; só o palco é a demonstração.

- Nada daqui vai no `CASCO` do `sw.js` nem para os clientes (a pasta `tests/` não é publicada).
- Os testes que usam a hospedeira: `leva3` a `leva91`, `pecas`, `senha`, `previa-pdf`, `idioma`, `lembrete`, `dados` e `telas`.
- As telas reais do app têm testes próprios: `telas-prazos.e2e.mjs` (as telas e os critérios de aceite), `aba-velha.e2e.mjs` (duas abas na tela do item), `conferir.e2e.mjs` (Backup), `atualizacao-real.e2e.mjs`.
- As peças `nome.js`, `comece-por-aqui.js`, `cartao-horario.js` e `previa.js` saíram do app (peso: o app não as usa); as cópias daqui existem só para os testes antigos delas continuarem rodando como estavam. Se o molde deixar de testá-las, apague a cópia junto.
