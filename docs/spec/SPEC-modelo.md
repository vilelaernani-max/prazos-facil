# Spec: <nome do app ou da funcionalidade>

Versão do spec: 0.1 · <data>
Ciclo da fábrica: completo | leve (risco alto = dinheiro, assinatura, backup, dado pessoal ou de saúde, integridade, permissões, login, servidor)

## Objetivo
- **Resultado:**
- **Quem usa:** (em que situação, em qual aparelho)
- **Por que agora:**
- **Sucesso:** (como saber que deu certo)

## Vocabulário
Os nomes que o app usa, um por coisa, uma linha cada, com o que não usar. Sem detalhe de implementação.
- **Cliente:** quem marca o horário. Não usar: usuário.

## Critérios de aceite
Formato "dado / quando / então", numerados, cada um com teste ou captura.
- CA-1. Dado …, quando …, então …

Ruim: "o backup funciona". Bom: "dado um backup da 1.17.0, quando importado na 1.19.0, então todos os registros aparecem e nenhum campo vira HTML".

## Pilha
PWA sem build (HTML/JS puro) + módulos opcionais. Bibliotecas com versão.

## Comandos
Rodar local e rodar os testes (comando completo).

## Estrutura
Onde ficam o código, os testes e a documentação.

## Testes
Quais camadas provam cada critério: unitário, integração, e2e (390×844 e 1280), visual, documento gerado. O que pede ciclo completo.

## Limites
- **Sempre:**
- **Perguntar antes:**
- **Nunca:**

## Fora de escopo

## Dados tratados
O que é guardado, onde, por quanto tempo, como se exporta e como se apaga (LGPD).

## Suposições

## Perguntas em aberto (só o dono decide)
