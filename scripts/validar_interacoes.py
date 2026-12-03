"""Verificação funcional do que o refino visual poderia ter quebrado.

Carrossel (setas, régua, teclado, inert, atmosfera), funcionamento sem
JavaScript, modal de distribuidores (abrir, buscar, Esc, retorno de foco),
filtros do catálogo (URL, histórico) e visibilidade do anel de foco.
"""

import asyncio
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from _cdp_comum import Ambiente  # noqa: E402

resultados = []


def checa(nome, ok, detalhe=""):
    resultados.append((nome, ok, detalhe))
    print(f"  [{'ok ' if ok else 'FALHA'}] {nome}" + (f" — {detalhe}" if detalhe else ""))


async def tecla(cdp, chave, seletor):
    await cdp.js(f"""
        (() => {{
            const alvo = document.querySelector({chave!r} && {seletor!r});
            alvo.focus();
            alvo.dispatchEvent(new KeyboardEvent('keydown',
                {{ key: {chave!r}, bubbles: true, cancelable: true }}));
        }})()
    """)
    await asyncio.sleep(0.6)


async def carrossel(cdp, amb):
    print("\n--- carrossel de campanhas ---")
    await cdp.ir(amb.url("index.html"))
    await cdp.assentar()

    estado = await cdp.js("""
        (() => {
            const s = document.querySelector('[data-carrossel-raiz]');
            const b = [...document.querySelectorAll('[data-carrossel-banner]')];
            return {
                modo: s.dataset.modo,
                capitulo: s.dataset.capitulo,
                barraOculta: document.querySelector('[data-carrossel-controles]').hidden,
                inert: b.map(x => x.inert),
                atual: [...document.querySelectorAll('[data-carrossel-para]')]
                    .findIndex(m => m.getAttribute('aria-current') === 'true')
            };
        })()
    """)
    checa("modo carrossel ativado", estado["modo"] == "carrossel")
    checa("controles revelados", estado["barraOculta"] is False)
    checa("atmosfera segue o capítulo 1", estado["capitulo"] == "dynamis", estado["capitulo"])
    checa("banners fora de vista são inert", estado["inert"] == [False, True, True], str(estado["inert"]))

    await cdp.js("document.querySelector('[data-carrossel-ir=\"seguinte\"]').click()")
    await asyncio.sleep(0.8)
    e = await cdp.js("""
        (() => {
            const s = document.querySelector('[data-carrossel-raiz]');
            return { cap: s.dataset.capitulo,
                     atual: [...document.querySelectorAll('[data-carrossel-para]')]
                         .findIndex(m => m.getAttribute('aria-current') === 'true'),
                     inert: [...document.querySelectorAll('[data-carrossel-banner]')].map(x => x.inert),
                     anuncio: document.querySelector('[data-carrossel-anuncio]').textContent };
        })()
    """)
    checa("seta avança para o capítulo 2", e["atual"] == 1 and e["cap"] == "baby", f"{e['atual']} / {e['cap']}")
    checa("inert acompanha a troca", e["inert"] == [True, False, True], str(e["inert"]))
    checa("mudança é anunciada", "2 de 3" in e["anuncio"], e["anuncio"])

    await tecla(cdp, "ArrowRight", "[data-carrossel-trilha]")
    cap = await cdp.js("document.querySelector('[data-carrossel-raiz]').dataset.capitulo")
    checa("seta direita do teclado avança", cap == "entherikos", cap)

    await tecla(cdp, "Home", "[data-carrossel-trilha]")
    cap = await cdp.js("document.querySelector('[data-carrossel-raiz]').dataset.capitulo")
    checa("Home volta ao primeiro capítulo", cap == "dynamis", cap)

    await tecla(cdp, "End", "[data-carrossel-trilha]")
    e = await cdp.js("""
        (() => ({ cap: document.querySelector('[data-carrossel-raiz]').dataset.capitulo,
                  seguinteOff: document.querySelector('[data-carrossel-ir="seguinte"]')
                      .getAttribute('aria-disabled') }))()
    """)
    checa("End vai ao último capítulo", e["cap"] == "entherikos", e["cap"])
    checa("seta seguinte fica indisponível no fim", e["seguinteOff"] == "true", str(e["seguinteOff"]))

    # A régua leva direto ao capítulo pedido.
    await cdp.js("document.querySelectorAll('[data-carrossel-para]')[1].click()")
    await asyncio.sleep(0.8)
    cap = await cdp.js("document.querySelector('[data-carrossel-raiz]').dataset.capitulo")
    checa("régua salta para o capítulo pedido", cap == "baby", cap)


async def sem_js(cdp, amb):
    print("\n--- sem JavaScript ---")
    await cdp.cmd("Emulation.setScriptExecutionDisabled", {"value": True})
    await cdp.ir(amb.url("index.html"))
    r = await cdp.js("1")  # confirma que o JS da página não roda, mas o eval do CDP sim
    e = await cdp.cmd("Runtime.evaluate", {"expression": """
        (() => {
            const b = [...document.querySelectorAll('[data-carrossel-banner]')];
            const vis = b.filter(x => x.getBoundingClientRect().height > 100).length;
            return JSON.stringify({
                banners: vis,
                modo: document.querySelector('[data-carrossel-raiz]').dataset.modo || '',
                controles: document.querySelector('[data-carrossel-controles]').hidden,
                inert: b.some(x => x.inert),
                // entradas (data-mov) só se escondem com a classe .js
                destaque: getComputedStyle(document.querySelector('.destaque')).opacity,
                embalagem: getComputedStyle(document.querySelector('.paisagem__embalagem')).opacity,
                uf: getComputedStyle(document.querySelector('.rede__uf')).display
            });
        })()
    """, "returnByValue": True})
    import json
    d = json.loads(e["result"]["value"])
    checa("os três banners ficam visíveis", d["banners"] == 3, str(d["banners"]))
    checa("modo carrossel não é aplicado", d["modo"] == "", repr(d["modo"]))
    checa("controles permanecem ocultos", d["controles"] is True)
    checa("nenhum banner fica inert", d["inert"] is False)
    checa("destaques e prateleira visíveis sem JS", d["destaque"] == "1" and d["embalagem"] == "1",
          f"{d['destaque']} / {d['embalagem']}")
    checa("seletor de UF some sem JS (depende do modal)", d["uf"] == "none", d["uf"])
    await cdp.cmd("Emulation.setScriptExecutionDisabled", {"value": False})


async def modal(cdp, amb):
    print("\n--- modal de distribuidores ---")
    await cdp.ir(amb.url("index.html"))
    await cdp.assentar()
    await cdp.js("document.getElementById('abrir-modal-distribuidores').focus()")
    await cdp.js("document.getElementById('abrir-modal-distribuidores').click()")
    await asyncio.sleep(0.7)
    e = await cdp.js("""
        (() => ({ aberto: document.getElementById('modal-distribuidores').open,
                  travado: document.body.classList.contains('dist-modal-aberto'),
                  cartoes: document.querySelectorAll('.dist-card').length }))()
    """)
    checa("modal abre", e["aberto"] is True)
    checa("rolagem do corpo é travada", e["travado"] is True)
    checa("diretório é renderizado", e["cartoes"] > 0, f"{e['cartoes']} fichas")

    await cdp.js("""
        (() => {
            const i = document.getElementById('dist-busca-input');
            i.value = 'Minas'; i.dispatchEvent(new Event('input', { bubbles: true }));
        })()
    """)
    await asyncio.sleep(0.4)
    n = await cdp.js("document.querySelectorAll('.dist-card').length")
    txt = await cdp.js("document.getElementById('dist-contagem').textContent")
    checa("busca filtra o diretório", 0 < n and "Minas" in txt, f"{n} resultados · {txt}")

    # `keyDown` (não `rawKeyDown`): é o tipo que o Chromium encaminha ao
    # tratamento nativo de <dialog>, que é quem dispara o evento `cancel`.
    #
    # Com o campo de busca preenchido e focado, o PRIMEIRO Escape é
    # consumido pelo <input type="search"> para limpar o termo — comportamento
    # nativo do navegador, e o certo: quem está buscando espera desfazer a
    # busca antes de perder o diretório inteiro. O segundo Escape fecha.
    async def escape():
        for tipo in ("keyDown", "keyUp"):
            await cdp.cmd("Input.dispatchKeyEvent", {
                "type": tipo, "key": "Escape", "code": "Escape",
                "windowsVirtualKeyCode": 27, "nativeVirtualKeyCode": 27})
        await asyncio.sleep(0.7)

    await escape()
    ainda_aberto = await cdp.js("document.getElementById('modal-distribuidores').open")
    checa("primeiro Esc limpa a busca sem fechar o modal", ainda_aberto is True)
    await escape()
    e = await cdp.js("""
        (() => ({ aberto: document.getElementById('modal-distribuidores').open,
                  travado: document.body.classList.contains('dist-modal-aberto'),
                  foco: document.activeElement.id }))()
    """)
    checa("Esc fecha o modal", not e["aberto"])
    checa("rolagem do corpo é liberada", e["travado"] is False)
    checa("foco volta ao botão de origem", e["foco"] == "abrir-modal-distribuidores", e["foco"])

    # E pelo botão de fechar, que é o caminho explícito.
    await cdp.js("document.getElementById('abrir-modal-distribuidores').click()")
    await asyncio.sleep(0.6)
    await cdp.js("document.getElementById('fechar-modal-distribuidores').click()")
    await asyncio.sleep(0.6)
    e = await cdp.js("""
        (() => ({ aberto: document.getElementById('modal-distribuidores').open,
                  travado: document.body.classList.contains('dist-modal-aberto'),
                  foco: document.activeElement.id }))()
    """)
    checa("botão Fechar encerra o modal", not e["aberto"] and e["travado"] is False)
    checa("foco retorna pelo botão Fechar", e["foco"] == "abrir-modal-distribuidores", e["foco"])


async def catalogo(cdp, amb):
    print("\n--- filtros do catálogo ---")
    await cdp.ir(amb.url("produtos.html"))
    await cdp.assentar()
    total = await cdp.js("document.querySelectorAll('.card-prod').length")
    checa("grade inicial renderiza", total > 0, f"{total} cards")

    await cdp.js("""
        (() => [...document.querySelectorAll('#filtros-especies button')]
            .find(b => b.dataset.especie === 'bovinos').click())()
    """)
    await asyncio.sleep(0.5)
    e = await cdp.js("""
        (() => ({ url: location.search,
                  cards: document.querySelectorAll('.card-prod').length,
                  pressed: document.querySelector('[data-especie="bovinos"]').getAttribute('aria-pressed'),
                  fases: !document.getElementById('filtros-segmentos').hidden }))()
    """)
    checa("URL fica compartilhável", e["url"] == "?especie=bovinos", e["url"])
    checa("estado do filtro é exposto", e["pressed"] == "true")
    checa("faixa de fase aparece para bovinos", e["fases"] is True)
    checa("grade é filtrada", 0 < e["cards"] < total, f"{e['cards']} de {total}")

    # Desde o refino de 03/12 o corpo dos cards é uma superfície só.
    fundos = await cdp.js("""
        (() => {
            const s = new Set([...document.querySelectorAll('.card-prod a')]
                .map(a => getComputedStyle(a).backgroundColor));
            return [...s];
        })()
    """)
    checa("corpo branco em todos os cards da grade", fundos == ["rgb(255, 255, 255)"], str(fundos))

    await cdp.cmd("Page.navigate", {"url": amb.url("produtos.html?especie=pet")})
    await asyncio.sleep(1.0)
    e = await cdp.js("""
        (() => ({ pressed: document.querySelector('[data-linha="pet"]').getAttribute('aria-pressed'),
                  especiesOcultas: document.getElementById('catalogo-recortes').hidden,
                  cards: document.querySelectorAll('.card-prod').length }))()
    """)
    checa("URL de entrada ?especie=pet cai no segmento Pet", e["pressed"] == "true" and e["especiesOcultas"] and e["cards"] == 20,
          f"{e['cards']} cards")


async def foco(cdp, amb):
    print("\n--- anel de foco ---")
    await cdp.ir(amb.url("index.html"))
    await cdp.assentar()
    e = await cdp.js("""
        (() => {
            const alvos = {
              'CTA da hero': '.hero .btn--luz',
              'seta do carrossel': '[data-carrossel-ir="seguinte"]',
              'capítulo da régua': '[data-carrossel-para="1"]',
              'tile de espécie': '.especie a',
              'destaque': '.destaque a',
              'filtro do acervo': '#editorial-abas .pilula',
              'capa do acervo': '.editorial__capa',
              'abrir institucional': '.institucional summary',
              'filtro de distribuidor': '.rede [data-segmento]',
              'seletor de UF': '#rede-uf',
              'canal de suporte': '.suporte__canal',
              'chamada final': '.chamada .btn',
              'link do rodapé': '.rodape a'
            };
            const fora = [];
            for (const [nome, sel] of Object.entries(alvos)) {
                const el = document.querySelector(sel);
                if (!el) { fora.push(nome + ' (ausente)'); continue; }
                el.focus();
                const est = getComputedStyle(el);
                const largura = parseFloat(est.outlineWidth);
                if (!(largura >= 2) || est.outlineStyle === 'none') {
                    fora.push(nome + ' (' + est.outlineStyle + ' ' + est.outlineWidth + ')');
                }
            }
            return fora;
        })()
    """)
    checa("anel de foco visível em todos os controles", not e, str(e))


async def fase2(cdp, amb):
    print("\n--- fase 2 (acervo, rede e suporte, âncoras, rodapé) ---")
    await cdp.ir(amb.url("index.html"))
    await cdp.assentar()

    e = await cdp.js("""
        (() => {
            const abas = [...document.querySelectorAll('#editorial-abas [data-editorial-tipo]')];
            return {
                tabs: document.querySelectorAll('#editorial-abas [role="tab"], #editorial-abas[role="tablist"]').length,
                pressed: abas.filter(b => b.hasAttribute('aria-pressed')).length,
                total: abas.length,
                times: [...document.querySelectorAll('#editorial-lista time[datetime]')].every(t => /^\\d{4}-\\d{2}-\\d{2}$/.test(t.getAttribute('datetime'))),
                nTimes: document.querySelectorAll('#editorial-lista time[datetime]').length
            };
        })()
    """)
    checa("filtros do acervo são botões aria-pressed (sem tablist)", e["tabs"] == 0 and e["pressed"] == e["total"] == 5, str(e))
    checa("datas do acervo em <time datetime>", e["nTimes"] > 0 and e["times"], str(e["nTimes"]))

    await cdp.js("document.querySelector('#editorial-abas [data-editorial-tipo=\"informativo\"]').click()")
    await asyncio.sleep(0.3)
    e = await cdp.js("""
        (() => {
            const capa = document.querySelector('.editorial__capa').dataset.editorialId;
            const ids = [...document.querySelectorAll('#editorial-lista [data-editorial-id]')].map(b => b.dataset.editorialId);
            return {
                pressed: document.querySelector('#editorial-abas [aria-pressed="true"]').dataset.editorialTipo,
                foco: document.activeElement === document.querySelector('#editorial-abas [data-editorial-tipo="informativo"]') || document.activeElement === document.body,
                repete: ids.includes(capa),
                tipos: [...document.querySelectorAll('#editorial-lista .editorial__tipo')].map(t => t.textContent),
                anuncio: document.getElementById('editorial-anuncio').textContent,
                pontoMedio: /·/.test(document.getElementById('editorial-painel').textContent)
            };
        })()
    """)
    checa("filtro troca o estado pressionado", e["pressed"] == "informativo", e["pressed"])
    checa("lista não repete o item da capa", e["repete"] is False)
    checa("rótulos em frase, sem ponto médio", all(t.startswith("Informativo nº") for t in e["tipos"]) and not e["pontoMedio"], str(e["tipos"]))
    checa("filtro anuncia o resultado", e["anuncio"].startswith("Mostrando"), e["anuncio"])

    e = await cdp.js("""
        (() => ({
            // valor acessível: o contador pode estar no meio da animação
            total: (() => { const el = document.querySelector('[data-rede-total]'); return (el.querySelector('.visually-hidden') || el).textContent.trim(); })(),
            desenho: document.querySelector('[data-rede-total] [data-contar-desenho]')?.getAttribute('aria-hidden') ?? 'sem animação',
            n: Object.fromEntries([...document.querySelectorAll('[data-rede-n]')].map(x => [x.dataset.redeN, x.textContent.trim()])),
            dados: { todos: HAGIL_DISTRIBUIDORES.items.length,
                     grandes: HAGIL_DISTRIBUIDORES.items.filter(i => i.segmento === 'grandes').length,
                     pet: HAGIL_DISTRIBUIDORES.items.filter(i => i.segmento === 'pet').length },
            opcoes: document.querySelectorAll('#rede-uf option[value]:not([value=""])').length,
            grupos: document.querySelectorAll('#rede-uf optgroup').length,
            mapaRole: document.getElementById('mapa-brasil').getAttribute('role'),
            produtos: (() => { const el = document.querySelector('[data-total-produtos]'); return (el.querySelector('.visually-hidden') || el).textContent.trim(); })(),
            catalogo: HAGIL_CATALOGO.produtos.length
        }))()
    """)
    d = e["dados"]
    checa("contagens da rede iguais aos dados",
          e["total"] == str(d["todos"]) and e["n"] == {k: str(v) for k, v in d.items()}, f"{e['total']} {e['n']}")
    checa("contagem de produtos igual ao catálogo", e["produtos"] == str(e["catalogo"]), e["produtos"])
    checa("contador em animação esconde só o desenho", e["desenho"] in ("true", "sem animação"), str(e["desenho"]))
    checa("seletor lista os 27 estados por região", e["opcoes"] == 27 and e["grupos"] == 5, f"{e['opcoes']} / {e['grupos']}")
    checa("mapa não esconde os links (role group, não img)", e["mapaRole"] == "group", str(e["mapaRole"]))

    async def escolhe_uf(uf):
        await cdp.js(f"""
            (() => {{
                const s = document.getElementById('rede-uf'); s.value = {uf!r};
                document.querySelector('[data-rede-uf]').requestSubmit();
            }})()
        """)
        await asyncio.sleep(0.6)
        r = await cdp.js("""
            (() => ({ aberto: document.getElementById('modal-distribuidores').open,
                      contagem: document.getElementById('dist-contagem').textContent,
                      busca: document.getElementById('dist-busca-input').value }))()
        """)
        await cdp.js("document.getElementById('fechar-modal-distribuidores').click()")
        await asyncio.sleep(0.4)
        return r

    r = await escolhe_uf("BA")
    checa("seletor abre o diretório filtrado na UF", r["aberto"] and "UF: BA" in r["contagem"], r["contagem"])
    r = await escolhe_uf("AM")
    checa("UF sem sede abre os distribuidores da região", r["aberto"] and r["busca"] == "Norte", f"{r['busca']} · {r['contagem']}")

    e = await cdp.js("""
        (() => ({
            ciencia: [...document.querySelectorAll('.site-nav a')].some(a => /Ciência/.test(a.textContent)),
            ancoras: ['empresa', 'ciencia', 'conteudo', 'distribuidores', 'destaques'].filter(id => !document.getElementById(id)),
            inicio: [...document.querySelectorAll('footer nav a')].some(a => a.textContent.trim() === 'Início'),
            home: [...document.querySelectorAll('footer a')].some(a => a.textContent.trim() === 'Home'),
            reveal: document.querySelectorAll('[data-reveal]').length,
            seta: [...document.querySelectorAll('main a, main button')].filter(el => /[→↗]/.test(el.textContent)).length
        }))()
    """)
    checa("menu sem 'Ciência' e âncoras preservadas", not e["ciencia"] and not e["ancoras"], str(e["ancoras"]))
    checa("rodapé com <nav> e 'Início'", e["inicio"] and not e["home"])
    checa("home sem data-reveal", e["reveal"] == 0, str(e["reveal"]))
    checa("nenhuma seta tipográfica em links e botões", e["seta"] == 0, str(e["seta"]))


async def v3_novos_fluxos(cdp, amb):
    print("\n--- fluxos V3 (2.5D, editorial, mapa 27 UFs, produto e dock) ---")
    await cdp.ir(amb.url("index.html"))
    await cdp.assentar()

    # 1. Contagens sincronizadas Home x Catálogo (18 Bovinos, 8 Aves) + zero links #conteudo
    home_check = await cdp.js("""
        (() => ({
            motor: document.querySelector('[data-carrossel-raiz]')?.dataset.motor,
            bov: (document.querySelector('.especie[data-especie="bovinos"] [data-especie-contagem]')?.textContent || '').match(/^\\d+/)?.[0],
            aves: (document.querySelector('.especie[data-especie="aves"] [data-especie-contagem]')?.textContent || '').match(/^\\d+/)?.[0],
            mortos: document.querySelectorAll('#conteudo a[href="#conteudo"]').length,
            ufs: document.querySelectorAll('#mapa-brasil .uf-path').length,
            clusters: document.querySelectorAll('#mapa-brasil .uf-cluster').length,
            autoplayBtn: Boolean(document.querySelector('[data-carrossel-autoplay]'))
        }))()
    """)
    checa("motor 2.5D ativo", home_check["motor"] == "25d", str(home_check["motor"]))
    checa("contagem Bovinos unificada em 18", home_check["bov"] == "18", str(home_check["bov"]))
    checa("contagem Aves unificada em 8", home_check["aves"] == "8", str(home_check["aves"]))
    checa("zero links #conteudo mortos", home_check["mortos"] == 0, str(home_check["mortos"]))
    checa("mapa renderiza as 27 UFs", home_check["ufs"] == 27, str(home_check["ufs"]))
    checa("mapa renderiza clusters por UF", home_check["clusters"] >= 15, str(home_check["clusters"]))
    checa("controle de autoplay pausável presente", home_check["autoplayBtn"] is True)

    # 2. Central Editorial: trocar aba + abrir modal leitor
    await cdp.js("document.querySelector('[data-editorial-tipo=\"artigo\"]').click()")
    await asyncio.sleep(0.3)
    await cdp.js("document.querySelector('[data-editorial-id=\"artigo-glandula-mamaria\"]').click()")
    await asyncio.sleep(0.4)
    ed = await cdp.js("""
        (() => ({
            aberto: document.getElementById('modal-editorial').open,
            titulo: document.getElementById('editorial-modal-titulo').textContent,
            prods: document.querySelectorAll('.editorial-prod-chip').length
        }))()
    """)
    checa("modal editorial abre artigo completo", ed["aberto"] and "glândula mamária" in ed["titulo"].lower(), ed["titulo"])
    checa("artigo exibe produtos Hágil relacionados", ed["prods"] >= 2, str(ed["prods"]))
    await cdp.js("document.getElementById('fechar-modal-editorial').click()")
    await asyncio.sleep(0.3)

    # 3. Clique em cluster UF (MG) abre modal pré-filtrado em MG
    await cdp.js("document.querySelector('#mapa-brasil .uf-cluster[data-uf=\"MG\"]').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))")
    await asyncio.sleep(0.5)
    mg = await cdp.js("""
        (() => ({
            aberto: document.getElementById('modal-distribuidores').open,
            contagem: document.getElementById('dist-contagem').textContent,
            cards: document.querySelectorAll('.dist-card').length
        }))()
    """)
    checa("clique no cluster MG filtra diretório por UF", mg["aberto"] and "UF: MG" in mg["contagem"] and mg["cards"] > 0, mg["contagem"])
    await cdp.js("document.getElementById('fechar-modal-distribuidores').click()")
    await asyncio.sleep(0.3)

    # 4. Catálogo: Vitrine oculta ao filtrar e Caprinos não vaza fases de Aves/Bovinos
    await cdp.ir(amb.url("produtos.html"))
    await cdp.assentar()
    vit_ini = await cdp.js("!document.getElementById('catalogo-vitrine').hidden && document.querySelectorAll('.vitrine-card').length === 5")
    checa("vitrine de 5 destaques visível inicialmente", vit_ini is True)
    await cdp.js("document.querySelector('#filtros-especies button[data-especie=\"caprinos\"]').click()")
    await asyncio.sleep(0.4)
    cap = await cdp.js("""
        (() => ({
            vitOculta: document.getElementById('catalogo-vitrine').hidden,
            fasesOcultas: document.getElementById('filtros-segmentos').hidden
        }))()
    """)
    checa("vitrine oculta quando filtro está ativo", cap["vitOculta"] is True)
    checa("Caprinos não vaza fases de Bovinos/Aves", cap["fasesOcultas"] is True)

    # Modal global funciona no catálogo
    await cdp.js("document.querySelector('[data-abrir-distribuidores]').click()")
    await asyncio.sleep(0.4)
    cat_modal = await cdp.js("document.getElementById('modal-distribuidores')?.open === true")
    checa("modal global de distribuidores abre em produtos.html", cat_modal is True)
    await cdp.js("document.getElementById('fechar-modal-distribuidores').click()")

    # 5. Página de Produto: zero .pendente, pré-filtro automático Pet em Dhermus + dock contextual
    await cdp.ir(amb.url("produto.html?id=dhermus"))
    await cdp.assentar()
    await cdp.js("document.getElementById('atendimento-dock-btn').click()")
    await asyncio.sleep(0.3)
    prod = await cdp.js("""
        (() => ({
            pendentes: document.querySelectorAll('.pendente').length,
            petAtivo: document.querySelector('[data-prod-linha="pet"]')?.getAttribute('aria-pressed'),
            distCards: document.querySelectorAll('.prod-dist-card').length,
            waHref: decodeURIComponent(document.getElementById('atendimento-dock-wa')?.href || ''),
            relThumbs: document.querySelectorAll('.produto-familia__thumb img').length
        }))()
    """)
    checa("produto.html sem alertas .pendente", prod["pendentes"] == 0, str(prod["pendentes"]))
    checa("Dhermus pré-seleciona distribuidores Linha Pet", prod["petAtivo"] == "true" and prod["distCards"] > 0, str(prod))
    checa("dock WhatsApp contextualiza o nome do produto", "Dhermus" in prod["waHref"], prod["waHref"][-40:])
    checa("relacionados exibem miniaturas dos packshots", prod["relThumbs"] >= 4, str(prod["relThumbs"]))


async def fase3(cdp, amb):
    print("\n--- fase 3 (catálogo em camadas e modal rápido de produto) ---")
    await cdp.viewport(1440, 900, dsf=1)
    await cdp.ir(amb.url("produtos.html"))
    await cdp.assentar()

    e = await cdp.js("""
        (() => {
            const barra = document.querySelector('.catalogo-barra');
            const especies = document.getElementById('catalogo-recortes');
            const dupTodos = document.querySelectorAll('#filtros-especies [data-especie="todos"]').length;
            const dupPet = document.querySelectorAll('#filtros-especies [data-especie="pet"]').length;
            const pular = document.querySelector('a.pular')?.getAttribute('href');
            const roleBusca = document.getElementById('filtros')?.getAttribute('role');
            const excessoChips = [...document.querySelectorAll('.card-prod__chips')].some(
                c => c.querySelectorAll('span:not(.card-prod__chip-mais)').length > 2
            );
            const textoAcao = [...document.querySelectorAll('.card-prod, .vitrine-card')].some(
                c => /Ver ficha|Ver produto|[→↗]/.test(c.textContent)
            );
            return {
                barraH: Math.round(barra.getBoundingClientRect().height),
                barraPos: getComputedStyle(barra).position,
                especiesPos: getComputedStyle(especies).position,
                dup: dupTodos + dupPet,
                pular,
                roleBusca,
                excessoChips,
                textoAcao
            };
        })()
    """)
    checa("barra sticky desktop em 1 linha <= 64px", e["barraPos"] == "sticky" and e["barraH"] <= 64, f"{e['barraPos']} {e['barraH']}px")
    checa("espécies rolam com a página (não sticky)", e["especiesPos"] != "sticky", e["especiesPos"])
    checa("fim da duplicação Todos/Pet nas espécies", e["dup"] == 0, str(e["dup"]))
    checa("skip link aponta para #filtros e busca em role=search", e["pular"] == "#filtros" and e["roleBusca"] == "search", f"{e['pular']} / {e['roleBusca']}")
    checa("cards têm até 2 espécies + '+N' e zero CTA redundante/seta", not e["excessoChips"] and not e["textoAcao"])

    # Mobile 390px: barra sticky também <= 64px
    await cdp.viewport(390, 844, dsf=2, mobile=True)
    await cdp.ir(amb.url("produtos.html"))
    await cdp.assentar()
    mob_h = await cdp.js("""
        (() => {
            const fixa = document.querySelector('.catalogo-barra__fixa');
            return { pos: getComputedStyle(fixa).position, h: Math.round(fixa.getBoundingClientRect().height) };
        })()
    """)
    checa("barra sticky mobile em 1 linha <= 64px", mob_h["pos"] == "sticky" and mob_h["h"] <= 64, f"{mob_h['pos']} {mob_h['h']}px")

    # Volta para 1440px para testar preservação de foco e modal rápido
    await cdp.viewport(1440, 900, dsf=1, mobile=False)
    await cdp.ir(amb.url("produtos.html"))
    await cdp.assentar()

    foco_esp = await cdp.js("""
        (() => {
            const btn = document.querySelector('#filtros-especies [data-especie="bovinos"]');
            btn.focus();
            btn.click();
            return document.activeElement === btn && btn.getAttribute('aria-pressed') === 'true';
        })()
    """)
    checa("foco preservado ao filtrar por espécie", foco_esp is True)

    foco_fase = await cdp.js("""
        (() => {
            const btn = document.querySelectorAll('#filtros-segmentos [data-fase]')[1];
            btn.focus();
            btn.click();
            return document.activeElement === btn && btn.getAttribute('aria-pressed') === 'true';
        })()
    """)
    checa("foco preservado ao filtrar por fase", foco_fase is True)

    # Clique simples no card abre modal rápido e escreve ?produto= na URL
    await cdp.js("""
        (() => {
            const card = document.querySelector('.card-prod a[data-produto-id="dynamis-mh1000"]');
            card.id = 'card-teste-dynamis';
            card.focus();
            card.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
        })()
    """)
    await asyncio.sleep(0.4)
    mod = await cdp.js("""
        (() => ({
            aberto: document.getElementById('modal-produto')?.open === true,
            url: location.search,
            titulo: document.getElementById('produto-modal-titulo')?.textContent,
            premium: document.getElementById('produto-modal-titulo')?.classList.contains('nome-produto--premium'),
            especies: document.querySelectorAll('#produto-modal-taxonomia .produto-modal__lista li').length,
            distTxt: document.getElementById('produto-modal-dist')?.textContent.trim(),
            pagHref: document.getElementById('produto-modal-pagina')?.getAttribute('href')
        }))()
    """)
    checa("clique no card abre modal rápido com ?produto= na URL",
          mod["aberto"] and "produto=dynamis-mh1000" in mod["url"], f"{mod['url']} · {mod['titulo']}")
    checa("modal rápido exibe ouro, espécies/fases e 3 ações por etapa",
          mod["premium"] and mod["especies"] >= 8 and mod["distTxt"] == "Encontrar distribuidor" and mod["pagHref"] == "produto.html?id=dynamis-mh1000",
          str(mod))

    # Esc fecha o modal rápido, limpa ?produto= e devolve foco ao card
    for tipo in ("keyDown", "keyUp"):
        await cdp.cmd("Input.dispatchKeyEvent", {
            "type": tipo, "key": "Escape", "code": "Escape",
            "windowsVirtualKeyCode": 27, "nativeVirtualKeyCode": 27})
    await asyncio.sleep(0.4)
    pos_esc = await cdp.js("""
        (() => ({
            aberto: document.getElementById('modal-produto')?.open === true,
            url: location.search,
            foco: document.activeElement?.id
        }))()
    """)
    checa("Esc fecha modal rápido, remove ?produto= e restaura foco ao card",
          not pos_esc["aberto"] and "produto=" not in pos_esc["url"] and pos_esc["foco"] == "card-teste-dynamis",
          str(pos_esc))

    # URL compartilhável direta (?produto=dhermus) + Encontrar distribuidor pré-filtra Linha Pet
    await cdp.ir(amb.url("produtos.html?produto=dhermus"))
    await cdp.assentar()
    direto = await cdp.js("document.getElementById('modal-produto')?.open === true && document.getElementById('produto-modal-titulo')?.textContent === 'Dhermus'")
    checa("URL direta ?produto=dhermus já abre o modal rápido", direto is True)

    await cdp.js("document.getElementById('produto-modal-dist').click()")
    await asyncio.sleep(0.4)
    fluxo_dist = await cdp.js("""
        (() => ({
            prodFechado: !document.getElementById('modal-produto')?.open,
            distAberto: document.getElementById('modal-distribuidores')?.open === true,
            segPet: document.querySelector('#dist-modal-segmentos [data-modal-segmento="pet"]')?.getAttribute('aria-pressed')
        }))()
    """)
    checa("CTA do modal rápido abre distribuidores já na linha do produto",
          fluxo_dist["prodFechado"] and fluxo_dist["distAberto"] and fluxo_dist["segPet"] == "true",
          str(fluxo_dist))
    await cdp.js("document.getElementById('fechar-modal-distribuidores').click()")
    await asyncio.sleep(0.3)

    # Estado vazio útil + retorno de foco ao limpar
    await cdp.ir(amb.url("produtos.html?q=inexistente-xyz"))
    await cdp.assentar()
    vazio_ok = await cdp.js("""
        (() => {
            const v = document.getElementById('catalogo-vazio');
            const btn = document.getElementById('catalogo-vazio-limpar');
            if (!v || v.hidden || !btn) return { visivel: false };
            btn.click();
            return {
                visivel: true,
                restaurado: document.querySelectorAll('.card-prod').length === 38,
                focoBusca: document.activeElement?.id === 'catalogo-busca'
            };
        })()
    """)
    checa("estado vazio útil limpa filtros e devolve foco à busca",
          vazio_ok.get("visivel") and vazio_ok.get("restaurado") and vazio_ok.get("focoBusca"),
          str(vazio_ok))


async def fase4(cdp, amb):
    print("\n--- fase 4 (página de produto: tinta, ficha condicional, orientação e UFs) ---")
    await cdp.viewport(1440, 900, dsf=1)
    await cdp.ir(amb.url("produto.html?id=dynamis-mh1000"))
    await cdp.assentar()

    e = await cdp.js("""
        (() => {
            const nav = document.querySelector('nav[aria-label] .produto__migalhas');
            const atual = nav?.querySelector('[aria-current="page"]')?.textContent.trim();
            const h1 = document.getElementById('produto-titulo');
            const dts = [...document.querySelectorAll('.ficha-linhas dt')].map(x => x.textContent.trim());
            const orient = document.getElementById('orientacao-titulo')?.textContent.trim();
            const mainTxt = document.querySelector('main')?.textContent || '';
            return {
                breadcrumbNav: Boolean(nav) && atual === 'Dynamis MH1000',
                premium: Boolean(h1 && h1.classList.contains('nome-produto--premium')),
                tinta: document.querySelector('.produto-hero')?.style.getPropertyValue('--tinta').trim(),
                regMapaChip: /Reg\\.?\\s*MAPA/i.test(mainTxt),
                pontoOuSeta: /[·→↗]/.test(mainTxt),
                dts,
                orient
            };
        })()
    """)
    checa("breadcrumb em <nav aria-label> com aria-current=page", e["breadcrumbNav"])
    checa("título premium em Chakra Petch com tinta da embalagem", e["premium"] and e["tinta"] == "#1B5A45", str(e["tinta"]))
    checa("sem chip Reg. MAPA quando registroMapa está vazio", e["regMapaChip"] is False)
    checa("zero ponto médio ou seta tipográfica no <main> do produto", e["pontoOuSeta"] is False)
    checa("ficha em linhas oculta blocos de bula vazios",
          "Linha" in e["dts"] and "Espécies atendidas" in e["dts"] and "Composição" not in e["dts"] and "Modo de uso" not in e["dts"],
          str(e["dts"]))
    checa("bloco Orientação de uso com título honesto", e["orient"] == "Orientação de uso", str(e["orient"]))

    # Preservação de foco ao clicar num chip de UF em #prod-dist-ufs
    foco_uf = await cdp.js("""
        (() => {
            const btn = document.querySelector('#prod-dist-ufs [data-uf="MG"]');
            if (!btn) return { ok: false };
            btn.focus();
            btn.click();
            return {
                ok: document.activeElement === btn && btn.getAttribute('aria-pressed') === 'true',
                status: document.getElementById('prod-dist-status')?.textContent,
                cards: document.querySelectorAll('.prod-dist-card').length
            };
        })()
    """)
    checa("seletor de UF filtra distribuidores preservando foco",
          foco_uf.get("ok") and "em MG" in (foco_uf.get("status") or "") and 0 < foco_uf.get("cards", 0) <= 6,
          str(foco_uf))

    # Botão "Ver todos" abre o modal global já filtrado na UF escolhida
    await cdp.js("document.getElementById('prod-dist-ver-todos').click()")
    await asyncio.sleep(0.4)
    mod = await cdp.js("""
        (() => ({
            aberto: document.getElementById('modal-distribuidores')?.open === true,
            contagem: document.getElementById('dist-contagem')?.textContent
        }))()
    """)
    checa("Ver todos abre diretório completo já na UF filtrada",
          mod["aberto"] and "UF: MG" in (mod["contagem"] or ""), str(mod))
    await cdp.js("document.getElementById('fechar-modal-distribuidores').click()")
    await asyncio.sleep(0.3)

    # Produto inexistente mostra estado vazio limpo
    await cdp.ir(amb.url("produto.html?id=nao-existe-xyz"))
    await cdp.assentar()
    vazio = await cdp.js("Boolean(document.querySelector('.produto-vazio h1'))")
    checa("produto inexistente exibe estado vazio limpo", vazio is True)


async def main():
    async with Ambiente() as amb:
        cdp = amb.cdp
        await cdp.viewport(1440, 900, dsf=1)
        await carrossel(cdp, amb)
        await modal(cdp, amb)
        await catalogo(cdp, amb)
        await v3_novos_fluxos(cdp, amb)
        await fase2(cdp, amb)
        await fase3(cdp, amb)
        await fase4(cdp, amb)
        await foco(cdp, amb)
        await sem_js(cdp, amb)

        if cdp.problemas:
            print("\n[!] console reportou:")
            for t, x in cdp.problemas:
                print(f"    {t}: {x[:160]}")
        else:
            print("\n[ok] console limpo durante as interações.")

    falhas = [n for n, ok, _ in resultados if not ok]
    print("\n" + "=" * 60)
    print(f"{len(resultados) - len(falhas)}/{len(resultados)} verificações passaram.")
    if falhas:
        print("FALHAS: " + "; ".join(falhas))
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(asyncio.run(main()))
