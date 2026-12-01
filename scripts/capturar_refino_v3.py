"""Capturas do refino visual v3 (Híbrido Editorial + Densidade Comercial + Motor 2.5D) → prints/refino_v3/

Preserva prints/refino_v2/ intacto para comparação antes/depois.
"""

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _cdp_comum import Ambiente, RAIZ  # noqa: E402

SAIDA = RAIZ / "prints" / "refino_v3"
CAPITULOS = ["dynamis", "maximo_baby", "entherikos"]


async def home(cdp, amb, pre):
    await cdp.ir(amb.url("index.html"))
    await cdp.assentar()
    await cdp.recorta("section.campaign.hero", SAIDA / f"{pre}_01_hero.png")
    await cdp.recorta("section.secao.especies", SAIDA / f"{pre}_02_especies.png")

    for i, nome in enumerate(CAPITULOS):
        if i > 0:
            await cdp.js(f"document.querySelectorAll('[data-carrossel-para]')[{i}].click()")
            await asyncio.sleep(2.1)
        await cdp.recorta("section.campanhas", SAIDA / f"{pre}_03_campanha_{i+1}_{nome}.png")

    await cdp.recorta("section.secao.destaques", SAIDA / f"{pre}_04_destaques.png")
    await cdp.recorta("section#ciencia", SAIDA / f"{pre}_06_ciencia.png")
    await cdp.recorta("section.secao.conteudo", SAIDA / f"{pre}_07_conteudo.png")
    await cdp.recorta("section#distribuidores", SAIDA / f"{pre}_08_distribuidores.png")
    await cdp.recorta("section.secao.cta-final", SAIDA / f"{pre}_09_cta_final.png")


async def catalogo(cdp, amb, pre):
    await cdp.ir(amb.url("produtos.html"))
    await cdp.assentar()
    await cdp.recorta("section.catalogo-vitrine", SAIDA / f"{pre}_11_catalogo_vitrine.png")
    await cdp.recorta("section.catalogo", SAIDA / f"{pre}_12_catalogo_grade.png")


async def produto(cdp, amb, pre):
    await cdp.ir(amb.url("produto.html?id=dynamis-mh1000"))
    await cdp.assentar()
    await cdp.recorta("section.produto-hero", SAIDA / f"{pre}_13_produto_hero.png")
    await cdp.recorta("section.produto-corpo", SAIDA / f"{pre}_14_produto_corpo.png")


async def main():
    SAIDA.mkdir(parents=True, exist_ok=True)
    async with Ambiente() as amb:
        cdp = amb.cdp
        print("\n--- desktop 1440x900 ---")
        await cdp.viewport(1440, 900, dsf=1)
        await home(cdp, amb, "desktop")
        await catalogo(cdp, amb, "desktop")
        await produto(cdp, amb, "desktop")

        print("\n--- mobile 390x844 ---")
        await cdp.viewport(390, 844, dsf=2, mobile=True)
        await home(cdp, amb, "mobile")
        await produto(cdp, amb, "mobile")

        if cdp.problemas:
            print("\n[!] console reportou:")
            for tipo, texto in cdp.problemas:
                print(f"    {tipo}: {texto[:180]}")
        else:
            print("\n[ok] console limpo durante as capturas.")

    print(f"\nCapturas V3 salvas em {SAIDA}")


if __name__ == "__main__":
    asyncio.run(main())
