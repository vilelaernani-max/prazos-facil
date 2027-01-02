# FAMILIA-VISUAL — identidade comum dos apps do Ernani

Versão 1 (01/11/2026). Extraída do Cuida Fácil v1.19 (`DESIGN.md` e CSS do `index.html`), que é a referência da família. Vale para os apps, não para o site. Cada app tem o seu `DESIGN.md` (tokens e componentes do app) e herda daqui o que não pode mudar.

Fonte de verdade em código: `estilo.css` deste molde. `tests/contraste.test.mjs` confere o contraste e a cor de marca; se este documento e o CSS divergirem, o CSS vence e o documento é corrigido.

## O que nunca muda entre os apps
1. **Cor de marca única:** `#47650B` no tema claro e `#CCE699` no escuro. Vale para o ícone, o `theme-color`, a impressão e os botões primários.
2. **Fontes:** Bricolage Grotesque 700 nos títulos (`letter-spacing` de -.03 a -.055em) e Atkinson Hyperlegible no corpo. Ficam em `fonts/`, nunca em CDN. Licença OFL em `licencas/`.
3. **Contraste AA** (4,5:1) em todo par de texto, nos dois temas.
4. **Alvos de toque:** botão de no mínimo 48 px (`.btn`) e 44 px (`.btn.sm`).
5. **Tema:** `data-theme` no `<html>`, padrão **claro**, escolha do usuário guardada no aparelho. O escuro não segue o sistema sozinho.
6. **Foco visível:** contorno de 3 px na cor de marca.
7. **Sem enfeite:** sombras quase nulas, sem vidro nem desfoque, sem gradiente em texto, sem emoji como ícone.

## Cores
| Token | Claro | Escuro |
|---|---|---|
| `--bg` (fundo, tingido pela marca) | #EEF3F1 | #111C18 |
| `--surface` | #FFFFFF | #1B2922 |
| `--ink` | #173F36 | #E7EFE8 |
| `--muted` | #566A60 | #ADBCB0 |
| `--line` | #DFE7DF | #34463A |
| `--accent` (marca) | #47650B | #CCE699 |
| `--accent-soft` | #EEF2E1 | #2F3A1C |
| `--on-accent` | #FFFFFF | #102519 |
| `--ok` / `--ok-soft` | #266B44 / #E2F0E7 | #72C996 / #1A3124 |
| `--warn` / `--warn-soft` | #A05D00 / #FAEEDA | #E5AA4E / #33281A |
| `--bad` / `--bad-soft` | #B0281F / #F7E2DF | #F08A80 / #3A221F |
| `--sos` | #B64035 | #B64035 |

Contraste medido no Cuida Fácil: branco sobre a marca 6,37; marca sobre o fundo 5,68; marca sobre `accent-soft` 5,44; `warn` sobre `warn-soft` 4,51; `muted` sobre o fundo 5,16. No escuro: `on-accent` sobre a marca 9,27; marca sobre o fundo 10,02.

## Tipografia
Base de 17 px (`html{font-size:17px}`, ajustável pelo usuário nos apps que oferecem A/A+/A++). Escala: rótulo .78rem · pequeno .875rem · corpo 1rem · h2 1,2–1,3rem · destaque 1,4–1,6rem · h1 `clamp(1.65rem, 3.3vw, 2.3rem)`. Números de hora com `tabular-nums`.

## Espaço e forma
Gutter de 24 px (16 px até 540 px). Cartão com padding 24 px (20 px no celular) e espaço de 18–20 px entre cartões. Raios: cartão 20 px, botão 12 px, banner 14 px, pílula 999 px.

## Componentes
- **Botão** `.btn`: contorno na marca; primário em marca cheia; ativo (`aria-pressed="true"`) em marca cheia. Rótulo é a ação ("Feito", "Registrar", "Exportar backup").
- **Banner** `.banner.ok|warn|bad`: fundo suave do estado, borda fina inteira (1 px, 35% da cor), sem listra lateral. O estado vem sempre com texto, nunca só pela cor.
- **Cartão** `.card`: superfície com borda `--line`; nunca cartão dentro de cartão.
- **Navegação:** abas fixas embaixo até 1099 px (76 px de altura), barra lateral de 230 px acima disso.
- **Folha inferior:** `role="dialog"`, `aria-modal`, Esc fecha, foco preso, sem desfoque. Modal só quando a tarefa precisa interromper.
- **Ícones:** traço de 1,6 a 1,8 px, `viewBox` 24, uma família só.

## Ícone do app
Quadrado de 512 com raio 112, preenchido com `#47650B`, glifo branco em traço de 1,7 (`viewBox` 24, escala 13,333, deslocamento 96). Versão maskable: fundo cheio sem raio, glifo com escala 11,667 e deslocamento 124 (zona segura). O glifo é a única parte que muda por app. Gerar os PNGs com `node tools/gerar-icones.mjs`.

## Tom do texto
Português do Brasil, frases curtas. O botão diz a ação. O erro diz o problema e a saída. Texto factual, de saúde, jurídico ou de norma não se muda sem o dono.

## Evitar
Texto-chapéu acima do título, numeração 01/02/03 sem função, cartão dentro de cartão, listra lateral colorida, gradiente em texto, emoji como ícone, modal para tarefa que não interrompe, animação que não respeita `prefers-reduced-motion`, hover fora de `(hover:hover)`.

## Como um app novo herda isto
1. Nasce do molde: já traz `estilo.css`, `fonts/`, `licencas/`, `src/tema.js` e os ícones.
2. Troca só o glifo do ícone e o nome. Nenhum token de cor muda sem proposta aprovada pelo Ernani.
3. Escreve o `DESIGN.md` do app com o que é só dele (telas, componentes novos), apontando para este arquivo.
4. Mudança nesta identidade sobe a versão do documento e é aplicada primeiro no molde, depois nos apps na próxima entrega de cada um.
