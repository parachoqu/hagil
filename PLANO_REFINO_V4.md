# Refino da interface Hágil: "Campo em camadas"

## Contexto

Site estático da Hágil Terapêutica (HTML/CSS/JS puro, sem build): home, catálogo (38 produtos) e página de produto. Já passou pelo Campo Vivo v1 (PDF de 08/2026), pelo refino v2 e pelo v3 (commit `207c9c6`). Pedido: refinar a interface atual com `frontend-design` e `animatedwebs:style`.

**O que você decidiu nas perguntas**
- **Profundidade:** reinterpretação ousada dentro da marca. Logo, gota, embalagens e fotos não mudam.
- **Tom:** cinema + ciência + campo, com **paper cut** e o **mais cinético** possível.
- **Público:** distribuidor e revenda primeiro. Essa pessoa precisa encontrar "Seja um distribuidor" e "Rede e suporte".
- **CTA por etapa:** home e catálogo levam ao produto; o produto leva ao distribuidor.
- **Paleta:** floresta + marinho, com toque premium vindo do **dourado das embalagens**.
- **Paper cut:** gráfico e limpo (cor chapada, sombra nítida, curvas lisas, sem textura), na ideia de **colinas e pastos**. Aplicado em divisórias de seção, cards e painéis, rodapé + CTA final, hero + campanhas.
- **Movimento:** parallax de camadas, tipografia cinética, cards que reagem e seções que se abrem.
- **Hero:** palco com colinas de papel, com as imagens de animais.
- **Tipografia:** Bricolage condensada + display extralargo nos títulos. Nomes de produto em **Chakra Petch**, sempre em caixa alta, nome em bold e subtítulo em regular. Linha premium (**Dynamis, Máximo Baby, Máximo L, Máximo C**) com **gradiente dourado** igual ao das embalagens.
- **Produto:** modal rápido + página completa.
- **AnimatedWebs:** seguir sem o catálogo (o servidor `mcp.animatedwebs.com` deu timeout). A camada de tokens da Fase 1 é o ponto de encaixe: depois, o export de variáveis CSS de um style só sobrescreve `--cor-*`, `--fonte-*`, `--raio-*` e `--botao-*`.

## Diagnóstico (prints v3 + leitura de CSS, HTML e JS)

1. **Densidade acima da regra do PDF (p.6):** hero com ~8 camadas de rótulos e H1 em 4 linhas (PDF: máx. 3); slide de campanha com 6 linhas de rótulos antes do CTA; hero de produto com 6 pílulas.
2. **Cromo de template:** 16 eyebrows na home, 56 regras de microrrótulo mono em caixa alta (51 abaixo de 12px), 36 rótulos "A · B", 13 setas "→", numeração 01–06 sem sequência, 25 `data-reveal` com a mesma cascata, pílula em 33% dos `border-radius`.
3. **Tokens em queda:** só 23% dos `font-size` usam token e 40% ficam abaixo de 12px; 144 hex soltos; 5 tabelas paralelas de cor por espécie; 9 breakpoints (contrato: 3). O bloco V3 (`css/style.css` L5796–8379) é 31% do arquivo, 59% das suas regras reestilizam classes já definidas e os 15 `!important` estão todos nele.
4. **Defeitos visíveis:** botão "Atendimento" cobre conteúdo; logo cortado no header compacto (`.rolou`, L1796; confirmar); no mobile, ponto colado no eyebrow, "|" sobrando nas pílulas, possível emenda na foto do hero (confirmar) e hero de ~1,7 tela; barra sticky do catálogo ocupa ~30% da viewport.
5. **Acessibilidade:** `--oliva` sobre creme = 4,34:1; mapa `role="img"` com links; abas editoriais sem tabpanel; foco perdido ao filtrar; menu mobile sem Esc; texto do autoplay ≠ `aria-label`; 69 `:hover` sem `(hover:hover)`.
6. **Conteúdo:** "Cena 2.5D" e instruções de uso visíveis; chip "Reg. MAPA" em todos os produtos com `registroMapa` vazio nos 38; 38/38 com `conteudoPendente`; números escritos à mão (72, 38, 9, "24/08/2026").
7. **Já é forte e fica:** palco e fotografia do hero, packshots, mosaico de espécies, mapa, carrossel (autoplay opt-in, reduced-motion tratado), BEM raso e consistente, 5 recortes de animais prontos (`assets/images/hero/animais/otimizados/`: zebu, bovinos, cavalo, galinha, suíno).

## Direção de design (frontend-design: rascunho → revisão)

**Conceito: campo em camadas.** Fotografia real e recortes de animais em colagem, entre camadas de papel gráfico em forma de colinas e pastos; títulos que se movem; o dourado da embalagem como único brilho.

**Cor** (tokens do PDF + 1): Profundo `#0B2117`, Floresta `#174A34`, Marinho `#0F2C4C`, Lima `#A9C84F`, Creme `#F4F0E5`, Areia `#DCC9A4`, **Ouro** amostrado do packshot do Dynamis (`#97744D` → `#B19340` → `#D9CB76` → `#E8DB80`; calibrar lado a lado com Máximo Baby, L e C). As colinas usam a pastagem real: verdes de Profundo a Lima, Areia para pasto seco e Marinho para crepúsculo. Ouro só em nomes premium, selos e filetes.

**Tipografia** (4 famílias, papéis que não se sobrepõem):
- **Títulos:** Bricolage Grotesque condensada (`wdth` 75–85, peso 700–800) + **Anybody extralarga** (`wdth` 120–150) numa linha de contraste por título. Ex.: H1 linha 1 "Ciência natural." condensada, linha 2 "Resultado no campo." extralarga a ~0,6em. O PDF mantém a frase.
- **Produto:** Chakra Petch em caixa alta. `.nome-produto` 700, `.subtitulo-produto` 400, tracking leve. Premium com gradiente dourado via `background-clip: text`, em duas variantes (sobre escuro e sobre claro), ≥3:1 no stop mais claro (texto grande), com cor sólida de fallback e `forced-colors`.
- **Texto e rótulos:** Figtree (rótulos em frase, 14px/600). Caixa alta só nos nomes e subtítulos de produto, como você pediu. Spline Sans Mono sai.

**Papel gráfico** (sistema, não enfeite):
- `.papel`: folha de cor chapada com 2 sombras duras empilhadas (`box-shadow: 6px 6px 0 …, 12px 12px 0 …`), raio R16/R24. No hover (só `(hover:hover)`), a folha sobe e as sombras crescem.
- `.colinas`: divisórias em SVG (sprite `assets/svg/colinas.svg`, 4 variantes, curvas lisas, 3–4 camadas com sombra dura), cores por variáveis CSS (`--c1…--c4`) para fechar na cor da seção seguinte.
- Onde: hero (3 camadas), campanhas (2 por capítulo, na atmosfera da linha), todas as divisórias da home, cards de espécie, painéis de destaque e de catálogo, modais, rodapé e CTA final (paisagem de 4 camadas com a prateleira de produtos), mapa (sombra dura no recorte do Brasil).
- Animais: zebu + bovinos no hero entre as colinas (a colina da frente cobre só o contato com o chão, nunca rótulo nem nome do produto); cavalo, galinha e suíno em pé na crista das divisórias (avaliar a colagem no checkpoint).

**Movimento cinético** (cada efeito tem função: profundidade, ênfase ou estado):
1. **Parallax de camadas:** colinas e foto em velocidades diferentes ao rolar; o palco do hero continua respirando com o ponteiro (`banners-3d.js:19-112`).
2. **Tipografia cinética:** títulos entram palavra a palavra; `wdth` e `wght` animam de condensado a extralargo, em um título por viewport, dentro de caixa de largura reservada (sem CLS). Nomes de produto: varredura do dourado no hover.
3. **Cards que reagem:** inclinação por ponteiro fino (`(hover:hover) and (pointer:fine)`), a sombra dura acompanha; no toque, só estado de pressão.
4. **Seções que se abrem:** as colinas deslizam e os painéis entram uma vez por seção; contadores (72 distribuidores, 38 soluções, 9 espécies) e estados do mapa animam ao aparecer.
- **Orçamento:** ≤4 camadas em parallax por viewport, só `transform`/`opacity`, um único `scroll` passivo + rAF, observadores para ligar só o que está visível. Reduced-motion: estado final estático e contadores já no valor final.

**Ritmo da home** (9 → 8 blocos, claro/escuro alternados, colinas em cada junta):
```
hero (foto + 3 colinas + animais, título cinético, Profundo)
 ╲ espécies (Creme): cards de papel com foto
 ╲ campanhas (faixa imersiva, colinas na atmosfera da linha)
 ╲ destaques (Areia suave): painéis de papel na tinta da embalagem
 ╲ prova = Empresa + Ciência + certificações (Marinho, colinas de crepúsculo)
 ╲ conteúdo (Creme)
 ╲ rede e suporte (Profundo): mapa, canais de atendimento, "Seja um distribuidor"
 ╲ CTA final (Lima): paisagem + prateleira de produtos → rodapé (paisagem, Profundo)
```

```
HERO 1440                                          MODAL RÁPIDO DE PRODUTO
 logo  Espécies Campanhas Empresa …  [Seja um dist.]   ┌─────────────────────────────┐
                                                      │ [packshot]   DYNAMIS MH1000 │ nome 700, ouro
 Ciência natural.            (Bricolage cond.)        │              MULTIESPÉCIE   │ subtítulo 400
 Resultado no campo.         (Anybody larga)           │              (8 ESPÉCIES)   │
                                       ▐▌ Dynamis     │ Bovinos Aves Bubalinos +5   │
 Medicamentos homeopáticos veterinários  ▐▌ no pasto  │ [Encontrar distribuidor]    │
 livres de resíduos.               zebu + bovinos     │ WhatsApp   Ver página completa│
 [Conhecer os produtos]  Seja um distribuidor         └─────────────────────────────┘
 ▁▂▃▄▃▂▁ colina de trás (parallax lento)
 ▂▃▄▅▆▅▄▃▂▃ colina da frente (parallax rápido)
```

**Revisão contra o padrão genérico (o que mudei do rascunho e por quê):**
1. O rascunho repetia a fórmula atual (eyebrow + H2 + apoio + botão fantasma em toda seção, cards iguais). Agora o cabeçalho de seção é só H2 + 1 frase, e cada seção tem um ritmo próprio (faixa imersiva, mosaico, painéis, mapa).
2. Colinas de papel viram clichê de "agro" quando ficam só decorativas. Para serem específicas: colagem com fotografia e animais reais, pastagem em cores reais, camadas que escondem o contato dos animais com o chão (resolve a regra de chão do PDF) e dourado amostrado da embalagem. Cada camada tem função de profundidade.
3. Quatro famílias é muito. Cada uma tem um papel exclusivo (título condensado, título extralargo, produto, texto), e a mono sai para compensar o peso.
4. O dourado em gradiente é recurso comum de "luxo". Aqui ele só existe em 4 nomes, selos e filetes, e vem dos pixels da embalagem, não de uma paleta genérica.
5. Mais movimento aumenta o risco de peso e de enjoo. Por isso há orçamento de camadas, um título variável por vez e fallback estático.
6. Caixa alta e tracking deixam de ser rótulo de seção e ficam só nos nomes de produto (sua decisão). Botões voltam ao R8 do PDF; pílula só em filtros.

## Arquitetura técnica

- **Por que não um "V4" por cima:** o V3 já é 31% do arquivo e reescreve o que veio antes.
- **Camadas CSS:** `@layer legado, tokens, base, componentes, secoes;`. O CSS atual inteiro passa a viver em `@layer legado` (uma linha abrindo, uma fechando), então as regras novas vencem sem briga de especificidade nem `!important` novo. Cada seção reconstruída apaga o trecho correspondente do legado (índice de linhas já mapeado). `!important` legítimos (`[hidden]`, reduced-motion) ficam na primeira camada, onde a inversão das camadas os faz vencer. Na Fase 5 o legado fica vazio e sai.
- **Arquivos:** `css/nucleo.css` (camadas, tokens, base, componentes, `.papel`, `.colinas`, header, footer, modais, dock), `css/home.css`, `css/catalogo.css`, `css/produto.css`, `css/legado.css` (temporário). Cada HTML carrega o núcleo + a sua página (hoje as três baixam os 204 KB).
- **Tokens:** primitivos (cores, Ouro) e semânticos (`--superficie-*`, `--texto-*`, `--acao`, `--foco`, `--raio-*`, `--papel-*`, `--colina-*`, `--ouro-gradiente`, `--f-display`, `--f-larga`, `--f-produto`, `--f-texto`, `--dur-*`, `--z-*`, `--tinta`). As 5 tabelas de cor por espécie viram uma.
- **Fontes:** Google Fonts. Bricolage com eixos `opsz`+`wdth`+`wght`, Anybody (`wdth`, `wght`), Chakra Petch 400/700, Figtree. Confirmar disponibilidade dos eixos e o orçamento de 180 KB do PDF; plano B: Anybody só nos trechos conhecidos (`&text=`), `preload` só do que está acima da dobra.
- **Motor de movimento `js/movimento.js`** (novo, todas as páginas): lê `data-mov="parallax|palavras|abrir|contar|inclinar"`; um `matchMedia('(prefers-reduced-motion)')` vivo desliga tudo e põe os estados finais; títulos divididos em palavras com `aria-label` no título e `aria-hidden` nos spans. Substitui `data-reveal`/`data-entrada` (`main.js:67-83`, CSS L2225 e L4334) e a seta infinita. `banners-3d.js` segue dono do carrossel e da respiração do palco.
- **Dados visuais:** `scripts/gerar_visual.py` (PIL 12.2 e ImageMagick já instalados) extrai a tinta de cada packshot e grava `js/catalogo-visual.js` (`id → tinta`, `premium` para `dynamis-mh1000`, `maximo-baby-h1000`, `maximo-l-h1000`, `maximo-c-h1000`), sem tocar em `js/catalogo.js` (gerado). Exceções de tinta corrigidas à mão.
- **Modal rápido de produto:** `<dialog>` injetado por JS (fonte única, sem duplicar nos HTMLs), montado de `HAGIL_CATALOGO` + `HAGIL_VISUAL`. Os cards continuam links para `produto.html?id=…` (sem JS ou com Ctrl/Cmd+clique funcionam); o clique simples abre o modal e põe `?produto=` na URL (compartilhável). `showModal()` nativo, Esc, retorno de foco.
- **JS, só o necessário:** ficam intactos os ganchos `data-carrossel-*|capitulo|especie*|editorial-*|abrir-distribuidores|dist-*` e os ids `mapa-brasil`, `mapa-tooltip`, `abrir-modal-distribuidores`, `editorial-*`, `modal-*`, `produto-raiz`, `catalogo-*`, `filtros-*`. Mudanças: menu mobile (Esc, clique fora, foco); chips que atualizam `aria-pressed` em vez de refazer `innerHTML` (`produtos.js:168-208`, `produto.js:415-431`); abas editoriais viram botões `aria-pressed`; modal de distribuidores com fonte única (`index.html:878` e `main.js:316-364` duplicam); contagens derivadas dos dados; `scrollIntoView` respeitando reduced-motion (`main.js:493`); `HAGIL_ABRIR_DISTRIBUIDORES` (`main.js:727`) aceitando UF (conferir a assinatura).
- **Não mexer:** `img/`, `assets/` (exceto o novo `assets/svg/colinas.svg`), `js/catalogo.js`, `js/distribuidores.js`, `js/editorial.js`, `docs/`, `arquivos oficiais/`.
- **Limitação:** `<use href="assets/svg/colinas.svg#…">` exige servidor HTTP (Live Server na 5501 já serve); abrir por `file://` não mostra as colinas.

## Fases

**Fase 0: régua e insumos**
- Baseline dos validadores (`validar_contraste`, `validar_interacoes`, `validar_viewports`).
- `scripts/_cdp_comum.py` (`assentar`: ocultar FAB, neutralizar header e barra sticky nas capturas) e `scripts/capturar_refino_v4.py` a partir da v3, cobrindo Prova, rodapé, modais, menu mobile, catálogo mobile, breakpoints 1920/1280/1024/768/360 e frames de movimento (pointermove e rolagem, sem `assentar`). Saída em `prints/refino_v4/`.
- `scripts/gerar_visual.py` e `js/catalogo-visual.js`. Medir o peso real das 4 famílias.

**Fase 1: fundação + spike (⏸ checkpoint com você)**
- `nucleo.css`: camadas, tokens, base, componentes (botão R8, link, filtro em pílula, campo, `.papel`, `.colinas`, nome e subtítulo de produto, premium em ouro) e `movimento.js`.
- Header (uma só `<img>` de logo; hoje são duas e uma nunca aparece; CTA "Seja um distribuidor"), menu mobile em folha cheia com foco correto, FAB de 48px que aparece depois do hero, some perto do rodapé e nunca cobre CTA.
- **Hero:** título em duas vozes; 1 CTA + 1 link; claims em uma linha sem pílulas; 3 colinas em parallax; zebu e bovinos entre as camadas; saem pílula-eyebrow, pílula "72 distribuidores", estatísticas, selo e seta infinita. Mobile: ≤1,3 tela, sem emenda na foto.
- **Espécies:** cards de papel com foto, inclinação por ponteiro, `alt=""`, "18 produtos" no lugar do badge; mobile em 2 colunas com Bovinos em largura total.
- **Campanha** (3 slides compartilham o componente): faixa de largura total com 2 colinas na atmosfera da linha; eyebrow, H2, 1 frase, ficha com o nome do produto em Chakra Petch (ouro em Dynamis e Máximo Baby), 1 CTA + 1 link; sem selos nem 3 pílulas; dock só com nomes e progresso; autoplay continua opt-in.
- Duas divisórias de colinas (hero → espécies, espécies → campanhas).
- Entrega: prints antes/depois (desktop + mobile) e frames de movimento, e **pausa para sua aprovação** antes de propagar.

**Fase 2: resto da home**
- **Destaques:** painéis de papel na tinta da embalagem, nome em Chakra Petch, função em 1 linha só com o que já existe no repositório (espécies e fases; Endecthon: parasitas externos, citado em `editorial.js`), sem "Ver produto →" dentro de card já clicável.
- **Prova (Empresa + Ciência + certificações):** faixa Marinho com colinas de crepúsculo; história + foto; linha de evidências (2009, MAPA, ISO 9001/14001, IBD, com os selos reais); marcos sem trilho (só 2009 tem data); 6 diferenciais em lista tipográfica de 2 colunas, sem cartões nem numeração; Missão/Visão/Valores e Política Integrada continuam em `<details>`. Âncoras `#empresa` e `#ciencia` preservadas; o menu perde "Ciência".
- **Conteúdo:** filtro em botões `aria-pressed`, `<time>`, sem rótulo duplicado.
- **Rede e suporte:** mapa mantido (legenda ganha "sem distribuidor próprio", sombra dura no recorte, estados animam ao entrar, alternativa acessível em lista de UFs); contadores derivados dos dados; bloco de **suporte** com os canais que já estão no rodapé (WhatsApp, telefone, e-mail, horários) e a assistência técnica no campo; certificações saem daqui.
- **CTA final (Lima):** "Seja um distribuidor" com link de WhatsApp de mensagem pronta e e-mail da matriz (site estático, sem formulário), seletor de UF que abre o modal já filtrado, paisagem de 4 camadas com a prateleira de produtos em pé.
- **Rodapé:** paisagem em camadas, títulos em frase, `<nav>`, "Início" no lugar de "Home".
- Divisórias restantes; remoção de `data-reveal`/`data-entrada`.

**Fase 3: catálogo + modal rápido**
- Barra sticky de 1 linha (busca + segmento + contagem, ≤64px); espécies rolam com a página; fim da duplicação "Todos"/"Pet".
- Cards de papel na tinta da embalagem, nome em Chakra Petch (premium em ouro, com filete dourado), até 2 espécies + "+N", card inteiro como link (sem "Ver ficha técnica →").
- Modal rápido: nome, subtítulo, espécies e fases, ações por etapa ("Encontrar distribuidor" primário, WhatsApp, "Ver página completa").
- Vitrine dos 5 destaques; estado vazio útil; foco mantido ao filtrar; skip link para os filtros; busca em `<form role="search">`.

**Fase 4: página de produto**
- Hero na tinta da linha com colinas (no lugar do véu verde), nome e subtítulo em Chakra Petch, 1 frase, CTA primário "Encontrar distribuidor" + WhatsApp.
- Ficha em linhas rótulo/valor; cada bloco só aparece se o dado existir (benefício, indicações, composição, modo de uso, registro). A página se completa sozinha quando o conteúdo for validado.
- "Orientação de uso" honesta (a bula acompanha a embalagem; WhatsApp do laboratório) no lugar do título que hoje promete bula e posologia. Chip "Reg. MAPA" só com `registroMapa`.
- Distribuidores embutidos com seletor de UF (lista curta + "ver todos"); aside com atendimento, relacionados e selos; breadcrumb em `<nav aria-label>`.

**Fase 5: fechamento**
- Apagar `legado.css`; zero `!important` fora de `[hidden]` e reduced-motion; zero regra fora de camada.
- Contrato único de breakpoints (1180/920/640), varredura de teclado e de reduced-motion, passada de copy só em texto de sistema.
- Prints finais em `prints/refino_v4/` e resumo antes/depois.

## Defaults assumidos (você não precisou decidir; me avise se quiser outro)

- Densidade enxuta: 1 foco, 1 apoio e 1 ação por viewport (regra do PDF).
- Cards de catálogo e destaques como painéis de papel na cor da embalagem.
- Header com "Seja um distribuidor" como CTA fixo; o CTA principal de cada tela segue a etapa.
- Copy do CTA final proposta por mim ("Leve a Hágil para a sua região"), sem promessa comercial; confirmar o texto.

## Pendências de conteúdo

- Chip "Reg. MAPA" por produto: só com `registroMapa` preenchido (hoje some nos 38).
- Rodapé "Projeto conceitual de redesign · estudo de UI/UX": mantido.
- Informativos Nº 68, 74, 80 e 82 com a mesma data (06/02/2026) e vídeos apontando para o canal: dados não alterados, só sinalizados.
- "Descarte zero" e "Carência zero": mantidos (podem ser claims distintos).
- Textos técnicos de produto: nada é inventado; blocos vazios não aparecem.

## Verificação

- **Automática** (cada script sobe o próprio servidor e o Chromium headless; Python 3.14, websockets e Chromium 147 já estão na máquina):
  ```
  python3 -B scripts/validar_contraste.py
  python3 -B scripts/validar_interacoes.py
  python3 -B scripts/validar_viewports.py
  python3 -B scripts/capturar_refino_v4.py
  ```
  Seletores atualizados a cada fase.
- **Novo `scripts/validar_sistema.py` (CDP):** nenhum texto abaixo de 12px; caixa alta só em nome e subtítulo de produto; linhas do H1 em 1920/1280/1024/768/390; nenhum CTA coberto pelo FAB (hit-test); zero overflow horizontal; 4 famílias carregadas (`document.fonts`); contraste do dourado nas duas variantes; com rolagem scriptada, CLS ≤0,05 e nenhuma long task >100 ms; reduced-motion sem transform nas camadas.
- **Métricas de CSS por fase:** linhas, `grep -c '!important'`, regras fora de camada, gzip por página, peso das fontes.
- **Visual:** `prints/refino_v3` × `prints/refino_v4` (desktop 1440, mobile 390 e varredura), frames de movimento, conferência manual no painel do navegador (hover, Tab, reduced-motion).
- **Não rodar** (gravam em `js/`, `assets/` ou na baseline): `gerar_catalogo.py`, `gerar_mapa_ufs.py`, `generate_product_catalog.py` (legado, sobrescreveria `js/produtos.js`), `verificar_acervo.py`, `capture_sections.py`.

## Riscos

- **Marca:** a direção ousada pode se afastar dela. Mitigação: itens travados (logo, gota, embalagens, fotos, paleta do PDF), checkpoint após a Fase 1.
- **Movimento:** "o mais cinético" pode pesar e cansar. Mitigação: orçamento de camadas, um título variável por vez, fallback estático e `validar_sistema.py` medindo CLS e long tasks.
- **Fontes:** 4 famílias podem estourar os 180 KB. Plano B: `&text=` no Anybody, só `opsz` no Bricolage, sem `wdth`.
- **Colagem:** recortes fotográficos sobre colinas chapadas podem destoar. Plano B: animais só no hero e nas campanhas, divisórias só com colinas.
- **Dourado em texto:** gradiente claro sobre fundo claro reprova no contraste. Mitigação: variante escura sobre claro e teste automático.
- **Reescrita grande de CSS:** regressões. Mitigação: `@layer` com legado vivo até cada seção ser substituída, validadores e prints a cada fase, sem commits automáticos (git limpo em `207c9c6`; reverter é `git restore`).
- **Ganchos de JS quebrados:** lista preservada e `validar_interacoes.py` atualizado a cada fase.
- **Faixa Lima cheia no CTA final** pode ficar estridente. Plano B: Areia suave com botão Floresta.
- **AnimatedWebs pendente:** quando o servidor reconectar, é só pedir: eu listo 3 styles e aplico por cima da camada de tokens.
