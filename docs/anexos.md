# Anexos por tipo de app (da fábrica de apps, v1)

Aplique o anexo do tipo do app como critério de aceite da SPEC.

## A. PWA offline
- Service worker: versão nova invalida o cache antigo, e o app abre offline depois da primeira visita.
- localStorage/IndexedDB: disco cheio dá aviso, nunca perda silenciosa; duas abas sincronizadas (evento `storage` ou lock).
- Backup: exporta e reimporta igual; importa a versão anterior; recusa arquivo forjado e valida tipos no import.
- PDF com jsPDF: 2 mm de folga em `splitTextToSize` e conferência como imagem.
- iOS/Safari: instalação na tela inicial testada em 390×844.
- Publicação no Pages com Source = GitHub Actions habilitado.

## B. App com backend (Supabase, Worker)
- Banco local (Postgres 16) com as migrações aplicadas do zero. Nunca o Supabase real em teste.
- RLS: cada cliente vê só o que é dele, provado com dois usuários de teste.
- Chaves só no secret do servidor; a chave pública não abre o que a RLS fecha.
- Exclusão e exportação de conta (LGPD) testadas.
- Limites de uso e de gasto de API, quando houver IA.

## C. Ferramentas de survey e dados
- Validação numérica contra dados de referência (arquivo real ou sintético com resposta conhecida), com tolerância escrita na SPEC.
- Unidades, datum, projeção e fuso conferidos em todos os pontos de entrada e saída.
- Determinismo: mesma entrada dá a mesma saída, byte a byte quando possível.
- Arquivo grande e corrompido: o programa avisa, não trava nem devolve número errado em silêncio.
- Rotinas do Surveyor Monitor: só leitura, nunca alterar.

## Verificações fixas de todo app (fase 4 do roteiro)
- Data local, nunca `toISOString().slice(0,10)`.
- Backup da versão anterior restaura.
- Duas abas abertas não perdem escrita.
- Entrada com `<img onerror>` não executa.
- Funciona offline.
