// Mensajes de WhatsApp (consulta de un producto y pedido del carrito).
// Funciona en el build y en el navegador. El número sale de los ajustes del CMS.
import { formatPrecio } from './price';

export function whatsappUrl(numero: string, mensaje?: string): string {
  const base = `https://wa.me/${numero}`;
  return mensaje ? `${base}?text=${encodeURIComponent(mensaje)}` : base;
}

export interface Consulta {
  nombre: string;
  precio: number;
  color: string;
  talle?: string | number | null;
  url: string;
}

/** Sección 9.4 del brief. */
export function mensajeConsulta({ nombre, precio, color, talle, url }: Consulta): string {
  return [
    `¡Hola! Vi en la web el modelo «${nombre}» (${formatPrecio(precio)}).`,
    `Color: ${color} · Talle: ${talle ? talle : 'lo quiero consultar'}`,
    '¿Está disponible?',
    url,
  ].join('\n');
}

export interface LineaPedido {
  nombre: string;
  color: string;
  talle: number | string;
  cantidad: number;
  precioUnitario: number;
}

/** Sección 9.3 del brief. */
export function mensajePedido(lineas: LineaPedido[]): string {
  const bloques = lineas.map((l, i) => {
    const subtotal = l.precioUnitario * l.cantidad;
    const precio =
      l.cantidad > 1
        ? `${formatPrecio(l.precioUnitario)} c/u → ${formatPrecio(subtotal)}`
        : formatPrecio(subtotal);
    return [
      `${i + 1}. ${l.nombre}`,
      `   Color: ${l.color} · Talle: ${l.talle} · Cantidad: ${l.cantidad}`,
      `   ${precio}`,
    ].join('\n');
  });
  const total = lineas.reduce((s, l) => s + l.precioUnitario * l.cantidad, 0);
  return [
    '¡Hola! Quiero hacer este pedido desde la web:',
    '',
    bloques.join('\n\n'),
    '',
    `Total: ${formatPrecio(total)}`,
    '',
    '¿Me confirmás disponibilidad y cómo lo coordinamos?',
  ].join('\n');
}
