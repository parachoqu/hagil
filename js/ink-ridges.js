/*! Ink Ridges · Ryan Tseng (@ryanonline1234), MIT.
 * Adapted from the component supplied for Hágil.
 * https://21st.dev/@ryanonline1234/components/ink-ridges
 *
 * Copyright (c) Ryan Tseng
 * Permission is hereby granted, free of charge, to any person obtaining a copy
 * of this software and associated documentation files (the "Software"), to deal
 * in the Software without restriction, including without limitation the rights
 * to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
 * copies of the Software, and to permit persons to whom the Software is
 * furnished to do so, subject to the following conditions:
 * The above copyright notice and this permission notice shall be included in all
 * copies or substantial portions of the Software.
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
 * IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
 * FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
 * AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
 * LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
 * OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
 * SOFTWARE.
 */

const MAX_LAYERS = 5;
const clamp01 = (t) => Math.min(1, Math.max(0, t));
export function layerAt(i, n, horizon) {
  const depth = n <= 1 ? 1 : i / (n - 1);
  const h = Math.min(0.82, Math.max(0.3, horizon));
  return {
    base: n <= 1 ? h : h - (h - 0.2) * depth,
    amp: 0.07 + 0.06 * depth,
    freq: 1.3 + 1.9 * depth,
    ink: 0.22 + 0.5 * depth,
    depth
  };
}

export function paintAt(p, i, n) {
  if (n <= 1) return clamp01(p);
  const stagger = Math.min(0.18, 0.6 / (n - 1));
  const span = 1 - stagger * (n - 1);
  return clamp01((p - i * stagger) / span);
}

export function inkScaleFor(paper) {
  const lum = 0.2126 * paper[0] + 0.7152 * paper[1] + 0.0722 * paper[2];
  return lum < 0.35 ? 0.62 + lum / 0.35 * 0.38 : 1;
}

export function sunBloom(p) {
  const t = clamp01((p - 0.55) / 0.4);
  return 1 - (1 - t) ** 3;
}

export function moonFor(moon, paper) {
  if (moon !== 'auto') return moon;
  return 0.2126 * paper[0] + 0.7152 * paper[1] + 0.0722 * paper[2] < 0.35;
}

export function scrollDrop(scrolled, height, strength) {
  return clamp01(scrolled / Math.max(1, height)) * Math.max(0, strength);
}

function hashU(x, y) {
  let n = (Math.imul(x, 1664525) ^ (Math.imul(y, 22695477) + 12345)) >>> 0;
  n = (n ^ (n >>> 15)) >>> 0;
  n = Math.imul(n, 2246822519) >>> 0;
  n = (n ^ (n >>> 13)) >>> 0;
  n = Math.imul(n, 3266489917) >>> 0;
  n = (n ^ (n >>> 16)) >>> 0;
  return n;
}

export function hash2(x, y) {
  return hashU(Math.floor(x) + 32768, Math.floor(y) + 32768) / 4294967295;
}
const mix = (a, b, t) => a + (b - a) * t;
export function vnoise(x, y) {
  const ix = Math.floor(x);
  const iy = Math.floor(y);
  const fx = x - ix;
  const fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx);
  const uy = fy * fy * (3 - 2 * fy);
  return mix(mix(hash2(ix, iy), hash2(ix + 1, iy), ux), mix(hash2(ix, iy + 1), hash2(ix + 1, iy + 1), ux), uy);
}

export function fbm(x, y) {
  let v = 0;
  let a = 0.5;
  for (let i = 0; i < 5; i++) {
    v += a * vnoise(x, y);
    const nx = (0.8 * x - 0.6 * y) * 2.03 + 11.7;
    const ny = (0.6 * x + 0.8 * y) * 2.03 + 11.7;
    x = nx;
    y = ny;
    a *= 0.5;
  }
  return v;
}

// Mesma linha de crista no voo, na pintura em WebGL e na versão em papel.
export function ridgeLineAt(i, uvx, o) {
  const L = layerAt(i, o.n, o.horizon);
  const k = 0.25 + L.depth;
  const x = (uvx + o.shift[0] * k) * o.aspect;
  const n = fbm(x * L.freq + o.seed * 1.37 + i * 7.31, i * 3.7 + o.seed * 0.71);
  const ridged = 1 - Math.abs(2 * vnoise(x * L.freq * 2.3 + i * 5.1 + o.seed, i + o.seed * 0.3) - 1);
  const h = L.base + L.amp * ((n - 0.5) * 2 + (ridged - 0.5) * 0.35);
  return h - o.shift[1] * k - (o.drop ?? 0) * (1 - L.depth);
}

export function birdsAt(f, t, o) {
  const u = clamp01(t / f.duration);
  const lead = f.dir > 0 ? -0.12 + 1.3 * u : 1.12 - 1.3 * u;
  const alpha = clamp01(Math.min(u / 0.08, (1 - u) / 0.08, 1));
  const L = layerAt(f.layer, o.n, o.horizon);
  const cruise = L.base + L.amp;
  const birds = [];
  for (let k = 0; k < f.count; k++) {
    const rank = Math.ceil(k / 2);
    const side = k % 2 === 1 ? 1 : -1; // o líder tem rank zero
    const r = hash2(k * 3.1 + f.seed * 7.7, f.seed * 1.3 + k);
    const x = lead - f.dir * rank * (0.028 + 0.008 * r);
    const ridge = ridgeLineAt(f.layer, x, o);
    const bob = 0.005 * Math.sin(t * 1.6 + k * 1.9);
    const y = Math.max(ridge + 0.07, 0.5 * (cruise + ridge) + 0.08) + side * rank * 0.018 + bob;
    const glide = 0.5 + 0.5 * Math.sin(t * 0.8 + k * 2.3);
    const flap = (0.15 + 0.4 * glide) * Math.sin(t * (8 + 2 * r) + k * 1.3);
    birds.push({
      x,
      y,
      size: 0.011 + 0.004 * r,
      flap
    });
  }
  return {
    alpha,
    birds
  };
}

export function damp(current, target, lambda, dt) {
  return target + (current - target) * Math.exp(-lambda * dt);
}

function cubicBezier(x1, y1, x2, y2) {
  const bx = (t) => 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
  const by = (t) => 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let lo = 0;
    let hi = 1;
    let t = x;
    for (let i = 0; i < 40; i++) {
      t = (lo + hi) / 2;
      if (bx(t) < x) lo = t;
      else hi = t;
    }
    return by(t);
  };
}

// Curva da pincelada do Ink Ridges (cubic-bezier(0.7, 0, 0.2, 1)).
export const ink = cubicBezier(0.7, 0, 0.2, 1);

const VERT = `#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`

// Original Ink Ridges shader. Each ridge line is fbm plus a ridged term for sharper peaks;
// below it, ink thins toward the foot and is broken by brush texture, with more
// pressure along the crest; drifting low-frequency fbm lifts mist out of each
// foot; a ragged left-to-right sweep lays each ridge down. The sun is a disc with
// a noise-wobbled edge, pigment pooled at the rim and granulation inside, crossed
// by a wisp of mist; the far ridge paints over it. Grain on top.
const FRAG = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;
uniform vec2 uResolution;
uniform float uTime;
uniform float uSeed;
uniform float uMist;
uniform float uDrift;
uniform float uGrain;
uniform int uLayers;
uniform vec4 uLayer[5];
uniform float uPaint[5];
uniform float uPaintAll;
uniform vec2 uShift;
uniform vec3 uPaper;
uniform vec3 uInk;
uniform vec3 uSunColor;
uniform vec4 uSun;
uniform float uInkScale;
uniform float uClouds;
uniform float uGlow;
uniform float uHorizonY;
uniform int uBirdCount;
uniform vec4 uBird[8];
uniform float uBirdAlpha;
uniform float uBirdDir;
uniform int uBirdLayer;
uniform float uMoon;
uniform float uSunGrow;
uniform float uDrop;

uint hashU(uvec2 p) {
  uint n = p.x * 1664525u ^ (p.y * 22695477u + 12345u);
  n ^= n >> 15u; n *= 2246822519u;
  n ^= n >> 13u; n *= 3266489917u;
  n ^= n >> 16u;
  return n;
}
float hash2(vec2 p) {
  ivec2 ip = ivec2(floor(p)) + 32768;
  return float(hashU(uvec2(ip))) / 4294967295.0;
}
float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash2(i), hash2(i + vec2(1.0, 0.0)), u.x), mix(hash2(i + vec2(0.0, 1.0)), hash2(i + vec2(1.0, 1.0)), u.x), u.y);
}
float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 5; i++) {
    v += a * vnoise(p);
    p = m * p * 2.03 + 11.7;
    a *= 0.5;
  }
  return v;
}
// three octaves, rescaled to the same range: enough for mist, brush texture and the brush edge
float fbm3(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 m = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = m * p * 2.03 + 11.7;
    a *= 0.5;
  }
  return v / 0.875 * 0.96875;
}

// A small brush-stroke bird: two wings rising from a dot, tips lifted or dropped by the flap.
float birdInk(vec2 uv, float aspect) {
  float ink = 0.0;
  for (int b = 0; b < 8; b++) {
    if (b >= uBirdCount) break;
    vec4 B = uBird[b];
    vec2 q = (uv - B.xy) * vec2(aspect, 1.0) / B.z;
    if (abs(q.x) > 1.25 || abs(q.y) > 1.25) continue;
    q.x *= uBirdDir;
    float ax = abs(q.x);
    float wingY = B.w * ax - 0.28 * ax * ax + 0.06;
    float thick = 0.11 * (1.0 - ax) + 0.03;
    float aa = max(0.05, 0.6 / (uResolution.y * B.z));
    float wing = (1.0 - smoothstep(thick, thick + aa, abs(q.y - wingY))) * (1.0 - smoothstep(0.95, 1.05, ax));
    float body = 1.0 - smoothstep(0.08, 0.13, length(vec2(q.x * 0.8 - 0.05, q.y * 1.4)));
    ink = max(ink, max(wing, body));
  }
  return ink * uBirdAlpha;
}

float gaussian(float x) { return exp(-x * x); }

void main() {
  vec2 uv = vUv;
  float aspect = uResolution.x / uResolution.y;
  vec3 col = uPaper;

  // sky: a faint wash deepening toward the top
  col = mix(col, uInk, 0.05 * smoothstep(0.45, 1.0, uv.y) * uInkScale);
  // the sun sits farther away than any ridge: it barely parallaxes, and sinks fastest on scroll
  vec2 sc = uSun.xy + uShift * 0.1 - vec2(0.0, uDrop * 2.2);
  float bloom = smoothstep(0.0, 0.2, uSunGrow);
  // warmth around the sun and a haze along the horizon
  if (uSun.w > 0.5 && uGlow > 0.0) {
    float ds = length((uv - sc) * vec2(aspect, 1.0));
    float halo = gaussian(ds / (uSun.z * 3.2));
    float haze = gaussian((uv.y + uDrop - uHorizonY) / 0.12);
    col = mix(col, uSunColor, uGlow * (mix(0.22, 0.12, uMoon) * halo + mix(0.06, 0.02, uMoon) * haze) * bloom);
  }
  // the sun, painted: a loaded brush leaves a wobbling edge, pigment pooled at the rim and
  // granulated inside; the moon is paler and mottled. A wisp of mist crosses its lower half.
  vec3 skyBack = col; // the sky without the sun: the far ridge paints over the sun, never through it
  if (uSun.w > 0.5) {
    vec2 dv = (uv - sc) * vec2(aspect, 1.0);
    float d = length(dv);
    float R = uSun.z * mix(0.15, 1.0, uSunGrow);
    if (d < R * 1.2) {
      vec2 dir = dv / max(d, 1e-5);
      float wob = (fbm3(dir * 1.6 + uSeed * 0.37) - 0.5) * mix(0.07, 0.025, uMoon) + (vnoise(dir * 11.0 + uSeed) - 0.5) * mix(0.03, 0.01, uMoon);
      float r = R * (1.0 + wob);
      float disc = 1.0 - smoothstep(r - R * 0.03, r + R * 0.02, d);
      vec2 lq = dv / R;
      float gran = fbm3(lq * 7.0 + uSeed * 1.3) - 0.5;
      float pool = smoothstep(0.6, 1.0, d / r);
      float wash = clamp(dot(lq, vec2(-0.6, 0.8)) * 0.5 + 0.5, 0.0, 1.0);
      float dens = 0.78 + 0.16 * pool - 0.12 * wash + 0.16 * gran;
      vec3 pig = uSunColor * (1.0 - 0.14 * pool * pool);
      if (uMoon > 0.5) {
        dens = 0.86 - 0.16 * smoothstep(0.45, 0.72, fbm3(lq * 1.9 + 3.0 + uSeed * 0.2)) + 0.06 * gran;
        pig = uSunColor;
      }
      col = mix(col, pig, clamp(disc * dens, 0.0, 1.0) * bloom);
    }
    if (uClouds > 0.0 && d < uSun.z * 3.2) {
      vec2 mq = dv / uSun.z;
      float streak = fbm3(vec2(mq.x * 0.55 + uTime * uDrift * 0.6 + uSeed * 0.7, mq.y * 2.6 + uSeed));
      float strip = gaussian((mq.y + 0.42) / 0.32);
      float wisp = smoothstep(0.42, 0.72, streak) * strip * (1.0 - smoothstep(1.4, 3.2, length(mq))) * smoothstep(0.0, 0.5, uClouds);
      col = mix(col, uPaper, wisp * 0.8 * bloom);
    }
  }
  // a few long brush-streak clouds, drifting with the mist
  if (uClouds > 0.0) {
    vec2 cq = vec2(uv.x * aspect * 0.8 + uTime * uDrift * 0.15 + uSeed * 0.53, (uv.y + uDrop) * 11.0);
    float streak = smoothstep(0.5, 0.8, fbm3(cq));
    float inSky = smoothstep(uHorizonY - 0.02, uHorizonY + 0.2, uv.y + uDrop) * (1.0 - smoothstep(0.92, 1.0, uv.y));
    col = mix(col, uInk, uClouds * 0.26 * streak * inSky * uInkScale * smoothstep(0.0, 0.4, uPaintAll));
  }

  for (int i = 0; i < 5; i++) {
    if (i >= uLayers) break;
    vec4 L = uLayer[i];
    float fi = float(i);
    float depth = uLayers > 1 ? fi / float(uLayers - 1) : 1.0;
    vec2 p = uv + uShift * (0.25 + depth) + vec2(0.0, uDrop * (1.0 - depth));
    float x = p.x * aspect;
    float n = fbm(vec2(x * L.z + uSeed * 1.37 + fi * 7.31, fi * 3.7 + uSeed * 0.71));
    float ridged = 1.0 - abs(2.0 * vnoise(vec2(x * L.z * 2.3 + fi * 5.1 + uSeed, fi + uSeed * 0.3)) - 1.0);
    float h = L.x + L.y * ((n - 0.5) * 2.0 + (ridged - 0.5) * 0.35);

    float bleed = 0.0025 + 0.004 * vnoise(vec2(x * 40.0, fi * 9.0));
    float below = (1.0 - smoothstep(h - bleed, h + bleed, p.y));
    if (below > 0.0) { // above this ridge line: no ink from it, skip the expensive part
    if (i == 0) col = mix(col, skyBack, below);
    float fall = clamp((h - p.y) / (0.12 + 0.08 * depth), 0.0, 1.0);
    float tex = fbm3(vec2(x * 18.0, p.y * 22.0) + fi * 4.0 + uSeed);
    float dens = L.w * uInkScale * (1.0 - uMist * 0.95 * fall) * (0.82 + 0.36 * tex);
    float fog = smoothstep(0.42, 0.78, fbm3(vec2(x * 1.6 + uTime * uDrift * (0.4 + depth), p.y * 5.0 + fi * 2.0)));
    dens *= 1.0 - uMist * fog * fall * 0.9;

    // the crest: the brush presses hardest along the ridge line and skips where it runs dry
    float under = h - p.y;
    if (under < 0.03) {
      float crest = 1.0 - smoothstep(0.0, 0.004 + 0.01 * depth, under);
      float press = smoothstep(0.25, 0.7, vnoise(vec2(x * 9.0 + fi * 13.0, fi * 2.0 + uSeed)));
      dens += crest * crest * press * 0.45 * L.w * uInkScale;
    }

    float edge = mix(-0.2, 1.2, uPaint[i]) + (fbm3(vec2(p.y * 14.0, fi * 3.0 + uSeed)) - 0.5) * 0.18;
    float painted = 1.0 - smoothstep(edge - 0.035, edge + 0.035, uv.x);
    col = mix(col, uInk, clamp(below * dens * painted, 0.0, 1.0));
    }
    // the flock flies in front of the ridge it follows and behind the nearer ones
    if (i == uBirdLayer && uBirdCount > 0) col = mix(col, uInk, birdInk(uv, aspect) * 0.8 * uInkScale);
  }

  col += (hash2(uv * uResolution * 0.5) - 0.5) * uGrain * 0.1;
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}`;

// A página tem várias faixas. Um único contexto compõe seus quadros na mesma
// ordem do componente; cada faixa visível guarda sua última impressão em 2D.
export function criarPintorGL(aoMudar) {
  const canvas = document.createElement("canvas");
  const gl = canvas.getContext("webgl2", {
    alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power"
  });
  if (!gl) return null;
  let programa;
  let u;
  const dadosCamadas = new Float32Array(MAX_LAYERS * 4);
  const dadosAves = new Float32Array(8 * 4);
  const intervalos = new WeakMap();
  let limitePixels = Infinity;

  // Mede quadros realmente apresentados. Se a GPU atrasa várias pinturas
  // seguidas, reduz o custo do shader. Impressões paradas usam a resolução cheia.
  function escalaDaPintura(tela, agora) {
    const area = tela.width * tela.height;
    if (agora === null || area < 75000) {
      intervalos.delete(tela);
      return 1;
    }
    let m = intervalos.get(tela);
    if (!m) {
      m = { ultimo: agora, soma: 0, amostras: 0 };
      intervalos.set(tela, m);
    }
    const atraso = Math.min(350, agora - m.ultimo);
    m.ultimo = agora;
    if (atraso > 0) {
      m.soma += atraso;
      m.amostras++;
      if (m.amostras === 6) {
        const media = m.soma / m.amostras;
        if (media > 61) {
          const atual = Math.min(area, limitePixels);
          limitePixels = Math.min(limitePixels, Math.max(75000, atual * 40 / media));
        }
        m.soma = m.amostras = 0;
      }
    }
    return Math.sqrt(Math.min(1, limitePixels / area));
  }

  function preparar() {
    const shaders = [];
    const p = gl.createProgram();
    for (const [tipo, codigo] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]]) {
      const s = gl.createShader(tipo);
      gl.shaderSource(s, codigo);
      gl.compileShader(s);
      gl.attachShader(p, s);
      shaders.push(s);
    }
    gl.linkProgram(p);
    const pronto = gl.getProgramParameter(p, gl.LINK_STATUS);
    for (const s of shaders) gl.deleteShader(s);
    if (!pronto) {
      gl.deleteProgram(p);
      return false;
    }
    programa = p;
    gl.useProgram(p);
    const pontos = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, pontos);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const pos = gl.getAttribLocation(p, "aPos");
    gl.enableVertexAttribArray(pos);
    gl.vertexAttribPointer(pos, 2, gl.FLOAT, false, 0, 0);
    u = {};
    const total = gl.getProgramParameter(p, gl.ACTIVE_UNIFORMS);
    for (let i = 0; i < total; i++) {
      const nome = gl.getActiveUniform(p, i).name;
      u[nome.replace("[0]", "")] = gl.getUniformLocation(p, nome);
    }
    return true;
  }

  if (!preparar()) return null;
  canvas.addEventListener("webglcontextlost", e => {
    e.preventDefault();
    programa = null;
    aoMudar();
  });
  canvas.addEventListener("webglcontextrestored", () => { preparar(); aoMudar(); });

  return {
    get disponivel() { return Boolean(programa) && !gl.isContextLost(); },
    pintar(ctx, f, agora) {
      if (!this.disponivel) return false;
      const escala = escalaDaPintura(ctx.canvas, agora);
      const width = Math.max(1, Math.round(ctx.canvas.width * escala));
      const height = Math.max(1, Math.round(ctx.canvas.height * escala));
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      gl.viewport(0, 0, width, height);
      gl.uniform2f(u.uResolution, width, height);
      gl.uniform1f(u.uTime, f.time);
      gl.uniform1f(u.uSeed, f.seed);
      gl.uniform1f(u.uMist, f.mist);
      gl.uniform1f(u.uDrift, f.drift);
      gl.uniform1f(u.uGrain, escala === 1 ? f.grain : 0);
      f.layers.forEach((l, i) => dadosCamadas.set([l.base, l.amp, l.freq, l.ink], i * 4));
      gl.uniform1i(u.uLayers, f.layers.length);
      gl.uniform4fv(u.uLayer, dadosCamadas);
      gl.uniform1fv(u.uPaint, f.paint);
      gl.uniform1f(u.uPaintAll, f.paintAll);
      gl.uniform2fv(u.uShift, f.shift);
      gl.uniform3fv(u.uPaper, f.paper);
      gl.uniform3fv(u.uInk, f.ink);
      gl.uniform3fv(u.uSunColor, f.sunColor);
      gl.uniform4fv(u.uSun, f.sun);
      gl.uniform1f(u.uInkScale, f.inkScale);
      gl.uniform1f(u.uClouds, f.clouds);
      gl.uniform1f(u.uGlow, f.glow);
      gl.uniform1f(u.uHorizonY, f.horizon);
      f.birds.forEach((b, i) => dadosAves.set([b.x, b.y, b.size, b.flap], i * 4));
      gl.uniform4fv(u.uBird, dadosAves);
      gl.uniform1i(u.uBirdCount, f.birds.length);
      gl.uniform1f(u.uBirdAlpha, f.birdAlpha);
      gl.uniform1f(u.uBirdDir, f.birdDir);
      gl.uniform1i(u.uBirdLayer, f.birdLayer);
      gl.uniform1f(u.uMoon, Number(f.moon));
      gl.uniform1f(u.uSunGrow, f.sunGrow);
      gl.uniform1f(u.uDrop, f.drop);
      gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      ctx.drawImage(canvas, 0, 0, ctx.canvas.width, ctx.canvas.height);
      return escala;
    }
  };
}
