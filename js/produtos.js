/* Hágil Terapêutica — catálogo "Campo em camadas" (38 produtos únicos, 9 espécies).
   - Barra sticky de uma linha (busca + segmento + contagem); espécies e fases rolam com a página
   - Fim da duplicação Todos/Pet: segmentos cuidam de Todos, Grandes animais e Pet; espécies listam as 8 de produção
   - Preservação de foco: filtros atualizam aria-pressed no lugar sem destruir os botões focados
   - Vitrine dos 5 destaques e grade alfabética com painéis .papel na tinta da embalagem (js/catalogo-visual.js)
   - Modal rápido em <dialog> injetado por JS (fonte única), com URL compartilhável (?produto=)
*/

(function () {
  "use strict";

  const dados = window.HAGIL_CATALOGO;
  if (!dados || !Array.isArray(dados.produtos)) return;

  const visual = window.HAGIL_VISUAL || { premium: [], tintas: {} };
  const PREMIUM = new Set(visual.premium || []);
  const TINTAS = visual.tintas || {};
  const WA_MATRIZ = "5533999709559";

  const PRODUTOS = dados.produtos;
  const POR_PAGINA = 40;

  const DESTAQUES_IDS = [
    "dynamis-mh1000",
    "maximo-baby-h1000",
    "entherikos",
    "reproducao-gold",
    "dhermus"
  ];

  // Oito espécies de produção: Todos e Pet já estão no seletor de segmento.
  const ESPECIES_PRODUCAO = [
    ["bovinos", "Bovinos"],
    ["caprinos", "Caprinos"],
    ["bubalinos", "Bubalinos"],
    ["equinos", "Equinos"],
    ["ovinos", "Ovinos"],
    ["suinos", "Suínos"],
    ["aves", "Aves"],
    ["peixes", "Peixes"]
  ];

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
    caprinos: "Caprinos",
    bubalinos: "Bubalinos",
    equinos: "Equinos",
    ovinos: "Ovinos",
    suinos: "Suínos",
    aves: "Aves",
    peixes: "Peixes",
    pet: "Pet"
  };


  const grid = document.getElementById("catalogo-grid");
  const vitrineSec = document.getElementById("catalogo-vitrine");
  const vitrineGrid = document.getElementById("catalogo-vitrine-grid");
  const recortesWrap = document.getElementById("catalogo-recortes");
  const listaLinhas = document.getElementById("filtros-linhas");
  const listaEspecies = document.getElementById("filtros-especies");
  const listaSegmentos = document.getElementById("filtros-segmentos");
  const contagem = document.getElementById("filtros-contagem");
  const formBusca = document.getElementById("filtros");
  const campoBusca = document.getElementById("catalogo-busca");
  const limparBusca = document.getElementById("catalogo-busca-limpar");
  const vazio = document.getElementById("catalogo-vazio");
  const limparTudo = document.getElementById("catalogo-limpar");
  const sentinela = document.getElementById("catalogo-sentinela");
  const gradeTitulo = document.getElementById("catalogo-grade-titulo");
  const gradeSub = document.getElementById("catalogo-grade-sub");
  const ativosWrap = document.getElementById("catalogo-ativos");
  const ordemSelect = document.getElementById("catalogo-ordem");
  const barraEspWrap = document.getElementById("catalogo-barra-especie");
  const barraEspBtn = document.getElementById("catalogo-barra-especie-btn");
  const barraEspRotulo = document.getElementById("catalogo-barra-especie-rotulo");
  const barraEspMenu = document.getElementById("catalogo-barra-especie-menu");

  if (!grid) return;

  const estado = {
    linha: "todos",
    especie: "todos",
    segmento: "",
    busca: "",
    produto: "",
    ordem: "az",
    visiveis: POR_PAGINA
  };
  let resultados = PRODUTOS;
  let ultimaChaveFases = null;
  let recortesFora = false;

  /* ---------- Utilidades ---------- */

  const esc = (valor) =>
    String(valor == null ? "" : valor).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    }[ch]));

  const normaliza = (texto) =>
    String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const slugSeg = (texto) =>
    normaliza(texto)
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "");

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

  const atendeLinha = (p, linha) => {
    if (linha === "todos") return true;
    if (linha === "pet") return Boolean(p.atendePet || (p.especies && p.especies.includes("pet")));
    if (linha === "grandes") {
      return Boolean(p.atendeGrandes || (p.especies && p.especies.some((e) => e !== "pet")));
    }
    return true;
  };

  const atendeEspecie = (p, especie) => {
    if (especie === "todos") return true;
    return Boolean(
      (p.especies && p.especies.includes(especie)) ||
        (p.categorias && p.categorias.includes(especie)) ||
        p.especie === especie
    );
  };

  const fasesDoProdutoNaEspecie = (p, especie) => {
    if (p.segmentosPorEspecie && especie && especie !== "todos") {
      return p.segmentosPorEspecie[especie] || [];
    }
    if (!especie || especie === "todos") return p.segmentos || [];
    const pref = especie === "bovinos" ? "bovino" : especie === "aves" ? "ave" : "";
    if (!pref) return [];
    return (p.segmentos || []).filter((s) => normaliza(s).startsWith(pref));
  };

  /* ---------- Filtragem ---------- */

  function filtra() {
    const termo = normaliza(estado.busca);
    const lista = PRODUTOS.filter((p) => {
      if (!atendeLinha(p, estado.linha)) return false;
      if (!atendeEspecie(p, estado.especie)) return false;
      if (estado.segmento) {
        const fases = fasesDoProdutoNaEspecie(p, estado.especie);
        const segMatch = fases.some(
          (s) => slugSeg(s) === estado.segmento || normaliza(s).includes(normaliza(estado.segmento))
        );
        if (!segMatch) return false;
      }
      if (termo && p.busca.indexOf(termo) === -1) return false;
      return true;
    });

    if (estado.ordem === "destaques") {
      return [...lista].sort((a, b) => {
        const ia = DESTAQUES_IDS.indexOf(a.id);
        const ib = DESTAQUES_IDS.indexOf(b.id);
        const pa = ia !== -1 ? ia : ehPremium(a) ? 10 : 50;
        const pb = ib !== -1 ? ib : ehPremium(b) ? 10 : 50;
        if (pa !== pb) return pa - pb;
        return a.nome.localeCompare(b.nome, "pt-BR");
      });
    }
    if (estado.ordem === "especies") {
      return [...lista].sort((a, b) => {
        const na = (a.especies || [a.especie]).length;
        const nb = (b.especies || [b.especie]).length;
        if (nb !== na) return nb - na;
        return a.nome.localeCompare(b.nome, "pt-BR");
      });
    }
    return lista;
  }

  // Fases aparecem exclusivamente quando a espécie selecionada possui subfases
  // (Bovinos ou Aves), sem vazar fases de outra espécie.
  function segmentosDisponiveis() {
    if (estado.especie === "todos") return [];
    const vistos = new Map();
    PRODUTOS.forEach((p) => {
      if (!atendeLinha(p, estado.linha)) return;
      if (!atendeEspecie(p, estado.especie)) return;
      fasesDoProdutoNaEspecie(p, estado.especie).forEach((seg) => {
        vistos.set(slugSeg(seg), seg);
      });
    });
    return [...vistos.entries()];
  }

  function temFiltro() {
    return (
      estado.linha !== "todos" ||
      estado.especie !== "todos" ||
      Boolean(estado.segmento) ||
      Boolean(estado.busca)
    );
  }

  /* ---------- Sincronização dos filtros (sem destruir botões focados) ---------- */

  function sincronizaLinhas() {
    if (!listaLinhas) return;
    const totais = {
      todos: PRODUTOS.length,
      grandes: PRODUTOS.filter((p) => atendeLinha(p, "grandes")).length,
      pet: PRODUTOS.filter((p) => atendeLinha(p, "pet")).length
    };
    listaLinhas.querySelectorAll("[data-linha]").forEach((btn) => {
      const val = btn.dataset.linha;
      const ativo = val === estado.linha && (val !== "todos" || estado.especie === "todos");
      btn.setAttribute("aria-pressed", String(ativo));
      const span = btn.querySelector(".pilula__n");
      if (span && val in totais) span.textContent = String(totais[val]);
    });
  }

  function garanteEspecies() {
    if (!listaEspecies || listaEspecies.children.length > 0) return;
    listaEspecies.innerHTML = ESPECIES_PRODUCAO.map(
      ([valor, rotulo]) =>
        '<button class="pilula" type="button" data-especie="' +
        esc(valor) +
        '" aria-pressed="false">' +
        esc(rotulo) +
        ' <span class="pilula__n">0</span></button>'
    ).join("");
  }

  function sincronizaEspecies() {
    if (!listaEspecies) return;
    garanteEspecies();
    const ocultar = estado.linha === "pet";
    if (recortesWrap) recortesWrap.hidden = ocultar;
    listaEspecies.hidden = ocultar;
    if (ocultar) return;

    const linhaRef = estado.linha === "pet" ? "todos" : estado.linha;
    listaEspecies.querySelectorAll("[data-especie]").forEach((btn) => {
      const valor = btn.dataset.especie;
      const n = PRODUTOS.filter((p) => atendeLinha(p, linhaRef) && atendeEspecie(p, valor)).length;
      const ativo = valor === estado.especie;
      btn.hidden = n === 0;
      btn.setAttribute("aria-pressed", String(ativo));
      const numEl = btn.querySelector(".pilula__n");
      if (numEl) numEl.textContent = String(n);
    });
  }

  function sincronizaSegmentos() {
    if (!listaSegmentos) return;
    const itens = estado.linha === "pet" ? [] : segmentosDisponiveis();
    if (!itens.length) {
      estado.segmento = "";
      listaSegmentos.hidden = true;
      listaSegmentos.innerHTML = "";
      ultimaChaveFases = "";
      return;
    }

    if (!itens.some(([v]) => v === estado.segmento)) {
      estado.segmento = "";
    }

    const chave = estado.especie + ":" + itens.map(([v]) => v).join(",");
    listaSegmentos.hidden = false;

    if (chave !== ultimaChaveFases) {
      ultimaChaveFases = chave;
      listaSegmentos.innerHTML =
        '<span class="catalogo-recortes__rotulo">Fase</span>' +
        '<button class="pilula pilula--fina" type="button" data-fase="" aria-pressed="' +
        (estado.segmento === "") +
        '">Todas</button>' +
        itens
          .map(
            ([valor, rotulo]) =>
              '<button class="pilula pilula--fina" type="button" data-fase="' +
              esc(valor) +
              '" aria-pressed="' +
              (estado.segmento === valor) +
              '">' +
              esc(rotulo) +
              "</button>"
          )
          .join("");
      return;
    }

    listaSegmentos.querySelectorAll("[data-fase]").forEach((btn) => {
      btn.setAttribute("aria-pressed", String(btn.dataset.fase === estado.segmento));
    });
  }

  /* ---------- Etiquetas de até 2 espécies/fases + "+N" ---------- */

  function listaResumidaDoCard(p) {
    const fasesEsp = estado.especie !== "todos" ? fasesDoProdutoNaEspecie(p, estado.especie) : [];
    if (fasesEsp.length) return fasesEsp;
    if (p.especies && p.especies.length > 1) {
      return ordenaEspecies(p.especies).map((e) => ESP_ROTULOS[e] || e);
    }
    if (p.segmentos && p.segmentos.length) return p.segmentos;
    if (p.especies && p.especies.length === 1) {
      return [ESP_ROTULOS[p.especies[0]] || p.especies[0]];
    }
    return [];
  }

  // Etiquetas que só repetiriam o subtítulo ("Linha Pet" e "Pet",
  // "Bovinos, Bubalinos" e as mesmas) não são desenhadas.
  function repeteSubtitulo(p, lista) {
    const palavras = new Set(normaliza(subtituloDoProduto(p)).split(/[^a-z0-9]+/));
    return lista.every((item) => palavras.has(normaliza(item)));
  }

  function chipsDoCard(p) {
    const lista = listaResumidaDoCard(p);
    if (!lista.length || repeteSubtitulo(p, lista)) return "";
    const visiveis = lista.slice(0, 2);
    const resto = lista.length - visiveis.length;
    return (
      '<span class="card-prod__chips">' +
      visiveis.map((item) => "<span>" + esc(item) + "</span>").join("") +
      (resto > 0 ? '<span class="card-prod__chip-mais">+' + resto + "</span>" : "") +
      "</span>"
    );
  }

  /* ---------- Vitrine dos 5 Destaques ---------- */

  function montaVitrine() {
    if (!vitrineSec || !vitrineGrid) return;
    const mostrar = !temFiltro();
    vitrineSec.hidden = !mostrar;
    if (!mostrar || vitrineGrid.children.length > 0) return;

    const selecionados = DESTAQUES_IDS.map((id) => PRODUTOS.find((p) => p.id === id)).filter(Boolean);
    vitrineGrid.innerHTML = selecionados
      .map((p, idx) => {
        const lider = idx === 0;
        const premium = ehPremium(p);
        const tinta = tintaDe(p);
        const imgSrc = lider ? p.imagem : p.imagemCard;
        const larg = lider ? p.largura || 828 : p.cardLargura || 460;
        const alt = lider ? p.altura || 1100 : p.cardAltura || 460;
        const classesLi = [
          "vitrine-card",
          lider ? "vitrine-card--lider" : "",
          premium ? "vitrine-card--premium" : "",
          p.largo ? "vitrine-card--largo" : ""
        ]
          .filter(Boolean)
          .join(" ");
        const classesLink = lider
          ? "papel papel--painel papel--escuro"
          : "papel ouro-claro";
        const resumoFases =
          lider && p.segmentos && p.segmentos.length
            ? '<span class="vitrine-card__fases">' + esc(p.segmentos.join(", ")) + ".</span>"
            : "";

        return (
          '<li class="' +
          classesLi +
          '" style="--tinta:' +
          esc(tinta) +
          "; --i:" +
          idx +
          '">' +
          '<a class="' +
          classesLink +
          '" data-produto-id="' +
          esc(p.id) +
          '" href="produto.html?id=' +
          encodeURIComponent(p.id) +
          '">' +
          '<span class="card-prod__palco folhas' +
          (lider ? " folhas--escuro" : "") +
          '" aria-hidden="true">' +
          '<span class="folhas__folha folhas__folha--tras"></span>' +
          '<span class="folhas__folha folhas__folha--frente"></span>' +
          '<img class="card-prod__embalagem" src="' +
          esc(imgSrc) +
          '" alt="" width="' +
          larg +
          '" height="' +
          alt +
          '" loading="lazy" decoding="async">' +
          "</span>" +
          '<span class="card-prod__corpo">' +
          '<span class="nome-produto' +
          (premium ? " nome-produto--premium" : "") +
          '">' +
          esc(p.nome) +
          "</span>" +
          '<span class="subtitulo-produto">' +
          esc(subtituloDoProduto(p)) +
          "</span>" +
          resumoFases +
          chipsDoCard(p) +
          "</span></a></li>"
        );
      })
      .join("");

    if (window.HAGIL_MOV && typeof window.HAGIL_MOV.varrer === "function") {
      window.HAGIL_MOV.varrer(vitrineGrid);
    }
  }

  /* ---------- Grade completa ---------- */

  function cardHTML(p, idx) {
    const largura = p.cardLargura || 460;
    const altura = p.cardAltura || 460;
    const premium = ehPremium(p);
    const tinta = tintaDe(p);
    const classesLi = [
      "card-prod",
      premium ? "card-prod--premium" : "",
      p.largo ? "card-prod--largo" : ""
    ]
      .filter(Boolean)
      .join(" ");

    return (
      '<li class="' +
      classesLi +
      '" data-tema="' +
      esc(p.especie) +
      '" style="--tinta:' +
      esc(tinta) +
      '">' +
      '<a class="papel ouro-claro" data-produto-id="' +
      esc(p.id) +
      '" href="produto.html?id=' +
      encodeURIComponent(p.id) +
      '">' +
      '<span class="card-prod__palco folhas" aria-hidden="true">' +
      '<span class="folhas__folha folhas__folha--tras"></span>' +
      '<span class="folhas__folha folhas__folha--frente"></span>' +
      '<img class="card-prod__embalagem" src="' +
      esc(p.imagemCard) +
      '" alt="" width="' +
      largura +
      '" height="' +
      altura +
      '" loading="lazy" decoding="async">' +
      "</span>" +
      '<span class="card-prod__corpo">' +
      '<span class="nome-produto' +
      (premium ? " nome-produto--premium" : "") +
      '">' +
      esc(p.nome) +
      "</span>" +
      '<span class="subtitulo-produto">' +
      esc(subtituloDoProduto(p)) +
      "</span>" +
      chipsDoCard(p) +
      "</span></a></li>"
    );
  }

  function sugestao() {
    if (estado.busca && (estado.especie !== "todos" || estado.linha !== "todos")) {
      return "Tente buscar em todo o catálogo, sem filtro de segmento ou espécie.";
    }
    if (estado.busca) {
      return "Verifique a grafia ou procure pelo nome da família, como Dynamis, Curae, Máximo ou Dhermus.";
    }
    if (estado.segmento) {
      return "Nenhuma solução dessa fase atende à combinação selecionada.";
    }
    return "Limpe os filtros ativos para voltar às 38 soluções do catálogo.";
  }

  function montaGrid(preservaUrl) {
    const total = resultados.length;
    const fatia = resultados.slice(0, estado.visiveis);

    grid.innerHTML = fatia.map(cardHTML).join("");
    vazio.hidden = total !== 0;
    grid.hidden = total === 0;

    if (total === 0) {
      const tituloVazio = estado.busca
        ? 'Nenhum produto encontrado para "' + esc(estado.busca) + '".'
        : "Nenhum produto encontrado.";
      vazio.innerHTML =
        "<strong>" +
        tituloVazio +
        "</strong>" +
        "<p>" +
        esc(sugestao()) +
        "</p>" +
        '<div class="catalogo__vazio-acoes">' +
        '<button class="btn btn--primario" type="button" id="catalogo-vazio-limpar">Limpar filtros</button>' +
        '<button class="link-texto" type="button" data-abrir-distribuidores>Encontrar distribuidor</button>' +
        "</div>";
      const botao = document.getElementById("catalogo-vazio-limpar");
      if (botao) {
        botao.addEventListener("click", () => limparFiltros(true));
      }
    } else if (window.HAGIL_MOV && typeof window.HAGIL_MOV.varrer === "function") {
      window.HAGIL_MOV.varrer(grid);
    }

    const rotulo = total === 1 ? " produto" : " produtos";
    if (contagem) {
      contagem.textContent =
        total === 0
          ? "0 produtos"
          : estado.visiveis < total
          ? fatia.length + " de " + total + rotulo
          : total + rotulo;
    }

    if (gradeTitulo) {
      if (estado.busca) {
        gradeTitulo.textContent = "Resultados da busca";
      } else if (estado.especie !== "todos") {
        gradeTitulo.textContent = "Soluções para " + (ESP_ROTULOS[estado.especie] || estado.especie);
      } else if (estado.linha === "grandes") {
        gradeTitulo.textContent = "Grandes animais";
      } else if (estado.linha === "pet") {
        gradeTitulo.textContent = "Linha Pet";
      } else {
        gradeTitulo.textContent = "Todos os produtos";
      }
    }

    if (gradeSub) {
      const ordemTxt =
        estado.ordem === "destaques"
          ? "com destaques primeiro"
          : estado.ordem === "especies"
          ? "por alcance de espécies"
          : "em ordem alfabética";
      gradeSub.textContent = estado.busca
        ? (total === 0 ? "Nada encontrado" : total + rotulo) + " para “" + estado.busca + "”"
        : total + (total === 1 ? " solução única " : " soluções únicas ") + ordemTxt;
    }

    if (sentinela) sentinela.hidden = estado.visiveis >= total;
    if (limparTudo) limparTudo.hidden = !temFiltro();
    if (!preservaUrl) atualizaUrl(false);
  }

  /* ---------- URL compartilhável (?linha, ?especie, ?segmento, ?q, ?produto) ---------- */

  function montaUrl() {
    const params = new URLSearchParams();
    if (estado.linha !== "todos") params.set("linha", estado.linha);
    if (estado.especie !== "todos") params.set("especie", estado.especie);
    if (estado.segmento) params.set("segmento", estado.segmento);
    if (estado.busca) params.set("q", estado.busca);
    if (estado.produto) params.set("produto", estado.produto);
    const query = params.toString();
    return window.location.pathname + (query ? "?" + query : "");
  }

  function atualizaUrl(empilhar) {
    const url = montaUrl();
    if (url === window.location.pathname + window.location.search) return;
    if (empilhar) window.history.pushState(null, "", url);
    else window.history.replaceState(null, "", url);
  }

  function leUrl() {
    const params = new URLSearchParams(window.location.search);
    const linha = params.get("linha") || "todos";
    estado.linha = ["todos", "grandes", "pet"].includes(linha) ? linha : "todos";

    const especie = params.get("especie") || "todos";
    if (especie === "pet") {
      // Links vindos do mosaico de espécies da home (?especie=pet) caem no segmento Pet.
      estado.linha = "pet";
      estado.especie = "todos";
    } else if (ESPECIES_PRODUCAO.some(([v]) => v === especie)) {
      estado.especie = especie;
      if (estado.linha === "pet") estado.linha = "todos";
    } else {
      estado.especie = "todos";
    }

    estado.segmento = params.get("segmento") || "";
    estado.busca = params.get("q") || "";
    const pid = params.get("produto") || "";
    estado.produto = PRODUTOS.some((p) => p.id === pid) ? pid : "";

    if (campoBusca) campoBusca.value = estado.busca;
    if (limparBusca) limparBusca.hidden = !estado.busca;
  }

  /* ============================================================
     MODAL RÁPIDO DE PRODUTO (<dialog> injetado — fonte única)
     Cards seguem como <a href="produto.html?id=...">; o clique simples
     abre o resumo com as ações da etapa (Encontrar distribuidor,
     WhatsApp e Ver página completa).
     ============================================================ */

  let modalProduto = null;
  let origemProduto = null;
  let produtoAberto = null;

  function garanteModalProduto() {
    if (modalProduto) return modalProduto;
    modalProduto = document.getElementById("modal-produto");
    if (modalProduto) return modalProduto;

    const tpl = document.createElement("div");
    tpl.innerHTML =
      '<dialog class="produto-modal" id="modal-produto" aria-labelledby="produto-modal-titulo">' +
      '<div class="produto-modal__painel ouro-claro" id="produto-modal-painel">' +
      '<div class="produto-modal__palco folhas" id="produto-modal-palco" aria-hidden="true">' +
      '<span class="folhas__folha folhas__folha--tras"></span>' +
      '<span class="folhas__folha folhas__folha--frente"></span>' +
      '<img class="produto-modal__embalagem" id="produto-modal-img" src="" alt="" decoding="async">' +
      "</div>" +
      '<div class="produto-modal__corpo">' +
      '<div class="produto-modal__topo">' +
      '<div class="produto-modal__cabecalho">' +
      '<h2 class="nome-produto" id="produto-modal-titulo"></h2>' +
      '<p class="subtitulo-produto" id="produto-modal-sub"></p>' +
      "</div>" +
      '<div class="produto-modal__topo-acoes">' +
      '<div class="modal-nav" role="group" aria-label="Navegar entre produtos">' +
      '<button type="button" class="modal-nav__btn" id="produto-modal-ant" aria-label="Produto anterior">' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>' +
      "</button>" +
      '<span class="modal-nav__pos" id="produto-modal-pos" aria-live="polite"></span>' +
      '<button type="button" class="modal-nav__btn" id="produto-modal-prox" aria-label="Próximo produto">' +
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>' +
      "</button>" +
      "</div>" +
      '<button class="produto-modal__fechar" type="button" id="fechar-modal-produto" aria-label="Fechar resumo do produto">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>' +
      "<span>Fechar</span>" +
      '<kbd class="tecla-atalho" aria-hidden="true">Esc</kbd>' +
      "</button>" +
      "</div>" +
      "</div>" +
      '<div class="produto-modal__taxonomia" id="produto-modal-taxonomia"></div>' +
      '<div class="produto-modal__acoes">' +
      '<button type="button" class="btn btn--primario" id="produto-modal-dist">Encontrar distribuidor</button>' +
      '<div class="produto-modal__links">' +
      '<a class="link-texto" id="produto-modal-wa" href="#" target="_blank" rel="noopener">WhatsApp<span class="visually-hidden"> (abre em nova aba)</span></a>' +
      '<a class="link-texto" id="produto-modal-pagina" href="#">Ver página completa</a>' +
      "</div>" +
      "</div>" +
      "</div>" +
      "</div>" +
      "</dialog>";

    modalProduto = tpl.firstElementChild;
    document.body.appendChild(modalProduto);

    const fecharBtn = document.getElementById("fechar-modal-produto");
    const distBtn = document.getElementById("produto-modal-dist");
    const antBtn = document.getElementById("produto-modal-ant");
    const proxBtn = document.getElementById("produto-modal-prox");
    const taxBox = document.getElementById("produto-modal-taxonomia");
    const pagLink = document.getElementById("produto-modal-pagina");

    if (fecharBtn) {
      fecharBtn.addEventListener("click", () => fechaModalProduto(true));
    }

    if (antBtn) antBtn.addEventListener("click", () => navegaModalProduto(-1));
    if (proxBtn) proxBtn.addEventListener("click", () => navegaModalProduto(1));

    if (pagLink) {
      pagLink.addEventListener("click", salvaOrigemCatalogo);
    }

    if (taxBox) {
      taxBox.addEventListener("click", (e) => {
        const espBtn = e.target.closest("[data-modal-filtrar-especie]");
        if (espBtn) {
          const esp = espBtn.dataset.modalFiltrarEspecie;
          origemProduto = null;
          fechaModalProduto(true);
          if (esp === "pet") {
            estado.linha = "pet";
            estado.especie = "todos";
            estado.segmento = "";
          } else {
            if (estado.linha === "pet") estado.linha = "todos";
            estado.especie = esp;
            estado.segmento = "";
          }
          aplica(false);
          if (gradeTitulo) gradeTitulo.scrollIntoView({ block: "start" });
          return;
        }
        const faseBtn = e.target.closest("[data-modal-filtrar-fase]");
        if (faseBtn) {
          const fase = faseBtn.dataset.modalFiltrarFase;
          const esp = faseBtn.dataset.modalFiltrarEsp || estado.especie;
          origemProduto = null;
          fechaModalProduto(true);
          if (estado.linha === "pet") estado.linha = "todos";
          if (esp && esp !== "todos") estado.especie = esp;
          estado.segmento = fase;
          aplica(false);
          if (gradeTitulo) gradeTitulo.scrollIntoView({ block: "start" });
        }
      });
    }

    modalProduto.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        navegaModalProduto(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        navegaModalProduto(1);
      }
    });

    if (distBtn) {
      distBtn.addEventListener("click", () => {
        const p = produtoAberto;
        const origem = origemProduto || campoBusca;
        const seg =
          p && p.atendePet && p.atendeGrandes
            ? "todos"
            : p && p.linhaPrincipal === "pet"
            ? "pet"
            : "grandes";
        origemProduto = null;
        fechaModalProduto(true);
        if (typeof window.HAGIL_ABRIR_DISTRIBUIDORES === "function") {
          window.HAGIL_ABRIR_DISTRIBUIDORES({ segmento: seg, origem });
        } else {
          window.location.href = "index.html#distribuidores";
        }
      });
    }

    modalProduto.addEventListener("cancel", (e) => {
      e.preventDefault();
      fechaModalProduto(true);
    });

    modalProduto.addEventListener("close", () => {
      document.body.classList.remove("dist-modal-aberto");
      window.HAGIL_CONTEXTO_PRODUTO = null;
      produtoAberto = null;
      if (estado.produto) {
        estado.produto = "";
        atualizaUrl(false);
      }
      if (origemProduto && document.contains(origemProduto)) {
        origemProduto.focus({ preventScroll: true });
      }
      origemProduto = null;
    });

    modalProduto.addEventListener("click", (e) => {
      if (e.target !== modalProduto) return;
      const caixa = modalProduto.getBoundingClientRect();
      if (
        e.clientX < caixa.left ||
        e.clientX > caixa.right ||
        e.clientY < caixa.top ||
        e.clientY > caixa.bottom
      ) {
        fechaModalProduto(true);
      }
    });

    return modalProduto;
  }

  function listaNavegacaoModal() {
    if (produtoAberto && resultados.some((p) => p.id === produtoAberto.id)) return resultados;
    return PRODUTOS;
  }

  function navegaModalProduto(delta) {
    const lista = listaNavegacaoModal();
    if (!lista.length || !produtoAberto) return;
    const idx = lista.findIndex((p) => p.id === produtoAberto.id);
    if (idx === -1) return;
    const proximo = lista[(idx + delta + lista.length) % lista.length];
    if (proximo) abreModalProduto(proximo.id, origemProduto, true, true);
  }

  function salvaOrigemCatalogo() {
    try {
      const partes = [];
      if (estado.especie !== "todos") partes.push(ESP_ROTULOS[estado.especie] || estado.especie);
      else if (estado.linha === "grandes") partes.push("Grandes animais");
      else if (estado.linha === "pet") partes.push("Linha Pet");
      if (estado.segmento) {
        const seg = segmentosDisponiveis().find(([v]) => v === estado.segmento);
        if (seg) partes.push(seg[1]);
      }
      if (estado.busca) partes.push("“" + estado.busca + "”");
      const params = new URLSearchParams();
      if (estado.linha !== "todos") params.set("linha", estado.linha);
      if (estado.especie !== "todos") params.set("especie", estado.especie);
      if (estado.segmento) params.set("segmento", estado.segmento);
      if (estado.busca) params.set("q", estado.busca);
      const q = params.toString();
      window.sessionStorage.setItem(
        "hagil_catalogo_origem",
        JSON.stringify({
          url: "produtos.html" + (q ? "?" + q : ""),
          rotulo: partes.length ? partes.join(", ") : "Catálogo completo",
          ids: resultados.map((p) => p.id)
        })
      );
    } catch (_) {}
  }

  function abreModalProduto(id, origem, silenciosoNaUrl, manterFoco) {
    const p = PRODUTOS.find((item) => item.id === id);
    if (!p) return;

    const modal = garanteModalProduto();
    const painel = document.getElementById("produto-modal-painel");
    const img = document.getElementById("produto-modal-img");
    const titulo = document.getElementById("produto-modal-titulo");
    const sub = document.getElementById("produto-modal-sub");
    const tax = document.getElementById("produto-modal-taxonomia");
    const wa = document.getElementById("produto-modal-wa");
    const pag = document.getElementById("produto-modal-pagina");
    const fecharBtn = document.getElementById("fechar-modal-produto");
    const posEl = document.getElementById("produto-modal-pos");

    const premium = ehPremium(p);
    const tinta = tintaDe(p);
    produtoAberto = p;

    const listaNav = listaNavegacaoModal();
    const idxNav = listaNav.findIndex((item) => item.id === p.id);
    if (posEl && idxNav !== -1) {
      posEl.textContent = idxNav + 1 + " de " + listaNav.length;
    }

    modal.style.setProperty("--tinta", tinta);
    painel.classList.toggle("produto-modal__painel--premium", premium);
    painel.classList.toggle("produto-modal__painel--largo", Boolean(p.largo));

    img.src = p.imagem || p.imagemCard;
    img.width = p.largura || p.cardLargura || 460;
    img.height = p.altura || p.cardAltura || 460;

    titulo.textContent = p.nome;
    titulo.classList.toggle("nome-produto--premium", premium);
    sub.textContent = subtituloDoProduto(p);

    const especiesOrdenadas = ordenaEspecies(p.especies || [p.especie]).filter(Boolean);
    const blocoEspecies = especiesOrdenadas.length
      ? '<div class="produto-modal__grupo">' +
        '<span class="produto-modal__rotulo">Espécies atendidas</span>' +
        '<ul class="produto-modal__lista">' +
        especiesOrdenadas
          .map(
            (e) =>
              '<li><button type="button" data-modal-filtrar-especie="' +
              esc(e) +
              '" title="Filtrar catálogo por ' +
              esc(ESP_ROTULOS[e] || e) +
              '">' +
              esc(ESP_ROTULOS[e] || e) +
              "</button></li>"
          )
          .join("") +
        "</ul></div>"
      : "";

    const fases = p.segmentos || [];
    const especieDaFase = (f) => {
      const n = normaliza(f);
      if (n.startsWith("bovino")) return "bovinos";
      if (n.startsWith("ave")) return "aves";
      return "";
    };
    const blocoFases = fases.length
      ? '<div class="produto-modal__grupo">' +
        '<span class="produto-modal__rotulo">Fases do ciclo</span>' +
        '<ul class="produto-modal__lista produto-modal__lista--fases">' +
        fases
          .map(
            (f) =>
              '<li><button type="button" data-modal-filtrar-fase="' +
              esc(slugSeg(f)) +
              '" data-modal-filtrar-esp="' +
              esc(especieDaFase(f)) +
              '" title="Filtrar catálogo por ' +
              esc(f) +
              '">' +
              esc(f) +
              "</button></li>"
          )
          .join("") +
        "</ul></div>"
      : "";

    const blocoBeneficio = p.beneficio
      ? '<p class="produto-modal__beneficio">' + esc(p.beneficio) + "</p>"
      : "";

    tax.innerHTML = blocoBeneficio + blocoEspecies + blocoFases;

    const msg =
      "Olá! Gostaria de orientação técnica e informações de compra sobre o produto " +
      p.nome +
      " da Hágil Terapêutica.";
    wa.href = "https://wa.me/" + WA_MATRIZ + "?text=" + encodeURIComponent(msg);
    pag.href = "produto.html?id=" + encodeURIComponent(p.id);

    const linhaCtx =
      p.atendePet && p.atendeGrandes
        ? "todos"
        : p.linhaPrincipal === "pet"
        ? "pet"
        : "grandes";
    window.HAGIL_CONTEXTO_PRODUTO = {
      id: p.id,
      nome: p.nome,
      linhaPrincipal: linhaCtx
    };

    if (!manterFoco) origemProduto = origem || document.activeElement;
    estado.produto = p.id;
    if (!silenciosoNaUrl) atualizaUrl(true);
    else if (manterFoco) atualizaUrl(false);

    if (typeof modal.showModal === "function") {
      if (!modal.open) modal.showModal();
    } else {
      modal.setAttribute("open", "");
    }
    document.body.classList.add("dist-modal-aberto");
    if (!manterFoco && fecharBtn) fecharBtn.focus({ preventScroll: true });
  }

  function fechaModalProduto(atualizarHistorico) {
    if (!modalProduto) return;
    if (atualizarHistorico && estado.produto) {
      estado.produto = "";
      atualizaUrl(false);
    }
    if (typeof modalProduto.close === "function" && modalProduto.open) {
      modalProduto.close();
    } else {
      modalProduto.removeAttribute("open");
      document.body.classList.remove("dist-modal-aberto");
      window.HAGIL_CONTEXTO_PRODUTO = null;
      produtoAberto = null;
      if (origemProduto && document.contains(origemProduto)) {
        origemProduto.focus({ preventScroll: true });
      }
      origemProduto = null;
    }
  }

  function interceptaCliqueCard(e) {
    const link = e.target.closest("a[data-produto-id]");
    if (!link) return;
    if (
      e.defaultPrevented ||
      e.button !== 0 ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey
    ) {
      salvaOrigemCatalogo();
      return;
    }
    e.preventDefault();
    abreModalProduto(link.dataset.produtoId, link, false);
  }

  grid.addEventListener("click", interceptaCliqueCard);
  if (vitrineGrid) vitrineGrid.addEventListener("click", interceptaCliqueCard);

  /* ---------- Filtros ativos removíveis + dropdown de espécies na barra sticky ---------- */

  function sincronizaAtivos() {
    if (!ativosWrap) return;
    const chips = [];
    if (estado.linha === "grandes") chips.push({ chave: "linha", rotulo: "Grandes animais" });
    if (estado.linha === "pet") chips.push({ chave: "linha", rotulo: "Linha Pet" });
    if (estado.especie !== "todos") {
      chips.push({ chave: "especie", rotulo: ESP_ROTULOS[estado.especie] || estado.especie });
    }
    if (estado.segmento) {
      const seg = segmentosDisponiveis().find(([v]) => v === estado.segmento);
      chips.push({ chave: "segmento", rotulo: seg ? seg[1] : estado.segmento });
    }
    if (estado.busca) {
      chips.push({ chave: "busca", rotulo: "Busca: “" + estado.busca + "”" });
    }

    ativosWrap.hidden = chips.length === 0;
    if (!chips.length) {
      ativosWrap.innerHTML = "";
      return;
    }

    const xSvg =
      '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>';
    ativosWrap.innerHTML =
      '<span class="catalogo__ativos-rotulo">Filtros ativos:</span>' +
      chips
        .map(
          (c) =>
            '<button type="button" class="catalogo__ativo-chip" data-remover-filtro="' +
            esc(c.chave) +
            '" aria-label="Remover filtro ' +
            esc(c.rotulo) +
            '">' +
            esc(c.rotulo) +
            xSvg +
            "</button>"
        )
        .join("") +
      '<button type="button" class="link-texto" data-remover-filtro="tudo">Limpar tudo</button>';
  }

  function sincronizaBarraEspecie() {
    if (!barraEspWrap || !barraEspBtn || !barraEspRotulo || !barraEspMenu) return;
    const podeMostrar = recortesFora && estado.linha !== "pet";
    barraEspWrap.hidden = !podeMostrar;
    if (!podeMostrar) {
      barraEspMenu.hidden = true;
      barraEspBtn.setAttribute("aria-expanded", "false");
    }

    const segAtual = estado.segmento
      ? (segmentosDisponiveis().find(([v]) => v === estado.segmento) || [])[1] || ""
      : "";
    const rotulo =
      estado.especie !== "todos"
        ? (ESP_ROTULOS[estado.especie] || estado.especie) + (segAtual ? ", " + segAtual : "")
        : "Espécies";
    barraEspRotulo.textContent = rotulo;
    barraEspBtn.classList.toggle("tem-filtro", estado.especie !== "todos");

    const linhaRef = estado.linha === "pet" ? "todos" : estado.linha;
    const fases = segmentosDisponiveis();
    barraEspMenu.innerHTML =
      '<div class="catalogo-pop__grupo">' +
      '<p class="catalogo-pop__titulo">Espécies de produção</p>' +
      '<div class="catalogo-pop__grade">' +
      '<button type="button" class="catalogo-pop__chip" data-pop-especie="todos" aria-pressed="' +
      (estado.especie === "todos") +
      '">Todas</button>' +
      ESPECIES_PRODUCAO.map(([valor, nome]) => {
        const n = PRODUTOS.filter((p) => atendeLinha(p, linhaRef) && atendeEspecie(p, valor)).length;
        if (!n) return "";
        return (
          '<button type="button" class="catalogo-pop__chip" data-pop-especie="' +
          esc(valor) +
          '" aria-pressed="' +
          (estado.especie === valor) +
          '">' +
          esc(nome) +
          " <span>" +
          n +
          "</span></button>"
        );
      }).join("") +
      "</div></div>" +
      (fases.length
        ? '<div class="catalogo-pop__grupo">' +
          '<p class="catalogo-pop__titulo">Fase do ciclo</p>' +
          '<div class="catalogo-pop__grade">' +
          '<button type="button" class="catalogo-pop__chip" data-pop-fase="" aria-pressed="' +
          (estado.segmento === "") +
          '">Todas</button>' +
          fases
            .map(
              ([v, nome]) =>
                '<button type="button" class="catalogo-pop__chip" data-pop-fase="' +
                esc(v) +
                '" aria-pressed="' +
                (estado.segmento === v) +
                '">' +
                esc(nome) +
                "</button>"
            )
            .join("") +
          "</div></div>"
        : "");
  }

  if (ativosWrap) {
    ativosWrap.addEventListener("click", (e) => {
      const btn = e.target.closest("[data-remover-filtro]");
      if (!btn) return;
      const chave = btn.dataset.removerFiltro;
      if (chave === "tudo") {
        limparFiltros(false);
        return;
      }
      if (chave === "linha") estado.linha = "todos";
      if (chave === "especie") {
        estado.especie = "todos";
        estado.segmento = "";
      }
      if (chave === "segmento") estado.segmento = "";
      if (chave === "busca") {
        estado.busca = "";
        if (campoBusca) campoBusca.value = "";
        if (limparBusca) limparBusca.hidden = true;
      }
      aplica(false);
    });
  }

  if (ordemSelect) {
    ordemSelect.addEventListener("change", () => {
      estado.ordem = ordemSelect.value || "az";
      aplica(true);
    });
  }

  if (barraEspBtn && barraEspMenu) {
    const alternaPopEspecie = (abrir) => {
      const proximo = typeof abrir === "boolean" ? abrir : barraEspMenu.hidden;
      barraEspMenu.hidden = !proximo;
      barraEspBtn.setAttribute("aria-expanded", String(proximo));
    };
    barraEspBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      alternaPopEspecie();
    });
    barraEspMenu.addEventListener("click", (e) => {
      e.stopPropagation();
      const bEsp = e.target.closest("[data-pop-especie]");
      if (bEsp) {
        const val = bEsp.dataset.popEspecie;
        estado.especie = val === estado.especie ? "todos" : val;
        if (estado.linha === "pet") estado.linha = "todos";
        estado.segmento = "";
        aplica(false);
        if (!segmentosDisponiveis().length) alternaPopEspecie(false);
        return;
      }
      const bFase = e.target.closest("[data-pop-fase]");
      if (bFase) {
        estado.segmento = bFase.dataset.popFase;
        aplica(false);
        alternaPopEspecie(false);
      }
    });
    document.addEventListener("click", (e) => {
      if (!barraEspMenu.hidden && !barraEspWrap.contains(e.target)) alternaPopEspecie(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !barraEspMenu.hidden) {
        alternaPopEspecie(false);
        barraEspBtn.focus();
      }
    });
  }

  if (recortesWrap && "IntersectionObserver" in window) {
    const ioRecortes = new IntersectionObserver(
      (entradas) => {
        entradas.forEach((entrada) => {
          recortesFora = !entrada.isIntersecting && entrada.boundingClientRect.bottom < 160;
          sincronizaBarraEspecie();
        });
      },
      { rootMargin: "-132px 0px 0px 0px", threshold: 0 }
    );
    ioRecortes.observe(recortesWrap);
  }

  /* ---------- Ações de filtro ---------- */

  function aplica(preservaUrl) {
    estado.visiveis = POR_PAGINA;
    resultados = filtra();
    sincronizaLinhas();
    sincronizaEspecies();
    sincronizaSegmentos();
    sincronizaAtivos();
    sincronizaBarraEspecie();
    montaVitrine();
    montaGrid(preservaUrl);
  }

  function limparFiltros(focarBusca) {
    estado.linha = "todos";
    estado.especie = "todos";
    estado.segmento = "";
    estado.busca = "";
    if (campoBusca) campoBusca.value = "";
    if (limparBusca) limparBusca.hidden = true;
    aplica(false);
    if (focarBusca && campoBusca) {
      campoBusca.focus({ preventScroll: true });
    }
  }

  if (listaLinhas) {
    listaLinhas.addEventListener("click", (e) => {
      const botao = e.target.closest("[data-linha]");
      if (!botao) return;
      const novaLinha = botao.dataset.linha;
      if (novaLinha === estado.linha && (novaLinha !== "todos" || estado.especie === "todos")) return;
      estado.linha = novaLinha;
      if (novaLinha === "todos" || novaLinha === "pet") {
        estado.especie = "todos";
        estado.segmento = "";
      }
      aplica(false);
    });
  }

  if (listaEspecies) {
    listaEspecies.addEventListener("click", (e) => {
      const botao = e.target.closest("[data-especie]");
      if (!botao) return;
      const clicada = botao.dataset.especie;
      // Clicar na espécie já ativa desfaz a seleção sem perder o foco do botão.
      estado.especie = clicada === estado.especie ? "todos" : clicada;
      if (estado.linha === "pet") estado.linha = "todos";
      estado.segmento = "";
      aplica(false);
    });
  }

  if (listaSegmentos) {
    listaSegmentos.addEventListener("click", (e) => {
      const botao = e.target.closest("[data-fase]");
      if (!botao) return;
      const valor = botao.dataset.fase;
      if (valor === estado.segmento) return;
      estado.segmento = valor;
      aplica(false);
    });
  }

  if (formBusca) {
    formBusca.addEventListener("submit", (e) => {
      e.preventDefault();
      if (!campoBusca) return;
      estado.busca = campoBusca.value.trim();
      if (limparBusca) limparBusca.hidden = !estado.busca;
      aplica(false);
    });
  }

  if (campoBusca) {
    let timer = 0;
    campoBusca.addEventListener("input", () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        estado.busca = campoBusca.value.trim();
        if (limparBusca) limparBusca.hidden = !estado.busca;
        aplica(false);
      }, 150);
    });
  }

  if (limparBusca) {
    limparBusca.addEventListener("click", () => {
      estado.busca = "";
      if (campoBusca) {
        campoBusca.value = "";
        campoBusca.focus({ preventScroll: true });
      }
      limparBusca.hidden = true;
      aplica(false);
    });
  }

  if (limparTudo) {
    limparTudo.addEventListener("click", () => limparFiltros(true));
  }

  if (sentinela && "IntersectionObserver" in window) {
    const io = new IntersectionObserver(
      (entradas) => {
        entradas.forEach((entrada) => {
          if (!entrada.isIntersecting) return;
          if (estado.visiveis >= resultados.length) return;
          estado.visiveis += POR_PAGINA;
          montaGrid(true);
        });
      },
      { rootMargin: "600px 0px" }
    );
    io.observe(sentinela);
  }

  const maisBotao = document.getElementById("catalogo-mais");
  if (maisBotao) {
    maisBotao.addEventListener("click", () => {
      estado.visiveis += POR_PAGINA;
      montaGrid(true);
    });
  }

  window.addEventListener("popstate", () => {
    leUrl();
    aplica(true);
    if (estado.produto) {
      const card = document.querySelector('a[data-produto-id="' + estado.produto + '"]');
      abreModalProduto(estado.produto, card, true);
    } else if (modalProduto && modalProduto.open) {
      fechaModalProduto(false);
    }
  });

  leUrl();
  aplica(true);
  const atalhoGrade = document.getElementById("catalogo-ver-todos");
  if (atalhoGrade && gradeTitulo) {
    atalhoGrade.hidden = false;
    atalhoGrade.addEventListener("click", (e) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault();
      gradeTitulo.focus({ preventScroll: true });
      gradeTitulo.scrollIntoView({ block: "start" });
    });
  }
  if (estado.produto) {
    const card = document.querySelector('a[data-produto-id="' + estado.produto + '"]');
    abreModalProduto(estado.produto, card, true);
  }
})();
