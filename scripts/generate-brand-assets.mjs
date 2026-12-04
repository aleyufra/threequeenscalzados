// Genera favicon, ícono de la app y la imagen Open Graph por defecto
// a partir de los SVG de marca. Uso: pnpm brand:assets
import { readFile, writeFile, copyFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const brand = new URL('../src/assets/brand/', import.meta.url);
const pub = new URL('../public/', import.meta.url);

const crown = new URL('crown-icon.svg', brand);
const logoLight = new URL('logo-light.svg', brand);

// favicon.svg: la corona tal cual (vectorial)
await copyFile(crown, new URL('favicon.svg', pub));

// favicon.ico: un PNG de 32px envuelto en un contenedor ICO
const png32 = await sharp(await readFile(crown), { density: 300 })
  .resize(32, 32, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
  .png()
  .toBuffer();
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0); // reservado
header.writeUInt16LE(1, 2); // tipo: ícono
header.writeUInt16LE(1, 4); // cantidad de imágenes
header.writeUInt8(32, 6); // ancho
header.writeUInt8(32, 7); // alto
header.writeUInt8(0, 8); // paleta
header.writeUInt8(0, 9); // reservado
header.writeUInt16LE(1, 10); // planos
header.writeUInt16LE(32, 12); // bits por pixel
header.writeUInt32LE(png32.length, 14);
header.writeUInt32LE(22, 18); // offset
await writeFile(new URL('favicon.ico', pub), Buffer.concat([header, png32]));

// apple-touch-icon.png: 180px, fondo blanco, corona centrada
const crown140 = await sharp(await readFile(crown), { density: 300 })
  .resize(140, 140, { fit: 'contain', background: '#FFFFFF' })
  .png()
  .toBuffer();
await sharp({ create: { width: 180, height: 180, channels: 3, background: '#FFFFFF' } })
  .composite([{ input: crown140, gravity: 'center' }])
  .png()
  .toFile(fileURLToPath(new URL('apple-touch-icon.png', pub)));

// og-default.png: 1200×630, fondo celeste-50, logo centrado
const logo = await sharp(await readFile(logoLight), { density: 300 })
  .resize({ height: 500, fit: 'inside' })
  .png()
  .toBuffer();
await sharp({ create: { width: 1200, height: 630, channels: 3, background: '#EEF9FE' } })
  .composite([{ input: logo, gravity: 'center' }])
  .png({ compressionLevel: 9 })
  .toFile(fileURLToPath(new URL('og-default.png', pub)));

console.log('Listo: favicon.svg, favicon.ico, apple-touch-icon.png, og-default.png');
