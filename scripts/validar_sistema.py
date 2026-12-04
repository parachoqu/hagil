"""Verificações do sistema "Campo em camadas" que contraste e viewports não cobrem.

    python3 -B scripts/validar_sistema.py

  1. As três famílias carregam (Bricolage, Chakra Petch, Figtree); a Anybody saiu.
  2. Cada linha do título do hero cabe numa linha em 1920/1280/1024/768/390.
  3. Nas seções já reconstruídas: nada abaixo de 12px e caixa alta só em
     nome e subtítulo de produto.
  4. Nomes premium: o pior trecho do gradiente dourado contra o fundo medido
     (3:1, texto grande).
  5. Rolagem real, sem reduced-motion: CLS e tarefas longas.
  6. Reduced-motion: título, entradas e colinas do rodapé já no estado final,
     sem transform residual.
  7. Nenhum botão ou link de ação coberto pelo botão de atendimento.
  8. Colinas e pastos só no rodapé, nas três páginas.
  9. Header sem borda, no tom da seção: logo branca sobre escura, azul
     sobre clara.
 10. Arquivos: toda regra dentro de @layer, !important só na camada reset,
     nenhuma página carregando o legado e nenhuma Spline Sans Mono.
 11. Colinas em papel grosso iluminado: forma, volume e borda em cada camada.
 12. Fundos compostos (js/fundos.js): colinas nas três páginas, entrada em tinta,
     parallax, bando periódico, nuvens, ocaso reversível e movimento reduzido.
 13. Modais no desktop (a partir de 921px): diretório com filtros na
     lateral, UFs à vista e lista em 3 colunas; leitor com 60–75 letras por
     linha e coluna lateral parada ao rolar; resumo do produto mais largo e
     sem rolagem. No celular os três continuam como antes.

SECOES_NOVAS cresce a cada fase, conforme as seções são reconstruídas.
"""

import asyncio
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _cdp_comum import Ambiente  # noqa: E402
from validar_contraste import LE_FUNDO, luminancia, razao  # noqa: E402

SECOES_NOVAS = [".site-header", ".hero", ".especies", ".campanhas",
                ".destaques", ".prova", ".conteudo", ".rede", ".chamada", ".rodape"]
SECOES_CATALOGO = [".site-header", ".catalogo-hero", ".catalogo-barra", ".catalogo-recortes",
                   ".catalogo-vitrine", ".catalogo", ".produto-modal", ".rodape"]
SECOES_PRODUTO = [".site-header", ".produto-hero", ".produto-corpo", ".rodape"]
FAMILIAS = ["Bricolage Grotesque", "Chakra Petch", "Figtree"]
LARGURAS = [(1920, 1080), (1280, 800), (1024, 768), (768, 1024), (390, 844)]

falhas = []


def checa(nome, ok, detalhe=""):
    print(f"  [{'ok ' if ok else 'FALHA'}] {nome}" + (f" — {detalhe}" if detalhe else ""))
    if not ok:
        falhas.append(f"{nome}: {detalhe}")


async def familias(cdp, amb):
    print("\n--- famílias tipográficas ---")
    await cdp.ir(amb.url("index.html"))
    for fam in FAMILIAS:
        peso = 700 if fam == "Chakra Petch" else 800
        ok = await cdp.js(f"document.fonts.check('{peso} 32px \"{fam}\"')")
        checa(f"{fam} carregada", bool(ok))


async def titulo(cdp, amb):
    print("\n--- título do hero em uma linha por voz ---")
    for larg, alt in LARGURAS:
        await cdp.viewport(larg, alt, dsf=1, mobile=larg < 768, sem_barras=True)
        await cdp.ir(amb.url("index.html"))
        await cdp.assentar()
        n = await cdp.js("""
            (() => {
              // uma linha = um conjunto de palavras com o mesmo topo (as máscaras .palavra)
              const linhas = (el) => {
                const palavras = el.querySelectorAll('.palavra');
                const caixas = palavras.length ? [...palavras].map(p => p.getBoundingClientRect()) : [el.getBoundingClientRect()];
                return new Set(caixas.map(x => Math.round(x.top / 8))).size;
              };
              return [linhas(document.querySelector('.hero__t1')), linhas(document.querySelector('.hero__t2'))];
            })()
        """)
        checa(f"{larg}px: linha condensada e segunda linha, uma linha cada", n == [1, 1], str(n))


async def tipografia(cdp, amb):
    print("\n--- tamanho mínimo e caixa alta nas seções novas ---")
    await cdp.viewport(1440, 900, dsf=1, sem_barras=True)
    await cdp.ir(amb.url("index.html"))
    await cdp.assentar()
    for mobile in (False, True):
        if mobile:
            await cdp.viewport(390, 844, dsf=2, mobile=True, sem_barras=True)
            await cdp.ir(amb.url("index.html"))
            await cdp.assentar()
        tpl = """
            ((escopos) => {
              const miudos = [], caixa = [];
              const visivel = (el) => {
                const r = el.getBoundingClientRect(), s = getComputedStyle(el);
                return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
              };
              escopos.forEach((sel) => {
                document.querySelectorAll(sel).forEach((raiz) => {
                  const it = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
                  let no;
                  while ((no = it.nextNode())) {
                    if (!no.textContent.trim()) continue;
                    const el = no.parentElement;
                    if (!visivel(el) || el.closest('[aria-hidden="true"]') && !el.closest('.campanhas__capitulo')) continue;
                    const s = getComputedStyle(el);
                    // Texto em SVG: o font-size computado está em unidades do
                    // viewBox; o tamanho real é ele vezes a escala do desenho.
                    const escala = el instanceof SVGElement && el.getScreenCTM ? Math.abs(el.getScreenCTM().a) : 1;
                    const px = Math.round(parseFloat(s.fontSize) * escala * 10) / 10;
                    const nome = el.className && el.className.baseVal === undefined ? el.className : el.tagName;
                    if (px < 12) miudos.push(sel + ' ' + nome + ' ' + px + 'px "' + no.textContent.trim().slice(0, 24) + '"');
                    if (s.textTransform === 'uppercase' && !el.closest('.nome-produto, .subtitulo-produto'))
                      caixa.push(sel + ' ' + nome + ' "' + no.textContent.trim().slice(0, 24) + '"');
                  }
                });
              });
              return { miudos, caixa };
            })(%s)
        """
        rel = await cdp.js(tpl % json.dumps(SECOES_NOVAS))
        rot = "mobile" if mobile else "desktop"
        checa(f"home {rot}: nenhum texto abaixo de 12px", not rel["miudos"], "; ".join(rel["miudos"][:4]))
        checa(f"home {rot}: caixa alta só em nome e subtítulo de produto", not rel["caixa"], "; ".join(rel["caixa"][:4]))
        # Os dois modais da home: diretório de distribuidores e leitor do acervo.
        for nome, abre, escopo in [("diretório", "window.HAGIL_ABRIR_DISTRIBUIDORES({})", ".dist-modal"),
                                   ("acervo", "document.querySelector('.editorial__capa').click()", ".editorial-modal")]:
            await cdp.js(abre)
            await asyncio.sleep(0.7)
            relm = await cdp.js(tpl % json.dumps([escopo]))
            checa(f"modal {nome} {rot}: nenhum texto abaixo de 12px", not relm["miudos"], "; ".join(relm["miudos"][:4]))
            checa(f"modal {nome} {rot}: caixa alta só em nome e subtítulo de produto", not relm["caixa"], "; ".join(relm["caixa"][:4]))
            await cdp.js("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
            await asyncio.sleep(0.3)

    for mobile in (False, True):
        if mobile:
            await cdp.viewport(390, 844, dsf=2, mobile=True, sem_barras=True)
        else:
            await cdp.viewport(1440, 900, dsf=1, mobile=False, sem_barras=True)
        await cdp.ir(amb.url("produtos.html?produto=dynamis-mh1000"))
        await cdp.assentar()
        rel = await cdp.js("""
            ((escopos) => {
              const miudos = [], caixa = [];
              const visivel = (el) => {
                const r = el.getBoundingClientRect(), s = getComputedStyle(el);
                return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
              };
              escopos.forEach((sel) => {
                document.querySelectorAll(sel).forEach((raiz) => {
                  const it = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
                  let no;
                  while ((no = it.nextNode())) {
                    if (!no.textContent.trim()) continue;
                    const el = no.parentElement;
                    if (!visivel(el) || el.closest('[aria-hidden="true"]')) continue;
                    const s = getComputedStyle(el);
                    const escala = el instanceof SVGElement && el.getScreenCTM ? Math.abs(el.getScreenCTM().a) : 1;
                    const px = Math.round(parseFloat(s.fontSize) * escala * 10) / 10;
                    const nome = el.className && el.className.baseVal === undefined ? el.className : el.tagName;
                    if (px < 12) miudos.push(sel + ' ' + nome + ' ' + px + 'px "' + no.textContent.trim().slice(0, 24) + '"');
                    if (s.textTransform === 'uppercase' && !el.closest('.nome-produto, .subtitulo-produto'))
                      caixa.push(sel + ' ' + nome + ' "' + no.textContent.trim().slice(0, 24) + '"');
                  }
                });
              });
              return { miudos, caixa };
            })(%s)
        """ % json.dumps(SECOES_CATALOGO))
        rot = "mobile" if mobile else "desktop"
        checa(f"catálogo+modal {rot}: nenhum texto abaixo de 12px", not rel["miudos"], "; ".join(rel["miudos"][:4]))
        checa(f"catálogo+modal {rot}: caixa alta só em nome e subtítulo de produto", not rel["caixa"], "; ".join(rel["caixa"][:4]))

    for mobile in (False, True):
        if mobile:
            await cdp.viewport(390, 844, dsf=2, mobile=True, sem_barras=True)
        else:
            await cdp.viewport(1440, 900, dsf=1, mobile=False, sem_barras=True)
        await cdp.ir(amb.url("produto.html?id=dynamis-mh1000"))
        await cdp.assentar()
        rel = await cdp.js("""
            ((escopos) => {
              const miudos = [], caixa = [];
              const visivel = (el) => {
                const r = el.getBoundingClientRect(), s = getComputedStyle(el);
                return r.width > 0 && r.height > 0 && s.visibility !== 'hidden' && s.display !== 'none';
              };
              escopos.forEach((sel) => {
                document.querySelectorAll(sel).forEach((raiz) => {
                  const it = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
                  let no;
                  while ((no = it.nextNode())) {
                    if (!no.textContent.trim()) continue;
                    const el = no.parentElement;
                    if (!visivel(el) || el.closest('[aria-hidden="true"]')) continue;
                    const s = getComputedStyle(el);
                    const escala = el instanceof SVGElement && el.getScreenCTM ? Math.abs(el.getScreenCTM().a) : 1;
                    const px = Math.round(parseFloat(s.fontSize) * escala * 10) / 10;
                    const nome = el.className && el.className.baseVal === undefined ? el.className : el.tagName;
                    if (px < 12) miudos.push(sel + ' ' + nome + ' ' + px + 'px "' + no.textContent.trim().slice(0, 24) + '"');
                    if (s.textTransform === 'uppercase' && !el.closest('.nome-produto, .subtitulo-produto'))
                      caixa.push(sel + ' ' + nome + ' "' + no.textContent.trim().slice(0, 24) + '"');
                  }
                });
              });
              return { miudos, caixa };
            })(%s)
        """ % json.dumps(SECOES_PRODUTO))
        rot = "mobile" if mobile else "desktop"
        checa(f"produto {rot}: nenhum texto abaixo de 12px", not rel["miudos"], "; ".join(rel["miudos"][:4]))
        checa(f"produto {rot}: caixa alta só em nome e subtítulo de produto", not rel["caixa"], "; ".join(rel["caixa"][:4]))


async def premium(cdp, amb):
    print("\n--- nomes premium: pior trecho do gradiente dourado ---")
    await cdp.viewport(1440, 900, dsf=1, sem_barras=True)
    await cdp.ir(amb.url("index.html"))
    await cdp.assentar()
    for n, rotulo in [(0, "Dynamis"), (1, "Máximo Baby")]:
        await cdp.js(f"""
            (n => {{
              const b = [...document.querySelectorAll('[data-carrossel-banner]')];
              const marcas = document.querySelectorAll('[data-carrossel-para]');
              if (marcas[n]) marcas[n].click();
              b.forEach((x, i) => {{ x.style.display = i === n ? '' : 'none'; }});
              const t = document.querySelector('[data-carrossel-trilha]');
              if (t) {{ t.style.overflow = 'hidden'; t.scrollLeft = 0; }}
            }})({n})
        """)
        await asyncio.sleep(2.1)
        m = await cdp.js("""
            (() => {
              const el = document.querySelectorAll('.campanha__produto .nome-produto--premium')[%d];
              el.scrollIntoView({ block: 'center', behavior: 'instant' });
              const r = el.getBoundingClientRect(), s = getComputedStyle(el);
              const cores = [...s.backgroundImage.matchAll(/rgb\\((\\d+), (\\d+), (\\d+)\\)/g)].map(x => [+x[1], +x[2], +x[3]]);
              return { x: r.left, y: r.top, w: r.width, h: r.height, sx: scrollX, sy: scrollY, cores };
            })()
        """ % n)
        recorte = {"x": m["sx"] + m["x"], "y": m["sy"] + m["y"], "width": max(4, m["w"]), "height": max(4, m["h"]), "scale": 1}
        r = await cdp.cmd("Page.captureScreenshot", {"format": "png", "clip": recorte, "captureBeyondViewport": False})
        fundo = await cdp.js(LE_FUNDO % json.dumps(r["data"]), aguarda=True)
        # o recorte contém o texto dourado; a mediana ainda é o fundo
        pior = min(razao(c, fundo) for c in m["cores"])
        checa(f"{rotulo}: pior trecho do ouro", pior >= 3.0, f"{pior:.2f}:1 (mínimo 3, texto grande), fundo rgb{tuple(fundo)}")

    for pagina, seletor, rotulo in [
        ("produtos.html", ".vitrine-card--lider .nome-produto--premium", "catálogo vitrine líder (ouro sobre escuro)"),
        ("produtos.html", ".card-prod--premium .nome-produto--premium", "catálogo card (ouro sobre claro)"),
        ("produtos.html?produto=dynamis-mh1000", "#produto-modal-titulo", "modal rápido (ouro sobre claro)"),
        ("produto.html?id=dynamis-mh1000", "#produto-titulo", "produto hero Dynamis (ouro sobre escuro)"),
        ("produto.html?id=maximo-baby-h1000", "#produto-titulo", "produto hero Máximo Baby (ouro sobre tinta azul)"),
    ]:
        await cdp.ir(amb.url(pagina))
        await cdp.assentar()
        await cdp.js("document.querySelector(%s).scrollIntoView({ block: 'center', behavior: 'instant' })" % json.dumps(seletor))
        await asyncio.sleep(0.25)
        m = await cdp.js("""
            (sel => {
              const el = document.querySelector(sel);
              const r = el.getBoundingClientRect(), s = getComputedStyle(el);
              const cores = [...s.backgroundImage.matchAll(/rgb\\((\\d+), (\\d+), (\\d+)\\)/g)].map(x => [+x[1], +x[2], +x[3]]);
              return { x: r.left, y: r.top, w: r.width, h: r.height, sx: scrollX, sy: scrollY, cores };
            })(%s)
        """ % json.dumps(seletor))
        recorte = {"x": m["sx"] + m["x"], "y": m["sy"] + m["y"], "width": max(4, m["w"]), "height": max(4, m["h"]), "scale": 1}
        r = await cdp.cmd("Page.captureScreenshot", {"format": "png", "clip": recorte, "captureBeyondViewport": False})
        fundo = await cdp.js(LE_FUNDO % json.dumps(r["data"]), aguarda=True)
        pior = min(razao(c, fundo) for c in m["cores"])
        checa(f"{rotulo}: pior trecho do ouro", pior >= 3.0, f"{pior:.2f}:1 (mínimo 3, texto grande), fundo rgb{tuple(fundo)}")


async def rolagem(cdp, amb):
    print("\n--- rolagem real: CLS e tarefas longas (sem reduced-motion) ---")
    await cdp.movimento_reduzido(False)
    await cdp.viewport(1440, 900, dsf=1, sem_barras=True)
    await cdp.cmd("Page.addScriptToEvaluateOnNewDocument", {"source": """
        window.__m = { cls: 0, longas: [] };
        new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__m.cls += e.value; })
          .observe({ type: 'layout-shift', buffered: true });
        try { new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__m.longas.push(Math.round(e.duration)); })
          .observe({ type: 'longtask', buffered: true }); } catch (e) {}
    """})
    await cdp.ir(amb.url("index.html"))
    altura = await cdp.js("document.documentElement.scrollHeight")
    y = 0
    while y < altura:
        y += 420
        await cdp.rolar(y)
        await asyncio.sleep(0.22)
    await asyncio.sleep(0.6)
    m = await cdp.js("window.__m")
    checa("CLS durante carga e rolagem", m["cls"] <= 0.05, f"{m['cls']:.4f}")
    longas = sorted(m["longas"], reverse=True)
    checa("nenhuma tarefa longa acima de 400 ms", not longas or longas[0] <= 400, f"{len(longas)} tarefas longas; maior {longas[0] if longas else 0} ms")


async def reduzido(cdp, amb):
    print("\n--- movimento reduzido: estado final, sem transform residual ---")
    await cdp.movimento_reduzido(True)
    await cdp.viewport(1440, 900, dsf=1, sem_barras=True)
    await cdp.ir(amb.url("index.html"))
    await asyncio.sleep(0.6)
    r = await cdp.js("""
        (() => {
          const tf = (el) => getComputedStyle(el).transform;
          return {
            hero: document.querySelector('.hero').classList.contains('aberta'),
            titulo: document.querySelector('.hero__titulo').classList.contains('aberta'),
            palavras: [...document.querySelectorAll('.hero__titulo .palavra__i')].every(e => tf(e) === 'none'),
            colinas: [...document.querySelectorAll('.paisagem .colinas__camada')].every(e => {
              const t = tf(e); const tr = getComputedStyle(e).translate;
              return (t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)') && (tr === 'none' || tr === '0px 0%' || tr === '0px');
            }),
            classeReduzido: document.documentElement.classList.contains('mov-reduzido'),
            // fase 2: entradas, mapa e paisagem do rodapé já no estado final
            fase2: (() => {
              const ruins = [];
              const parado = (el) => {
                const s = getComputedStyle(el);
                const t = s.transform, tr = s.translate;
                return (t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)') && (tr === 'none' || tr === '0px' || tr === '0px 0%' || tr === '0px 0px') && s.opacity === '1';
              };
              [['.destaque', 'destaque'], ['.credencial', 'credencial'], ['.uf-path', 'estado do mapa'],
               ['.paisagem__embalagem', 'embalagem da prateleira'], ['.paisagem__animal--cavalo', 'cavalo']]
                .forEach(([sel, nome]) => { document.querySelectorAll(sel).forEach(el => { if (!parado(el)) ruins.push(nome); }); });
              const contador = document.querySelector('[data-rede-total]');
              if (contador.textContent.trim() !== contador.dataset.contar) ruins.push('contador ' + contador.textContent);
              return [...new Set(ruins)];
            })()
          };
        })()
    """)
    checa("hero e título abertos de imediato", r["hero"] and r["titulo"])
    checa("palavras do título sem deslocamento", r["palavras"])
    checa("colinas do rodapé sem deslocamento", r["colinas"])
    checa("html marcado com mov-reduzido", r["classeReduzido"])
    checa("seções da fase 2 já no estado final", not r["fase2"], "; ".join(r["fase2"]))

    await cdp.ir(amb.url("produtos.html"))
    await asyncio.sleep(0.5)
    r_cat = await cdp.js("""
        (() => {
          const ruins = [];
          const parado = (el) => {
            const s = getComputedStyle(el);
            const t = s.transform, tr = s.translate;
            return (t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)') && (tr === 'none' || tr === '0px' || tr === '0px 0%' || tr === '0px 0px') && s.opacity === '1';
          };
          [['.catalogo-hero__prateleira img', 'prateleira hero'],
           ['.vitrine-card', 'card da vitrine'],
           ['.rodape .colinas__camada', 'colina do rodapé']]
            .forEach(([sel, nome]) => { document.querySelectorAll(sel).forEach(el => { if (!parado(el)) ruins.push(nome); }); });
          return [...new Set(ruins)];
        })()
    """)
    checa("seções da fase 3 (catálogo) já no estado final", not r_cat, "; ".join(r_cat))

    await cdp.ir(amb.url("produto.html?id=dynamis-mh1000"))
    await asyncio.sleep(0.5)
    r_prod = await cdp.js("""
        (() => {
          const ruins = [];
          const parado = (el) => {
            const s = getComputedStyle(el);
            const t = s.transform, tr = s.translate;
            return (t === 'none' || t === 'matrix(1, 0, 0, 1, 0, 0)') && (tr === 'none' || tr === '0px' || tr === '0px 0%' || tr === '0px 0px') && s.opacity === '1';
          };
          [['.produto-hero__texto .nome-produto', 'título produto'],
           ['.produto-hero__palco', 'palco produto'],
           ['.rodape .colinas__camada', 'colina do rodapé']]
            .forEach(([sel, nome]) => { document.querySelectorAll(sel).forEach(el => { if (!parado(el)) ruins.push(nome); }); });
          return [...new Set(ruins)];
        })()
    """)
    checa("seções da fase 4 (produto) já no estado final", not r_prod, "; ".join(r_prod))
    await cdp.movimento_reduzido(False)


async def atendimento(cdp, amb):
    print("\n--- botão de atendimento não cobre ações ---")
    for pagina in ("index.html", "produtos.html", "produto.html?id=dynamis-mh1000"):
        for larg, alt, mobile in [(1440, 900, False), (390, 844, True)]:
            await cdp.viewport(larg, alt, dsf=1, mobile=mobile, sem_barras=True)
            await cdp.ir(amb.url(pagina))
            await cdp.assentar()
            cobertos = []
            posicoes_com_botao = 0
            altura = await cdp.js("document.documentElement.scrollHeight")
            for y in range(0, altura, 450):
                await cdp.rolar(y)
                await asyncio.sleep(0.15)
                c = await cdp.js("""
                    (() => {
                      const fab = document.getElementById('atendimento-dock-btn');
                      const dock = document.getElementById('atendimento-dock');
                      if (!fab || !dock || !dock.classList.contains('visivel')) return [];
                      const f = fab.getBoundingClientRect();
                      return [...document.querySelectorAll('a.btn, button.btn, .link-texto, .campanhas__seta, .suporte__canal, .campo')]
                        .filter(e => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e);
                          return r.width > 0 && r.bottom > 0 && r.top < innerHeight && s.visibility !== 'hidden' &&
                            !(r.right < f.left || r.left > f.right || r.bottom < f.top || r.top > f.bottom); })
                        .map(e => (e.textContent || e.getAttribute('aria-label') || '').trim().slice(0, 30));
                    })()
                """)
                cobertos += c
                if await cdp.js("document.getElementById('atendimento-dock')?.classList.contains('visivel')"):
                    posicoes_com_botao += 1
            checa(f"{pagina} {larg}px: nenhuma ação sob o botão de atendimento",
                  not cobertos and posicoes_com_botao > 0,
                  ("; ".join(sorted(set(cobertos))) or "ok") + f" ({posicoes_com_botao} posições com o botão visível)")


def camadas_e_fontes():
    """Leitura estática: toda regra dentro de @layer, !important só na camada
    reset, nenhum link para o legado e nenhuma Spline Sans Mono."""
    print("\n--- camadas, !important e fontes (leitura dos arquivos) ---")
    raiz = Path(__file__).resolve().parent.parent
    fora, importantes = [], []
    for css in sorted((raiz / "css").glob("*.css")):
        txt = re.sub(r"/\*.*?\*/", "", css.read_text(encoding="utf-8"), flags=re.S)
        i, prof, camada = 0, 0, []
        while i < len(txt):
            c = txt[i]
            if c == "{":
                cab = txt[txt.rfind("}", 0, i) + 1 if prof else max(txt.rfind("}", 0, i), txt.rfind(";", 0, i)) + 1:i].strip()
                if prof == 0 and not cab.startswith("@layer"):
                    fora.append(f"{css.name}: {cab[:40]}")
                camada.append(cab.split()[1] if cab.startswith("@layer") else None)
                prof += 1
            elif c == "}":
                prof -= 1
                camada.pop()
            elif txt.startswith("!important", i):
                dono = next((x for x in camada if x), None)
                if dono != "reset":
                    importantes.append(f"{css.name} ({dono})")
            i += 1
    checa("nenhuma regra fora de camada", not fora, "; ".join(fora[:4]))
    checa("!important só na camada reset", not importantes, "; ".join(sorted(set(importantes))[:4]))
    paginas = [(raiz / p).read_text(encoding="utf-8") for p in ("index.html", "produtos.html", "produto.html")]
    checa("nenhuma página carrega o legado", not any("legado.css" in p for p in paginas))
    checa("Spline Sans Mono fora das páginas e do CSS",
          not any("Spline" in p for p in paginas) and not any("Spline" in c.read_text(encoding="utf-8") or "--f-mono" in c.read_text(encoding="utf-8") for c in (raiz / "css").glob("*.css")))
    checa("títulos numa família só: Anybody fora das páginas e do CSS",
          not any("Anybody" in p for p in paginas) and not any("Anybody" in c.read_text(encoding="utf-8") or "--f-larga" in c.read_text(encoding="utf-8") for c in (raiz / "css").glob("*.css")))


async def colinas_no_rodape(cdp, amb):
    print("\n--- colinas e pastos só no rodapé ---")
    for pagina in ("index.html", "produtos.html", "produto.html?id=dynamis-mh1000"):
        await cdp.viewport(1440, 900, dsf=1, sem_barras=True)
        await cdp.ir(amb.url(pagina))
        r = await cdp.js("""
            (() => {
              const todas = [...document.querySelectorAll('.colinas, .colinas__camada, [class*="colina"], use[href^="#colina"]')];
              const fora = todas.filter(el => !el.closest('footer'))
                .map(el => (el.getAttribute('class') || el.getAttribute('href') || el.tagName).slice(0, 40));
              return { total: todas.length, fora: [...new Set(fora)] };
            })()
        """)
        checa(f"{pagina}: colinas só no rodapé", not r["fora"] and r["total"] > 0,
              ("; ".join(r["fora"][:5]) or f"{r['total']} peças, todas no rodapé"))
        # Papel grosso iluminado: cada camada tem forma e volume, e o volume aponta
        # para um gradiente da página. A crista não leva traço claro (pedido do
        # cliente): nenhuma peça da camada tem stroke.
        rel = await cdp.js("""
            (() => {
              const camadas = [...document.querySelectorAll('.colinas__camada')];
              const ruins = [];
              camadas.forEach((c, i) => {
                const forma = c.querySelector('.colinas__forma'), vol = c.querySelector('.colinas__volume');
                if (!forma || !vol) { ruins.push(i + ': falta peça'); return; }
                const fill = getComputedStyle(vol).fill;
                const id = (fill.match(/#([\\w-]+)/) || [])[1];
                if (!id || !document.getElementById(id)) ruins.push(i + ': volume sem gradiente (' + fill + ')');
                const tracos = [...c.querySelectorAll('use, path')].filter(el => getComputedStyle(el).stroke !== 'none');
                if (tracos.length) ruins.push(i + ': traço na crista (' + (tracos[0].getAttribute('class') || tracos[0].tagName) + ')');
              });
              return { n: camadas.length, ruins };
            })()
        """)
        checa(f"{pagina}: colinas com relevo (forma e volume), sem borda clara", rel["n"] > 0 and not rel["ruins"],
              "; ".join(rel["ruins"][:4]) or f"{rel['n']} camadas")


async def header_adaptativo(cdp, amb):
    print("\n--- header sem borda, no tom da seção ---")
    await cdp.viewport(1440, 900, dsf=1, sem_barras=True)
    casos = [("index.html", [("topo", None, "escuro"), ("espécies", ".especies", "claro"),
                             ("campanhas", ".campanhas", "escuro"), ("destaques", ".destaques", "claro"),
                             ("prova", ".prova", "escuro"), ("chamada", ".chamada", "claro")]),
             ("produtos.html", [("topo", None, "escuro"), ("vitrine", ".catalogo-vitrine", "claro"),
                                ("grade", ".catalogo", "claro")]),
             ("produto.html?id=dhermus", [("topo", None, "escuro"), ("corpo", ".produto-corpo", "claro")])]
    for pagina, pontos in casos:
        await cdp.ir(amb.url(pagina))
        for rotulo, sel, esperado in pontos:
            if sel:
                await cdp.js(f"window.scrollTo({{top: document.querySelector('{sel}').getBoundingClientRect().top + scrollY + 120, behavior: 'instant'}})")
            else:
                await cdp.js("window.scrollTo({top: 0, behavior: 'instant'})")
            # Espera o tema e a troca do logo assentarem (até 3s): com WebGL por
            # software o desenho dos fundos atrasa o handler de rolagem.
            r = await cdp.js("""
                (async (esperado) => {
                  const h = document.querySelector('.site-header');
                  const op = (s) => parseFloat(getComputedStyle(h.querySelector(s)).opacity);
                  const pronto = () => h.dataset.tema === esperado &&
                    (esperado === 'escuro' ? op('.site-header__logo-img--clara') > .95 : op('.site-header__logo-img--padrao') > .95);
                  const fim = performance.now() + 3000;
                  await new Promise(r => setTimeout(r, 300));
                  while (!pronto() && performance.now() < fim) await new Promise(r => setTimeout(r, 100));
                  const antes = getComputedStyle(h, '::before');
                  return { tema: h.dataset.tema, sombra: antes.boxShadow, borda: getComputedStyle(h).borderBottomWidth,
                           clara: op('.site-header__logo-img--clara'), azul: op('.site-header__logo-img--padrao') };
                })(%s)
            """ % json.dumps(esperado), aguarda=True)
            # Tolera o fim da transição de opacidade (a página fica mais lenta no
            # headless com WebGL por software).
            clara, azul = float(r["clara"]), float(r["azul"])
            logo_ok = (clara > .95 and azul < .05) if esperado == "escuro" else (clara < .05 and azul > .95)
            checa(f"{pagina} {rotulo}: tema {esperado}, logo {'branca' if esperado == 'escuro' else 'azul'}, sem borda",
                  r["tema"] == esperado and logo_ok and r["sombra"] == "none" and r["borda"] in ("0px", "0"),
                  f"tema={r['tema']} branca={r['clara']} azul={r['azul']} sombra={r['sombra']}")


FUNDOS_ALVOS = (".especies, .campanhas, .destaques, .prova, .conteudo, .rede, .chamada, .rodape, "
                ".catalogo-recortes, .catalogo-vitrine, .catalogo, .produto-hero, .produto-corpo")

# A soma usa o alfa para verificar a pintura mesmo em fundos de cores diferentes.
FUNDOS_MEDIR = """
  const pausa = ms => new Promise(resolve => setTimeout(resolve, ms));
  const medir = (c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let soma = 0, assinatura = 0;
    for (let i = 3; i < d.length; i += 28) {
      soma += d[i];
      assinatura = (Math.imul(assinatura, 31) + d[i]) >>> 0;
    }
    return { soma, assinatura };
  };
"""


async def ceu_em_tinta(cdp, largura):
    r = await cdp.js("""
      (async () => {
        %s
        const f = window.HAGIL_FUNDOS;
        const ceu = document.querySelector('#especies > .ceu-campo');
        if (!ceu || !f) return { ceu: false };
        const pintar = async t => { f.congela(t); await pausa(80); };
        const topo = async y => {
          window.scrollBy({ top: ceu.getBoundingClientRect().top - y, behavior: 'instant' });
          await pausa(120);
        };
        // Cobre do sol e verde das silhuetas. As nuvens têm tinta translúcida.
        function amostra() {
          const d = ceu.getContext('2d').getImageData(0, 0, ceu.width, ceu.height).data;
          let disco = 0, asas = 0, somaX = 0;
          for (let i = 0; i < d.length; i += 4) {
            const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
            if (r > g + 17 && g > b + 15 && a > 45) disco++;
            if (g > r + 18 && g > b + 7 && a > 102) {
              asas++;
              somaX += (i / 4) %% ceu.width;
            }
          }
          return { disco, asas, x: asas ? somaX / asas : 0 };
        }
        await topo(115);
        await pintar(3.4); const primeiro = amostra();
        await pintar(5.2); const adiante = amostra();
        await pintar(10.7); const intervalo = amostra(), nuvens = medir(ceu).assinatura;
        await pintar(12.2); const nuvensMoveram = !amostra().asas && medir(ceu).assinatura !== nuvens;
        await pintar(18.2); const seguinte = amostra();
        await pintar(4.2); const cheio = amostra().disco;
        await topo(innerWidth < 600 ? 27 : 19); const parcial = amostra().disco;
        await topo(-40); const posto = amostra().disco;
        await topo(115); const volta = amostra().disco;
        return {
          voo: primeiro.asas > 0 && adiante.asas > 0 && primeiro.x > adiante.x,
          intervalo: !intervalo.asas && seguinte.asas > 0,
          nuvens: nuvensMoveram,
          ocaso: cheio > parcial && parcial > 0 && posto === 0 && volta === cheio
        };
      })()
    """ % FUNDOS_MEDIR, aguarda=True)
    checa(f"céu {largura}px: bando em voo, intervalo, nuvens e ocaso reversível", all(r.values()), str(r))


async def fundos(cdp, amb):
    print("\n--- fundos: colinas em tinta ---")
    for pagina in ("index.html", "produtos.html", "produto.html?id=dynamis-mh1000"):
        for largura, altura, movel in [(1440, 900, False), (390, 844, True)]:
            await cdp.movimento_reduzido(False)
            await cdp.viewport(largura, altura, dsf=1, mobile=movel, sem_barras=True)
            await cdp.ir(amb.url(pagina))
            r = await cdp.js("""
              (async (seletor) => {
                %s
                const f = window.HAGIL_FUNDOS;
                if (!f) return { erro: 'sem HAGIL_FUNDOS' };
                await f.pronto;
                f.congela(3);
                const falhas = [];
                const alvos = [...document.querySelectorAll(seletor)]
                  .filter(el => el.dataset.fundo !== 'nenhum' && el.getClientRects().length);
                for (const el of alvos) {
                  const c = el.querySelector(':scope > canvas.fundo-campo');
                  const ceu = el.querySelector(':scope > canvas.ceu-campo');
                  if (!c || !ceu) { falhas.push(el.className); continue; }
                  c.scrollIntoView({ block: 'center', behavior: 'instant' });
                  // Aguarda o IntersectionObserver e o primeiro quadro da seção.
                  const prazo = performance.now() + 2000;
                  let pintou = false;
                  do {
                    await pausa(50);
                    pintou = [ceu, c].every(tela =>
                      Math.abs(tela.width - tela.clientWidth * f.escala) <= 1 && medir(tela).soma > 0);
                  } while (!pintou && performance.now() < prazo);
                  const decorativas = [ceu, c].every(tela => {
                    const css = getComputedStyle(tela);
                    return css.pointerEvents === 'none' && tela.getAttribute('aria-hidden') === 'true' &&
                      (css.zIndex === '-1' || (el.matches('.chamada') && css.zIndex === '0'));
                  });
                  if (!pintou || !decorativas || ceu.width !== c.width || ceu.height !== c.height) {
                    falhas.push(el.className);
                  }
                }
                const recursos = performance.getEntriesByType('resource');
                return { falhas, total: alvos.length, estilo: f.estilo,
                         webgl: recursos.some(r => /three[.](core|module)/.test(r.name)) };
              })(%s)
            """ % (FUNDOS_MEDIR, json.dumps(FUNDOS_ALVOS)), aguarda=True)
            rot = f"{pagina} {largura}px"
            checa(f"{rot}: colinas visíveis e decorativas, sem carregar Three.js",
                  r.get("estilo") == "colinas-em-tinta" and r["total"] > 0
                  and not r["webgl"] and not r["falhas"], str(r))
            if pagina == "index.html":
                await ceu_em_tinta(cdp, largura)

    await cdp.viewport(1440, 900, dsf=1, sem_barras=True)
    await cdp.ir(amb.url("index.html"))
    r = await cdp.js("""
      (async () => {
        %s
        const f = window.HAGIL_FUNDOS;
        const c = document.querySelector('.prova > .fundo-campo');
        const ceu = document.querySelector('.prova > .ceu-campo');
        c.scrollIntoView({ block: 'center', behavior: 'instant' });
        await pausa(500);
        const inicio = medir(c).soma;
        await pausa(3000);
        const fim = medir(c), ceuAntes = medir(ceu).assinatura;
        await pausa(350);
        const terrenoParado = medir(c).assinatura === fim.assinatura;
        const ceuEmMovimento = medir(ceu).assinatura !== ceuAntes;
        window.scrollBy({ top: 100, behavior: 'instant' });
        await pausa(150);
        const parallax = medir(c).assinatura !== fim.assinatura;
        window.scrollTo({ top: 0, behavior: 'instant' });
        await pausa(200);
        const q = f.quadros;
        await pausa(250);
        return { entrada: inicio > 0 && inicio < fim.soma, terrenoParado, ceuEmMovimento,
                 parallax, pausadoForaDaTela: f.quadros === q };
      })()
    """ % FUNDOS_MEDIR, aguarda=True)
    checa("pintura progressiva, céu em movimento, parallax e pausa fora da tela", all(r.values()), str(r))
    await cdp.movimento_reduzido(True)
    r = await cdp.js("""
      (async () => {
        %s
        const c = document.querySelector('.prova > .fundo-campo');
        const ceu = document.querySelector('.prova > .ceu-campo');
        c.scrollIntoView({ block: 'center', behavior: 'instant' });
        await pausa(150);
        const a = medir(c), b = medir(ceu);
        window.scrollBy({ top: -80, behavior: 'instant' });
        await pausa(250);
        return a.soma > 0 && a.assinatura === medir(c).assinatura &&
               b.soma > 0 && b.assinatura === medir(ceu).assinatura &&
               window.HAGIL_FUNDOS.modo === 'estatico';
      })()
    """ % FUNDOS_MEDIR, aguarda=True)
    checa("movimento reduzido: pintura pronta e parada durante a rolagem", r)
    await cdp.movimento_reduzido(False)


MODAIS_DIRETORIO = """(() => {
  const m = document.getElementById('modal-distribuidores'); const q = s => m.querySelector(s);
  const filtros = q('.dist-modal__busca-wrap').getBoundingClientRect();
  const corpo = q('.dist-modal__corpo'); const lista = corpo.getBoundingClientRect();
  const ufs = q('.dist-modal__ufs'); const busca = q('.dist-modal__busca-input'); const cs = getComputedStyle(busca);
  const ctx = document.createElement('canvas').getContext('2d'); ctx.font = cs.font;
  const livre = busca.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  return { largura: Math.round(m.getBoundingClientRect().width),
           lateral: filtros.right <= lista.left + 1 && filtros.bottom > lista.top + 1,
           ufsAVista: ufs.scrollWidth <= ufs.clientWidth + 1,
           colunas: getComputedStyle(q('.dist-regiao__grid')).gridTemplateColumns.split(' ').length,
           ajudaCabe: ctx.measureText(busca.placeholder).width <= livre,
           telas: +(corpo.scrollHeight / corpo.clientHeight).toFixed(1) };
})()"""

MODAIS_ABRE_LEITOR = """(async (id) => {
  let b = document.querySelector(`[data-editorial-id="${id}"]`);
  if (!b) for (const aba of document.querySelectorAll('[data-editorial-tipo]')) {
    aba.click(); await new Promise(r => setTimeout(r, 80));
    b = document.querySelector(`[data-editorial-id="${id}"]`); if (b) break; }
  if (!b) return false; b.click(); return true; })"""

MODAIS_LEITOR = """(async () => {
  const m = document.getElementById('modal-editorial'); const q = s => m.querySelector(s);
  const corpo = q('.editorial-modal__corpo'); const lat = q('.editorial-modal__lateral'); const texto = q('.editorial-modal__texto');
  const quadro = () => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  const linhasDe = (p) => { const rg = document.createRange(); rg.selectNodeContents(p);
    return new Set([...rg.getClientRects()].map(x => Math.round(x.top))).size; };
  const ps = [...texto.querySelectorAll('p')];
  const letras = Math.round(ps.reduce((a, p) => a + p.textContent.length, 0) / Math.max(1, ps.reduce((a, p) => a + linhasDe(p), 0)));
  const largura = Math.round(m.getBoundingClientRect().width);
  const duasColunas = getComputedStyle(corpo).display === 'grid';
  if (!lat) return { largura, letras, alinhada: false, parada: false, duasColunas, posicao: 'sem lateral' };
  const topo = (el) => Math.round(el.getBoundingClientRect().top - corpo.getBoundingClientRect().top);
  const inicio = topo(lat); const alinhada = inicio === topo(texto);
  corpo.scrollTop = 300; await quadro(); const rolado = topo(lat); const rolou = corpo.scrollTop > 0;
  corpo.scrollTop = 0; await quadro();
  return { largura, letras, alinhada, parada: rolou && inicio === rolado, duasColunas,
           posicao: getComputedStyle(lat).position };
})()"""

MODAIS_PRODUTO = """(() => {
  const m = document.getElementById('modal-produto'); if (!m || !m.open) return null;
  const painel = m.querySelector('.produto-modal__painel');
  return { largura: Math.round(m.getBoundingClientRect().width), rola: painel.scrollHeight > painel.clientHeight + 1,
           colunas: getComputedStyle(painel).gridTemplateColumns.split(' ').length };
})()"""


async def modais(cdp, amb):
    print("\n--- modais: largura e layout por modal ---")
    await cdp.movimento_reduzido(True)
    for larg, alt, movel in ((1440, 900, False), (390, 844, True)):
        rot = "celular" if movel else "desktop"
        await cdp.viewport(larg, alt, dsf=1, mobile=movel, sem_barras=True)
        await cdp.ir(amb.url("index.html"))
        await cdp.assentar()

        await cdp.js("window.HAGIL_ABRIR_DISTRIBUIDORES({segmento: 'todos'})")
        await asyncio.sleep(0.5)
        d = await cdp.js(MODAIS_DIRETORIO)
        if movel:
            checa("diretório no celular como antes: faixa de UFs que rola de lado e uma coluna",
                  not d["lateral"] and not d["ufsAVista"] and d["colunas"] == 1,
                  f"{d['largura']} px, {d['colunas']} coluna(s)")
        else:
            checa("diretório no desktop: filtros na lateral, UFs à vista, 3 colunas e ajuda da busca inteira",
                  d["largura"] > 1100 and d["lateral"] and d["ufsAVista"] and d["colunas"] == 3 and d["ajudaCabe"],
                  f"{d['largura']} px, {d['colunas']} colunas, lista com {d['telas']} telas")
        await cdp.js("document.querySelectorAll('dialog[open]').forEach(d => d.close())")
        await asyncio.sleep(0.3)

        aberto = await cdp.js(f"({MODAIS_ABRE_LEITOR})('artigo-glandula-mamaria')", aguarda=True)
        await asyncio.sleep(0.5)
        e = await cdp.js(MODAIS_LEITOR, aguarda=True) if aberto else None
        if not e:
            checa(f"leitor do acervo abre ({rot})", False, "artigo da glândula mamária não encontrado")
        elif movel:
            checa("leitor no celular como antes: uma coluna, nada parado",
                  not e["duasColunas"] and e["posicao"] != "sticky", f"{e['largura']} px")
        else:
            checa("leitor no desktop: 60–75 letras por linha e lateral parada, alinhada ao texto",
                  e["largura"] > 1000 and 60 <= e["letras"] <= 75 and e["parada"] and e["alinhada"],
                  f"{e['largura']} px, {e['letras']} letras por linha, parada {e['parada']}, alinhada {e['alinhada']}")
        await cdp.js("document.querySelectorAll('dialog[open]').forEach(d => d.close())")

        await cdp.ir(amb.url("produtos.html?produto=dynamis-mh1000"))
        await cdp.assentar()
        await asyncio.sleep(0.4)
        p = await cdp.js(MODAIS_PRODUTO)
        if not p:
            checa(f"resumo do produto abre ({rot})", False, "modal fechado")
        elif movel:
            checa("resumo do produto no celular como antes: uma coluna, sem rolagem",
                  p["colunas"] == 1 and not p["rola"], f"{p['largura']} px")
        else:
            checa("resumo do produto no desktop: folha dupla maior, sem rolagem",
                  p["largura"] > 900 and p["colunas"] == 2 and not p["rola"], f"{p['largura']} px")
    await cdp.movimento_reduzido(False)


async def main():
    async with Ambiente() as amb:
        cdp = amb.cdp
        camadas_e_fontes()
        await fundos(cdp, amb)
        await colinas_no_rodape(cdp, amb)
        await header_adaptativo(cdp, amb)
        await familias(cdp, amb)
        await titulo(cdp, amb)
        await tipografia(cdp, amb)
        await premium(cdp, amb)
        await reduzido(cdp, amb)
        await atendimento(cdp, amb)
        await modais(cdp, amb)
        await rolagem(cdp, amb)
        if cdp.problemas:
            print("\n[!] console reportou:")
            for tipo, texto in cdp.problemas:
                print(f"    {tipo}: {texto[:180]}")
            falhas.append("erros de console")
    print("\n" + "=" * 60)
    if falhas:
        print("FALHAS:")
        for f in falhas:
            print("  ·", f)
        return 1
    print("Sistema verificado.")
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
