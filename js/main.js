/* Hágil Terapêutica — Comportamentos globais.
   - Header ao rolar e menu mobile
   - Reveals no scroll
   - Sincronização de contagens de espécies (Home x Catálogo)
   - Central Editorial com abas e leitor em modal
   - Mapa interativo de 27 UFs com clusters clicáveis
   - Diretório/Modal global de distribuidores (injetado nas 3 páginas)
   - Dock flutuante discreto de Atendimento Rápido (WhatsApp contextual + Distribuidor)
*/

(function () {
  "use strict";

  const WA_MATRIZ = "5533999709559";

  const escapa = (valor) =>
    String(valor == null ? "" : valor)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#39;");

  const normaliza = (str) =>
    String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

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

  /* ---------- Header: estado ao rolar e tom da seção ----------
     A seção que passa sob a linha do meio do header define o tom dele:
     --header-fundo recebe a cor dela, e data-tema vira "claro" ou
     "escuro" conforme o texto que tem mais contraste sobre essa cor
     (marinho ou branco). Entre folhas sobrepostas vale a de cima, que é
     a última no documento. Contam só as superfícies de seção (nunca um
     card ou painel dentro delas), e uma seção pode fixar o tom com
     data-header-tema="claro|escuro". */
  const header = document.querySelector(".site-header");
  if (header) {
    const superficies = () =>
      document.querySelectorAll("main > section, main > div, main > div > section, body > footer");
    const rgbDe = (cor) => {
      const n = (String(cor).match(/[\d.]+/g) || []).map(Number);
      if (n.length < 3 || (n.length > 3 && n[3] < 0.5)) return null;
      const rgb = n.slice(0, 3);
      return String(cor).startsWith("color(") ? rgb.map((v) => v * 255) : rgb;
    };
    const luminancia = (rgb) => {
      const [r, g, b] = rgb.map((v) => {
        const c = v / 255;
        return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
      });
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const L_MARINHO = luminancia([15, 44, 76]);
    const corDa = (el) => {
      for (let n = el; n && n !== document.body; n = n.parentElement) {
        const rgb = rgbDe(getComputedStyle(n).backgroundColor);
        if (rgb) return rgb;
      }
      return null;
    };
    /* Barra presa logo abaixo do header (data-header-junto): os dois formam
       uma faixa só, no tom dela. Só vale quando os cantos arredondados da
       folha que a contém já passaram sob o header. */
    const junta = document.querySelector("[data-header-junto]");
    const barraPresa = () => {
      if (!junta) return false;
      const r = junta.getBoundingClientRect();
      if (!r.height) return false; // até 920px a barra é display: contents
      const topo = parseFloat(getComputedStyle(junta).top) || 0;
      const folha = junta.parentElement;
      const raio = parseFloat(getComputedStyle(folha).borderTopLeftRadius) || 0;
      return Math.abs(r.top - topo) < 1 && folha.getBoundingClientRect().top <= topo - raio;
    };
    let pedido = false;
    const atualiza = () => {
      pedido = false;
      header.classList.toggle("rolou", window.scrollY > 24);
      const y = header.offsetHeight / 2;
      let alvo = null;
      superficies().forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.top <= y && r.bottom > y) alvo = el;
      });
      const junto = barraPresa();
      header.classList.toggle("junto", junto);
      if (junto) alvo = junta;
      if (!alvo) return;
      const fixo = alvo.closest("[data-header-tema]");
      const rgb = corDa(alvo);
      if (rgb) header.style.setProperty("--header-fundo", `rgb(${rgb.map(Math.round).join(" ")})`);
      if (fixo && fixo !== header) {
        header.dataset.tema = fixo.dataset.headerTema;
      } else if (rgb) {
        const L = luminancia(rgb);
        header.dataset.tema = (L + 0.05) / (L_MARINHO + 0.05) > 1.05 / (L + 0.05) ? "claro" : "escuro";
      }
    };
    const pede = () => {
      if (pedido) return;
      pedido = true;
      requestAnimationFrame(atualiza);
    };
    atualiza();
    window.addEventListener("scroll", pede, { passive: true });
    window.addEventListener("resize", pede);
    window.addEventListener("load", pede);
  }

  /* ---------- Menu mobile em folha cheia ----------
     Abre, trava a rolagem do corpo, leva o foco ao primeiro link e o
     prende entre o botão e os links. Esc e clique em link fecham, e o
     foco volta ao botão. */
  const toggle = document.querySelector(".menu-toggle");
  const nav = document.querySelector(".site-nav");
  if (toggle && nav) {
    const mqMobile = window.matchMedia("(max-width: 1080px)");
    const focaveis = () =>
      Array.from(nav.querySelectorAll("a[href], button:not([disabled])")).filter(
        (el) => el.offsetParent !== null
      );
    const alterna = (abrir) => {
      nav.classList.toggle("aberto", abrir);
      toggle.setAttribute("aria-expanded", String(abrir));
      document.body.classList.toggle("menu-aberto", abrir);
      if (abrir) {
        const dockMenu = document.getElementById("atendimento-dock-menu");
        const dockBtn = document.getElementById("atendimento-dock-btn");
        const dockEl = document.getElementById("atendimento-dock");
        if (dockMenu && !dockMenu.hidden) {
          dockMenu.hidden = true;
          if (dockBtn) dockBtn.setAttribute("aria-expanded", "false");
          if (dockEl) dockEl.classList.remove("aberto");
        }
        const primeiro = focaveis()[0];
        if (primeiro) primeiro.focus({ preventScroll: true });
      }
    };
    toggle.addEventListener("click", () => alterna(!nav.classList.contains("aberto")));
    nav.addEventListener("click", (e) => {
      if (e.target.closest("a, button")) alterna(false);
    });
    document.addEventListener("keydown", (e) => {
      if (!nav.classList.contains("aberto")) return;
      if (e.key === "Escape") {
        alterna(false);
        toggle.focus();
        return;
      }
      if (e.key === "Tab") {
        const itens = [toggle, ...focaveis()];
        const primeiro = itens[0];
        const ultimo = itens[itens.length - 1];
        if (e.shiftKey && document.activeElement === primeiro) {
          e.preventDefault();
          ultimo.focus();
        } else if (!e.shiftKey && document.activeElement === ultimo) {
          e.preventDefault();
          primeiro.focus();
        }
      }
    });
    if (mqMobile.addEventListener) {
      mqMobile.addEventListener("change", (ev) => {
        if (!ev.matches) alterna(false);
      });
    }
  }

  /* As entradas das seções agora são do motor de movimento (js/movimento.js,
     data-mov="abrir"); não há mais data-reveal. */

  const reduzMovimento = () =>
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* Número escrito no HTML conferido contra os dados. Se o HTML estiver
     desatualizado, vale o dado. Roda antes da primeira varredura de
     movimento.js (DOMContentLoaded), então o contador já anima até ele. */
  const confereNumero = (el, n) => {
    if (!el || !isFinite(n)) return;
    if (el.dataset.contar !== undefined) el.dataset.contar = String(n);
    el.textContent = String(n);
  };

  /* ---------- Sincronização das contagens de espécies na Home ---------- */
  const catalogo = window.HAGIL_CATALOGO;
  if (catalogo && Array.isArray(catalogo.produtos)) {
    const especiesUnicas = new Set();
    catalogo.produtos.forEach((p) => (p.especies || [p.especie]).forEach((e) => e && especiesUnicas.add(e)));
    document.querySelectorAll("[data-total-produtos]").forEach((el) => confereNumero(el, catalogo.produtos.length));
    document.querySelectorAll("[data-total-especies]").forEach((el) => confereNumero(el, especiesUnicas.size));

    document.querySelectorAll(".especie[data-especie]").forEach((tile) => {
      const esp = tile.dataset.especie;
      const n = catalogo.produtos.filter(
        (p) => (p.especies && p.especies.includes(esp)) || p.especie === esp
      ).length;
      if (!n) return;
      const numEl = tile.querySelector("[data-especie-num]");
      if (numEl) numEl.textContent = String(n);
      const contEl = tile.querySelector("[data-especie-contagem]");
      if (contEl) {
        const sufixo = contEl.dataset.sufixo || "";
        contEl.textContent = `${n} ${n === 1 ? "produto" : "produtos"}${sufixo}`;
      }
    });
  }

  /* ============================================================
     CENTRAL EDITORIAL (Home: abas + leitor em <dialog> modal)
     ============================================================ */
  const dadosEditorial = window.HAGIL_EDITORIAL;
  const abasEditorial = document.getElementById("editorial-abas");
  const listaEditorial = document.getElementById("editorial-lista");
  const modalEditorial = document.getElementById("modal-editorial");
  const fecharModalEditorial = document.getElementById("fechar-modal-editorial");

  if (dadosEditorial && listaEditorial && modalEditorial) {
    let abaAtiva = "todos";
    let origemEditorial = null;
    const itensEditorial = dadosEditorial.itens || [];
    const capaEl = document.querySelector(".editorial__capa");

    const buscaProdutoPorId = (id) =>
      catalogo && catalogo.produtos
        ? catalogo.produtos.find((p) => p.id === id)
        : null;

    /* Rótulos em frase, sem "A · B": "Informativo nº 82", "Artigo". */
    const TIPOS = { informativo: "Informativo", artigo: "Artigo", noticia: "Notícia", video: "Vídeo" };
    const NOMES_ABA = { todos: "conteúdos", informativo: "informativos", artigo: "artigos", noticia: "notícias", video: "vídeos" };
    const rotuloTipo = (item) => {
      const base = TIPOS[item.tipo] || item.tipoRotulo || "";
      const num = /N[º°o]\s*(\d+)/.exec(item.tipoRotulo || "");
      return num ? `${base} nº ${num[1]}` : base;
    };
    // O número do informativo já está no rótulo; o título não precisa repeti-lo.
    const tituloLimpo = (item) => String(item.titulo || "").replace(/^N[º°o]\s*\d+\s*·\s*/, "");
    const dataHTML = (item) => {
      const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(item.data || "");
      return m ? `<time datetime="${m[3]}-${m[2]}-${m[1]}">${escapa(item.data)}</time>` : "";
    };
    const acaoDe = (item) => {
      if (item.externo) return 'Assistir no YouTube<span class="visually-hidden"> (abre em nova aba)</span>';
      return { informativo: "Ler o informativo", artigo: "Ler o artigo", noticia: "Ler a notícia" }[item.tipo] || "Ler o conteúdo";
    };
    const anuncioEditorial = document.getElementById("editorial-anuncio");

    const renderizaListaEditorial = (anunciar) => {
      const filtrados = itensEditorial.filter((item) => {
        if (abaAtiva === "todos") return !item.destaque;
        return item.tipo === abaAtiva;
      });

      // Em "Todos" a capa é o destaque do acervo; nos filtros, o primeiro item
      // do tipo. A lista nunca repete o item da capa.
      const destaque =
        abaAtiva === "todos"
          ? itensEditorial.find((i) => i.destaque) || itensEditorial[0]
          : filtrados[0] || itensEditorial[0];
      const limite = 6;
      const visiveis = filtrados.filter((item) => item !== destaque).slice(0, limite);

      listaEditorial.innerHTML = visiveis
        .map((item) => {
          if (item.externo) {
            return `<li>
              <a class="editorial__item editorial__item--video" href="${escapa(item.externo)}" target="_blank" rel="noopener">
                <span class="editorial__tipo">${escapa(rotuloTipo(item))}</span>
                <strong class="editorial__titulo">${escapa(tituloLimpo(item))}</strong>
                <span class="editorial__data">No YouTube<span class="visually-hidden"> (abre em nova aba)</span></span>
              </a>
            </li>`;
          }
          return `<li>
            <button type="button" class="editorial__item" data-editorial-id="${escapa(item.id)}">
              <span class="editorial__tipo">${escapa(rotuloTipo(item))}</span>
              <strong class="editorial__titulo">${escapa(tituloLimpo(item))}</strong>
              <span class="editorial__data">${dataHTML(item)}</span>
            </button>
          </li>`;
        })
        .join("");

      if (capaEl) {
        if (destaque) {
          capaEl.dataset.editorialId = destaque.id;
          capaEl.dataset.editorialExterno = destaque.externo || "";
          const img = capaEl.querySelector("img");
          if (img && destaque.imagem) {
            img.src = destaque.imagem;
            img.alt = ""; // o nome do botão já é o título; a foto é ambiente
          }
          const textoBox = capaEl.querySelector(".editorial__capa-texto");
          if (textoBox) {
            const data = dataHTML(destaque);
            textoBox.innerHTML =
              `<span class="editorial__meta">${escapa(rotuloTipo(destaque))}${data ? ", " + data : ""}</span>` +
              `<strong class="editorial__capa-titulo">${escapa(destaque.tituloCurto || tituloLimpo(destaque))}</strong>` +
              `<span class="editorial__resumo">${escapa(destaque.resumo)}</span>` +
              `<span class="editorial__acao">${acaoDe(destaque)}</span>`;
          }
        }
      }

      if (anunciar && anuncioEditorial) {
        const total = visiveis.length + (destaque ? 1 : 0);
        anuncioEditorial.textContent = `Mostrando ${total} ${NOMES_ABA[abaAtiva] || "conteúdos"}.`;
      }
    };

    const abreEditorial = (id, origem) => {
      const item = itensEditorial.find((i) => i.id === id);
      if (!item) return;
      if (item.externo) {
        window.open(item.externo, "_blank", "noopener");
        return;
      }

      const metaEl = document.getElementById("editorial-modal-meta");
      const tituloEl = document.getElementById("editorial-modal-titulo");
      const autorEl = document.getElementById("editorial-modal-autor");
      const corpoEl = document.getElementById("editorial-modal-corpo");

      if (metaEl) metaEl.innerHTML = `${escapa(rotuloTipo(item))}${dataHTML(item) ? ", " + dataHTML(item) : ""}`;
      if (tituloEl) tituloEl.textContent = item.titulo;
      if (autorEl) autorEl.textContent = item.autor || "Hágil Terapêutica";

      const relacionados = (item.produtosRelacionados || [])
        .map(buscaProdutoPorId)
        .filter(Boolean);

      const blocoProdutos = relacionados.length
        ? `<div class="editorial-modal__produtos">
            <h3>Produtos Hágil relacionados</h3>
            <div class="editorial-modal__produtos-grid">
              ${relacionados
                .map(
                  (p) => `<a class="editorial-prod-chip" href="produto.html?id=${encodeURIComponent(p.id)}">
                    <img src="${escapa(p.imagemCard)}" alt="" width="64" height="84" loading="lazy">
                    <span><strong>${escapa(p.nome)}</strong><small>${escapa(p.categoriaRotulo || "")}</small></span>
                  </a>`
                )
                .join("")}
            </div>
          </div>`
        : "";

      const nota = item.notaAcervo
        ? `<p class="editorial-modal__nota">${escapa(item.notaAcervo)}</p>`
        : "";

      if (corpoEl) {
        // Duas colunas no desktop (css/home.css): leitura (texto e nota do
        // acervo) e lateral parada (produtos e botões). No celular os dois
        // blocos só empilham, como antes.
        corpoEl.innerHTML =
          `<div class="editorial-modal__leitura">` +
          `<div class="editorial-modal__texto">` +
          (item.paragrafos || [item.resumo])
            .map((par) => `<p>${escapa(par)}</p>`)
            .join("") +
          `</div>` +
          nota +
          `</div>` +
          `<div class="editorial-modal__lateral">` +
          blocoProdutos +
          `<div class="editorial-modal__rodape">
            <button type="button" class="btn btn--primario btn--pequeno" data-editorial-ir-dist>Consultar distribuidor da sua região</button>
            <a class="btn btn--fantasma btn--pequeno" href="produtos.html">Explorar catálogo completo</a>
          </div>` +
          `</div>`;

        const btnDist = corpoEl.querySelector("[data-editorial-ir-dist]");
        if (btnDist) {
          btnDist.addEventListener("click", () => {
            fechaEditorial();
            if (typeof window.HAGIL_ABRIR_DISTRIBUIDORES === "function") {
              window.HAGIL_ABRIR_DISTRIBUIDORES({ origem: capaEl });
            }
          });
        }
      }

      origemEditorial = origem || document.activeElement;
      if (typeof modalEditorial.showModal === "function") modalEditorial.showModal();
      else modalEditorial.setAttribute("open", "");
      document.body.classList.add("dist-modal-aberto");
      if (fecharModalEditorial) fecharModalEditorial.focus();
    };

    const fechaEditorial = () => {
      if (typeof modalEditorial.close === "function" && modalEditorial.open) modalEditorial.close();
      else {
        modalEditorial.removeAttribute("open");
        document.body.classList.remove("dist-modal-aberto");
        if (origemEditorial && document.contains(origemEditorial)) origemEditorial.focus();
      }
    };

    if (abasEditorial) {
      abasEditorial.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-editorial-tipo]");
        if (!btn) return;
        abaAtiva = btn.dataset.editorialTipo;
        // Botões de filtro (aria-pressed): o foco fica no botão clicado.
        abasEditorial.querySelectorAll("[data-editorial-tipo]").forEach((b) => {
          b.setAttribute("aria-pressed", String(b === btn));
        });
        renderizaListaEditorial(true);
      });
    }

    document.getElementById("editorial-painel")?.addEventListener("click", (e) => {
      const gatilho = e.target.closest("[data-editorial-id]");
      if (!gatilho) return;
      if (gatilho.dataset.editorialExterno) {
        window.open(gatilho.dataset.editorialExterno, "_blank", "noopener");
        return;
      }
      abreEditorial(gatilho.dataset.editorialId, gatilho);
    });

    if (fecharModalEditorial) fecharModalEditorial.addEventListener("click", fechaEditorial);
    modalEditorial.addEventListener("cancel", (e) => {
      e.preventDefault();
      fechaEditorial();
    });
    modalEditorial.addEventListener("close", () => {
      document.body.classList.remove("dist-modal-aberto");
      if (origemEditorial && document.contains(origemEditorial)) origemEditorial.focus();
      origemEditorial = null;
    });
    modalEditorial.addEventListener("click", (e) => {
      if (e.target !== modalEditorial) return;
      const caixa = modalEditorial.getBoundingClientRect();
      if (e.clientX < caixa.left || e.clientX > caixa.right || e.clientY < caixa.top || e.clientY > caixa.bottom) {
        fechaEditorial();
      }
    });

    renderizaListaEditorial();
  }

  /* ============================================================
     DIRETÓRIO GLOBAL DE DISTRIBUIDORES + MAPA INTERATIVO 27 UFs
     Funciona em index.html, produtos.html e produto.html
     ============================================================ */
  const dadosDist = window.HAGIL_DISTRIBUIDORES;

  const dataSnapshotDist = (() => {
    const raw = dadosDist?.snapshot?.data;
    if (typeof raw !== "string") return "";
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(raw.trim());
    return m ? `${m[3]}/${m[2]}/${m[1]}` : raw;
  })();

  const notaSnapshotDist = dataSnapshotDist
    ? `Dados oficiais capturados em ${dataSnapshotDist}. Confirme disponibilidade e área de atendimento antes da compra.`
    : "Confirme disponibilidade e área de atendimento antes da compra.";

  function garanteModalDistribuidores() {
    let modal = document.getElementById("modal-distribuidores");
    if (modal) {
      const nota = modal.querySelector("#dist-modal-nota");
      if (nota) nota.textContent = notaSnapshotDist;
      return modal;
    }

    const tpl = document.createElement("div");
    tpl.innerHTML = `<dialog class="dist-modal" id="modal-distribuidores" aria-labelledby="dist-modal-titulo" aria-describedby="dist-modal-nota">
      <div class="dist-modal__painel">
        <header class="dist-modal__cabecalho">
          <div>
            <p class="eyebrow"><span class="gota" aria-hidden="true"></span>Diretório por região</p>
            <h2 id="dist-modal-titulo">Distribuidores Hágil</h2>
            <p id="dist-contagem" aria-live="polite">Carregando distribuidores.</p>
          </div>
          <button class="dist-modal__fechar" type="button" id="fechar-modal-distribuidores" aria-label="Fechar diretório de distribuidores">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M5 5l14 14M19 5 5 19"/></svg>
            <span>Fechar</span>
          </button>
        </header>
        <div class="dist-modal__busca-wrap">
          <div class="dist-modal__segmentos" role="group" aria-label="Filtrar linha no diretório" id="dist-modal-segmentos">
            <button type="button" class="dist-modal__seg ativo" data-modal-segmento="todos" aria-pressed="true">Todos</button>
            <button type="button" class="dist-modal__seg" data-modal-segmento="grandes" aria-pressed="false">Grandes animais</button>
            <button type="button" class="dist-modal__seg" data-modal-segmento="pet" aria-pressed="false">Pet</button>
          </div>
          <div class="dist-modal__busca">
            <svg class="dist-modal__busca-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <circle cx="11" cy="11" r="8"></circle>
              <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
            </svg>
            <input type="search" id="dist-busca-input" class="dist-modal__busca-input" placeholder="Buscar por distribuidor, cidade, estado (UF) ou telefone..." aria-label="Buscar distribuidor" autocomplete="off" spellcheck="false">
            <button type="button" id="dist-busca-limpar" class="dist-modal__busca-limpar" aria-label="Limpar busca" hidden>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M18 6L6 18M6 6l12 12"></path>
              </svg>
            </button>
          </div>
          <div class="dist-modal__ufs" id="dist-modal-ufs" role="group" aria-label="Filtrar por estado (UF)"></div>
        </div>
        <div class="dist-modal__corpo">
          <p class="dist-modal__nota" id="dist-modal-nota">${escapa(notaSnapshotDist)}</p>
          <div class="dist__lista" id="dist-lista"></div>
          <p class="dist__vazio" id="dist-vazio" hidden>Nenhum distribuidor encontrado para este filtro.</p>
        </div>
      </div>
    </dialog>`;
    modal = tpl.firstElementChild;
    document.body.appendChild(modal);
    return modal;
  }

  if (dadosDist && Array.isArray(dadosDist.items)) {
    const modalDist = garanteModalDistribuidores();
    const listaDist = document.getElementById("dist-lista");
    const contagemDist = document.getElementById("dist-contagem");
    const vazioDist = document.getElementById("dist-vazio");
    const fecharModalDist = document.getElementById("fechar-modal-distribuidores");
    const distBuscaInput = document.getElementById("dist-busca-input");
    const distBuscaLimpar = document.getElementById("dist-busca-limpar");
    const distModalUfs = document.getElementById("dist-modal-ufs");
    const distModalSegs = document.getElementById("dist-modal-segmentos");
    const abrirModalDist = document.getElementById("abrir-modal-distribuidores");
    const svgMapa = document.getElementById("mapa-brasil");
    const tooltipMapa = document.getElementById("mapa-tooltip");

    // No desktop a busca fica na coluna de filtros (css/nucleo.css), estreita
    // para o texto de ajuda inteiro: lá ele vai mais curto, com as mesmas
    // quatro chaves de busca. No celular e no tablet fica o texto de sempre.
    if (distBuscaInput && window.matchMedia) {
      const ajudaLonga = distBuscaInput.placeholder;
      const telaLarga = window.matchMedia("(min-width: 921px)");
      const ajustaAjuda = () => {
        distBuscaInput.placeholder = telaLarga.matches ? "Nome, cidade, UF ou telefone" : ajudaLonga;
      };
      ajustaAjuda();
      telaLarga.addEventListener("change", ajustaAjuda);
    }

    const ordemRegioes = ["Norte", "Nordeste", "Centro-Oeste", "Sudeste", "Sul"];
    const estadosPorUf = Object.fromEntries(
      (dadosDist.estados || []).map((e) => [e.uf, e])
    );

    let segmentoAtivo = "todos";
    let ufAtiva = "";
    let termoBusca = "";
    let selecionado = "";
    let origemModal = null;

    const contatosHTML = (item) => {
      const links = [];
      if (item.telefone) {
        const numero = item.telefone.split("/")[0].replace(/\D/g, "");
        links.push(`<a href="tel:+55${numero}">${escapa(item.telefone)}</a>`);
        const cel = extraiCelularBR(item.telefone);
        if (cel) {
          links.push(
            `<a class="dist-card__wa" href="https://wa.me/${cel}" target="_blank" rel="noopener">WhatsApp<span class="visually-hidden"> (abre em nova aba)</span></a>`
          );
        }
      }
      if (item.email) {
        links.push(`<a href="mailto:${escapa(item.email)}">${escapa(item.email)}</a>`);
      }
      if (item.href) {
        links.push(
          `<a href="${escapa(item.href)}" target="_blank" rel="noopener">Ficha oficial<span class="visually-hidden"> (abre em nova aba)</span></a>`
        );
      }
      return links.join("");
    };

    const baseSegmento = () =>
      segmentoAtivo === "todos"
        ? dadosDist.items
        : dadosDist.items.filter((item) => item.segmento === segmentoAtivo);

    const itensAtivos = () => {
      let base = baseSegmento();
      if (ufAtiva) {
        base = base.filter(
          (item) => item.uf === ufAtiva || (item.ufs && item.ufs.includes(ufAtiva))
        );
      }
      if (termoBusca) {
        const termo = normaliza(termoBusca);
        const termoDigitos = termoBusca.replace(/\D/g, "");
        base = base.filter((item) => {
          const nome = normaliza(item.nome);
          const cidade = normaliza(item.cidade);
          const uf = normaliza(item.uf);
          const estadoNome = normaliza(estadosPorUf[item.uf]?.nome || "");
          const regiao = normaliza(item.regiao);
          const ufs = normaliza((item.ufs || []).join(" "));
          const email = normaliza(item.email);
          const tel = String(item.telefone || "").replace(/\D/g, "");

          return (
            nome.includes(termo) ||
            cidade.includes(termo) ||
            uf.includes(termo) ||
            estadoNome.includes(termo) ||
            regiao.includes(termo) ||
            ufs.includes(termo) ||
            email.includes(termo) ||
            (termoDigitos.length >= 2 && tel.includes(termoDigitos))
          );
        });
      }
      return base;
    };

    const sincronizaBotoesSegmento = () => {
      document.querySelectorAll("[data-segmento]").forEach((btn) => {
        const ativo = btn.dataset.segmento === segmentoAtivo;
        btn.setAttribute("aria-pressed", String(ativo));
        btn.classList.toggle("ativo", ativo);
      });
      if (distModalSegs) {
        distModalSegs.querySelectorAll("[data-modal-segmento]").forEach((btn) => {
          const ativo = btn.dataset.modalSegmento === segmentoAtivo;
          btn.setAttribute("aria-pressed", String(ativo));
          btn.classList.toggle("ativo", ativo);
        });
      }
    };

    const renderizaChipsUfModal = () => {
      if (!distModalUfs) return;
      const contagemUf = {};
      baseSegmento().forEach((item) => {
        contagemUf[item.uf] = (contagemUf[item.uf] || 0) + 1;
      });
      const ufsOrdenadas = Object.keys(contagemUf).sort();
      distModalUfs.innerHTML =
        `<button type="button" class="dist-uf-chip${ufAtiva === "" ? " ativo" : ""}" data-modal-uf="" aria-pressed="${ufAtiva === ""}">Todas as UFs</button>` +
        ufsOrdenadas
          .map(
            (uf) =>
              `<button type="button" class="dist-uf-chip${ufAtiva === uf ? " ativo" : ""}" data-modal-uf="${uf}" aria-pressed="${ufAtiva === uf}">${uf}<span>${contagemUf[uf]}</span></button>`
          )
          .join("");
    };

    const destaca = (id, rolar) => {
      selecionado = id;
      document.querySelectorAll(".dist-card").forEach((el) => {
        el.classList.toggle("selecionado", el.dataset.id === id);
      });
      const ficha = document.getElementById("dist-" + id);
      if (ficha && rolar) {
        ficha.scrollIntoView({ behavior: reduzMovimento() ? "auto" : "smooth", block: "center" });
        const titulo = ficha.querySelector("h5");
        if (titulo) {
          titulo.tabIndex = -1;
          titulo.focus({ preventScroll: true });
        }
      }
    };

    const renderizaLista = (itens) => {
      if (!listaDist || !contagemDist) return;
      listaDist.innerHTML = ordemRegioes
        .map((regiao) => {
          const regionais = itens.filter((item) => item.regiao === regiao);
          if (!regionais.length) return "";
          const fichas = regionais
            .map((item) => {
              const cobertura =
                item.segmento === "grandes" && item.cobertura > 1
                  ? `, cobertura cadastrada em ${item.cobertura} municípios${
                      item.ufs?.length ? ` (${item.ufs.join(", ")})` : ""
                    }`
                  : "";
              return `<article class="dist-card${selecionado === item.id ? " selecionado" : ""}" id="dist-${escapa(item.id)}" data-id="${escapa(item.id)}">
                <span class="dist-card__segmento dist-card__segmento--${escapa(item.segmento)}">${item.segmento === "pet" ? "Linha Pet" : "Grandes animais"}</span>
                <h5>${escapa(item.nome)}</h5>
                <p class="dist-card__local">${escapa(item.cidade)}/${escapa(item.uf)}${escapa(cobertura)}</p>
                <div class="dist-card__contatos">${contatosHTML(item)}</div>
              </article>`;
            })
            .join("");
          return `<section class="dist-regiao" aria-labelledby="regiao-${regiao.toLowerCase().replace(/[^a-z]/g, "-")}">
            <h4 id="regiao-${regiao.toLowerCase().replace(/[^a-z]/g, "-")}">${regiao} (${regionais.length})</h4>
            <div class="dist-regiao__grid">${fichas}</div>
          </section>`;
        })
        .join("");

      if (vazioDist) {
        vazioDist.hidden = itens.length > 0;
        if (itens.length === 0) {
          vazioDist.textContent = termoBusca
            ? `Nenhum distribuidor encontrado para "${termoBusca}".`
            : "Nenhum distribuidor encontrado para este filtro.";
        }
      }

      const detalhes = [];
      if (ufAtiva) detalhes.push(`UF: ${ufAtiva}`);
      if (termoBusca) detalhes.push(`busca "${termoBusca}"`);
      const sufixo = detalhes.length ? ` (${detalhes.join(", ")})` : "";
      contagemDist.textContent = `${itens.length} ${
        itens.length === 1 ? "distribuidor encontrado" : "distribuidores encontrados"
      }${sufixo}`;

      listaDist.querySelectorAll(".dist-card").forEach((ficha) => {
        ficha.addEventListener("click", () => destaca(ficha.dataset.id, false));
      });
    };

    /* ---------- Mapa SVG com 27 UFs e Clusters Clicáveis (Home) ---------- */
    const renderizaMapa = (itens) => {
      if (!svgMapa) return;
      const ns = "http://www.w3.org/2000/svg";
      svgMapa
        .querySelectorAll(".brasil-base, .uf-camada, .clusters-camada, .dist-marker")
        .forEach((el) => el.remove());

      const porUf = itens.reduce((acc, item) => {
        (acc[item.uf] ||= []).push(item);
        return acc;
      }, {});

      const mostraTooltip = (uf, nome, totalUf, x, y) => {
        if (!tooltipMapa) return;
        tooltipMapa.innerHTML =
          `<strong>${escapa(nome)} (${escapa(uf)})</strong>` +
          `<span>${
            totalUf
              ? `${totalUf} ${totalUf === 1 ? "distribuidor" : "distribuidores"}. Clique para ver a lista.`
              : "Sem distribuidor próprio. Clique para ver os da região."
          }</span>`;
        tooltipMapa.hidden = false;
        const pctX = Math.max(14, Math.min(86, (x / 448) * 100));
        const pctY = Math.max(10, Math.min(84, (y / 416) * 100));
        tooltipMapa.style.left = pctX + "%";
        tooltipMapa.style.top = pctY + "%";
      };

      const escondeTooltip = () => {
        if (tooltipMapa) tooltipMapa.hidden = true;
      };

      // Camada dos 27 estados com divisas reais do IBGE
      if (Array.isArray(dadosDist.estados) && dadosDist.estados.length) {
        const gEstados = document.createElementNS(ns, "g");
        gEstados.setAttribute("class", "uf-camada");

        // Os estados entram de norte a sul (movimento.js abre .rede__mapa).
        const ordemEntrada = (est) => Math.round((est.cy / 416) * 18);

        dadosDist.estados.forEach((est) => {
          const grupo = porUf[est.uf] || [];
          const path = document.createElementNS(ns, "path");
          path.setAttribute("d", est.d);
          path.setAttribute("data-uf", est.uf);
          path.style.setProperty("--i", String(ordemEntrada(est)));
          path.setAttribute(
            "class",
            "uf-path" + (grupo.length ? " uf-path--ativa" : " uf-path--vazia")
          );
          path.setAttribute("aria-hidden", "true");

          const aoEntrar = () => mostraTooltip(est.uf, est.nome, grupo.length, est.cx, est.cy);
          path.addEventListener("mouseenter", aoEntrar);
          path.addEventListener("mouseleave", escondeTooltip);
          path.addEventListener("click", () => {
            abreDiretorio({ uf: grupo.length ? est.uf : "", busca: grupo.length ? "" : est.regiao, origem: abrirModalDist || svgMapa });
          });
          gEstados.appendChild(path);
        });
        svgMapa.appendChild(gEstados);

        // Camada de clusters por UF com contagem e cor por segmento predominante
        const gClusters = document.createElementNS(ns, "g");
        gClusters.setAttribute("class", "clusters-camada");

        dadosDist.estados.forEach((est) => {
          const grupo = porUf[est.uf];
          if (!grupo || !grupo.length) return;
          const n = grupo.length;
          const soPet = grupo.every((i) => i.segmento === "pet");
          const raio = n >= 10 ? 11.5 : n >= 5 ? 10 : n >= 2 ? 8.8 : 7.2;

          const link = document.createElementNS(ns, "a");
          link.setAttribute("href", "#dist-uf-" + est.uf);
          link.setAttribute(
            "class",
            "uf-cluster" + (soPet ? " uf-cluster--pet" : " uf-cluster--grandes")
          );
          link.setAttribute("data-uf", est.uf);
          link.style.setProperty("--i", String(ordemEntrada(est)));
          link.setAttribute(
            "aria-label",
            `${est.nome} (${est.uf}): ${n} ${n === 1 ? "distribuidor" : "distribuidores"}`
          );

          const alvo = document.createElementNS(ns, "circle");
          alvo.setAttribute("class", "dist-marker__alvo");
          alvo.setAttribute("cx", est.cx);
          alvo.setAttribute("cy", est.cy);
          alvo.setAttribute("r", 33);

          const halo = document.createElementNS(ns, "circle");
          halo.setAttribute("class", "uf-cluster__halo");
          halo.setAttribute("cx", est.cx);
          halo.setAttribute("cy", est.cy);
          halo.setAttribute("r", raio + 3.2);

          const circ = document.createElementNS(ns, "circle");
          circ.setAttribute("class", "uf-cluster__circ");
          circ.setAttribute("cx", est.cx);
          circ.setAttribute("cy", est.cy);
          circ.setAttribute("r", raio);

          const txt = document.createElementNS(ns, "text");
          txt.setAttribute("class", "uf-cluster__num");
          txt.setAttribute("x", est.cx);
          txt.setAttribute("y", est.cy + 0.5);
          txt.setAttribute("text-anchor", "middle");
          txt.setAttribute("dominant-baseline", "central");
          txt.textContent = String(n);

          link.append(alvo, halo, circ, txt);
          const aoEntrar = () => mostraTooltip(est.uf, est.nome, n, est.cx, est.cy);
          link.addEventListener("mouseenter", aoEntrar);
          link.addEventListener("focus", aoEntrar);
          link.addEventListener("mouseleave", escondeTooltip);
          link.addEventListener("blur", escondeTooltip);
          link.addEventListener("click", (ev) => {
            ev.preventDefault();
            abreDiretorio({ uf: est.uf, origem: link });
          });

          gClusters.appendChild(link);
        });
        svgMapa.appendChild(gClusters);
      } else {
        const brasil = document.createElementNS(ns, "path");
        brasil.setAttribute("class", "brasil-base");
        brasil.setAttribute("d", dadosDist.brasilPath);
        svgMapa.appendChild(brasil);
      }
    };

    const abreDiretorio = (opcoes) => {
      const cfg = typeof opcoes === "string" ? { id: opcoes } : opcoes || {};
      if (cfg.segmento && ["todos", "grandes", "pet"].includes(cfg.segmento)) {
        segmentoAtivo = cfg.segmento;
      }
      ufAtiva = cfg.uf || "";
      termoBusca = cfg.busca || "";
      if (distBuscaInput) distBuscaInput.value = termoBusca;
      if (distBuscaLimpar) distBuscaLimpar.hidden = !termoBusca;

      sincronizaBotoesSegmento();
      renderizaChipsUfModal();
      const itens = itensAtivos();
      selecionado = cfg.id && itens.some((item) => item.id === cfg.id) ? cfg.id : "";
      renderizaLista(itens);

      origemModal = cfg.origem || document.activeElement;
      if (typeof modalDist.showModal === "function") {
        if (!modalDist.open) modalDist.showModal();
      } else {
        modalDist.setAttribute("open", "");
      }
      document.body.classList.add("dist-modal-aberto");
      window.requestAnimationFrame(() => {
        if (selecionado) destaca(selecionado, true);
        else if (distBuscaInput) distBuscaInput.focus();
        else if (fecharModalDist) fecharModalDist.focus();
      });
    };

    const fechaDiretorio = () => {
      if (typeof modalDist.close === "function" && modalDist.open) modalDist.close();
      else {
        modalDist.removeAttribute("open");
        document.body.classList.remove("dist-modal-aberto");
        if (origemModal && document.contains(origemModal)) origemModal.focus();
      }
    };

    const atualizaMapa = () => {
      renderizaMapa(baseSegmento());
    };

    // Expõe API global para produtos.html, produto.html e dock flutuante
    window.HAGIL_ABRIR_DISTRIBUIDORES = abreDiretorio;

    if (distBuscaInput) {
      distBuscaInput.addEventListener("input", (e) => {
        termoBusca = e.target.value;
        if (distBuscaLimpar) distBuscaLimpar.hidden = !termoBusca;
        renderizaLista(itensAtivos());
      });
      if (distBuscaLimpar) {
        distBuscaLimpar.addEventListener("click", () => {
          distBuscaInput.value = "";
          termoBusca = "";
          distBuscaLimpar.hidden = true;
          distBuscaInput.focus();
          renderizaLista(itensAtivos());
        });
      }
    }

    if (distModalSegs) {
      distModalSegs.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-modal-segmento]");
        if (!btn) return;
        segmentoAtivo = btn.dataset.modalSegmento;
        ufAtiva = "";
        sincronizaBotoesSegmento();
        renderizaChipsUfModal();
        atualizaMapa();
        renderizaLista(itensAtivos());
      });
    }

    if (distModalUfs) {
      distModalUfs.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-modal-uf]");
        if (!btn) return;
        ufAtiva = btn.dataset.modalUf;
        renderizaChipsUfModal();
        renderizaLista(itensAtivos());
      });
    }

    document.querySelectorAll("[data-segmento]").forEach((botao) => {
      botao.addEventListener("click", () => {
        segmentoAtivo = botao.dataset.segmento;
        ufAtiva = "";
        selecionado = "";
        sincronizaBotoesSegmento();
        atualizaMapa();
        if (modalDist.open || modalDist.hasAttribute("open")) {
          renderizaChipsUfModal();
          renderizaLista(itensAtivos());
        }
      });
    });

    if (abrirModalDist) {
      abrirModalDist.addEventListener("click", () => abreDiretorio({ origem: abrirModalDist }));
    }

    document.addEventListener("click", (e) => {
      const gatilho = e.target.closest("[data-abrir-distribuidores]");
      if (!gatilho) return;
      e.preventDefault();
      abreDiretorio({
        segmento: gatilho.dataset.distSegmento || undefined,
        uf: gatilho.dataset.distUf || "",
        busca: gatilho.dataset.distBusca || "",
        origem: gatilho
      });
    });

    if (fecharModalDist) fecharModalDist.addEventListener("click", fechaDiretorio);
    modalDist.addEventListener("cancel", (evento) => {
      evento.preventDefault();
      fechaDiretorio();
    });
    modalDist.addEventListener("close", () => {
      document.body.classList.remove("dist-modal-aberto");
      if (origemModal && document.contains(origemModal)) origemModal.focus();
      origemModal = null;
    });
    modalDist.addEventListener("click", (evento) => {
      if (evento.target !== modalDist) return;
      const caixa = modalDist.getBoundingClientRect();
      const fora =
        evento.clientX < caixa.left ||
        evento.clientX > caixa.right ||
        evento.clientY < caixa.top ||
        evento.clientY > caixa.bottom;
      if (fora) fechaDiretorio();
    });

    atualizaMapa();

    /* ---------- Rede e suporte: números e busca por estado ---------- */
    const totalPorSegmento = {
      todos: dadosDist.items.length,
      grandes: dadosDist.items.filter((i) => i.segmento === "grandes").length,
      pet: dadosDist.items.filter((i) => i.segmento === "pet").length
    };
    document.querySelectorAll("[data-rede-total]").forEach((el) => confereNumero(el, totalPorSegmento.todos));
    document.querySelectorAll("[data-rede-n]").forEach((el) => confereNumero(el, totalPorSegmento[el.dataset.redeN]));

    const formUf = document.querySelector("[data-rede-uf]");
    const seletorUf = formUf && formUf.querySelector("select");
    if (formUf && seletorUf && Array.isArray(dadosDist.estados)) {
      const sedesPorUf = dadosDist.items.reduce((acc, item) => {
        acc[item.uf] = (acc[item.uf] || 0) + 1;
        return acc;
      }, {});
      ordemRegioes.forEach((regiao) => {
        const grupo = document.createElement("optgroup");
        grupo.label = regiao;
        dadosDist.estados
          .filter((est) => est.regiao === regiao)
          .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"))
          .forEach((est) => {
            const n = sedesPorUf[est.uf] || 0;
            const rotulo = n
              ? `${est.nome}, ${n} ${n === 1 ? "distribuidor" : "distribuidores"}`
              : `${est.nome}, sem distribuidor próprio`;
            grupo.appendChild(new Option(rotulo, est.uf));
          });
        seletorUf.appendChild(grupo);
      });

      formUf.addEventListener("submit", (e) => {
        e.preventDefault();
        const uf = seletorUf.value;
        if (!uf) return;
        const origem = formUf.querySelector("button") || seletorUf;
        // Estado sem sede: abre a lista da região, como o clique no mapa.
        if (sedesPorUf[uf]) abreDiretorio({ uf, origem });
        else abreDiretorio({ busca: estadosPorUf[uf] ? estadosPorUf[uf].regiao : "", origem });
      });
    }
  }

  /* ============================================================
     DOCK FLUTUANTE DISCRETO DE ATENDIMENTO RÁPIDO (global)
     Botão compacto Campo Vivo -> mini-menu com WhatsApp contextual
     e atalho para o diretório de distribuidores na UF.
     ============================================================ */
  function montaDockAtendimento() {
    if (document.getElementById("atendimento-dock")) return;

    const contextoAtual = () => {
      const ctx = window.HAGIL_CONTEXTO_PRODUTO;
      if (ctx && ctx.nome) {
        return {
          mensagem: `Olá! Gostaria de orientação técnica e informações de compra sobre o produto ${ctx.nome} da Hágil Terapêutica.`,
          segmento: ctx.linhaPrincipal || "grandes",
          subtitulo: `Sobre ${ctx.nome}`
        };
      }
      return {
        mensagem:
          "Olá! Vim pelo site da Hágil Terapêutica e gostaria de atendimento técnico/comercial.",
        segmento: "todos",
        subtitulo: "Atendimento técnico e comercial"
      };
    };

    const totalPontos = Array.isArray(dadosDist?.items) ? dadosDist.items.length : 72;
    const totalRegioes = Array.isArray(dadosDist?.items)
      ? new Set(dadosDist.items.map((i) => i.regiao).filter(Boolean)).size || 5
      : 5;

    const dock = document.createElement("div");
    dock.className = "atendimento-dock";
    dock.id = "atendimento-dock";
    dock.innerHTML = `
      <div class="atendimento-dock__menu" id="atendimento-dock-menu" role="dialog" aria-label="Canais rápidos de atendimento" hidden>
        <div class="atendimento-dock__head">
          <strong>Atendimento Hágil</strong>
          <span id="atendimento-dock-sub">Atendimento técnico e comercial</span>
        </div>
        <a class="atendimento-dock__acao atendimento-dock__acao--wa" id="atendimento-dock-wa" href="https://wa.me/${WA_MATRIZ}" target="_blank" rel="noopener">
          <span class="atendimento-dock__ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.4L3 20.5l1.6-5.2A8.4 8.4 0 1 1 21 11.5Z"/></svg>
          </span>
          <span>
            <strong>Falar no WhatsApp</strong>
            <small>(33) 99970-9559, Matriz</small>
          </span>
        </a>
        <button class="atendimento-dock__acao" type="button" id="atendimento-dock-dist">
          <span class="atendimento-dock__ico" aria-hidden="true">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z"/><circle cx="12" cy="11" r="2.2"/></svg>
          </span>
          <span>
            <strong>Encontrar distribuidor</strong>
            <small>${totalPontos} pontos nas ${totalRegioes} regiões</small>
          </span>
        </button>
      </div>
      <button class="atendimento-dock__fab" type="button" id="atendimento-dock-btn" aria-expanded="false" aria-controls="atendimento-dock-menu" aria-label="Abrir atendimento rápido: WhatsApp e distribuidores">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.4L3 20.5l1.6-5.2A8.4 8.4 0 1 1 21 11.5Z"/></svg>
        <span class="atendimento-dock__fab-rotulo">Atendimento</span>
      </button>`;

    document.body.appendChild(dock);

    // Aparece depois do hero e some quando o rodapé entra na tela, para
    // nunca ficar por cima de conteúdo nem do próprio contato.
    // Some na reta final da página: na home, a partir de Rede e suporte (que
    // já traz WhatsApp, telefone e a busca de distribuidor), passando pela
    // chamada final até o rodapé. Ali o botão só repetiria canais e cobriria
    // os controles deles.
    // E nunca cobre uma ação: se o lugar do botão cair sobre um botão, link
    // de ação, canal ou campo visível, ele se recolhe até a ação passar.
    const ACOES = "a.btn, button.btn, .link-texto, .campanhas__seta, .suporte__canal, .campo";
    const cobririaAcao = () => {
      const fab = document.getElementById("atendimento-dock-btn");
      if (!fab) return false;
      const f = fab.getBoundingClientRect();
      let dy = 0;
      try {
        dy = new DOMMatrixReadOnly(getComputedStyle(dock).transform).m42 || 0;
      } catch (e) {
        dy = 0;
      }
      const topo = f.top - dy - 8;
      const base = f.bottom - dy + 8;
      return Array.prototype.some.call(document.querySelectorAll(ACOES), (el) => {
        if (dock.contains(el)) return false;
        const r = el.getBoundingClientRect();
        if (!r.width || !r.height || r.bottom <= topo || r.top >= base || r.right <= f.left - 8 || r.left >= f.right + 8) return false;
        return getComputedStyle(el).visibility !== "hidden";
      });
    };
    let pedidoDock = false;
    const atualizaVisibilidade = () => {
      pedidoDock = false;
      const abertura = document.querySelector(".hero, .catalogo-hero, .produto-hero");
      const final = document.querySelector(".rede, .chamada, #produto-distribuidores") || document.querySelector("footer");
      const passouAbertura = abertura
        ? abertura.getBoundingClientRect().bottom < window.innerHeight * 0.35
        : window.scrollY > 240;
      const finalVisivel = final
        ? final.getBoundingClientRect().top < window.innerHeight - 40
        : false;
      const aberto = dock.classList.contains("aberto");
      dock.classList.toggle("visivel", passouAbertura && !finalVisivel && (aberto || !cobririaAcao()));
    };
    const pedeDock = () => {
      if (pedidoDock) return;
      pedidoDock = true;
      requestAnimationFrame(atualizaVisibilidade);
    };
    atualizaVisibilidade();
    window.addEventListener("scroll", pedeDock, { passive: true });
    window.addEventListener("resize", pedeDock, { passive: true });

    const btn = document.getElementById("atendimento-dock-btn");
    const menu = document.getElementById("atendimento-dock-menu");
    const waLink = document.getElementById("atendimento-dock-wa");
    const subEl = document.getElementById("atendimento-dock-sub");
    const distBtn = document.getElementById("atendimento-dock-dist");

    const atualizaContexto = () => {
      const ctx = contextoAtual();
      if (waLink) {
        waLink.href = `https://wa.me/${WA_MATRIZ}?text=${encodeURIComponent(ctx.mensagem)}`;
      }
      if (subEl) subEl.textContent = ctx.subtitulo;
      if (distBtn) distBtn.dataset.segmento = ctx.segmento;
    };

    const alterna = (abrir) => {
      const proximo = typeof abrir === "boolean" ? abrir : menu.hidden;
      if (proximo) atualizaContexto();
      menu.hidden = !proximo;
      btn.setAttribute("aria-expanded", String(proximo));
      dock.classList.toggle("aberto", proximo);
    };

    btn.addEventListener("click", () => alterna());
    if (distBtn) {
      distBtn.addEventListener("click", () => {
        const seg = distBtn.dataset.segmento || "todos";
        alterna(false);
        if (typeof window.HAGIL_ABRIR_DISTRIBUIDORES === "function") {
          window.HAGIL_ABRIR_DISTRIBUIDORES({ segmento: seg, origem: btn });
        } else {
          window.location.href = "index.html#distribuidores";
        }
      });
    }

    document.addEventListener("click", (e) => {
      if (!menu.hidden && !dock.contains(e.target)) alterna(false);
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !menu.hidden) {
        alterna(false);
        btn.focus();
      }
    });
  }

  montaDockAtendimento();
})();
