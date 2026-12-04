// Datos fijos del catálogo, compartidos entre el esquema, las páginas y los scripts.

export const CATEGORIAS = ['zapatillas', 'zapatos', 'botas', 'borcegos', 'sandalias'] as const;
export type Categoria = (typeof CATEGORIAS)[number];

export const CATEGORIA_LABEL: Record<Categoria, string> = {
  zapatillas: 'Zapatillas',
  zapatos: 'Zapatos',
  botas: 'Botas',
  borcegos: 'Borcegos',
  sandalias: 'Sandalias',
};

export const PUBLICOS = ['mujer', 'hombre', 'adolescente'] as const;
export type Publico = (typeof PUBLICOS)[number];

export const PUBLICO_LABEL: Record<Publico, string> = {
  mujer: 'Mujer',
  hombre: 'Hombre',
  adolescente: 'Adolescente',
};

/** Talles que acepta el sistema (34 a 45). En los textos se comunica "del 34 al 44". */
export const TALLE_MIN = 34;
export const TALLE_MAX = 45;
export const TALLES = Array.from({ length: TALLE_MAX - TALLE_MIN + 1 }, (_, i) => TALLE_MIN + i);

/**
 * Imágenes de productos. Pocas variantes a propósito: Cloudflare acepta máx. 20.000 archivos por
 * deploy y con 500 productos cada archivo de más cuenta. Un solo formato (webp) y 4 anchos
 * compartidos por cards, detalle, carrito y JSON-LD = 4 archivos por foto (antes ~27).
 */
export const IMG_FORMATS = ['webp'] as const;
export const IMG_FALLBACK = 'webp' as const;
export const IMG_W_THUMB = 160;
export const IMG_W_CARD = [360, 640];
export const IMG_W_DETALLE = [640, 960];

export const SITE_NAME = 'Three Queens Calzados';
