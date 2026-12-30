# Modelo de dados (T-3, 0.1.0)

Banco IndexedDB `prazos-facil`, versão 2, quatro lojas (chave `id`). Todo registro tem `id`, `criadoEm`, `atualizadoEm` (ms, até 2100) e `rev` (sobe a cada gravação; a gravação com `rev` velha é recusada: duas abas e aba velha, ver `docs/INVENTARIO-DE-ESCRITORES.md`). Código: `src/armazenamento.js` (regras e banco) e `src/dados.js` (API sem tela, plano).

Texto livre: normalizado (NFC, espaços Unicode viram espaço, invisíveis saem), com glifo, limite em letras (code points). Datas `AAAA-MM-DD` que existem no calendário, de 1990 a 2099. Tudo entra na tela escapado.

| Loja | Campos | Limites |
|---|---|---|
| `itens` | `texto` (o nome), `tipo` (`compra`/`servico`), `loja`, `dataCompra`, `dataRecebimento` (não antes da compra), `duravel` (sim/não; a compra exige a resposta), `valor` (centavos, até `Limite.VALOR_MAXIMO`), `nota` (várias linhas) | nome 200, loja 120, nota 1000; 10.000 itens. Mais os campos de demonstração do molde (`situacao`, `vence`, `anexo`) |
| `garantias` | `itemId`, `tipo` (`legal`/`contratual`/`estendida`), `inicio`, `fim` OU `meses` (1 a 600; só um dos dois; fim não antes do início, mesmo dia vale), `quem` | quem 120; 10.000; no máximo uma `legal` por item |
| `chamados` | `itemId` (sem ele o chamado é avulso), `empresa`, `protocolo`, `instante` (ms do contato), `canal` (`telefone`, `whatsapp`, `email`, `chat`, `presencial`, `site`, `app`, `outro`), `com`, `disse` (obrigatório), `orientacao`, `prazo` (data prometida) | empresa 120, protocolo 60, com 120, disse 2000, orientação 2000; 10.000 |
| `comprovantes` | `itemId` OU `chamadoId`, `tipo` (`image/jpeg`, `image/png`, `application/pdf`), `nome`, `bytes`, `dados` (base64) | **2 MiB por arquivo** (2.097.152 bytes), nome 100, 200 comprovantes. O tipo declarado tem de bater com os primeiros bytes do arquivo (SVG e HTML nunca batem). O backup inteiro aceita 50 MB: uns 18 comprovantes cheios; acima disso o Exportar avisa e não gera |

Regras entre as lojas: garantia, chamado ligado e comprovante só existem se o item (ou chamado) existe, conferido na mesma transação. Apagar item leva as garantias e os comprovantes dele e solta os chamados (ficam avulsos); apagar chamado leva os comprovantes dele. O Desfazer devolve o que saiu (`copia` de `apagarItem`/`apagarRegistro`) e religa os chamados que ainda estão avulsos.

Plano: `Dados.podeCadastrarItem(plano, n)`; grátis guarda 5 itens (o 6º é recusado, na mesma transação), pago sem limite; chamado nunca é limitado; restaurar backup e editar não são limitados (quem cai do pago mantém o que tem).

Backup: `dados` leva `itens`, `garantias`, `chamados` e `comprovantes` e, se houver decisão marcada com "Já resolvi", `vistas` (textos, fora do banco) (lista que falta vale vazia: cópias do molde e da 0.1.0 sem tudo restauram). O Restaurar confere tudo antes de gravar e recusa referência solta, id repetido, campo desconhecido e anexo forjado; `rev` do arquivo não vale.

Resolvido na T-5: a foto é reencodada em canvas (sem EXIF, 1600 px). Pendência: o texto da confirmação do Restaurar conta tudo como "itens".
