/* Ink Ridges nas faixas de papel da Hágil. O céu, as serras e o bando
   compartilham as mesmas coordenadas. O conteúdo da página fica acima da pintura. */
import {
  birdsAt, criarPintorGL, damp, hash2, ink, inkScaleFor, layerAt, moonFor,
  paintAt, scrollDrop, sunBloom
} from "./ink-ridges.js";
import { granularPapel, pintarEmPapel } from "./tinta-papel.js";

const ALVOS = [
  ".especies", ".campanhas", ".destaques", ".prova", ".conteudo", ".rede",
  ".chamada", ".rodape", ".catalogo-recortes", ".catalogo-vitrine",
  ".catalogo", ".produto-hero", ".produto-corpo"
].join(", ");
const ESTILO = {
  n: 4, horizon: .62, mist: .6, drift: .05, parallax: .03, paintIn: 2.6,
  scrollDepth: .35, glow: .45, clouds: .35, grain: .46, birdsEvery: 14
};
const CAMADAS = Array.from({ length: ESTILO.n }, (_, i) => layerAt(i, ESTILO.n, ESTILO.horizon));
const FPS = 24;
const ESCALA = Math.min(1, (devicePixelRatio || 1) * .8);
const limitar = (v, min = 0, max = 1) => Math.max(min, Math.min(max, v));
const movimentoReduzido = matchMedia("(prefers-reduced-motion: reduce)");
const visiveis = new Set();
const cenas = new Map();
let pintor;
let raf = 0;
let congelado = null;

let pronto;
const api = {
  pronto: new Promise(resolve => { pronto = resolve; }),
  estilo: "colinas-em-tinta", modo: "desligado", escala: ESCALA, quadros: 0, secoes: [],
  get renderizador() { return pintor?.disponivel ? "webgl2" : "papel"; },
  get pendentes() {
    return [...visiveis].filter(c => c.suja ||
      (api.modo === "animado" && congelado === null && c.tempo < ESTILO.paintIn)).length;
  },
  congela(segundos) {
    const t = Number(segundos);
    congelado = Number.isFinite(t) ? Math.max(0, t) : 0;
    atualizar(); return api.quadros;
  },
  solta() { congelado = null; atualizar(); return api.quadros; }
};
window.HAGIL_FUNDOS = api;

const amostra = document.createElement("canvas");
amostra.width = amostra.height = 1;
const cores = amostra.getContext("2d", { willReadFrequently: true });
function lerCor(css) {
  cores.clearRect(0, 0, 1, 1);
  cores.fillStyle = css;
  cores.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = cores.getImageData(0, 0, 1, 1).data;
  return a ? [r / 255, g / 255, b / 255] : null;
}
function temaDaSecao(el) {
  let paper;
  for (let pai = el; pai && !paper; pai = pai.parentElement) {
    paper = lerCor(getComputedStyle(pai).backgroundColor);
  }
  paper ??= [1, 1, 1];
  const css = getComputedStyle(el);
  const night = moonFor("auto", paper);
  const tinta = lerCor("rgb(" + css.getPropertyValue("--serra-tinta") + ")");
  return {
    paper, ink: tinta, inkScale: inkScaleFor(paper), moon: night,
    sunColor: night ? tinta : lerCor(css.getPropertyValue("--serra-astro").trim()),
    sun: [.80, .76, .07, Number(night || el.matches(".especies, .catalogo-vitrine, .produto-hero, .rede"))]
  };
}

// Uma sequência por semente mantém as travessias e pausas reproduzíveis em
// capturas, com duração, direção e intervalo variados como no componente.
function criarVoos(seed) {
  let duracao = 0;
  const voos = Array.from({ length: 8 }, (_, i) => {
    const inicio = duracao;
    const duration = 9 + 3 * hash2(seed, i);
    duracao += duration + ESTILO.birdsEvery * (.6 + .8 * hash2(i + 17, seed));
    return { inicio, duration, dir: hash2(i, seed + 11) < .5 ? 1 : -1,
      count: 5, layer: 1, seed: Math.floor(hash2(seed + 3, i + 7) * 1000) };
  });
  return { duracao, voos };
}

function prepararQuadro(c, r, t, estatico) {
  const p = estatico ? 1 : limitar(t / ESTILO.paintIn);
  const h = r.height;
  // O cabeçalho fixo cobre o alto dessas faixas curtas; antecipa a janela de
  // rolagem para que a crista encubra o disco ainda à vista do visitante.
  const antes = Math.min(72, h * .30);
  const drop = estatico ? 0 : scrollDrop(antes - r.top, h * .38, ESTILO.scrollDepth);
  const f = {
    ...ESTILO, ...c.tema, seed: c.seed, layers: CAMADAS, aspect: c.canvas.width / c.canvas.height,
    time: estatico ? 0 : t, drift: estatico ? 0 : ESTILO.drift, drop, shift: c.ponteiro,
    paint: CAMADAS.map((_, i) => ink(paintAt(p, i, ESTILO.n))), paintAll: p, sunGrow: sunBloom(p),
    birds: [], birdLayer: -1, birdDir: 1, birdAlpha: 0
  };
  const tVoo = t - ESTILO.paintIn - 1.5;
  if (!estatico && tVoo >= 0) {
    const fase = tVoo % c.bandos.duracao;
    const travessia = c.bandos.voos.find(v => fase >= v.inicio && fase < v.inicio + v.duration);
    if (travessia) {
      // A crista distante deixa o bando acima dos títulos no recorte estreito.
      const voo = r.width < 640 ? { ...travessia, layer: 0 } : travessia;
      const bando = birdsAt(voo, fase - voo.inicio, f);
      for (const b of bando.birds) {
        b.size = Math.max(4.9 / h, b.size * 1.32);
        if (r.width < 640) b.y = Math.min(.95, b.y + .14);
      }
      f.birds = bando.birds; f.birdLayer = voo.layer; f.birdDir = voo.dir; f.birdAlpha = bando.alpha;
    }
  }
  return f;
}

function quadro(agora) {
  raf = 0;
  if (document.hidden || !visiveis.size) return;
  if (pintor === undefined) pintor = criarPintorGL(atualizar);
  const estatico = api.modo === "estatico";
  const animar = !estatico && congelado === null;
  for (const c of visiveis) {
    const dt = c.anterior === null ? 0 : (agora - c.anterior) / 1000;
    c.anterior = animar ? agora : null;
    if (animar) c.tempo += dt;
    const t = estatico ? 0 : congelado ?? c.tempo;
    const passo = Math.floor(t * FPS);
    if (!c.suja && passo === c.passo && !c.geometria) continue;
    const dtPonteiro = limitar(t - (c.ultimoT ?? t), 0, .15);
    for (let i = 0; i < 2; i++) {
      c.ponteiro[i] = estatico ? 0 : damp(c.ponteiro[i], c.alvo[i], 6, dtPonteiro);
    }
    c.ultimoT = t;
    if (c.geometria) {
      c.rect = c.canvas.getBoundingClientRect();
      c.geometria = false;
    }
    const r = c.rect;
    if (!r.width || !r.height) continue;
    const w = Math.max(1, Math.round(c.canvas.clientWidth * ESCALA));
    const h = Math.max(1, Math.round(c.canvas.clientHeight * ESCALA));
    if (w !== c.canvas.width || h !== c.canvas.height) {
      c.canvas.width = w;
      c.canvas.height = h;
      c.aguadas = null;
    }
    if (!c.tema) c.tema = temaDaSecao(c.el);
    const f = prepararQuadro(c, r, t, estatico);
    const escala = pintor?.pintar(c.ctx, f, animar && dt > 0 ? agora : null);
    if (!escala) pintarEmPapel(c.ctx, f, c);
    else if (escala < 1) granularPapel(c.ctx, f.grain);
    c.suja = false;
    c.passo = passo;
    api.quadros++;
  }
  if (animar) agendar();
}

function agendar() {
  if (!raf && !document.hidden && visiveis.size) raf = requestAnimationFrame(quadro);
}
function atualizar() {
  for (const c of visiveis) c.suja = true;
  agendar();
}

function iniciar() {
  const io = new IntersectionObserver(entradas => {
    for (const e of entradas) {
      const c = cenas.get(e.target);
      if (e.isIntersecting) {
        c.suja = c.geometria = true;
        visiveis.add(c);
      } else {
        visiveis.delete(c);
        c.aguadas = null;
        c.anterior = null;
        c.ponteiro.fill(0); c.alvo.fill(0);
      }
    }
    agendar();
  });
  const ro = new ResizeObserver(entradas => {
    for (const e of entradas) cenas.get(e.target).geometria = true;
    agendar();
  });
  function trocarTema() {
    for (const c of cenas.values()) { c.tema = null; c.aguadas = null; }
    atualizar();
  }
  const mo = new MutationObserver(trocarTema);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ["style", "data-theme"] });
  for (const [i, el] of [...document.querySelectorAll(ALVOS)].entries()) {
    if (el.dataset.fundo === "nenhum") continue;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    canvas.className = "fundo-campo";
    canvas.setAttribute("aria-hidden", "true");
    el.classList.add("tem-fundo-campo");
    el.prepend(canvas);
    const seed = 7 + 11 * i;
    const c = { el, canvas, ctx, seed, bandos: criarVoos(seed), tempo: 0, anterior: null,
      ponteiro: [0, 0], alvo: [0, 0], suja: true, geometria: true };
    cenas.set(canvas, c);
    api.secoes.push({ classe: el.classList[0], escala: ESCALA });
    io.observe(canvas); ro.observe(canvas);
    mo.observe(el, { attributes: true, attributeFilter: ["style", "data-theme"] });
    el.addEventListener("pointermove", e => {
      if (!visiveis.has(c) || movimentoReduzido.matches || e.pointerType === "touch") return;
      const r = c.rect;
      if (!r || !r.height) return;
      c.alvo[0] = (limitar((e.clientX - r.left) / r.width) - .5) * ESTILO.parallax;
      c.alvo[1] = (.5 - limitar((e.clientY - r.top) / r.height)) * ESTILO.parallax;
    }, { passive: true });
    el.addEventListener("pointerleave", () => c.alvo.fill(0));
  }
  const definirModo = () => {
    api.modo = movimentoReduzido.matches ? "estatico" : "animado";
    for (const c of cenas.values()) {
      c.suja = c.geometria = true;
      c.anterior = null;
      c.alvo.fill(0); c.ponteiro.fill(0);
    }
    atualizar();
  };
  definirModo();
  movimentoReduzido.addEventListener("change", definirModo);
  matchMedia("(prefers-color-scheme: dark)").addEventListener("change", trocarTema);
  window.addEventListener("scroll", () => {
    if (movimentoReduzido.matches) return;
    for (const c of visiveis) c.geometria = true;
    agendar();
  }, { passive: true });
  document.addEventListener("visibilitychange", () => {
    for (const c of visiveis) c.anterior = null;
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else atualizar();
  });
}

if (cores && !navigator.connection?.saveData) iniciar();
requestAnimationFrame(() => pronto(api));
