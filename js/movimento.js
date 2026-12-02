/* Hágil Terapêutica: motor de movimento do "Campo em camadas".

   Lê atributos data-mov no HTML e liga só o que está visível.

     data-mov="abrir"      ao entrar na tela, uma vez: adiciona .aberta
     data-mov="palavras"   divide o título em palavras que sobem de uma máscara
                           (e abre); o título ganha aria-label e as palavras
                           ficam aria-hidden
     data-mov="parallax"   camada com data-v: desloca em Y conforme a rolagem
                           da seção em que está (v>0 sobe mais rápido que a
                           página, v<0 fica para trás)
     data-mov="contar"     contador: data-contar="72" (o texto do HTML já é o
                           valor final e vale sem JavaScript)
     data-mov="inclinar"   inclina por ponteiro fino (cards de papel)

   Orçamento: um scroll passivo + rAF; só transform e opacity; observadores
   ligam apenas o que está na tela. Com prefers-reduced-motion tudo vai
   direto ao estado final e nada se move. Para conteúdo inserido depois
   (cards do catálogo), chame HAGIL_MOV.varrer(elemento). */

(function () {
  "use strict";

  const raiz = document.documentElement;
  const mqReduzido = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mqPonteiro = window.matchMedia("(hover: hover) and (pointer: fine)");
  const temIO = "IntersectionObserver" in window;

  const marcaReduzido = () => raiz.classList.toggle("mov-reduzido", mqReduzido.matches);
  marcaReduzido();

  const usa = (el, tipo) => (el.dataset.mov || "").split(/\s+/).includes(tipo);

  /* ---------- abrir: uma vez, ao entrar na tela ---------- */
  const aberturas = temIO
    ? new IntersectionObserver(
      (entradas) => {
        entradas.forEach((e) => {
          if (!e.isIntersecting) return;
          aberturas.unobserve(e.target);
          e.target.classList.add("aberta");
        });
      },
      { threshold: 0.16, rootMargin: "0px 0px -6% 0px" }
    )
    : null;

  function abre(el) {
    if (mqReduzido.matches || !aberturas) {
      el.classList.add("aberta");
      return;
    }
    aberturas.observe(el);
  }

  /* ---------- palavras ---------- */
  function dividePalavras(el) {
    const texto = el.textContent.replace(/\s+/g, " ").trim();
    let n = 0;
    const percorre = (no) => {
      Array.from(no.childNodes).forEach((filho) => {
        if (filho.nodeType === 3) {
          const frag = document.createDocumentFragment();
          filho.textContent.split(/(\s+)/).forEach((parte) => {
            if (!parte) return;
            if (/^\s+$/.test(parte)) {
              frag.appendChild(document.createTextNode(" "));
              return;
            }
            const mascara = document.createElement("span");
            mascara.className = "palavra";
            mascara.setAttribute("aria-hidden", "true");
            const interna = document.createElement("span");
            interna.className = "palavra__i";
            interna.textContent = parte;
            interna.style.setProperty("--p", String(n++));
            mascara.appendChild(interna);
            frag.appendChild(mascara);
          });
          filho.replaceWith(frag);
        } else if (filho.nodeType === 1) {
          percorre(filho);
        }
      });
    };
    el.setAttribute("aria-label", texto);
    percorre(el);
  }

  /* ---------- parallax por rolagem ---------- */
  const camadas = [];
  let altura = window.innerHeight;
  let agendado = false;

  const refDe = (el) =>
    el.closest("[data-mov-ref]") || el.closest("section, header, footer") || el.parentElement;

  const observaRefs = temIO
    ? new IntersectionObserver(
      (entradas) => {
        entradas.forEach((e) => {
          camadas.forEach((c) => {
            if (c.ref === e.target) c.visivel = e.isIntersecting;
          });
        });
        agenda();
      },
      { rootMargin: "20% 0px 20% 0px" }
    )
    : null;

  function quadro() {
    agendado = false;
    if (mqReduzido.matches) return;
    const medidas = new Map();
    camadas.forEach((c) => {
      if (!c.visivel) return;
      let p = medidas.get(c.ref);
      if (p === undefined) {
        const r = c.ref.getBoundingClientRect();
        p = (r.top + r.height / 2 - altura / 2) / altura; // 0 com a seção centrada
        p = Math.max(-1.4, Math.min(1.4, p));
        medidas.set(c.ref, p);
      }
      c.el.style.setProperty("--dy", (p * c.v * 120).toFixed(1) + "px");
    });
  }

  function agenda() {
    if (agendado || mqReduzido.matches) return;
    agendado = true;
    window.requestAnimationFrame(quadro);
  }

  function parallax(el) {
    if (!observaRefs) return;
    const ref = refDe(el);
    const v = parseFloat(el.dataset.v || "0") || 0;
    camadas.push({ el, ref, v, visivel: false });
    observaRefs.observe(ref);
  }

  window.addEventListener("scroll", agenda, { passive: true });
  window.addEventListener("resize", () => {
    altura = window.innerHeight;
    agenda();
  }, { passive: true });

  /* ---------- contadores ---------- */
  const formata = new Intl.NumberFormat("pt-BR");
  const contadores = temIO
    ? new IntersectionObserver(
      (entradas) => {
        entradas.forEach((e) => {
          if (!e.isIntersecting) return;
          contadores.unobserve(e.target);
          anima(e.target);
        });
      },
      { threshold: 0.4 }
    )
    : null;

  /* O número final nunca sai do texto acessível: enquanto anima, o contador
     tem um desenho aria-hidden (que conta) e o valor real em .visually-hidden.
     No fim, volta a ser um texto simples. */
  function anima(el) {
    const alvo = parseFloat(el.dataset.contar);
    if (!isFinite(alvo)) return;
    const desenho = el.querySelector("[data-contar-desenho]");
    const inicio = performance.now();
    const duracao = 1100;
    const passo = (agora) => {
      const t = Math.min(1, (agora - inicio) / duracao);
      const suave = 1 - Math.pow(1 - t, 3);
      if (t < 1 && desenho) {
        desenho.textContent = formata.format(Math.round(alvo * suave));
        window.requestAnimationFrame(passo);
      } else {
        el.textContent = formata.format(alvo);
      }
    };
    window.requestAnimationFrame(passo);
  }

  function contar(el) {
    const alvo = parseFloat(el.dataset.contar);
    if (!isFinite(alvo)) return;
    if (mqReduzido.matches || !contadores) {
      el.textContent = formata.format(alvo);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.top > window.innerHeight) {
      const desenho = document.createElement("span");
      desenho.setAttribute("aria-hidden", "true");
      desenho.dataset.contarDesenho = "";
      desenho.textContent = "0";
      const real = document.createElement("span");
      real.className = "visually-hidden";
      real.textContent = formata.format(alvo);
      el.replaceChildren(desenho, real);
    }
    contadores.observe(el);
  }

  /* ---------- inclinar: ponteiro fino ---------- */
  function inclinar(el) {
    let quadroId = 0;
    let ultimo = null;
    const aplica = () => {
      quadroId = 0;
      if (!ultimo) return;
      const r = el.getBoundingClientRect();
      const nx = ((ultimo.clientX - r.left) / r.width) * 2 - 1;
      const ny = ((ultimo.clientY - r.top) / r.height) * 2 - 1;
      el.style.setProperty("--rx", (-ny * 4).toFixed(2) + "deg");
      el.style.setProperty("--ry", (nx * 5).toFixed(2) + "deg");
      el.style.setProperty("--pdx", "calc(var(--papel-passo) + " + (-nx * 3).toFixed(1) + "px)");
      el.style.setProperty("--pdy", "calc(var(--papel-passo) + " + (-ny * 3).toFixed(1) + "px)");
    };
    const solta = () => {
      ultimo = null;
      el.classList.remove("inclinando");
      ["--rx", "--ry", "--pdx", "--pdy"].forEach((p) => el.style.removeProperty(p));
    };
    el.addEventListener("pointermove", (ev) => {
      if (!mqPonteiro.matches || mqReduzido.matches || ev.pointerType !== "mouse") return;
      el.classList.add("inclinando");
      ultimo = ev;
      if (!quadroId) quadroId = window.requestAnimationFrame(aplica);
    }, { passive: true });
    el.addEventListener("pointerleave", solta, { passive: true });
  }

  /* ---------- varredura ---------- */
  function varrer(escopo) {
    const base = escopo || document;
    const itens = base.querySelectorAll ? Array.from(base.querySelectorAll("[data-mov]")) : [];
    if (base.matches && base.matches("[data-mov]")) itens.unshift(base);
    itens.forEach((el) => {
      if (el.dataset.movOk) return;
      el.dataset.movOk = "1";
      if (usa(el, "palavras")) dividePalavras(el);
      if (usa(el, "parallax")) parallax(el);
      if (usa(el, "contar")) contar(el);
      if (usa(el, "inclinar")) inclinar(el);
      if (usa(el, "abrir") || usa(el, "palavras")) {
        // Espera as fontes: abrir o título com a fonte reserva faria o texto
        // saltar de largura no meio da entrada.
        if (document.fonts && document.fonts.ready && !mqReduzido.matches) {
          const limite = new Promise((ok) => setTimeout(ok, 700));
          Promise.race([document.fonts.ready, limite]).then(() => abre(el));
        } else {
          abre(el);
        }
      }
    });
    agenda();
  }

  const aoMudarPreferencia = () => {
    marcaReduzido();
    if (mqReduzido.matches) {
      document.querySelectorAll("[data-mov]").forEach((el) => el.classList.add("aberta"));
      camadas.forEach((c) => c.el.style.removeProperty("--dy"));
    }
  };
  if (mqReduzido.addEventListener) mqReduzido.addEventListener("change", aoMudarPreferencia);

  window.HAGIL_MOV = { varrer, reduzido: () => mqReduzido.matches };
  // Espera os outros scripts do fim do <body> (main.js confere os números
  // contra os dados antes de os contadores lerem data-contar).
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => varrer(document), { once: true });
  } else {
    varrer(document);
  }
})();
