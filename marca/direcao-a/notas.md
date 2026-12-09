# Direção A: "Transmissão / o instante do toque"

## A ideia
O símbolo escreve **1ª**, a abreviação brasileira de "primeira". O "a" do ordinal foi redesenhado: a barriga do "a" é a **bola** e a haste é a **chuteira**. A bola tem um lado reto, cortado paralelo à chuteira, com uma folga de 3 unidades. É o quadro exato do toque, quando a bola amassa no contato e ainda não saiu. O traço do ordinal faz o papel do gramado.

- Diz o nome sozinho: "1ª" = primeira (e "de 1ª" ainda quer dizer "de qualidade").
- Tem bola e contato, sem bola de clip-art, sem linhas de velocidade, sem escudo, estrela ou troféu.
- É geometria pura: retas em 2 ângulos (30° e 12°) e um círculo. Módulo de 14 unidades: a haste do "a" tem 1 módulo e a do "1" tem 2.

## Processo
1. **Rodada 1** (png/rascunhos.png, linha de cima): A1 Desvio (arco + ângulo), A2 "1ª", A3 monograma TP cortado, A4 Contato (bola achatada + chuteira).
   - A1 virou picareta ou cometa; A3 embola em 32 px; A4 lê "ID".
   - A2 era o único que dizia o nome, mas a bola sobre o traço lia **"1º" (primeiro)**, não "1ª".
2. **Rodada 2**: juntei A2 e A4. O "a" de um andar é bola + haste, então a haste virou a chuteira encostando na bola. Testei 4 variações; a de haste inclinada (B3) tinha mais movimento.
3. **Refino 1**: a haste do "a" subia muito acima da bola e lia como "d". Subi o ª para a altura de sobrescrito (topo alinhado ao topo do "1"), encurtei a haste e abri o espaço entre o "1" e o "a".
4. **Refino 2**: comparei o "a" fechado com o "a" com faceta e folga de contato. Ficou a folga: em tamanho grande conta a história, e abaixo de ~64 px ela some sozinha sem sujar a leitura. Também tirei um corte de 30° que eu tinha posto nos "I" de PRIMEIRA, porque o nome passou a ler "PR1ME1RA".
5. **Teste pequeno** (png/teste-pequeno.png): em 110 px lê "1ª" com clareza. Em 32 px o "1" segura a leitura e o "ª" vira uma mancha compacta, mas o disco amarelo continua reconhecível.

## Cores
| Nome | Hex | Uso |
|---|---|---|
| Amarelo Primeira | `#FFD400` | disco do avatar e do selo, "PRIMEIRA" no escuro, botão Siga (mantido do sistema atual) |
| Preto Estúdio | `#0B0B0C` | símbolo dentro do disco, faixa do gancho, fundos |
| Branco | `#FFFFFF` | "TOQUE DE" no escuro, texto sobre foto |
| Cinza Placar | `#8F9094` | créditos, apoio, linhas |
| Vermelho Plantão | `#FF3D2E` | só na etiqueta PLANTÃO (já existia) |
| Acento do clube | `reels/scripts/clubes.mjs` | barra de progresso, barra do gancho, etiqueta, palavra falada |

O amarelo continua por ser a cor da Seleção, sem dono entre os grandes clubes. O preto ficou neutro (`#0B0B0C`), sem o tom esverdeado do `#0B0F0C` atual. Se quiserem, dá para trocar no `composicao-toque.mjs` (opcional).

## Fontes
- **DIN Condensed Bold**: `/System/Library/Fonts/Supplemental/DIN Condensed Bold.ttf`. Usada no nome, convertida em curvas nos SVGs com o fontkit que já existe em `moqueca-news/reels/node_modules/fontkit`. Por isso os SVGs não dependem de fonte. "TOQUE DE" tem o espaçamento ajustado para ficar com a mesma largura de "PRIMEIRA".
- **Avenir Next Condensed** (`/System/Library/Fonts/Avenir Next Condensed.ttc`): contexto ao lado da etiqueta e textos do board.
- **Inter ExtraBold** (`toque-de-primeira/reels/fonts/Inter-ExtraBold.ttf`): legenda dos reels, como hoje.
- O símbolo não usa fonte: são paths desenhados à mão.

## Arquivos
- `svg/`
  - simbolo.svg (disco preto + 1ª amarelo)
  - simbolo-amarelo.svg (disco amarelo + 1ª preto: avatar e selo)
  - simbolo-mono-preto.svg, simbolo-mono-branco.svg
  - logo-horizontal.svg (escuro), logo-horizontal-claro.svg, logo-horizontal-mono-branco.svg
  - logo-vertical.svg, logo-vertical-claro.svg
  - logo-linha.svg / logo-linha-claro.svg (disco + nome numa linha: selo do rodapé)
- `png/`
  - avatar.png
  - logo-horizontal-escuro.png, logo-horizontal-claro.png, logo-vertical-escuro.png
  - capa-reel.png, selo-reel.png
  - destaques.png
  - teste-pequeno.png
  - rascunhos.png
- `board.html`: board da marca. As imagens são referenciadas por caminho relativo e o desenho de construção está embutido.

## Como plugar no reel
Em `composicao-toque.mjs`, `monograma()` pode devolver o conteúdo de `svg/simbolo-amarelo.svg` no lugar do raio, mantendo 46 px no rodapé e 64 px no fim. Para mudar a etiqueta da série para a ponta de 12°, use `clip-path: polygon(0 0,100% 0,calc(100% - 13px) 100%,0 100%)` no `#formato`, com padding direito um pouco maior. Não mexi em nenhum arquivo do sistema de reels.

## Ressalvas
- **Licença da DIN Condensed:** é uma fonte da Linotype licenciada com o macOS. Para uso comercial do logo ou registro de marca, vale confirmar a licença ou redesenhar as 8 letras do nome à mão. O símbolo já é 100% próprio.
- **Parentesco com o 433:** o símbolo é numérico, como o da 433. Ele se diferencia pelo ordinal, pela bola com chuteira e pelo amarelo-ouro (não limão), mas é o ponto a observar.
- **Folga de contato abaixo de 64 px:** some, e o "ª" vira "a" fechado. Isso é esperado, mas em 32 px o "ª" pode ler como borrão; o "1" carrega a leitura.
- **Fontes no board:** o board.html usa as fontes do sistema (DIN, Avenir) e a Inter por caminho relativo. Em outra máquina o texto cai para fontes parecidas. Os logos são SVG em curvas e não mudam.
- **Gancho da capa:** "SOSA DECIDE E O PALMEIRAS VENCE" é o texto-modelo do guia, só para mostrar o layout. Não é notícia.
