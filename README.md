# Toque de Primeira

Reels narrados de futebol para o Instagram [@toquedeprimeira](https://instagram.com/toquedeprimeira): o futebol do dia, de primeira.

## Como funciona

O workflow [`reel.yml`](.github/workflows/reel.yml) roda 12 vezes por dia. Cada execução gera e publica um reel.

**Horário:** quem dispara é o [Relógio](.github/workflows/relogio.yml), um job de 15 s que confere a grade em [`.github/relogio.mjs`](.github/relogio.mjs) (07:07 08:37 10:07 11:37 13:07 14:37 16:07 17:37 19:07 20:37 22:07 23:37, horário de Brasília) e dispara o reel se a vaga ainda não teve reel. O agendador do GitHub atrasa até 2 h, então o relógio é chamado de fora, no minuto certo, pelo [cron-job.org](https://cron-job.org) (um job a cada 30 min, nos minutos 07 e 37):

- `POST https://api.github.com/repos/guilhermecanuto0/toque-de-primeira/actions/workflows/relogio.yml/dispatches`
- cabeçalhos `Authorization: Bearer <token>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`
- corpo `{"ref":"main"}`; resposta esperada: 204
- o token é um *fine-grained token* do GitHub só deste repositório, com a permissão **Actions: Read and write** e nada mais.

O agendador do GitHub chama o mesmo relógio como reserva; a trava impede reel em dobro na mesma vaga. Para mudar os horários, edite só a `GRADE` do `relogio.mjs`.

**Máquina:** desde 12/12 o reel roda em Linux (`ubuntu-latest`) por padrão; `TOQUE_RUNNER=macos-15-intel` volta ao Mac com a Futura. **Reserva:** se a máquina Mac do GitHub não chega em 12 min, ou o reel falha antes de publicar (ex.: Mac sem FFmpeg), o próprio reel (Mac que falha antes de publicar) ou o Relógio (reel parado na fila) repete a vaga no `ubuntu-latest` (até 3 tentativas por vaga). No Linux o título usa a Roboto Condensed (livre) no lugar da Futura.

**Plantão (notícia urgente fora da grade):** o vigia [`plantao.mjs`](reels/scripts/plantao.mjs) lê os portais a cada ~10 min (workflow Plantão + cada toque do Relógio). Fato de clube grande que 3 ou mais portais dão ao mesmo tempo, com verbo de fato (eliminação, título, demissão, contratação, lesão...), e que ainda não foi ao ar vira reel na hora (`reel.yml` com `urgente`). Até 4 por dia (`PLANTAO_MAX_DIA`). O roteiro usa um **dossiê** (a matéria + até 2 de outros portais) e, se o checador reprovar, é reescrito uma vez sem o trecho apontado.

1. **Coleta** ([`fontes.mjs`](reels/scripts/fontes.mjs)): as últimas notícias das 3 horas anteriores. As fontes são os RSS de ge, UOL Esporte, ESPN, Gazeta Esportiva, Estadão, Placar e Trivela, mais o Google Notícias como sinal de assunto quente.
2. **Escolha** ([`redacao.mjs`](reels/scripts/redacao.mjs)): o Gemini age como editor-chefe e escolhe a notícia mais forte. Ele evita repetir assunto e limita a 2 posts por clube por dia.
3. **Roteiro**: o Gemini escreve 4 ou 5 falas só com fatos da matéria. Números dos quadros que não aparecem no texto são descartados.
4. **Checagem**: uma segunda leitura compara cada fala com a matéria e reprova o reel se algo não estiver lá.
5. **Fotos** ([`fotos.mjs`](reels/scripts/fotos.mjs)), com quatro travas contra foto errada:
   - **identidade:** cada nome do roteiro (pessoa, estádio, competição, CBF/Fifa) vira uma entidade do Wikidata, e o Gemini escolhe o candidato certo lendo a matéria. Na dúvida, ninguém (homônimo nunca entra);
   - **acervo em camadas**, só com licença livre e crédito no vídeo: fotos da entidade (imagem oficial, "retrata" no Commons, categoria), depois **jogos recentes do clube da notícia** (categorias "Matches of …" dos últimos 2 anos), depois o estádio. Ficam de fora: foto com outro clube nos metadados (torcida do Botafogo em notícia do Flamengo), foto de agência reenviada como livre ("Divulgação", Reuters, Getty…), print/frame de vídeo, futebol feminino/de base/amputados quando a notícia é do time principal;
   - **olho:** o Gemini vê cada candidata, reprova o que não serve (inclusive marca d'água de canal e foto em preto e branco de clube) e dá nota de 0 a 10 **para cada trecho da fala**: pessoa citada, assunto e tom (nada de festa em notícia de dívida). Também marca onde está o rosto;
   - **distribuição:** cada trecho recebe a foto que mais combina; a capa vai para o protagonista; cada foto aparece em no máximo 2 trechos; foto usada nos últimos 3 dias perde pontos (o histórico guarda as fotos de cada reel).
   O recorte vertical põe o rosto a 60% da altura (livre do título e do cartão de número); foto pequena vira cartão sobre ela mesma desfocada, sem esticar. A arte da marca só entra quando nada disso serve. Para testar só as fotos: workflow "Testar fotos (sem vídeo)" (gera `prova.jpg` com a tela de cada trecho) ou `node scripts/fotos.mjs pautas/X.json`.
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
