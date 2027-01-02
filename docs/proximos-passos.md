# Próximos passos

Ordem e aceite de cada tarefa em `docs/plano.md`.

1. T-2: datas e prazos (dias úteis com feriados nacionais em `src/paises/BR.js`; garantia legal, contratual e estendida).
2. T-3: dados e backup (item, garantia, chamado, comprovante em IndexedDB; exportar, restaurar, anexos). T-2 e T-3 podem andar em paralelo.
3. T-4, T-5 e T-6: chamado, itens e garantias (limite de 5 no grátis), Decisões do dia e .ics.
4. T-7: dossiê em PDF com prévia (jsPDF local).
5. T-8 e T-9: casca Android com cobrança pela Play e backup no Drive, por último.
6. T-10: Ajuda, Meus dados, política e termos em RASCUNHO, abertura de 3,0 s.
- Pedem o sim do Ernani: INPI, domínio, a cor do app (musgo no lugar do verde do molde), publicação, conta e envio à Play.

## Anotado na leva de correções da T-7 (ataque 1 e revisão visual 1, 28/12/2026)
Os achados de gravidade média e os de contagem foram corrigidos (ver `CHANGELOG.md`). O que ficou, com dono (o Construtor) e versão-alvo:
- B5 (0.2.0 ou antes): Restaurar ignora o limite de 5 itens do plano grátis; está em `docs/modelo-de-dados.md` como decisão de desenho. Se virar problema de cobrança, a T-8 decide.
- B6 (T-10): a confirmação do Restaurar conta garantias, chamados e comprovantes como "itens" ("O arquivo traz 4 itens") e depois diz "restaurado: 1 item". Já listada em `docs/modelo-de-dados.md`.
- B7 (0.2.0): o comprovante PNG só confere os 8 bytes iniciais; um PNG com HTML anexado depois restaura (blob com tipo image/png, não executa nada).
- E2 (decidido, sem mudança): o anel de foco de 3 px no h1 a cada troca de tela é o padrão do molde (acessibilidade 2, `src/anuncio-de-tela.js`: o foco vai ao título e o `:focus-visible` global o desenha); fica.
- E5 (T-10, com aparelho real): o seletor de arquivo nativo ("Choose File") sem estilo; no Android pt-BR sai em português. Validar no aparelho.
- V1 (aparelho real): campos de data mostram mm/dd/yyyy no Chromium de teste; confirmar dd/mm/aaaa no Android pt-BR.
- Não validado em aparelho: abrir comprovante PDF por blob sob a CSP no Chrome Android; disco cheio real; dobra do .ics no Google Agenda, Outlook e Apple; prévia do dossiê (iframe do PDF ou páginas desenhadas) no Chrome e na WebView do Android.

## Anotado na leva de 29/12/2026 (ataque 2 e revisor de contas)
Menores do ataque 2, sem correção: m2 aviso de relógio só em algumas telas; m3 emoji ZWJ no dossiê; m4 dossiê enorme congela a tela; m5 envio ao Drive monta o arquivo em memória; m6 `PISO` fixo no código; m7 título "Assinar pela Google Play" ativo na web; m8 jsPDF contra o gerador próprio (pede o sim do Ernani); m9 o PDF guarda metadados.
Baixos do revisor: B1, B4, B5 e B7 (fuso a oeste) seguem como estavam. Sobras minhas: `encerrada()` do plano ainda usa `Date.now`; abrir comprovante por blob no Android; `montar-web` não leva `drive-retorno` (Drive escondido no Android); baixar, PDF, .ics e backup indisponíveis no Android até o plugin de arquivos; selo FNV-1a de 32 bits (SHA-256 pede peso).
