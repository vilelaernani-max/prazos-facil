# Decisões do Prazos Fácil

O que foi decidido e por quê. Só entra o que foi dito ou feito de fato. A mais nova no topo. As decisões do molde até a 0.13.0 estão no histórico do `CHANGELOG.md` e em `docs/REGRAS-NO-MOLDE.md`.

## 2026-12-28: decisões da spec 0.1.0 (seção "Já decidido")
- **Escopo da 0.1.0 (27/12):** chamados mais garantias; assinaturas ficam para a 0.2.0. Registrar chamado é sempre grátis, sem limite, mesmo depois de qualquer teste (25/12).
- **Plano pago (25/12 e 27/12):** itens ilimitados, dossiê em PDF e backup no Drive. O grátis guarda 5 itens. Preço: R$ 9,90 por mês e R$ 79,90 por ano, o fixo da linha Fácil; é hipótese a medir (a validação apontou que pode ser baixo).
- **Cobrança e Drive na 0.1.0 (28/12):** entram já na 0.1.0, contra a recomendação do gerente (a versão fica maior e sai depois). Plugin de compra `capacitor-plugin-cdv-purchase` 13.20.0 e login do Google só para o Drive, escopo da pasta privada do app. Dossiê em PDF com jsPDF.
- **Garantia (25/12):** três tipos, legal, contratual e estendida. Texto de lei só com advogado, em RASCUNHO.
- **Aviso (27/12):** "Pôr na minha agenda" (arquivo de agenda) mais a lista "Decisões do dia" ao abrir o app.
- **Prazo prometido (27/12):** a pessoa digita a data ou "em N dias úteis"; o app calcula e mostra a data para conferir.
- **Nome (27/12):** "Prazos Fácil", provisório, escolhido por cartão. Sem INPI, domínio nem alias.
- **Nomes técnicos (28/12, T-1):** banco, chaves, `app` do backup e prefixo do cache passam a `prazos-facil`; as cópias de backup de teste foram refeitas com esse nome (a cifrada com a mesma senha e os mesmos itens).
