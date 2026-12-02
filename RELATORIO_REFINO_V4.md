# Refino v4 "Campo em camadas": relatório de fechamento

Estado em 02/12/2026, ao fim da Fase 5. O plano original aprovado está em [PLANO_REFINO_V4.md](PLANO_REFINO_V4.md).

## Resumo

- **Fases 0, 1 e 2:** feitas na sessão original.
- **Fases 3 e 4:** feitas por outro agente a partir do relatório de passagem e verificadas aqui.
- **Fase 5, ajuste do paper cut e header adaptativo:** feitos na sessão original. Estão no commit `472ab93` ("save" do cliente).
- **Colinas do rodapé em papel 3D, títulos numa família só e fundos compostos em three.js:** pedidos seguintes ao commit; estão no working tree sobre `472ab93`.
- Nenhum commit foi feito por mim. Os "save" são do cliente.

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

Cada camada de colina é um `<svg preserveAspectRatio="none">` com três `<use>` das formas que o próprio rodapé define (`.colinas-defs`, no começo de cada `<footer>`):
- **Forma** (`.colinas__forma`): a cor da camada (`--c1…--c4`).
- **Volume** (`.colinas__volume`, `#colina-volume`): luminância por cima da cor, com branco a 16% no topo e preto até 28% na base. Funciona sobre qualquer cor. O plano que emenda no fundo do rodapé (`.colinas__camada--fecho`) usa `#colina-volume-fecho`, só com a luz do topo, para não criar degrau.
- **Borda da crista** (`.colinas__borda`): traço claro (`--colina-luz`, 2,5px; 1,75px no celular). Fica no path `colina-hN-crista`, sem o fechamento, com `vector-effect="non-scaling-stroke"`.
- **Profundidade:** duas sombras para cima, sobre a camada de trás. Um filete nítido de 1px (o corte do papel) e uma oclusão suave (`--colina-oclusao` e `--colina-desfoque`, metade no celular). O `clip-path: inset(-60% 0 0 0)` corta o que o desfoque espalharia abaixo da base.

`assets/svg/colinas.svg` saiu. As formas vivem no HTML de cada rodapé porque `fill: url(#gradiente)` herdado por um `<use>` que aponta para um arquivo externo não é confiável entre navegadores.

## Fundos compostos em three.js (pedido de 02/12, depois do commit)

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
                                           # botão de atendimento, colinas só no rodapé e com relevo, header, camadas e !important
python3 -B scripts/validar_interacoes.py   # 94 verificações
python3 -B scripts/validar_contraste.py    # 84 pares no AA
python3 -B scripts/validar_viewports.py    # 48 combinações
python3 -B scripts/capturar_refino_v4.py tudo
```

Comparativos em `prints/refino_v4/comparativos/`:
- `fase5_*_antes_depois.png`: colinas × folhas, por seção.
- `fase5_rodape3d_*_antes_depois.png`: rodapé chapado × papel 3D.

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
- **Fundos compostos:** o shader entrega alfa pré-multiplicado, então o material usa `NoBlending`. Com a mistura normal do three.js, a cor sai multiplicada pelo alfa duas vezes: a luz vira uma névoa escura e as linhas brancas somem. No headless, o Chromium precisa de `--enable-unsafe-swiftshader` para ter WebGL. Por ser software, a página fica mais lenta ali, e checks com transição precisam de tolerância.
- **Ouro do Dynamis na campanha:** a medição tem uma flutuação rara (2,97:1 numa rodada, 3,95:1 nas outras). Rodar de novo antes de mexer.

## Pendências de conteúdo

- Confirmar o texto da chamada final ("Leve a Hágil / para a sua região.").
- Informativos Nº 68, 74, 80 e 82 têm a mesma data (06/02/2026), e os vídeos apontam para o canal. Só sinalizados; dados intactos.
- "Descarte zero" e "Carência zero" foram mantidos.
- Rodapé "Projeto conceitual de redesign, estudo de UI/UX" mantido.
- "Dados oficiais capturados em 24/08/2026", no diretório, é data fixa no texto.
