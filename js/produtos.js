/* Hágil Terapêutica — catálogo Campo Vivo (38 produtos únicos · 9 espécies).
   - Vitrine de destaques curados antes da grade (oculta ao filtrar/buscar)
   - Filtros por linha macro (Todos / Grandes animais / Pet), espécie, fase (sem vazamento) e busca
   - Cards encorpados com taxonomia estruturada oficial (sem texto inventado)
   - URL compartilhável e carregamento fluido
*/

(function () {
  "use strict";

  const dados = window.HAGIL_CATALOGO;
  if (!dados) return;

  const PRODUTOS = dados.produtos;
  const POR_PAGINA = 40;

  const DESTAQUES_IDS = [
    "dynamis-mh1000",
    "maximo-baby-h1000",
    "entherikos",
    "reproducao-gold",
    "dhermus"
  ];

  const ESPECIES = [
    ["todos", "Todos"],
    ["bovinos", "Bovinos"],
    ["pet", "Pet"],
    ["caprinos", "Caprinos"],
    ["bubalinos", "Bubalinos"],
    ["equinos", "Equinos"],
    ["ovinos", "Ovinos"],
    ["aves", "Aves"],
    ["suinos", "Suínos"],
    ["peixes", "Peixes"]
  ];

  const ESP_ROTULOS = Object.fromEntries(ESPECIES.slice(1));

  const grid = document.getElementById("catalogo-grid");
  const vitrineSec = document.getElementById("catalogo-vitrine");
  const vitrineGrid = document.getElementById("catalogo-vitrine-grid");
  const listaLinhas = document.getElementById("filtros-linhas");
  const listaEspecies = document.getElementById("filtros-especies");
  const listaSegmentos = document.getElementById("filtros-segmentos");
  const contagem = document.getElementById("filtros-contagem");
  const campoBusca = document.getElementById("catalogo-busca");
  const limparBusca = document.getElementById("catalogo-busca-limpar");
  const vazio = document.getElementById("catalogo-vazio");
  const limparTudo = document.getElementById("catalogo-limpar");
  const sentinela = document.getElementById("catalogo-sentinela");
  const gradeTitulo = document.getElementById("catalogo-grade-titulo");
  const gradeSub = document.getElementById("catalogo-grade-sub");

  if (!grid) return;

  const estado = {
    linha: "todos",
    especie: "todos",
    segmento: "",
    busca: "",
    visiveis: POR_PAGINA
  };
  let resultados = PRODUTOS;

  /* ---------- Utilidades ---------- */

  const esc = (valor) =>
    String(valor == null ? "" : valor).replace(/[&<>"']/g, (ch) => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));

  const normaliza = (texto) =>
    String(texto || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const slugSeg = (texto) => normaliza(texto).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

  const setaSVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  const atendeLinha = (p, linha) => {
    if (linha === "todos") return true;
    if (linha === "pet") return p.atendePet || (p.especies && p.especies.includes("pet"));
    if (linha === "grandes") {
      return p.atendeGrandes || (p.especies && p.especies.some((e) => e !== "pet"));
    }
    return true;
  };

  const atendeEspecie = (p, especie) => {
    if (especie === "todos") return true;
    return (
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
    // Fallback seguro caso segmentosPorEspecie não exista
    const pref = especie === "bovinos" ? "bovino" : especie === "aves" ? "ave" : "";
    if (!pref) return [];
    return (p.segmentos || []).filter((s) => normaliza(s).startsWith(pref));
  };

  /* ---------- Filtragem ---------- */

  function filtra() {
    const termo = normaliza(estado.busca);
    return PRODUTOS.filter((p) => {
      if (!atendeLinha(p, estado.linha)) return false;
      if (!atendeEspecie(p, estado.especie)) return false;
      if (estado.segmento) {
        const fases = fasesDoProdutoNaEspecie(p, estado.especie);
        const segMatch = fases.some((s) => slugSeg(s) === estado.segmento || normaliza(s).includes(normaliza(estado.segmento)));
        if (!segMatch) return false;
      }
      if (termo && p.busca.indexOf(termo) === -1) return false;
      return true;
    });
  }

  // Fases aparecem exclusivamente quando a espécie selecionada possui subfases (Bovinos ou Aves),
  // sem jamais vazar fases de outra espécie.
  function segmentosDisponiveis() {
    if (estado.especie === "todos") return [];
    const vistos = new Map();
    PRODUTOS.forEach((p) => {
      if (!atendeLinha(p, estado.linha)) return;
      if (!atendeEspecie(p, estado.especie)) return;
      const fases = fasesDoProdutoNaEspecie(p, estado.especie);
      fases.forEach((seg) => {
        vistos.set(slugSeg(seg), seg);
      });
    });
    return [...vistos.entries()];
  }

  /* ---------- Render dos filtros ---------- */

  function montaLinhas() {
    if (!listaLinhas) return;
    const totais = {
      todos: PRODUTOS.length,
      grandes: PRODUTOS.filter((p) => atendeLinha(p, "grandes")).length,
      pet: PRODUTOS.filter((p) => atendeLinha(p, "pet")).length
    };
    listaLinhas.querySelectorAll("[data-linha]").forEach((btn) => {
      const val = btn.dataset.linha;
      const ativo = val === estado.linha;
      btn.classList.toggle("ativo", ativo);
      btn.setAttribute("aria-pressed", String(ativo));
      const span = btn.querySelector("span");
      if (span && val in totais) span.textContent = String(totais[val]);
    });
  }

  function montaEspecies() {
    listaEspecies.innerHTML = ESPECIES.map(([valor, rotulo]) => {
      const ativo = valor === estado.especie;
      const n =
        valor === "todos"
          ? PRODUTOS.filter((p) => atendeLinha(p, estado.linha)).length
          : PRODUTOS.filter((p) => atendeLinha(p, estado.linha) && atendeEspecie(p, valor)).length;
      if (valor !== "todos" && n === 0) return "";
      return (
        '<button class="filtro" type="button" data-especie="' + valor + '"' +
        ' data-tema="' + valor + '" aria-pressed="' + ativo + '">' +
        esc(rotulo) + '<span class="filtro__n">' + n + "</span></button>"
      );
    }).join("");
  }

  function montaSegmentos() {
    const itens = segmentosDisponiveis();
    listaSegmentos.hidden = itens.length === 0;
    if (!itens.length) {
      estado.segmento = "";
      listaSegmentos.innerHTML = "";
      return;
    }
    listaSegmentos.innerHTML =
      '<span class="filtros__rotulo">Fase</span>' +
      '<button class="filtro filtro--fino" type="button" data-segmento=""' +
      ' aria-pressed="' + (estado.segmento === "") + '">Todas</button>' +
      itens
        .map(
          ([valor, rotulo]) =>
            '<button class="filtro filtro--fino" type="button" data-segmento="' +
            esc(valor) +
            '" aria-pressed="' +
            (estado.segmento === valor) +
            '">' +
            esc(rotulo) +
            "</button>"
        )
        .join("");
  }

  /* ---------- Vitrine de Destaques ---------- */

  function montaVitrine() {
    if (!vitrineSec || !vitrineGrid) return;
    const mostrar = !temFiltro();
    vitrineSec.hidden = !mostrar;
    if (!mostrar || vitrineGrid.children.length > 0) return;

    const selecionados = DESTAQUES_IDS.map((id) => PRODUTOS.find((p) => p.id === id)).filter(Boolean);
    vitrineGrid.innerHTML = selecionados
      .map((p, idx) => {
        const linhaRotulo = p.linhaPrincipal === "pet" ? "Linha Pet" : "Produção";
        const fasesBov = (p.segmentosPorEspecie && p.segmentosPorEspecie.bovinos) || [];
        const fases = fasesBov.length
          ? fasesBov.slice(0, 2)
          : (p.segmentos && p.segmentos.length)
          ? p.segmentos.slice(0, 2)
          : (p.especies || []).slice(0, 2).map((e) => ESP_ROTULOS[e] || e);
        return (
          '<li class="vitrine-card' + (idx === 0 ? " vitrine-card--lider" : "") + '" data-tema="' + esc(p.especie) + '">' +
          '<a href="produto.html?id=' + encodeURIComponent(p.id) + '">' +
          '<span class="vitrine-card__topo">' +
          '<span class="vitrine-card__selo">' + esc(linhaRotulo) + "</span>" +
          '<span class="vitrine-card__alcance">' + esc(p.categoriaRotulo || "") + "</span>" +
          "</span>" +
          '<span class="vitrine-card__palco' + (p.largo ? " vitrine-card__palco--largo" : "") + '">' +
          '<img src="' + esc(p.imagemCard) + '" alt="Embalagem do ' + esc(p.nome) + '"' +
          ' width="' + (p.cardLargura || 460) + '" height="' + (p.cardAltura || 460) + '" loading="lazy" decoding="async">' +
          "</span>" +
          '<span class="vitrine-card__corpo">' +
          "<strong>" + esc(p.nome) + "</strong>" +
          (fases.length
            ? '<span class="vitrine-card__chips">' + fases.map((f) => "<span>" + esc(f) + "</span>").join("") + "</span>"
            : "") +
          '<span class="vitrine-card__link">Ver produto ' + setaSVG + "</span>" +
          "</span></a></li>"
        );
      })
      .join("");
  }

  /* ---------- Render da grade (cards encorpados com taxonomia oficial) ---------- */

  function chipsDoCard(p) {
    // Se uma espécie com fases está ativa, prioriza mostrar as fases dessa espécie;
    // senão mostra as principais espécies ou fases oficiais.
    const fasesEsp = estado.especie !== "todos" ? fasesDoProdutoNaEspecie(p, estado.especie) : [];
    let lista = [];
    if (fasesEsp.length) {
      lista = fasesEsp;
    } else if (p.especies && p.especies.length > 1) {
      lista = p.especies.map((e) => ESP_ROTULOS[e] || e);
    } else if (p.segmentos && p.segmentos.length) {
      lista = p.segmentos;
    } else if (p.especies && p.especies.length === 1) {
      lista = [ESP_ROTULOS[p.especies[0]] || p.especies[0]];
    }

    if (!lista.length) return "";
    const visiveis = lista.slice(0, 3);
    const resto = lista.length - visiveis.length;
    return (
      '<span class="card-prod__chips">' +
      visiveis.map((item) => "<span>" + esc(item) + "</span>").join("") +
      (resto > 0 ? '<span class="card-prod__chip-mais">+' + resto + "</span>" : "") +
      "</span>"
    );
  }

  function cardHTML(p) {
    const largura = p.cardLargura || 460;
    const altura = p.cardAltura || 460;
    const seloLinha =
      p.linhaPrincipal === "pet"
        ? "Linha Pet"
        : p.especies && p.especies.length > 1
        ? `Multiespécie · ${p.especies.length}`
        : ESP_ROTULOS[p.especie] || "Produção";
    const mostraFamilia =
      p.familia && normaliza(p.familia) !== normaliza(p.nome);

    return (
      '<li class="card-prod" data-tema="' + esc(p.especie) + '">' +
      '<a href="produto.html?id=' + encodeURIComponent(p.id) + '">' +
      '<span class="card-prod__topo">' +
      '<span class="card-prod__selo">' + esc(seloLinha) + "</span>" +
      (mostraFamilia ? '<span class="card-prod__familia">' + esc(p.familia) + "</span>" : "") +
      "</span>" +
      '<span class="card-prod__img' + (p.largo ? " card-prod__img--largo" : "") + '">' +
      '<img src="' + esc(p.imagemCard) + '" alt="Embalagem do ' + esc(p.nome) + '"' +
      ' width="' + largura + '" height="' + altura + '" loading="lazy" decoding="async">' +
      "</span>" +
      '<span class="card-prod__corpo">' +
      "<strong>" + esc(p.nome) + "</strong>" +
      '<span class="card-prod__cats">' + esc(p.categoriaRotulo || "") + "</span>" +
      chipsDoCard(p) +
      '<span class="card-prod__acao">Ver ficha técnica ' + setaSVG + "</span>" +
      "</span></a></li>"
    );
  }

  function montaGrid(preservaScroll) {
    const total = resultados.length;
    const fatia = resultados.slice(0, estado.visiveis);

    grid.innerHTML = fatia.map(cardHTML).join("");
    vazio.hidden = total !== 0;
    grid.hidden = total === 0;

    if (total === 0) {
      vazio.innerHTML =
        "<strong>Nenhum produto encontrado.</strong>" +
        "<span>" + sugestao() + "</span>" +
        '<button class="btn btn--fantasma" type="button" id="catalogo-vazio-limpar">' +
        "Limpar filtros</button>";
      const botao = document.getElementById("catalogo-vazio-limpar");
      if (botao) botao.addEventListener("click", limparFiltros);
    }

    const rotulo = total === 1 ? " produto" : " produtos";
    contagem.textContent =
      total === 0
        ? "Nenhum resultado"
        : estado.visiveis < total
        ? "Mostrando " + fatia.length + " de " + total + rotulo
        : total + rotulo;

    if (gradeTitulo) {
      if (estado.especie !== "todos") {
        gradeTitulo.textContent = "Soluções para " + (ESP_ROTULOS[estado.especie] || estado.especie);
      } else if (estado.linha === "grandes") {
        gradeTitulo.textContent = "Linha Grandes Animais";
      } else if (estado.linha === "pet") {
        gradeTitulo.textContent = "Linha Pet";
      } else {
        gradeTitulo.textContent = "Todos os produtos";
      }
    }
    if (gradeSub) {
      gradeSub.textContent =
        estado.busca
          ? `Resultados para "${estado.busca}"`
          : `${total} ${total === 1 ? "solução única" : "soluções únicas"} · ordem alfabética`;
    }

    if (sentinela) sentinela.hidden = estado.visiveis >= total;
    if (limparTudo) limparTudo.hidden = !temFiltro();
    if (!preservaScroll) atualizaUrl();
  }

  function sugestao() {
    if (estado.busca && estado.especie !== "todos") {
      return "Tente buscar sem o filtro de espécie.";
    }
    if (estado.busca) return "Verifique a grafia ou busque pelo nome do produto, como Dynamis ou Curae.";
    if (estado.segmento) return "Nenhuma solução dessa fase atende à espécie selecionada.";
    return "Ajuste os filtros para ver mais resultados.";
  }

  function temFiltro() {
    return (
      estado.linha !== "todos" ||
      estado.especie !== "todos" ||
      Boolean(estado.segmento) ||
      Boolean(estado.busca)
    );
  }

  /* ---------- URL compartilhável ---------- */

  function atualizaUrl() {
    const params = new URLSearchParams();
    if (estado.linha !== "todos") params.set("linha", estado.linha);
    if (estado.especie !== "todos") params.set("especie", estado.especie);
    if (estado.segmento) params.set("segmento", estado.segmento);
    if (estado.busca) params.set("q", estado.busca);
    const query = params.toString();
    const url = window.location.pathname + (query ? "?" + query : "");
    window.history.replaceState(null, "", url);
  }

  function leUrl() {
    const params = new URLSearchParams(window.location.search);
    const linha = params.get("linha") || "todos";
    estado.linha = ["todos", "grandes", "pet"].includes(linha) ? linha : "todos";
    const especie = params.get("especie") || "todos";
    estado.especie = ESPECIES.some(([v]) => v === especie) ? especie : "todos";
    estado.segmento = params.get("segmento") || "";
    estado.busca = params.get("q") || "";
    if (campoBusca) campoBusca.value = estado.busca;
    if (limparBusca) limparBusca.hidden = !estado.busca;
  }

  /* ---------- Ações ---------- */

  function aplica(preservaScroll) {
    estado.visiveis = POR_PAGINA;
    resultados = filtra();
    montaLinhas();
    montaEspecies();
    montaSegmentos();
    montaVitrine();
    montaGrid(preservaScroll);
  }

  function limparFiltros() {
    estado.linha = "todos";
    estado.especie = "todos";
    estado.segmento = "";
    estado.busca = "";
    if (campoBusca) campoBusca.value = "";
    if (limparBusca) limparBusca.hidden = true;
    aplica();
  }

  if (listaLinhas) {
    listaLinhas.addEventListener("click", (e) => {
      const botao = e.target.closest("[data-linha]");
      if (!botao || botao.dataset.linha === estado.linha) return;
      estado.linha = botao.dataset.linha;
      estado.especie = "todos";
      estado.segmento = "";
      aplica();
    });
  }

  listaEspecies.addEventListener("click", (e) => {
    const botao = e.target.closest("[data-especie]");
    if (!botao || botao.dataset.especie === estado.especie) return;
    estado.especie = botao.dataset.especie;
    estado.segmento = "";
    aplica();
  });

  listaSegmentos.addEventListener("click", (e) => {
    const botao = e.target.closest("[data-segmento]");
    if (!botao) return;
    const valor = botao.dataset.segmento;
    if (valor === estado.segmento) return;
    estado.segmento = valor;
    aplica();
  });

  if (campoBusca) {
    let timer = 0;
    campoBusca.addEventListener("input", () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        estado.busca = campoBusca.value.trim();
        if (limparBusca) limparBusca.hidden = !estado.busca;
        aplica();
      }, 160);
    });
  }

  if (limparBusca) {
    limparBusca.addEventListener("click", () => {
      estado.busca = "";
      campoBusca.value = "";
      limparBusca.hidden = true;
      campoBusca.focus();
      aplica();
    });
  }

  if (limparTudo) limparTudo.addEventListener("click", limparFiltros);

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
  });

  leUrl();
  aplica(true);
})();
