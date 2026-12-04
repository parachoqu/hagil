/* Colinas em tinta. A paisagem ocupa a cabeceira de cada folha, com uma
   aguada mais leve no lado do texto. A geometria fica pronta uma vez.
   O céu usa um segundo canvas: a deriva das nuvens e o voo do bando
   continuam sem redesenhar a tinta e o grão das quatro serras. */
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
const TOPO_SERRAS = 62;
const ALTURA_SERRAS = .80;
const CICLO_BANDO = 14; // segundos entre duas travessias
const DURACAO_VOO = 7.8;
const FPS_CEU = 24;
// Distâncias ao líder, em pixels de referência. As duas filas abrem um V.
const FORMACAO = [[0, 0], [26, -9], [48, -18], [31, 10], [58, 18]];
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
    const tempo = Number(segundos);
    congelado = Number.isFinite(tempo) ? Math.max(0, tempo) : 0;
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
  return { crista, massa, pigmento, veios, base, borda };
}

function aguada(ctx, y, tinta, intensidade) {
  const g = ctx.createLinearGradient(0, y - 87, 0, y + 63);
  for (const [p, a] of [[0, .9], [.35, 1], [.66, .55], [.88, .12], [1, 0]]) {
    g.addColorStop(p, `rgba(${tinta},${a * intensidade})`);
  }
  return g;
}

function prepararCanvas(ctx, vista) {
  const { w, h, janela, esquerda } = vista;
  if (ctx.canvas.width !== w || ctx.canvas.height !== h) {
    ctx.canvas.width = w;
    ctx.canvas.height = h;
  }
  ctx.resetTransform();
  ctx.clearRect(0, 0, w, h);
  ctx.setTransform(w / janela, 0, 0, h / ALTURA, -esquerda * w / janela, 0);
}

function pintarSerras(cena, vista, tempo, deslocamento) {
  const { ctx, serras, tinta } = cena;
  const { esquerda, janela } = vista;
  prepararCanvas(ctx, vista);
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
    ctx.translate(0, TOPO_SERRAS + deslocamento * (11 - i * 2.7));
    ctx.scale(1, ALTURA_SERRAS);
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

  acabamento(ctx, vista, cena.grao);
}

function acabamento(ctx, { w, h, esquerda, janela }, grao) {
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

// O disco segue a rolagem local da seção. O recorte usa a mesma silhueta
// e a mesma transformação da serra distante, até nas partes translúcidas.
function pintarAstro(cena, vista, tempo, deslocamento, ocaso) {
  if (!cena.disco || tempo <= 1.65 || ocaso >= 1) return;
  const ctx = cena.ceu;
  const serra = cena.serras[0];
  const x = vista.esquerda + vista.janela * .84;
  const crista = TOPO_SERRAS + serra.borda[Math.round((x + 12) / 3)] * ALTURA_SERRAS;
  const entrada = suavizar(limitar((tempo - 1.65) / .95));
  const rx = Math.min(22, 34 / vista.aspecto) * (.87 + .13 * entrada);
  const ry = rx * vista.aspecto;
  const alto = Math.min(65, crista - ry - 9);
  const y = alto + (crista + ry + 18 - alto) * ocaso + deslocamento * 11;
  ctx.save();
  ctx.globalAlpha = entrada * .78;
  ctx.fillStyle = cena.disco;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.globalCompositeOperation = "destination-out";
  ctx.translate(0, TOPO_SERRAS + deslocamento * 11);
  ctx.scale(1, ALTURA_SERRAS);
  ctx.fill(serra.massa);
  ctx.restore();
}

// Faixas de aguada com pontas afiladas. Cada faixa só volta ao início
// depois de sair inteira do quadro, inclusive no recorte do celular.
const FAIXA_NUVEM = new Path2D(
  "M -1 .18 Q -.78 -.16 -.59 -.1 Q -.37 -.82 -.11 -.58 " +
  "Q .08 -1 .32 -.5 Q .47 -.45 .59 -.18 Q .78 -.22 1 .12 " +
  "Q .68 .24 .44 .3 Q .15 .76 -.06 .48 Q -.39 .7 -.64 .35 Z"
);

function pintarNuvens(cena, vista, tempo, deslocamento) {
  const ctx = cena.ceu;
  const entrada = suavizar(limitar(tempo / 1.3));
  for (const nuvem of cena.nuvens) {
    const raio = vista.janela * nuvem.largura;
    const volta = vista.janela + 2 * raio;
    const x = vista.esquerda - raio +
      (nuvem.inicio * vista.janela + raio + tempo * nuvem.vento) % volta;
    const y = nuvem.y + 2.2 * Math.sin(tempo * .23 + nuvem.inicio * 8) + deslocamento * 4;
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(raio, nuvem.altura);
    const tinta = ctx.createRadialGradient(0, 0, .06, 0, 0, 1);
    tinta.addColorStop(0, `rgba(${cena.tinta},.27)`);
    tinta.addColorStop(.52, `rgba(${cena.tinta},.15)`);
    tinta.addColorStop(1, `rgba(${cena.tinta},0)`);
    ctx.globalAlpha = entrada;
    ctx.fillStyle = tinta;
    ctx.fill(FAIXA_NUVEM);
    // Filete de luz: cruza o disco quando a nuvem passa pela sua frente.
    ctx.translate(-.1, .26);
    ctx.scale(.78, .43);
    const luz = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
    luz.addColorStop(0, "rgba(248,247,229,.53)");
    luz.addColorStop(1, "rgba(248,247,229,0)");
    ctx.fillStyle = luz;
    ctx.fill(FAIXA_NUVEM);
    ctx.restore();
  }
}

function pintarBando(cena, vista, tempo) {
  const voo = tempo - cena.primeiroVoo;
  const fase = voo % CICLO_BANDO;
  if (voo < 0 || fase >= DURACAO_VOO) return;
  const ctx = cena.ceu;
  const p = fase / DURACAO_VOO;
  const escala = limitar(vista.largura / 1150, .82, 1.30) * vista.janela / vista.largura;
  const x = vista.esquerda + vista.janela + 12 * escala - p * (vista.janela + 90 * escala);
  // O voo ganha altura nas telas estreitas para passar acima do título.
  const alturaVoo = Math.min(57, vista.largura * .075);
  const y = alturaVoo + 14 * Math.sin(Math.PI * p) + 6 * Math.sin(p * 5 + cena.primeiroVoo);
  ctx.fillStyle = `rgb(${cena.tinta})`;
  FORMACAO.forEach(([dx, dy], i) => {
    const px = x + dx * escala;
    const batida = Math.sin(tempo * (6.2 + i * .22) + i * 1.9);
    const asa = 8.3 + batida * .9 - i * .27;
    const ponta = -2.8 - batida * 3.8;
    const dobra = -3.3 + batida * 1.8;
    ctx.save();
    ctx.translate(px, y + (dy + 2.2 * Math.sin(tempo * 1.6 + i)) * escala * vista.aspecto);
    ctx.scale(escala, escala * vista.aspecto);
    // A formação continua legível ao atravessar a parte mais clara da aguada.
    ctx.globalAlpha = .31 + .58 * suavizar(limitar((px - vista.esquerda) / vista.janela));
    ctx.beginPath();
    ctx.moveTo(-asa, ponta);
    ctx.quadraticCurveTo(-asa * .46, dobra, 0, .4);
    ctx.quadraticCurveTo(asa * .48, dobra - .5, asa, ponta + .5);
    ctx.quadraticCurveTo(asa * .47, dobra + 2.7, 0, 2.3);
    ctx.quadraticCurveTo(-asa * .48, dobra + 2.5, -asa, ponta);
    ctx.fill();
    ctx.restore();
  });
}

function quadro(agora) {
  raf = 0;
  if (document.hidden) return;
  const delta = anterior === null ? 0 : limitar((agora - anterior) / 1000, 0, .1);
  anterior = agora;
  const estatico = api.modo === "estatico";
  const animar = !estatico && congelado === null;
  for (const cena of visiveis) {
    if (animar) cena.tempo += delta;
    // A versão de movimento reduzido já abre com o céu e a pintura prontos.
    const tempo = estatico ? 5.2 : congelado ?? cena.tempo;
    const tinta = Math.min(DURACAO, tempo);
    const r = cena.canvas.getBoundingClientRect();
    if (!r.width || !r.height) continue;
    const deslocamento = estatico ? 0 : limitar(r.top / innerHeight, -1, 1);
    const ocaso = estatico ? 0 : suavizar(limitar((Math.min(72, r.height * .30) - r.top) / (r.height * .29)));
    const repintar = cena.suja || cena.ultimaTinta !== tinta || cena.ultimoDesl !== deslocamento;
    const passoCeu = Math.floor(tempo * FPS_CEU);
    if (!repintar && cena.ultimoPasso === passoCeu && cena.ultimoOcaso === ocaso) continue;

    const largura = cena.canvas.clientWidth;
    const w = Math.max(1, Math.round(largura * ESCALA));
    const h = Math.max(1, Math.round(cena.canvas.clientHeight * ESCALA));
    const janela = limitar(largura, 670, LARGURA);
    const vista = { w, h, largura, janela, esquerda: LARGURA - janela, aspecto: (w / janela) / (h / ALTURA) };
    if (repintar) pintarSerras(cena, vista, tinta, deslocamento);
    prepararCanvas(cena.ceu, vista);
    pintarAstro(cena, vista, tinta, deslocamento, ocaso);
    pintarNuvens(cena, vista, tempo, deslocamento);
    acabamento(cena.ceu, vista, cena.grao);
    pintarBando(cena, vista, tempo);
    cena.ultimaTinta = tinta;
    cena.ultimoDesl = deslocamento;
    cena.ultimoPasso = passoCeu;
    cena.ultimoOcaso = ocaso;
    cena.suja = false;
    api.quadros++;
  }
  if (animar && visiveis.size) agendar();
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
    const fundoCeu = document.createElement("canvas");
    const ceu = fundoCeu.getContext("2d");
    if (!ctx || !ceu) continue;
    fundoCeu.className = "ceu-campo";
    fundoCeu.setAttribute("aria-hidden", "true");
    canvas.className = "fundo-campo";
    canvas.setAttribute("aria-hidden", "true");
    el.classList.add("tem-fundo-campo");
    el.prepend(fundoCeu, canvas);
    const css = getComputedStyle(el);
    const cena = {
      canvas, ctx, ceu, grao, tempo: 0, suja: true,
      primeiroVoo: 1.20 + amostra(i, 13) * .65,
      nuvens: [.72, .23, .94, .48].map((inicio, j) => ({
        inicio: inicio + .08 * amostra(i, j + 22),
        y: [52, 30, 85, 133][j] + 9 * amostra(i, j + 15),
        largura: .11 + .09 * amostra(j, i + 31),
        altura: j === 3 ? 15 : 6 + 5 * amostra(i, j + 5),
        vento: 4.8 + 4 * amostra(j, i + 17)
      })),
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
