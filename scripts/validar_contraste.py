"""Contraste medido nos pixels renderizados, não estimado no papel.

O refino introduziu véus tingidos, superfícies alternadas e faixas de
dissolução. Qualquer uma dessas camadas pode clarear o fundo sob um texto
pequeno e derrubar a razão de contraste sem que nada pareça errado.

Como funciona: para cada alvo, lê-se a cor computada do texto, captura-se a
caixa inteira do elemento e toma-se a MEDIANA dos pixels como fundo. A
mediana é o fundo por construção — glifos cobrem bem menos da metade de uma
caixa de texto — e é imune à borda antialiasada das letras, que era o que
fazia uma amostragem por ponto acusar falso positivo. A decodificação do PNG
acontece num canvas dentro da própria página, sem tocar no DOM.

Limiar: 4,5:1 para texto normal e 3:1 para texto grande (>=24px, ou >=18.66px
em peso 700), conforme WCAG 2.2 AA.
"""

import asyncio
import base64
import json
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _cdp_comum import Ambiente  # noqa: E402

# Os banners fora do capítulo ativo vivem à direita do scroller horizontal.
# Um recorte de tela sobre eles captura o creme da seção, não a cena — e a
# medição sairia falsamente aprovada ou falsamente reprovada. Isolar o
# capítulo (o mesmo caminho que o usuário percorre) põe a cena sob o recorte.
ISOLA = """
(n => {
    const b = [...document.querySelectorAll('[data-carrossel-banner]')];
    const marcas = document.querySelectorAll('[data-carrossel-para]');
    if (marcas[n]) marcas[n].click();
    b.forEach((x, i) => { x.style.display = i === n ? '' : 'none'; });
    const t = document.querySelector('[data-carrossel-trilha]');
    if (t) { t.style.overflow = 'hidden'; t.scrollLeft = 0; }
})(%d)
"""

ALVOS = [
    ("contagem · tile bovinos (tinta ocre)", "index.html",
     '.especie[data-especie="bovinos"] .especie__contagem'),
    ("contagem · tile caprinos (tinta areia, a mais clara)", "index.html",
     '.especie[data-especie="caprinos"] .especie__contagem'),
    ("contagem · tile pet (tinta céu)", "index.html",
     '.especie[data-especie="pet"] .especie__contagem'),
    ("contagem · tile bubalinos (tinta profundo)", "index.html",
     '.especie[data-especie="bubalinos"] .especie__contagem'),
    ("nome do tile de espécie", "index.html",
     '.especie[data-especie="caprinos"] .especie__rotulo strong'),
    ("hero · título, linha condensada", "index.html", '.hero__t1'),
    ("hero · título, linha extralarga em lima", "index.html", '.hero__t2'),
    ("hero · apoio", "index.html", '.hero__apoio'),
    ("hero · provas em linha", "index.html", '.hero__claims li'),
    ("hero · link Seja um distribuidor", "index.html", '.hero__acoes .link-texto'),
    ("espécies · apoio do cabeçalho", "index.html", '.especies__apoio'),
    ("espécies · fases em Bovinos", "index.html", '.especie[data-especie="bovinos"] .especie__fases'),
    ("campanhas · subtítulo da seção", "index.html", '.campanhas__subtitulo'),
    ("campanhas · subtítulo do produto no Dynamis", "index.html", 0, '.campanha--dynamis .subtitulo-produto'),
    ("campanhas · subtítulo do produto no Máximo Baby", "index.html", 1, '.campanha--baby .subtitulo-produto'),
    ("campanhas · subtítulo do produto no Enthérikos", "index.html", 2, '.campanha--entherikos .subtitulo-produto'),
    ("campanhas · link Encontrar distribuidor no Dynamis", "index.html", 0, '.campanha--dynamis .campanha__acoes .link-texto'),
    ("campanhas · link Encontrar distribuidor no Máximo Baby", "index.html", 1, '.campanha--baby .campanha__acoes .link-texto'),
    ("campanhas · fase de um capítulo no dock", "index.html", '.campanhas__capitulo-fase'),
    ("apoio do Máximo Baby sobre a névoa", "index.html",
     1, '.campanha--baby .campanha__apoio'),
    ("ficha do Máximo Baby", "index.html", 1, '.campanha--baby .campanha__ficha'),
    ("título do Máximo Baby", "index.html", 1, '.campanha--baby .campanha__editorial h3'),
    ("apoio do Dynamis", "index.html", 0, '.campanha--dynamis .campanha__apoio'),
    ("ficha do Enthérikos", "index.html", 2, '.campanha--entherikos .campanha__ficha'),
    # Fase 2: destaques, prova, conteúdo, rede, chamada final e rodapé
    ("destaques · subtítulo do produto", "index.html", '.destaque .subtitulo-produto'),
    ("destaques · função do Endecthon", "index.html", '.destaque__funcao'),
    ("destaques · fases no painel", "index.html", '.destaque:nth-child(3) .destaque__fases'),
    ("prova · texto de abertura", "index.html", '.prova__lead'),
    ("prova · legenda da foto", "index.html", '.prova__foto figcaption'),
    ("prova · texto da credencial", "index.html", '.credencial__texto'),
    ("prova · descrição de um diferencial", "index.html", '.diferenciais dd'),
    ("prova · resumo institucional", "index.html", '.institucional summary'),
    ("conteúdo · apoio do cabeçalho", "index.html", '.conteudo .apoio-secao'),
    ("conteúdo · meta da capa sobre a foto", "index.html", '.editorial__meta'),
    ("conteúdo · resumo da capa", "index.html", '.editorial__resumo'),
    ("conteúdo · ação da capa", "index.html", '.editorial__acao'),
    ("conteúdo · tipo na lista", "index.html", '.editorial__tipo'),
    ("data no editorial", "index.html", '.editorial__data'),
    ("conteúdo · filtro ativo", "index.html", '#editorial-abas .pilula[aria-pressed="true"]'),
    ("conteúdo · filtro inativo", "index.html", '#editorial-abas .pilula[aria-pressed="false"]'),
    ("rede · apoio", "index.html", '.rede .apoio-secao'),
    ("rede · legenda do mapa", "index.html", '.rede__legenda li'),
    ("rede · filtro ativo", "index.html", '.rede .pilula[aria-pressed="true"]'),
    ("rede · filtro inativo", "index.html", '.rede .pilula[aria-pressed="false"]'),
    ("rede · rótulo do seletor de UF", "index.html", '.rede__uf-rotulo'),
    ("rede · horário do atendimento", "index.html", '.suporte__texto p'),
    ("rede · tipo de canal", "index.html", '.suporte__tipo'),
    ("chamada · voz extralarga", "index.html", '.chamada__t2'),
    ("chamada · apoio", "index.html", '.chamada__apoio'),
    ("chamada · link Enviar e-mail", "index.html", '.chamada .link-texto'),
    ("rodapé · texto da marca", "index.html", '.rodape__marca p'),
    ("rodapé · linha de base", "index.html", '.rodape__base span'),
    # Fase 3: catálogo e modal rápido de produto
    ("catálogo · título abertura, voz condensada", "produtos.html", '.catalogo-hero__t1'),
    ("catálogo · título abertura, voz extralarga em lima", "produtos.html", '.catalogo-hero__t2'),
    ("catálogo · apoio da abertura", "produtos.html", '.catalogo-hero__apoio'),
    ("catálogo · contagem na barra sticky", "produtos.html", '#filtros-contagem'),
    ("catálogo · pílula de segmento ativa", "produtos.html", '#filtros-linhas .pilula[aria-pressed="true"]'),
    ("catálogo · pílula de espécie inativa", "produtos.html", '#filtros-especies .pilula[aria-pressed="false"]'),
    ("catálogo · subtítulo no destaque líder escuro", "produtos.html", '.vitrine-card--lider .subtitulo-produto'),
    ("catálogo · fases no destaque líder escuro", "produtos.html", '.vitrine-card--lider .vitrine-card__fases'),
    ("subtítulo em card de superfície alternada", "produtos.html",
     '.card-prod:nth-child(3n+2) .subtitulo-produto'),
    ("etiqueta de espécie no card do catálogo", "produtos.html", '.card-prod .card-prod__chips span'),
    ("etiqueta +N no card do catálogo", "produtos.html", '.card-prod .card-prod__chip-mais'),
    ("nota do catálogo", "produtos.html", '.catalogo__nota'),
    ("modal rápido · subtítulo do produto", "produtos.html?produto=dynamis-mh1000", '#produto-modal-sub'),
    ("modal rápido · fase do ciclo", "produtos.html?produto=dynamis-mh1000", '.produto-modal__lista--fases li'),
    ("modal rápido · link Ver página completa", "produtos.html?produto=dynamis-mh1000", '#produto-modal-pagina'),
    # Fase 4: página de produto (tinta escura, tinta amarela clara e corpo)
    ("produto · subtítulo no hero (Dynamis)", "produto.html?id=dynamis-mh1000", '.produto-hero .subtitulo-produto'),
    ("produto · apoio no hero (Dynamis)", "produto.html?id=dynamis-mh1000", '.produto-hero__apoio'),
    ("produto · link WhatsApp no hero (Dynamis)", "produto.html?id=dynamis-mh1000", '.produto-hero .link-texto--luz'),
    ("produto · apoio no hero amarelo (Dhermus)", "produto.html?id=dhermus", '.produto-hero__apoio'),
    ("produto · link WhatsApp no hero amarelo (Dhermus)", "produto.html?id=dhermus", '.produto-hero .link-texto--luz'),
    ("produto · rótulo na ficha", "produto.html?id=dynamis-mh1000", '.ficha-linhas dt'),
    ("produto · chip de fase na ficha", "produto.html?id=dynamis-mh1000", '.alcance__chip--fase'),
    ("orientação de uso em produto", "produto.html?id=dynamis-mh1000", '.ficha-painel--orientacao .ficha-painel__lead'),
    ("produto · status dos distribuidores", "produto.html?id=dynamis-mh1000", '.prod-dist__status'),
    ("produto · botão WhatsApp do distribuidor", "produto.html?id=dynamis-mh1000", '.prod-dist-card__wa'),
    ("produto · texto do aside escuro", "produto.html?id=dynamis-mh1000", '.produto-cta p'),
    ("produto · subtítulo em relacionados", "produto.html?id=dynamis-mh1000", '.produto-familia__info .subtitulo-produto'),
    ("produto · aviso legal", "produto.html?id=dynamis-mh1000", '.produto__aviso'),
    ("claim real na campanha Dynamis", "index.html", 0, '.campanha--dynamis .campanha__claims li'),
    ("claim real na campanha Máximo Baby", "index.html", 1, '.campanha--baby .campanha__claims li'),
    ("claim real na campanha Enthérikos", "index.html", 2, '.campanha--entherikos .campanha__claims li'),
    ("chip de distribuidor na página de produto", "produto.html?id=dynamis-mh1000", '.prod-uf-chip.ativo'),
]

SONDA = """
(sel => {
    const el = document.querySelector(sel);
    if (!el) return null;
    // instantâneo: o html tem scroll-behavior: smooth e a captura não espera
    el.scrollIntoView({ block: 'center', behavior: 'instant' });
    const r = el.getBoundingClientRect();
    const est = getComputedStyle(el);
    return {
        x: r.left, y: r.top, w: r.width, h: r.height,
        sx: window.scrollX, sy: window.scrollY,
        cor: est.color,
        px: parseFloat(est.fontSize),
        peso: est.fontWeight
    };
})(%s)
"""

# Decodifica o recorte num canvas fora do DOM e devolve a mediana por canal.
LE_FUNDO = """
(async (b64) => {
    const img = new Image();
    img.src = 'data:image/png;base64,' + b64;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width; c.height = img.height;
    const g = c.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    const d = g.getImageData(0, 0, img.width, img.height).data;
    const canais = [[], [], []];
    for (let i = 0; i < d.length; i += 4) {
        canais[0].push(d[i]); canais[1].push(d[i + 1]); canais[2].push(d[i + 2]);
    }
    return canais.map(v => {
        v.sort((a, b) => a - b);
        return v[Math.floor(v.length / 2)];
    });
})(%s)
"""


def canal(v):
    v /= 255
    return v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4


def luminancia(rgb):
    r, g, b = (canal(c) for c in rgb)
    return 0.2126 * r + 0.7152 * g + 0.0722 * b


def razao(a, b):
    la, lb = luminancia(a), luminancia(b)
    claro, escuro = max(la, lb), min(la, lb)
    return (claro + 0.05) / (escuro + 0.05)


def compoe(cor_css, fundo):
    """Compõe uma cor CSS (possivelmente com alfa) sobre o fundo medido.

    Aceita rgb()/rgba() e color(srgb r g b / a), que é como o Chromium
    devolve as cores que saem de color-mix()."""
    n = cor_css[cor_css.index("(") + 1:cor_css.rindex(")")]
    partes = n.replace("/", " ").replace(",", " ").split()
    srgb = cor_css.startswith("color(")
    if srgb:
        partes = partes[1:]  # descarta o nome do espaço de cor
    p = [float(x) for x in partes]
    r, g, b = p[0], p[1], p[2]
    if srgb:
        r, g, b = r * 255, g * 255, b * 255
    a = p[3] if len(p) > 3 else 1.0
    return [a * c + (1 - a) * f for c, f in zip((r, g, b), fundo)]


async def main():
    falhas = []
    async with Ambiente() as amb:
        cdp = amb.cdp
        # Janela de 900px: a captura sem captureBeyondViewport só enxerga o que
        # está pintado na tela (o alvo é centralizado antes de cada recorte).
        await cdp.viewport(1440, 900, dsf=1)
        pagina_atual = None

        for alvo in ALVOS:
            if len(alvo) == 4:
                nome, pagina, capitulo, seletor = alvo
            else:
                nome, pagina, seletor = alvo
                capitulo = None

            if pagina != pagina_atual or capitulo is not None:
                await cdp.ir(amb.url(pagina))
                await cdp.assentar()
                pagina_atual = pagina
            if capitulo is not None:
                await cdp.js(ISOLA % capitulo)
                await asyncio.sleep(2.1)

            m = await cdp.js(SONDA % json.dumps(seletor))
            if not m:
                print(f"  [!] alvo ausente: {nome}")
                continue

            recorte = {"x": m["sx"] + m["x"], "y": m["sy"] + m["y"],
                       "width": max(4, m["w"]), "height": max(4, m["h"]), "scale": 1}
            # Sem captureBeyondViewport: ele redimensiona a janela durante a
            # captura e as media queries de largura disparam no meio do recorte.
            r = await cdp.cmd("Page.captureScreenshot", {
                "format": "png", "clip": recorte, "captureBeyondViewport": False})
            fundo = await cdp.js(LE_FUNDO % json.dumps(r["data"]), aguarda=True)

            texto = compoe(m["cor"], fundo)
            ratio = razao(texto, fundo)
            grande = m["px"] >= 24 or (m["px"] >= 18.66 and int(m["peso"] or 400) >= 700)
            minimo = 3.0 if grande else 4.5
            ok = ratio >= minimo
            if not ok:
                falhas.append(f"{nome}: {ratio:.2f}:1 (mínimo {minimo})")
            print(f"  [{'ok ' if ok else 'FALHA'}] {ratio:5.2f}:1  (min {minimo})  {nome}"
                  f"   texto rgb({int(texto[0])},{int(texto[1])},{int(texto[2])})"
                  f" sobre rgb({fundo[0]},{fundo[1]},{fundo[2]})")

    print("\n" + "=" * 60)
    if falhas:
        print("ABAIXO DO MÍNIMO AA:")
        for f in falhas:
            print("  ·", f)
        return 1
    print("Todos os pares medidos passam no AA da WCAG 2.2.")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
