// Detalle de producto: cambio de color (galería + URL), miniaturas, puntos del carrusel,
// validación de talle, consulta por WhatsApp y "Agregar al pedido".
import { mensajeConsulta, whatsappUrl } from '../lib/whatsapp';

export interface ItemCarrito {
  productId: string;
  slug: string;
  nombre: string;
  categoria: string;
  color: string;
  talle: number;
  cantidad: number;
  precioUnitario: number;
  imagen: string;
}

let controller: AbortController | null = null;

export function initProducto() {
  controller?.abort();
  const rootEl = document.querySelector<HTMLElement>('[data-producto]');
  if (!rootEl) return;
  const root: HTMLElement = rootEl;
  controller = new AbortController();
  const { signal } = controller;
  document.addEventListener('astro:before-swap', () => controller?.abort(), { once: true, signal });

  const form = root.querySelector<HTMLFormElement>('[data-form-producto]')!;
  const colores = [...form.querySelectorAll<HTMLInputElement>('input[name="color"]')];
  const talles = [...form.querySelectorAll<HTMLInputElement>('input[name="talle"]')];
  const colorNombre = root.querySelector<HTMLElement>('[data-color-nombre]')!;
  const grupoTalle = root.querySelector<HTMLElement>('[data-grupo-talle]')!;
  const errorTalle = root.querySelector<HTMLElement>('[data-talle-error]')!;
  const waLink = root.querySelector<HTMLAnchorElement>('[data-wa-consulta]')!;
  const reducir = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const { id, nombre, categoria, url, wa } = root.dataset as Record<string, string>;
  const precio = Number(root.dataset.precio);

  const colorActual = () => colores.find((c) => c.checked) ?? colores[0]!;
  const talleActual = () => talles.find((t) => t.checked)?.value ?? null;

  // --- Color inicial desde la URL (?color=negro) ---
  const desdeURL = new URLSearchParams(location.search).get('color');
  const inicial = colores.find((c) => c.value === desdeURL);
  if (inicial && !inicial.checked) {
    inicial.checked = true;
    mostrarColor(inicial.value, false);
  }
  actualizarWhatsApp();

  // --- Eventos ---
  form.addEventListener(
    'change',
    (e) => {
      const input = e.target as HTMLInputElement;
      if (input.name === 'color') {
        mostrarColor(input.value, true);
        escribirURL(input.value);
      }
      if (input.name === 'talle') limpiarError();
      actualizarWhatsApp();
    },
    { signal },
  );

  form.addEventListener(
    'submit',
    (e) => {
      e.preventDefault();
      const talle = talleActual();
      if (!talle) {
        grupoTalle.dataset.error = '';
        errorTalle.textContent = 'Elegí un talle';
        errorTalle.classList.replace('hidden', 'flex');
        talles[0]?.focus();
        return;
      }
      const color = colorActual();
      const item: ItemCarrito = {
        productId: id!,
        slug: id!,
        nombre: nombre!,
        categoria: categoria!,
        color: color.dataset.nombre!,
        talle: Number(talle),
        cantidad: 1,
        precioUnitario: precio,
        imagen: color.dataset.thumb ?? '',
      };
      document.dispatchEvent(new CustomEvent('tq:add-to-cart', { detail: item }));
    },
    { signal },
  );

  // Miniaturas → desplazan el carrusel
  root.addEventListener(
    'click',
    (e) => {
      const thumb = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-thumb]');
      if (!thumb) return;
      const track = galeria(colorActual().value)?.querySelector<HTMLElement>('[data-track]');
      if (!track) return;
      const i = Number(thumb.dataset.thumb);
      track.scrollTo({ left: i * track.clientWidth, behavior: reducir() ? 'auto' : 'smooth' });
      marcarFoto(colorActual().value, i);
    },
    { signal },
  );

  // Scroll del carrusel → puntos y miniatura activa
  root.querySelectorAll<HTMLElement>('[data-galeria]').forEach((g) => {
    const track = g.querySelector<HTMLElement>('[data-track]')!;
    let ticking = false;
    track.addEventListener(
      'scroll',
      () => {
        if (ticking) return;
        ticking = true;
        requestAnimationFrame(() => {
          ticking = false;
          marcarFoto(g.dataset.galeria!, Math.round(track.scrollLeft / track.clientWidth));
        });
      },
      { passive: true, signal },
    );
  });

  // --- Funciones ---
  function galeria(slug: string) {
    return root.querySelector<HTMLElement>(`[data-galeria="${slug}"]`);
  }

  function mostrarColor(slug: string, animar: boolean) {
    const input = colores.find((c) => c.value === slug)!;
    colorNombre.textContent = input.dataset.nombre ?? '';

    const nueva = galeria(slug);
    const anteriores = [...root.querySelectorAll<HTMLElement>('[data-galeria]')].filter(
      (g) => g !== nueva && !g.hidden,
    );
    if (nueva) {
      nueva.hidden = false;
      const track = nueva.querySelector<HTMLElement>('[data-track]');
      if (track) track.scrollLeft = 0;
      if (animar && !reducir()) {
        nueva.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 200, easing: 'ease' });
        anteriores.forEach((g) => {
          g.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 200, easing: 'ease' }).onfinish =
            () => {
              if (colorActual().value !== g.dataset.galeria) g.hidden = true;
            };
        });
      } else {
        anteriores.forEach((g) => (g.hidden = true));
      }
    }
    root.querySelectorAll<HTMLElement>('[data-thumbs]').forEach((t) => {
      t.hidden = t.dataset.thumbs !== slug;
    });
    root.querySelectorAll<HTMLElement>('[data-dots]').forEach((d) => {
      d.hidden = d.dataset.dots !== slug || d.children.length < 2;
    });
    marcarFoto(slug, 0);
  }

  function marcarFoto(slug: string, i: number) {
    root.querySelectorAll<HTMLElement>(`[data-thumbs="${slug}"] [data-thumb]`).forEach((b) => {
      if (Number(b.dataset.thumb) === i) b.setAttribute('aria-current', 'true');
      else b.removeAttribute('aria-current');
    });
    root.querySelectorAll<HTMLElement>(`[data-dots="${slug}"] [data-dot]`).forEach((d) => {
      const activo = Number(d.dataset.dot) === i;
      d.classList.toggle('bg-ink', activo);
      d.classList.toggle('bg-line', !activo);
    });
  }

  function escribirURL(slug: string) {
    const u = new URL(location.href);
    if (slug === colores[0]!.value) u.searchParams.delete('color');
    else u.searchParams.set('color', slug);
    history.replaceState(history.state, '', u.pathname + u.search);
  }

  function limpiarError() {
    delete grupoTalle.dataset.error;
    errorTalle.textContent = '';
    errorTalle.classList.replace('flex', 'hidden');
  }

  function actualizarWhatsApp() {
    const color = colorActual();
    const u = new URL(url!);
    if (color.value !== colores[0]!.value) u.searchParams.set('color', color.value);
    waLink.href = whatsappUrl(
      wa!,
      mensajeConsulta({
        nombre: nombre!,
        precio,
        color: color.dataset.nombre ?? '',
        talle: talleActual(),
        url: u.href,
      }),
    );
  }
}
