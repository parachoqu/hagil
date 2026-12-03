/* Hágil Terapêutica — página de detalhe do produto ("Campo em camadas").

   Lê ?id=<slug> e monta a página a partir de js/catalogo.js, js/catalogo-visual.js
   e js/distribuidores.js.

   Integridade técnica: nunca inventa texto de bula. Cada campo técnico
   (benefício, indicações, composição, modo de uso, registro MAPA) só entra na
   ficha quando existir em catalogo.js; até lá, o bloco "Orientação de uso"
   explica que a bula acompanha a embalagem e oferece contato direto com o
   laboratório e a rede de distribuidores.
*/

(function () {
  "use strict";

  const dados = window.HAGIL_CATALOGO;
  const raiz = document.getElementById("produto-raiz");
  if (!dados || !Array.isArray(dados.produtos) || !raiz) return;

  const visual = window.HAGIL_VISUAL || { premium: [], tintas: {} };
  const PREMIUM = new Set(visual.premium || []);
  const TINTAS = visual.tintas || {};

  const PRODUTOS = dados.produtos;
  const DIST_DADOS = window.HAGIL_DISTRIBUIDORES;
  const WA_MATRIZ = "5533999709559";

  const ORDEM_ESPECIES = [
    "bovinos",
    "equinos",
    "suinos",
    "aves",
    "caprinos",
    "ovinos",
    "bubalinos",
    "peixes",
    "pet"
  ];

  const ESP_ROTULOS = {
    bovinos: "Bovinos",
    equinos: "Equinos",
    suinos: "Suínos",
    aves: "Aves",
    pet: "Pet",
    caprinos: "Caprinos",
    ovinos: "Ovinos",
    bubalinos: "Bubalinos",
    peixes: "Peixes"
  };

  const esc = (valor) =>
    String(valor == null ? "" : valor).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));

  const normaliza = (str) =>
    String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const slugSeg = (str) =>
    normaliza(str)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

  const extraiCelularBR = (telefone) => {
    if (!telefone) return "";
    const partes = String(telefone).split("/");
    for (const p of partes) {
      const d = p.replace(/\D/g, "");
      if (d.length === 11 && d[2] === "9") return "55" + d;
      if (d.length === 13 && d.startsWith("55") && d[4] === "9") return d;
    }
    return "";
  };

  const tintaDe = (p) => TINTAS[p.id] || "#174A34";
  const ehPremium = (p) => PREMIUM.has(p.id);

  const subtituloDoProduto = (p) => {
    if (p.categoriaRotulo === "Pet") return "Linha Pet";
    return p.categoriaRotulo || (p.linhaPrincipal === "pet" ? "Linha Pet" : "Uso veterinário");
  };

  const ordenaEspecies = (lista) =>
    [...(lista || [])].sort((a, b) => {
      const ia = ORDEM_ESPECIES.indexOf(a);
      const ib = ORDEM_ESPECIES.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });

  const urlEspecie = (esp) =>
    esp === "pet"
      ? "produtos.html?linha=pet"
      : "produtos.html?especie=" + encodeURIComponent(esp);

  const produto = (() => {
    const rawId = new URLSearchParams(window.location.search).get("id") || "";
    const id = rawId.toLowerCase().trim();
    if (!id) return PRODUTOS[0] || null;
    return (
      PRODUTOS.find((p) => p.id === rawId || p.id === id) ||
      PRODUTOS.find(
        (p) => id.includes(p.id) || p.id.includes(id) || (p.busca && p.busca.includes(id))
      ) ||
      null
    );
  })();

  if (!produto) {
    raiz.innerHTML =
      '<section class="produto-ausente"><div class="container">' +
      '<div class="produto-vazio papel">' +
      "<h1>Produto não encontrado</h1>" +
      "<p>O endereço pode estar incompleto ou o produto não faz mais parte do catálogo.</p>" +
      '<a class="btn btn--primario" href="produtos.html">Voltar ao catálogo</a>' +
      "</div></div></section>";
    document.title = "Produto não encontrado | Hágil Terapêutica";
    return;
  }

  document.title = produto.nome + " | Hágil Terapêutica";

  const premium = ehPremium(produto);
  const tinta = tintaDe(produto);

  const linhaAtendimento =
    produto.linhaPrincipal ||
    (produto.especies && produto.especies.length === 1 && produto.especies[0] === "pet"
      ? "pet"
      : "grandes");

  const linhaRotulo =
    produto.atendePet && produto.atendeGrandes
      ? "Grandes animais e Pet"
      : linhaAtendimento === "pet"
      ? "Linha Pet"
      : "Grandes animais";

  // Compartilha contexto do produto com o dock flutuante em js/main.js.
  window.HAGIL_CONTEXTO_PRODUTO = {
    id: produto.id,
    nome: produto.nome,
    linhaPrincipal: linhaAtendimento
  };

  const msgWhatsApp =
    "Olá! Gostaria de orientação técnica e informações de compra sobre o produto " +
    produto.nome +
    " da Hágil Terapêutica.";
  const waHref = "https://wa.me/" + WA_MATRIZ + "?text=" + encodeURIComponent(msgWhatsApp);

  const especiesLista = ordenaEspecies(
    produto.especies && produto.especies.length
      ? produto.especies
      : produto.especie
      ? [produto.especie]
      : []
  );

  const especiePrincipal = produto.especie || especiesLista[0] || "bovinos";
  const rotuloEspeciePrincipal =
    especiePrincipal === "pet"
      ? "Linha Pet"
      : ESP_ROTULOS[especiePrincipal] || produto.categoriaRotulo || "Produtos";

  const mostraFamilia =
    Boolean(produto.familia) && normaliza(produto.familia) !== normaliza(produto.nome);

  const apoioHero = produto.beneficio
    ? produto.beneficio
    : "Medicamento homeopático veterinário livre de resíduos e com carência zero" +
      (mostraFamilia ? ", da família " + produto.familia + "." : ".");

  // Chip Reg. MAPA só aparece quando registroMapa estiver preenchido.
  const registroHeroHTML =
    produto.registroMapa && String(produto.registroMapa).trim()
      ? '<p class="produto-hero__registro">Reg. MAPA: ' + esc(produto.registroMapa) + "</p>"
      : "";

  /* ---------- Ficha em linhas rótulo/valor (campos técnicos condicionais) ---------- */
  const chipsEspeciesHTML = especiesLista
    .map(
      (esp) =>
        '<a class="alcance__chip" href="' +
        esc(urlEspecie(esp)) +
        '">' +
        esc(ESP_ROTULOS[esp] || esp) +
        "</a>"
    )
    .join("");

  const fasesPorEspecie = Object.entries(produto.segmentosPorEspecie || {}).filter(
    ([, lista]) => Array.isArray(lista) && lista.length > 0
  );

  const linhaFasesHTML = fasesPorEspecie.length
    ? '<div class="ficha-linhas__item">' +
      "<dt>Fases do ciclo</dt>" +
      '<dd><div class="alcance__grupos">' +
      fasesPorEspecie
        .map(
          ([esp, lista]) =>
            '<div class="alcance__grupo">' +
            '<span class="alcance__grupo-rotulo">' +
            esc(ESP_ROTULOS[esp] || esp) +
            "</span>" +
            '<div class="alcance__chips">' +
            lista
              .map(
                (seg) =>
                  '<a class="alcance__chip alcance__chip--fase" href="produtos.html?especie=' +
                  encodeURIComponent(esp) +
                  "&segmento=" +
                  encodeURIComponent(slugSeg(seg)) +
                  '">' +
                  esc(seg) +
                  "</a>"
              )
              .join("") +
            "</div></div>"
        )
        .join("") +
      "</div></dd></div>"
    : "";

  // Blocos de bula entram automaticamente assim que forem preenchidos em catalogo.js.
  const camposBula = [
    ["Benefício principal", produto.beneficio],
    ["Indicações", produto.indicacoesTecnicas],
    ["Composição", produto.composicao],
    ["Modo de uso", produto.modoUso],
    ["Registro MAPA", produto.registroMapa]
  ].filter(([, valor]) => Boolean(valor && String(valor).trim()));

  const linhasBulaHTML = camposBula
    .map(
      ([rotulo, valor]) =>
        '<div class="ficha-linhas__item"><dt>' +
        esc(rotulo) +
        '</dt><dd class="ficha-linhas__texto-tecnico">' +
        esc(valor) +
        "</dd></div>"
    )
    .join("");

  /* ---------- Origem do catálogo + navegação Anterior / Próximo ---------- */
  const origemCatalogo = (() => {
    try {
      const raw = window.sessionStorage.getItem("hagil_catalogo_origem");
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed.url === "string" && typeof parsed.rotulo === "string") {
        return parsed;
      }
    } catch (_) {}
    return null;
  })();

  const listaSequencia = (() => {
    if (origemCatalogo && Array.isArray(origemCatalogo.ids) && origemCatalogo.ids.includes(produto.id)) {
      const mapeada = origemCatalogo.ids
        .map((id) => PRODUTOS.find((p) => p.id === id))
        .filter(Boolean);
      if (mapeada.length > 1) return mapeada;
    }
    return PRODUTOS;
  })();
  const idxAtual = listaSequencia.findIndex((p) => p.id === produto.id);
  const prodAnterior =
    idxAtual !== -1 && listaSequencia.length > 1
      ? listaSequencia[(idxAtual - 1 + listaSequencia.length) % listaSequencia.length]
      : null;
  const prodProximo =
    idxAtual !== -1 && listaSequencia.length > 1
      ? listaSequencia[(idxAtual + 1) % listaSequencia.length]
      : null;

  /* ---------- Relacionados: mesma linha e espécie principal ---------- */
  const irmaos = PRODUTOS.filter((p) => {
    if (p.id === produto.id) return false;
    const pLinha = p.linhaPrincipal || (p.especie === "pet" ? "pet" : "grandes");
    if (linhaAtendimento === "pet") return pLinha === "pet";
    return p.especie === produto.especie || (p.especies && p.especies.includes(produto.especie));
  }).slice(0, 4);

  const heroClasses = [
    "produto-hero",
    premium ? "produto-hero--premium" : "",
    produto.largo ? "produto-hero--largo" : ""
  ]
    .filter(Boolean)
    .join(" ");

  const urlVoltar = origemCatalogo ? origemCatalogo.url : "produtos.html";
  const rotuloVoltar =
    origemCatalogo && origemCatalogo.rotulo && origemCatalogo.rotulo !== "Catálogo completo"
      ? "Voltar para " + origemCatalogo.rotulo
      : "Voltar ao catálogo";

  /* ---------- Montagem do documento ---------- */
  raiz.innerHTML =
    /* ===== 01 · HERO NA TINTA DA EMBALAGEM, FOLHAS ATRÁS DO PACOTE ===== */
    '<section class="' +
    heroClasses +
    '" id="produto-topo" style="--tinta:' +
    esc(tinta) +
    '" aria-labelledby="produto-titulo" data-mov="abrir">' +
    '<div class="container produto-hero__inner">' +
    '<div class="produto-hero__texto">' +
    '<nav aria-label="Navegação estrutural">' +
    '<ol class="produto__migalhas">' +
    '<li><a href="' +
    esc(urlVoltar) +
    '">Catálogo</a></li>' +
    '<li aria-hidden="true">/</li>' +
    '<li><a href="' +
    esc(urlEspecie(especiePrincipal)) +
    '">' +
    esc(rotuloEspeciePrincipal) +
    "</a></li>" +
    '<li aria-hidden="true">/</li>' +
    '<li><span aria-current="page">' +
    esc(produto.nome) +
    "</span></li>" +
    "</ol></nav>" +
    '<h1 class="nome-produto' +
    (premium ? " nome-produto--premium" : "") +
    '" id="produto-titulo">' +
    esc(produto.nome) +
    "</h1>" +
    '<p class="subtitulo-produto">' +
    esc(subtituloDoProduto(produto)) +
    "</p>" +
    '<p class="produto-hero__apoio">' +
    esc(apoioHero) +
    "</p>" +
    registroHeroHTML +
    '<div class="produto-hero__acoes">' +
    '<a class="btn btn--luz" href="#produto-distribuidores">Encontrar distribuidor</a>' +
    '<a class="link-texto link-texto--luz" href="' +
    esc(waHref) +
    '" target="_blank" rel="noopener">Falar no WhatsApp<span class="visually-hidden"> sobre ' +
    esc(produto.nome) +
    " (abre em nova aba)</span></a>" +
    "</div>" +
    "</div>" +
    '<div class="produto-hero__palco folhas folhas--escuro">' +
    '<span class="folhas__folha folhas__folha--tras" aria-hidden="true"></span>' +
    '<span class="folhas__folha folhas__folha--frente" aria-hidden="true"></span>' +
    '<img class="produto__packshot' +
    (produto.largo ? " produto__packshot--largo" : "") +
    '" src="' +
    esc(produto.imagem) +
    '" alt="Embalagem do ' +
    esc(produto.nome) +
    '" width="' +
    (produto.largura || 900) +
    '" height="' +
    (produto.altura || 1100) +
    '" fetchpriority="high" decoding="async">' +
    "</div>" +
    "</div>" +
    "</section>" +
    /* ===== 02 · CORPO: COLUNA EDITORIAL AMPLA + LATERAL FIXA + FAIXAS AMPLAS ===== */
    '<section class="produto-corpo folha">' +
    '<div class="container produto-corpo__grid">' +
    '<div class="ficha">' +
    /* Bloco 1: Ficha técnica em linhas rótulo/valor */
    '<section class="ficha-painel papel" id="ficha-produto" aria-labelledby="alcance-titulo">' +
    '<h2 id="alcance-titulo">Ficha do produto</h2>' +
    '<dl class="ficha-linhas">' +
    '<div class="ficha-linhas__item"><dt>Linha</dt><dd>' +
    esc(linhaRotulo) +
    "</dd></div>" +
    '<div class="ficha-linhas__item"><dt>Família</dt><dd>' +
    esc(produto.familia) +
    "</dd></div>" +
    '<div class="ficha-linhas__item"><dt>Alcance</dt><dd>' +
    esc(subtituloDoProduto(produto)) +
    "</dd></div>" +
    '<div class="ficha-linhas__item"><dt>Espécies atendidas</dt><dd><div class="alcance__chips">' +
    chipsEspeciesHTML +
    "</div></dd></div>" +
    linhaFasesHTML +
    linhasBulaHTML +
    "</dl>" +
    "</section>" +
    /* Bloco 2: Orientação de uso honesta */
    '<section class="ficha-painel ficha-painel--orientacao papel" id="orientacao-uso" aria-labelledby="orientacao-titulo">' +
    '<h2 id="orientacao-titulo">Orientação de uso</h2>' +
    '<p class="ficha-painel__lead">A bula impressa acompanha a embalagem de cada lote, com composição, modo de uso e registro oficial. Para ajustar o protocolo ao manejo da propriedade ou tirar dúvidas técnicas sobre o ' +
    esc(produto.nome) +
    ", fale diretamente com o laboratório ou com o distribuidor da sua região.</p>" +
    '<div class="orientacao__acoes">' +
    '<a class="btn btn--primario" href="' +
    esc(waHref) +
    '" target="_blank" rel="noopener">Falar com o laboratório no WhatsApp<span class="visually-hidden"> (abre em nova aba)</span></a>' +
    '<a class="link-texto" href="#produto-distribuidores">Encontrar distribuidor</a>' +
    "</div>" +
    "</section>" +
    /* Bloco 3: Distribuidores embutidos com seletor de UF */
    '<section class="ficha-painel ficha-painel--dist papel" id="produto-distribuidores" aria-labelledby="dist-prod-titulo">' +
    '<div class="ficha-painel__topo">' +
    "<div>" +
    '<h2 id="dist-prod-titulo">Distribuidores para o ' +
    esc(produto.nome) +
    "</h2>" +
    '<p class="ficha-painel__lead">Escolha o estado ou filtre pela cidade para falar direto com o distribuidor oficial.</p>' +
    "</div>" +
    '<div class="pilulas segmentado prod-dist__linhas" id="prod-dist-linhas" role="group" aria-label="Alternar linha de distribuidores">' +
    '<button type="button" class="pilula" data-prod-linha="grandes" aria-pressed="' +
    (linhaAtendimento === "grandes") +
    '">Grandes animais</button>' +
    '<button type="button" class="pilula" data-prod-linha="pet" aria-pressed="' +
    (linhaAtendimento === "pet") +
    '">Linha Pet</button>' +
    "</div>" +
    "</div>" +
    '<div class="prod-dist__controles">' +
    '<div class="prod-dist__busca">' +
    '<input type="search" id="prod-dist-busca" class="prod-dist__campo" placeholder="Buscar por cidade, estado (UF) ou distribuidor…" aria-label="Filtrar distribuidores na página" autocomplete="off">' +
    "</div>" +
    '<div class="pilulas prod-dist__ufs" id="prod-dist-ufs" role="group" aria-label="Filtrar distribuidores por estado"></div>' +
    "</div>" +
    '<p class="prod-dist__status" id="prod-dist-status" aria-live="polite"></p>' +
    '<div class="prod-dist__grid" id="prod-dist-grid"></div>' +
    '<div class="prod-dist__rodape">' +
    '<button type="button" class="btn btn--primario" id="prod-dist-ver-todos">Ver todos os distribuidores</button>' +
    "</div>" +
    "</section>" +
    '<p class="produto__aviso">Uso veterinário. As informações técnicas completas seguem a bula e o rótulo da embalagem. Consulte sempre o distribuidor ou o médico-veterinário responsável antes da aplicação.</p>' +
    "</div>" +
    /* ===== COLUNA LATERAL: ATENDIMENTO, ATALHOS (DESKTOP), RELACIONADOS E SELOS ===== */
    '<aside class="produto-lateral">' +
    '<div class="produto-cta papel papel--escuro">' +
    "<h2>Atendimento do laboratório</h2>" +
    "<p>Precisa de apoio técnico ou cotação? Fale com a matriz em Teófilo Otoni ou consulte o diretório completo da rede.</p>" +
    '<div class="produto-cta__acoes">' +
    '<a class="btn btn--luz" href="' +
    esc(waHref) +
    '" target="_blank" rel="noopener">WhatsApp sobre este produto<span class="visually-hidden"> (abre em nova aba)</span></a>' +
    '<button class="link-texto link-texto--luz" type="button" data-abrir-distribuidores data-dist-segmento="' +
    esc(linhaAtendimento) +
    '">Ver todos os distribuidores</button>' +
    "</div>" +
    '<ul class="produto-cta__telefones">' +
    '<li><a href="tel:+553335211928">(33) 3521-1928</a><span>Telefone fixo</span></li>' +
    '<li><a href="tel:+5533999709559">(33) 99970-9559</a><span>WhatsApp</span></li>' +
    "</ul>" +
    "</div>" +
    '<nav class="produto-atalhos papel" aria-label="Nesta página">' +
    "<h2>Nesta página</h2>" +
    "<ul>" +
    '<li><a href="#ficha-produto" data-prod-atalho="ficha-produto">Ficha do produto</a></li>' +
    '<li><a href="#orientacao-uso" data-prod-atalho="orientacao-uso">Orientação de uso</a></li>' +
    '<li><a href="#produto-distribuidores" data-prod-atalho="produto-distribuidores">Distribuidores</a></li>' +
    (irmaos.length > 0
      ? '<li><a href="#produto-relacionados" data-prod-atalho="produto-relacionados">Outras soluções</a></li>'
      : "") +
    "</ul>" +
    '<a class="produto-atalhos__voltar" href="' +
    esc(urlVoltar) +
    '">' +
    '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>' +
    "<span>" +
    esc(rotuloVoltar) +
    "</span></a>" +
    "</nav>" +
    (irmaos.length > 0
      ? '<nav class="produto-familia papel" id="produto-relacionados" aria-label="Produtos relacionados">' +
        '<div class="produto-familia__cabecalho">' +
        "<h2>Outras soluções em " +
        esc(rotuloEspeciePrincipal) +
        "</h2>" +
        '<a class="link-texto produto-familia__ver-todos" href="' +
        esc(urlEspecie(especiePrincipal)) +
        '">Ver linha completa</a>' +
        "</div>" +
        "<ul>" +
        irmaos
          .map(
            (p) =>
              '<li class="' +
              (p.largo ? "produto-familia__item--largo" : "") +
              '" style="--tinta:' +
              esc(tintaDe(p)) +
              '"><a class="ouro-claro" href="produto.html?id=' +
              encodeURIComponent(p.id) +
              '">' +
              '<span class="produto-familia__thumb folhas" style="--tinta:' +
              esc(tintaDe(p)) +
              '">' +
              '<span class="folhas__folha folhas__folha--tras" aria-hidden="true"></span>' +
              '<span class="folhas__folha folhas__folha--frente" aria-hidden="true"></span>' +
              '<img src="' +
              esc(p.imagemCard) +
              '" alt="" width="240" height="312" loading="lazy" decoding="async">' +
              "</span>" +
              '<span class="produto-familia__info">' +
              '<span class="nome-produto' +
              (ehPremium(p) ? " nome-produto--premium" : "") +
              '">' +
              esc(p.nome) +
              "</span>" +
              '<span class="subtitulo-produto">' +
              esc(subtituloDoProduto(p)) +
              "</span>" +
              "</span>" +
              "</a></li>"
          )
          .join("") +
        "</ul></nav>"
      : "") +
    '<div class="produto__certs papel" id="produto-selos">' +
    '<div class="produto__certs-selos">' +
    '<img src="assets/images/certificacoes/iso-9001-14001.png" alt="Selo ISO 9001 e ISO 14001" width="1026" height="891" loading="lazy" decoding="async">' +
    '<img src="assets/images/certificacoes/ibd.jpeg" alt="Selo IBD, insumo aprovado" width="1043" height="1043" loading="lazy" decoding="async">' +
    "</div>" +
    "<p>Gestão da qualidade e ambiental certificada ISO 9001 e ISO 14001, com insumo aprovado IBD.</p>" +
    "</div>" +
    "</aside>" +
    (prodAnterior && prodProximo
      ? '<nav class="produto-seq" id="produto-seq" aria-label="Navegação entre produtos">' +
        '<a class="produto-seq__link produto-seq__link--ant papel" href="produto.html?id=' +
        encodeURIComponent(prodAnterior.id) +
        '">' +
        '<span class="produto-seq__ico" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg></span>' +
        '<span class="produto-seq__thumb" style="--tinta:' +
        esc(tintaDe(prodAnterior)) +
        '"><img src="' +
        esc(prodAnterior.imagemCard) +
        '" alt="" width="44" height="56" loading="lazy"></span>' +
        '<span class="produto-seq__texto"><span class="produto-seq__dir">Produto anterior</span><strong class="nome-produto">' +
        esc(prodAnterior.nome) +
        "</strong></span></a>" +
        '<a class="link-texto produto-seq__catalogo" href="' +
        esc(urlVoltar) +
        '">' +
        esc(rotuloVoltar) +
        "</a>" +
        '<a class="produto-seq__link produto-seq__link--prox papel" href="produto.html?id=' +
        encodeURIComponent(prodProximo.id) +
        '">' +
        '<span class="produto-seq__texto"><span class="produto-seq__dir">Próximo produto</span><strong class="nome-produto">' +
        esc(prodProximo.nome) +
        "</strong></span>" +
        '<span class="produto-seq__thumb" style="--tinta:' +
        esc(tintaDe(prodProximo)) +
        '"><img src="' +
        esc(prodProximo.imagemCard) +
        '" alt="" width="44" height="56" loading="lazy"></span>' +
        '<span class="produto-seq__ico" aria-hidden="true"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg></span></a>' +
        "</nav>"
      : "") +
    "</div></section>";

  // No desktop (>= 921px), reorganiza a ordem do DOM para que a navegação por Tab
  // acompanhe a leitura visual: coluna editorial (Ficha + Orientação + Selos) ->
  // lateral fixa (Atendimento + Atalhos) -> faixas amplas (Distribuidores ->
  // Outras soluções -> Anterior/Próximo -> Aviso). Abaixo de 921px tudo fica
  // exatamente na estrutura original do mobile/tablet.
  const desktopProduto = window.matchMedia("(min-width: 921px)");
  const colunas = raiz.querySelector(".produto-corpo__grid");
  const ficha = colunas.querySelector(".ficha");
  const lateral = colunas.querySelector(".produto-lateral");
  const distribuidores = ficha.querySelector("#produto-distribuidores");
  const aviso = ficha.querySelector(".produto__aviso");
  const relacionados = lateral.querySelector("#produto-relacionados");
  const selos = lateral.querySelector("#produto-selos");
  const sequencia = colunas.querySelector("#produto-seq");

  function posicionaBlocosProduto() {
    const foco = colunas.contains(document.activeElement) ? document.activeElement : null;
    const selecao =
      foco && foco.id === "prod-dist-busca"
        ? [foco.selectionStart, foco.selectionEnd, foco.selectionDirection]
        : null;

    if (desktopProduto.matches) {
      if (selos && selos.parentNode !== ficha) ficha.append(selos);
      if (distribuidores && distribuidores.parentNode !== colunas) colunas.append(distribuidores);
      if (relacionados && relacionados.parentNode !== colunas) colunas.append(relacionados);
      if (sequencia) colunas.append(sequencia);
      if (aviso) colunas.append(aviso);
    } else {
      if (distribuidores && distribuidores.parentNode !== ficha) ficha.append(distribuidores);
      if (aviso && aviso.parentNode !== ficha) ficha.append(aviso);
      if (relacionados && relacionados.parentNode !== lateral) lateral.append(relacionados);
      if (selos && selos.parentNode !== lateral) lateral.append(selos);
      if (sequencia) colunas.append(sequencia);
    }

    if (foco) {
      foco.focus({ preventScroll: true });
      if (selecao) foco.setSelectionRange(...selecao);
    }
  }

  posicionaBlocosProduto();
  desktopProduto.addEventListener("change", posicionaBlocosProduto);

  if (window.HAGIL_MOV && typeof window.HAGIL_MOV.varrer === "function") {
    window.HAGIL_MOV.varrer(raiz);
  }
  if (typeof window.HAGIL_ATUALIZAR_RAIL === "function") {
    window.HAGIL_ATUALIZAR_RAIL();
  }

  /* ---------- Lógica interativa dos distribuidores embutidos (preservando foco) ---------- */
  if (DIST_DADOS && Array.isArray(DIST_DADOS.items)) {
    const linhasWrap = document.getElementById("prod-dist-linhas");
    const ufsWrap = document.getElementById("prod-dist-ufs");
    const buscaEl = document.getElementById("prod-dist-busca");
    const gridEl = document.getElementById("prod-dist-grid");
    const statusEl = document.getElementById("prod-dist-status");
    const btnVerTodos = document.getElementById("prod-dist-ver-todos");

    let seg = linhaAtendimento;
    let ufSel = "";
    let termo = "";
    let ultimaLinhaUfs = "";

    const estadosNome = Object.fromEntries(
      (DIST_DADOS.estados || []).map((e) => [e.uf, e.nome])
    );

    const filtraInline = () => {
      let lista = DIST_DADOS.items.filter((i) => i.segmento === seg);
      if (ufSel) {
        lista = lista.filter((i) => i.uf === ufSel || (i.ufs && i.ufs.includes(ufSel)));
      }
      if (termo) {
        const t = normaliza(termo);
        lista = lista.filter((i) => {
          const alvo = normaliza(
            `${i.nome} ${i.cidade} ${i.uf} ${estadosNome[i.uf] || ""} ${i.regiao} ${(i.ufs || []).join(" ")}`
          );
          return alvo.includes(t);
        });
      }
      return lista;
    };

    // Só refaz os botões de UF quando muda a linha (grandes/pet); clicar numa UF
    // atualiza aria-pressed no lugar e mantém o foco no botão.
    const sincronizaUfs = () => {
      if (!ufsWrap) return;
      if (ultimaLinhaUfs !== seg) {
        ultimaLinhaUfs = seg;
        const base = DIST_DADOS.items.filter((i) => i.segmento === seg);
        const counts = {};
        base.forEach((i) => {
          counts[i.uf] = (counts[i.uf] || 0) + 1;
        });
        const ufs = Object.keys(counts).sort();
        ufsWrap.innerHTML =
          '<button type="button" class="pilula prod-uf-chip" data-uf="" aria-pressed="true">Todas <span class="pilula__n">' +
          base.length +
          "</span></button>" +
          ufs
            .map(
              (u) =>
                '<button type="button" class="pilula prod-uf-chip" data-uf="' +
                esc(u) +
                '" aria-pressed="false">' +
                esc(u) +
                ' <span class="pilula__n">' +
                counts[u] +
                "</span></button>"
            )
            .join("");
      }

      ufsWrap.querySelectorAll("[data-uf]").forEach((btn) => {
        const ativo = btn.dataset.uf === ufSel;
        btn.setAttribute("aria-pressed", String(ativo));
        btn.classList.toggle("ativo", ativo);
      });
    };

    const renderizaCards = () => {
      const encontrados = filtraInline();
      const amostra = encontrados.slice(0, 6);

      if (statusEl) {
        const rotLinha = seg === "pet" ? "Linha Pet" : "Grandes animais";
        const filtroTxt = ufSel ? " em " + ufSel : "";
        statusEl.textContent = encontrados.length
          ? "Mostrando " +
            amostra.length +
            " de " +
            encontrados.length +
            (encontrados.length === 1 ? " distribuidor" : " distribuidores") +
            " (" +
            rotLinha +
            filtroTxt +
            ")."
          : "Nenhum distribuidor encontrado para este filtro (" + rotLinha + ").";
      }

      if (gridEl) {
        if (!amostra.length) {
          gridEl.innerHTML =
            '<p class="prod-dist__vazio">Nenhum distribuidor com sede nesta busca. Abra o diretório completo para consultar cobertura regional ou fale no WhatsApp do laboratório.</p>';
        } else {
          gridEl.innerHTML = amostra
            .map((item) => {
              const telLimpo = item.telefone
                ? item.telefone.split("/")[0].replace(/\D/g, "")
                : "";
              const cel = extraiCelularBR(item.telefone);
              const waDist = cel
                ? '<a class="prod-dist-card__wa" href="https://wa.me/' +
                  cel +
                  "?text=" +
                  encodeURIComponent(
                    "Olá! Encontrei seu contato no site da Hágil Terapêutica e gostaria de informações sobre " +
                      produto.nome +
                      "."
                  ) +
                  '" target="_blank" rel="noopener">WhatsApp<span class="visually-hidden"> de ' +
                  esc(item.nome) +
                  " (abre em nova aba)</span></a>"
                : "";
              const cobertura =
                item.cobertura > 1
                  ? ", cobertura em " + item.cobertura + " municípios"
                  : "";
              return (
                '<article class="prod-dist-card">' +
                '<div class="prod-dist-card__topo">' +
                '<span class="prod-dist-card__uf">' +
                esc(item.uf) +
                "</span>" +
                '<span class="prod-dist-card__regiao">' +
                esc(item.regiao) +
                "</span>" +
                "</div>" +
                "<h3>" +
                esc(item.nome) +
                "</h3>" +
                '<p class="prod-dist-card__cidade">' +
                esc(item.cidade) +
                "/" +
                esc(item.uf) +
                esc(cobertura) +
                "</p>" +
                '<div class="prod-dist-card__links">' +
                (telLimpo
                  ? '<a href="tel:+55' + telLimpo + '">' + esc(item.telefone) + "</a>"
                  : "") +
                waDist +
                (item.email
                  ? '<a href="mailto:' + esc(item.email) + '">' + esc(item.email) + "</a>"
                  : "") +
                "</div>" +
                "</article>"
              );
            })
            .join("");
        }
      }

      if (btnVerTodos) {
        btnVerTodos.textContent = "Ver todos os distribuidores (" + encontrados.length + ")";
      }
    };

    if (linhasWrap) {
      linhasWrap.addEventListener("click", (e) => {
        const b = e.target.closest("[data-prod-linha]");
        if (!b || b.dataset.prodLinha === seg) return;
        seg = b.dataset.prodLinha;
        ufSel = "";
        linhasWrap.querySelectorAll("[data-prod-linha]").forEach((el) => {
          el.setAttribute("aria-pressed", String(el === b));
        });
        sincronizaUfs();
        renderizaCards();
      });
    }

    if (ufsWrap) {
      ufsWrap.addEventListener("click", (e) => {
        const b = e.target.closest("[data-uf]");
        if (!b) return;
        const val = b.dataset.uf;
        ufSel = val && val === ufSel ? "" : val;
        sincronizaUfs();
        renderizaCards();
      });
    }

    if (buscaEl) {
      buscaEl.addEventListener("input", (e) => {
        termo = e.target.value.trim();
        renderizaCards();
      });
    }

    if (btnVerTodos) {
      btnVerTodos.addEventListener("click", () => {
        if (typeof window.HAGIL_ABRIR_DISTRIBUIDORES === "function") {
          window.HAGIL_ABRIR_DISTRIBUIDORES({
            segmento: seg,
            uf: ufSel,
            busca: termo,
            origem: btnVerTodos
          });
        }
      });
    }

    sincronizaUfs();
    renderizaCards();
  }
})();
