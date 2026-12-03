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

  /* ---------- Header: estado ao rolar, compactação, scroll-spy e tom da seção ----------
     A seção que passa sob a linha do meio do header define o tom dele:
     --header-fundo recebe a cor dela, e data-tema vira "claro" ou
     "escuro" conforme o texto que tem mais contraste sobre essa cor
     (marinho ou branco). Entre folhas sobrepostas vale a de cima, que é
     a última no documento. Contam só as superfícies de seção (nunca um
     card ou painel dentro delas), e uma seção pode fixar o tom com
     data-header-tema="claro|escuro". */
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
  const temaDaSuperficie = (el) => {
    if (!el) return null;
    const fixo = el.closest("[data-header-tema]");
    if (fixo && !fixo.classList.contains("site-header")) return fixo.dataset.headerTema;
    const rgb = corDa(el);
    if (!rgb) return null;
    const L = luminancia(rgb);
    return (L + 0.05) / (L_MARINHO + 0.05) > 1.05 / (L + 0.05) ? "claro" : "escuro";
  };

  const header = document.querySelector(".site-header");
  if (header) {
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
      return Math.abs(r.top - topo) < 2 && folha.getBoundingClientRect().top <= topo - raio;
    };
    const linksSpy = Array.from(document.querySelectorAll(".site-nav [data-spy]"));
    const secoesSpy = linksSpy.length
      ? [
          { el: document.getElementById("especies"), spy: "produtos" },
          { el: document.getElementById("campanhas"), spy: "produtos" },
          { el: document.getElementById("destaques"), spy: "produtos" },
          { el: document.getElementById("empresa"), spy: "empresa" },
          { el: document.getElementById("conteudo"), spy: "conteudo" },
          { el: document.getElementById("distribuidores"), spy: "distribuidores" }
        ].filter((item) => item.el)
      : [];
    let pedido = false;
    const atualiza = () => {
      pedido = false;
      const rolou = window.scrollY > 24;
      header.classList.toggle("rolou", rolou);
      document.documentElement.classList.toggle("header-compacto", rolou);
      const y = header.offsetHeight / 2;
      let alvo = null;
      superficies().forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.top <= y && r.bottom > y) alvo = el;
      });
      const junto = barraPresa();
      header.classList.toggle("junto", junto);
      if (junto) alvo = junta;
      if (alvo) {
        const rgb = corDa(alvo);
        if (rgb) header.style.setProperty("--header-fundo", `rgb(${rgb.map(Math.round).join(" ")})`);
        const tema = temaDaSuperficie(alvo);
        if (tema) header.dataset.tema = tema;
      }
      if (secoesSpy.length) {
        const refY = window.innerHeight * 0.34;
        let spyAtivo = "";
        secoesSpy.forEach(({ el, spy }) => {
          const r = el.getBoundingClientRect();
          if (r.top <= refY && r.bottom > refY) spyAtivo = spy;
        });
        linksSpy.forEach((a) => {
          a.classList.toggle("ativo", a.dataset.spy === spyAtivo);
        });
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
      if (nav.classList.contains("aberto") && e.target.closest("a, button")) alterna(false);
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
    let mostrarTodosEditorial = false;
    let origemEditorial = null;
    let idEditorialAberto = "";
    const itensEditorial = dadosEditorial.itens || [];
    const itensLeitura = itensEditorial.filter((i) => !i.externo);
    const capaEl = document.querySelector(".editorial__capa");
    const expandirEl = document.getElementById("editorial-expandir");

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

    // Preenche contagens por categoria nas abas do acervo.
    if (abasEditorial) {
      const contTipos = { todos: itensEditorial.length };
      itensEditorial.forEach((it) => {
        contTipos[it.tipo] = (contTipos[it.tipo] || 0) + 1;
      });
      abasEditorial.querySelectorAll("[data-editorial-tipo]").forEach((btn) => {
        const tipo = btn.dataset.editorialTipo;
        const n = contTipos[tipo] || 0;
        let span = btn.querySelector(".pilula__n");
        if (!span) {
          span = document.createElement("span");
          span.className = "pilula__n";
          btn.append(" ", span);
        }
        span.textContent = String(n);
      });
    }

    const setaSvg =
      '<svg class="editorial__seta" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>';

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
      const restantes = filtrados.filter((item) => item !== destaque);
      const limite = mostrarTodosEditorial ? restantes.length : 6;
      const visiveis = restantes.slice(0, limite);

      listaEditorial.innerHTML = visiveis
        .map((item) => {
          const resumoCurto = item.resumo
            ? `<span class="editorial__item-resumo">${escapa(item.resumo)}</span>`
            : "";
          if (item.externo) {
            return `<li>
              <a class="editorial__item editorial__item--video" href="${escapa(item.externo)}" target="_blank" rel="noopener">
                <span class="editorial__tipo">${escapa(rotuloTipo(item))}</span>
                <strong class="editorial__titulo">${escapa(tituloLimpo(item))}</strong>
                ${resumoCurto}
                <span class="editorial__data">No YouTube<span class="visually-hidden"> (abre em nova aba)</span></span>
                ${setaSvg}
              </a>
            </li>`;
          }
          return `<li>
            <button type="button" class="editorial__item" data-editorial-id="${escapa(item.id)}">
              <span class="editorial__tipo">${escapa(rotuloTipo(item))}</span>
              <strong class="editorial__titulo">${escapa(tituloLimpo(item))}</strong>
              ${resumoCurto}
              <span class="editorial__data">${dataHTML(item)}</span>
              ${setaSvg}
            </button>
          </li>`;
        })
        .join("");

      if (expandirEl) {
        const ocultos = restantes.length - visiveis.length;
        const temMais = restantes.length > 6;
        expandirEl.hidden = !temMais;
        if (temMais) {
          expandirEl.setAttribute("aria-expanded", String(mostrarTodosEditorial));
          expandirEl.textContent = mostrarTodosEditorial
            ? "Recolher acervo"
            : `Ver todo o acervo (mais ${ocultos})`;
        }
      }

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

    const garanteNavegacaoLeitor = () => {
      const cab = modalEditorial.querySelector(".editorial-modal__cabecalho");
      if (!cab || cab.querySelector(".editorial-modal__acoes-topo")) return;
      const fechar = document.getElementById("fechar-modal-editorial");
      if (!fechar) return;
      if (!fechar.querySelector(".tecla-atalho")) {
        const kbd = document.createElement("kbd");
        kbd.className = "tecla-atalho";
        kbd.setAttribute("aria-hidden", "true");
        kbd.textContent = "Esc";
        fechar.appendChild(kbd);
      }
      const grupo = document.createElement("div");
      grupo.className = "editorial-modal__acoes-topo";
      grupo.innerHTML =
        `<div class="modal-nav" role="group" aria-label="Navegar entre conteúdos">` +
        `<button type="button" class="modal-nav__btn" id="editorial-modal-ant" aria-label="Conteúdo anterior">` +
        `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>` +
        `</button>` +
        `<span class="modal-nav__pos" id="editorial-modal-pos" aria-live="polite"></span>` +
        `<button type="button" class="modal-nav__btn" id="editorial-modal-prox" aria-label="Próximo conteúdo">` +
        `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>` +
        `</button>` +
        `</div>`;
      grupo.appendChild(fechar);
      cab.appendChild(grupo);

      document.getElementById("editorial-modal-ant")?.addEventListener("click", () => navegaEditorial(-1));
      document.getElementById("editorial-modal-prox")?.addEventListener("click", () => navegaEditorial(1));
    };

    const navegaEditorial = (delta) => {
      if (!itensLeitura.length) return;
      const idx = itensLeitura.findIndex((i) => i.id === idEditorialAberto);
      if (idx === -1) return;
      const proximo = itensLeitura[(idx + delta + itensLeitura.length) % itensLeitura.length];
      if (proximo) abreEditorial(proximo.id, origemEditorial, true);
    };

    const abreEditorial = (id, origem, manterFoco) => {
      const item = itensEditorial.find((i) => i.id === id);
      if (!item) return;
      if (item.externo) {
        window.open(item.externo, "_blank", "noopener");
        return;
      }

      garanteNavegacaoLeitor();
      idEditorialAberto = item.id;

      const idxLeitura = itensLeitura.findIndex((i) => i.id === item.id);
      const posEl = document.getElementById("editorial-modal-pos");
      if (posEl && idxLeitura !== -1) {
        posEl.textContent = `${idxLeitura + 1} de ${itensLeitura.length}`;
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
        corpoEl.scrollTop = 0;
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

      if (!manterFoco) origemEditorial = origem || document.activeElement;
      if (typeof modalEditorial.showModal === "function") {
        if (!modalEditorial.open) modalEditorial.showModal();
      } else {
        modalEditorial.setAttribute("open", "");
      }
      document.body.classList.add("dist-modal-aberto");
      if (!manterFoco && fecharModalEditorial) fecharModalEditorial.focus();
    };

    const fechaEditorial = () => {
      if (typeof modalEditorial.close === "function" && modalEditorial.open) modalEditorial.close();
      else {
        modalEditorial.removeAttribute("open");
        document.body.classList.remove("dist-modal-aberto");
        if (origemEditorial && document.contains(origemEditorial)) origemEditorial.focus();
      }
    };

    window.HAGIL_ABRIR_EDITORIAL = (id, origem) => abreEditorial(id, origem);

    if (abasEditorial) {
      abasEditorial.addEventListener("click", (e) => {
        const btn = e.target.closest("[data-editorial-tipo]");
        if (!btn) return;
        abaAtiva = btn.dataset.editorialTipo;
        mostrarTodosEditorial = false;
        // Botões de filtro (aria-pressed): o foco fica no botão clicado.
        abasEditorial.querySelectorAll("[data-editorial-tipo]").forEach((b) => {
          b.setAttribute("aria-pressed", String(b === btn));
        });
        renderizaListaEditorial(true);
      });
    }

    if (expandirEl) {
      expandirEl.addEventListener("click", () => {
        mostrarTodosEditorial = !mostrarTodosEditorial;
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
    modalEditorial.addEventListener("keydown", (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        navegaEditorial(-1);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        navegaEditorial(1);
      }
    });
    modalEditorial.addEventListener("cancel", (e) => {
      e.preventDefault();
      fechaEditorial();
    });
    modalEditorial.addEventListener("close", () => {
      document.body.classList.remove("dist-modal-aberto");
      idEditorialAberto = "";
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

    // Deep-link a partir da busca global em páginas internas (?acervo=<id>).
    const acervoParam = new URLSearchParams(window.location.search).get("acervo");
    if (acervoParam && itensEditorial.some((i) => i.id === acervoParam)) {
      window.requestAnimationFrame(() => abreEditorial(acervoParam, capaEl));
    }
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
      const fechar = modal.querySelector("#fechar-modal-distribuidores");
      if (fechar && !fechar.querySelector(".tecla-atalho")) {
        const kbd = document.createElement("kbd");
        kbd.className = "tecla-atalho";
        kbd.setAttribute("aria-hidden", "true");
        kbd.textContent = "Esc";
        fechar.appendChild(kbd);
      }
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
            <kbd class="tecla-atalho" aria-hidden="true">Esc</kbd>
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

    const ufsRapidasWrap = document.getElementById("rede-ufs-rapidas");
    const renderizaUfsRapidas = () => {
      if (!ufsRapidasWrap) return;
      const contagem = {};
      baseSegmento().forEach((item) => {
        if (item.uf) contagem[item.uf] = (contagem[item.uf] || 0) + 1;
      });
      const ufs = Object.keys(contagem).sort();
      ufsRapidasWrap.innerHTML = ufs
        .map(
          (uf) =>
            `<button type="button" class="rede__uf-chip" data-rede-uf-chip="${escapa(uf)}" aria-label="${escapa(
              estadosPorUf[uf]?.nome || uf
            )}: ${contagem[uf]} ${contagem[uf] === 1 ? "distribuidor" : "distribuidores"}">${escapa(
              uf
            )} <span class="rede__uf-chip-n">${contagem[uf]}</span></button>`
        )
        .join("");
    };

    if (ufsRapidasWrap) {
      ufsRapidasWrap.addEventListener("click", (e) => {
        const chip = e.target.closest("[data-rede-uf-chip]");
        if (!chip) return;
        abreDiretorio({ uf: chip.dataset.redeUfChip, origem: chip });
      });
    }

    const atualizaMapa = () => {
      renderizaMapa(baseSegmento());
      renderizaUfsRapidas();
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
      <button class="voltar-topo" type="button" id="voltar-topo-btn" aria-label="Voltar ao topo da página" hidden>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 15l-6-6-6 6"/></svg>
      </button>
      <button class="atendimento-dock__fab" type="button" id="atendimento-dock-btn" aria-expanded="false" aria-controls="atendimento-dock-menu" aria-label="Abrir atendimento rápido: WhatsApp e distribuidores">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.4L3 20.5l1.6-5.2A8.4 8.4 0 1 1 21 11.5Z"/></svg>
        <span class="atendimento-dock__fab-rotulo">Atendimento</span>
      </button>`;

    document.body.appendChild(dock);

    const voltarTopoBtn = document.getElementById("voltar-topo-btn");
    if (voltarTopoBtn) {
      voltarTopoBtn.addEventListener("click", () => {
        window.scrollTo({ top: 0, behavior: reduzMovimento() ? "auto" : "smooth" });
      });
    }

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
      const mostrar = passouAbertura && !finalVisivel && (aberto || !cobririaAcao());
      dock.classList.toggle("visivel", mostrar);
      if (voltarTopoBtn) {
        voltarTopoBtn.hidden = !(mostrar && window.scrollY > 560 && !aberto);
      }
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

  /* ============================================================
     MEGA-MENU DE PRODUTOS (desktop > 1080px)
     Alimentado por HAGIL_CATALOGO e HAGIL_VISUAL (fonte única).
     ============================================================ */
  function montaMegaMenu() {
    const wrap = document.querySelector("[data-mega-wrap]");
    const btn = document.querySelector("[data-mega-toggle]");
    const painel = document.getElementById("mega-produtos");
    if (!wrap || !btn || !painel || !catalogo || !Array.isArray(catalogo.produtos)) return;

    const visual = window.HAGIL_VISUAL || { tintas: {}, premium: [] };
    const tintas = visual.tintas || {};
    const produtos = catalogo.produtos;

    const contaEspecie = (esp) =>
      produtos.filter(
        (p) => (p.especies && p.especies.includes(esp)) || p.especie === esp
      ).length;
    const totalGrandes = produtos.filter(
      (p) => p.atendeGrandes || (p.especies && p.especies.some((e) => e !== "pet"))
    ).length;
    const totalPet = produtos.filter(
      (p) => p.atendePet || (p.especies && p.especies.includes("pet"))
    ).length;

    const especies = [
      ["bovinos", "Bovinos", "produtos.html?especie=bovinos"],
      ["equinos", "Equinos", "produtos.html?especie=equinos"],
      ["suinos", "Suínos", "produtos.html?especie=suinos"],
      ["aves", "Aves", "produtos.html?especie=aves"],
      ["caprinos", "Caprinos", "produtos.html?especie=caprinos"],
      ["ovinos", "Ovinos", "produtos.html?especie=ovinos"],
      ["bubalinos", "Bubalinos", "produtos.html?especie=bubalinos"],
      ["peixes", "Peixes", "produtos.html?especie=peixes"],
      ["pet", "Pet", "produtos.html?linha=pet"]
    ];

    const destaquesIds = ["dynamis-mh1000", "maximo-baby-h1000", "entherikos"];
    const destaques = destaquesIds
      .map((id) => produtos.find((p) => p.id === id))
      .filter(Boolean);

    painel.innerHTML = `
      <div class="mega-menu__grade">
        <div class="mega-menu__col">
          <p class="mega-menu__titulo">Por linha</p>
          <ul class="mega-menu__linhas">
            <li><a href="produtos.html"><span>Todos os produtos</span><span class="mega-menu__n">${produtos.length}</span></a></li>
            <li><a href="produtos.html?linha=grandes"><span>Grandes animais</span><span class="mega-menu__n">${totalGrandes}</span></a></li>
            <li><a href="produtos.html?linha=pet"><span>Linha Pet</span><span class="mega-menu__n">${totalPet}</span></a></li>
          </ul>
        </div>
        <div class="mega-menu__col">
          <p class="mega-menu__titulo">Por espécie</p>
          <ul class="mega-menu__especies">
            ${especies
              .map(
                ([slug, nome, href]) =>
                  `<li><a href="${href}"><span>${escapa(nome)}</span><span class="mega-menu__n">${contaEspecie(slug)}</span></a></li>`
              )
              .join("")}
          </ul>
          <div class="mega-menu__fases">
            <span class="mega-menu__fases-rotulo">Fases rápidas:</span>
            <a href="produtos.html?especie=bovinos&segmento=bovinos-de-corte">Bovinos de Corte</a>
            <a href="produtos.html?especie=bovinos&segmento=bovinos-de-leite">Bovinos de Leite</a>
            <a href="produtos.html?especie=bovinos&segmento=bovinos-1a-fase">Bovinos 1ª Fase</a>
            <a href="produtos.html?especie=aves&segmento=aves-de-corte">Aves de Corte</a>
            <a href="produtos.html?especie=aves&segmento=aves-de-postura">Aves de Postura</a>
          </div>
        </div>
        <div class="mega-menu__col">
          <p class="mega-menu__titulo">Referências do portfólio</p>
          <ul class="mega-menu__destaques">
            ${destaques
              .map(
                (p) => `<li>
                  <a class="mega-menu__destaque" href="produto.html?id=${encodeURIComponent(p.id)}">
                    <span class="mega-menu__thumb" style="--tinta:${escapa(tintas[p.id] || "#174A34")}">
                      <img src="${escapa(p.imagemCard)}" alt="" width="48" height="60" loading="lazy">
                    </span>
                    <span class="mega-menu__destaque-info">
                      <span class="nome-produto">${escapa(p.nome)}</span>
                      <span class="subtitulo-produto">${escapa(p.categoriaRotulo || "")}</span>
                    </span>
                  </a>
                </li>`
              )
              .join("")}
          </ul>
        </div>
      </div>
      <div class="mega-menu__rodape">
        <button type="button" class="mega-menu__rodape-busca" data-abrir-busca>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
          <span>Buscar por produto, espécie ou distribuidor</span>
          <kbd class="tecla-atalho" aria-hidden="true">Ctrl K</kbd>
        </button>
        <a class="link-texto" href="produtos.html">Ver catálogo completo</a>
      </div>`;

    let timerFecha = null;
    const mqDesk = window.matchMedia("(min-width: 1081px)");
    const podeHover = window.matchMedia("(hover: hover) and (pointer: fine)");

    const defineAberto = (abrir) => {
      if (timerFecha) {
        clearTimeout(timerFecha);
        timerFecha = null;
      }
      const estado = Boolean(abrir) && mqDesk.matches;
      painel.hidden = !estado;
      btn.setAttribute("aria-expanded", String(estado));
    };

    window.HAGIL_FECHAR_MEGA = () => defineAberto(false);

    btn.addEventListener("click", (e) => {
      e.preventDefault();
      e.stopPropagation();
      defineAberto(painel.hidden);
    });

    wrap.addEventListener("mouseenter", () => {
      if (!mqDesk.matches || !podeHover.matches) return;
      defineAberto(true);
    });

    wrap.addEventListener("mouseleave", () => {
      if (!mqDesk.matches || !podeHover.matches) return;
      timerFecha = setTimeout(() => defineAberto(false), 180);
    });

    painel.addEventListener("click", (e) => {
      if (e.target.closest("a, [data-abrir-busca]")) defineAberto(false);
    });

    document.addEventListener("click", (e) => {
      if (!painel.hidden && !wrap.contains(e.target)) defineAberto(false);
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !painel.hidden) {
        defineAberto(false);
        btn.focus();
      }
    });

    if (mqDesk.addEventListener) {
      mqDesk.addEventListener("change", (ev) => {
        if (!ev.matches) defineAberto(false);
      });
    }
  }

  montaMegaMenu();

  /* ============================================================
     PALETA DE BUSCA GLOBAL (Ctrl+K / / e botão no header)
     Busca ao vivo em produtos, espécies, distribuidores e acervo.
     ============================================================ */
  function montaBuscaGlobal() {
    if (document.getElementById("modal-busca-global")) return;

    const visual = window.HAGIL_VISUAL || { tintas: {} };
    const tintas = visual.tintas || {};
    const produtos = Array.isArray(catalogo?.produtos) ? catalogo.produtos : [];
    const dists = Array.isArray(dadosDist?.items) ? dadosDist.items : [];
    const estadosMapa = Object.fromEntries((dadosDist?.estados || []).map((e) => [e.uf, e.nome]));
    const artigos = Array.isArray(dadosEditorial?.itens) ? dadosEditorial.itens : [];

    const especiesBase = [
      { id: "bovinos", nome: "Bovinos", desc: "Corte, leite e 1ª fase", href: "produtos.html?especie=bovinos" },
      { id: "equinos", nome: "Equinos", desc: "Soluções para equinos", href: "produtos.html?especie=equinos" },
      { id: "suinos", nome: "Suínos", desc: "Soluções para suínos", href: "produtos.html?especie=suinos" },
      { id: "aves", nome: "Aves", desc: "Corte e postura", href: "produtos.html?especie=aves" },
      { id: "pet", nome: "Linha Pet", desc: "Cães e gatos", href: "produtos.html?linha=pet" },
      { id: "caprinos", nome: "Caprinos", desc: "Soluções para caprinos", href: "produtos.html?especie=caprinos" },
      { id: "ovinos", nome: "Ovinos", desc: "Soluções para ovinos", href: "produtos.html?especie=ovinos" },
      { id: "bubalinos", nome: "Bubalinos", desc: "Soluções para bubalinos", href: "produtos.html?especie=bubalinos" },
      { id: "peixes", nome: "Peixes", desc: "Soluções para piscicultura", href: "produtos.html?especie=peixes" },
      { id: "grandes", nome: "Grandes animais", desc: "Linha pecuária completa", href: "produtos.html?linha=grandes" }
    ];

    const tpl = document.createElement("div");
    tpl.innerHTML = `<dialog class="busca-global" id="modal-busca-global" aria-label="Busca rápida no site">
      <div class="busca-global__painel">
        <div class="busca-global__topo">
          <div class="busca-global__campo-wrap">
            <svg class="busca-global__icone" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/></svg>
            <input type="search" id="busca-global-input" class="busca-global__input" placeholder="Buscar produto, espécie, distribuidor ou conteúdo…" aria-label="Buscar em todo o site" autocomplete="off" spellcheck="false">
            <button type="button" id="busca-global-limpar" class="busca-global__limpar" aria-label="Limpar busca" hidden>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
            </button>
          </div>
          <button type="button" class="busca-global__fechar" id="fechar-busca-global" aria-label="Fechar busca rápida">
            <span>Fechar</span>
            <kbd class="tecla-atalho" aria-hidden="true">Esc</kbd>
          </button>
        </div>
        <div class="busca-global__corpo" id="busca-global-resultados" role="region" aria-live="polite"></div>
        <div class="busca-global__rodape">
          <div class="busca-global__dicas">
            <span><kbd class="tecla-atalho" aria-hidden="true">↑</kbd><kbd class="tecla-atalho" aria-hidden="true">↓</kbd> navegar</span>
            <span><kbd class="tecla-atalho" aria-hidden="true">Enter</kbd> abrir</span>
            <span><kbd class="tecla-atalho" aria-hidden="true">Esc</kbd> fechar</span>
          </div>
          <span id="busca-global-resumo">${produtos.length} produtos, ${dists.length} distribuidores e ${artigos.length} conteúdos</span>
        </div>
      </div>
    </dialog>`;
    const modal = tpl.firstElementChild;
    document.body.appendChild(modal);

    const input = document.getElementById("busca-global-input");
    const limpar = document.getElementById("busca-global-limpar");
    const fecharBtn = document.getElementById("fechar-busca-global");
    const corpo = document.getElementById("busca-global-resultados");
    const resumo = document.getElementById("busca-global-resumo");
    let origem = null;
    let indiceAtivo = -1;

    const itensFocaveis = () => Array.from(corpo.querySelectorAll(".busca-global__item"));

    const marcaAtivo = (idx) => {
      const lista = itensFocaveis();
      if (!lista.length) {
        indiceAtivo = -1;
        return;
      }
      indiceAtivo = (idx + lista.length) % lista.length;
      lista.forEach((el, i) => {
        el.classList.toggle("ativo", i === indiceAtivo);
      });
      lista[indiceAtivo].scrollIntoView({ block: "nearest" });
    };

    const renderiza = (q) => {
      const termo = normaliza(q);
      indiceAtivo = -1;

      if (!termo) {
        const destaques = ["dynamis-mh1000", "maximo-baby-h1000", "entherikos", "dhermus"]
          .map((id) => produtos.find((p) => p.id === id))
          .filter(Boolean);
        corpo.innerHTML = `
          <div class="busca-global__grupo">
            <p class="busca-global__grupo-titulo"><span>Acesso rápido</span></p>
            <ul class="busca-global__atalhos">
              <li><a class="busca-global__item" href="produtos.html"><span class="busca-global__texto"><strong>Catálogo completo</strong><small>${produtos.length} soluções</small></span></a></li>
              <li><a class="busca-global__item" href="produtos.html?linha=grandes"><span class="busca-global__texto"><strong>Grandes animais</strong><small>Pecuária e produção</small></span></a></li>
              <li><a class="busca-global__item" href="produtos.html?linha=pet"><span class="busca-global__texto"><strong>Linha Pet</strong><small>Cães e gatos</small></span></a></li>
              <li><button type="button" class="busca-global__item" data-bg-dist-todos><span class="busca-global__texto"><strong>Distribuidores</strong><small>${dists.length} pontos no Brasil</small></span></button></li>
              <li><a class="busca-global__item" href="index.html#empresa"><span class="busca-global__texto"><strong>A empresa</strong><small>História e certificações</small></span></a></li>
              <li><a class="busca-global__item" href="index.html#conteudo"><span class="busca-global__texto"><strong>Acervo técnico</strong><small>${artigos.length} publicações</small></span></a></li>
            </ul>
          </div>
          <div class="busca-global__grupo">
            <p class="busca-global__grupo-titulo"><span>Produtos em destaque</span></p>
            <ul class="busca-global__lista">
              ${destaques
                .map(
                  (p) => `<li>
                    <a class="busca-global__item" href="produto.html?id=${encodeURIComponent(p.id)}">
                      <span class="busca-global__thumb" style="--tinta:${escapa(tintas[p.id] || "#174A34")}">
                        <img src="${escapa(p.imagemCard)}" alt="" width="38" height="44" loading="lazy">
                      </span>
                      <span class="busca-global__texto">
                        <strong class="nome-produto">${escapa(p.nome)}</strong>
                        <small>${escapa(p.categoriaRotulo || "")}</small>
                      </span>
                      <span class="busca-global__meta">Produto</span>
                    </a>
                  </li>`
                )
                .join("")}
            </ul>
          </div>`;
        if (resumo) resumo.textContent = `${produtos.length} produtos, ${dists.length} distribuidores e ${artigos.length} conteúdos`;
        return;
      }

      const termoDig = q.replace(/\D/g, "");
      const mProds = produtos
        .filter((p) => {
          const alvo = normaliza(`${p.nome} ${p.familia || ""} ${p.categoriaRotulo || ""} ${p.busca || ""}`);
          return alvo.includes(termo);
        })
        .slice(0, 6);

      const mEsps = especiesBase
        .filter((e) => normaliza(`${e.nome} ${e.desc} ${e.id}`).includes(termo))
        .slice(0, 4);

      const mDists = dists
        .filter((d) => {
          const alvo = normaliza(
            `${d.nome} ${d.cidade} ${d.uf} ${estadosMapa[d.uf] || ""} ${d.regiao} ${(d.ufs || []).join(" ")}`
          );
          const tel = String(d.telefone || "").replace(/\D/g, "");
          return alvo.includes(termo) || (termoDig.length >= 2 && tel.includes(termoDig));
        })
        .slice(0, 5);

      const mArts = artigos
        .filter((a) => normaliza(`${a.titulo} ${a.resumo || ""} ${a.tipoRotulo || ""} ${a.autor || ""}`).includes(termo))
        .slice(0, 4);

      const total = mProds.length + mEsps.length + mDists.length + mArts.length;
      if (resumo) {
        resumo.textContent =
          total === 0 ? "Nenhum resultado encontrado" : `${total} ${total === 1 ? "resultado" : "resultados"}`;
      }

      if (!total) {
        corpo.innerHTML = `<div class="busca-global__vazio">
          <strong>Nada encontrado para “${escapa(q)}”.</strong>
          <p>Procure pelo nome do produto (como Dynamis, Curae ou Dhermus), por uma espécie (Bovinos, Pet) ou pela cidade/UF do distribuidor.</p>
        </div>`;
        return;
      }

      const blocos = [];

      if (mProds.length) {
        blocos.push(`<div class="busca-global__grupo">
          <p class="busca-global__grupo-titulo"><span>Produtos</span><span>${mProds.length}</span></p>
          <ul class="busca-global__lista">
            ${mProds
              .map(
                (p) => `<li>
                  <a class="busca-global__item" href="produto.html?id=${encodeURIComponent(p.id)}">
                    <span class="busca-global__thumb" style="--tinta:${escapa(tintas[p.id] || "#174A34")}">
                      <img src="${escapa(p.imagemCard)}" alt="" width="38" height="44" loading="lazy">
                    </span>
                    <span class="busca-global__texto">
                      <strong class="nome-produto">${escapa(p.nome)}</strong>
                      <small>${escapa(p.categoriaRotulo || "")}</small>
                    </span>
                    <span class="busca-global__meta">Abrir ficha</span>
                  </a>
                </li>`
              )
              .join("")}
          </ul>
        </div>`);
      }

      if (mEsps.length) {
        blocos.push(`<div class="busca-global__grupo">
          <p class="busca-global__grupo-titulo"><span>Espécies e linhas</span><span>${mEsps.length}</span></p>
          <ul class="busca-global__lista">
            ${mEsps
              .map(
                (e) => `<li>
                  <a class="busca-global__item" href="${e.href}">
                    <span class="busca-global__ico" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>
                    </span>
                    <span class="busca-global__texto">
                      <strong>${escapa(e.nome)}</strong>
                      <small>${escapa(e.desc)}</small>
                    </span>
                    <span class="busca-global__meta">Filtrar catálogo</span>
                  </a>
                </li>`
              )
              .join("")}
          </ul>
        </div>`);
      }

      if (mDists.length) {
        blocos.push(`<div class="busca-global__grupo">
          <p class="busca-global__grupo-titulo"><span>Distribuidores</span><span>${mDists.length}</span></p>
          <ul class="busca-global__lista">
            ${mDists
              .map(
                (d) => `<li>
                  <button type="button" class="busca-global__item" data-bg-dist-id="${escapa(d.id)}" data-bg-dist-uf="${escapa(d.uf)}" data-bg-dist-seg="${escapa(d.segmento)}">
                    <span class="busca-global__ico" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z"/><circle cx="12" cy="11" r="2.2"/></svg>
                    </span>
                    <span class="busca-global__texto">
                      <strong>${escapa(d.nome)}</strong>
                      <small>${escapa(d.cidade)}/${escapa(d.uf)}, ${d.segmento === "pet" ? "Linha Pet" : "Grandes animais"}</small>
                    </span>
                    <span class="busca-global__meta">Ver contato</span>
                  </button>
                </li>`
              )
              .join("")}
          </ul>
        </div>`);
      }

      if (mArts.length) {
        blocos.push(`<div class="busca-global__grupo">
          <p class="busca-global__grupo-titulo"><span>Acervo técnico</span><span>${mArts.length}</span></p>
          <ul class="busca-global__lista">
            ${mArts
              .map((a) => {
                const titulo = String(a.titulo || "").replace(/^N[º°o]\s*\d+\s*·\s*/, "");
                if (a.externo) {
                  return `<li>
                    <a class="busca-global__item" href="${escapa(a.externo)}" target="_blank" rel="noopener">
                      <span class="busca-global__ico" aria-hidden="true">
                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="6 4 20 12 6 20 6 4"/></svg>
                      </span>
                      <span class="busca-global__texto">
                        <strong>${escapa(titulo)}</strong>
                        <small>Vídeo no YouTube</small>
                      </span>
                      <span class="busca-global__meta">Assistir</span>
                    </a>
                  </li>`;
                }
                return `<li>
                  <button type="button" class="busca-global__item" data-bg-acervo="${escapa(a.id)}">
                    <span class="busca-global__ico" aria-hidden="true">
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>
                    </span>
                    <span class="busca-global__texto">
                      <strong>${escapa(titulo)}</strong>
                      <small>${escapa(a.data || "")}</small>
                    </span>
                    <span class="busca-global__meta">Ler</span>
                  </button>
                </li>`;
              })
              .join("")}
          </ul>
        </div>`);
      }

      corpo.innerHTML = blocos.join("");
      marcaAtivo(0);
    };

    const abre = (gatilho) => {
      if (typeof window.HAGIL_FECHAR_MEGA === "function") window.HAGIL_FECHAR_MEGA();
      origem = gatilho || document.activeElement;
      input.value = "";
      limpar.hidden = true;
      renderiza("");
      if (typeof modal.showModal === "function") {
        if (!modal.open) modal.showModal();
      } else {
        modal.setAttribute("open", "");
      }
      document.body.classList.add("dist-modal-aberto");
      window.requestAnimationFrame(() => input.focus());
    };

    const fecha = (restaurarFoco) => {
      const focoDestino = restaurarFoco ? origem : null;
      origem = null;
      if (typeof modal.close === "function" && modal.open) modal.close();
      else {
        modal.removeAttribute("open");
        document.body.classList.remove("dist-modal-aberto");
      }
      if (focoDestino && document.contains(focoDestino)) focoDestino.focus({ preventScroll: true });
    };

    window.HAGIL_ABRIR_BUSCA = abre;

    document.addEventListener("click", (e) => {
      const gatilho = e.target.closest("[data-abrir-busca]");
      if (!gatilho) return;
      e.preventDefault();
      abre(gatilho);
    });

    input.addEventListener("input", () => {
      limpar.hidden = !input.value;
      renderiza(input.value);
    });

    limpar.addEventListener("click", () => {
      input.value = "";
      limpar.hidden = true;
      renderiza("");
      input.focus();
    });

    fecharBtn.addEventListener("click", () => fecha(true));

    corpo.addEventListener("click", (e) => {
      const btnDistTodos = e.target.closest("[data-bg-dist-todos]");
      if (btnDistTodos) {
        const dest = origem;
        fecha(false);
        if (typeof window.HAGIL_ABRIR_DISTRIBUIDORES === "function") {
          window.HAGIL_ABRIR_DISTRIBUIDORES({ segmento: "todos", origem: dest });
        }
        return;
      }
      const btnDist = e.target.closest("[data-bg-dist-id]");
      if (btnDist) {
        const dest = origem;
        fecha(false);
        if (typeof window.HAGIL_ABRIR_DISTRIBUIDORES === "function") {
          window.HAGIL_ABRIR_DISTRIBUIDORES({
            id: btnDist.dataset.bgDistId,
            uf: btnDist.dataset.bgDistUf,
            segmento: btnDist.dataset.bgDistSeg,
            origem: dest
          });
        }
        return;
      }
      const btnAcervo = e.target.closest("[data-bg-acervo]");
      if (btnAcervo) {
        const id = btnAcervo.dataset.bgAcervo;
        const dest = origem;
        fecha(false);
        if (typeof window.HAGIL_ABRIR_EDITORIAL === "function") {
          window.HAGIL_ABRIR_EDITORIAL(id, dest);
        } else {
          window.location.href = `index.html?acervo=${encodeURIComponent(id)}#conteudo`;
        }
        return;
      }
      if (e.target.closest("a.busca-global__item")) {
        fecha(false);
      }
    });

    modal.addEventListener("keydown", (e) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        marcaAtivo(indiceAtivo + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        marcaAtivo(indiceAtivo <= 0 ? itensFocaveis().length - 1 : indiceAtivo - 1);
      } else if (e.key === "Enter" && indiceAtivo >= 0) {
        const lista = itensFocaveis();
        if (lista[indiceAtivo]) {
          e.preventDefault();
          lista[indiceAtivo].click();
        }
      }
    });

    modal.addEventListener("cancel", (e) => {
      e.preventDefault();
      fecha(true);
    });

    modal.addEventListener("close", () => {
      document.body.classList.remove("dist-modal-aberto");
    });

    modal.addEventListener("click", (e) => {
      if (e.target !== modal) return;
      const caixa = modal.getBoundingClientRect();
      if (e.clientX < caixa.left || e.clientX > caixa.right || e.clientY < caixa.top || e.clientY > caixa.bottom) {
        fecha(true);
      }
    });

    document.addEventListener("keydown", (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        if (modal.open) fecha(true);
        else abre(document.activeElement);
        return;
      }
      if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tag = (document.activeElement?.tagName || "").toLowerCase();
        if (tag === "input" || tag === "textarea" || tag === "select" || document.activeElement?.isContentEditable) return;
        if (document.querySelector("dialog[open]")) return;
        e.preventDefault();
        abre(document.activeElement);
      }
    });
  }

  montaBuscaGlobal();

  /* ============================================================
     ÍNDICE LATERAL DISCRETO (Section Rail, desktop >= 1280px)
     Ativo na Home e na página de Produto. Adapta o contraste ao
     fundo claro ou escuro da seção que passa no meio da tela.
     ============================================================ */
  let limpaRail = null;
  function montaSectionRail() {
    if (limpaRail) {
      limpaRail();
      limpaRail = null;
    }
    const existente = document.getElementById("section-rail");
    if (existente) existente.remove();

    const ehHome = Boolean(document.querySelector(".hero"));
    const ehProduto = Boolean(document.querySelector(".produto-hero"));
    if (!ehHome && !ehProduto) return;

    const alvos = ehHome
      ? [
          { id: "inicio", rotulo: "Início" },
          { id: "especies", rotulo: "Espécies" },
          { id: "campanhas", rotulo: "Campanhas" },
          { id: "destaques", rotulo: "Destaques" },
          { id: "empresa", rotulo: "Empresa" },
          { id: "conteudo", rotulo: "Conteúdo" },
          { id: "distribuidores", rotulo: "Distribuidores" }
        ]
      : [
          { id: "produto-topo", rotulo: "Produto" },
          { id: "ficha-produto", rotulo: "Ficha técnica" },
          { id: "orientacao-uso", rotulo: "Orientação" },
          { id: "produto-distribuidores", rotulo: "Distribuidores" },
          { id: "produto-relacionados", rotulo: "Outras soluções" }
        ];

    const pontos = alvos
      .map((item) => ({ ...item, el: document.getElementById(item.id) }))
      .filter((item) => item.el);
    if (pontos.length < 2) return;

    const rail = document.createElement("nav");
    rail.className = "section-rail";
    rail.id = "section-rail";
    rail.setAttribute("aria-label", "Seções da página");
    rail.innerHTML = `<ol class="section-rail__lista">${pontos
      .map(
        (p) =>
          `<li><a class="section-rail__item" href="#${escapa(p.id)}" data-rail-id="${escapa(p.id)}" aria-label="Ir para ${escapa(p.rotulo)}"><span class="section-rail__rotulo" aria-hidden="true">${escapa(p.rotulo)}</span></a></li>`
      )
      .join("")}</ol>`;
    document.body.appendChild(rail);

    const links = Array.from(rail.querySelectorAll(".section-rail__item"));
    let pedido = false;
    const atualizaRail = () => {
      pedido = false;
      const meioY = window.innerHeight * 0.45;
      let ativoId = pontos[0].id;
      pontos.forEach((p) => {
        const r = p.el.getBoundingClientRect();
        if (r.top <= meioY) ativoId = p.id;
      });
      links.forEach((a) => {
        const ativo = a.dataset.railId === ativoId;
        if (ativo) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });

      // Também sincroniza o bloco de atalhos da coluna lateral na página de Produto.
      document.querySelectorAll("[data-prod-atalho]").forEach((a) => {
        const ativo = a.dataset.prodAtalho === ativoId;
        a.classList.toggle("ativo", ativo);
        if (ativo) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      });

      const centroY = window.innerHeight / 2;
      let sup = null;
      superficies().forEach((el) => {
        const r = el.getBoundingClientRect();
        if (r.height > 0 && r.top <= centroY && r.bottom > centroY) sup = el;
      });
      const tema = temaDaSuperficie(sup);
      if (tema) rail.dataset.tema = tema;
    };

    const pedeRail = () => {
      if (pedido) return;
      pedido = true;
      requestAnimationFrame(atualizaRail);
    };

    atualizaRail();
    window.addEventListener("scroll", pedeRail, { passive: true });
    window.addEventListener("resize", pedeRail, { passive: true });
    limpaRail = () => {
      window.removeEventListener("scroll", pedeRail);
      window.removeEventListener("resize", pedeRail);
    };
  }

  window.HAGIL_ATUALIZAR_RAIL = montaSectionRail;
  montaSectionRail();
})();
