# Prévia do PDF antes de salvar (molde 0.11.0)

Regra do molde: **todo botão de PDF mostra a prévia antes de salvar**. A peça é `src/previa-pdf.js`; a spec, `docs/spec/0.11.0.md`.

## O que o app herdeiro copia
1. `src/previa-pdf.js` (entra no `CASCO` do `sw.js` e no `index.html`, depois de `janela.js`, `aviso-perto.js` e `aviso-falado.js`).
2. O bloco `Peças do molde 0.11.0` do `estilo.css` (só tokens da família).
3. As chaves `previa-pdf.*` dos três catálogos.
4. `frame-src blob:` na CSP do `index.html`, do `404.html` e do `_headers`. Sem isso o iframe do blob fica em branco.
5. Os testes `tests/previa-pdf.test.mjs` e `tests/e2e/previa-pdf.e2e.mjs` (o e2e usa o botão da demonstração; troque pelo botão do app).

## Como usar
```js
// o botão de PDF do app
PreviaPdf.gerarEPrevia(botao, async () => gerarMeuPdf(), { nome: "relatorio-dezembro", titulo: "Relatório de dezembro", aoSalvar: (blob, nome) => {} });
// ou, com o blob já pronto
PreviaPdf.abrir({ blob, nome, titulo });
```
`gerarMeuPdf` é o gerador do app (o molde não tem). O botão fica `aria-disabled` (sem `disabled`: o foco não se perde) e mostra "Gerando…"; ao terminar, o conteúdo dele (ícone, `data-t`) volta igual. Se falhar, passar de `limite` (opção, padrão 60 s) ou devolver algo que não é um `Blob` com `size` maior que 0, a mensagem aparece junto dele e é falada. Se a pessoa já saiu da tela, nada abre. Erros de `aoSalvar` e `compartilhar` do app não viram erro solto; cancelar a folha de compartilhar é silencioso. Para "Compartilhar" o app pode passar `compartilhar: (blob, nome) => ...`; sem isso a peça usa `navigator.share({ files })`.

## Quando o app precisa de pdf.js
A peça escolhe a prévia por detecção (`navigator.pdfViewerEnabled`), nunca pelo user-agent:
- Chrome, Edge e Firefox no computador: iframe com o visualizador do navegador. Não precisa de nada.
- **iPhone/Safari não renderiza PDF dentro de iframe de forma confiável; o Chrome do Android e a WebView do Android (APK pelo Capacitor) não têm visualizador embutido** (`pdfViewerEnabled` é falso). Sem renderizador o app mostra "Ver o PDF" (abre o blob em outra aba) e um aviso. Funciona, mas a prévia fica fora do app.
- Para a prévia dentro do app nesses aparelhos, o app registra um renderizador com pdf.js local:
```js
PreviaPdf.usarRenderizador(async (blob, container) => {
  // pdf.js em vendor/: carregue o documento do blob e desenhe cada página num <canvas> dentro de `container`
  // (canvas com max-width:100%; a classe .previa-pdf-paginas já rola por dentro).
});
```
Se o renderizador lançar erro, a peça cai sozinha para "Ver o PDF". O molde não traz pdf.js. Dependência nova só com o sim do Ernani; já aprovado para a família em 18/12/2026: **pdf.js 3.11.174, copiado em `vendor/`, licença Apache 2.0** (a Entrada e Saída Fácil já tem). Cuidado com o peso (conferir os tetos do app) e com o `worker` do pdf.js, que precisa de arquivo local e entra no `CASCO`.

## O que foi confirmado e o que NÃO foi
- Confirmado (Chromium/Chrome 159 de computador, teste automático): iframe com o PDF desenhado pelo visualizador, "Ver o PDF" em nova aba com `noopener`, renderizador chamado e queda para "Ver o PDF" quando lança, Esc, Voltar, foco, revogação do blob, download do PDF de exemplo (estrutura conferida e texto lido com `pdftotext`), medidas em 320, 390x844, 844x390, 768 e 1280 nos dois temas.
- **Não confirmado em aparelho real:** iPhone/Safari (se `pdfViewerEnabled` existe e o que o iframe mostra), Chrome e WebView do Android (a premissa é `pdfViewerEnabled` falso; não foi visto), o download com o atributo `download` em cada um, o Compartilhar de arquivo no iOS e no Android, o "Ver o PDF" dentro do app instalado (PWA em modo standalone e APK: a nova aba pode abrir fora do app ou ser bloqueada), e a prévia com pdf.js (não existe no molde). Teste em aparelho antes de afirmar que funciona.
- O PDF de exemplo da demonstração é só para provar o fluxo.
- **Esc dentro do visualizador de PDF não chega à página** (com o iframe, o foco no visualizador do navegador é outro documento; limite do navegador, medido como possível, não corrigível aqui). Por isso o foco inicial fica no Salvar e o botão Fechar, com o título, fica fixo no topo da janela, sempre à vista, mesmo em tela baixa (844x390, 640x400, 160x320).
- **A aba de "Ver o PDF" pode morrer**: ela abre o `blob:` numa aba nova; se o sistema descartar a aba (pouca memória, comum no celular) e a janela do app já tiver fechado, o endereço foi revogado e a aba não recarrega. **Validar em aparelho** (Android com Chrome e WebView do APK, iPhone com Safari e PWA instalado) antes de afirmar que funciona.
