/* Colinas em tinta. A paisagem ocupa a cabeceira de cada folha, com uma
   aguada mais leve no lado do texto. A geometria fica pronta uma vez.
   Só a entrada das camadas e a rolagem pedem novos quadros. */
const ALVOS = [
  ".especies", ".campanhas", ".destaques", ".prova", ".conteudo", ".rede",
  ".chamada", ".rodape", ".catalogo-recortes", ".catalogo-vitrine",
  ".catalogo", ".produto-hero", ".produto-corpo"
].join(", ");
const LARGURA = 1200;
const ALTURA = 320;
const ESCALA = .75;
const DURACAO = 2.8;
const OPACIDADE_GRAO = .22;
const limitar = (n, min = 0, max = 1) => Math.max(min, Math.min(max, n));
const suavizar = (n) => n * n * (3 - 2 * n);
const reduzido = matchMedia("(prefers-reduced-motion: reduce)");
const cenas = [];
const visiveis = new Set();
let congelado = null;
let raf = 0;
let anterior = null;

let pronto;
const api = {
  pronto: new Promise((resolve) => { pronto = resolve; }),
  estilo: "colinas-em-tinta",
  modo: "desligado",
  quadros: 0,
  escala: ESCALA,
  secoes: [],
  get pendentes() {
    return [...visiveis].filter(c => c.suja ||
      (congelado === null && api.modo === "animado" && c.tempo < DURACAO)).length;
  },
  congela(segundos) {
    congelado = limitar(Number(segundos) || 0, 0, DURACAO);
    atualizar();
    return api.quadros;
  },
  solta() {
    congelado = null;
    atualizar();
    return api.quadros;
  }
};
window.HAGIL_FUNDOS = api;

// Ruído contínuo em várias escalas. A mesma semente mantém o perfil das
// colinas quando o visitante redimensiona a página ou filtra o catálogo.
function amostra(n, semente) {
  const v = Math.sin(n * 127.1 + semente * 311.7) * 43758.5453;
  return v - Math.floor(v);
}

// Uma amostra fixa de papel para todas as aguadas, inclusive o quadro parado.
function criarGrao() {
  const papel = document.createElement("canvas");
  papel.width = papel.height = 128;
  const ctx = papel.getContext("2d");
  if (!ctx) return null;
  const imagem = ctx.createImageData(papel.width, papel.height);
  const pixels = imagem.data;
  for (let i = 0; i < pixels.length; i += 4) {
    const variacao = amostra(i / 4, 83) * 2 - 1;
    const tom = variacao < 0 ? 0 : 255;
    pixels.fill(tom, i, i + 3);
    pixels[i + 3] = 255 * OPACIDADE_GRAO * variacao * variacao;
  }
  ctx.putImageData(imagem, 0, 0);
  return ctx.createPattern(papel, "repeat");
}

function ruido(x, passo, semente) {
  const pos = x / passo;
  const i = Math.floor(pos);
  const a = amostra(i, semente);
  return a + (amostra(i + 1, semente) - a) * suavizar(pos - i);
}

function criarSerra(indice, semente) {
  const crista = new Path2D();
  const pigmento = new Path2D();
  const veios = new Path2D();
  const borda = [];
  const s = semente + indice * 47;
  const base = 122 + indice * 39;
  for (let x = -12; x <= LARGURA + 12; x += 3) {
    const relevo = ruido(x, 153, s) * 53 + ruido(x, 59, s + 1) * 19
      + ruido(x, 17, s + 2) * 6 + amostra(x, s) * 2.4;
    const encosta = 30 * Math.sin(x / 210 + s) - 30 * x / LARGURA;
    const y = base + encosta - relevo;
    borda.push(y);
    if (borda.length === 1) crista.moveTo(x, y);
    else crista.lineTo(x, y);
  }
  const massa = new Path2D(crista);
  massa.lineTo(LARGURA + 12, ALTURA + 18);
  massa.lineTo(-12, ALTURA + 18);
  massa.closePath();

  // Pincel seco: traços quebrados descem pela encosta. A densidade varia
  // ao longo de cada serra e deixa faixas de papel entre as aguadas.
  borda.forEach((y, i) => {
    const x = -12 + i * 3;
    const peso = ruido(x, 71, s + 7);
    if (amostra(i, s + 9) > .39 + peso * .54) return;
    const h = (5 + 30 * peso) * amostra(i, s + 11);
    const dx = 2 + h * .45;
    pigmento.moveTo(x, y);
    pigmento.lineTo(x + 2.6, y + 1);
    pigmento.lineTo(x - dx, y + h);
    pigmento.closePath();
    veios.moveTo(x - dx - 1, y + h + 2);
    veios.lineTo(x - dx - 4, y + h + 7);
  });
  return { crista, massa, pigmento, veios, base };
}

function aguada(ctx, y, tinta, intensidade) {
  const g = ctx.createLinearGradient(0, y - 87, 0, y + 63);
  for (const [p, a] of [[0, .9], [.35, 1], [.66, .55], [.88, .12], [1, 0]]) {
    g.addColorStop(p, `rgba(${tinta},${a * intensidade})`);
  }
  return g;
}

function pintar(cena, tempo, deslocamento) {
  const { canvas, ctx, serras, tinta, disco, grao } = cena;
  const largura = canvas.clientWidth;
  const altura = canvas.clientHeight;
  if (!largura || !altura) return;
  const w = Math.max(1, Math.round(largura * ESCALA));
  const h = Math.max(1, Math.round(altura * ESCALA));
  if (canvas.width !== w || canvas.height !== h) {
    canvas.width = w;
    canvas.height = h;
  }
  // No celular o recorte mantém a escala do pincel e o disco circular.
  const janela = limitar(largura, 670, LARGURA);
  const esquerda = LARGURA - janela;
  ctx.setTransform(w / janela, 0, 0, h / ALTURA, -esquerda * w / janela, 0);
  ctx.clearRect(esquerda, 0, janela, ALTURA);

  if (disco && tempo > 1.65) {
    const entrada = suavizar(limitar((tempo - 1.65) / .95));
    const x = esquerda + janela * .84;
    const y = 49 + deslocamento * 11;
    const raio = 22 * (.87 + .13 * entrada);
    ctx.beginPath();
    ctx.ellipse(x, y, raio, raio * (w / janela) / (h / ALTURA), 0, 0, Math.PI * 2);
    ctx.fillStyle = disco;
    ctx.globalAlpha = entrada * .68;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  serras.forEach((serra, i) => {
    const p = suavizar(limitar((tempo - i * .29) / 1.55));
    if (p === 0) return;
    ctx.save();
    if (p < 1) {
      // A ponta irregular revela cada aguada como uma pincelada.
      const limite = esquerda - 16 + (janela + 32) * p;
      ctx.beginPath();
      ctx.moveTo(esquerda - 20, -20);
      for (let y = -20; y <= ALTURA + 20; y += 6) {
        ctx.lineTo(limite + 11 * ruido(y, 22, i + 5), y);
      }
      ctx.lineTo(esquerda - 20, ALTURA + 20);
      ctx.closePath();
      ctx.clip();
    }
    ctx.translate(0, deslocamento * (11 - i * 2.7));
    ctx.fillStyle = aguada(ctx, serra.base, tinta, .22 + i * .058);
    ctx.fill(serra.massa);
    ctx.strokeStyle = `rgba(${tinta},.16)`;
    ctx.lineWidth = .8;
    ctx.stroke(serra.crista);
    ctx.fillStyle = `rgba(${tinta},.105)`;
    ctx.fill(serra.pigmento);
    ctx.strokeStyle = `rgba(${tinta},.085)`;
    ctx.stroke(serra.veios);
    ctx.restore();
  });

  // O grão só adere à tinta já pintada. Em pixels do canvas ele mantém
  // a mesma escala no celular e no desktop, sem cintilar na rolagem.
  if (grao) {
    ctx.save();
    ctx.resetTransform();
    ctx.globalCompositeOperation = "source-atop";
    ctx.fillStyle = grao;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  const mascara = ctx.createLinearGradient(esquerda, 0, LARGURA, 0);
  mascara.addColorStop(0, "rgba(0,0,0,.035)");
  mascara.addColorStop(.38, "rgba(0,0,0,.11)");
  mascara.addColorStop(.68, "rgba(0,0,0,.76)");
  mascara.addColorStop(1, "#000");
  ctx.globalCompositeOperation = "destination-in";
  ctx.fillStyle = mascara;
  ctx.fillRect(esquerda, 0, janela, ALTURA);
  ctx.globalCompositeOperation = "source-over";
}

function quadro(agora) {
  raf = 0;
  if (document.hidden) return;
  const delta = anterior === null ? 0 : limitar((agora - anterior) / 1000, 0, .1);
  anterior = agora;
  let continua = false;
  for (const cena of visiveis) {
    const estatico = api.modo === "estatico";
    if (!estatico && congelado === null) cena.tempo = Math.min(DURACAO, cena.tempo + delta);
    const tempo = estatico ? DURACAO : congelado ?? cena.tempo;
    const topo = cena.canvas.getBoundingClientRect().top;
    const deslocamento = estatico ? 0 : limitar(topo / innerHeight, -1, 1);
    if (cena.suja || cena.ultimoTempo !== tempo || cena.ultimoDesl !== deslocamento) {
      pintar(cena, tempo, deslocamento);
      cena.ultimoTempo = tempo;
      cena.ultimoDesl = deslocamento;
      cena.suja = false;
      api.quadros++;
    }
    if (!estatico && congelado === null && tempo < DURACAO) continua = true;
  }
  if (continua) agendar();
  else anterior = null;
}

function agendar() {
  if (!raf && !document.hidden && visiveis.size) raf = requestAnimationFrame(quadro);
}

function atualizar() {
  for (const cena of visiveis) cena.suja = true;
  agendar();
}

function iniciar() {
  const porCanvas = new Map();
  const grao = criarGrao();
  for (const [i, el] of [...document.querySelectorAll(ALVOS)].entries()) {
    if (el.dataset.fundo === "nenhum") continue;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    canvas.className = "fundo-campo";
    canvas.setAttribute("aria-hidden", "true");
    el.classList.add("tem-fundo-campo");
    el.prepend(canvas);
    const css = getComputedStyle(el);
    const cena = {
      canvas, ctx, grao, tempo: 0, suja: true,
      tinta: css.getPropertyValue("--serra-tinta").trim(),
      disco: el.matches(".especies, .rede, .catalogo-vitrine, .produto-hero")
        ? css.getPropertyValue("--serra-astro").trim() : null,
      serras: Array.from({ length: 4 }, (_, j) => criarSerra(j, i * 29 + 7))
    };
    cenas.push(cena);
    porCanvas.set(canvas, cena);
    api.secoes.push({ classe: el.classList[0], escala: ESCALA });
  }
  if (!cenas.length) return;
  const io = new IntersectionObserver((entradas) => {
    for (const e of entradas) {
      const cena = porCanvas.get(e.target);
      if (e.intersectionRatio >= .2) visiveis.add(cena);
      else visiveis.delete(cena);
    }
    agendar();
  }, { threshold: .2 });
  const ro = new ResizeObserver((entradas) => {
    for (const e of entradas) porCanvas.get(e.target).suja = true;
    agendar();
  });
  const definirModo = () => {
    api.modo = reduzido.matches ? "estatico" : "animado";
    for (const cena of cenas) cena.suja = true;
    atualizar();
  };
  definirModo();
  for (const { canvas } of cenas) {
    io.observe(canvas);
    ro.observe(canvas);
  }
  reduzido.addEventListener("change", definirModo);
  window.addEventListener("scroll", agendar, { passive: true });
  document.addEventListener("visibilitychange", () => {
    anterior = null;
    if (document.hidden) {
      cancelAnimationFrame(raf);
      raf = 0;
    } else agendar();
  });
}

if (!navigator.connection?.saveData) iniciar();
requestAnimationFrame(() => pronto(api));
