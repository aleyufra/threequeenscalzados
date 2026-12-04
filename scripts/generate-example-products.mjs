// Genera los 6 productos de ejemplo (carpetas "ejemplo-…") con fotos de Pexels.
// Uso: node scripts/generate-example-products.mjs
// Para borrarlos: eliminá las carpetas src/content/productos/ejemplo-*
//
// Fotos: Pexels (https://www.pexels.com/license/): uso comercial libre, sin atribución obligatoria.
// Se eligieron a mano fotos SIN logos ni nombres de marcas visibles. Cada foto se recorta a 4:5
// (1200×1500) centrando el producto. Los IDs están abajo para poder rastrear el origen.
import { mkdir, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = new URL('../src/content/productos/', import.meta.url);
const pexels = (id) =>
  `https://images.pexels.com/photos/${id}/pexels-photo-${id}.jpeg?auto=compress&cs=tinysrgb&w=2000`;

const PRODUCTOS = [
  {
    carpeta: 'ejemplo-zapatilla-urbana-cuero',
    nombre: 'Zapatilla Urbana Cuero',
    categoria: 'zapatillas',
    publico: ['mujer', 'hombre'],
    precio: 45000,
    descuento: 15,
    talles: [35, 36, 37, 38, 39, 40, 41, 42],
    colores: [
      ['Azul marino', '#1F2A44', [20755674]],
      ['Rojo', '#C8202B', [31688978]],
    ],
    material: 'Capellada de cuero sintético. Suela de goma cosida.',
    destacado: true,
    nuevo: true,
    fecha: '2026-11-28',
    descripcion:
      'Zapatilla baja de cuero con suela blanca cosida. Va con jean, jogging o pollera.\n\nModelo alternativo, no original.',
  },
  {
    carpeta: 'ejemplo-zapatilla-plataforma-chunky',
    nombre: 'Zapatilla Plataforma Chunky',
    categoria: 'zapatillas',
    publico: ['mujer', 'adolescente'],
    precio: 52000,
    descuento: 0,
    talles: [34, 35, 36, 37, 38, 39],
    colores: [['Blanco', '#F2F0EC', [{ id: 11324548, posicion: 'right' }]]],
    material: 'Capellada de malla y sintético. Plataforma de goma de 5 cm.',
    destacado: true,
    nuevo: false,
    fecha: '2026-11-20',
    descripcion:
      'Zapatilla de plataforma alta con detalles en contraste. Liviana para usar todo el día.\n\nModelo alternativo, no original.',
  },
  {
    carpeta: 'ejemplo-zapato-derby-clasico',
    nombre: 'Zapato Derby Clásico',
    categoria: 'zapatos',
    publico: ['hombre'],
    precio: 58000,
    descuento: 10,
    talles: [39, 40, 41, 42, 43, 44],
    colores: [
      ['Negro', '#16181D', [15557045]],
      ['Marrón', '#6B3F26', [28387105]],
    ],
    material: 'Cuero sintético con acabado liso. Suela de goma antideslizante.',
    destacado: false,
    nuevo: false,
    fecha: '2026-10-30',
    descripcion:
      'Zapato de vestir con cordones, para el trabajo o un evento. Horma cómoda para usar todo el día.\n\nModelo alternativo, no original.',
  },
  {
    carpeta: 'ejemplo-bota-cana-alta',
    nombre: 'Bota Caña Alta',
    categoria: 'botas',
    publico: ['mujer'],
    precio: 75000,
    descuento: 20,
    talles: [35, 36, 37, 38, 39, 40],
    colores: [
      ['Negro', '#121418', [27598915]],
      ['Crema', '#EDE6D8', [27141840, 27298281]],
    ],
    material: 'Cuero sintético con cierre lateral. Taco de 7 cm.',
    destacado: true,
    nuevo: false,
    fecha: '2026-11-10',
    descripcion:
      'Bota de caña alta con cierre lateral para ponértela fácil. Punta fina y taco alto.\n\nModelo alternativo, no original.',
  },
  {
    carpeta: 'ejemplo-borcego-plataforma',
    nombre: 'Borcego Plataforma',
    categoria: 'borcegos',
    publico: ['mujer', 'hombre', 'adolescente'],
    precio: 62000,
    descuento: 0,
    talles: [36, 37, 38, 39, 40, 41, 42, 43, 44, 45],
    colores: [
      ['Negro', '#15171C', [27637737, { id: 31129830, posicion: 'right' }]],
      ['Blanco y negro', '#E9E6DF', [27256441]],
    ],
    material: 'Cuero sintético. Suela de goma dentada con plataforma.',
    destacado: true,
    nuevo: true,
    fecha: '2026-11-25',
    descripcion:
      'Borcego de cordones con suela dentada y buen agarre. Va con todo y aguanta el uso diario.\n\nModelo alternativo, no original.',
  },
  {
    carpeta: 'ejemplo-sandalia-de-tiras',
    nombre: 'Sandalia de Tiras',
    categoria: 'sandalias',
    publico: ['mujer', 'adolescente'],
    precio: 22000,
    descuento: 0,
    talles: [35, 36, 37, 38, 39],
    colores: [
      ['Blanco', '#ECEAE4', [31129829]],
      ['Combinada', '#7A5A3A', [26925248]],
    ],
    material: 'Tiras sintéticas. Plantilla anatómica y suela de goma.',
    destacado: false,
    nuevo: true,
    fecha: '2026-11-30',
    descripcion:
      'Sandalia de tiras, fresca y liviana para el verano.\n\nModelo alternativo, no original.',
  },
];

const slugify = (s) =>
  s
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

// Borra las carpetas de ejemplo anteriores
const { readdir } = await import('node:fs/promises');
for (const d of await readdir(root)) {
  if (d.startsWith('ejemplo-')) await rm(new URL(`${d}/`, root), { recursive: true, force: true });
}

for (const p of PRODUCTOS) {
  const dir = new URL(`${p.carpeta}/`, root);
  await mkdir(dir, { recursive: true });

  const colores = [];
  for (const [nombre, hex, ids] of p.colores) {
    const fotos = [];
    for (const [i, foto] of ids.entries()) {
      // foto: un ID, o { id, posicion } para elegir qué parte conservar al recortar a 4:5
      // (por defecto, sharp busca la zona con más interés visual)
      const { id, posicion = sharp.strategy.attention } =
        typeof foto === 'number' ? { id: foto } : foto;
      const res = await fetch(pexels(id));
      if (!res.ok) throw new Error(`No pude bajar la foto ${id} de Pexels (${res.status})`);
      const archivo = `${slugify(nombre)}-${i + 1}.jpg`;
      const img = sharp(Buffer.from(await res.arrayBuffer())).resize(1200, 1500, {
        fit: 'cover',
        position: posicion,
      });
      await img.jpeg({ quality: 84, mozjpeg: true }).toFile(fileURLToPath(new URL(archivo, dir)));
      fotos.push(archivo);
    }
    colores.push({ nombre, hex, fotos });
  }

  const yamlColores = colores
    .map(
      (c) =>
        `  - nombre: ${c.nombre}\n    hex: '${c.hex}'\n    fotos:\n${c.fotos.map((f) => `      - ${f}`).join('\n')}`,
    )
    .join('\n');

  const md = `---
nombre: ${p.nombre}
categoria: ${p.categoria}
publico: [${p.publico.join(', ')}]
precio: ${p.precio}
descuento: ${p.descuento}
talles: [${p.talles.join(', ')}]
colores:
${yamlColores}
material: ${p.material}
destacado: ${p.destacado}
nuevo: ${p.nuevo}
fecha: ${p.fecha}
borrador: false
---

${p.descripcion}
`;
  await writeFile(new URL('index.md', dir), md);
  console.log('✓', p.carpeta);
}
