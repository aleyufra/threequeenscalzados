// Mapa "imagen procesada → archivo en disco" para las fotos de productos.
// Lo usa el endpoint de imágenes Open Graph, que necesita leer el archivo original con sharp.
import type { ImageMetadata } from 'astro';
import path from 'node:path';

const fotos = import.meta.glob<{ default: ImageMetadata }>(
  '/src/content/productos/*/*.{jpg,jpeg,png,webp,avif,JPG,JPEG,PNG,WEBP}',
  { eager: true },
);

const porSrc = new Map<string, string>();
for (const [ruta, mod] of Object.entries(fotos)) {
  porSrc.set(mod.default.src, ruta);
}

/** Ruta absoluta en disco de una foto de producto, o null si no se encuentra. */
export function rutaDeFoto(img: ImageMetadata): string | null {
  const ruta = porSrc.get(img.src);
  if (!ruta) return null;
  // El build corre desde la raíz del proyecto (import.meta.url apunta al código empaquetado)
  return path.join(process.cwd(), ruta);
}
