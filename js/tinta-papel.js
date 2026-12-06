/* Desenho em Canvas 2D para aparelhos sem WebGL2. Usa o mesmo relevo, o
   mesmo relógio e o mesmo bando. As aguadas são preparadas uma vez por tamanho. */
import { fbm, hash2, ridgeLineAt, vnoise } from "./ink-ridges.js";

const limitar = n => Math.max(0, Math.min(1, n));
const rgb = c => c.map(v => Math.round(v * 255)).join(",");
const cor = (c, a = 1) => "rgba(" + c + "," + a + ")";
const LADO = 96;
let papel;

function amostraPapel() {
  if (papel) return papel;
  const tile = document.createElement("canvas");
  tile.width = tile.height = LADO;
  const ctx = tile.getContext("2d");
  const img = ctx.createImageData(LADO, LADO);
  const textura = new Float32Array(LADO * LADO);
  for (let j = 0; j < textura.length; j++) {
    const x = j % LADO, y = Math.floor(j / LADO);
    textura[j] = fbm(x / 16, y / 14);
    const v = hash2(x, y) - .5;
    img.data.fill(v < 0 ? 0 : 255, j * 4, j * 4 + 3);
    img.data[j * 4 + 3] = Math.abs(v) * 62;
  }
  ctx.putImageData(img, 0, 0);
  papel = { textura, grao: ctx.createPattern(tile, "repeat") };
  return papel;
}

function prepararAguadas(f, w, h) {
  const { textura } = amostraPapel();
  const margem = Math.ceil(w * .04);
  const opts = { ...f, shift: [0, 0], drop: 0 };
  const tinta = f.ink.map(v => Math.round(v * 255));
  return f.layers.map((l, i) => {
    const tela = document.createElement("canvas");
    tela.width = w + 2 * margem;
    tela.height = Math.ceil(h * 1.05);
    const ctx = tela.getContext("2d");
    const img = ctx.createImageData(tela.width, tela.height);
    const dados = img.data;
    const ceu = new Path2D();
    ceu.moveTo(-margem, -h);
    for (let col = 0; col < tela.width; col++) {
      const x = col - margem;
      const y0 = h * (1 - ridgeLineAt(i, x / w, opts));
      ceu.lineTo(x, y0);
      const pressao = vnoise(x / h * 9 + i * 13, i * 2 + f.seed);
      for (let y = Math.max(0, Math.floor(y0)); y < tela.height; y++) {
        const distancia = (y - y0) / h;
        const pe = limitar(distancia / (.12 + .08 * l.depth));
        const topo = 1 - limitar(distancia / (.004 + .01 * l.depth));
        const tex = textura[((y + i * 11) % LADO) * LADO + col % LADO];
        const carga = (1 - f.mist * .95 * pe) * (.82 + .36 * tex) + topo * topo * pressao * .45;
        const j = 4 * (y * tela.width + col);
        dados[j] = tinta[0];
        dados[j + 1] = tinta[1];
        dados[j + 2] = tinta[2];
        dados[j + 3] = 255 * limitar(y - y0 + .6) * l.ink * f.inkScale * carga;
      }
    }
    ceu.lineTo(tela.width - margem, -h);
    ceu.closePath();
    ctx.putImageData(img, 0, 0);
    return { tela, margem, ceu };
  });
}

// Aguada elíptica com as pontas secas de uma pincelada horizontal.
function bruma(ctx, x, y, rx, ry, tinta, intensidade) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(rx, ry);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, cor(tinta, intensidade));
  g.addColorStop(.57, cor(tinta, intensidade * .54));
  g.addColorStop(1, cor(tinta, 0));
  ctx.fillStyle = g;
  ctx.fillRect(-1, -1, 2, 2);
  ctx.restore();
}

function pintarCeu(ctx, f, distante, w, h, tinta, fundo) {
  ctx.fillStyle = cor(fundo);
  ctx.fillRect(0, 0, w, h);
  const lavagem = ctx.createLinearGradient(0, 0, 0, h * .55);
  lavagem.addColorStop(0, cor(tinta, .05 * f.inkScale));
  lavagem.addColorStop(1, cor(tinta, 0));
  ctx.fillStyle = lavagem;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  const dx = -w * f.shift[0] * .25;
  const dy = h * (f.drop + f.shift[1] * .25);
  ctx.translate(dx, dy);
  ctx.clip(distante.ceu);
  ctx.translate(-dx, -dy);
  const tempo = f.time * f.drift;
  if (f.sun[3] && f.sunGrow > 0) {
    const x = w * (f.sun[0] + f.shift[0] * .1);
    const y = h * (1 - f.sun[1] - f.shift[1] * .1 + f.drop * 2.2);
    const r = h * f.sun[2] * (.15 + .85 * f.sunGrow);
    const sol = rgb(f.sunColor);
    bruma(ctx, x, y, r * 3.3, r * 3.3, sol, f.glow * .2 * f.sunGrow);
    const disco = new Path2D();
    for (let i = 0; i <= 64; i++) {
      const a = i * Math.PI / 32;
      const nx = Math.cos(a), ny = Math.sin(a);
      const raio = r * (1 + (fbm(nx * 1.6 + f.seed, ny * 1.6) - .5) * (f.moon ? .025 : .07));
      if (i === 0) disco.moveTo(x + raio * nx, y + raio * ny);
      else disco.lineTo(x + raio * nx, y + raio * ny);
    }
    disco.closePath();
    const pig = ctx.createRadialGradient(x - r * .2, y - r * .15, r * .1, x, y, r);
    pig.addColorStop(0, cor(sol, .65));
    pig.addColorStop(.72, cor(sol, .80));
    pig.addColorStop(1, cor(sol, .95));
    ctx.globalAlpha = limitar(f.sunGrow * 5);
    ctx.fillStyle = pig;
    ctx.fill(disco);
    ctx.save();
    ctx.clip(disco);
    for (let i = 0; i < 9; i++) {
      bruma(ctx, x + (hash2(i, f.seed) * 2 - 1) * r, y + (hash2(f.seed, i) * 2 - 1) * r,
        .44 * r, .32 * r, fundo, f.moon ? .22 : .09);
    }
    ctx.restore();
    bruma(ctx, x + Math.sin(tempo * .6 + f.seed) * r, y + r * .42,
      r * 2.4, r * .24, fundo, f.clouds * 1.45);
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 5; i++) {
    const x = ((hash2(i + 19, f.seed) * 1.48 + tempo * (.011 + i * .001)) % 1.48 - .24) * w;
    const y = (.12 + .22 * hash2(f.seed, i) + f.drop) * h;
    bruma(ctx, x, y, w * (.13 + hash2(i, f.seed) * .12), h * .018,
      tinta, f.clouds * .35 * f.inkScale * limitar(f.paintAll / .4));
  }
  ctx.restore();
}

function pintarAves(ctx, f, w, h, tinta) {
  ctx.fillStyle = cor(tinta, .85 * f.birdAlpha * f.inkScale);
  for (const b of f.birds) {
    const s = b.size * h;
    ctx.save();
    ctx.translate(b.x * w, (1 - b.y) * h);
    ctx.scale(s, -s);
    ctx.beginPath();
    for (let i = -10; i <= 10; i++) {
      const x = i / 10, a = Math.abs(x);
      const y = b.flap * a - .28 * a * a + .06;
      if (i === -10) ctx.moveTo(x, y);
      else ctx.lineTo(x, y + .12 * (1 - a));
    }
    for (let i = 10; i >= -10; i--) {
      const x = i / 10, a = Math.abs(x);
      ctx.lineTo(x, b.flap * a - .28 * a * a - .10 * (1 - a));
    }
    ctx.fill();
    ctx.restore();
  }
}

export function pintarEmPapel(ctx, f, cena) {
  const { width: w, height: h } = ctx.canvas;
  const tinta = rgb(f.ink), fundo = rgb(f.paper);
  if (!cena.aguadas) cena.aguadas = prepararAguadas(f, w, h);
  pintarCeu(ctx, f, cena.aguadas[0], w, h, tinta, fundo);
  for (const [i, camada] of f.layers.entries()) {
    const { tela, margem } = cena.aguadas[i];
    const k = .25 + camada.depth;
    const dx = -f.shift[0] * k * w, dy = (f.shift[1] * k + f.drop * (1 - camada.depth)) * h;
    if (f.paint[i] > 0) {
      ctx.save();
      if (f.paint[i] < 1) {
        const borda = (-.2 + 1.4 * f.paint[i]) * w;
        ctx.beginPath();
        ctx.moveTo(-1, -1);
        for (let y = -2; y <= h + 5; y += 4) {
          ctx.lineTo(borda + (fbm(y / h * 14, i * 3 + f.seed) - .5) * .18 * w, y);
        }
        ctx.lineTo(-1, h + 5);
        ctx.clip();
      }
      ctx.drawImage(tela, dx - margem, dy);
      const vento = f.time * f.drift * (.4 + camada.depth);
      for (let j = 0; j < 2; j++) {
        const x = ((hash2(i + j * 9, f.seed) + vento * .06) % 1.6 - .3) * w;
        bruma(ctx, x, dy + h * (1 - camada.base + .12), w * .32, h * .047, fundo, f.mist * .36);
      }
      ctx.restore();
    }
    if (i === f.birdLayer) pintarAves(ctx, f, w, h, tinta);
  }
  granularPapel(ctx, f.grain);
}

// O grão fica na resolução do papel, inclusive se a paisagem for ampliada
// para manter o movimento fluido em uma GPU mais lenta.
export function granularPapel(ctx, intensidade) {
  ctx.globalAlpha = intensidade;
  ctx.fillStyle = amostraPapel().grao;
  ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.globalAlpha = 1;
}
