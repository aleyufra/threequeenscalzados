// Filtrado del catálogo del lado del cliente, sobre las cards ya renderizadas.
// - OR dentro de cada grupo, AND entre grupos.
// - Estado reflejado en la URL con history.replaceState (links filtrados compartibles).
// - Las cards se ocultan/muestran y se reordenan moviendo los nodos existentes (no se rearman).
// - Transición FLIP corta al reordenar; nada con prefers-reduced-motion.

type Grupo = 'publico' | 'talle' | 'color' | 'precio';
const GRUPOS: Grupo[] = ['publico', 'talle', 'color', 'precio'];
const ORDENES = ['novedades', 'precio-asc', 'precio-desc', 'descuento'] as const;
type Orden = (typeof ORDENES)[number];

interface Estado {
  categoria: string;
  publico: string[];
  talle: string[];
  color: string[];
  precio: string[];
  ofertas: boolean;
  orden: Orden;
}

const estadoVacio = (): Estado => ({
  categoria: '',
  publico: [],
  talle: [],
  color: [],
  precio: [],
  ofertas: false,
  orden: 'novedades',
});

interface CardData {
  el: HTMLElement;
  categoria: string;
  publico: string[];
  talles: string[];
  colores: string[];
  rango: string;
  precio: number;
  descuento: number;
  fecha: number;
  indice: number;
}

/** Cuántas cards se muestran por tanda; "Ver más" suma otra tanda. */
const POR_TANDA = 24;

let controller: AbortController | null = null;

export function initCatalogo() {
  controller?.abort();
  const rootEl = document.querySelector<HTMLElement>('[data-catalogo]');
  if (!rootEl) return;
  const root: HTMLElement = rootEl;
  controller = new AbortController();
  const { signal } = controller;
  document.addEventListener('astro:before-swap', () => controller?.abort(), { once: true, signal });

  const grid = root.querySelector<HTMLElement>('[data-grid]')!;
  const cards: CardData[] = [...grid.querySelectorAll<HTMLElement>('.product-card')].map(
    (el, indice) => ({
      el,
      categoria: el.dataset.categoria ?? '',
      publico: (el.dataset.publico ?? '').split(' '),
      talles: (el.dataset.talles ?? '').split(' '),
      colores: (el.dataset.colores ?? '').split(' '),
      rango: el.dataset.rango ?? '',
      precio: Number(el.dataset.precio),
      descuento: Number(el.dataset.descuento),
      fecha: Number(el.dataset.fecha),
      indice,
    }),
  );

  // Controles (la barra lateral y el panel mobile tienen copias de cada uno)
  const controles = () =>
    document.querySelectorAll<HTMLInputElement | HTMLButtonElement>('[data-f]');
  const tabs = root.querySelectorAll<HTMLAnchorElement>('[data-tab]');
  const orden = root.querySelector<HTMLSelectElement>('[data-orden]')!;
  const resultados = root.querySelector<HTMLElement>('[data-resultados]')!;
  const chips = root.querySelector<HTMLElement>('[data-chips]')!;
  const vacio = root.querySelector<HTMLElement>('[data-vacio]')!;
  const verModelos = document.querySelector<HTMLElement>('[data-ver-modelos]');
  const filtrosCount = root.querySelector<HTMLElement>('[data-filtros-count]');
  const mas = root.querySelector<HTMLElement>('[data-mas]');
  const masInfo = root.querySelector<HTMLElement>('[data-mas-info]');

  // Etiquetas legibles para los chips ("talle:38" → "Talle 38")
  const etiquetas = new Map<string, string>();
  controles().forEach((c) =>
    etiquetas.set(`${c.dataset.f}:${c.value}`, c.dataset.label ?? c.value),
  );

  // Valores válidos por grupo (para ignorar params inventados en la URL)
  const validos = (grupo: string) =>
    new Set([...controles()].filter((c) => c.dataset.f === grupo).map((c) => c.value));
  const categoriasValidas = new Set([...tabs].map((t) => t.dataset.tab ?? ''));

  let estado = leerURL();
  // Tope de cards visibles; se reinicia al cambiar filtros u orden y crece con "Ver más"
  let limite = POR_TANDA;
  // url: true normaliza la dirección (descarta params inválidos) sin crear historial
  aplicar({ animar: false, url: true });

  // --- Eventos ---
  document.addEventListener(
    'change',
    (e) => {
      const input = e.target as HTMLInputElement;
      if (!input.matches?.('input[data-f]')) return;
      const grupo = input.dataset.f!;
      if (grupo === 'ofertas') estado.ofertas = input.checked;
      else toggle(grupo as Grupo, input.value, input.checked);
      aplicar();
    },
    { signal },
  );

  document.addEventListener(
    'click',
    (e) => {
      const target = e.target as HTMLElement;

      const talle = target.closest<HTMLButtonElement>('button[data-f="talle"]');
      if (talle) {
        toggle('talle', talle.value, talle.getAttribute('aria-pressed') !== 'true');
        aplicar();
        return;
      }

      const tab = target.closest<HTMLAnchorElement>('[data-tab]');
      if (tab && root.contains(tab)) {
        e.preventDefault();
        estado.categoria = tab.dataset.tab ?? '';
        aplicar();
        return;
      }

      const chip = target.closest<HTMLButtonElement>('[data-chip]');
      if (chip) {
        const [grupo, valor] = chip.dataset.chip!.split(':') as [string, string];
        if (grupo === 'ofertas') estado.ofertas = false;
        else toggle(grupo as Grupo, valor, false);
        aplicar();
        // Mantener el foco en un lugar razonable después de quitar el chip
        (chips.querySelector<HTMLButtonElement>('[data-chip]') ?? resultados).focus?.();
        return;
      }

      if (target.closest('[data-limpiar]')) {
        estado = { ...estadoVacio(), categoria: estado.categoria, orden: estado.orden };
        aplicar();
        return;
      }

      if (target.closest('[data-ver-mas]')) {
        const primeraNueva = ordenadasCoincidentes()[limite];
        limite += POR_TANDA;
        aplicar({ reiniciar: false, url: false });
        primeraNueva?.el.querySelector<HTMLElement>('a')?.focus({ preventScroll: true });
        return;
      }

      const toggleFiltros = target.closest<HTMLButtonElement>('[data-toggle-filtros]');
      if (toggleFiltros) {
        const sidebar = root.querySelector<HTMLElement>('[data-sidebar]')!;
        const layout = root.querySelector<HTMLElement>('[data-catalogo-layout]')!;
        const abierto = toggleFiltros.getAttribute('aria-expanded') === 'true';
        toggleFiltros.setAttribute('aria-expanded', String(!abierto));
        toggleFiltros.querySelector('[data-toggle-label]')!.textContent = abierto
          ? 'Mostrar filtros'
          : 'Ocultar filtros';
        sidebar.classList.toggle('lg:block', !abierto);
        layout.classList.toggle('lg:grid-cols-[240px_minmax(0,1fr)]', !abierto);
      }
    },
    // Captura: corre antes que el listener de <ClientRouter /> (que navegaría con las pestañas)
    { signal, capture: true },
  );

  orden.addEventListener(
    'change',
    () => {
      estado.orden = (ORDENES as readonly string[]).includes(orden.value)
        ? (orden.value as Orden)
        : 'novedades';
      aplicar();
    },
    { signal },
  );

  // --- Lógica ---
  function toggle(grupo: Grupo, valor: string, activo: boolean) {
    const set = new Set(estado[grupo]);
    if (activo) set.add(valor);
    else set.delete(valor);
    estado[grupo] = [...set];
  }

  function coincide(c: CardData): boolean {
    if (estado.categoria && c.categoria !== estado.categoria) return false;
    if (estado.publico.length && !estado.publico.some((p) => c.publico.includes(p))) return false;
    if (estado.talle.length && !estado.talle.some((t) => c.talles.includes(t))) return false;
    if (estado.color.length && !estado.color.some((x) => c.colores.includes(x))) return false;
    if (estado.precio.length && !estado.precio.includes(c.rango)) return false;
    if (estado.ofertas && c.descuento <= 0) return false;
    return true;
  }

  function comparar(a: CardData, b: CardData): number {
    switch (estado.orden) {
      case 'precio-asc':
        return a.precio - b.precio || a.indice - b.indice;
      case 'precio-desc':
        return b.precio - a.precio || a.indice - b.indice;
      case 'descuento':
        return b.descuento - a.descuento || a.indice - b.indice;
      default:
        return a.indice - b.indice; // ya vienen ordenadas por fecha
    }
  }

  function ordenadasCoincidentes(): CardData[] {
    return [...cards].sort(comparar).filter(coincide);
  }

  function aplicar({ animar = true, url = true, reiniciar = true } = {}) {
    if (reiniciar) limite = POR_TANDA;
    const reducir = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const conAnimacion = animar && !reducir;

    // FLIP — First: posiciones antes del cambio
    const antes = new Map<HTMLElement, DOMRect>();
    if (conAnimacion) {
      for (const c of cards) if (!c.el.hidden) antes.set(c.el, c.el.getBoundingClientRect());
    }

    // Cambios: ocultar/mostrar y reordenar moviendo los nodos existentes
    const ordenadas = [...cards].sort(comparar);
    let coinciden = 0;
    let visibles = 0;
    for (const c of ordenadas) {
      const ok = coincide(c);
      if (ok) coinciden++;
      const mostrar = ok && coinciden <= limite;
      c.el.hidden = !mostrar;
      if (mostrar) visibles++;
      grid.appendChild(c.el);
    }

    // FLIP — Last, Invert, Play
    if (conAnimacion) {
      for (const c of ordenadas) {
        if (c.el.hidden) continue;
        const previo = antes.get(c.el);
        const ahora = c.el.getBoundingClientRect();
        if (previo) {
          const dx = previo.left - ahora.left;
          const dy = previo.top - ahora.top;
          if (dx || dy) {
            c.el.animate([{ transform: `translate(${dx}px, ${dy}px)` }, { transform: 'none' }], {
              duration: 240,
              easing: 'cubic-bezier(0.23, 1, 0.32, 1)',
            });
          }
        } else {
          c.el.animate(
            [
              { opacity: 0, transform: 'scale(0.97)' },
              { opacity: 1, transform: 'none' },
            ],
            { duration: 200, easing: 'cubic-bezier(0.23, 1, 0.32, 1)' },
          );
        }
      }
    }

    sincronizarUI(coinciden, visibles);
    if (url) escribirURL();
    if (animar) {
      document.dispatchEvent(
        new CustomEvent('tq:filter', { detail: { ...estado, resultados: coinciden } }),
      );
    }
  }

  function sincronizarUI(total: number, mostradas: number) {
    controles().forEach((c) => {
      const grupo = c.dataset.f!;
      const activo =
        grupo === 'ofertas' ? estado.ofertas : (estado[grupo as Grupo] ?? []).includes(c.value);
      if (c instanceof HTMLInputElement) c.checked = activo;
      else c.setAttribute('aria-pressed', String(activo));
    });

    tabs.forEach((t) => {
      if ((t.dataset.tab ?? '') === estado.categoria) t.setAttribute('aria-current', 'page');
      else t.removeAttribute('aria-current');
    });
    // Llevar la pestaña activa a la vista en mobile
    root
      .querySelector<HTMLElement>('[data-tab][aria-current]')
      ?.scrollIntoView({ block: 'nearest', inline: 'nearest' });

    orden.value = estado.orden;

    const textoModelos = `${total} ${total === 1 ? 'modelo' : 'modelos'}`;
    resultados.textContent = textoModelos;
    if (verModelos) verModelos.textContent = total ? `Ver ${textoModelos}` : 'Sin resultados';
    vacio.hidden = total > 0;
    vacio.classList.toggle('hidden', total > 0);
    grid.hidden = total === 0;

    // "Ver más": solo si quedan modelos sin mostrar
    if (mas) mas.hidden = mostradas >= total;
    if (masInfo) masInfo.textContent = `Mostrando ${mostradas} de ${total}`;

    // Chips de filtros activos
    const activos: string[] = [];
    for (const g of GRUPOS) for (const v of estado[g]) activos.push(`${g}:${v}`);
    if (estado.ofertas) activos.push('ofertas:1');
    chips.replaceChildren(
      ...activos.map((clave) => {
        const li = document.createElement('li');
        const btn = document.createElement('button');
        const label = etiquetas.get(clave) ?? clave;
        btn.type = 'button';
        btn.dataset.chip = clave;
        btn.className =
          'inline-flex min-h-8 items-center gap-1.5 rounded-xs border border-line bg-white pl-2.5 pr-2 text-[13px] text-ink transition-colors duration-150 hover:border-ink';
        btn.setAttribute('aria-label', `Quitar filtro: ${label}`);
        btn.innerHTML = `<span class="tabular"></span><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12"/></svg>`;
        btn.firstElementChild!.textContent = label;
        li.append(btn);
        return li;
      }),
    );
    if (filtrosCount) filtrosCount.textContent = activos.length ? ` (${activos.length})` : '';
  }

  function leerURL(): Estado {
    const p = new URLSearchParams(location.search);
    const lista = (clave: Grupo) => {
      const ok = validos(clave);
      return (p.get(clave) ?? '')
        .split(',')
        .map((v) => v.trim())
        .filter((v) => ok.has(v));
    };
    const categoria = p.get('categoria') ?? '';
    const ordenParam = p.get('orden') ?? '';
    return {
      categoria: categoriasValidas.has(categoria) ? categoria : '',
      publico: lista('publico'),
      talle: lista('talle'),
      color: lista('color'),
      precio: lista('precio'),
      ofertas: p.get('ofertas') === '1',
      orden: (ORDENES as readonly string[]).includes(ordenParam)
        ? (ordenParam as Orden)
        : 'novedades',
    };
  }

  function escribirURL() {
    const p = new URLSearchParams();
    if (estado.categoria) p.set('categoria', estado.categoria);
    for (const g of GRUPOS) if (estado[g].length) p.set(g, estado[g].join(','));
    if (estado.ofertas) p.set('ofertas', '1');
    if (estado.orden !== 'novedades') p.set('orden', estado.orden);
    const qs = p.toString().replace(/%2C/g, ',');
    const url = `${location.pathname}${qs ? `?${qs}` : ''}`;
    // Conservar history.state: lo usa <ClientRouter /> para las navegaciones
    history.replaceState(history.state, '', url);
  }
}
