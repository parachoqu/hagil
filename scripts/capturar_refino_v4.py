"""Capturas do refino v4 (Campo em camadas) → prints/refino_v4/

Modos: home | desktop | mobile | sweep | movimento | modais | tudo (padrão).
`modais` refaz só os prints dos três modais (15, 17 e 18), no desktop e no
celular.

As capturas estáticas usam prefers-reduced-motion para fotografar o estado
final de projeto (sem depender de tempo). O modo `movimento` roda sem
reduced-motion e fotografa quadros com rolagem e ponteiro.
Preserva prints/refino_v3/ intacto para comparação antes/depois.
"""

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _cdp_comum import Ambiente, RAIZ  # noqa: E402

SAIDA = RAIZ / "prints" / "refino_v4"
CAPITULOS = ["dynamis", "maximo_baby", "entherikos"]

# Cada item aceita vários seletores: o primeiro que existir vence. Assim o
# mesmo script serve antes, durante e depois da migração das seções.
SECOES = [
    ("01_hero", ["section.hero", "section.campaign.hero"]),
    ("02_especies", ["section.especies"]),
    ("04_destaques", ["section.destaques"]),
    ("05_prova", ["section.prova", "section#prova", "section#empresa"]),
    ("06_ciencia", ["#ciencia"]),
    ("07_conteudo", ["section.conteudo"]),
    ("08_rede", ["section.rede", "section#distribuidores"]),
    ("09_cta_final", ["section.chamada", "section.cta-final"]),
    ("10_rodape", ["footer"]),
]

# Seções da Fase 2 também entram na varredura de larguras.
VARREDURA = [
    ("hero", ["section.hero"]),
    ("especies", ["section.especies"]),
    ("campanhas", ["section.campanhas"]),
    ("destaques", ["section.destaques"]),
    ("prova", ["section.prova"]),
    ("conteudo", ["section.conteudo"]),
    ("rede", ["section.rede"]),
    ("chamada", ["section.chamada"]),
    ("rodape", ["footer"]),
]


async def recorta_primeiro(cdp, seletores, destino):
    for sel in seletores:
        existe = await cdp.js(f"!!document.querySelector({sel!r})")
        if existe:
            return await cdp.recorta(sel, destino)
    print(f"  [!] nenhum seletor encontrado para {destino.name}: {seletores}")
    return False


async def home(cdp, amb, pre):
    await cdp.ir(amb.url("index.html"))
    await cdp.assentar(neutralizar=True)
    for nome, sels in SECOES:
        if nome.startswith("04"):
            # as campanhas entram entre espécies e destaques
            for i, cap in enumerate(CAPITULOS):
                if i > 0:
                    await cdp.js(f"document.querySelectorAll('[data-carrossel-para]')[{i}].click()")
                    await asyncio.sleep(2.2)
                await cdp.recorta("section.campanhas", SAIDA / f"{pre}_03_campanha_{i+1}_{cap}.png")
        await recorta_primeiro(cdp, sels, SAIDA / f"{pre}_{nome}.png")


async def catalogo(cdp, amb, pre):
    await cdp.ir(amb.url("produtos.html"))
    await cdp.assentar(neutralizar=False)
    await cdp.tela(SAIDA / f"{pre}_10b_catalogo_abertura.png")
    await cdp.assentar(neutralizar=True)
    await recorta_primeiro(cdp, ["section.catalogo-vitrine"], SAIDA / f"{pre}_11_catalogo_vitrine.png")
    await recorta_primeiro(cdp, ["section.catalogo"], SAIDA / f"{pre}_12_catalogo_grade.png")
    await modal_produto(cdp, amb, pre)


async def modal_produto(cdp, amb, pre):
    await cdp.ir(amb.url("produtos.html?produto=dynamis-mh1000"))
    await cdp.assentar(neutralizar=False)
    await asyncio.sleep(0.3)
    await cdp.tela(SAIDA / f"{pre}_17_modal_produto.png")


async def produto(cdp, amb, pre):
    await cdp.ir(amb.url("produto.html?id=dynamis-mh1000"))
    await cdp.assentar(neutralizar=True)
    await recorta_primeiro(cdp, ["section.produto-hero"], SAIDA / f"{pre}_13_produto_hero.png")
    await recorta_primeiro(cdp, ["section.produto-corpo"], SAIDA / f"{pre}_14_produto_corpo.png")
    await cdp.ir(amb.url("produto.html?id=dhermus"))
    await cdp.assentar(neutralizar=True)
    await recorta_primeiro(cdp, ["section.produto-hero"], SAIDA / f"{pre}_13b_produto_hero_dhermus.png")
    await cdp.ir(amb.url("produto.html?id=entherikos"))
    await cdp.assentar(neutralizar=True)
    await recorta_primeiro(cdp, ["section.produto-hero"], SAIDA / f"{pre}_13c_produto_hero_entherikos.png")


# Abre um artigo do acervo pelo id, trocando de aba se ele não estiver na
# aba visível.
ABRE_LEITOR = """(async (id) => {
  let b = document.querySelector(`[data-editorial-id="${id}"]`);
  if (!b) for (const aba of document.querySelectorAll('[data-editorial-tipo]')) {
    aba.click(); await new Promise(r => setTimeout(r, 80));
    b = document.querySelector(`[data-editorial-id="${id}"]`); if (b) break; }
  if (!b) return false; b.click(); return true; })"""


async def modais_e_menu(cdp, amb, pre, mobile, com_menu=True):
    await cdp.ir(amb.url("index.html"))
    await cdp.assentar(neutralizar=False)
    await cdp.js("document.querySelector('[data-abrir-distribuidores]')?.click()")
    await asyncio.sleep(0.6)
    await cdp.tela(SAIDA / f"{pre}_15_modal_distribuidores.png")
    await cdp.js("document.querySelector('dialog[open]')?.close()")
    # Leitor do acervo com o artigo mais longo: no desktop aparecem a coluna
    # de leitura e a lateral com produtos e botões.
    if await cdp.js(f"({ABRE_LEITOR})('artigo-glandula-mamaria')", aguarda=True):
        await asyncio.sleep(0.6)
        await cdp.tela(SAIDA / f"{pre}_18_modal_acervo.png")
    else:
        print("  [!] artigo da glândula mamária não encontrado no acervo")
    await cdp.js("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
    if mobile and com_menu:
        await cdp.js("document.querySelector('.menu-toggle')?.click()")
        await asyncio.sleep(0.5)
        await cdp.tela(SAIDA / f"{pre}_16_menu_aberto.png")


async def estaticas(cdp, amb):
    await cdp.movimento_reduzido(True)
    print("\n--- desktop 1440x900 ---")
    await cdp.viewport(1440, 900, dsf=1, sem_barras=True)
    await home(cdp, amb, "desktop")
    await catalogo(cdp, amb, "desktop")
    await produto(cdp, amb, "desktop")
    await modais_e_menu(cdp, amb, "desktop", mobile=False)

    print("\n--- mobile 390x844 ---")
    await cdp.viewport(390, 844, dsf=2, mobile=True, sem_barras=True)
    await home(cdp, amb, "mobile")
    await catalogo(cdp, amb, "mobile")
    await produto(cdp, amb, "mobile")
    await modais_e_menu(cdp, amb, "mobile", mobile=True)


async def varredura(cdp, amb):
    await cdp.movimento_reduzido(True)
    print("\n--- varredura de breakpoints ---")
    for largura, altura in [(1920, 1080), (1280, 800), (1024, 768), (768, 1024), (360, 800)]:
        await cdp.viewport(largura, altura, dsf=1, mobile=largura < 768, sem_barras=True)
        await cdp.ir(amb.url("index.html"))
        await cdp.assentar(neutralizar=True)
        for nome, sels in VARREDURA:
            await recorta_primeiro(cdp, sels, SAIDA / f"bp{largura}_{nome}.png")
        await cdp.ir(amb.url("produtos.html"))
        await cdp.assentar(neutralizar=True)
        await recorta_primeiro(cdp, ["section.catalogo-vitrine"], SAIDA / f"bp{largura}_catalogo_vitrine.png")
        await recorta_primeiro(cdp, ["section.catalogo"], SAIDA / f"bp{largura}_catalogo_grade.png")


async def movimento(cdp, amb):
    """Quadros reais de movimento: entrada do hero, rolagem e ponteiro."""
    await cdp.movimento_reduzido(False)
    print("\n--- movimento (1440x900, sem reduced-motion) ---")
    await cdp.viewport(1440, 900, dsf=1, sem_barras=True)
    await cdp.ir(amb.url("index.html"))
    for t, nome in [(0.15, "t015"), (0.6, "t060"), (1.4, "t140")]:
        await asyncio.sleep(t if nome == "t015" else (0.45 if nome == "t060" else 0.8))
        await cdp.tela(SAIDA / f"mov_hero_{nome}.png")
    await cdp.ponteiro(120, 140)
    await asyncio.sleep(0.9)
    await cdp.tela(SAIDA / "mov_hero_ponteiro_esq.png")
    await cdp.ponteiro(1320, 760)
    await asyncio.sleep(0.9)
    await cdp.tela(SAIDA / "mov_hero_ponteiro_dir.png")
    for y in (350, 800, 1400):
        await cdp.rolar(y)
        await asyncio.sleep(0.9)
        await cdp.tela(SAIDA / f"mov_rolagem_{y}.png")

    # Fase 2: os estados do mapa entram de norte a sul; a prateleira sobe
    # embalagem por embalagem e os animais chegam depois.
    for sel, nome, tempos in [(".rede__mapa", "mapa", (0.25, 0.7, 1.6)),
                              (".paisagem", "paisagem", (0.35, 0.9, 2.0))]:
        await cdp.js(f"""
            (() => {{
              const el = document.querySelector({sel!r});
              const r = el.getBoundingClientRect();
              window.scrollTo({{ top: scrollY + r.top - innerHeight * 0.25, behavior: 'instant' }});
            }})()
        """)
        inicio = 0.0
        for t in tempos:
            await asyncio.sleep(t - inicio)
            inicio = t
            await cdp.tela(SAIDA / f"mov_{nome}_t{int(t * 100):03d}.png")

    # Pasto ao vento (js/fundos.js): uma rajada atravessando a rede, com o
    # vento congelado (HAGIL_FUNDOS.congela) a 0, 5 e 10 s do quadro parado
    # (T0 = 37 s). Quadros determinísticos: não dependem da velocidade do
    # SwiftShader.
    await cdp.movimento_reduzido(True)
    await cdp.ir(amb.url("index.html"))
    await cdp.assentar(neutralizar=True)
    await cdp.js("document.querySelector('.rede').scrollIntoView({ block: 'start', behavior: 'instant' })")
    await asyncio.sleep(0.4)
    for s in (0, 5, 10):
        await cdp.js(f"window.HAGIL_FUNDOS.congela({37 + s})")
        await cdp.tela(SAIDA / f"mov_capim_rajada_t{s:02d}.png")
    await cdp.movimento_reduzido(False)


async def main(modo):
    SAIDA.mkdir(parents=True, exist_ok=True)
    async with Ambiente() as amb:
        cdp = amb.cdp
        if modo == "produto":
            await cdp.movimento_reduzido(True)
            await cdp.viewport(1440, 900, dsf=1, sem_barras=True)
            await produto(cdp, amb, "desktop")
            await cdp.viewport(390, 844, dsf=2, mobile=True, sem_barras=True)
            await produto(cdp, amb, "mobile")
        if modo == "catalogo":
            await cdp.movimento_reduzido(True)
            await cdp.viewport(1440, 900, dsf=1, sem_barras=True)
            await catalogo(cdp, amb, "desktop")
            await cdp.viewport(390, 844, dsf=2, mobile=True, sem_barras=True)
            await catalogo(cdp, amb, "mobile")
        if modo == "modais":
            await cdp.movimento_reduzido(True)
            await cdp.viewport(1440, 900, dsf=1, sem_barras=True)
            await modais_e_menu(cdp, amb, "desktop", mobile=False)
            await modal_produto(cdp, amb, "desktop")
            await cdp.viewport(390, 844, dsf=2, mobile=True, sem_barras=True)
            await modais_e_menu(cdp, amb, "mobile", mobile=True, com_menu=False)
            await modal_produto(cdp, amb, "mobile")
        if modo == "home":
            await cdp.movimento_reduzido(True)
            await cdp.viewport(1440, 900, dsf=1, sem_barras=True)
            await home(cdp, amb, "desktop")
            await cdp.viewport(390, 844, dsf=2, mobile=True, sem_barras=True)
            await home(cdp, amb, "mobile")
        if modo in ("desktop", "mobile", "tudo"):
            await estaticas(cdp, amb)
        if modo in ("sweep", "tudo"):
            await varredura(cdp, amb)
        if modo in ("movimento", "tudo"):
            await movimento(cdp, amb)

        if cdp.problemas:
            print("\n[!] console reportou:")
            for tipo, texto in cdp.problemas:
                print(f"    {tipo}: {texto[:180]}")
        else:
            print("\n[ok] console limpo durante as capturas.")

    print(f"\nCapturas V4 salvas em {SAIDA}")


if __name__ == "__main__":
    asyncio.run(main(sys.argv[1] if len(sys.argv) > 1 else "tudo"))
