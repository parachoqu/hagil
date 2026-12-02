/* ============================================================
   Fundos compostos: luz de fim de tarde e grafismo do campo.

   Cada seção vira um pedaço de campo visto de cima, no fim da tarde:
     - folhas escuras (profundo, marinho, tinta do produto, rodapé):
       curvas de nível de um relevo largo de pasto, com uma linha-mestra
       a cada cinco, como em mapa topográfico;
     - folhas claras (creme, areia, lima): linhas de plantio levemente
       inclinadas, ondulando como lavoura vista do alto;
     - por cima das duas, a luz do mesmo sol das fotografias (canto
       superior direito), quente no verde, fria no marinho, branca quente
       no claro, e a base um pouco mais escura.

   Um contexto WebGL só (three.js, js/vendor/): o renderizador desenha cada
   seção visível no próprio canto do buffer, e o pedaço é copiado para o
   canvas 2D transparente da seção (.fundo-campo, primeiro filho, abaixo
   do conteúdo). A cor-base continua no CSS: sem WebGL, com economia de
   dados ou antes de carregar, o site é o mesmo de antes.

   Movimento: deriva lenta do relevo (tempo no terceiro eixo do ruído).
   Com movimento reduzido, um quadro parado por seção. No celular, a
   resolução e os quadros por segundo caem. Só as seções visíveis gastam
   GPU, e a aba escondida pausa tudo.

   Intensidade: tokens --fundo-* em css/nucleo.css.
   Teste: window.HAGIL_FUNDOS = { pronto, modo, quadros, escala }.
   ============================================================ */

const ALVOS = [
  ".especies", ".campanhas", ".destaques", ".prova", ".conteudo", ".rede",
  ".chamada", ".rodape", ".catalogo-recortes", ".catalogo-vitrine",
  ".catalogo", ".produto-hero", ".produto-corpo"
].join(", ");

let resolvePronto;
const api = {
  pronto: new Promise((r) => { resolvePronto = r; }),
  modo: "desligado",
  quadros: 0,
  escala: 0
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

const luminancia = (rgb) => {
  const [r, g, b] = rgb.map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const L_MARINHO = luminancia([15, 44, 76]);

const temaDe = (el) => {
  const rgb = rgbDe(getComputedStyle(el).backgroundColor) || [11, 33, 23];
  const L = luminancia(rgb);
  const claro = (L + 0.05) / (L_MARINHO + 0.05) > 1.05 / (L + 0.05);
  const pedido = el.dataset.fundo;
  const motivo = pedido === "curvas" || pedido === "plantio" ? pedido : claro ? "plantio" : "curvas";
  const azulado = rgb[2] > rgb[1] + 8 && rgb[2] > rgb[0];
  const luz = claro ? [255, 236, 196] : azulado ? [167, 216, 228] : [232, 213, 138];
  const linha = claro ? [11, 33, 23] : [255, 255, 255];
  return {
    claro,
    motivo,
    luz: luz.map((v) => v / 255),
    linha: linha.map((v) => v / 255)
  };
};

const leTokens = () => {
  const s = getComputedStyle(document.documentElement);
  const n = (nome, padrao) => {
    const v = parseFloat(s.getPropertyValue(nome));
    return Number.isFinite(v) ? v : padrao;
  };
  return {
    linhaEscuro: n("--fundo-linha-escuro", 0.06),
    linhaClaro: n("--fundo-linha-claro", 0.045),
    mestra: n("--fundo-linha-mestra", 0.1),
    luz: n("--fundo-luz", 0.09),
    luzClaro: n("--fundo-luz-claro", 0.12),
    base: n("--fundo-base", 0.06),
    baseClaro: n("--fundo-base-claro", 0.035),
    deriva: n("--fundo-deriva", 1)
  };
};

/* ---------- Shader ---------- */
const VERTICE = /* glsl */ `
  void main() {
    gl_Position = vec4(position.xy, 0.0, 1.0);
  }
`;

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

const FRAGMENTO = /* glsl */ `
  precision highp float;
  uniform vec2 uRes;        // tamanho do pedaco, em pixels de render
  uniform float uEscala;    // pixels de render por pixel CSS
  uniform float uTempo;     // deriva (terceiro eixo do ruido)
  uniform float uSemente;   // cada secao tem o proprio terreno
  uniform float uMotivo;    // 0 curvas de nivel, 1 linhas de plantio
  uniform vec3 uLinha;
  uniform vec3 uLuz;
  uniform float uLinhaAlfa;
  uniform float uMestraAlfa;
  uniform float uLuzAlfa;
  uniform float uBaseAlfa;
  uniform vec2 uLuzPos;     // 0..1 a partir do canto superior esquerdo

  ${RUIDO}

  // Relevo largo de pasto: tres oitavas, a primeira domina.
  float relevo(vec2 p, float t) {
    vec2 q = p / 560.0 + uSemente;
    return snoise(vec3(q, t)) * 0.62
         + snoise(vec3(q * 2.1 + 7.3, t * 1.3)) * 0.27
         + snoise(vec3(q * 4.3 - 3.1, t * 1.7)) * 0.11;
  }

  // Distancia (em unidades de v) ate a linha inteira mais proxima.
  float traco(float v, float largura) {
    float d = min(fract(v), 1.0 - fract(v));
    return 1.0 - smoothstep(0.0, fwidth(v) * largura, d);
  }

  void main() {
    vec2 px = gl_FragCoord.xy / uEscala;       // pixels CSS, y para cima
    vec2 tam = uRes / uEscala;
    vec2 uv = px / tam;                         // 0..1, y para cima
    float alfaLinha;

    if (uMotivo < 0.5) {
      // Curvas de nivel, com linha-mestra a cada cinco.
      float v = relevo(px, uTempo) * 9.0;
      float mestra = 1.0 - step(0.5, mod(floor(v + 0.5), 5.0));
      alfaLinha = traco(v, mix(1.15, 1.9, mestra)) * mix(uLinhaAlfa, uMestraAlfa, mestra);
    } else {
      // Linhas de plantio: fileiras a cerca de 26px, inclinadas e onduladas
      // pelo mesmo relevo, com trechos mais apagados como lavoura real.
      float a = radians(-14.0);
      vec2 r = mat2(cos(a), sin(a), -sin(a), cos(a)) * px;
      float v = (r.y + relevo(px * 0.8, uTempo) * 64.0) / 26.0;
      float falhas = smoothstep(-0.35, 0.55, snoise(vec3(px / 900.0 + uSemente * 0.7, uTempo * 0.5)));
      alfaLinha = traco(v, 1.1) * uLinhaAlfa * mix(0.45, 1.0, falhas);
    }

    // Luz de fim de tarde: o sol das fotos, no canto superior direito.
    vec2 centro = vec2(uLuzPos.x, 1.0 - uLuzPos.y);
    float r = length((uv - centro) * vec2(1.0, tam.y / tam.x));
    float luz = 1.0 - smoothstep(0.0, 0.78, r);
    luz *= luz;
    float base = smoothstep(0.5, 0.0, uv.y);

    // Composicao com alfa pre-multiplicado: luz, base mais escura e linhas.
    float aLuz = uLuzAlfa * luz;
    vec3 cor = uLuz * aLuz;
    float alfa = aLuz;
    float aBase = uBaseAlfa * base;
    cor *= 1.0 - aBase;
    alfa = aBase + alfa * (1.0 - aBase);
    cor = uLinha * alfaLinha + cor * (1.0 - alfaLinha);
    alfa = alfaLinha + alfa * (1.0 - alfaLinha);
    gl_FragColor = vec4(cor, alfa);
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
  const escalaBase = leve ? 0.5 : 0.75;
  const maxPixels = leve ? 900000 : 1600000;
  const intervalo = 1000 / (leve ? 20 : 30);
  const mqReduzido = window.matchMedia("(prefers-reduced-motion: reduce)");
  const tokens = leTokens();
  api.escala = escalaBase;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({
      alpha: true,
      antialias: false,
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

  const uniforms = {
    uRes: { value: new THREE.Vector2(1, 1) },
    uEscala: { value: escalaBase },
    uTempo: { value: 0 },
    uSemente: { value: 0 },
    uMotivo: { value: 0 },
    uLinha: { value: new THREE.Vector3(1, 1, 1) },
    uLuz: { value: new THREE.Vector3(1, 1, 1) },
    uLinhaAlfa: { value: tokens.linhaEscuro },
    uMestraAlfa: { value: tokens.mestra },
    uLuzAlfa: { value: tokens.luz },
    uBaseAlfa: { value: tokens.base },
    uLuzPos: { value: new THREE.Vector2(0.78, 0.22) }
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTICE,
    fragmentShader: FRAGMENTO,
    // O shader já entrega alfa pré-multiplicado sobre um buffer limpo: sem
    // mistura, senão a cor seria multiplicada pelo alfa de novo (névoa escura).
    blending: THREE.NoBlending,
    transparent: true,
    depthTest: false,
    depthWrite: false
  });
  const cena = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  cena.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), material));

  let bufL = 0;
  let bufA = 0;
  const garanteBuffer = (l, a) => {
    if (l <= bufL && a <= bufA) return;
    bufL = Math.max(bufL, l);
    bufA = Math.max(bufA, a);
    renderer.setSize(bufL, bufA, false);
  };

  const secoes = secoesEl.map((el, i) => {
    const canvas = document.createElement("canvas");
    canvas.className = "fundo-campo";
    canvas.setAttribute("aria-hidden", "true");
    el.prepend(canvas);
    el.classList.add("tem-fundo-campo");
    return {
      el,
      canvas,
      ctx: canvas.getContext("2d"),
      tema: temaDe(el),
      semente: 3.1 + i * 17.37,
      visivel: false,
      sujo: true
    };
  });

  const desenha = (sec, t) => {
    const r = sec.el.getBoundingClientRect();
    if (r.width < 2 || r.height < 2) return;
    // Seções muito altas desenham em resolução menor (teto de pixels).
    const escala = Math.min(escalaBase, Math.sqrt(maxPixels / (r.width * r.height)));
    const l = Math.max(1, Math.round(r.width * escala));
    const a = Math.max(1, Math.round(r.height * escala));
    if (sec.canvas.width !== l || sec.canvas.height !== a) {
      sec.canvas.width = l;
      sec.canvas.height = a;
    }
    garanteBuffer(l, a);
    renderer.setViewport(0, 0, l, a);
    uniforms.uRes.value.set(l, a);
    uniforms.uEscala.value = escala;
    uniforms.uTempo.value = t;
    uniforms.uSemente.value = sec.semente;
    uniforms.uMotivo.value = sec.tema.motivo === "plantio" ? 1 : 0;
    uniforms.uLinha.value.set(...sec.tema.linha);
    uniforms.uLuz.value.set(...sec.tema.luz);
    uniforms.uLinhaAlfa.value = sec.tema.claro ? tokens.linhaClaro : tokens.linhaEscuro;
    uniforms.uBaseAlfa.value = sec.tema.claro ? tokens.baseClaro : tokens.base;
    uniforms.uLuzAlfa.value = sec.tema.claro ? tokens.luzClaro : tokens.luz;
    renderer.render(cena, camera);
    sec.ctx.clearRect(0, 0, l, a);
    sec.ctx.drawImage(renderer.domElement, 0, bufA - a, l, a, 0, 0, l, a);
    sec.sujo = false;
  };

  // Tempo da deriva: lento e contínuo; parado no movimento reduzido.
  const inicio = performance.now();
  const tempo = () => ((performance.now() - inicio) / 1000) * 0.006 * tokens.deriva;

  let raf = 0;
  let ultimo = 0;
  const quadro = (agora) => {
    raf = 0;
    if (document.hidden || api.modo !== "animado") return;
    const visiveis = secoes.filter((s) => s.visivel);
    if (!visiveis.length) return;
    if (agora - ultimo >= intervalo) {
      ultimo = agora;
      const t = tempo();
      visiveis.forEach((s) => desenha(s, t));
      api.quadros += 1;
    }
    raf = window.requestAnimationFrame(quadro);
  };
  const anima = () => {
    if (!raf && api.modo === "animado" && !document.hidden) raf = window.requestAnimationFrame(quadro);
  };
  const desenhaParados = () => {
    secoes.forEach((s) => {
      if (s.visivel && s.sujo) {
        desenha(s, 0);
        api.quadros += 1;
      }
    });
  };
  const defineModo = () => {
    api.modo = mqReduzido.matches ? "estatico" : "animado";
    if (api.modo === "estatico") {
      if (raf) window.cancelAnimationFrame(raf);
      raf = 0;
      secoes.forEach((s) => { s.sujo = true; });
      desenhaParados();
    } else {
      anima();
    }
  };

  const io = new IntersectionObserver(
    (entradas) => {
      entradas.forEach((e) => {
        const s = secoes.find((x) => x.el === e.target);
        if (s) s.visivel = e.isIntersecting;
      });
      if (api.modo === "estatico") desenhaParados();
      else anima();
    },
    { rootMargin: "160px 0px" }
  );
  secoes.forEach((s) => io.observe(s.el));

  // Seção que muda de tamanho (filtros, "carregar mais", resize) redesenha.
  const ro = new ResizeObserver((entradas) => {
    entradas.forEach((e) => {
      const s = secoes.find((x) => x.el === e.target);
      if (s) s.sujo = true;
    });
    if (api.modo === "estatico") desenhaParados();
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
    s.visivel = r.bottom > -160 && r.top < window.innerHeight + 160;
  });
  defineModo();
  if (api.modo === "animado") {
    const t = tempo();
    secoes.filter((s) => s.visivel).forEach((s) => desenha(s, t));
    api.quadros += 1;
  }
  resolvePronto(api);
}

if (economia || !temWebGL()) {
  resolvePronto(api);
} else {
  agenda(inicia);
}
