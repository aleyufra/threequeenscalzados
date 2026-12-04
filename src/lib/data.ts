import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { CATEGORIAS, CATEGORIA_LABEL, PUBLICO_LABEL, type Categoria } from './constants';
import { precioFinal } from './price';
import { slugify } from './text';

export type Producto = CollectionEntry<'productos'>;

/** Productos publicados (sin borradores), de más nuevo a más viejo. */
export async function getProductos(): Promise<Producto[]> {
  const todos = await getCollection('productos', ({ data }) => !data.borrador);
  return todos.sort((a, b) => b.data.fecha.getTime() - a.data.fecha.getTime());
}

/** Destacados (hasta `limite`), de más nuevo a más viejo. */
export async function getDestacados(limite = 10): Promise<Producto[]> {
  return (await getProductos()).filter((p) => p.data.destacado).slice(0, limite);
}

/** Cantidad de productos por categoría. */
export function contarPorCategoria(productos: Producto[]): Record<Categoria, number> {
  const conteo = Object.fromEntries(CATEGORIAS.map((c) => [c, 0])) as Record<Categoria, number>;
  for (const p of productos) conteo[p.data.categoria]++;
  return conteo;
}

export async function getSitio() {
  const entry = await getEntry('sitio', 'sitio');
  if (!entry) throw new Error('Falta src/content/ajustes/sitio.json');
  return entry.data;
}

export async function getTablaTalles() {
  const entry = await getEntry('talles', 'talles');
  if (!entry) throw new Error('Falta src/content/ajustes/talles.json');
  return [...entry.data.tabla].sort((a, b) => a.talle - b.talle);
}

const listaES = new Intl.ListFormat('es', { style: 'long', type: 'conjunction' });

/** Datos derivados que usan las cards, el detalle y los filtros. */
export function resumenProducto(p: Producto) {
  const { data } = p;
  return {
    slug: p.id,
    url: `/catalogo/${p.id}`,
    precioFinal: precioFinal(data.precio, data.descuento),
    categoriaLabel: CATEGORIA_LABEL[data.categoria],
    // "Mujer, Hombre y Adolescente"
    publicoLabel: listaES.format(data.publico.map((x) => PUBLICO_LABEL[x])),
    colores: data.colores.map((c) => ({ ...c, slug: slugify(c.nombre) })),
  };
}

/** Colores que existen en los productos (sin repetir, por slug), para el filtro. */
export function coloresDisponibles(productos: Producto[]) {
  const mapa = new Map<string, { slug: string; nombre: string; hex: string }>();
  for (const p of productos) {
    for (const c of p.data.colores) {
      const slug = slugify(c.nombre);
      if (!mapa.has(slug)) mapa.set(slug, { slug, nombre: c.nombre, hex: c.hex });
    }
  }
  return [...mapa.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

export { whatsappUrl } from './whatsapp';
