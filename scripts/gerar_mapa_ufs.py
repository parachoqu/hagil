#!/usr/bin/env python3
"""Gera os 27 caminhos SVG das UFs brasileiras a partir da malha oficial do IBGE
e embute estaticamente em js/distribuidores.js (mesma projeção do brasilPath).

Uso:
    python3 scripts/gerar_mapa_ufs.py
"""

from __future__ import annotations

import json
import math
import re
import urllib.request
from pathlib import Path

RAIZ = Path(__file__).resolve().parent.parent
ARQUIVO_DIST = RAIZ / "js" / "distribuidores.js"
URL_IBGE = (
    "https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR"
    "?intrarregiao=UF&formato=application/vnd.geo+json&qualidade=minima"
)

# Projeção exata usada em js/main.js e js/distribuidores.js
MIN_LON = -73.9833
MAX_LAT = 5.2718
ESCALA = 9.739693866
OFF_X = 33.196475256
OFF_Y = 18.0

UF_META = {
    "11": ("RO", "Rondônia", "Norte"),
    "12": ("AC", "Acre", "Norte"),
    "13": ("AM", "Amazonas", "Norte"),
    "14": ("RR", "Roraima", "Norte"),
    "15": ("PA", "Pará", "Norte"),
    "16": ("AP", "Amapá", "Norte"),
    "17": ("TO", "Tocantins", "Norte"),
    "21": ("MA", "Maranhão", "Nordeste"),
    "22": ("PI", "Piauí", "Nordeste"),
    "23": ("CE", "Ceará", "Nordeste"),
    "24": ("RN", "Rio Grande do Norte", "Nordeste"),
    "25": ("PB", "Paraíba", "Nordeste"),
    "26": ("PE", "Pernambuco", "Nordeste"),
    "27": ("AL", "Alagoas", "Nordeste"),
    "28": ("SE", "Sergipe", "Nordeste"),
    "29": ("BA", "Bahia", "Nordeste"),
    "31": ("MG", "Minas Gerais", "Sudeste"),
    "32": ("ES", "Espírito Santo", "Sudeste"),
    "33": ("RJ", "Rio de Janeiro", "Sudeste"),
    "35": ("SP", "São Paulo", "Sudeste"),
    "41": ("PR", "Paraná", "Sul"),
    "42": ("SC", "Santa Catarina", "Sul"),
    "43": ("RS", "Rio Grande do Sul", "Sul"),
    "50": ("MS", "Mato Grosso do Sul", "Centro-Oeste"),
    "51": ("MT", "Mato Grosso", "Centro-Oeste"),
    "52": ("GO", "Goiás", "Centro-Oeste"),
    "53": ("DF", "Distrito Federal", "Centro-Oeste"),
}

# Ajustes finos de centro visual (em coordenadas projetadas) para evitar
# sobreposição entre clusters de estados vizinhos pequenos no litoral.
AJUSTE_CENTRO = {
    "DF": (3.0, -3.0),
    "RJ": (4.0, 4.0),
    "ES": (4.0, 0.0),
    "SE": (3.0, 2.0),
    "AL": (4.0, 0.0),
    "PE": (4.0, -2.0),
    "PB": (5.0, -1.0),
    "RN": (3.0, -2.0),
    "SC": (3.0, 1.0),
    "GO": (-3.0, 4.0),
}


def projeta(lon: float, lat: float) -> tuple[float, float]:
    x = OFF_X + (lon - MIN_LON) * ESCALA
    y = OFF_Y + (MAX_LAT - lat) * ESCALA
    return (x, y)


def area_anel(pts: list[tuple[float, float]]) -> float:
    if len(pts) < 3:
        return 0.0
    s = 0.0
    for i in range(len(pts)):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % len(pts)]
        s += x1 * y2 - x2 * y1
    return abs(s) * 0.5


def centroide_anel(pts: list[tuple[float, float]]) -> tuple[float, float]:
    if len(pts) < 3:
        return pts[0] if pts else (220.0, 200.0)
    a = 0.0
    cx = 0.0
    cy = 0.0
    for i in range(len(pts)):
        x1, y1 = pts[i]
        x2, y2 = pts[(i + 1) % len(pts)]
        c = x1 * y2 - x2 * y1
        a += c
        cx += (x1 + x2) * c
        cy += (y1 + y2) * c
    if abs(a) < 1e-6:
        xs = [p[0] for p in pts]
        ys = [p[1] for p in pts]
        return ((min(xs) + max(xs)) / 2, (min(ys) + max(ys)) / 2)
    return (cx / (3.0 * a), cy / (3.0 * a))


def dp_simplifica(pts: list[tuple[float, float]], eps: float) -> list[tuple[float, float]]:
    if len(pts) <= 3:
        return pts
    x1, y1 = pts[0]
    x2, y2 = pts[-1]
    dx = x2 - x1
    dy = y2 - y1
    norm = math.hypot(dx, dy)
    max_d = -1.0
    idx = 0
    for i in range(1, len(pts) - 1):
        px, py = pts[i]
        if norm < 1e-9:
            d = math.hypot(px - x1, py - y1)
        else:
            d = abs(dy * px - dx * py + x2 * y1 - y2 * x1) / norm
        if d > max_d:
            max_d = d
            idx = i
    if max_d > eps:
        esq = dp_simplifica(pts[: idx + 1], eps)
        dir_ = dp_simplifica(pts[idx:], eps)
        return esq[:-1] + dir_
    return [pts[0], pts[-1]]


def aneis_de_geometria(geom: dict) -> list[list[tuple[float, float]]]:
    tipo = geom.get("type")
    coords = geom.get("coordinates", [])
    aneis = []
    if tipo == "Polygon":
        for anel in coords:
            aneis.append([projeta(lon, lat) for lon, lat in anel])
    elif tipo == "MultiPolygon":
        for poly in coords:
            for anel in poly:
                aneis.append([projeta(lon, lat) for lon, lat in anel])
    return aneis


def formata_path(aneis: list[list[tuple[float, float]]]) -> tuple[str, tuple[float, float]]:
    maior_area = -1.0
    maior_anel = []
    partes = []
    for anel in aneis:
        a = area_anel(anel)
        if a > maior_area:
            maior_area = a
            maior_anel = anel
        # Ignora ilhotas microscópicas (< 2 px²) para manter o SVG limpo e leve
        if a < 2.0 and len(aneis) > 1:
            continue
        simp = dp_simplifica(anel, 0.55)
        if len(simp) < 3:
            continue
        segs = [f"M{simp[0][0]:.1f} {simp[0][1]:.1f}"] + [
            f"L{x:.1f} {y:.1f}" for x, y in simp[1:]
        ]
        partes.append(" ".join(segs) + " Z")
    cx, cy = centroide_anel(maior_anel)
    return (" ".join(partes), (cx, cy))


def main() -> None:
    req = urllib.request.Request(URL_IBGE, headers={"User-Agent": "HagilSiteBuilder/1.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        geo = json.loads(resp.read().decode("utf-8"))

    estados = []
    for feat in geo.get("features", []):
        cod = str(feat.get("properties", {}).get("codarea", ""))
        if cod not in UF_META:
            continue
        uf, nome, regiao = UF_META[cod]
        aneis = aneis_de_geometria(feat.get("geometry", {}))
        d, (cx, cy) = formata_path(aneis)
        dx, dy = AJUSTE_CENTRO.get(uf, (0.0, 0.0))
        estados.append({
            "uf": uf,
            "nome": nome,
            "regiao": regiao,
            "cx": round(cx + dx, 1),
            "cy": round(cy + dy, 1),
            "d": d,
        })

    estados.sort(key=lambda e: e["uf"])
    assert len(estados) == 27, f"Esperado 27 UFs, obtido {len(estados)}"

    txt = ARQUIVO_DIST.read_text(encoding="utf-8")
    m = re.search(r"window\.HAGIL_DISTRIBUIDORES\s*=\s*Object\.freeze\((\{.*\})\);", txt, re.S)
    if not m:
        raise RuntimeError("Formato inesperado em js/distribuidores.js")
    cabecalho = txt[: m.start()].strip()
    dados = json.loads(m.group(1))
    dados["snapshot"]["fonteEstados"] = URL_IBGE
    dados["estados"] = estados

    novo_conteudo = (
        f"{cabecalho}\n"
        f"window.HAGIL_DISTRIBUIDORES = Object.freeze("
        f"{json.dumps(dados, ensure_ascii=False, indent=2)});\n"
    )
    ARQUIVO_DIST.write_text(novo_conteudo, encoding="utf-8")
    print(f"Sucesso: {len(estados)} UFs gravadas em {ARQUIVO_DIST.name} ({len(novo_conteudo)//1024} KB)")


if __name__ == "__main__":
    main()
