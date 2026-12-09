# Toque de Primeira (@toquedeprimeira): guia de estilo dos reels

Versão 1, 09/12/2026. Baseado em:
- **Instagram:** análise feita hoje, no Instagram, dos reels de @433, @ge.globo, @espnbrasil, @tntsportsbr, @cazetv, @fabrizioromano e @sabecurioso;
- **Pesquisa web:** em `pesquisa/pesquisa-web-futebol.md`.

## Posicionamento
- **Proposta:** o futebol do dia, de primeira. Notícia rápida e curiosidade bem contada, para qualquer torcedor.
- **Tom:** confiável e com energia de transmissão. **Sem meme e sem deboche, com respeito a todas as torcidas.** Humor só quando o fato já é engraçado.
- **Mix diário (12 reels):** cerca de 7 notícias (PLANTÃO e EM NÚMEROS), 3 curiosidades (HISTÓRIA) e 2 interativos (QUIZ, depois TOP 3).
- **Distribuição dos clubes:** espalhar entre os grandes de todo o país. Nenhum clube aparece mais de 2 vezes por dia.

## O que os grandes perfis mostram (Instagram, 09/12)

| Perfil | O que funciona | Números vistos na aba Reels |
|---|---|---|
| @433 (79,5 mi) | Rosto em close e uma única linha de texto num selo amarelo | 3 a 92 mi de views |
| @tntsportsbr | Caixa de texto em caixa-alta sobre o lance. Emoção ("Isso é lindo demais! O Luva venceu muito na vida") e estatística ("Haaland: 63 gols em 63 jogos") | 6,7 mi / 4,5 mi / 1,2 mi |
| @cazetv | Faixa preta com frase de impacto em letra condensada branca, imagem em cima e embaixo | 105 a 307 mil |
| @espnbrasil | Interação: "Em quem você pensa quando vê esses clubes?", "Fato ou fake", "Quem é o jogador?" | 312 / 212 / 98 mil (acima da média deles) |
| @ge.globo | Declaração de personagem em card com aspas | 24 a 112 mil |
| @sabecurioso (306 mil) | Curiosidade com manchete no topo e 2 fotos | um reel com 104 mil |

**O que tiramos disso:**
1. O texto grande já precisa estar na tela no frame 0, porque ele vira a capa.
2. Uma ideia por reel.
3. Rosto ou placar no primeiro segundo.
4. Interatividade (quiz, enquete falada) puxa comentário.
5. Sem vídeo de jogo, porque o risco de strike é alto. A nossa vantagem é a narração autoral com dados, que também protege contra a regra de "agregador" de 30/04/2026.

## Identidade visual dos reels
- **Marca (escolhida em 09/12/2026, Direção B "Figurinha 1ª"):** uma figurinha de álbum amarela com moldura de papel e a ponta descolando. Dentro dela vai o **1ª** ("primeira"); o "a" é uma bola que encosta na linha de cal, o instante do toque. Arquivos oficiais em `marca/oficial/` (svg em curvas e png). O processo e as versões estão em `marca/direcao-b/`, e o gerador é `marca/direcao-b/fonte/renderizar.sh`.
- **Cores:**
  - tinta `#1A1610` (base, faixas e cartões);
  - papel-jornal `#E9E3D3` (fundo do avatar, moldura e verso da figurinha);
  - **amarelo da marca `#FFD400`**, fixo na figurinha, em "PRIMEIRA" e no selo "Siga". É a cor da Seleção e não pertence a nenhum clube grande;
  - **destaque do time da matéria** (`reels/scripts/clubes.mjs`): barra, etiqueta, palavra falada, números e placar. Exemplos: verde no Palmeiras, vermelho no Flamengo, branco no Corinthians;
  - no placar, cada time aparece na própria cor. Sem time (curiosidade geral, quiz) o destaque é o amarelo da marca;
  - clube preto e branco: o destaque fica branco e a palavra falada usa o amarelo, porque branco sobre legenda branca não destaca;
  - na pauta, campo `"time"` com o id do clube; no placar, `casaId` e `foraId`;
  - vermelho `#FF3D2E`, só na etiqueta PLANTÃO.
  - Por quê: verde-limão fixo parecia "perfil palmeirense". Com o destaque mudando, cada torcida vê a própria cor na notícia do seu clube, e o envio dentro da torcida (o sinal que mais pesa) fica mais provável.
- **Tipografia:**
  - gancho, etiqueta, números, placar e fim: Futura Condensed ExtraBold (fonte do macOS);
  - legenda: Inter ExtraBold.
- **Topo, desde o frame 0:** barra de progresso na cor de destaque, etiqueta da série com o contexto (competição ou clube) e o gancho em caixa-alta sobre faixa tinta com barra de destaque à esquerda. A etiqueta da série é uma figurinha colada: inclinada 3°, com a ponta dobrada.
- **Meio:** quadro de dado grande. Os tipos são placar, número, lista, comparação, troca, contagem 3-2-1 e revelação.
- **Legenda:** uma linha por vez, com a palavra falada na cor de destaque.
- **Base:** selo da marca (figurinha + TOQUE de PRIMEIRA, 46 px de altura), meio-tom de impressão discreto e o crédito da foto.
- **Ritmo:** corte de foto a cada ~2,2 s e em cada troca de bloco, com zoom de entrada e flash curto.
- **Som:** "pop" quando um dado entra, "tick" na contagem, "hit" na revelação e "whoosh" no final.
- **Fim (1,8 s):** logo, a pergunta de comentário e a etiqueta amarela "Siga @toquedeprimeira".
- **Voz:** Antonio (edge-tts) entre +8% (HISTÓRIA) e +14% (PLANTÃO).

## As 4 séries (os 4 reels-modelo)

| Série | Duração | Estrutura | Gancho | CTA |
|---|---|---|---|---|
| **PLANTÃO** | 18–28 s | fato + placar, quem decidiu, o que vem agora | quem fez + resultado ("Sosa decide e o Palmeiras vence") | envio para a torcida ("Manda pro palmeirense…") + pergunta |
| **EM NÚMEROS** | 25–35 s | 2–3 dados gigantes que explicam a notícia | número no título ("Bayern leva 5 em casa") | "Manda pro amigo que acha…" + enquete ("Maior zebra?") |
| **HISTÓRIA** | 35–50 s | pergunta → contexto → virada ("O detalhe:") → hoje | pergunta que todo mundo já se fez | "Manda pra quem não sabia" + opinião |
| **QUIZ** | 25–35 s | 3 pistas com foto desfocada → 3-2-1 → revelação | desafio ("Acerta com 3 pistas?") | "Acertou de primeira? Comenta!" |

**Próxima série a testar:** TOP 3, com contagem 3 → 1 e o nº 1 prometido desde o começo.

## Regras de roteiro
- O primeiro bloco já começa com o fato, sem vinheta e sem "você sabia".
- Use números concretos e diga a fonte uma vez.
- Nunca invente.
- Por bloco: 1 ideia, 1 imagem e no máximo 1 dado.
- O último bloco pede envio a alguém específico. O "Siga" entra sozinho no fim.
- Na foto, use só imagem com licença livre (Wikimedia Commons, Agência Brasil) ou foto oficial com permissão, sempre com crédito na tela. Foto genérica de estádio leva a marca "Imagem ilustrativa".
- Nunca use vídeo de transmissão nem print de post de outro perfil.

## Como medir (primeiras 2 semanas)
- Publicar cada série também como **Trial Reel**, com 2 ganchos diferentes.
- Comparar tempo médio assistido, % que viu até o fim e envios/alcance.
- Ficar com o mix que vencer.
