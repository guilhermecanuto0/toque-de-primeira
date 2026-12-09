# Direção B: cultura de bola (figurinha 1ª)

## Conceito
A marca é uma **figurinha**: o objeto que todo torcedor, de qualquer time, já colou num álbum. Dentro dela, o **1ª**, como "primeira" aparece em tabela e jornal ("1ª rodada", "1ª divisão"). O "a" do ordinal é uma **bola encostando na linha de cal**: o instante do toque. A ponta da figurinha descolando dá o gesto humano (alguém acabou de colar) sem precisar de ilustração.

## Processo
1. **Rascunhos** (`png/rascunhos.png`): A. meia-lua em P; B. bandeirinha de escanteio como 1; C. figurinha 1ª; D. placa de placar manual.
2. **Escolha: C.** É o único que diz "primeira" em português com um sinal que todo brasileiro conhece, carrega o "toque" dentro do desenho e se reconhece aos 32 px. O A virava placa de estacionamento, o B lia como bandeira de golfe e o D como ícone de calendário.
3. **Refino 1:** testei 4 contraformas para a bola do ª. O pentágono de ponta para cima parecia uma casinha, por isso ficou o **pentágono girado 18°**. A haste do "1" ficou sem pé, como número de placar.
4. **Refino 2, avatar:** a primeira versão era um adesivo redondo amarelo com o 1ª em preto e a ponta descolando. Descartei: um disco amarelo com número preto, no feed, ficava perto demais do avatar do 433. O avatar passou a ser **a própria figurinha, inclinada −6°, colada sobre papel-jornal**. É uma forma única no feed, um cartão retrato torto, e o sistema fica com um símbolo só.
5. **Refino 3, aplicações:** a etiqueta de série ficava amarela sobre a camisa amarela da Seleção. Ela virou uma figurinha colada por cima da faixa do gancho, com o contexto dentro da faixa, e isso resolve a leitura em qualquer foto. O apito do destaque Plantão foi redesenhado (antes parecia um "6").

## Arquivos
- `svg/`: `simbolo.svg`, `simbolo-mono-preto.svg`, `simbolo-mono-branco.svg`, `logo-horizontal.svg`, `logo-horizontal-negativo.svg`, `logo-vertical.svg`, `logo-vertical-negativo.svg`, `logotipo.svg` (só o nome), `avatar.svg`, `destaque-*.svg` (6). **Todos em curvas, sem dependência de fonte.** O símbolo é desenhado à mão (paths), e o nome foi convertido em curvas a partir da Futura com fontkit.
- `png/`: `avatar.png`, `logo-horizontal-claro.png`, `logo-horizontal-escuro.png`, `logo-vertical.png`, `capa-reel.png` (HISTÓRIA, Garrincha), `capa-reel-plantao.png` (PLANTÃO, Palmeiras, para mostrar o destaque por clube), `selo-reel.png`, `destaques.png`, `teste-pequeno.png`, `rascunhos.png`.
- `board.html`: a apresentação completa.
- `fonte/`: os geradores. `node fonte/gerar.cjs` refaz os SVGs, `fonte/renderizar.sh` refaz todos os PNGs e `node fonte/board.cjs` refaz o board. `nucleo.cjs` guarda a geometria do símbolo e as cores.

## Fontes usadas (todas instaladas no Mac)
- **Futura Condensed ExtraBold**: `/System/Library/Fonts/Supplemental/Futura.ttc` (face `Futura-CondensedExtraBold`). Nome, ganchos e etiquetas.
- **Futura Bold**: mesmo arquivo (face `Futura-Bold`). Só a ligadura "de".
- **DIN Condensed Bold**: `/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf` (cópia em `reels/fonts/`). Placar e números.
- **Inter ExtraBold**: `toque-de-primeira/reels/fonts/Inter-ExtraBold.ttf`. Legenda.
- **Avenir Next Medium/DemiBold**: `/System/Library/Fonts/Avenir Next.ttc`. Créditos e texto do board.
- Conversão em curvas: `fontkit` de `moqueca-news/reels/node_modules` (só leitura, nada instalado).

## Cores
| Nome | Hex | Uso |
|---|---|---|
| Amarelo figurinha | `#FFD400` | cor fixa da marca (o mesmo amarelo do sistema atual) |
| Tinta de jornal | `#1A1610` | letras, 1ª, faixa do gancho |
| Papel-jornal | `#E9E3D3` | fundo do avatar e dos destaques, verso da figurinha |
| Cal | `#FFFFFF` | texto sobre foto e faixa |
| Vermelho plantão | `#FF3D2E` | só a etiqueta PLANTÃO (herdado) |

**Por que é neutro:** mantive o `#FFD400`. É a cor da Seleção e nenhum dos 12 grandes usa amarelo como cor principal. Os riscos são o Mirassol (amarelo com verde) e o Amazonas (amarelo com preto), e as regras evitam os dois: nunca amarelo com verde na marca, nunca listra amarela e preta. O papel-jornal tira o par amarelo e preto do território do 433, porque aqui a marca é uma figurinha colada no papel, não um bloco chapado.

## Integração com os reels
- Em `composicao-toque.mjs`, o `monograma(46)` (o raio) passa a ser a figurinha (`svg/simbolo.svg`, 46 px de altura). O texto do selo vira `svg/logotipo.svg` negativo (TOQUE branco, PRIMEIRA amarelo), com a altura das letras igual à do "1" (≈ 29 px).
- Ganchos e etiquetas passam de DIN Condensed para Futura Condensed ExtraBold. Placar e números continuam em DIN.
- As etiquetas HISTÓRIA, EM NÚMEROS e QUIZ viram figurinha amarela com a ponta dobrada, levemente inclinada (−3°) sobre a faixa. PLANTÃO segue vermelho.
- A cor do time (`clubes.mjs`) continua na barra do gancho, no progresso, no contexto, na palavra falada e no placar. A marca nunca muda.
- Meio-tom de impressão: só no pé da foto, atrás do selo e do crédito.

## Ressalvas
- **O ª aos 32 px vira uma mancha.** O que se reconhece é o cartão amarelo inclinado com um "1". Isso basta para identificar o perfil, mas a graça do toque (bola na linha) só aparece a partir de uns 64 px.
- O "de" do selo de 46 px tem cerca de 17 px de altura. Lê bem no celular, mas é o limite: não diminua o selo.
- No avatar, o papel-jornal sobre o fundo branco do Instagram tem borda suave. Se o perfil preferir mais contraste no modo claro, a variante com fundo tinta já foi testada (`fonte/refino3.cjs`).
- O board e as páginas de render carregam as fontes do sistema por `local()`. Em outro computador sem Futura, o board cai em fontes substitutas. Os SVGs e PNGs não têm esse problema.
- A capa do Garrincha mostra o logotipo da revista El Gráfico no topo da foto, na zona coberta pela interface do Instagram. O crédito está na tela.
- Não comparei com o avatar atual do 433 ao vivo. A distância foi avaliada pela descrição do briefing (selo amarelo-limão e preto, tipográfico).
