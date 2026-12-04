// Única fuente de verdad para precios: la usan las cards, el detalle, el carrito,
// los filtros, /productos.json y el JSON-LD. Funciona en el build y en el navegador.

/** Precio final con descuento, redondeado a la centena más cercana. */
export function precioFinal(precio: number, descuento = 0): number {
  if (!descuento) return precio;
  // Aritmética entera para evitar errores de coma flotante (45.000 × 0,85 = 38.250 → 38.300)
  return Math.round((precio * (100 - descuento)) / 10_000) * 100;
}

/** Cuánto se ahorra con el descuento. */
export function ahorro(precio: number, descuento = 0): number {
  return precio - precioFinal(precio, descuento);
}

const formatter = new Intl.NumberFormat('es-AR', {
  style: 'currency',
  currency: 'ARS',
  maximumFractionDigits: 0,
  minimumFractionDigits: 0,
});

/** "$45.000" (sin el espacio que agrega Intl entre el signo y el número). */
export function formatPrecio(valor: number): string {
  return formatter.format(valor).replace(/\s/g, '');
}

export interface RangoPrecio {
  id: string;
  label: string;
  /** Mínimo exclusivo (salvo el primero, que arranca en 0 inclusive) */
  min: number;
  /** Máximo inclusivo */
  max: number;
}

/** Rangos del filtro de precio, calculados sobre el precio final. */
export const RANGOS_PRECIO: readonly RangoPrecio[] = [
  { id: 'hasta-25', label: 'Hasta $25.000', min: 0, max: 25_000 },
  { id: '25-40', label: '$25.000 a $40.000', min: 25_000, max: 40_000 },
  { id: '40-55', label: '$40.000 a $55.000', min: 40_000, max: 55_000 },
  { id: 'mas-55', label: 'Más de $55.000', min: 55_000, max: Number.POSITIVE_INFINITY },
];

/** Id del rango al que pertenece un precio final. */
export function rangoDePrecio(valor: number): string {
  const rango = RANGOS_PRECIO.find((r, i) =>
    i === 0 ? valor <= r.max : valor > r.min && valor <= r.max,
  );
  return (rango ?? RANGOS_PRECIO[RANGOS_PRECIO.length - 1]!).id;
}
