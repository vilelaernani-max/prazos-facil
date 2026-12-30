# Segurança do Prazos Fácil

O que o app precisa proteger e como. Conferido contra o código da 0.1.1 (`src/`). O portão (`T06`) reprova sem as cinco seções.

## Dados
- Itens comprados, notas, garantias, comprovantes (fotos e PDF) e o diário de contatos com empresas (protocolo, canal, o que falaram) ficam só no aparelho (IndexedDB `prazos-facil`, chaves `prazos-facil:*`). Não há servidor nem login.
- Quem sai do plano pago mantém o que cadastrou; nada é apagado por falta de pagamento.
- Texto do usuário entra escapado; o CSP do `index.html` não tem `unsafe-inline` nem `unsafe-eval` e só libera `connect-src` para o Google (Drive e login).

## Chaves
- Nenhuma chave no repositório. O `CLIENT_ID` do Google em `src/drive.js` é valor de exemplo até o Ernani criar o projeto no Google Cloud; com o exemplo, o app diz que o Drive não está disponível e não abre login. Não existe `client_secret` no app.
- O token do Drive vive só na memória da aba (~1 hora): nunca vai para `localStorage`, `sessionStorage`, IndexedDB, cookie nem log. O escopo é `drive.appdata` (pasta privada do app, nada além) e "Desconectar" revoga o token.

## Backup
- Exportar e restaurar em `src/backup.js`: envelope versionado, validado na importação. Limite de 50 MB, profundidade máxima 100, chaves `__proto__`, `constructor` e `prototype` recusadas. Senha opcional: PBKDF2-SHA-256 e AES-256-GCM pelo WebCrypto, com o cabeçalho autenticado.
- Restaurar recusa arquivo inválido sem mudar nada, e há teste do backup da versão anterior e de cópias refeitas com o nome do app.
- O backup no Drive (plano pago, T-9) envia o mesmo arquivo, com ou sem senha, para a pasta privada do usuário. O estado do plano NÃO entra no backup.

## Cobrança
- Plano grátis (5 itens) e pago (mensal ou anual) pela Google Play Billing, isolado em `src/plano.js` e só no Android. Registrar chamado é sempre grátis e sem limite.
- Preço e ciclo vêm sempre da Play: nenhum valor em reais mora no código (um teste varre os arquivos). O estado fica em `prazos-facil:plano`, com o relógio protegido (maior data vista), 30 dias sem falar com a Play e 3 dias de folga depois do fim informado; sem resposta, volta a "grátis" sem apagar dado.
- A caixa de aceite dos termos (grava versão e data) ainda não existe: pendência antes de lançar para cliente. Textos jurídicos seguem RASCUNHO.

## Links
- O dossiê em PDF e o `.ics` são gerados no aparelho e compartilhados pela pessoa. Telefone e WhatsApp da empresa viram `tel:` e `wa.me` a partir do que ela digitou.
- A página de retorno do login do Google (`drive-retorno.html`) recebe o token no endereço, entrega à aba do app e não o guarda.
