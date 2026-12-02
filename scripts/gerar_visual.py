"""Extrai a tinta de cada embalagem e grava js/catalogo-visual.js.

    python3 -B scripts/gerar_visual.py            # grava js/catalogo-visual.js
    python3 -B scripts/gerar_visual.py --folha F  # grava também uma folha de conferência PNG

Não toca em js/catalogo.js (gerado por gerar_catalogo.py). Só lê as imagens
dos packshots e a lista de produtos. A tinta é a cor do corpo da embalagem:
ignora branco, preto, cinza e o dourado dos rótulos. O CSS deriva claros e
escuros a partir dela com color-mix(), então basta uma cor-base por produto.
"""

import colorsys
import json
import subprocess
import sys
from pathlib import Path

from PIL import Image, ImageDraw

RAIZ = Path(__file__).resolve().parent.parent
SAIDA = RAIZ / "js" / "catalogo-visual.js"

# Linha premium, definida pelo cliente: nomes em gradiente dourado.
PREMIUM = [
    "dynamis-mh1000",
    "maximo-baby-h1000",
    "maximo-l-h1000",
    "maximo-c-h1000",
]

# Correções manuais onde a média de pixels erra (embalagens pretas e douradas,
# multicoloridas ou brancas). id -> "#RRGGBB". Preenchido após conferir a folha.
CORRECOES = {
    "reproducao-gold": "#34322E",   # saco preto e dourado: carvão
    "dynamis-mh1000": "#1B5A45",    # verde-floresta profundo do saco
    "curae-hc1000": "#E4C316",      # amarelo vivo (a média escurece para mostarda)
    "dhermus": "#E6CD28",
    "dhermus-creme": "#E6CF3A",
}

NEUTRO = (58, 58, 54)  # carvão, quando a embalagem não tem cor de corpo


def produtos():
    js = (
        "global.window={};require('./js/catalogo.js');"
        "console.log(JSON.stringify(window.HAGIL_CATALOGO.produtos.map("
        "p=>({id:p.id,nome:p.nome,imagem:p.imagem}))))"
    )
    saida = subprocess.run(
        ["node", "-e", js], cwd=RAIZ, capture_output=True, text=True, check=True
    ).stdout
    return json.loads(saida)


def tinta(caminho):
    im = Image.open(caminho).convert("RGBA")
    im.thumbnail((240, 240))
    px = im.load()
    larg, alt = im.size
    bins = {}  # faixa de matiz (15 graus) -> [peso, r, g, b]
    for y in range(alt):
        for x in range(larg):
            r, g, b, a = px[x, y]
            if a < 200:
                continue
            h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
            if v < 0.18 or (s < 0.15 and v > 0.85) or s < 0.28:
                continue  # preto, branco, cinza
            if 0.08 <= h <= 0.15 and s >= 0.38 and v >= 0.45:
                continue  # dourado dos rótulos
            peso = s * v
            faixa = int(h * 24) % 24
            acc = bins.setdefault(faixa, [0.0, 0.0, 0.0, 0.0])
            acc[0] += peso
            acc[1] += r * peso
            acc[2] += g * peso
            acc[3] += b * peso
    if not bins:
        return NEUTRO
    p, r, g, b = max(bins.values(), key=lambda acc: acc[0])
    r, g, b = r / p, g / p, b / p
    h, s, v = colorsys.rgb_to_hsv(r / 255, g / 255, b / 255)
    s = min(max(s, 0.40), 0.85)
    v = min(max(v, 0.42), 0.78)
    r, g, b = colorsys.hsv_to_rgb(h, s, v)
    return (round(r * 255), round(g * 255), round(b * 255))


def hexa(c):
    return "#%02X%02X%02X" % c


def folha(itens, tintas, destino):
    colunas, cel_w, cel_h = 6, 230, 250
    linhas = (len(itens) + colunas - 1) // colunas
    img = Image.new("RGB", (colunas * cel_w, linhas * cel_h), (244, 240, 229))
    d = ImageDraw.Draw(img)
    for i, p in enumerate(itens):
        cx, cy = (i % colunas) * cel_w, (i // colunas) * cel_h
        cor = tintas[p["id"]]
        d.rectangle([cx + 6, cy + 6, cx + cel_w - 6, cy + cel_h - 6], fill=cor)
        emb = Image.open(RAIZ / p["imagem"]).convert("RGBA")
        emb.thumbnail((cel_w - 40, cel_h - 70))
        img.paste(emb, (cx + (cel_w - emb.width) // 2, cy + 14), emb)
        d.text((cx + 12, cy + cel_h - 40), p["id"][:30], fill=(255, 255, 255))
        d.text((cx + 12, cy + cel_h - 24), hexa(cor), fill=(255, 255, 255))
    img.save(destino)
    print(f"folha de conferência: {destino}")


def main():
    itens = produtos()
    tintas = {}
    for p in itens:
        if p["id"] in CORRECOES:
            h = CORRECOES[p["id"]].lstrip("#")
            tintas[p["id"]] = tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))
        else:
            tintas[p["id"]] = tinta(RAIZ / p["imagem"])

    ausentes = [pid for pid in PREMIUM if pid not in tintas]
    if ausentes:
        raise SystemExit(f"premium sem produto no catálogo: {ausentes}")

    corpo = ",\n".join(f'    "{pid}": "{hexa(c)}"' for pid, c in tintas.items())
    premium = ", ".join(f'"{pid}"' for pid in PREMIUM)
    SAIDA.write_text(
        "/* Gerado por scripts/gerar_visual.py. Não editar à mão.\n"
        "   tintas: cor-base do corpo de cada embalagem (alimenta --tinta nos painéis de papel).\n"
        "   premium: produtos da linha premium (nome em gradiente dourado). */\n"
        "window.HAGIL_VISUAL = {\n"
        f"  premium: [{premium}],\n"
        "  tintas: {\n" + corpo + "\n  }\n};\n",
        encoding="utf-8",
    )
    print(f"{len(tintas)} tintas gravadas em {SAIDA.relative_to(RAIZ)}")

    if "--folha" in sys.argv:
        destino = Path(sys.argv[sys.argv.index("--folha") + 1])
        folha(itens, tintas, destino)


if __name__ == "__main__":
    main()
