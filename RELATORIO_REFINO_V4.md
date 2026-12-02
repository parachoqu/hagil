# Refino v4 "Campo em camadas": relatório de passagem

Estado em 01/12/2026, ao fim da Fase 2. O plano aprovado está em [PLANO_REFINO_V4.md](PLANO_REFINO_V4.md).

## Para quem continua

- **Fases concluídas:** 0, 1 e 2, todas validadas. A Fase 1 passou por checkpoint e foi aprovada.
- **Próximo passo:** o cliente pediu para seguir com as Fases 3, 4 e 5.
- **Idioma:** responder em português do Brasil.
- **Commits:** não commitar sem pedido. Tudo está no working tree, sobre o commit `207c9c6`.
- **Ao fim de cada fase:** mostrar prints antes/depois.
- **Conteúdo:**
  - Nunca inventar claim técnico de produto (os 38 produtos têm `conteudoPendente`).
  - O chip "Reg. MAPA" só aparece com `registroMapa` preenchido.
  - Caixa alta só em nome e subtítulo de produto.
  - Ouro só em nomes premium, selos e filetes.
- **Depois:** o cliente vai pedir uma verificação geral na sessão original.

## O que existe hoje

Arquivos:

- **CSS:**
  - `css/nucleo.css`: camadas, tokens, componentes, header, menu, dock e rodapé.
  - `css/home.css`: todas as seções da home.
  - `css/legado.css`: o CSS antigo dentro de `@layer legado`. Foi podado de 8.379 para 4.507 linhas e sai na Fase 5.
  - `css/style.css` foi apagado (virou o legado).
- **JS e assets:**
  - Novos: `js/movimento.js`, `js/catalogo-visual.js` (gerado por `scripts/gerar_visual.py`) e `assets/svg/colinas.svg` (formas `h1` a `h6`, 1440×400).
  - Alterados: `index.html`, `produtos.html`, `produto.html`, `js/main.js` e `js/banners-3d.js`.
- **Scripts:**
  - Novos: `capturar_refino_v4.py`, `gerar_visual.py`, `podar_css.py`, `validar_sistema.py`.
  - Alterados: `_cdp_comum.py`, `validar_contraste.py`, `validar_interacoes.py`.
- **Capturas:** `prints/refino_v4/`, com comparativos em `prints/refino_v4/comparativos/`.

Carregamento: cada página carrega `nucleo.css` + `legado.css`, e a home carrega também `home.css`. A primeira linha do núcleo fixa a ordem `@layer legado, tokens, base, componentes, secoes;`. Uma regra nova nunca precisa de `!important`, e hoje não há nenhum no CSS novo.

### Tokens e componentes (`css/nucleo.css`)

- **Famílias:** `--f-display` (Bricolage, voz condensada, `font-stretch: 80%`), `--f-larga` (Anybody, voz larga, `font-stretch` 128 a 140%), `--f-produto` (Chakra Petch) e `--f-texto` (Figtree).
- **Ouro:**
  - `--ouro-1..4` e `--ouro-gradiente` (sobre escuro, pior trecho 3,95:1).
  - `--ouro-gradiente-claro`, ativado pela classe `.ouro-claro` no contêiner (sobre claro, 3,27:1).
- **Outros tokens:** `--areia-suave`, `--sombra-marinho-1/2`, `--raio-controle/card/painel/midia/pilula` (8, 16, 24, 40 e 999px), `--papel-*`, `--colina-*`, `--colinas-h`, `--dur-1..5`, `--ease-saida` e `--z-*`.
- **Primitivos de cor no legado:** `--profundo`, `--floresta`, `--marinho`, `--lima`, `--creme`, `--areia`, `--ocre`, `--terra`, `--ceu`, `--ink`, `--musgo`, `--hairline`, `--margem`, `--container`, `--ease` e `--header-h` ainda vivem no `:root` de `legado.css`.
- **Componentes:**
  - `.btn`: R8 com sombra dura de 3px; variantes `--primario`, `--luz`, `--fantasma`, `--fantasma-luz`.
  - `.link-texto` (+ `--luz`): funciona também em `<button>`.
  - `.papel`: folha com duas sombras duras, nas variantes `--painel` e `--escuro`. As cores de sombra vêm de `--papel-s1/s2`, derivadas de uma `--tinta`. Com `data-mov="inclinar"`, ela inclina.
  - `.colinas` com `.colinas__camada`:
    - Marcação: `<svg viewBox="0 0 1440 400" preserveAspectRatio="none"><use href="assets/svg/colinas.svg#hN"/>`.
    - Cores e alturas por camada: `--c1..c4` e `--a1..a4`.
    - Ficam no pé da seção e fecham na cor da seção seguinte (`--c4`).
  - `.nome-produto` e `.subtitulo-produto` (caixa alta), `.nome-produto--premium` (gradiente dourado).
  - `.cabecalho-secao`, `.titulo-secao` (`--titulo-cor`) e `.apoio-secao` (`--apoio-cor`).
  - `.pilulas` e `.pilula` (+ `.pilula__n`, `.pilulas--luz`): a única pílula do sistema, só para filtros, com estado em `aria-pressed`. O nome não é `.filtro` porque `.filtros` e `.filtro` ainda pertencem ao catálogo no legado.
  - `.campo`: o `<select>`.
  - `.rodape`: o rodapé novo nas três páginas.
    - Nas páginas internas usa `.rodape--colinas` com `.colinas--rodape`, que desenha duas colinas acima da borda.
    - Os links têm 44px de altura, sem margem negativa.
  - Header e menu: o menu vira folha cheia até 1080px, com Esc e foco preso. O botão "Seja um distribuidor" leva ao WhatsApp com mensagem pronta.
  - Dock de atendimento: botão de 48px que aparece depois do hero e some a partir de `.rede` (ou `.chamada`, ou do rodapé).

### Seções da home (`css/home.css`)

O ritmo da página é hero (profundo), espécies (creme), campanhas (profundo), destaques (areia suave), prova (marinho), conteúdo (creme), rede (profundo), chamada (lima) e rodapé (profundo).

Seções com divisória usam:

- `--colinas-reserva: 1.65` e `padding-bottom: calc(var(--colinas-h) * var(--colinas-reserva) + 1.5rem)`.
- No celular, `--colinas-h` fica mais baixa.

### Motor de movimento (`js/movimento.js`)

- Valores de `data-mov`:
  - `abrir`: adiciona `.aberta` uma vez, quando o elemento entra na tela.
  - `palavras`: título palavra por palavra, com `aria-label` no título.
  - `parallax`: usa `data-v` e aplica `--dy` às camadas.
  - `contar`: usa `data-contar`. Fora da tela, o valor real fica num `.visually-hidden` e só o desenho conta a partir de 0.
  - `inclinar`: inclinação por ponteiro fino.
- Movimento reduzido: `prefers-reduced-motion` liga `html.mov-reduzido` e manda tudo direto ao estado final.
- Conteúdo inserido depois: chamar `HAGIL_MOV.varrer(elemento)` (por exemplo, nos cards do catálogo).
- A primeira varredura roda no `DOMContentLoaded`, depois de `main.js`.

### `js/main.js` (o que mudou)

- `data-reveal` saiu. `confereNumero()` confere os números do HTML contra os dados: 38 produtos, 9 espécies, 72, 55 e 17 distribuidores.
- **Acervo editorial:**
  - Filtros com `aria-pressed`, datas em `<time datetime>` e rótulos como "Informativo nº 82".
  - A lista não repete o item da capa, e um anúncio `aria-live` informa o resultado.
- **Rede:**
  - O seletor de UF (`[data-rede-uf]`, `#rede-uf`) monta os 27 estados por região, com a contagem.
  - Estado sem sede abre a lista da região.
  - Os estados do mapa entram de norte a sul (`--i`).
- `HAGIL_ABRIR_DISTRIBUIDORES({ segmento, uf, busca, id, origem })` não mudou.
- `scrollIntoView` respeita movimento reduzido.

### Dados visuais

`js/catalogo-visual.js` expõe `window.HAGIL_VISUAL = { premium: [ids], tintas: { id: "#hex" } }`. Premium: `dynamis-mh1000`, `maximo-baby-h1000`, `maximo-l-h1000` e `maximo-c-h1000`. Por enquanto só a home usa as tintas, e escritas à mão no HTML. Catálogo e produto precisam carregar o arquivo na Fase 3.

## Decisões e desvios já tomados (o cliente foi avisado)

- **Ouro:** a amostra da embalagem reprovava em 3:1 sobre o verde. Sobre escuro entra só a faixa clara; sobre claro, a variante escurecida.
- **Seletor de UF:** fica em Rede e suporte, ao lado do mapa, e não na chamada final.
- **Botão de atendimento:** some a partir da Rede, porque a seção já tem os mesmos canais.
- **Texto da chamada final:** "Leve a Hágil / para a sua região." é proposta, pendente de confirmação.
- **Mapa:** os números dos marcadores ficam escondidos abaixo de 640px (sairiam com 7px). Ficam os pontos, e o seletor traz as contagens.
- **Animais nas colinas:** cavalo, galinha e suíno aparecem só na paisagem da chamada final. Zebu e bovinos ficam no hero e nas campanhas.
- **Sem largura por rolagem:** a tipografia cinética faz só a entrada palavra a palavra e a abertura de largura (hero e chamada).

## Fase 3: catálogo e modal rápido (próxima)

Itens do plano:

- **Barra de filtros:** uma linha fixa de até 64px, com busca, segmento e contagem. A busca vai num `<form role="search">`. As espécies rolam com a página, e acaba a duplicação "Todos"/"Pet".
- **Chips:**
  - Os chips de espécie e de fase migram para `.pilula`.
  - Depois, podar do legado `.filtros`, `.filtro`, `.filtro--fino`, `.filtro[data-tema]` e `.filtro-macro`.
- **Cards:**
  - Cada card é uma folha `.papel` com a tinta da embalagem (de `HAGIL_VISUAL`) e o nome em Chakra Petch.
  - Premium leva ouro e filete dourado.
  - Mostram até 2 espécies + "+N", e o card inteiro é o link, sem "Ver ficha técnica →".
- **Modal rápido:**
  - Um `<dialog>` injetado por JS a partir de `HAGIL_CATALOGO` + `HAGIL_VISUAL`, aberto com `showModal()`; Esc e retorno de foco.
  - O clique simples abre o modal e grava `?produto=` na URL. Ctrl/Cmd+clique e a navegação sem JS seguem para `produto.html?id=`.
  - Ações: "Encontrar distribuidor" (primária), WhatsApp e "Ver página completa".
- **Comportamento:**
  - Vitrine dos 5 destaques, estado vazio útil e skip link para os filtros.
  - O foco fica no controle ao filtrar.
  - `HAGIL_MOV.varrer()` roda nos cards renderizados.
- **Limpeza:** remover `data-entrada` (4 usos em `produtos.html`) e `.grao`.
- **Rodapé:** conferir as colinas de `.rodape--colinas` sobre o fim da última seção.
- **Modais globais (sugestão):** reestilizar o de distribuidores e o do acervo junto com o modal rápido, num componente de modal único. Hoje ainda estão no legado: `.dist-modal*`, `.dist-card`, `.dist-regiao`, `.dist-uf-chip`, `.editorial-modal*` e `.editorial-prod-chip`.
- **Validadores que olham o catálogo** (atualizar se a marcação mudar):
  - `validar_interacoes.py`:
    - Seletores: `.card-prod`, `#filtros-especies button[data-especie]`, `#filtros-segmentos`, `#catalogo-vitrine` e `.vitrine-card`.
    - A checagem "variação de superfície ativa na grade" espera exatamente 2 fundos alternados e deve ser trocada se os cards passarem a usar tinta.
  - `validar_contraste.py`: `.card-prod__cats` e `.catalogo__nota`.
  - `capturar_refino_v4.py`: `section.catalogo-vitrine` e `section.catalogo`.
  - `validar_sistema.py`: acrescentar as seções novas em `SECOES_NOVAS`.

## Fase 4: página de produto

- **Hero:**
  - Na tinta da linha, com colinas no lugar do véu verde. Nome e subtítulo em Chakra Petch e uma frase.
  - CTA "Encontrar distribuidor" e WhatsApp.
- **Ficha:** linhas rótulo/valor, e cada bloco só aparece se o dado existir.
- **"Orientação de uso":** texto honesto (a bula acompanha a embalagem, e há o WhatsApp do laboratório). Chip "Reg. MAPA" só com dado.
- **Distribuidores:** embutidos, com seletor de UF. Breadcrumb em `<nav aria-label>`.
- **Classes e ganchos de `js/produto.js`** que ainda dependem do legado (reestilizar antes de podar): `.secao`, `.eyebrow`, `.eyebrow--luz`, `.gota`, `.cert__placa`, `.cert__placa--mini`, `.lead`, `prod-dist__*`, `.prod-uf-chip`, `.ficha-card*` e `.produto__*`. O validador olha `.ficha-card__lead`, `.produto__fases` e `.prod-uf-chip.ativo`.

## Fase 5: fechamento

- **Antes de apagar `legado.css`**, levar para `nucleo.css`:
  - Os primitivos de cor e os tokens do `:root` (lista acima).
  - `body` e base tipográfica, `.container`, `.visually-hidden`, `.pular` e a regra global `:focus-visible` (`outline` em `var(--foco)`).
  - `html { scroll-behavior: smooth }` com o desligamento em movimento reduzido.
  - Os `!important` legítimos (`[hidden]` e reduced-motion).
- **Limpeza:**
  - Tirar Spline Sans Mono da URL do Google Fonts nas 3 páginas, junto com `--f-mono`.
  - Contrato único de breakpoints (1180, 920 e 640, mais 1080 do menu).
  - Nenhuma regra fora de camada.
- **Revisão:** passada de copy só em texto de sistema, varredura de teclado e de movimento reduzido, prints finais e resumo antes/depois.
- **AnimatedWebs:** se o servidor reconectar e o cliente pedir, aplicar um style sobrescrevendo `--f-*`, `--raio-*` e `--acao*`.

## Verificação

Cada script sobe o próprio servidor e o Chromium headless. Rodar da raiz:

```
python3 -B scripts/validar_contraste.py     # 60/60 pares no AA
python3 -B scripts/validar_interacoes.py    # 71/71
python3 -B scripts/validar_viewports.py     # 48 combinações, sem overflow/console/imagem quebrada/alvo < 44px
python3 -B scripts/validar_sistema.py       # 24/24 (fontes, H1, 12px, caixa alta, ouro, reduced-motion, botão, CLS 0,0047)
python3 -B scripts/capturar_refino_v4.py home|desktop|mobile|sweep|movimento|tudo
```

Para podar o legado:

```
python3 -B scripts/podar_css.py css/legado.css --sel 'REGEX' [--dry]
```

Antes de podar, confirmar com `grep` que nenhuma página e nenhum JS usa o seletor. Guardar uma cópia do arquivo antes.

**Não rodar:** `gerar_catalogo.py`, `gerar_mapa_ufs.py`, `generate_product_catalog.py`, `verificar_acervo.py` e `capture_sections.py`. Eles sobrescrevem `js/` e `assets/`, ou a baseline.

## Armadilhas conhecidas

- **`captureBeyondViewport: true`:** redimensiona a janela por um instante e a media query de 1080px dispara. O header sai como folha cheia no print, mas o site está certo. Recortes que cabem na tela devem ser capturados sem ele (`_cdp_comum.recorta` já faz isso).
- **Rolagem suave no legado:** o legado tem `html { scroll-behavior: smooth }`. Antes de capturar, usar `scrollIntoView({ behavior: 'instant' })`; senão o recorte pega área não pintada e sai tudo creme. O `clip` é em coordenadas da página.
- **Cor de `color-mix`:** chega como `color(srgb r g b)` no `getComputedStyle`. `validar_contraste.compoe()` já trata isso.
- **XML das colinas:** `--` dentro de comentário invalida `colinas.svg` inteiro, e as colinas somem sem erro.
- **Divisórias:** a crista mais alta chega a ~1,63× `--colinas-h`. Seção nova com divisória precisa da reserva de 1,65.
- **Ordem das regras:** numa mesma media query, uma regra de classe base escrita depois da regra do modificador vence (aconteceu com `.destaque` e `.destaque--amplo`). Usar `.a.a--mod` quando a ordem não ajudar.
- **Texto em SVG:** o `font-size` está em unidades do viewBox. O validador multiplica pela escala real (`getScreenCTM().a`).

## Pendências de conteúdo

- Confirmar o texto da chamada final.
- Informativos Nº 68, 74, 80 e 82 com a mesma data (06/02/2026) e vídeos apontando para o canal: só sinalizados, dados intactos.
- "Descarte zero" e "Carência zero" mantidos.
- Rodapé "Projeto conceitual de redesign, estudo de UI/UX" mantido.

## Checklist da verificação geral (sessão original)

1. Os 4 validadores verdes e as capturas `tudo` com console limpo.
2. Comparar `prints/refino_v3` com `prints/refino_v4` em todas as seções e larguras (1920, 1280, 1024, 768, 390 e 360).
3. `css/legado.css` apagado. Nenhuma regra fora de camada e nenhum `!important` fora de `[hidden]`/reduced-motion. Spline Sans Mono fora.
4. Teclado nas 3 páginas: menu (Esc e foco), filtros, modal rápido (Esc e retorno de foco), modais globais, seletor de UF e `<details>`.
5. Movimento reduzido: tudo no estado final, sem transform residual.
6. Modal rápido: `?produto=` compartilhável, Ctrl+clique abre a página completa e sem JS o card é link.
7. Produto: blocos vazios escondidos, "Reg. MAPA" só com dado e nenhum claim inventado.
8. Pesos: fontes ≤ 180 KB e o CSS de cada página em gzip.

## Prompt sugerido para o outro chat

> Leia `PLANO_REFINO_V4.md` e `RELATORIO_REFINO_V4.md` na raiz do projeto. As Fases 0 a 2 estão prontas e validadas. Siga para a Fase 3 (catálogo e modal rápido) e depois as Fases 4 e 5, respeitando as decisões e armadilhas do relatório. Ao fim de cada fase, rode os 4 validadores, gere os prints e me mostre o antes/depois. Não faça commit sem eu pedir.
