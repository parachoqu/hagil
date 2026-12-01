/* Hágil Terapêutica — página de detalhe do produto.

   Lê ?id=<slug> e monta a página a partir de js/catalogo.js + js/distribuidores.js.

   Regra de integridade técnica (Decisão 3): não inventa nem extrai
   informação veterinária não validada. Organiza com densidade comercial a
   taxonomia oficial (espécies, fases, família e linha), substitui os 5
   alertas repetidos por orientação técnica clara e integra o seletor de
   distribuidores da linha certa na própria página. Assim que campos de bula
   forem preenchidos em catalogo.js, eles passam a renderizar automaticamente.
*/

(function () {
  "use strict";

  const dados = window.HAGIL_CATALOGO;
  const raiz = document.getElementById("produto-raiz");
  if (!dados || !raiz) return;

  const PRODUTOS = dados.produtos;
  const DIST_DADOS = window.HAGIL_DISTRIBUIDORES;
  const WA_MATRIZ = "5533999709559";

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
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    }[ch]));

  const normaliza = (str) =>
    String(str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();

  const slugSeg = (str) => normaliza(str).replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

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

  const setaSVG =
    '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  const waSVG =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M21 11.5a8.4 8.4 0 0 1-12.5 7.4L3 20.5l1.6-5.2A8.4 8.4 0 1 1 21 11.5Z"/></svg>';

  const pinSVG =
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    '<path d="M12 21s-6-5.3-6-10a6 6 0 1 1 12 0c0 4.7-6 10-6 10Z"/><circle cx="12" cy="11" r="2.2"/></svg>';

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
      '<section class="secao"><div class="container catalogo__vazio">' +
      "<strong>Produto não encontrado.</strong>" +
      "<span>O endereço pode estar incompleto ou o produto saiu do catálogo.</span>" +
      '<a class="btn btn--primario" href="produtos.html">Ver o catálogo ' + setaSVG + "</a>" +
      "</div></section>";
    document.title = "Produto não encontrado | Hágil Terapêutica";
    return;
  }

  document.title = produto.nome + " | Hágil Terapêutica";

  const linhaAtendimento =
    produto.linhaPrincipal || (produto.especies && produto.especies.length === 1 && produto.especies[0] === "pet" ? "pet" : "grandes");
  const linhaRotulo =
    produto.atendePet && produto.atendeGrandes
      ? "Grandes animais e Pet"
      : linhaAtendimento === "pet"
      ? "Linha Pet"
      : "Grandes animais";

  // Compartilha contexto do produto com o dock flutuante de WhatsApp/Distribuidores em js/main.js
  window.HAGIL_CONTEXTO_PRODUTO = {
    id: produto.id,
    nome: produto.nome,
    linhaPrincipal: linhaAtendimento
  };

  const msgWhatsApp = `Olá! Gostaria de orientação técnica e informações de compra sobre o produto ${produto.nome} da Hágil Terapêutica.`;
  const waHref = `https://wa.me/${WA_MATRIZ}?text=${encodeURIComponent(msgWhatsApp)}`;

  const especiesLista = (produto.especies && produto.especies.length)
    ? produto.especies
    : (produto.especie ? [produto.especie] : []);

  const fases = (produto.segmentos && produto.segmentos.length)
    ? produto.segmentos
    : (produto.segmento ? [produto.segmento] : []);

  // Relacionados: prioriza mesma linha e espécie principal, com miniaturas reais
  const irmaos = PRODUTOS.filter((p) => {
    if (p.id === produto.id) return false;
    const pLinha = p.linhaPrincipal || (p.especie === "pet" ? "pet" : "grandes");
    if (linhaAtendimento === "pet") return pLinha === "pet";
    return p.especie === produto.especie || (p.especies && p.especies.includes(produto.especie));
  }).slice(0, 5);

  const etiquetas = [linhaRotulo, produto.categoriaRotulo, produto.familia]
    .filter((v, idx, arr) => v && arr.indexOf(v) === idx)
    .map((t) => "<li>" + esc(t) + "</li>")
    .join("");

  const legendaFases = fases.length
    ? '<p class="produto__fases">' +
      fases.map((f) => "<span>" + esc(f) + "</span>").join("") +
      "</p>"
    : "";

  /* ---------- Bloco de Bula / Orientação Técnica ---------- */
  const camposBula = [
    ["Benefício principal", produto.beneficio],
    ["Indicações", produto.indicacoesTecnicas],
    ["Composição", produto.composicao],
    ["Modo de uso", produto.modoUso],
    ["Registro MAPA", produto.registroMapa]
  ].filter(([, valor]) => Boolean(valor && String(valor).trim()));

  const blocoTecnicoHTML = camposBula.length
    ? '<section class="ficha-card">' +
      '<div class="ficha-card__head"><p class="eyebrow"><span class="gota" aria-hidden="true"></span>Informações técnicas oficiais</p>' +
      "<h2>Bula e especificações</h2></div>" +
      '<div class="ficha-bula">' +
      camposBula
        .map(
          ([titulo, valor]) =>
            '<div class="ficha__bloco"><h3>' + esc(titulo) + "</h3><p>" + esc(valor) + "</p></div>"
        )
        .join("") +
      "</div></section>"
    : '<section class="ficha-card ficha-card--tecnica" aria-labelledby="orientacao-titulo">' +
      '<div class="ficha-card__head">' +
      '<p class="eyebrow"><span class="gota" aria-hidden="true"></span>Orientação veterinária</p>' +
      '<h2 id="orientacao-titulo">Bula oficial, posologia e protocolo de uso</h2>' +
      '<p class="ficha-card__lead">Indicações clínicas, composição completa, posologia e registro no MAPA seguem o material oficial impresso na embalagem e a orientação técnica para o manejo de cada propriedade.</p>' +
      "</div>" +
      '<ul class="orientacao__passos">' +
      '<li><span class="orientacao__num">01</span><div><h3>Consulte a embalagem oficial</h3><p>Todas as especificações regulatórias, composição e número de registro no MAPA acompanham a embalagem e a bula do lote.</p></div></li>' +
      '<li><span class="orientacao__num">02</span><div><h3>Protocolo ajustado ao manejo</h3><p>A dosagem varia conforme espécie, categoria animal e desafio sanitário. Nossos distribuidores prestam assistência técnica dedicada.</p></div></li>' +
      '<li><span class="orientacao__num">03</span><div><h3>Suporte direto com o laboratório</h3><p>Precisa de apoio técnico sobre o ' + esc(produto.nome) + '? Nossa equipe em Teófilo Otoni/MG atende por WhatsApp, telefone e e-mail.</p></div></li>' +
      "</ul>" +
      '<div class="orientacao__acoes">' +
      '<a class="btn btn--primario btn--pequeno" href="' + esc(waHref) + '" target="_blank" rel="noopener">' + waSVG + " Solicitar orientação técnica no WhatsApp</a>" +
      '<a class="btn btn--fantasma btn--pequeno" href="#produto-distribuidores">' + pinSVG + " Ver distribuidores abaixo</a>" +
      "</div>" +
      "</section>";

  /* ---------- Fases agrupadas por espécie (sem vazamento) ---------- */
  const fasesAgrupadasHTML = (() => {
    const mapa = produto.segmentosPorEspecie || {};
    const entradas = Object.entries(mapa).filter(([, lista]) => lista && lista.length);
    if (!entradas.length) return "";
    return (
      '<div class="alcance__fases">' +
      "<h3>Fases de aplicação no catálogo</h3>" +
      '<div class="alcance__grupos">' +
      entradas
        .map(
          ([esp, lista]) =>
            '<div class="alcance__grupo">' +
            '<span class="alcance__grupo-rotulo">' + esc(ESP_ROTULOS[esp] || esp) + "</span>" +
            '<div class="alcance__chips">' +
            lista
              .map(
                (seg) =>
                  '<a class="alcance__chip" href="produtos.html?especie=' +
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
      "</div></div>"
    );
  })();

  /* ---------- Montagem da página ---------- */
  raiz.innerHTML =
    /* ---------- Hero com a atmosfera da espécie ---------- */
    '<section class="produto-hero" data-tema="' + esc(produto.especie) + '">' +
    '<picture class="produto-hero__media">' +
    '<img src="assets/images/campo/especies/' + esc(produto.especie) + '-4x5.webp" alt="" ' +
    'width="1080" height="1350" fetchpriority="high">' +
    "</picture>" +
    '<div class="produto-hero__veu" aria-hidden="true"></div>' +
    '<div class="container produto-hero__inner">' +

    '<div class="produto-hero__texto">' +
    '<ol class="produto__migalhas">' +
    '<li><a href="produtos.html">Catálogo</a></li>' +
    '<li aria-hidden="true">/</li>' +
    '<li><a href="produtos.html?especie=' + esc(produto.especie) + '">' +
    esc(ESP_ROTULOS[produto.especie] || produto.categoriaRotulo) + "</a></li>" +
    '<li aria-hidden="true">/</li>' +
    '<li>' + esc(produto.nome) + "</li>" +
    "</ol>" +
    "<h1>" + esc(produto.nome) + "</h1>" +
    (produto.beneficio
      ? '<p class="campaign__apoio">' + esc(produto.beneficio) + "</p>"
      : '<p class="produto-hero__sub">Medicamento homeopático de uso veterinário · família ' + esc(produto.familia) + ".</p>") +
    '<ul class="produto__taxonomia">' + etiquetas + "</ul>" +
    legendaFases +
    '<ul class="produto__selos-hero" aria-label="Garantias institucionais">' +
    '<li><span class="gota" aria-hidden="true"></span>Livre de resíduos</li>' +
    '<li><span class="gota" aria-hidden="true"></span>Carência zero</li>' +
    '<li><span class="gota" aria-hidden="true"></span>Reg. MAPA</li>' +
    "</ul>" +
    '<div class="produto-hero__acoes">' +
    '<a class="btn btn--luz" href="#produto-distribuidores">' + pinSVG + " Encontrar distribuidor " + setaSVG + "</a>" +
    '<a class="btn btn--fantasma-luz" href="' + esc(waHref) + '" target="_blank" rel="noopener">' + waSVG + " Falar no WhatsApp</a>" +
    "</div>" +
    "</div>" +

    '<div class="produto-hero__palco">' +
    '<span class="campaign__ground" aria-hidden="true"></span>' +
    '<img class="produto__packshot' + (produto.largo ? " produto__packshot--largo" : "") +
    '" src="' + esc(produto.imagem) + '" alt="Embalagem do ' + esc(produto.nome) + '" ' +
    'width="' + (produto.largura || 900) + '" height="' + (produto.altura || 1100) + '" ' +
    'fetchpriority="high">' +
    "</div>" +

    "</div></section>" +

    /* ---------- Corpo estruturado ---------- */
    '<section class="produto-corpo"><div class="container produto-corpo__grid">' +

    '<div class="ficha">' +
    /* Bloco 1: Taxonomia e Alcance */
    '<section class="ficha-card" aria-labelledby="alcance-titulo">' +
    '<div class="ficha-card__head">' +
    '<p class="eyebrow"><span class="gota" aria-hidden="true"></span>Especificação estruturada</p>' +
    '<h2 id="alcance-titulo">Espécies atendidas e linha do catálogo</h2>' +
    "</div>" +
    '<dl class="alcance__resumo">' +
    '<div><dt>Linha</dt><dd>' + esc(linhaRotulo) + "</dd></div>" +
    '<div><dt>Família</dt><dd>' + esc(produto.familia) + "</dd></div>" +
    '<div><dt>Alcance</dt><dd>' + esc(produto.categoriaRotulo) + "</dd></div>" +
    '<div><dt>Uso</dt><dd>Veterinário · Homeopático</dd></div>' +
    "</dl>" +
    '<div class="alcance__especies">' +
    "<h3>Clique em uma espécie para filtrar soluções compatíveis</h3>" +
    '<div class="alcance__chips">' +
    especiesLista
      .map(
        (esp) =>
          '<a class="alcance__chip alcance__chip--especie" data-tema="' + esc(esp) +
          '" href="produtos.html?especie=' + encodeURIComponent(esp) + '">' +
          '<span class="alcance__dot" aria-hidden="true"></span>' +
          esc(ESP_ROTULOS[esp] || esp) +
          "</a>"
      )
      .join("") +
    "</div></div>" +
    fasesAgrupadasHTML +
    "</section>" +

    /* Bloco 2: Orientação Técnica / Bula futura */
    blocoTecnicoHTML +

    /* Bloco 3: Distribuidores integrados na própria página */
    '<section class="ficha-card ficha-card--dist" id="produto-distribuidores" aria-labelledby="dist-prod-titulo">' +
    '<div class="ficha-card__head ficha-card__head--linha">' +
    '<div>' +
    '<p class="eyebrow"><span class="gota" aria-hidden="true"></span>Rede oficial · ' + esc(linhaRotulo) + "</p>" +
    '<h2 id="dist-prod-titulo">Distribuidores para o ' + esc(produto.nome) + "</h2>" +
    '<p class="ficha-card__lead">Selecione seu estado (UF) ou busque sua cidade para falar diretamente com o distribuidor oficial.</p>' +
    "</div>" +
    '<div class="prod-dist__linhas" id="prod-dist-linhas" role="group" aria-label="Alternar linha de distribuidores">' +
    '<button type="button" class="prod-dist__linha' + (linhaAtendimento === "grandes" ? " ativo" : "") + '" data-prod-linha="grandes" aria-pressed="' + (linhaAtendimento === "grandes") + '">Grandes animais</button>' +
    '<button type="button" class="prod-dist__linha' + (linhaAtendimento === "pet" ? " ativo" : "") + '" data-prod-linha="pet" aria-pressed="' + (linhaAtendimento === "pet") + '">Linha Pet</button>' +
    "</div>" +
    "</div>" +
    '<div class="prod-dist__controles">' +
    '<div class="prod-dist__busca">' +
    '<input type="search" id="prod-dist-busca" placeholder="Filtrar por cidade, UF ou distribuidor…" aria-label="Filtrar distribuidores na página" autocomplete="off">' +
    "</div>" +
    '<div class="prod-dist__ufs" id="prod-dist-ufs" role="group" aria-label="Filtrar distribuidores por estado"></div>' +
    "</div>" +
    '<p class="prod-dist__status" id="prod-dist-status" aria-live="polite"></p>' +
    '<div class="prod-dist__grid" id="prod-dist-grid"></div>' +
    '<div class="prod-dist__rodape">' +
    '<button type="button" class="btn btn--primario btn--pequeno" id="prod-dist-ver-todos">Abrir diretório completo ' + setaSVG + "</button>" +
    "</div>" +
    "</section>" +

    '<p class="produto__aviso">Uso veterinário. As informações técnicas completas seguem a bula e o rótulo oficial da Hágil Terapêutica. Consulte sempre o distribuidor ou médico-veterinário responsável antes da aplicação.</p>' +
    "</div>" +

    /* ---------- Coluna lateral comercial ---------- */
    '<aside class="produto-lateral">' +

    '<div class="produto-cta">' +
    '<p class="eyebrow eyebrow--luz"><span class="gota" aria-hidden="true"></span>Atendimento direto</p>' +
    "<h2>Precisa de suporte técnico ou cotação?</h2>" +
    "<p>Fale diretamente com a matriz da Hágil ou localize o distribuidor que atende a sua região com assistência em campo.</p>" +
    '<div class="produto-cta__acoes">' +
    '<a class="btn btn--luz" href="' + esc(waHref) + '" target="_blank" rel="noopener">' + waSVG + " WhatsApp sobre este produto</a>" +
    '<button class="btn btn--fantasma-luz" type="button" data-abrir-distribuidores data-dist-segmento="' + esc(linhaAtendimento) + '">Abrir diretório nacional ' + setaSVG + "</button>" +
    "</div>" +
    '<ul class="produto-cta__telefones">' +
    '<li><a href="tel:+553335211928">(33) 3521-1928</a> · Fixo</li>' +
    '<li><a href="tel:+5533999709559">(33) 99970-9559</a> · WhatsApp</li>' +
    "</ul>" +
    "</div>" +

    (irmaos.length > 0
      ? '<nav class="produto-familia" aria-label="Produtos relacionados">' +
        "<h2>Outras soluções em " + esc(ESP_ROTULOS[produto.especie] || produto.categoriaRotulo) + "</h2>" +
        "<ul>" +
        irmaos
          .map(
            (p) =>
              '<li><a href="produto.html?id=' + encodeURIComponent(p.id) + '">' +
              '<span class="produto-familia__thumb">' +
              '<img src="' + esc(p.imagemCard) + '" alt="" width="64" height="84" loading="lazy" decoding="async">' +
              "</span>" +
              '<span class="produto-familia__info">' +
              "<strong>" + esc(p.nome) + "</strong>" +
              "<span>" + esc(p.categoriaRotulo || "") + "</span>" +
              "</span>" +
              setaSVG +
              "</a></li>"
          )
          .join("") +
        "</ul></nav>"
      : "") +

    '<div class="produto__certs">' +
    '<div class="produto__certs-selos">' +
    '<span class="cert__placa cert__placa--mini"><img src="assets/images/certificacoes/iso-9001-14001.png" alt="Selo ISO 9001 e ISO 14001" width="1026" height="891" loading="lazy" decoding="async"></span>' +
    '<span class="cert__placa cert__placa--mini"><img src="assets/images/certificacoes/ibd.jpeg" alt="Selo IBD, insumo aprovado" width="1043" height="1043" loading="lazy" decoding="async"></span>' +
    "</div>" +
    "<span>ISO 9001 · ISO 14001 · IBD · Reg. MAPA</span>" +
    "</div>" +

    "</aside></div></section>";

  /* ---------- Lógica interativa do bloco de distribuidores embutido ---------- */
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

    const renderizaUfs = () => {
      if (!ufsWrap) return;
      const base = DIST_DADOS.items.filter((i) => i.segmento === seg);
      const counts = {};
      base.forEach((i) => {
        counts[i.uf] = (counts[i.uf] || 0) + 1;
      });
      const ufs = Object.keys(counts).sort();
      ufsWrap.innerHTML =
        `<button type="button" class="prod-uf-chip${ufSel === "" ? " ativo" : ""}" data-uf="" aria-pressed="${ufSel === ""}">Todas (${base.length})</button>` +
        ufs
          .map(
            (u) =>
              `<button type="button" class="prod-uf-chip${ufSel === u ? " ativo" : ""}" data-uf="${u}" aria-pressed="${ufSel === u}">${u} <span>${counts[u]}</span></button>`
          )
          .join("");
    };

    const renderizaCards = () => {
      const encontrados = filtraInline();
      const amostra = encontrados.slice(0, 6);

      if (statusEl) {
        const rotLinha = seg === "pet" ? "Linha Pet" : "Grandes animais";
        const filtroTxt = ufSel ? ` em ${ufSel}` : "";
        statusEl.textContent = encontrados.length
          ? `Exibindo ${amostra.length} de ${encontrados.length} ${encontrados.length === 1 ? "distribuidor" : "distribuidores"} (${rotLinha}${filtroTxt}).`
          : `Nenhum distribuidor encontrado para este filtro (${rotLinha}).`;
      }

      if (gridEl) {
        if (!amostra.length) {
          gridEl.innerHTML =
            '<p class="prod-dist__vazio">Não encontramos distribuidor com sede nesta busca. Abra o diretório completo para consultar representantes de cobertura regional ou fale no WhatsApp da matriz.</p>';
        } else {
          gridEl.innerHTML = amostra
            .map((item) => {
              const telLimpo = item.telefone ? item.telefone.split("/")[0].replace(/\D/g, "") : "";
              const cel = extraiCelularBR(item.telefone);
              const waDist = cel
                ? `<a class="prod-dist-card__wa" href="https://wa.me/${cel}?text=${encodeURIComponent(
                    `Olá! Encontrei seu contato no site da Hágil Terapêutica e gostaria de informações sobre ${produto.nome}.`
                  )}" target="_blank" rel="noopener">WhatsApp ↗</a>`
                : "";
              return `<article class="prod-dist-card">
                <div class="prod-dist-card__topo">
                  <span class="prod-dist-card__uf">${esc(item.uf)}</span>
                  <span class="prod-dist-card__regiao">${esc(item.regiao)}</span>
                </div>
                <h3>${esc(item.nome)}</h3>
                <p class="prod-dist-card__cidade">${esc(item.cidade)}/${esc(item.uf)}${
                item.cobertura > 1 ? ` · cobertura em ${item.cobertura} municípios` : ""
              }</p>
                <div class="prod-dist-card__links">
                  ${telLimpo ? `<a href="tel:+55${telLimpo}">${esc(item.telefone)}</a>` : ""}
                  ${waDist}
                  ${item.email ? `<a href="mailto:${esc(item.email)}">${esc(item.email)}</a>` : ""}
                </div>
              </article>`;
            })
            .join("");
        }
      }

      if (btnVerTodos) {
        btnVerTodos.innerHTML =
          `Abrir diretório completo (${encontrados.length}) ` + setaSVG;
      }
    };

    if (linhasWrap) {
      linhasWrap.addEventListener("click", (e) => {
        const b = e.target.closest("[data-prod-linha]");
        if (!b || b.dataset.prodLinha === seg) return;
        seg = b.dataset.prodLinha;
        ufSel = "";
        linhasWrap.querySelectorAll("[data-prod-linha]").forEach((el) => {
          const ativo = el === b;
          el.classList.toggle("ativo", ativo);
          el.setAttribute("aria-pressed", String(ativo));
        });
        renderizaUfs();
        renderizaCards();
      });
    }

    if (ufsWrap) {
      ufsWrap.addEventListener("click", (e) => {
        const b = e.target.closest("[data-uf]");
        if (!b) return;
        ufSel = b.dataset.uf;
        renderizaUfs();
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

    renderizaUfs();
    renderizaCards();
  }
})();
