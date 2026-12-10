# Toque de Primeira

Reels narrados de futebol para o Instagram [@toquedeprimeira](https://instagram.com/toquedeprimeira): o futebol do dia, de primeira.

## Como funciona

O workflow [`reel.yml`](.github/workflows/reel.yml) roda 12 vezes por dia. Cada execução gera e publica um reel.

1. **Coleta** ([`fontes.mjs`](reels/scripts/fontes.mjs)): as últimas notícias das 3 horas anteriores. As fontes são os RSS de ge, UOL Esporte, ESPN, Gazeta Esportiva, Estadão, Placar e Trivela, mais o Google Notícias como sinal de assunto quente.
2. **Escolha** ([`redacao.mjs`](reels/scripts/redacao.mjs)): o Gemini age como editor-chefe e escolhe a notícia mais forte. Ele evita repetir assunto e limita a 2 posts por clube por dia.
3. **Roteiro**: o Gemini escreve 4 ou 5 falas só com fatos da matéria. Números dos quadros que não aparecem no texto são descartados.
4. **Checagem**: uma segunda leitura compara cada fala com a matéria e reprova o reel se algo não estiver lá.
5. **Fotos** ([`fotos.mjs`](reels/scripts/fotos.mjs)), com três travas contra foto errada:
   - **identidade:** cada nome do roteiro vira uma entidade do Wikidata, e o Gemini escolhe o candidato certo lendo a matéria. Na dúvida, ninguém (homônimo nunca entra);
   - **acervo:** só fotos ligadas a essa entidade (imagem oficial, arquivos marcados "retrata" no Commons, categoria), com licença livre e crédito no vídeo. Escudos e logos ficam de fora;
   - **olho:** o Gemini vê cada candidata e reprova mapa, documento, paisagem, foto ruim ou rosto escondido.
   Sem foto aprovada da pessoa, entra o estádio do clube (marcado "imagem ilustrativa") e, por último, a arte da marca. Para testar só as fotos: workflow "Testar fotos (sem vídeo)" ou `node scripts/fotos.mjs pautas/X.json`.
6. **Vídeo** ([`narrado-toque.mjs`](reels/scripts/narrado-toque.mjs) e [`composicao-toque.mjs`](reels/scripts/composicao-toque.mjs)): narração com edge-tts e renderização com HyperFrames.
7. **Publicação** ([`postar.mjs`](reels/scripts/postar.mjs)): o reel vai ao ar pelo WoopSocial e entra no histórico em [`estado/postados.json`](estado/postados.json).

## Configuração (Settings → Secrets and variables → Actions)

| Nome | Tipo | Para quê |
|---|---|---|
| `GEMINI_API_KEY` | secret | **Obrigatória.** Escolha, roteiro e checagem. |
| `GEMINI_API_KEY_RESERVA` | secret | Opcional. Usada quando a principal fica sem cota. |
| `WOOPSOCIAL_API_KEY` | secret | Conta do WoopSocial com o @toquedeprimeira conectado. Sem ela, o reel é gerado e guardado como artefato, mas não é publicado. |
| `WOOPSOCIAL_PROJECT_ID` | variable | Opcional. Projeto do WoopSocial onde o perfil está. |

## Rodar na máquina

```bash
cd reels && npm install
node scripts/fontes.mjs 3            # últimas notícias das 3 h anteriores
node scripts/auto.mjs --sem-video    # só escolha e roteiro
node scripts/auto.mjs --dry          # gera o vídeo sem publicar
node scripts/narrado-toque.mjs todas # pautas feitas à mão (pautas/toque.json)
```

Precisa de Node 22, ffmpeg, `pip install edge-tts` e macOS, por causa da fonte Futura do sistema.

## Marca

A direção escolhida é a "Figurinha 1ª". Os arquivos oficiais ficam em [`marca/oficial`](marca/oficial) e o guia em [`guia-de-estilo-reels.md`](guia-de-estilo-reels.md).
