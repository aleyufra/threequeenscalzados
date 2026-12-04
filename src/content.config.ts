import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';
import { CATEGORIAS, PUBLICOS, TALLE_MAX, TALLE_MIN } from './lib/constants';

/**
 * Productos: una carpeta por producto con su index.md y sus fotos.
 *   src/content/productos/zapatilla-urbana-nube/index.md
 *   src/content/productos/zapatilla-urbana-nube/blanco-1.jpg
 * El slug sale del nombre de la carpeta. La descripción es el cuerpo Markdown.
 * Si falta el precio o hay un talle inválido, el build falla con un error claro.
 */
const productos = defineCollection({
  loader: glob({
    pattern: '*/index.md',
    base: './src/content/productos',
    generateId: ({ entry }) => entry.split('/')[0]!,
  }),
  schema: ({ image }) =>
    z.object({
      nombre: z.string().min(3, 'El nombre tiene que tener al menos 3 letras'),
      categoria: z.enum(CATEGORIAS),
      publico: z.array(z.enum(PUBLICOS)).min(1, 'Elegí al menos un público'),
      precio: z
        .number({ error: 'Falta el precio (solo números, sin puntos)' })
        .int('El precio va sin centavos')
        .positive('El precio tiene que ser mayor a 0'),
      descuento: z.number().int().min(0).max(90).default(0),
      talles: z
        .array(
          z
            .number()
            .int()
            .min(TALLE_MIN, `Los talles van del ${TALLE_MIN} al ${TALLE_MAX}`)
            .max(TALLE_MAX, `Los talles van del ${TALLE_MIN} al ${TALLE_MAX}`),
        )
        .min(1, 'Marcá al menos un talle'),
      colores: z
        .array(
          z.object({
            nombre: z.string().min(1),
            hex: z
              .string()
              .regex(/^#[0-9A-Fa-f]{6}$/, 'El color tiene que ser un hex como #1A2B3C'),
            fotos: z.array(image()).min(1, 'Cada color necesita al menos una foto').max(6),
          }),
        )
        .min(1, 'Cargá al menos un color'),
      material: z.string(),
      destacado: z.boolean().default(false),
      nuevo: z.boolean().default(false),
      fecha: z.coerce.date(),
      borrador: z.boolean().default(false),
    }),
});

/** sitio.json es un objeto plano (lo escribe el CMS): lo envolvemos como una sola entrada. */
const sitio = defineCollection({
  loader: file('./src/content/ajustes/sitio.json', {
    parser: (text) => ({ sitio: JSON.parse(text) }),
  }),
  schema: z.object({
    whatsapp: z.string().regex(/^\d{10,15}$/, 'WhatsApp: solo números, con 549 adelante'),
    whatsappVisible: z.string(),
    facebook: z.string(),
    instagram: z.string(),
    horario: z.string(),
    zona: z.string(),
    mapaQuery: z.string(),
  }),
});

const talles = defineCollection({
  loader: file('./src/content/ajustes/talles.json', {
    parser: (text) => ({ talles: JSON.parse(text) }),
  }),
  schema: z.object({
    tabla: z
      .array(
        z.object({
          talle: z.number().int().min(TALLE_MIN).max(TALLE_MAX),
          cm: z.number().positive(),
        }),
      )
      .min(1),
  }),
});

export const collections = { productos, sitio, talles };
