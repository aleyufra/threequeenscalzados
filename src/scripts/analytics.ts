// Google Analytics 4 con Consent Mode v2.
// - El estado por defecto (todo 'denied') lo declara un script inline en el <head> del layout.
// - gtag.js recién se descarga cuando la persona acepta, y solo si PUBLIC_GA_ID es un ID real.
// - Con <ClientRouter /> el page_view se manda a mano en cada navegación.
// - Eventos: view_item, add_to_cart, whatsapp_click (origen) y filter_catalog.

declare global {
  interface Window {
    dataLayer: unknown[];
    gtag: (...args: unknown[]) => void;
  }
}

const GA_ID = import.meta.env.PUBLIC_GA_ID ?? '';
const GA_VALIDO = /^G-[A-Z0-9]{6,}$/.test(GA_ID) && GA_ID !== 'G-XXXXXXXXXX';
const STORAGE_KEY = 'tq-consent';

export type Consentimiento = 'aceptado' | 'rechazado';

export function leerConsentimiento(): Consentimiento | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const data = raw ? (JSON.parse(raw) as { estado?: string }) : null;
    return data?.estado === 'aceptado' || data?.estado === 'rechazado' ? data.estado : null;
  } catch {
    return null;
  }
}

function guardarConsentimiento(estado: Consentimiento) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ estado, fecha: new Date().toISOString() }));
  } catch {
    // sin almacenamiento: la elección vale solo para esta visita
  }
}

let cargado = false;
let consentido = false;

// window.gtag lo define el script inline del <head> (empuja el objeto `arguments`,
// que es lo que gtag.js espera; un array común no funciona).
function gtag(...args: unknown[]) {
  window.gtag?.(...args);
}

function cargarGA() {
  if (cargado || !GA_VALIDO) return;
  cargado = true;
  const s = document.createElement('script');
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${GA_ID}`;
  document.head.append(s);
  gtag('js', new Date());
  gtag('config', GA_ID, { send_page_view: false, anonymize_ip: true });
}

export function aceptar() {
  guardarConsentimiento('aceptado');
  consentido = true;
  if (!GA_VALIDO) return;
  gtag('consent', 'update', { analytics_storage: 'granted' });
  cargarGA();
  // Registrar la página actual (incluido view_item si es un producto)
  registrarPagina();
}

export function rechazar() {
  guardarConsentimiento('rechazado');
  const antes = consentido;
  consentido = false;
  if (!GA_VALIDO) return;
  gtag('consent', 'update', { analytics_storage: 'denied' });
  if (antes) borrarCookiesGA();
}

/** Borra las cookies _ga / _ga_* si la persona revoca el consentimiento. */
function borrarCookiesGA() {
  const dominios = ['', location.hostname, `.${location.hostname.split('.').slice(-2).join('.')}`];
  for (const c of document.cookie.split(';')) {
    const nombre = c.split('=')[0]!.trim();
    if (!nombre.startsWith('_ga')) continue;
    for (const d of dominios) {
      document.cookie = `${nombre}=; Max-Age=0; path=/${d ? `; domain=${d}` : ''}`;
    }
  }
}

export function track(evento: string, params: Record<string, unknown> = {}) {
  if (!consentido || !GA_VALIDO) return;
  gtag('event', evento, params);
}

function pageView() {
  track('page_view', {
    page_location: location.href,
    page_path: location.pathname + location.search,
    page_title: document.title,
  });
}

function registrarPagina() {
  pageView();
  const prod = document.querySelector<HTMLElement>('[data-producto]');
  if (!prod) return;
  const precio = Number(prod.dataset.precio);
  track('view_item', {
    currency: 'ARS',
    value: precio,
    items: [
      {
        item_id: prod.dataset.id,
        item_name: prod.dataset.nombre,
        item_category: prod.dataset.categoria,
        price: precio,
      },
    ],
  });
}

let registrado = false;

export function initAnalytics() {
  if (registrado) return;
  registrado = true;

  if (leerConsentimiento() === 'aceptado') {
    consentido = true;
    if (GA_VALIDO) {
      gtag('consent', 'update', { analytics_storage: 'granted' });
      cargarGA();
    }
  }

  // page_view + view_item en cada página (la primera incluida)
  document.addEventListener('astro:page-load', registrarPagina);

  document.addEventListener('tq:add-to-cart', (e) => {
    const d = (e as CustomEvent).detail as {
      productId: string;
      nombre: string;
      categoria: string;
      color: string;
      talle: number;
      precioUnitario: number;
      cantidad: number;
    };
    track('add_to_cart', {
      currency: 'ARS',
      value: d.precioUnitario * d.cantidad,
      items: [
        {
          item_id: d.productId,
          item_name: d.nombre,
          item_category: d.categoria,
          item_variant: `${d.color} / ${d.talle}`,
          price: d.precioUnitario,
          quantity: d.cantidad,
        },
      ],
    });
  });

  // Clicks a WhatsApp: cualquier link con data-wa-origen
  document.addEventListener('click', (e) => {
    const link = (e.target as HTMLElement).closest<HTMLElement>('[data-wa-origen]');
    if (link) track('whatsapp_click', { origen: link.dataset.waOrigen });
  });

  // Filtros del catálogo (agrupados: un evento por pausa de 1 s)
  let timer: ReturnType<typeof setTimeout> | undefined;
  document.addEventListener('tq:filter', (e) => {
    const d = (e as CustomEvent).detail as Record<string, unknown>;
    clearTimeout(timer);
    timer = setTimeout(() => {
      const lista = (k: string) => ((d[k] as string[] | undefined) ?? []).join(',');
      track('filter_catalog', {
        categoria: d.categoria || 'todos',
        publico: lista('publico'),
        talle: lista('talle'),
        color: lista('color'),
        precio: lista('precio'),
        ofertas: d.ofertas ? 1 : 0,
        orden: d.orden,
        resultados: d.resultados,
      });
    }, 1000);
  });
}
