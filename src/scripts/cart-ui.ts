// UI del carrito: contador del header, drawer y botón de envío por WhatsApp.
// Los listeners se registran una sola vez en document; el DOM se vuelve a pintar
// en cada astro:page-load porque <ClientRouter /> reemplaza el body.
import {
  agregar,
  claveDe,
  getLineas,
  lineasDisponibles,
  quitar,
  setCantidad,
  totalPares,
  totalPrecio,
  validar,
  CANTIDAD_MAX,
  type CartChangeDetail,
  type LineaCarrito,
} from './cart';
import { openDialog } from './ui';
import { formatPrecio } from '../lib/price';
import { mensajePedido, whatsappUrl } from '../lib/whatsapp';

let registrado = false;
let paresPrevios = -1;

export function initCartUI() {
  if (registrado) return;
  registrado = true;

  // "Agregar al pedido" (lo emite el detalle de producto)
  document.addEventListener('tq:add-to-cart', (e) => {
    const item = (e as CustomEvent<Omit<LineaCarrito, 'noDisponible'>>).detail;
    agregar(item);
    openDialog('carrito');
    anunciar(`Agregaste ${item.nombre} (talle ${item.talle}) a tu pedido.`);
  });

  document.addEventListener('tq:cart-change', (e) => {
    const { agregada } = (e as CustomEvent<CartChangeDetail>).detail;
    pintar(agregada);
  });

  document.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;

    if (target.closest('[data-open-cart]')) {
      openDialog('carrito');
      return;
    }

    const linea = target.closest<HTMLElement>('[data-clave]');
    if (!linea) {
      // Links dentro del drawer (ej. "Ver catálogo", nombre del producto): cerrar al navegar
      const link = target.closest<HTMLAnchorElement>('#carrito a[href^="/"]');
      if (link) link.closest('dialog')?.close();
      return;
    }
    const clave = linea.dataset.clave!;
    const actual = getLineas().find((l) => claveDe(l) === clave);
    if (!actual) return;

    if (target.closest('[data-l-menos]')) setCantidad(clave, actual.cantidad - 1);
    else if (target.closest('[data-l-mas]')) setCantidad(clave, actual.cantidad + 1);
    else if (target.closest('[data-l-quitar]')) {
      const indice = getLineas().findIndex((l) => claveDe(l) === clave);
      quitar(clave);
      anunciar(`Quitaste ${actual.nombre} de tu pedido.`);
      // Mover el foco al "Quitar" de la línea que ocupó su lugar (o la anterior);
      // si no queda ninguna, al botón de cerrar
      const botones = document.querySelectorAll<HTMLElement>('#carrito [data-l-quitar]');
      (
        botones[Math.min(indice, botones.length - 1)] ??
        document.querySelector<HTMLElement>('#carrito [data-close-dialog]')
      )?.focus();
    } else if (target.closest('a[href^="/"]')) {
      linea.closest('dialog')?.close();
    }
  });

  document.addEventListener('astro:page-load', () => {
    pintar();
    void validar();
  });
  pintar();
  void validar();
}

function pintar(agregada?: string) {
  const lineas = getLineas();
  const pares = totalPares();

  // Contador del header
  document.querySelectorAll<HTMLElement>('[data-cart-count]').forEach((el) => {
    el.textContent = pares > 9 ? '9+' : String(pares);
    el.classList.toggle('hidden', pares === 0);
    if (paresPrevios >= 0 && pares !== paresPrevios) {
      el.removeAttribute('data-bump');
      void el.offsetWidth; // reiniciar la animación
      el.setAttribute('data-bump', '');
    }
  });
  document.querySelectorAll<HTMLElement>('[data-open-cart]').forEach((b) => {
    b.setAttribute(
      'aria-label',
      pares ? `Carrito (${pares} ${pares === 1 ? 'par' : 'pares'})` : 'Carrito',
    );
  });
  paresPrevios = pares;

  // Drawer
  const drawer = document.querySelector<HTMLElement>('[data-cart-drawer]');
  if (!drawer) return;
  const lista = drawer.querySelector<HTMLElement>('[data-cart-lineas]')!;
  const vacio = drawer.querySelector<HTMLElement>('[data-cart-vacio]')!;
  const pie = drawer.querySelector<HTMLElement>('[data-cart-pie]')!;
  const tpl = document.querySelector<HTMLTemplateElement>('#tpl-linea-carrito')!;

  const hayLineas = lineas.length > 0;
  lista.classList.toggle('hidden', !hayLineas);
  pie.classList.toggle('hidden', !hayLineas);
  vacio.classList.toggle('hidden', hayLineas);
  vacio.classList.toggle('flex', !hayLineas);
  drawer.querySelector('[data-cart-titulo-count]')!.textContent = pares ? `(${pares})` : '';

  const focoClave = (document.activeElement as HTMLElement | null)?.closest<HTMLElement>(
    '[data-clave]',
  )?.dataset.clave;
  const focoAccion = ['data-l-menos', 'data-l-mas'].find((a) =>
    (document.activeElement as HTMLElement | null)?.hasAttribute(a),
  );

  lista.replaceChildren(
    ...lineas.map((l) => {
      const li = (tpl.content.firstElementChild as HTMLElement).cloneNode(true) as HTMLElement;
      const clave = claveDe(l);
      li.dataset.clave = clave;
      if (clave === agregada) li.dataset.nueva = '';
      const url = `/catalogo/${l.slug}`;
      li.querySelectorAll<HTMLAnchorElement>('[data-l-link]').forEach((a) => (a.href = url));
      // La miniatura repite el link: la sacamos del orden de tabulación
      const linkImg = li.querySelector<HTMLAnchorElement>('a[data-l-link]:not([data-l-nombre])')!;
      linkImg.tabIndex = -1;
      linkImg.setAttribute('aria-hidden', 'true');
      const img = li.querySelector<HTMLImageElement>('[data-l-img]')!;
      if (l.imagen) img.src = l.imagen;
      else img.remove();
      li.querySelector('[data-l-nombre]')!.textContent = l.nombre;
      li.querySelector('[data-l-variante]')!.textContent = `Color: ${l.color} · Talle: ${l.talle}`;
      li.querySelector('[data-l-cantidad]')!.textContent = String(l.cantidad);

      const subtotal = li.querySelector<HTMLElement>('[data-l-subtotal]')!;
      const unitario = li.querySelector<HTMLElement>('[data-l-unitario]')!;
      const menos = li.querySelector<HTMLButtonElement>('[data-l-menos]')!;
      const mas = li.querySelector<HTMLButtonElement>('[data-l-mas]')!;
      menos.setAttribute('aria-label', `Restar un par de ${l.nombre}`);
      mas.setAttribute('aria-label', `Sumar un par de ${l.nombre}`);
      li.querySelector('[data-l-quitar]')!.setAttribute(
        'aria-label',
        `Quitar ${l.nombre} del pedido`,
      );

      if (l.noDisponible) {
        // Solo se atenúa la foto: el texto mantiene contraste AA
        li.querySelector('[data-l-img]')?.classList.add('opacity-40', 'grayscale');
        subtotal.textContent = '';
        unitario.textContent = '';
        li.querySelector('[data-l-nodisponible]')!.classList.remove('hidden');
        li.querySelector('[data-l-stepper]')!.classList.add('hidden');
      } else {
        subtotal.textContent = formatPrecio(l.precioUnitario * l.cantidad);
        unitario.textContent = l.cantidad > 1 ? `${formatPrecio(l.precioUnitario)} c/u` : '';
        menos.disabled = l.cantidad <= 1;
        mas.disabled = l.cantidad >= CANTIDAD_MAX;
      }
      return li;
    }),
  );

  // Recuperar el foco en el stepper después de repintar
  if (focoClave && focoAccion) {
    const fila = lista.querySelector<HTMLElement>(`[data-clave="${CSS.escape(focoClave)}"]`);
    const btn = fila?.querySelector<HTMLButtonElement>(`[${focoAccion}]`);
    // Si el botón quedó deshabilitado (llegó a 1 o a 10), el foco pasa al otro del stepper
    (btn && !btn.disabled
      ? btn
      : fila?.querySelector<HTMLButtonElement>('[data-l-stepper] button:not(:disabled)')
    )?.focus();
  }

  // Total y mensaje
  drawer.querySelector('[data-cart-total]')!.textContent = formatPrecio(totalPrecio());
  const enviar = drawer.querySelector<HTMLAnchorElement>('[data-cart-enviar]')!;
  const disponibles = lineasDisponibles();
  if (disponibles.length) {
    enviar.href = whatsappUrl(drawer.dataset.wa!, mensajePedido(disponibles));
    enviar.removeAttribute('aria-disabled');
    enviar.removeAttribute('tabindex');
    enviar.classList.remove('pointer-events-none', 'opacity-50');
  } else {
    // Deshabilitado sin quitar el href (un <a> sin href no es rastreable ni enfocable de forma coherente)
    enviar.href = whatsappUrl(drawer.dataset.wa!);
    enviar.setAttribute('aria-disabled', 'true');
    enviar.tabIndex = -1;
    enviar.classList.add('pointer-events-none', 'opacity-50');
  }
}

function anunciar(texto: string) {
  const live = document.querySelector<HTMLElement>('[data-cart-live]');
  if (!live) return;
  live.textContent = '';
  // Pequeña espera para que el lector de pantalla note el cambio
  requestAnimationFrame(() => (live.textContent = texto));
}
