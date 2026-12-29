# Plano 0.1.0: Prazos Fácil (nome provisório)

Spec aprovado por ele em 28/12/2026 (SPEC.md v0.2, com jsPDF, plugin de compra 13.20.0 e login do Google só para o Drive). Cada tarefa cabe numa sessão do construtor e passa pelo ciclo indicado. Ciclo completo inclui atacante, revisor-de-contas e revisor visual quando há tela; auditoria fria antes de publicar.

- [x] T-1: Repositório privado a partir do APP-MOLDE 0.4.x, nome e versão 0.1.0, catálogo de idiomas, `docs/spec/0.1.0.md`
  - Aceite: base do molde verde (`npm test`, `npm run test:e2e`)
  - Ciclo: leve · Arquivos: raiz, package.json, src/versao.js, sw.js
- [x] T-2: Datas e prazos: dias úteis com feriados nacionais (BR.js), garantia legal, contratual, estendida
  - Aceite: CA-3, CA-4, CA-5, CA-6 e exemplos 1 a 3 · Verificar: tabela de casos + propriedades
  - Ciclo: completo · Arquivos: src/prazos.js, src/paises/BR.js, tests/prazos.test.mjs
- [x] T-3: Dados e backup: item, garantia, chamado, comprovante em IndexedDB; exportar e restaurar; anexos
  - Aceite: CA-12, CA-13, CA-15 · Ciclo: completo
- [x] T-4: Chamado: registrar, linha do tempo, ligar a item, busca
  - Aceite: CA-1, CA-2, CA-8, CA-10, CA-14 · Ciclo: completo (tela)
- [x] T-5: Itens e garantias: lista recolhida, tela do item, limite de 5 no grátis
  - Aceite: CA-9 e exemplo 4 · Ciclo: completo (tela + plano)
- [x] T-6: Decisões do dia e "Pôr na minha agenda" (.ics)
  - Aceite: CA-2, CA-6, CA-7 · Ciclo: completo
- [x] T-7: Dossiê em PDF com prévia (gerador de PDF do molde, `src/dossie.js` sob demanda; jsPDF não entrou: não cabia no peso e não era preciso). Só no plano pago; no grátis, convite sem preço
  - Aceite: CA-11 · Ciclo: completo · Peso: `src/ics.js`, `src/dossie.js` e o catálogo do dossiê saíram do CASCO para a lista `TARDIO` do `sw.js` (baixadas em segundo plano depois da instalação e guardadas no cache na primeira busca); CASCO 220868 B de 221184 B (margem 316 B). Teto não subiu
- [x] T-8: Casca Android (Capacitor) + cobrança pela Play (mensal e anual, preço lido da Play) + plano vencido
  - Aceite: CA-16, CA-17 e exemplo 5 · Ciclo: completo · depende de T-5 · Feito sem compilar o APK (sem Android SDK no ambiente); compra real, acknowledge, restaurar e pendente só no aparelho (`docs/android.md`)
- [x] T-9: Backup no Drive (login do Google opcional, pasta privada do app)
  - Aceite: CA-18 · Ciclo: completo (dado pessoal, login) · depende de T-3 · Feito contra um Google falso; o login e a pasta de verdade só se provam com o ID do cliente que o Ernani cria (`docs/drive-configuracao.md`); sem ele a seção diz que o Drive ainda não está disponível. Peças em `TARDIO`, nada no CASCO além do glue em `app.js` e da CSP
- [x] T-10: Ajuda, Meus dados, política e termos em RASCUNHO (`docs/juridico/`); abertura de 3,0 s NÃO feita: o molde 0.13.0 não traz a abertura (marca só com o sim dele)
  - Ciclo: leve + revisor visual

Paralelo possível: T-2 e T-3 (arquivos distintos); depois T-4, T-5 e T-6; T-8 e T-9 por último.
Fora do plano e pedem sim dele: nome final, alias, INPI, logo, publicação, conta e envio à Play.
