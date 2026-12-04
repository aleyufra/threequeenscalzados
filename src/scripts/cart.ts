// Store del carrito. Singleton del módulo: sobrevive a las navegaciones de <ClientRouter />.
// - Persistencia en localStorage ('tq-cart-v1'); si falla, funciona en memoria.
// - Clave única por línea: productId + color + talle. Cantidad de 1 a 10.
// - Validación contra /productos.json: actualiza precios y marca lo que ya no existe.
// - Avisa los cambios con el evento 'tq:cart-change' en document.

export interface LineaCarrito {
  productId: string;
  slug: string;
  nombre: string;
  categoria: string;
  color: string;
  talle: number;
  cantidad: number;
  precioUnitario: number;
  imagen: string;
  /** true si el producto, el color o el talle ya no están publicados */
  noDisponible?: boolean;
}

export interface CartChangeDetail {
  lineas: LineaCarrito[];
  /** Clave de la línea recién agregada (para destacarla) */
  agregada?: string;
  motivo: 'carga' | 'agregar' | 'cantidad' | 'quitar' | 'validar' | 'sync';
}

interface ProductoMin {
  id: string;
  nombre: string;
  precio: number;
  talles: number[];
  colores: string[];
}

const STORAGE_KEY = 'tq-cart-v1';
export const CANTIDAD_MAX = 10;

export const claveDe = (l: Pick<LineaCarrito, 'productId' | 'color' | 'talle'>) =>
  `${l.productId}|${l.color}|${l.talle}`;

let lineas: LineaCarrito[] = leer();
let validado = false;

function leer(): LineaCarrito[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const data = raw ? (JSON.parse(raw) as unknown) : [];
    return Array.isArray(data) ? data.filter(esLinea) : [];
  } catch {
    return [];
  }
}

function esLinea(x: unknown): x is LineaCarrito {
  const l = x as LineaCarrito;
  return (
    !!l &&
    typeof l.productId === 'string' &&
    typeof l.nombre === 'string' &&
    typeof l.color === 'string' &&
    typeof l.talle === 'number' &&
    typeof l.cantidad === 'number' &&
    typeof l.precioUnitario === 'number'
  );
}

function guardar() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(lineas));
  } catch {
    // Modo privado o almacenamiento lleno: el carrito sigue funcionando en memoria.
  }
}

function emitir(motivo: CartChangeDetail['motivo'], agregada?: string) {
  document.dispatchEvent(
    new CustomEvent<CartChangeDetail>('tq:cart-change', {
      detail: { lineas: getLineas(), agregada, motivo },
    }),
  );
}

const clamp = (n: number) => Math.min(CANTIDAD_MAX, Math.max(1, Math.round(n) || 1));

export function getLineas(): LineaCarrito[] {
  return lineas.map((l) => ({ ...l }));
}

export function lineasDisponibles(): LineaCarrito[] {
  return getLineas().filter((l) => !l.noDisponible);
}

/** Cantidad total de pares (solo líneas disponibles). */
export function totalPares(): number {
  return lineasDisponibles().reduce((s, l) => s + l.cantidad, 0);
}

export function totalPrecio(): number {
  return lineasDisponibles().reduce((s, l) => s + l.cantidad * l.precioUnitario, 0);
}

export function agregar(item: Omit<LineaCarrito, 'noDisponible'>) {
  const clave = claveDe(item);
  const existente = lineas.find((l) => claveDe(l) === clave);
  if (existente) {
    existente.cantidad = clamp(existente.cantidad + item.cantidad);
    existente.precioUnitario = item.precioUnitario;
    existente.imagen = item.imagen || existente.imagen;
    existente.noDisponible = false;
  } else {
    lineas.push({ ...item, cantidad: clamp(item.cantidad) });
  }
  guardar();
  emitir('agregar', clave);
}

export function setCantidad(clave: string, cantidad: number) {
  const linea = lineas.find((l) => claveDe(l) === clave);
  if (!linea) return;
  linea.cantidad = clamp(cantidad);
  guardar();
  emitir('cantidad');
}

export function quitar(clave: string) {
  lineas = lineas.filter((l) => claveDe(l) !== clave);
  guardar();
  emitir('quitar');
}

/**
 * Valida el carrito contra /productos.json una vez por carga del sitio.
 * Si la red falla, el carrito queda como estaba (no se marca nada como no disponible).
 */
export async function validar() {
  if (validado || lineas.length === 0) return;
  validado = true;
  try {
    const res = await fetch('/productos.json', { cache: 'no-cache' });
    if (!res.ok) throw new Error(String(res.status));
    const productos = (await res.json()) as ProductoMin[];
    const porId = new Map(productos.map((p) => [p.id, p]));
    let cambios = false;
    for (const l of lineas) {
      const p = porId.get(l.productId);
      const disponible = !!p && p.colores.includes(l.color) && p.talles.includes(l.talle);
      if ((l.noDisponible ?? false) !== !disponible) {
        l.noDisponible = !disponible;
        cambios = true;
      }
      if (p && p.precio !== l.precioUnitario) {
        l.precioUnitario = p.precio;
        cambios = true;
      }
      if (p && p.nombre !== l.nombre) {
        l.nombre = p.nombre;
        cambios = true;
      }
    }
    if (cambios) {
      guardar();
      emitir('validar');
    }
  } catch {
    validado = false; // se reintenta en la próxima navegación
  }
}

// Sincronizar entre pestañas
if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key !== STORAGE_KEY) return;
    lineas = leer();
    emitir('sync');
  });
}
