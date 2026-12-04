// Intro y parallax del hero (solo en el inicio). GSAP se importa únicamente acá.
// La revelación de la foto la hace CSS (para no retrasar el LCP); esta línea de tiempo
// se sincroniza con el progreso de esa animación por si GSAP llega tarde.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

let ctx: gsap.Context | null = null;
let limpiarCarrusel: (() => void) | null = null;

export function initHero() {
  destroyHero();
  const hero = document.querySelector<HTMLElement>('[data-hero]');
  if (!hero) return;
  // Al volver al inicio con <ClientRouter /> el script inline del hero no se re-ejecuta:
  // en ese caso es una visita repetida (fade corto) o sin movimiento.
  let modo = hero.dataset.intro;
  if (!modo) {
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    modo = hero.dataset.intro = reducir ? 'none' : 'fade';
    if (!reducir) {
      hero
        .querySelector('[data-hero-contenido]')
        ?.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 300, easing: 'ease-out' });
    }
  }
  limpiarCarrusel = carrusel(hero);
  if (modo === 'none') return;

  ctx = gsap.context(() => {
    if (modo === 'full') intro(hero);
    frase(hero, modo === 'full' ? 1.0 : 0.15);
    parallax(hero);
  }, hero);

  try {
    sessionStorage.setItem('tq-intro', '1');
  } catch {
    // sin sessionStorage: la próxima vez se vuelve a ver la intro
  }
}

function intro(hero: HTMLElement) {
  const crown = hero.querySelector('.logo-crown');
  const wordmark = hero.querySelector('.logo-wordmark');
  const script = hero.querySelector('.logo-script');
  const botones = hero.querySelectorAll('.hero-btn');
  const ease = 'expo.out';

  const tl = gsap.timeline({ defaults: { ease } });
  tl.fromTo(
    crown,
    { opacity: 0, y: -24, rotation: -4, transformOrigin: '50% 100%' },
    { opacity: 1, y: 0, rotation: 0, duration: 0.7 },
    0.22,
  )
    .fromTo(wordmark, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.6 }, 0.42)
    .fromTo(
      script,
      { opacity: 1, clipPath: 'inset(0% 100% 0% 0%)' },
      { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.6, ease: 'power2.inOut' },
      0.58,
    )
    .fromTo(botones, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.08 }, 0.9)
    .fromTo('.hero-controles', { opacity: 0 }, { opacity: 1, duration: 0.6 }, 1.6);
  // Sin clearProps al final: el CSS deja estos elementos en opacity 0 hasta la red de
  // seguridad (2.6s), así que el estado final tiene que quedar inline.

  // Sincronizar con la revelación CSS de la foto (que empezó en el primer paint)
  const foto = hero.querySelector<HTMLElement>('.hero-foto');
  const animCSS = foto?.getAnimations()[0];
  const transcurrido = typeof animCSS?.currentTime === 'number' ? animCSS.currentTime / 1000 : 0;
  if (transcurrido > 0) tl.seek(Math.min(transcurrido, tl.duration()));
}

/**
 * Frase del hero: cada renglón sube desde abajo de su máscara, uno detrás del otro.
 * Termina antes de la red de seguridad del CSS (2.6s en full, 1.6s en fade).
 */
function frase(hero: HTMLElement, delay: number) {
  const lineas = hero.querySelectorAll('.hero-linea > span');
  if (!lineas.length) return;
  gsap.fromTo(
    lineas,
    // y: 0 porque GSAP lee el translateY(115%) del CSS como `y` en px y lo sumaría
    { y: 0, yPercent: 115, rotation: 3, transformOrigin: '0% 100%' },
    { yPercent: 0, rotation: 0, duration: 1, ease: 'expo.out', stagger: 0.14, delay },
  );
}

function parallax(hero: HTMLElement) {
  const capa = hero.querySelector('.hero-parallax');
  if (!capa) return;
  gsap.to(capa, {
    yPercent: 5,
    ease: 'none',
    scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true },
  });
}

/**
 * Carrusel automático de fotos. El tiempo lo marca la barra de progreso de la foto
 * actual (animación CSS de --hero-intervalo): al terminar, pasa a la siguiente. Así pausar
 * es solo pausar esa animación, y la barra siempre coincide con lo que falta.
 * Se pausa con la pestaña oculta y cuando el hero sale de pantalla.
 * Con movimiento reducido (data-intro='none') no rota sola: solo se cambia a mano.
 */
function carrusel(hero: HTMLElement): (() => void) | null {
  const slides = [...hero.querySelectorAll<HTMLElement>('[data-hero-slide]')];
  const indicadores = [...hero.querySelectorAll<HTMLButtonElement>('[data-hero-ir]')];
  const controles = hero.querySelector<HTMLElement>('.hero-controles');
  if (slides.length < 2 || !controles) return null;

  const estatico = hero.dataset.intro === 'none';
  let actual = Math.max(
    0,
    slides.findIndex((s) => s.hasAttribute('data-activa')),
  );
  let pestanaOculta = document.hidden;
  let fueraDePantalla = false;
  const timers = new Set<ReturnType<typeof setTimeout>>();

  function actualizarPausa() {
    hero.toggleAttribute('data-pausado', estatico || pestanaOculta || fueraDePantalla);
  }

  function ir(n: number) {
    if (n === actual) return;
    const anterior = slides[actual]!;
    const siguiente = slides[n]!;
    // La anterior queda debajo, visible, hasta que termina el fundido de la nueva
    anterior.removeAttribute('data-activa');
    anterior.setAttribute('data-saliente', '');
    anterior.setAttribute('aria-hidden', 'true');
    siguiente.removeAttribute('data-saliente');
    siguiente.removeAttribute('aria-hidden');
    siguiente.setAttribute('data-activa', '');
    indicadores[actual]?.removeAttribute('aria-current');
    indicadores[n]?.setAttribute('aria-current', 'true');
    actual = n;
    const t = setTimeout(() => {
      timers.delete(t);
      if (!anterior.hasAttribute('data-activa')) anterior.removeAttribute('data-saliente');
    }, 1300);
    timers.add(t);
  }

  function alTerminarBarra(e: AnimationEvent) {
    if ((e.target as HTMLElement).classList.contains('hero-progreso')) {
      ir((actual + 1) % slides.length);
    }
  }

  function alClick(e: MouseEvent) {
    const t = e.target as HTMLElement;
    const indicador = t.closest<HTMLElement>('[data-hero-ir]');
    if (indicador) ir(Number(indicador.dataset.heroIr));
  }

  function alCambiarVisibilidad() {
    pestanaOculta = document.hidden;
    actualizarPausa();
  }

  const observer = new IntersectionObserver(([entrada]) => {
    fueraDePantalla = !entrada!.isIntersecting;
    actualizarPausa();
  });
  observer.observe(hero);

  controles.addEventListener('animationend', alTerminarBarra);
  controles.addEventListener('click', alClick);
  document.addEventListener('visibilitychange', alCambiarVisibilidad);
  actualizarPausa();

  return () => {
    observer.disconnect();
    controles.removeEventListener('animationend', alTerminarBarra);
    controles.removeEventListener('click', alClick);
    document.removeEventListener('visibilitychange', alCambiarVisibilidad);
    timers.forEach(clearTimeout);
  };
}

export function destroyHero() {
  ctx?.revert();
  ctx = null;
  limpiarCarrusel?.();
  limpiarCarrusel = null;
}
