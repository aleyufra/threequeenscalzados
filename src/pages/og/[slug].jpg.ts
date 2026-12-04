import type { APIRoute, GetStaticPaths } from 'astro';
import sharp from 'sharp';
import { getProductos, type Producto } from '../../lib/data';
import { rutaDeFoto } from '../../lib/images';

/**
 * Imagen Open Graph de cada producto (1200×630): la primera foto centrada sobre surface.
 * Es lo que se ve al compartir el link del producto en un grupo de Facebook o por WhatsApp.
 */
export const getStaticPaths = (async () => {
  const productos = await getProductos();
  return productos.map((producto) => ({ params: { slug: producto.id }, props: { producto } }));
}) satisfies GetStaticPaths;

export const GET: APIRoute<{ producto: Producto }> = async ({ props }) => {
  const foto = props.producto.data.colores[0]!.fotos[0]!;
  const ruta = rutaDeFoto(foto);
  if (!ruta) throw new Error(`No encontré el archivo de la foto de ${props.producto.id}`);

  const producto = await sharp(ruta)
    .resize({ width: 1100, height: 600, fit: 'contain', background: '#F5F6F8' })
    .toBuffer();

  const jpg = await sharp({
    create: { width: 1200, height: 630, channels: 3, background: '#F5F6F8' },
  })
    .composite([{ input: producto, gravity: 'center' }])
    .jpeg({ quality: 82, mozjpeg: true })
    .toBuffer();

  return new Response(new Uint8Array(jpg), { headers: { 'Content-Type': 'image/jpeg' } });
};
