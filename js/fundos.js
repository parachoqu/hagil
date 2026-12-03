/* ============================================================
   Fundos compostos: pasto ao vento, no fim da tarde.

   Um estilo só para todas as seções. Cada folha é um pedaço do mesmo
   pasto visto de cima: touceiras de capim em traço limpo, na cor da
   seção (mais claras nas folhas escuras, mais escuras nas claras), com
   manchas de capim mais ralo e mais denso, como falhas de pasto. Um
   vento só atravessa o site inteiro, em coordenadas da página: rajadas
   largas deitam o capim na direção do vento e as pontas deitadas pegam
   o sol baixo num brilho fino de dourado (o das embalagens). Por cima,
   a luz do sol no canto superior direito de cada folha, com posição e
   raio fixos em px.

   Movimento:
     - deriva: o chão desliza devagar na direção do vento e as rajadas
       atravessam a cerca de 50 px/s; entre elas, o capim balança de leve;
     - rolagem: o chão anda 85% da rolagem (fica atrás do conteúdo) e as
       pontas, mais perto da câmera, abrem-se a partir do centro da tela
       (perspectiva de cima): ao rolar, o capim gira de leve;
     - movimento reduzido: um quadro parado, sem parallax.

   Desenho: um contexto WebGL só (three.js, js/vendor/). O capim é um
   InstancedBufferGeometry de uma folha-modelo; touceira, folha e célula
   saem do índice da instância no shader, então o campo é estável no
   mundo e não há buffer por seção. Cada seção visível desenha só a
   faixa que está na tela (mais 160px) e a copia para o próprio canvas
   2D (.fundo-campo, primeiro filho, abaixo do conteúdo), sempre na
   mesma escala. A cor-base continua no CSS: sem WebGL, com economia de
   dados ou antes de carregar, fica a cor chapada.

   Intensidade e ritmo: tokens --fundo-* em css/nucleo.css.
   Teste: window.HAGIL_FUNDOS = { pronto, estilo, modo, quadros, escala,
   folhas, secoes, congela(t), solta() }.
   ============================================================ */

const ALVOS = [
  ".especies", ".campanhas", ".destaques", ".prova", ".conteudo", ".rede",
  ".chamada", ".rodape", ".catalogo-recortes", ".catalogo-vitrine",
  ".catalogo", ".produto-hero", ".produto-corpo"
].join(", ");

const ESCALA = 0.75;   // pixels de render por pixel CSS, igual em todas as seções
const MARGEM = 160;    // px desenhados além da tela
const CEL = 24;        // px entre touceiras
const FOLHAS = 6;      // folhas por touceira, no máximo
const ALCANCE = 80;    // px que uma folha alcança fora da própria célula
const T0 = 37;         // s: o quadro parado e o primeiro quadro animado
const ATRASO = 0.15;   // o chão fica 15% atrás da rolagem
const ANGULO_VENTO = 8 * Math.PI / 180;
// Da esquerda para a direita, levemente descendo (y da página para baixo).
const VENTO = [Math.cos(ANGULO_VENTO), Math.sin(ANGULO_VENTO)];

let resolvePronto;
let congelado = null;
let redesenha = () => {};
const api = {
  pronto: new Promise((r) => { resolvePronto = r; }),
  estilo: "capim",
  modo: "desligado",
  quadros: 0,
  escala: 0,
  folhas: 0,
  secoes: [],
  pendentes: 0,
  // Quadros determinísticos para validadores e capturas: o tempo do vento
  // fica parado em t (segundos) até solta().
  congela(t) {
    congelado = Number(t) || 0;
    redesenha();
    return api.quadros;
  },
  solta() {
    congelado = null;
    redesenha();
    return api.quadros;
  }
};
window.HAGIL_FUNDOS = api;

const temWebGL = () => {
  try {
    const c = document.createElement("canvas");
    return Boolean(c.getContext("webgl2") || c.getContext("webgl"));
  } catch (_) {
    return false;
  }
};

const economia = Boolean(navigator.connection && navigator.connection.saveData);

/* ---------- Cor e tema de cada seção (mesma regra do header) ---------- */
const rgbDe = (cor) => {
  const n = (String(cor).match(/[\d.]+/g) || []).map(Number);
  if (n.length < 3 || (n.length > 3 && n[3] < 0.5)) return null;
  const rgb = n.slice(0, 3);
  return String(cor).startsWith("color(") ? rgb.map((v) => v * 255) : rgb;
};

const corDeToken = (texto) => {
  const t = String(texto).trim();
  const m = t.match(/^#([0-9a-f]{3}|[0-9a-f]{6})$/i);
  if (m) {
    const h = m[1].length === 3 ? m[1].split("").map((c) => c + c).join("") : m[1];
    return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
  }
  return rgbDe(t);
};

const luminancia = (rgb) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const L_MARINHO = luminancia([15, 44, 76]);
const mistura = (a, b, p) => a.map((v, i) => v + (b[i] - v) * p);
const norm = (rgb) => rgb.map((v) => v / 255);

/* Capim tom sobre tom: mais claro que a folha escura, mais escuro que a
   clara; a palha seca puxa para o amarelo; o ouro vem do CSS. */
const temaDe = (el, tokens) => {
  const rgb = rgbDe(getComputedStyle(el).backgroundColor) || [11, 33, 23];
  const L = luminancia(rgb);
  const claro = (L + 0.05) / (L_MARINHO + 0.05) > 1.05 / (L + 0.05);
  const azulado = rgb[2] > rgb[1] + 8 && rgb[2] > rgb[0];
  let capim;
  let palha;
  let ponta;
  let luz;
  if (claro) {
    capim = mistura(rgb, [31, 77, 52], 0.8);
    palha = mistura(rgb, [122, 98, 46], 0.78);
    ponta = mistura(capim, rgb, 0.2);
    luz = [255, 236, 196];
  } else if (azulado) {
    capim = mistura(rgb, [172, 206, 232], 0.55);
    palha = mistura(rgb, [218, 206, 160], 0.5);
    ponta = mistura(capim, [255, 255, 255], 0.3);
    luz = [167, 216, 228];
  } else {
    capim = mistura(rgb, [178, 214, 142], 0.55);
    palha = mistura(rgb, [224, 207, 140], 0.55);
    ponta = mistura(capim, [255, 255, 255], 0.25);
    luz = [232, 213, 138];
  }
  return {
    claro,
    capim: norm(capim),
    palha: norm(palha),
    ponta: norm(ponta),
    luz: norm(luz),
    ouro: norm(claro ? tokens.ouroClaro : tokens.ouroEscuro),
    alfa: claro ? tokens.capimClaro : tokens.capim,
    luzAlfa: claro ? tokens.luzClaro : tokens.luz
  };
};

const leTokens = () => {
  const s = getComputedStyle(document.documentElement);
  const n = (nome, padrao) => {
    const v = parseFloat(s.getPropertyValue(nome));
    return Number.isFinite(v) ? v : padrao;
  };
  const cor = (nome, padrao) => corDeToken(s.getPropertyValue(nome)) || padrao;
  return {
    capim: n("--fundo-capim", 0.13),
    capimClaro: n("--fundo-capim-claro", 0.1),
    ouro: n("--fundo-ouro", 0.32),
    luz: n("--fundo-luz", 0.09),
    luzClaro: n("--fundo-luz-claro", 0.12),
    vento: n("--fundo-vento", 1),
    deriva: n("--fundo-deriva", 1.5),
    profundidade: n("--fundo-profundidade", 1),
    ouroEscuro: cor("--ouro-3", [217, 203, 118]),
    ouroClaro: cor("--ouro-1", [151, 116, 77])
  };
};

/* ---------- Shaders ---------- */

/* Ruído simplex 3D: webgl-noise de Ashima Arts e Stefan Gustavson (MIT). */
const RUIDO = /* glsl */ `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 10.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(
              i.z + vec4(0.0, i1.z, i2.z, 1.0))
            + i.y + vec4(0.0, i1.y, i2.y, 1.0))
            + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.5 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 105.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
`;

/* Sorteio estável por célula do chão: a mesma touceira sai sempre igual,
   em qualquer seção e em qualquer quadro. */
const SORTEIO = /* glsl */ `
  uint embaralha(uint x) {
    x ^= x >> 16u; x *= 0x7feb352du;
    x ^= x >> 15u; x *= 0x846ca68bu;
    x ^= x >> 16u;
    return x;
  }
  float sorteio(ivec2 c, int k) {
    uvec2 u = uvec2(c + ivec2(1048576));
    uint h = embaralha(u.x * 0x8da6b343u ^ embaralha(u.y * 0xd8163841u ^ uint(k) * 0xcb1ab31fu));
    return float(h) / 4294967295.0;
  }
`;

const COMUM = /* glsl */ `
  uniform float uEscala;   // pixels de render por pixel CSS
  uniform vec2 uRes;       // faixa em pixels de render
  uniform vec2 uFatia;     // topo da faixa e altura, em px CSS da seção
  uniform vec2 uSol;       // centro da luz, em px CSS da seção
  uniform float uSolRaio;
`;

const LUZ_VERTICE = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

const LUZ_FRAGMENTO = /* glsl */ `
  ${COMUM}
  uniform vec3 uLuz;
  uniform float uLuzAlfa;
  void main() {
    vec2 loc = vec2(gl_FragCoord.x / uEscala, uFatia.x + (uRes.y - gl_FragCoord.y) / uEscala);
    float luz = 1.0 - smoothstep(0.0, uSolRaio, length(loc - uSol));
    luz *= luz;
    // Com alfa de no máximo 0,12 o gradiente tem poucos degraus em 8 bits:
    // um ruído de meio nível (gradiente intercalado) desfaz os anéis.
    float ruido = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))));
    float a = max(0.0, uLuzAlfa * luz + (ruido - 0.5) / 255.0);
    gl_FragColor = vec4(uLuz * a, a);
  }
`;

const CAPIM_VERTICE = /* glsl */ `
  ${COMUM}
  uniform vec2 uSecao;     // canto superior esquerdo da seção, em px da página
  uniform vec2 uDesl;      // chão em relação à página: deriva + atraso da rolagem
  uniform ivec2 uCel0;     // primeira célula do chão que alcança a faixa
  uniform int uCols;
  uniform float uTempo;    // s, já multiplicado pela velocidade do vento
  uniform vec2 uVento;     // direção do vento (y da página para baixo)
  uniform vec2 uCentro;    // centro da tela, em px da página
  uniform float uProf;     // perspectiva de cima (0 no quadro parado)
  uniform vec3 uCapim;
  uniform vec3 uPalha;
  uniform vec3 uPonta;
  uniform vec3 uOuro;

  varying float vDist;     // distância ao eixo da folha, em px de render
  varying float vMeia;     // meia largura visível, em px de render
  varying float vBase;     // a base nasce transparente
  varying float vOuro;
  varying float vForca;    // a rajada reforça o traço
  varying vec3 vCor;

  const float CEL = ${CEL.toFixed(1)};
  const int FOLHAS = ${FOLHAS};

  ${RUIDO}
  ${SORTEIO}

  // Ponto da folha a uma fração t do comprimento: xy no chão, z a altura.
  // Em repouso a folha se debruça na própria direção e curva para um lado;
  // a rajada a deita a favor do vento (mais longa vista de cima, mais baixa).
  vec3 pontoFolha(float t, vec2 base, vec2 dir, float comp, float incl, float curva, float rajada, float balanco) {
    vec2 perp = vec2(-dir.y, dir.x);
    float alcance = comp * sin(incl) * (1.0 - 0.5 * rajada);
    vec2 repouso = (dir * pow(t, 1.2) + perp * curva * (1.0 - 0.6 * rajada) * t * t) * alcance;
    vec2 vento = uVento * comp * (rajada * 0.8 * pow(t, 1.5) + balanco * t * t);
    float z = comp * cos(incl) * (2.0 * t - t * t) * (1.0 - 0.7 * rajada);
    return vec3(base + repouso + vento, z);
  }

  // Do chão para px CSS da seção: deslocamento do chão e perspectiva de
  // uma câmera acima do centro da tela (pontas mais altas abrem mais).
  vec2 projeta(vec3 p) {
    vec2 pagina = p.xy + uDesl;
    vec2 rel = pagina - uCentro;
    float m = length(rel);
    if (m > 800.0) rel *= 800.0 / m;
    return pagina + rel * p.z * uProf - uSecao;
  }

  void main() {
    int touceira = gl_InstanceID / FOLHAS;
    int k = gl_InstanceID - touceira * FOLHAS;
    ivec2 cel = uCel0 + ivec2(touceira % uCols, touceira / uCols);

    vec2 centro = (vec2(cel) + 0.5 + (vec2(sorteio(cel, 1), sorteio(cel, 2)) - 0.5) * 0.84) * CEL;
    // Manchas largas de capim mais ralo e mais denso.
    float dens = smoothstep(-0.55, 0.45, snoise(vec3(centro / 760.0, 4.7)));
    int n = 3 + int(floor(sorteio(cel, 4) * (1.0 + 3.0 * dens)));
    if (sorteio(cel, 3) > mix(0.42, 0.97, dens) || k >= n) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }

    float b1 = sorteio(cel, 10 + k * 8);
    float b2 = sorteio(cel, 11 + k * 8);
    float b3 = sorteio(cel, 12 + k * 8);
    float b4 = sorteio(cel, 13 + k * 8);
    float b5 = sorteio(cel, 14 + k * 8);
    float b6 = sorteio(cel, 15 + k * 8);
    float b7 = sorteio(cel, 16 + k * 8);
    float b8 = sorteio(cel, 17 + k * 8);
    // Capim penteado: a direção de repouso segue um fluxo suave, a favor
    // do vento, com redemoinhos largos e pouca diferença entre vizinhas.
    float fluxo = snoise(vec3(centro / 520.0, 9.1)) * 0.75 + snoise(vec3(centro / 210.0, 2.3)) * 0.25;
    float az = atan(uVento.y, uVento.x) + fluxo * 0.9 + (b1 - 0.5) * 0.6;
    vec2 dir = vec2(cos(az), sin(az));
    float comp = mix(18.0, 34.0, b2) * mix(0.8, 1.08, dens);
    float incl = mix(0.6, 1.13, b3);
    float meia0 = mix(0.65, 0.9, b4);
    float curva = (b6 - 0.5) * 0.55;
    // As bases se espalham pela touceira em qualquer direção: sem leque
    // saindo de um ponto só.
    float ab = b5 * 6.2831853;
    vec2 base = centro + vec2(cos(ab), sin(ab)) * mix(1.5, 9.0, b8);

    // Vento: rajadas largas que atravessam na direção do vento e um
    // balanço leve, com fase pela posição, entre elas.
    vec2 transversal = vec2(-uVento.y, uVento.x);
    vec2 q = vec2(dot(centro, uVento), dot(centro, transversal));
    float n1 = snoise(vec3((q.x - 50.0 * uTempo) / 620.0, q.y / 300.0, uTempo * 0.035));
    float n2 = snoise(vec3((q.x - 66.0 * uTempo) / 250.0 + 11.0, q.y / 140.0, uTempo * 0.06 + 3.0));
    float rajada = smoothstep(0.05, 0.6, n1 * 0.78 + n2 * 0.32);
    float fase = q.x / 140.0 - uTempo * 1.9 + b1 * 1.4;
    float balanco = (sin(fase) * 0.07 + sin(fase * 1.7 + b2 * 3.0) * 0.03) * (1.0 - 0.6 * rajada);

    float t = position.x;
    float lado = position.y;
    vec2 a = projeta(pontoFolha(t, base, dir, comp, incl, curva, rajada, balanco));
    float t2 = t < 0.99 ? t + 0.02 : t - 0.02;
    vec2 b = projeta(pontoFolha(t2, base, dir, comp, incl, curva, rajada, balanco));
    vec2 tang = t < 0.99 ? b - a : a - b;
    float lt = length(tang);
    tang = lt > 1e-4 ? tang / lt : dir;
    vec2 normal = vec2(-tang.y, tang.x);

    // A fita é mais larga que o traço: a cobertura sai da distância ao eixo.
    // A folha deitada pela rajada mostra mais da ponta: afina menos.
    float meia = meia0 * (1.0 - (0.86 - 0.22 * rajada) * t);
    float folga = 0.8 / uEscala;
    vec2 loc = a + normal * lado * (meia + folga);
    vec2 px = vec2(loc.x, loc.y - uFatia.x) * uEscala;
    gl_Position = vec4(px.x / uRes.x * 2.0 - 1.0, 1.0 - px.y / uRes.y * 2.0, 0.0, 1.0);

    vDist = lado * (meia + folga) * uEscala;
    vMeia = meia * uEscala;
    vBase = smoothstep(0.06, 0.42, t);

    float tom = sorteio(cel, 6);
    vec3 cor = tom < 0.2 ? uPalha : uCapim;
    cor *= 0.9 + 0.2 * sorteio(cel, 7);
    vCor = mix(cor, uPonta, smoothstep(0.45, 1.0, t) * 0.6);
    // Na rajada o capim deitado pega a luz: o traço fica mais forte e
    // puxa para o ouro, e a faixa da rajada se lê de longe.
    vCor = mix(vCor, uOuro, rajada * 0.25);
    vForca = 1.0 + 0.8 * rajada;

    // Ouro: só as pontas deitadas pela rajada, mais perto do sol; nem
    // toda folha pega a luz do mesmo jeito.
    float sol = 1.0 - smoothstep(0.0, uSolRaio * 1.15, length(a - uSol));
    float pega = b7 > 0.45 ? 1.0 : 0.3;
    vOuro = smoothstep(0.15, 0.7, rajada) * smoothstep(0.3, 0.95, t) * (0.3 + 0.7 * sol) * pega;
  }
`;

const CAPIM_FRAGMENTO = /* glsl */ `
  uniform float uAlfa;
  uniform float uOuroAlfa;
  uniform vec3 uOuro;
  varying float vDist;
  varying float vMeia;
  varying float vBase;
  varying float vOuro;
  varying float vForca;
  varying vec3 vCor;
  void main() {
    // Cobertura de um pixel (filtro caixa) sobre o traço de meia largura
    // vMeia: o traço fino fica mais leve em vez de serrilhar.
    float d = abs(vDist);
    float cob = clamp(min(d + 0.5, vMeia) - max(d - 0.5, -vMeia), 0.0, 1.0);
    float a = min(1.0, uAlfa * vForca) * vBase * cob;
    float ag = uOuroAlfa * vOuro * cob;
    // Alfa pré-multiplicado: o ouro por cima do capim.
    gl_FragColor = vec4(uOuro * ag + vCor * a * (1.0 - ag), ag + a * (1.0 - ag));
  }
`;

/* ---------- Início ---------- */
const agenda = (fn) => {
  const quandoOcioso = () =>
    "requestIdleCallback" in window ? window.requestIdleCallback(fn, { timeout: 1500 }) : setTimeout(fn, 200);
  if (document.readyState === "complete") quandoOcioso();
  else window.addEventListener("load", quandoOcioso, { once: true });
};

async function inicia() {
  const secoesEl = [...document.querySelectorAll(ALVOS)].filter((el) => el.dataset.fundo !== "nenhum");
  if (!secoesEl.length) {
    resolvePronto(api);
    return;
  }

  let THREE;
  try {
    THREE = await import("./vendor/three.module.min.js");
  } catch (_) {
    resolvePronto(api);
    return;
  }

  const leve = window.matchMedia("(max-width: 640px), (pointer: coarse)").matches;
  const intervalo = 1000 / (leve ? 24 : 30);
  const mqReduzido = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tokens = leTokens();

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: true,
      premultipliedAlpha: true,
      preserveDrawingBuffer: true,
      powerPreference: "low-power"
    });
  } catch (_) {
    resolvePronto(api);
    return;
  }
  renderer.setPixelRatio(1);
  renderer.setClearColor(0x000000, 0);
  api.escala = ESCALA;

  const comuns = {
    uEscala: { value: ESCALA },
    uRes: { value: new THREE.Vector2(1, 1) },
    uFatia: { value: new THREE.Vector2(0, 1) },
    uSol: { value: new THREE.Vector2(0, 0) },
    uSolRaio: { value: 600 }
  };

  const luz = new THREE.ShaderMaterial({
    uniforms: Object.assign({
      uLuz: { value: new THREE.Vector3(1, 1, 1) },
      uLuzAlfa: { value: tokens.luz }
    }, comuns),
    vertexShader: LUZ_VERTICE,
    fragmentShader: LUZ_FRAGMENTO,
    // O quad entrega alfa pré-multiplicado sobre o buffer limpo: sem mistura.
    blending: THREE.NoBlending,
    depthTest: false,
    depthWrite: false
  });

  const capim = new THREE.ShaderMaterial({
    uniforms: Object.assign({
      uSecao: { value: new THREE.Vector2(0, 0) },
      uDesl: { value: new THREE.Vector2(0, 0) },
      uCel0: { value: new THREE.Vector2(0, 0) },
      uCols: { value: 1 },
      uTempo: { value: 0 },
      uVento: { value: new THREE.Vector2(VENTO[0], VENTO[1]) },
      uCentro: { value: new THREE.Vector2(0, 0) },
      uProf: { value: 0 },
      uCapim: { value: new THREE.Vector3(1, 1, 1) },
      uPalha: { value: new THREE.Vector3(1, 1, 1) },
      uPonta: { value: new THREE.Vector3(1, 1, 1) },
      uOuro: { value: new THREE.Vector3(1, 1, 1) },
      uAlfa: { value: tokens.capim },
      uOuroAlfa: { value: tokens.ouro }
    }, comuns),
    vertexShader: CAPIM_VERTICE,
    fragmentShader: CAPIM_FRAGMENTO,
    // Alfa pré-multiplicado: cada folha por cima do que já está no buffer.
    blending: THREE.CustomBlending,
    blendEquation: THREE.AddEquation,
    blendSrc: THREE.OneFactor,
    blendDst: THREE.OneMinusSrcAlphaFactor,
    blendSrcAlpha: THREE.OneFactor,
    blendDstAlpha: THREE.OneMinusSrcAlphaFactor,
    transparent: true,
    depthTest: false,
    depthWrite: false
  });

  // Folha-modelo: fita de 4 segmentos; x é a fração do comprimento e y o
  // lado (-1 e 1). Posição, curva e cor saem do shader.
  const SEGMENTOS = 4;
  const vertices = [];
  const indices = [];
  for (let i = 0; i <= SEGMENTOS; i += 1) {
    const t = i / SEGMENTOS;
    vertices.push(t, -1, 0, t, 1, 0);
    if (i < SEGMENTOS) {
      const v = i * 2;
      indices.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const geometria = new THREE.InstancedBufferGeometry();
  geometria.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  geometria.setIndex(indices);
  geometria.instanceCount = 0;

  const cena = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), luz);
  quad.frustumCulled = false;
  quad.renderOrder = 0;
  const pasto = new THREE.Mesh(geometria, capim);
  pasto.frustumCulled = false;
  pasto.renderOrder = 1;
  cena.add(quad, pasto);

  let bufL = 0;
  let bufA = 0;
  const garanteBuffer = (l, a) => {
    if (l <= bufL && a <= bufA) return;
    bufL = Math.max(bufL, l);
    bufA = Math.max(bufA, a);
    renderer.setSize(bufL, bufA, false);
  };

  const secoes = secoesEl.map((el) => {
    const canvas = document.createElement("canvas");
    canvas.className = "fundo-campo";
    canvas.setAttribute("aria-hidden", "true");
    el.prepend(canvas);
    el.classList.add("tem-fundo-campo");
    return {
      el,
      canvas,
      ctx: canvas.getContext("2d"),
      tema: temaDe(el, tokens),
      visivel: false,
      sujo: true
    };
  });
  api.secoes = secoes.map((s) => ({ classe: s.el.classList[0], escala: ESCALA }));
  // Seções na tela (pela caixa, sem esperar o observador) que ainda não
  // foram desenhadas: as capturas esperam chegar a zero.
  Object.defineProperty(api, "pendentes", {
    get: () => (api.modo === "desligado" ? 0 : secoes.filter((s) => {
      if (!s.sujo) return false;
      const r = s.el.getBoundingClientRect();
      return r.height > 0 && r.bottom > -MARGEM && r.top < window.innerHeight + MARGEM;
    }).length),
    configurable: true
  });

  // Tempo do vento: contínuo desde T0; parado no movimento reduzido ou
  // quando o teste congela.
  const inicio = performance.now();
  const tempo = () => {
    if (congelado !== null) return congelado;
    return api.modo === "animado" ? T0 + (performance.now() - inicio) / 1000 : T0;
  };

  // Estado do quadro: onde está o chão, o centro da câmera e a perspectiva.
  const estadoDe = (t, parado) => {
    const sy = parado ? 0 : window.scrollY;
    const sx = parado ? 0 : window.scrollX;
    const d = tokens.deriva * t;
    return {
      tempo: t * tokens.vento,
      desl: [VENTO[0] * d, VENTO[1] * d + ATRASO * sy],
      centro: [sx + window.innerWidth / 2, sy + window.innerHeight / 2],
      prof: parado ? 0 : tokens.profundidade / 900
    };
  };

  // Ajusta o canvas ao tamanho da seção, sempre na mesma escala.
  const ajusta = (sec, r) => {
    const l = Math.max(1, Math.round(r.width * ESCALA));
    const a = Math.max(1, Math.round(r.height * ESCALA));
    if (sec.canvas.width !== l || sec.canvas.height !== a) {
      sec.canvas.width = l;
      sec.canvas.height = a;
    }
  };

  // Desenha as linhas de render [y0, y1) do canvas da seção.
  const desenhaFaixa = (sec, r, y0, y1, estado) => {
    const l = sec.canvas.width;
    const a = y1 - y0;
    if (a <= 0) return;
    garanteBuffer(l, a);
    renderer.setViewport(0, 0, l, a);

    const topo = y0 / ESCALA;
    const altura = a / ESCALA;
    const secX = r.left + window.scrollX;
    const secY = r.top + window.scrollY;
    const [dx, dy] = estado.desl;
    const c0x = Math.floor((secX - dx - ALCANCE) / CEL);
    const c0y = Math.floor((secY + topo - dy - ALCANCE) / CEL);
    const cols = Math.floor((secX + r.width - dx + ALCANCE) / CEL) - c0x + 1;
    const linhas = Math.floor((secY + topo + altura - dy + ALCANCE) / CEL) - c0y + 1;
    geometria.instanceCount = cols * linhas * FOLHAS;

    const tema = sec.tema;
    const u = capim.uniforms;
    comuns.uRes.value.set(l, a);
    comuns.uFatia.value.set(topo, altura);
    // Sol no canto superior direito da folha, com posição e raio em px.
    comuns.uSol.value.set(r.width - Math.min(300, Math.max(80, r.width * 0.2)), 150);
    comuns.uSolRaio.value = Math.min(1000, Math.max(320, r.width * 0.72));
    luz.uniforms.uLuz.value.set(...tema.luz);
    luz.uniforms.uLuzAlfa.value = tema.luzAlfa;
    u.uSecao.value.set(secX, secY);
    u.uDesl.value.set(dx, dy);
    u.uCel0.value.set(c0x, c0y);
    u.uCols.value = cols;
    u.uTempo.value = estado.tempo;
    u.uCentro.value.set(estado.centro[0], estado.centro[1]);
    u.uProf.value = estado.prof;
    u.uCapim.value.set(...tema.capim);
    u.uPalha.value.set(...tema.palha);
    u.uPonta.value.set(...tema.ponta);
    u.uOuro.value.set(...tema.ouro);
    u.uAlfa.value = tema.alfa;
    renderer.render(cena, camera);
    sec.ctx.clearRect(0, y0, l, a);
    sec.ctx.drawImage(renderer.domElement, 0, bufA - a, l, a, 0, y0, l, a);
    api.folhas = geometria.instanceCount;
  };

  // Animado: só a faixa da seção que está na tela, mais a margem.
  const desenhaVisivel = (sec, estado) => {
    const r = sec.el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    ajusta(sec, r);
    const ya = Math.max(0, -r.top - MARGEM);
    const yb = Math.min(r.height, window.innerHeight - r.top + MARGEM);
    if (yb <= ya) return;
    const y0 = Math.floor(ya * ESCALA);
    const y1 = Math.min(sec.canvas.height, Math.ceil(yb * ESCALA));
    desenhaFaixa(sec, r, y0, y1, estado);
    sec.sujo = false;
  };

  // Parado: a seção inteira, em faixas do tamanho da tela.
  const desenhaInteira = (sec, estado) => {
    const r = sec.el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    ajusta(sec, r);
    const passo = Math.max(64, Math.round((window.innerHeight + 2 * MARGEM) * ESCALA));
    for (let y = 0; y < sec.canvas.height; y += passo) {
      desenhaFaixa(sec, r, y, Math.min(sec.canvas.height, y + passo), estado);
    }
    sec.sujo = false;
  };

  let raf = 0;
  let ultimo = -Infinity;
  let ultimaRolagem = NaN;
  const quadro = (agora) => {
    raf = 0;
    if (document.hidden || api.modo !== "animado") return;
    const visiveis = secoes.filter((s) => s.visivel);
    if (!visiveis.length) return;
    // Na rolagem, todo quadro (o parallax acompanha); parado, o ritmo do vento.
    const sy = window.scrollY;
    const vento = congelado === null && agora - ultimo >= intervalo;
    if (sy !== ultimaRolagem || vento || visiveis.some((s) => s.sujo)) {
      ultimo = agora;
      ultimaRolagem = sy;
      const estado = estadoDe(tempo(), false);
      visiveis.forEach((s) => desenhaVisivel(s, estado));
      api.quadros += 1;
    }
    raf = window.requestAnimationFrame(quadro);
  };
  const anima = () => {
    if (!raf && api.modo === "animado" && !document.hidden) raf = window.requestAnimationFrame(quadro);
  };
  const desenhaParados = () => {
    const estado = estadoDe(tempo(), true);
    let desenhou = false;
    secoes.forEach((s) => {
      if (s.visivel && s.sujo) {
        desenhaInteira(s, estado);
        desenhou = true;
      }
    });
    if (desenhou) api.quadros += 1;
  };
  const defineModo = () => {
    api.modo = mqReduzido.matches ? "estatico" : "animado";
    secoes.forEach((s) => { s.sujo = true; });
    if (api.modo === "estatico") {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
      desenhaParados();
    } else {
      anima();
    }
  };

  redesenha = () => {
    if (api.modo === "estatico") {
      secoes.forEach((s) => { s.sujo = true; });
      desenhaParados();
    } else if (api.modo === "animado") {
      const estado = estadoDe(tempo(), false);
      secoes.filter((s) => s.visivel).forEach((s) => desenhaVisivel(s, estado));
      api.quadros += 1;
      anima();
    }
  };

  const io = new IntersectionObserver(
    (entradas) => {
      entradas.forEach((e) => {
        const s = secoes.find((x) => x.el === e.target);
        if (!s) return;
        if (e.isIntersecting && !s.visivel) s.sujo = true;
        s.visivel = e.isIntersecting;
      });
      if (api.modo === "estatico") desenhaParados();
      else anima();
    },
    { rootMargin: `${MARGEM}px 0px` }
  );
  secoes.forEach((s) => io.observe(s.el));

  // Seção que muda de tamanho (filtros, "carregar mais", resize) redesenha.
  const ro = new ResizeObserver((entradas) => {
    entradas.forEach((e) => {
      const s = secoes.find((x) => x.el === e.target);
      if (s) s.sujo = true;
    });
    if (api.modo === "estatico") desenhaParados();
    else anima();
  });
  secoes.forEach((s) => ro.observe(s.el));

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) anima();
  });
  if (mqReduzido.addEventListener) mqReduzido.addEventListener("change", defineModo);

  renderer.domElement.addEventListener("webglcontextlost", () => {
    api.modo = "desligado";
    if (raf) window.cancelAnimationFrame(raf);
    raf = 0;
  });

  // Primeiro desenho síncrono das seções já na tela: as capturas e os
  // validadores esperam por isto (api.pronto).
  secoes.forEach((s) => {
    const r = s.el.getBoundingClientRect();
    s.visivel = r.bottom > -MARGEM && r.top < window.innerHeight + MARGEM;
  });
  defineModo();
  if (api.modo === "animado") {
    const estado = estadoDe(tempo(), false);
    secoes.filter((s) => s.visivel).forEach((s) => desenhaVisivel(s, estado));
    api.quadros += 1;
  }
  resolvePronto(api);
}

if (economia || !temWebGL()) {
  resolvePronto(api);
} else {
  agenda(inicia);
}
