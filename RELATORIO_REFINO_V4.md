# Refino v4 "Campo em camadas": relatório de fechamento

Começou no fim da Fase 5 (02/12/2026) e segue com os pedidos seguintes; última atualização em 03/12/2026. O plano original aprovado está em [PLANO_REFINO_V4.md](PLANO_REFINO_V4.md).

## Resumo

- **Fases 0, 1 e 2:** feitas na sessão original.
- **Fases 3 e 4:** feitas por outro agente a partir do relatório de passagem e verificadas aqui.
- **Fase 5, ajuste do paper cut e header adaptativo:** feitos na sessão original. Estão no commit `472ab93` ("save" do cliente).
- **Colinas do rodapé em papel 3D, títulos numa família só e fundos compostos em three.js:** pedidos seguintes ao `472ab93`. Entraram na `main` no commit `4a2651d`, feito por mim a pedido do cliente.
- **Colinas sem borda clara e fundos em pasto ao vento:** pedidos seguintes ao `4a2651d`. Entraram na `main` no `c6d82a0`, feito por mim a pedido do cliente.
- **Modais mais largos (pedido de 03/12):** o CSS, o JS e os comparativos entraram no "save" `21f0312` do cliente, junto com imagens novas dele. A checagem no `validar_sistema`, o modo de captura `modais` e esta seção vieram depois.
- Os "save" são do cliente. Eu só faço commit quando ele pede, direto na `main`.

## Ajuste do paper cut (pedido de 02/12)

Colinas e pastos ficam **só no rodapé**. O cliente escolheu, numa rodada de perguntas:

| Onde | Antes | Agora |
| --- | --- | --- |
| Juntas das seções | 2 a 4 colinas por junta | **Folhas empilhadas**: cada seção é uma folha com cantos de 40px (24px no celular) apoiada sobre a anterior, com sombra dura dupla para cima |
| Zebu e bovinos (hero e campanha do Dynamis) | entre colinas | **Cortados pela borda** da folha seguinte. No celular, uma folha profunda sobe sobre o pé da cena |
| Embalagens (destaques, cards, vitrine, modal rápido, hero do produto e do catálogo) | entre duas colinas | **Duas folhas sobrepostas** na tinta da embalagem, com sombra dura, sem chão |
| Rodapé | paisagem dentro da chamada final | Home: a **paisagem** (colinas, cavalo, galinha, porco e prateleira) é o topo do rodapé. Catálogo e produto: rodapé com 2 colinas simples |

Componentes em `css/nucleo.css`:
- `.folha`: folha de seção.
- `.folhas` com `.folhas__folha--tras` e `.folhas__folha--frente`: palco das embalagens. A geometria vem de `--folhas-tras-pos` e `--folhas-frente-pos`.

## Colinas do rodapé em papel 3D (pedido de 02/12, depois do commit)

Escolhas do cliente:
- **Papel grosso iluminado**, parado.
- Animais e prateleira como estão.
- O mesmo relevo nas três páginas.

Cada camada de colina é um `<svg preserveAspectRatio="none">` com dois `<use>` das formas que o próprio rodapé define (`.colinas-defs`, no começo de cada `<footer>`):
- **Forma** (`.colinas__forma`): a cor da camada (`--c1…--c4`).
- **Volume** (`.colinas__volume`, `#colina-volume`): luminância por cima da cor, com branco a 16% no topo e preto até 28% na base. Funciona sobre qualquer cor. O plano que emenda no fundo do rodapé (`.colinas__camada--fecho`) usa `#colina-volume-fecho`, só com a luz do topo, para não criar degrau.
- **Profundidade:** duas sombras para cima, sobre a camada de trás. Um filete nítido de 1px (o corte do papel) e uma oclusão suave (`--colina-oclusao` e `--colina-desfoque`, metade no celular). O `clip-path: inset(-60% 0 0 0)` corta o que o desfoque espalharia abaixo da base.

`assets/svg/colinas.svg` saiu. As formas vivem no HTML de cada rodapé porque `fill: url(#gradiente)` herdado por um `<use>` que aponta para um arquivo externo não é confiável entre navegadores.

**Sem borda clara na crista (pedido de 02/12, depois dos fundos).** A crista de cada camada tinha um traço claro: `.colinas__borda`, branco a 34%, com 2,5px (1,75px no celular), sobre um path `colina-hN-crista`. A pedido do cliente, saíram o traço, os oito paths de crista e os tokens `--colina-luz` e `--colina-borda`. O recorte agora aparece só pelo filete escuro de 1px e pelo volume. O `validar_sistema.py` confere que nenhuma peça das camadas tem traço. Comparativo: `prints/refino_v4/comparativos/colinas_sem_borda_antes_depois.png`.

## Fundos compostos em three.js (pedido de 02/12, depois do commit)

O grafismo desta seção (curvas de nível e plantio) foi trocado pelo pasto ao vento, na seção seguinte. Carga, fallbacks, canvas por seção e a exceção da chamada continuam valendo.

Escolhas do cliente, em duas rodadas:
- **Composição:** luz de fim de tarde mais o grafismo do campo, em todas as seções. Os heros com foto e as cenas das campanhas ficam como estão.
- **Grafismo:** curvas de nível nas folhas escuras, linhas de plantio nas claras.
- **Intensidade:** sutil.
- **Movimento:** deriva lenta, em three.js.
- **Biblioteca:** cópia local do three.js.
- **Celular:** mesmo efeito, mais leve.

**Como funciona (`js/fundos.js`, módulo carregado nas 3 páginas):**
- **Carga:** depois do `load`, no tempo ocioso, o módulo importa `js/vendor/three.module.min.js`. São os arquivos oficiais da 0.185.0, a versão mais nova com build minificado oficial: `three.module.min.js` e `three.core.min.js`, 751 KB ou 187 KB em gzip, com os hashes conferidos e a licença MIT em `LICENSE-three.txt`.
- **Quando não liga:** com economia de dados ou sem WebGL, o módulo não carrega nada, e ficam as cores chapadas, que continuam sendo o fundo-base em CSS.
- **Desenho:** cada seção-alvo recebe um `canvas.fundo-campo` transparente como primeiro filho, abaixo do conteúdo e recortado pelos cantos da folha (`.tem-fundo-campo` isola as camadas). Um único contexto WebGL desenha cada seção visível no seu canto do buffer, e o pedaço é copiado para o canvas da seção.
- **Tema:** sai da cor de fundo computada, com a mesma regra de contraste do header. Escura: curvas brancas, com linha-mestra a cada cinco. Clara: fileiras em profundo, a cerca de 26px e inclinadas em -14°. Luz quente no verde, fria no marinho, dourada clara nas claras, sempre no canto superior direito, o mesmo sol das fotos. A base fica um pouco mais escura.
- **Orçamento:** só desenha as seções visíveis, com escala de resolução 0,75 no desktop (0,5 no celular), a 30 quadros por segundo (20 no celular). Seções muito altas têm teto de pixels, e a aba escondida pausa tudo. Com movimento reduzido, cada seção fica num quadro parado.
- **Tokens em `css/nucleo.css`:** `--fundo-linha-escuro` (4,5%), `--fundo-linha-claro` (4,5%), `--fundo-linha-mestra` (8%), `--fundo-luz` (9% nas escuras), `--fundo-luz-claro` (12% nas claras), `--fundo-base` (6%), `--fundo-base-claro` (3,5%) e `--fundo-deriva` (1; 0 para o relevo).
- **Exceção da chamada final:** ela não isola camadas, para o texto ficar acima da paisagem do rodapé. O canvas dela fica em `z-index: 0`.
- **Verificação:** o Chromium dos scripts sobe com `--enable-unsafe-swiftshader`, que dá WebGL por software ao headless sem GPU. `ir()` espera `HAGIL_FUNDOS.pronto`, e o `validar_sistema` confere em cada seção, nas 3 páginas, em 1440 e 390px:
  - o canvas existe, tem pixels e fica abaixo do conteúdo;
  - a deriva anda;
  - a escala é a esperada;
  - com movimento reduzido, o quadro fica parado.

## Pasto ao vento: um estilo só para os fundos (pedido de 02/12, depois do `4a2651d`)

O cliente pediu para padronizar a animação dos fundos e, numa rodada de perguntas, trocou o grafismo da seção anterior por um estilo único, mais elaborado, ainda em three.js. Carga, fallbacks, canvas por seção e a exceção da chamada continuam como descritos acima.

O que não era igual entre as seções (medido no `4a2651d`):

| O que | Como estava |
| --- | --- |
| Motivo | Curvas de nível nas folhas escuras; linhas de plantio nas claras |
| Ritmo | Curvas a ~1,3 px/s (mediana), com pontos a ~16 px/s onde anéis nasciam e sumiam; fileiras a ~0,35 px/s, quase paradas |
| Traço | 1,5–2,5 px no desktop; 2,3–3,8 px no celular e na grade do catálogo, que caía para a escala 0,504 pelo teto de pixels |
| Sol | A 22% da altura de cada seção: de 27 px a 1.365 px do topo |

Escolhas do cliente:

| Tema | Escolha |
| --- | --- |
| Estilo | Pasto ao vento: capim visto de cima, em traços finos na cor da seção, com rajadas que deitam o capim |
| Movimento | Deriva + rolagem |
| Presença | Média: o capim se lê como o material da folha, sem disputar com o texto |
| Cor | Tom sobre tom e dourado: o ouro deixa de ser exclusivo do premium e aparece no brilho das rajadas |

**Como ficou (`js/fundos.js`):**
- **Capim:**
  - touceiras numa grade de 24 px, com sorteio estável por célula, de 3 a 6 folhas;
  - folhas de ~15 a 37 px de comprimento e 1,3 a 1,8 px de largura, afinando até a ponta;
  - a direção de repouso segue um fluxo suave a favor do vento (redemoinhos largos), e manchas largas deixam o capim mais ralo ou mais denso;
  - a base de cada folha nasce transparente, então a touceira não acumula um ponto.
- **Vento:**
  - um só para o site, em coordenadas da página, da esquerda para a direita e descendo 8°;
  - rajadas de ~600 × 300 px atravessam a ~50 px/s e deitam o capim; entre elas, o capim balança de leve.
- **Cor:**
  - tom sobre tom da cor de cada folha: mais claro nas escuras, mais escuro nas claras, com 20% das touceiras em palha;
  - na rajada, o traço fica mais forte e puxa para o ouro;
  - as pontas deitadas ganham o brilho de `--ouro-3` (folhas escuras) ou `--ouro-1` (claras), mais forte perto do sol.
- **Luz:**
  - o sol fica no canto superior direito de cada folha, a 150 px do topo, com raio de 320 a 1.000 px conforme a largura;
  - saiu o escurecimento da base;
  - um ruído de meio nível desfaz os anéis que o gradiente fazia em 8 bits.
- **Movimento:**
  - o chão desliza 1,5 px/s a favor do vento;
  - na rolagem, o chão anda 85% da página e as pontas abrem a partir do centro da tela (perspectiva de cima);
  - com movimento reduzido, fica o quadro parado em T0 = 37 s, sem parallax.
- **Desenho:**
  - um `InstancedBufferGeometry` com uma folha-modelo (fita de 4 segmentos); touceira, folha e célula saem de `gl_InstanceID`, e não há buffer por seção;
  - cobertura analítica na largura do traço, para não serrilhar, e alfa pré-multiplicado;
  - cada seção desenha só a faixa na tela (mais 160 px), sempre na escala 0,75; o quadro parado desenha a seção inteira, em faixas;
  - o laço roda a 30 quadros por segundo parado (24 no celular) e a todo quadro durante a rolagem.
- **Tokens em `css/nucleo.css`:**
  - `--fundo-capim` (0,17) e `--fundo-capim-claro` (0,13);
  - `--fundo-ouro` (até 0,7, só nas pontas);
  - `--fundo-luz` (0,09) e `--fundo-luz-claro` (0,12);
  - `--fundo-vento` (1), `--fundo-deriva` (1,5 px/s) e `--fundo-profundidade` (1);
  - saíram `--fundo-linha-*` e `--fundo-base*`.
- **API de teste:** `HAGIL_FUNDOS` ganhou `estilo`, `secoes`, `folhas`, `pendentes`, `congela(t)` e `solta()`.

**Verificação:**
- `validar_sistema` 91/91. O check de fundos foi refeito. Em cada seção das 3 páginas, a 1440 e 390px, ele confere:
  - o canvas desenhado e abaixo do conteúdo;
  - o estilo capim, na escala 0,75 em todas as seções;
  - o vento andando;
  - com o vento congelado, só a rolagem muda o desenho.

  Com movimento reduzido, o quadro fica parado e a rolagem não muda nada.
- `validar_contraste`: os 84 pares no AA.
- `validar_viewports`: as 48 combinações, com o console limpo.
- `validar_interacoes`: 94/94.
- Com os quatro rodando em paralelo, a carga do SwiftShader atrasou o handler de rolagem e o desenho do rodapé do catálogo, e 7 checks do sistema falharam por tempo. Agora o header e os fundos esperam o estado assentar (até 3 e 4s) em vez de pausas fixas, e o sistema passa rodando sozinho.
- Instâncias por faixa desenhada: cerca de 22 a 23 mil no desktop e 8 mil no celular.
- `capturar_refino_v4.py tudo` refeito, com o console limpo.
  - Três prints de hero voltaram à versão anterior, porque só mudaram por enquadramento ou tempo de entrada: `bp360_hero`, `mobile_01_hero` e `mov_hero_t015`.
  - A grade em 768px foi recapturada, porque o recorte tinha saído desalinhado.
  - A prova em 360px e a campanha, a prova, o conteúdo e a rede no celular, que estavam desalinhadas antes, saíram certas.

**Arquivos:**
- comparativos em `prints/refino_v4/comparativos/`: `fundos_capim_home_desktop_antes_depois.png`, `fundos_capim_home_celular_antes_depois.png`, `fundos_capim_catalogo_produto_desktop_antes_depois.png`, `fundos_capim_catalogo_produto_celular_antes_depois.png` e `fundos_capim_rajada_0s_5s_10s.png`;
- vídeo `prints/refino_v4/fundos_capim_rajada.mp4` (20 s: rede, depois espécies) e GIF `prints/refino_v4/fundos_capim_rajada_rede.gif` (8 s). Foram montados a partir de quadros congelados a cada 1/20 s, com `ffmpeg`.

## Modais mais largos (pedido de 03/12)

Pedido: "aumente a largura dos modals, para que o conteúdo tenha mais espaço lateral e menos scroll, ajuste o layout conforme o modal". Escolhas do cliente, numa rodada de perguntas:

| Modal | Escolha |
| --- | --- |
| Diretório de distribuidores | Filtros na lateral, **só no desktop**; no celular, como está |
| Leitor do acervo | Sem preferência; ficou a recomendação: texto à esquerda e coluna lateral parada |
| Resumo do produto | Folha dupla maior (~960 px) |
| Celular | Sem preferência; com o "mobile manter como está", os três ficam iguais no celular e no tablet |

**Regra:** tudo entra em `@media (min-width: 921px)`, na camada onde cada modal já vivia. Abaixo disso nada muda. As cascas (sombra, raio, backdrop e entrada) ficam como estavam.

**Medido antes e depois** (movimento reduzido, filtro "Todos" com 72 fichas, artigo da glândula mamária, Dynamis MH1000):

| Tela | Diretório: largura e rolagem da lista | Leitor: letras por linha e rolagem | Produto: largura e embalagem |
| --- | --- | --- | --- |
| 1920×1080 | 960 → 1240 px; 12,6 → 7,1 telas | 78 → 66; 1,71 → 1,43 telas | 752 → 960 px; 265×370 → 299×397 |
| 1440×900 | 960 → 1240 px; 14,2 → 8,0 telas | 78 → 66; 1,89 → 1,62 telas | 752 → 960 px; 265×370 → 299×397 |
| 1280×800 | 960 → 1216 px; 17,8 → 9,3 telas | 78 → 66; 2,19 → 1,87 telas | 752 → 960 px |
| 1024×768 | 960 px; 19,0 → 13,8 telas (3 → 2 colunas) | 78 → 59; 2,29 → 2,16 telas | 752 → 960 px |
| 768×1024 e 390×844 | igual | igual | igual |

Em 1440×900 o cabeçalho do diretório baixou de 151 para 102 px, e a janela da lista subiu de 424 para 708 px. O resumo do produto continua sem rolagem em todas as telas.

**Como ficou:**
- **Diretório (`css/nucleo.css`, `@layer estrutura`):**
  - modal com `min(1240px, 100% - 4rem)` × `min(90vh, 900px)`;
  - grade de duas colunas: cabeçalho em cima, filtros numa coluna de 22rem à esquerda (fundo névoa, rola sozinha em telas baixas) e lista à direita;
  - cabeçalho com título e contagem na mesma linha;
  - UFs numa grade com todas à vista (saiu a faixa que rolava de lado), "Todas as UFs" na linha inteira;
  - lista em `repeat(auto-fill, minmax(15rem, 1fr))`: 3 colunas em 1240 e 2 em 1024;
  - contatos das fichas em linha (telefone e WhatsApp juntos; ficha e e-mail descem quando não cabem).
- **Texto de ajuda da busca:** no desktop, `js/main.js` troca o texto por "Nome, cidade, UF ou telefone" (as mesmas quatro chaves), porque o original (373 px) aparecia cortado na coluna. No celular e no tablet fica o de sempre. O HTML de `index.html` e o template de `garanteModalDistribuidores()` não mudaram.
- **Leitor (`js/main.js` e `css/home.css`, `@layer estrutura`):**
  - `abreEditorial()` agrupa o texto e a nota do acervo em `.editorial-modal__leitura`, e os produtos e botões em `.editorial-modal__lateral`. Sem estilo abaixo de 921 px, os dois blocos só empilham como antes;
  - modal com `min(1040px, 100% - 4rem)`; corpo em grade `minmax(0, 1fr) 20rem`;
  - a lateral é `sticky` com `top: 0`: fica parada enquanto o texto rola, alinhada à primeira linha;
  - botões da lateral empilhados, com largura cheia.
- **Produto (`css/catalogo.css`, seção 06):** modal com `min(60rem, calc(100% - 2rem))`, palco com pelo menos 31rem de altura, embalagem a 80% da altura (as largas seguem a regra `--largo`) e mais respiro na ficha. A estrutura é a mesma: embalagem à esquerda, ficha à direita, filete dourado no premium.

**Diferenças em relação ao plano:**
- A coluna de filtros ficou com 22rem, e não 20, para o texto de ajuda curto caber com folga (196 px em 208).
- A nota do acervo ficou embaixo do texto, e não na lateral: ela comenta o próprio artigo, e assim a lateral cabe inteira na tela enquanto fica parada.
- A meta era ~7 telas de rolagem no diretório em 1440×900; ficou em 8,0 (7,1 em 1920×1080). Telefone, WhatsApp e "Ficha oficial" não cabem numa linha só em fichas de ~260 px.

**Verificação:**
- **Celular e tablet iguais:** os três modais em 390×844 e 768×1024 (diretório, leitor, produto e produto de embalagem larga), antes × depois, pixel a pixel. Dentro da caixa do modal não há diferença. Os poucos pixels diferentes ficam nos cantos arredondados de cima, onde aparece a página por trás.
- **Validadores, um de cada vez:**
  - `validar_sistema`: 97/97 (os 91 de antes e 6 novos dos modais);
  - `validar_interacoes`: 94/94;
  - `validar_contraste`: os 84 pares no AA;
  - `validar_viewports`: as 48 combinações, com o console limpo.
- **Check novo no `validar_sistema` (item 13):** em 1440 confere o diretório com filtros na lateral, UFs à vista, 3 colunas e ajuda da busca inteira; o leitor com 60–75 letras por linha e a lateral parada e alinhada; o produto com duas colunas e sem rolagem. Em 390 confere que os três continuam como antes. Rodado contra uma cópia do `c6d82a0`, os três checks de desktop falham e os três de celular passam, como esperado.

**Arquivos:**
- comparativos em `prints/refino_v4/comparativos/`: `modais_distribuidores_antes_depois.png`, `modais_acervo_antes_depois.png` e `modais_produto_antes_depois.png` (1440×900);
- prints `desktop_15_modal_distribuidores`, `desktop_17_modal_produto` e o novo `desktop_18_modal_acervo` (e os de celular), refeitos com `capturar_refino_v4.py modais`, com o console limpo. Os de celular 15 e 17 mudaram só nos cantos arredondados, onde aparece a página por trás com as fotos novas do cliente; dentro da caixa do modal, nenhum pixel mudou.

## Cards parados, sombra neutra e filtros com hierarquia (pedido de 03/12)

Pedido: "preservando o layout atual, refine o design do catálogo, e deixe o movimento parallax mais sutil". O "parallax" era o movimento 3D dos cards ao interagir; o parallax de rolagem (foto da abertura, pasto ao vento, colina do rodapé) e o ponteiro no hero e nas campanhas ficaram como estavam. Escolhas do cliente, em duas rodadas de perguntas:

| Tema | Escolha |
| --- | --- |
| Movimento 3D dos cards | Só a embalagem: card parado, embalagem sobe 6 px |
| Sombra dos cards | Dupla neutra e curta |
| Foco do refino | Cards da grade, busca e filtros |
| Filtros no computador | Controle segmentado; header e busca presa numa faixa só |
| Filtros no celular | Como estão |

**Como ficou:**
- **Card parado (`js/movimento.js`, `css/nucleo.css`):** saíram o `data-mov="inclinar"` (giro de até 5°) e o levantamento da folha no hover. Vale para todos os cards de papel, inclusive espécies e destaques da home. No hover **e no foco por teclado** só a embalagem sobe `--embalagem-sobe` (−6 px; era −8 no catálogo e −10 nos destaques). As fotos das espécies mantêm o zoom leve.
- **Sombra (`css/catalogo.css`):** os cards do catálogo usam `--papel-passo-curto` (camadas de 3 e 6 px) no verde-escuro translúcido do sistema, no lugar da tinta da embalagem. A cor fica no palco. O card líder segue com sombra preta.
- **Corpo e etiquetas:** corpo branco em todos (saiu a alternância com creme) e sem etiqueta que só repete o subtítulo ("Linha Pet" + "Pet", "Bovinos, Bubalinos" + as mesmas).
- **Filtros a partir de 921 px:** "Todos / Grandes animais / Pet" num controle segmentado com o trilho do campo de busca; espécies e fases em chips de 34 px dentro de um alvo de 44 px. Até 920 px, as pílulas de antes.
- **Faixa única:** com a barra presa, o header assume a cor dela e fica opaco (`.site-header.junto`, ligado em `js/main.js` pelo atributo `data-header-junto`).
- **Busca:** a grade passa a se chamar "Resultados da busca", com "N produtos para “termo”".
- **Tokens:** `--raio-etiqueta`, `--texto-suave`, `--papel-passo-curto` e `--embalagem-sobe`; os fios do `catalogo.css` usam `--hairline`.

**Verificação** (linha de base numa cópia do `2ef7951` e depois no código novo):
- `validar_interacoes`: 94/94. O check "variação de superfície ativa na grade" virou "corpo branco em todos os cards da grade"; era o único que falhava, por cobrar a alternância removida. No `validar_contraste`, o par correspondente só mudou de nome.
- `validar_viewports`: todas as combinações, sem alvo abaixo de 44 px.
- `validar_sistema`: sistema verificado, antes e depois.
- `validar_contraste`: todos os pares no AA (chip de espécie 9,50:1; subtítulo no card 6,04:1).
- 32 checagens próprias (hover e foco no catálogo e na home, faixa única, segmento, etiquetas, título da busca, 390 px): todas passam. O headless informa `(hover: none)`; para o hover valer, o Chromium subiu declarando um mouse.
- **Celular:** filtros a 390 px iguais aos de antes (diferença máxima de 3 níveis em 255).
- **Home parada:** espécies, destaques e acervo sem diferença visível.
- Não testado: mouse e telas reais; tudo foi medido no Chromium headless.

## Títulos numa família só (pedido de 02/12, depois do commit)

Os títulos usam só a Bricolage Grotesque. A Anybody saiu da URL de fontes, do CSS e do token `--f-larga`.

- **Títulos de duas linhas** (hero, hero do catálogo, chamada final): a linha 1 segue condensada (80%, 800). A linha 2 vai para a largura normal da Bricolage (100%, 700), um pouco maior que antes para manter a presença, e continua em lima no hero e no catálogo.
- **Abertura de largura:** a linha 2 abre de 80% para 100% ao entrar na tela. Com movimento reduzido, já entra no estado final.
- **Credenciais da prova:** "2009" e "MAPA" ficam em Bricolage 800.
- **Nomes de produto:** continuam em Chakra Petch, por decisão do cliente. Não são títulos de seção.
- **Comparativos:** `prints/refino_v4/comparativos/tipografia_*_antes_depois.png`.

## Header (pedido de 02/12)

Funciona como antes do refino: transparente no topo, translúcido com blur ao rolar. Agora ele não tem borda e acompanha o tom de cada seção.

`main.js` lê a cor da seção sob o header e grava `data-tema` e `--header-fundo`. O tema é "claro" ou "escuro", conforme o texto que tiver mais contraste.

| Seção sob o header | Logo | Links e botão |
| --- | --- | --- |
| Clara | azul (`img/logo.webp`) | links marinho, botão floresta |
| Escura | branca | links claros |

Com o menu em folha cheia aberto, vale sempre o tema escuro.

## Verificação das Fases 3 e 4 (outro agente)

- **Ao receber:** contraste e viewports verdes, interações 94/94. O `validar_sistema` tinha 1 falha: no celular, o botão de atendimento cobria "Falar com o laboratório no WhatsApp" na página de produto.
- **Correção:** o botão de atendimento se recolhe sempre que o lugar dele cairia sobre um botão, link de ação, canal ou campo visível (`cobririaAcao` em `main.js`).
- **Modal rápido (código revisado):**
  - grava `?produto=` na URL (`pushState` e `popstate`);
  - Ctrl, Cmd, Shift ou clique do meio seguem para a página completa;
  - Esc fecha e o foco volta.
- **Página de produto (código revisado):** só mostra os blocos técnicos com dado preenchido. O chip "Reg. MAPA" só aparece com `registroMapa`, e não há texto de bula inventado.

## Fase 5: fechamento

### Legado apagado por medição

1. **Medição por regra:** cada regra de `css/legado.css` foi apagada do CSSOM, e o estilo computado dos elementos atingidos foi comparado com o de antes.
   - Foram 38 contextos: 3 páginas; larguras de 1440 a 390, com retrato; movimento reduzido; modais e menu abertos; filtros e linha Pet; produto largo e inexistente; um estado "sem JS".
   - As transições ficaram desligadas, para a medição não ler o valor inicial de uma transição.
2. **Medição por declaração:** nas regras vivas, o mesmo teste, declaração a declaração. Um atalho (`background`, `padding`) fica inteiro se qualquer longhand dele estiver viva.
3. **Porte:** sobraram 186 regras, que foram para camadas novas, abaixo de `componentes` e `secoes`, como o legado ficava:
   - `reset`: `[hidden]` e o bloco de movimento reduzido, os únicos `!important`.
   - `tokens`: os primitivos do `:root` antigo que alguma regra usa.
   - `base`: elementos e utilitários.
   - `estrutura`: o diretório de distribuidores no núcleo; o carrossel de campanhas e o leitor do acervo na home.
4. **Comparação antes × depois:** uma cópia congelada do site antes do porte foi comparada com a versão nova, elemento a elemento (estilo computado inteiro, com `::before` e `::after`), nos mesmos 38 contextos.
   - Pares de regras que davam o mesmo valor pareciam mortos quando medidos um de cada vez. Exemplos: `--campaign-bg` em `.campanha` e em `.campanha--dynamis`; `display: grid` em duas regras da trilha do carrossel.
   - Cada diferença apontou a regra do legado que fornecia o valor, e a regra voltou ao porte. Foram 58 declarações.
   - No fim, sobraram só as diferenças intencionais: a troca da fonte mono por Figtree nos modais.

### Outros itens

- **Breakpoints:** contrato único 1180 / 920 / 640, mais o 1080 do menu.
  - 1279 virou 1180.
  - "767 ou retrato até 1023" virou 920.
  - Os 767 da home (hero e espécies) viraram 920.
  - A foto 4:5 do hero vale até 640.
- **Carrossel no layout vertical (até 920px):** a troca de capítulo é um cruzamento de opacidade (`banners-3d.js`), sem câmera nem voo de embalagem. Por isso os `transform: none !important` herdados saíram.
- **Fontes:** a Spline Sans Mono saiu da URL do Google Fonts nas três páginas e do CSS. Os rótulos dos modais (diretório e acervo) agora são em Figtree, em frase, com 12px ou mais.
- **Copy de sistema:**
  - Na página de produto, cada ação tem um nome só: "Encontrar distribuidor" para a lista da página e "Ver todos os distribuidores" para o diretório.
  - Os links externos do diretório perderam a seta "↗" e avisam a nova aba para leitor de tela.
- **Limpeza:** saíram `scripts/podar_css.py`, que só servia ao legado, e os tokens `--oliva` e `--t-eyebrow`, que ficaram sem uso.

### Números

| | Antes (`style.css`, `207c9c6`) | Agora |
| --- | --- | --- |
| Linhas de CSS | 8.379, num arquivo só | 6.912: `nucleo` 1.751, `home` 3.287, `catalogo` 1.073, `produto` 801 |
| CSS baixado por página (gzip) | 46,7 KB em todas | home 25,7 KB · catálogo 16,5 KB · produto 15,0 KB |
| `!important` | 15 | 4, todos na camada `reset` |
| Famílias de fonte | 5 (com Spline Sans Mono e Anybody) | 3 (Bricolage nos títulos, Chakra Petch nos nomes de produto, Figtree no texto) |

### Camadas e arquivos

`@layer reset, tokens, base, estrutura, componentes, secoes;` (primeira linha de `css/nucleo.css`)

| Arquivo | Conteúdo |
| --- | --- |
| `css/nucleo.css` | reset, tokens, base, estrutura do diretório, componentes (botão, link, papel, folhas, colinas, produto, header, menu, dock, rodapé) |
| `css/home.css` | estrutura do carrossel e do acervo; seções da home e paisagem do rodapé |
| `css/catalogo.css` | catálogo e modal rápido |
| `css/produto.css` | página de produto |
| `js/movimento.js` | motor de movimento (`data-mov`) |
| `js/main.js` | header adaptativo, menu, botão de atendimento, acervo, rede, diretório |
| `js/catalogo-visual.js` | tinta por embalagem e lista premium (gerado por `scripts/gerar_visual.py`) |

## Verificação

Cada script sobe o próprio servidor e o Chromium headless. Rodar da raiz:

```
python3 -B scripts/validar_sistema.py      # fontes, H1, 12px e caixa alta (seções e modais), ouro, CLS, reduced-motion,
                                           # botão de atendimento, colinas só no rodapé e com relevo, header, camadas e !important,
                                           # fundos em pasto ao vento (escala, vento, parallax, quadro parado),
                                           # layout dos modais no desktop e no celular
python3 -B scripts/validar_interacoes.py   # 94 verificações
python3 -B scripts/validar_contraste.py    # 84 pares no AA
python3 -B scripts/validar_viewports.py    # 48 combinações
python3 -B scripts/capturar_refino_v4.py tudo
python3 -B scripts/capturar_refino_v4.py modais   # só os prints dos três modais
```

Rodar os validadores um de cada vez: em paralelo, a carga do SwiftShader atrasa checks que dependem de tempo.

Comparativos em `prints/refino_v4/comparativos/`:
- `fase5_*_antes_depois.png`: colinas × folhas, por seção.
- `fase5_rodape3d_*_antes_depois.png`: rodapé chapado × papel 3D.
- `fundos_capim_*`: curvas e plantio × pasto ao vento, e uma rajada atravessando a rede.
- `modais_*_antes_depois.png`: os três modais antes e depois de alargar, em 1440×900.

## Armadilhas conhecidas

- **`captureBeyondViewport: true`:** redimensiona a janela por um instante e dispara a media query de 1080px. Recortes que cabem na tela devem ser capturados sem ele (`_cdp_comum.recorta` já faz isso).
- **Rolagem suave:** `html { scroll-behavior: smooth }` está na base. Antes de capturar, usar `scrollIntoView({ behavior: 'instant' })`.
- **Cor de `color-mix`:** chega como `color(srgb r g b)` no `getComputedStyle`.
- **Medir estilo computado:**
  - Logo depois de mudar uma propriedade com `transition`, a leitura devolve o valor inicial. Desligar as transições antes de medir.
  - O hash precisa ordenar as chaves, porque a ordem das variáveis CSS muda.
- **Folhas:** cada seção sobe o tamanho de `--folha-raio` sobre a anterior. A seção de trás reserva esse espaço no `padding` de baixo.
- **Colinas:**
  - A paisagem da home é absoluta sobre a borda de cima do rodapé.
  - A chamada final reserva a altura dela e não pode isolar camadas (`isolation`), senão o texto fica abaixo da paisagem.
- **Fundos compostos:**
  - Tudo sai em alfa pré-multiplicado. O quad da luz usa `NoBlending`, e o capim usa a mistura `One`/`OneMinusSrcAlpha`. Com a mistura normal do three.js, a cor sai multiplicada pelo alfa duas vezes, e a luz vira uma névoa escura.
  - Com alfa baixo, um gradiente grande tem poucos degraus em 8 bits e faz anéis. O quad da luz soma um ruído de meio nível.
  - No headless, o Chromium precisa de `--enable-unsafe-swiftshader` para ter WebGL. Por ser software, a página fica mais lenta ali, e checks com transição precisam de tolerância.
  - O desenho parado de uma seção alta pode passar da pausa de 0,3s das capturas. `recorta` e `tela` esperam `HAGIL_FUNDOS.pendentes` zerar.
  - Para quadros do vento que não dependam da velocidade do SwiftShader, usar `HAGIL_FUNDOS.congela(t)`.
- **`position: sticky` dentro de uma área de rolagem com padding:** o `top` conta a partir do padding, e não da borda. Na lateral do leitor, `top: 0` cola alinhado ao texto; `top` igual ao padding fazia a lateral nascer deslocada.
- **Ouro do Dynamis na campanha:** a medição tem uma flutuação rara (2,97:1 numa rodada, 3,95:1 nas outras). Rodar de novo antes de mexer.

## Pendências de conteúdo

- Confirmar o texto da chamada final ("Leve a Hágil / para a sua região.").
- Informativos Nº 68, 74, 80 e 82 têm a mesma data (06/02/2026), e os vídeos apontam para o canal. Só sinalizados; dados intactos.
- "Descarte zero" e "Carência zero" foram mantidos.
- Rodapé "Projeto conceitual de redesign, estudo de UI/UX" mantido.
- "Dados oficiais capturados em 24/08/2026", no diretório, é data fixa no texto.
