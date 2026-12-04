import type { APIRoute } from 'astro';
import { getProductos } from '../lib/data';
import { precioFinal } from '../lib/price';

/**
 * Datos mínimos de los productos publicados. El carrito los usa para validar
 * lo guardado en localStorage (precio actual, colores y talles que siguen existiendo).
 */
export interface ProductoMin {
  id: string;
  nombre: string;
  precio: number;
  talles: number[];
  colores: string[];
}

export const GET: APIRoute = async () => {
  const productos = await getProductos();
  const datos: ProductoMin[] = productos.map((p) => ({
    id: p.id,
    nombre: p.data.nombre,
    precio: precioFinal(p.data.precio, p.data.descuento),
    talles: p.data.talles,
    colores: p.data.colores.map((c) => c.nombre),
  }));
  return new Response(JSON.stringify(datos), {
    headers: { 'Content-Type': 'application/json; charset=utf-8' },
  });
};
