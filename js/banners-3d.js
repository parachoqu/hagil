/* Hágil Terapêutica — Motor 2.5D Imersivo (Hero + 3 Campanhas).
   Baseado em docs/Sistema-de-Banners-3D-Imersivos-Hagil.pdf:
   - Perspectiva 1400px e camadas reais em translateZ
   - Respiração 2.5D por ponteiro (rAF + lerp, desativada em touch/reduced-motion)
   - Máquina de estados explícita (idle -> prepare -> exit -> travel -> enter -> settle -> idle)
   - Coreografia via Web Animations API com fila de 1 pedido e autoplay opcional pausável
   - Fallback progressivo sem JavaScript preservado
*/

(function () {
  "use strict";

  const mqReduzido = window.matchMedia("(prefers-reduced-motion: reduce)");
  const mqPonteiroFino = window.matchMedia("(hover: hover) and (pointer: fine)");
  // Composição vertical (contrato de breakpoints: até 920px): a cena vira
  // um quadro plano acima do texto, então a troca de capítulo é só um
  // cruzamento de opacidade, sem câmera nem voo de embalagem.
  const mqVertical = window.matchMedia("(max-width: 920px)");

  /* ============================================================
     UTILIDADE: Respiração 2.5D amortecida (rAF + lerp)
     ============================================================ */
  function criaRespiracao25D(container, opcoes) {
    if (!container) return { pausar() {}, retomar() {}, zerar() {} };

    const cfg = Object.assign(
      { maxYaw: 1.8, maxPitch: 1.0, lerp: 0.1, ativo: () => true },
      opcoes
    );

    let alvoX = 0;
    let alvoY = 0;
    let atualX = 0;
    let atualY = 0;
    let rafId = 0;
    let pausado = false;

    const podeAnimar = () =>
      !pausado && mqPonteiroFino.matches && !mqReduzido.matches && cfg.ativo();

    const aplica = (x, y) => {
      container.style.setProperty("--px", x.toFixed(4));
      container.style.setProperty("--py", y.toFixed(4));
      container.style.setProperty("--cam-yaw", (x * cfg.maxYaw).toFixed(3) + "deg");
      container.style.setProperty("--cam-pitch", (-y * cfg.maxPitch).toFixed(3) + "deg");
    };

    const passo = () => {
      rafId = 0;
      atualX += (alvoX - atualX) * cfg.lerp;
      atualY += (alvoY - atualY) * cfg.lerp;

      if (Math.abs(alvoX - atualX) < 0.0015 && Math.abs(alvoY - atualY) < 0.0015) {
        atualX = alvoX;
        atualY = alvoY;
        aplica(atualX, atualY);
        return;
      }

      aplica(atualX, atualY);
      rafId = window.requestAnimationFrame(passo);
    };

    const agenda = () => {
      if (!rafId) rafId = window.requestAnimationFrame(passo);
    };

    const aoMover = (ev) => {
      if (!podeAnimar()) return;
      const r = container.getBoundingClientRect();
      if (!r.width || !r.height) return;
      const nx = ((ev.clientX - r.left) / r.width) * 2 - 1;
      const ny = ((ev.clientY - r.top) / r.height) * 2 - 1;
      alvoX = Math.max(-1, Math.min(1, nx));
      alvoY = Math.max(-1, Math.min(1, ny));
      agenda();
    };

    const zerar = (imediato) => {
      alvoX = 0;
      alvoY = 0;
      if (imediato) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        atualX = 0;
        atualY = 0;
        aplica(0, 0);
      } else {
        agenda();
      }
    };

    container.addEventListener("pointermove", aoMover, { passive: true });
    container.addEventListener("pointerleave", () => zerar(false), { passive: true });

    const aoMudarPref = () => {
      if (!podeAnimar()) zerar(true);
    };
    if (mqReduzido.addEventListener) mqReduzido.addEventListener("change", aoMudarPref);
    if (mqPonteiroFino.addEventListener) mqPonteiroFino.addEventListener("change", aoMudarPref);

    aplica(0, 0);

    return {
      pausar() {
        pausado = true;
        zerar(true);
      },
      retomar() {
        pausado = false;
      },
      zerar
    };
  }

  /* ============================================================
     01 · HERO — respiração 2.5D de ponteiro (sem mover o texto)
     ============================================================ */
  const hero = document.querySelector(".hero");
  if (hero) {
    hero.dataset.profundidade = "25d";
    criaRespiracao25D(hero, { maxYaw: 1.6, maxPitch: 0.9, lerp: 0.1 });
  }

  /* ============================================================
     02 · CAMPANHAS — Motor 2.5D com WAAPI e máquina de estados
     ============================================================ */
  const raiz = document.querySelector("[data-carrossel-raiz]");
  const trilha = raiz && raiz.querySelector("[data-carrossel-trilha]");
  const banners = trilha
    ? Array.from(trilha.querySelectorAll("[data-carrossel-banner]"))
    : [];

  if (!raiz || !trilha || banners.length < 2) return;

  const barra = raiz.querySelector("[data-carrossel-controles]");
  const btnAnterior = raiz.querySelector('[data-carrossel-ir="anterior"]');
  const btnSeguinte = raiz.querySelector('[data-carrossel-ir="seguinte"]');
  const btnAutoplay = raiz.querySelector("[data-carrossel-autoplay]");
  const marcas = Array.from(raiz.querySelectorAll("[data-carrossel-para]"));
  const anuncio = raiz.querySelector("[data-carrossel-anuncio]");

  const total = banners.length;
  const AUTOPLAY_MS = 8000;

  const nomes = banners.map((banner) => {
    const rotulo = banner.getAttribute("aria-label") || "";
    return rotulo.slice(rotulo.indexOf(":") + 1).trim() || rotulo;
  });

  // Estado da máquina: idle | prepare | exit | travel | enter | settle
  let estado = "idle";
  let atual = 0;
  let fila = null;
  let animacoesAtivas = [];
  let autoplayAtivo = false;
  let autoplayPausado = false;
  let autoplayTimer = 0;

  raiz.dataset.modo = "carrossel";
  raiz.dataset.motor = "25d";
  raiz.dataset.estado = "idle";
  if (barra) barra.hidden = false;
  trilha.tabIndex = 0;

  const respiracao = criaRespiracao25D(trilha, {
    maxYaw: 1.5,
    maxPitch: 0.85,
    lerp: 0.11,
    ativo: () => estado === "idle"
  });

  const duracaoBase = () => {
    if (mqReduzido.matches) return 180;
    const w = window.innerWidth;
    if (w >= 1181) return 1850;
    if (w >= 641) return 1500;
    return 1150;
  };

  const defineEstado = (novo) => {
    estado = novo;
    raiz.dataset.estado = novo;
  };

  const indisponivel = (botao, off) => {
    if (!botao) return;
    botao.setAttribute("aria-disabled", String(off));
    botao.classList.toggle("indisponivel", off);
  };

  const sincronizaControles = (indiceAtivo, anunciar) => {
    const bannerAtivo = banners[indiceAtivo];
    raiz.dataset.capitulo = bannerAtivo.dataset.capitulo || "";

    banners.forEach((banner, i) => {
      banner.inert = i !== indiceAtivo;
    });

    marcas.forEach((marca, i) => {
      if (i === indiceAtivo) marca.setAttribute("aria-current", "true");
      else marca.removeAttribute("aria-current");
    });

    indisponivel(btnAnterior, !autoplayAtivo && indiceAtivo === 0);
    indisponivel(btnSeguinte, !autoplayAtivo && indiceAtivo === total - 1);

    if (anunciar && anuncio) {
      anuncio.textContent = `Campanha ${indiceAtivo + 1} de ${total}: ${nomes[indiceAtivo]}`;
    }
  };

  const aplicaClassesRepouso = (indiceAtivo) => {
    banners.forEach((banner, i) => {
      const ativo = i === indiceAtivo;
      banner.classList.toggle("is-current", ativo);
      banner.classList.remove("is-next", "is-exiting");
      banner.inert = !ativo;
      if (ativo) banner.removeAttribute("aria-hidden");
      else banner.setAttribute("aria-hidden", "true");
    });
    trilha.classList.remove("is-transitioning");
  };

  const decodificaImagens = (banner) => {
    const imgs = Array.from(banner.querySelectorAll("img"));
    return Promise.all(
      imgs.map((img) => {
        if (img.loading === "lazy") img.loading = "eager";
        if (typeof img.decode === "function") {
          return img.decode().catch(() => {});
        }
        return Promise.resolve();
      })
    );
  };

  const animaSeguro = (el, keyframes, options) => {
    if (!el || typeof el.animate !== "function") return null;
    try {
      const anim = el.animate(keyframes, options);
      animacoesAtivas.push(anim);
      return anim;
    } catch (_) {
      return null;
    }
  };

  const limpaAnimacoes = () => {
    animacoesAtivas.forEach((a) => {
      try {
        a.cancel();
      } catch (_) {}
    });
    animacoesAtivas = [];
  };

  const aceleraAnimacoes = () => {
    animacoesAtivas.forEach((a) => {
      try {
        if (a.playState === "running") a.playbackRate = 4.2;
      } catch (_) {}
    });
  };

  /* ---------- Autoplay opcional pausável ---------- */
  const limpaAutoplayTimer = () => {
    if (autoplayTimer) {
      window.clearTimeout(autoplayTimer);
      autoplayTimer = 0;
    }
  };

  const reiniciaBarraProgresso = () => {
    raiz.classList.toggle("is-autoplay", autoplayAtivo && !autoplayPausado && !mqReduzido.matches);
    const ativa = marcas[atual];
    if (!ativa) return;
    const preenche = ativa.querySelector(".campanhas__capitulo-preenche");
    if (!preenche) return;
    preenche.style.animation = "none";
    void preenche.offsetWidth;
    preenche.style.animation = "";
  };

  const agendaAutoplay = () => {
    limpaAutoplayTimer();
    reiniciaBarraProgresso();
    if (!autoplayAtivo || autoplayPausado || mqReduzido.matches || document.hidden) return;
    autoplayTimer = window.setTimeout(() => {
      const proximo = (atual + 1) % total;
      vaPara(proximo, true);
    }, AUTOPLAY_MS);
  };

  const atualizaBotaoAutoplay = () => {
    if (!btnAutoplay) return;
    btnAutoplay.setAttribute("aria-pressed", String(autoplayAtivo));
    btnAutoplay.classList.toggle("ativo", autoplayAtivo);
    const label = btnAutoplay.querySelector("[data-autoplay-rotulo]");
    // O texto visível precisa estar contido no nome acessível (WCAG 2.5.3).
    if (label) label.textContent = autoplayAtivo ? "Pausar troca" : "Troca automática";
    btnAutoplay.setAttribute(
      "aria-label",
      autoplayAtivo ? "Pausar troca automática de campanhas" : "Ativar troca automática de campanhas"
    );
  };

  /* ---------- Transição 2.5D Coreografada ---------- */
  async function vaPara(alvoBruto, anunciar) {
    const destino = Math.min(Math.max(alvoBruto, 0), total - 1);
    if (destino === atual && estado === "idle") return;

    // Fila de 1 pedido durante transição (acelera o voo atual para não travar a UX)
    if (estado !== "idle") {
      fila = { destino, anunciar };
      sincronizaControles(destino, anunciar);
      aceleraAnimacoes();
      return;
    }

    const origem = atual;
    if (destino === origem) return;

    const dir = destino > origem ? 1 : -1;
    const slideAtual = banners[origem];
    const slideProx = banners[destino];
    const dur = duracaoBase();
    const escala = dur / 1850;
    const ms = (v) => Math.max(40, Math.round(v * escala));

    limpaAutoplayTimer();
    respiracao.pausar();
    defineEstado("prepare");
    atual = destino;
    sincronizaControles(destino, anunciar);

    // Prepare: pré-decodifica imagens do próximo slide antes de revelar
    await decodificaImagens(slideProx);

    trilha.classList.add("is-transitioning");
    slideAtual.classList.add("is-exiting");
    slideProx.classList.add("is-next");
    slideProx.removeAttribute("aria-hidden");

    const reduzido = mqReduzido.matches || mqVertical.matches || typeof slideProx.animate !== "function";

    if (reduzido) {
      defineEstado("travel");
      const a1 = animaSeguro(
        slideAtual,
        [{ opacity: 1 }, { opacity: 0 }],
        { duration: 180, easing: "ease-out", fill: "both" }
      );
      const a2 = animaSeguro(
        slideProx,
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: 180, easing: "ease-out", fill: "both" }
      );
      await Promise.allSettled([a1, a2].filter(Boolean).map((a) => a.finished));
    } else {
      defineEstado("exit");

      const camAtual = slideAtual.querySelector(".campanha__camera");
      const camProx = slideProx.querySelector(".campanha__camera");
      const textoAtual = slideAtual.querySelector(".campanha__editorial");
      const textoProx = slideProx.querySelector(".campanha__editorial");
      const prodAtual = slideAtual.querySelector(".campanha__packshot");
      const prodProx = slideProx.querySelector(".campanha__packshot");
      const bgAtual = slideAtual.querySelector(".campanha__media img");
      const bgProx = slideProx.querySelector(".campanha__media img");
      const chaoProx = slideProx.querySelector(".campanha__chao");
      const faunaAtualFrente = slideAtual.querySelector(".campanha__animal");
      const faunaAtualFundo = slideAtual.querySelector(".campanha__animal--fundo");
      const faunaProxFrente = slideProx.querySelector(".campanha__animal");
      const faunaProxFundo = slideProx.querySelector(".campanha__animal--fundo");

      // Slide de saída: visível até metade da viagem
      animaSeguro(
        slideAtual,
        [
          { opacity: 1, offset: 0 },
          { opacity: 1, offset: 0.52 },
          { opacity: 0, offset: 0.64 },
          { opacity: 0, offset: 1 }
        ],
        { duration: dur, easing: "linear", fill: "both" }
      );

      // Câmera de saída: antecipa (+18px), depois gira yaw ±2.2° e recua -55px
      animaSeguro(
        camAtual,
        [
          { transform: "translate3d(0, 0, 0) rotateY(0deg)", offset: 0 },
          { transform: "translate3d(0, 0, 18px) rotateY(0deg)", offset: 0.1 },
          {
            transform: `translate3d(${-dir * 2.2}%, 0, -55px) rotateY(${dir * 2.2}deg)`,
            offset: 0.62
          },
          {
            transform: `translate3d(${-dir * 3}%, 0, -60px) rotateY(${dir * 2.2}deg)`,
            offset: 1
          }
        ],
        { duration: dur, easing: "cubic-bezier(.4, 0, .2, 1)", fill: "both" }
      );

      // Texto de saída sobe 12px e perde contraste rapidamente (80-360ms)
      animaSeguro(
        textoAtual,
        [
          { transform: "translate3d(0, 0, 0)", opacity: 1 },
          { transform: "translate3d(0, -14px, 0)", opacity: 0 }
        ],
        { duration: ms(300), delay: ms(70), easing: "cubic-bezier(.4, 0, .2, 1)", fill: "both" }
      );

      // Packshot de saída avança até Z+125, inclina 1.5° e sai na direção da navegação
      animaSeguro(
        prodAtual,
        [
          { transform: "translate3d(0, 0, 95px) rotateY(0deg)", opacity: 1, offset: 0 },
          {
            transform: `translate3d(${-dir * 1.5}%, -4px, 125px) rotateY(${dir * 1.5}deg)`,
            opacity: 1,
            offset: 0.42
          },
          {
            transform: `translate3d(${-dir * 12}%, 8px, 75px) rotateY(${dir * 2}deg)`,
            opacity: 0,
            offset: 1
          }
        ],
        { duration: ms(500), delay: ms(120), easing: "cubic-bezier(.4, 0, .2, 1)", fill: "both" }
      );

      // Fauna de saída desloca em velocidades diferentes (3% fundo, 7% frente)
      animaSeguro(
        faunaAtualFundo,
        [
          { transform: "translate3d(0, 0, -55px)", opacity: 1 },
          { transform: `translate3d(${-dir * 3.5}%, 0, -70px)`, opacity: 0 }
        ],
        { duration: ms(520), delay: ms(200), easing: "cubic-bezier(.4, 0, .2, 1)", fill: "both" }
      );
      animaSeguro(
        faunaAtualFrente,
        [
          { transform: "translate3d(0, 0, 35px)", opacity: 1 },
          { transform: `translate3d(${-dir * 7.5}%, 2px, 20px)`, opacity: 0 }
        ],
        { duration: ms(520), delay: ms(220), easing: "cubic-bezier(.4, 0, .2, 1)", fill: "both" }
      );

      // Background de saída abre espaço (escala 1.00 -> 1.04)
      animaSeguro(
        bgAtual,
        [
          { transform: "scale(1.00)" },
          { transform: "scale(1.045)" }
        ],
        { duration: ms(640), delay: ms(280), easing: "cubic-bezier(.4, 0, .2, 1)", fill: "both" }
      );

      // Slide de entrada nasce oculto e cruza na fase de viagem
      animaSeguro(
        slideProx,
        [
          { opacity: 0, offset: 0 },
          { opacity: 0, offset: 0.3 },
          { opacity: 1, offset: 0.56 },
          { opacity: 1, offset: 1 }
        ],
        { duration: dur, easing: "linear", fill: "both" }
      );

      // Câmera de entrada vem de Z -60 e yaw oposto e acomoda em zero no settle
      animaSeguro(
        camProx,
        [
          {
            transform: `translate3d(${dir * 2.2}%, 0, -60px) rotateY(${-dir * 2.0}deg)`,
            offset: 0
          },
          {
            transform: `translate3d(${dir * 1.4}%, 0, -40px) rotateY(${-dir * 1.2}deg)`,
            offset: 0.48
          },
          { transform: "translate3d(0, 0, 0) rotateY(0deg)", offset: 1 }
        ],
        { duration: dur, easing: "cubic-bezier(.22, 1, .36, 1)", fill: "both" }
      );

      // Background de entrada (650-1050ms)
      animaSeguro(
        bgProx,
        [
          { transform: "scale(1.06)", opacity: 0.45 },
          { transform: "scale(1.00)", opacity: 1 }
        ],
        { duration: ms(560), delay: ms(560), easing: "cubic-bezier(.22, 1, .36, 1)", fill: "both" }
      );

      // Chão/sombra chega à opacidade final no settle
      animaSeguro(
        chaoProx,
        [{ opacity: 0 }, { opacity: 1 }],
        { duration: ms(500), delay: ms(980), easing: "ease-out", fill: "both" }
      );

      // Fauna de entrada aterrissa com overshoot de 6px (700-1280ms)
      animaSeguro(
        faunaProxFundo,
        [
          { transform: `translate3d(${dir * 4}%, 12px, -95px)`, opacity: 0, offset: 0 },
          { transform: "translate3d(0, -4px, -50px)", opacity: 1, offset: 0.74 },
          { transform: "translate3d(0, 0, -55px)", opacity: 1, offset: 1 }
        ],
        { duration: ms(580), delay: ms(680), easing: "cubic-bezier(.22, 1, .36, 1)", fill: "both" }
      );
      animaSeguro(
        faunaProxFrente,
        [
          { transform: `translate3d(${dir * 7}%, 14px, 0px)`, opacity: 0, offset: 0 },
          { transform: "translate3d(0, -6px, 42px)", opacity: 1, offset: 0.72 },
          { transform: "translate3d(0, 0, 35px)", opacity: 1, offset: 1 }
        ],
        { duration: ms(600), delay: ms(720), easing: "cubic-bezier(.22, 1, .36, 1)", fill: "both" }
      );

      // Packshot de entrada sobe 24px, ultrapassa 4px em Z+105 e assenta em Z+95 (820-1380ms)
      animaSeguro(
        prodProx,
        [
          { transform: `translate3d(${dir * 8}%, 24px, 55px)`, opacity: 0, offset: 0 },
          { transform: "translate3d(0, -4px, 105px)", opacity: 1, offset: 0.72 },
          { transform: "translate3d(0, 0, 95px)", opacity: 1, offset: 1 }
        ],
        { duration: ms(580), delay: ms(800), easing: "cubic-bezier(.22, 1, .36, 1)", fill: "both" }
      );

      // Editorial de entrada revela em cascata suave (1120-1620ms)
      animaSeguro(
        textoProx,
        [
          { transform: "translate3d(0, 18px, 0)", opacity: 0 },
          { transform: "translate3d(0, 0, 0)", opacity: 1 }
        ],
        { duration: ms(520), delay: ms(1080), easing: "cubic-bezier(.22, 1, .36, 1)", fill: "both" }
      );

      const espera = animacoesAtivas.slice();
      defineEstado("travel");
      window.setTimeout(() => {
        if (estado === "travel") defineEstado("enter");
      }, ms(650));
      window.setTimeout(() => {
        if (estado === "enter") defineEstado("settle");
      }, ms(1420));

      await Promise.allSettled(espera.map((a) => a.finished));
    }

    limpaAnimacoes();
    aplicaClassesRepouso(atual);
    defineEstado("idle");
    respiracao.retomar();

    // Se houve pedido na fila durante a transição, executa o último destino
    if (fila) {
      const pendente = fila;
      fila = null;
      if (pendente.destino !== atual) {
        vaPara(pendente.destino, pendente.anunciar);
        return;
      }
    }

    agendaAutoplay();
  }

  /* ---------- Eventos: botões, régua, teclado, swipe e autoplay ---------- */
  if (btnAnterior) {
    btnAnterior.addEventListener("click", () => {
      const alvo = autoplayAtivo ? (atual - 1 + total) % total : atual - 1;
      vaPara(alvo, true);
    });
  }
  if (btnSeguinte) {
    btnSeguinte.addEventListener("click", () => {
      const alvo = autoplayAtivo ? (atual + 1) % total : atual + 1;
      vaPara(alvo, true);
    });
  }
  marcas.forEach((marca, i) => {
    marca.addEventListener("click", () => vaPara(i, true));
  });

  if (btnAutoplay) {
    btnAutoplay.addEventListener("click", () => {
      if (mqReduzido.matches) return;
      autoplayAtivo = !autoplayAtivo;
      atualizaBotaoAutoplay();
      sincronizaControles(atual, false);
      agendaAutoplay();
    });
    atualizaBotaoAutoplay();
  }

  raiz.addEventListener("keydown", (evento) => {
    if (evento.altKey || evento.ctrlKey || evento.metaKey) return;
    if (evento.target.closest("input, textarea, select")) return;
    const teclas = {
      ArrowLeft: atual - 1,
      ArrowRight: atual + 1,
      Home: 0,
      End: total - 1
    };
    if (!(evento.key in teclas)) return;
    evento.preventDefault();
    vaPara(teclas[evento.key], true);
  });

  // Gesto touch swipe (limiar 48px ou velocidade > 0.35 px/ms, sem sequestrar scroll vertical)
  let toqueX = 0;
  let toqueY = 0;
  let toqueT = 0;
  trilha.addEventListener(
    "touchstart",
    (e) => {
      if (e.touches.length !== 1) return;
      toqueX = e.touches[0].clientX;
      toqueY = e.touches[0].clientY;
      toqueT = performance.now();
    },
    { passive: true }
  );
  trilha.addEventListener(
    "touchend",
    (e) => {
      if (!toqueT || !e.changedTouches.length) return;
      const dx = e.changedTouches[0].clientX - toqueX;
      const dy = e.changedTouches[0].clientY - toqueY;
      const dt = Math.max(1, performance.now() - toqueT);
      toqueT = 0;
      if (Math.abs(dx) < Math.abs(dy) * 1.2) return;
      const vel = Math.abs(dx) / dt;
      if (Math.abs(dx) >= 48 || (Math.abs(dx) >= 24 && vel > 0.35)) {
        vaPara(dx < 0 ? atual + 1 : atual - 1, true);
      }
    },
    { passive: true }
  );

  // Pausar autoplay em hover, foco ou aba oculta
  raiz.addEventListener("pointerenter", () => {
    autoplayPausado = true;
    limpaAutoplayTimer();
    reiniciaBarraProgresso();
  });
  raiz.addEventListener("pointerleave", () => {
    autoplayPausado = false;
    agendaAutoplay();
  });
  raiz.addEventListener("focusin", () => {
    autoplayPausado = true;
    limpaAutoplayTimer();
    reiniciaBarraProgresso();
  });
  raiz.addEventListener("focusout", (e) => {
    if (!raiz.contains(e.relatedTarget)) {
      autoplayPausado = false;
      agendaAutoplay();
    }
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) limpaAutoplayTimer();
    else agendaAutoplay();
  });

  // Inicialização limpa
  aplicaClassesRepouso(0);
  sincronizaControles(0, false);

  // Preload leve das campanhas seguintes após primeira pintura
  window.setTimeout(() => {
    banners.slice(1).forEach((b) => decodificaImagens(b));
  }, 900);
})();
