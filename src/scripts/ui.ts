// Interacciones globales: diálogos (guía de talles, menú mobile) y header.
// Se registra una sola vez; usa delegación en `document` para sobrevivir a las
// navegaciones de <ClientRouter /> (el contenido del body se reemplaza).

/** Abre un <dialog> modal. Al cerrarse, el navegador devuelve el foco al disparador. */
export function openDialog(id: string): HTMLDialogElement | null {
  const dialog = document.getElementById(id);
  if (!(dialog instanceof HTMLDialogElement)) return null;
  if (!dialog.open) dialog.showModal();
  return dialog;
}

function closeDialog(dialog: HTMLDialogElement) {
  if (dialog.open) dialog.close();
}

let registered = false;

export function initUI() {
  if (registered) return;
  registered = true;

  document.addEventListener('click', (event) => {
    const target = event.target as HTMLElement | null;
    if (!target) return;

    // Abrir un diálogo: <button data-open-dialog="guia-talles">
    const opener = target.closest<HTMLElement>('[data-open-dialog]');
    if (opener) {
      event.preventDefault();
      const otro = opener.closest('dialog');
      // Si se abre desde el menú mobile, primero cerramos el menú
      if (otro instanceof HTMLDialogElement && otro.id !== opener.dataset.openDialog) {
        closeDialog(otro);
      }
      openDialog(opener.dataset.openDialog!);
      return;
    }

    // Cerrar: <button data-close-dialog>
    const closer = target.closest<HTMLElement>('[data-close-dialog]');
    if (closer) {
      const dialog = closer.closest('dialog');
      if (dialog) closeDialog(dialog);
      return;
    }

    // Tocar el fondo (el propio <dialog>, fuera del contenido) cierra
    if (target instanceof HTMLDialogElement && target.open) {
      const rect = target.getBoundingClientRect();
      const { clientX: x, clientY: y } = event;
      const fuera = x < rect.left || x > rect.right || y < rect.top || y > rect.bottom;
      if (fuera || target.dataset.backdropClose !== undefined) closeDialog(target);
      return;
    }

    // Links dentro del menú mobile: cerrar el menú al navegar
    const link = target.closest<HTMLAnchorElement>('dialog[data-close-on-link] a[href]');
    if (link) {
      const dialog = link.closest('dialog');
      if (dialog) closeDialog(dialog);
    }
  });

  document.addEventListener('astro:before-swap', () => {
    document.querySelectorAll<HTMLDialogElement>('dialog[open]').forEach((d) => d.close());
  });

  // Por si el módulo se ejecuta después del primer astro:page-load
  initHeader();
  document.addEventListener('astro:page-load', initHeader);
}

let onScroll: (() => void) | null = null;

/** Borde inferior del header al hacer scroll; transparente mientras está sobre el hero. */
function initHeader() {
  const header = document.querySelector<HTMLElement>('[data-site-header]');
  if (!header) return;
  if (onScroll) window.removeEventListener('scroll', onScroll);
  let ticking = false;
  onScroll = () => {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      header.toggleAttribute('data-scrolled', window.scrollY > 4);
      const hero = document.querySelector<HTMLElement>('[data-hero]');
      header.toggleAttribute(
        'data-transparent',
        !!hero && hero.getBoundingClientRect().bottom > header.offsetHeight,
      );
      ticking = false;
    });
  };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();
}
