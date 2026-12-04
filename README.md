# Three Queens Calzados — sitio web y catálogo

Sitio estático con catálogo filtrable y pedido por WhatsApp para Three Queens Calzados
(General Savio, Palpalá, Jujuy). Hecho con Astro, Tailwind CSS v4 y Sveltia CMS. Se publica en
Cloudflare Workers (archivos estáticos).

- **Inicio** `/` · **Catálogo** `/catalogo` (filtros en la URL) · **Producto** `/catalogo/{slug}`
- **Administrar** `/admin` (Sveltia CMS) · **Privacidad** `/privacidad` · **Cookies** `/cookies`
- No hay pagos online: el carrito arma un mensaje de WhatsApp con el detalle y el total.

> La lista de cosas que faltan completar está al final: [Pendientes](#pendientes).

---

## 1. Instalar y correr en tu PC

Requisitos: **Node.js 22.23 o más nuevo** y **pnpm** (los comandos funcionan igual en Git Bash y en
PowerShell).

```bash
# Una sola vez: activar pnpm (viene con Node)
corepack enable

# Instalar dependencias
pnpm install

# Servidor de desarrollo en http://localhost:4321
pnpm dev

# Revisar tipos y errores
pnpm check

# Generar el sitio en dist/ (lo mismo que hace Cloudflare)
pnpm build

# Ver el sitio generado en http://localhost:4321
pnpm preview

# Dar formato al código (Prettier)
pnpm format
```

Si trabajás con un agente de IA, el servidor de desarrollo se puede dejar en segundo plano con
`pnpm astro dev --background` (y se maneja con `pnpm astro dev stop | status | logs`).

### Cómo está organizado

```text
public/
  admin/              Sveltia CMS (index.html + config.yml)
  _headers            Encabezados y caché para Cloudflare
src/
  assets/brand/       Logos SVG (claro, oscuro y corona)
  assets/home/        Foto del hero
  components/         Header, Footer, ProductCard, carrito, guía de talles, cookies…
  components/home/    Secciones del inicio
  content/productos/  Una carpeta por producto: index.md + fotos
  content/ajustes/    sitio.json (contacto, redes, mapa) y talles.json (tabla de talles)
  content.config.ts   Esquemas de datos (si falta un precio o un talle es inválido, el build falla)
  lib/price.ts        Única fuente de verdad para precios y descuentos
  lib/whatsapp.ts     Mensajes de pedido y de consulta
  scripts/            Catálogo, detalle, carrito, hero (GSAP) y analytics
scripts/              Generadores de favicon/OG y de productos de ejemplo
```

---

## 2. Repositorio en GitHub y publicación en Cloudflare

### 2.1 Crear el repositorio en la cuenta de la clienta

Lo ideal es que el repositorio quede **en la cuenta de GitHub de la clienta**, así el sitio y el CMS
son de ella.

**Opción A: crearlo directamente en su cuenta**

1. Entrá a GitHub con la cuenta de la clienta → **New repository**.
2. Nombre: `three-queens`. Elegí **Private**. No agregues README ni .gitignore.
3. En la carpeta del proyecto:

   ```bash
   git remote add origin https://github.com/USUARIO/three-queens.git
   git branch -M main
   git push -u origin main
   ```

**Opción B: transferirlo** si lo creaste en tu cuenta: en el repositorio → **Settings** →
**General** → **Danger Zone** → **Transfer ownership** → escribí el usuario de la clienta. Ella
tiene que aceptar la transferencia por email.

Después, en `public/admin/config.yml`, cambiá `repo: USUARIO/three-queens` por el usuario real y
subí el cambio.

### 2.2 Publicar en Cloudflare Workers (build en GitHub Actions)

El sitio **no** se conecta a Git desde Cloudflare. El build lo hace GitHub Actions
(`.github/workflows/deploy.yml`) y sube el resultado a Cloudflare Workers con `wrangler deploy`
(configuración en `wrangler.jsonc`). Es un Worker solo de archivos estáticos: no ejecuta código.

**Por qué:** si Cloudflare construye desde Git, hace un build por cada commit y el plan gratis
tiene un cupo mensual. Cada guardado desde `/admin` es un commit: cambiar 30 precios serían 30
builds. Con GitHub Actions el build es gratis (ilimitado en repos públicos) y, además, **las
ediciones se agrupan**: cada run espera 4 minutos y se cancela si llega otro commit. 30 guardados
seguidos terminan en **un solo deploy**, unos 5 minutos después del último.

Se configura una sola vez (no hace falta crear nada en el panel: el Worker `threequeens` se crea
solo en el primer deploy):

1. **Token de Cloudflare.** Tu perfil → **Profile** → **API Tokens** → **Create Token** →
   plantilla **Edit Cloudflare Workers** → **Use template** → en **Account Resources** elegí tu
   cuenta → **Continue to summary** → **Create Token**. Copiá el token (se muestra una sola vez).
2. **Account ID.** En el panel, **Compute** → **Workers & Pages** → columna derecha → **Account
   ID**.
3. **Cargarlos en GitHub.** Repositorio → **Settings** → **Secrets and variables** → **Actions**:

   | Pestaña   | Nombre                  | Valor                                              |
   | --------- | ----------------------- | -------------------------------------------------- |
   | Secrets   | `CLOUDFLARE_API_TOKEN`  | El token del paso 1                                |
   | Secrets   | `CLOUDFLARE_ACCOUNT_ID` | El Account ID del paso 2                           |
   | Variables | `SITE_URL`              | Opcional. Solo si hay dominio propio (ver abajo)   |
   | Variables | `PUBLIC_GA_ID`          | Opcional. ID de Google Analytics 4 (ver sección 5) |

4. **Primer deploy.** Pestaña **Actions** → **Deploy** → **Run workflow**. Tarda 1 o 2 minutos.

El sitio queda en `https://threequeens.aleyufra.workers.dev`. Desde ahí, cada cambio que llega a `main` (un
commit tuyo o un guardado desde `/admin`) se publica solo en **unos 5 minutos**.

**Publicar al instante, sin esperar:** **Actions** → **Deploy** → **Run workflow**.

**Ver qué pasó:** en **Actions**, los runs que figuran como _Cancelled_ son normales: los reemplazó
un guardado más nuevo. Si uno figura en rojo (_Failure_), abrilo: casi siempre es un dato inválido
en un producto (falta el precio, un talle fuera de rango) y el mensaje dice cuál.

**Si el subdominio o el dominio es otro**, cambiá la URL en dos lugares:

- La variable `SITE_URL` en GitHub (o el valor por defecto en `astro.config.mjs`).
- `public/admin/config.yml` → `site_url` y `display_url`.

---

## 3. Acceso al CMS: token de GitHub (fine-grained)

El CMS (`/admin`) guarda los cambios directamente en GitHub. Para entrar se usa **un token personal
limitado a este único repositorio**. No hace falta ningún servidor de login.

### 3.1 Crear el token (con la cuenta dueña del repositorio)

1. GitHub → foto de perfil → **Settings** → **Developer settings** → **Personal access tokens** →
   **Fine-grained tokens** → **Generate new token**.
2. Completá:
   - **Token name**: `CMS Three Queens`
   - **Expiration**: el máximo que permita (por ejemplo 1 año). **Anotá la fecha de vencimiento en
     el calendario**: unos días antes hay que crear uno nuevo. GitHub también avisa por email.
   - **Resource owner**: la cuenta de la clienta.
   - **Repository access**: **Only select repositories** → `three-queens`.
   - **Permissions** → **Repository permissions** → **Contents**: **Read and write**.
     (**Metadata: Read-only** se agrega solo.)
3. **Generate token** y copiá el token (empieza con `github_pat_…`). **Se muestra una sola vez.**
   Guardalo en un gestor de contraseñas.

### 3.2 Entrar al CMS

1. Abrí `https://threequeens.aleyufra.workers.dev/admin` (en la compu o en el celular).
2. Tocá **Iniciar sesión con un token de acceso** y pegá el token.
3. El navegador lo recuerda. Si alguna vez dice que el token no sirve, probablemente venció:
   creá uno nuevo (paso 3.1) y volvé a entrar.

> El token da acceso de escritura al repositorio: no lo compartas ni lo mandes por WhatsApp.

---

## 4. Cargar un producto desde `/admin` (guía para la clienta)

1. Entrá a `/admin` → **Productos** → **Nuevo**.
2. Completá:
   - **Nombre del modelo**: por estilo, sin marcas. Ejemplo «Zapatilla Urbana Nube».
   - **Categoría** y **Para quién** (podés marcar más de uno).
   - **Precio**: sin descuento, solo números, sin puntos (ejemplo `45000`).
   - **Descuento (%)**: dejá `0` si no tiene. La web calcula sola el precio final.
   - **Talles disponibles**: marcá solo los que tenés.
   - **Colores** → **Añadir Color** para cada color:
     - **Nombre del color** (ej. «Negro»), **Color de la muestrita** (el cuadradito de la web).
     - **Fotos** → **Explorar** → **Subir** → elegí de 1 a 6 fotos → **Insertar**. La primera es
       la principal. Fondo claro y parejo, el par centrado, sin marcas ni logos.
   - **Material** y **Descripción** (dos o tres frases; dejá la aclaración «Modelo alternativo, no
     original»).
   - **Destacado**: aparece en «Lo que más sale» del inicio. **Etiqueta «Nuevo»**: opcional.
   - **Borrador**: marcalo si todavía no querés publicarlo.
3. Tocá **Guardar**. Eso hace un commit en GitHub y **el cambio se publica en unos 5 minutos**.
   Si guardás varios productos o precios seguidos, se publican todos juntos 5 minutos después del
   último. Recargá la web para verlo.

Para **editar** o **borrar** un producto: abrilo en la lista y usá **Guardar** o el menú ⋮ →
**Eliminar** (borra también sus fotos).

**Consejos para las fotos**: JPG o PNG de unos 1200 × 1500 px (vertical 4:5). La web las convierte
sola a formatos livianos (AVIF/WebP) y arma la imagen para compartir en Facebook.

---

## 5. Cambiar datos del sitio

Todo esto se cambia desde **`/admin` → Ajustes** (o editando los archivos a mano):

| Qué                              | Dónde                                                                                   |
| -------------------------------- | --------------------------------------------------------------------------------------- |
| WhatsApp (botones y mensajes)    | Ajustes → Datos de contacto → **WhatsApp (formato internacional)**, ej. `5493888560158` |
| WhatsApp como se muestra         | Ajustes → Datos de contacto → **WhatsApp (como se muestra)**                            |
| Facebook e Instagram             | Ajustes → Datos de contacto → links completos con `https://`                            |
| Horario, zona, búsqueda del mapa | Ajustes → Datos de contacto                                                             |
| Tabla de talles (modal)          | Ajustes → **Tabla de talles**                                                           |
| Google Analytics 4               | Variable `PUBLIC_GA_ID` en GitHub (ver abajo)                                           |

**Google Analytics 4**: creá una propiedad GA4 → **Flujo de datos web** → copiá el **ID de
medición** (`G-XXXXXXXXXX`). En GitHub → el repositorio → **Settings** → **Secrets and variables**
→ **Actions** → pestaña **Variables** → `PUBLIC_GA_ID` = ese ID → después **Actions** → **Deploy**
→ **Run workflow**. Para probar en tu PC, copiá
`.env.example` como `.env` y poné el ID ahí. Con el placeholder `G-XXXXXXXXXX` no se carga nada.

GA4 solo se carga si la persona toca **Aceptar** en el banner de cookies (Consent Mode v2). Eventos
que se registran: `page_view`, `view_item`, `add_to_cart`, `whatsapp_click` (con `origen`:
carrito, detalle, header, hero, footer, talles) y `filter_catalog`.

> **Horario en Google**: el horario estructurado para buscadores (JSON-LD) está en
> `src/components/StoreJsonLd.astro`. Si cambia el horario, actualizalo también ahí.

---

## 6. Borrar los productos de ejemplo

Los 6 productos de prueba están en carpetas que empiezan con `ejemplo-`:

```bash
# Git Bash
rm -rf src/content/productos/ejemplo-*
```

```powershell
# PowerShell
Remove-Item -Recurse -Force src/content/productos/ejemplo-*
```

O desde `/admin`: abrí cada producto «ejemplo» → ⋮ → **Eliminar**. Conviene borrarlos cuando ya
estén cargados algunos productos reales (con cero productos el catálogo queda vacío).

Para volver a generarlos: `node scripts/generate-example-products.mjs` (necesita internet: baja
las fotos de [Pexels](https://www.pexels.com/license/), de uso libre, elegidas a mano sin logos ni
marcas visibles; los IDs de cada foto están en el script).

---

## 7. Probar el CMS en tu PC (sin GitHub)

Sveltia puede trabajar sobre la carpeta del proyecto, sin token:

1. `pnpm dev`
2. Abrí `http://localhost:4321/admin/index.html` en **Chrome o Edge** (no funciona en Firefox ni
   Safari).
3. Tocá **Trabajar con un repositorio local** y elegí la carpeta del proyecto (la que tiene `.git`).
4. Lo que guardes se escribe como archivos reales en `src/content/…`. Después corré `pnpm build`
   para verificar.

**Rutas de imágenes**: los productos usan `media_folder: ''` y `public_folder: ''`, así Sveltia
guarda las fotos dentro de la carpeta del producto y escribe solo el nombre del archivo
(`negro-1.jpg`). Astro las resuelve con `image()` sin cambios. Se verificó cargando un producto con 2
colores y 3 fotos desde la interfaz de Sveltia y corriendo `pnpm build`.

---

## 8. Notas técnicas

- **Stack**: Astro 7 (salida estática), TypeScript strict, Tailwind CSS v4 (tokens en
  `src/styles/global.css` con `@theme`), sin frameworks de UI. GSAP solo en el inicio.
- **TypeScript 6**: `@astrojs/check` todavía no es compatible con TypeScript 7.
- **`compressHTML: true`**: Astro 7 usa por defecto reglas de espacios tipo JSX que borran el espacio
  entre un texto y un link cuando Prettier corta la línea.
- **URLs sin barra final** (`build.format: 'file'` + `trailingSlash: 'never'`): `/catalogo`, no
  `/catalogo/`.
- **Precios**: `precioFinal = precio × (1 − descuento / 100)` redondeado a la centena, en
  `src/lib/price.ts`. Lo usan cards, detalle, carrito, filtros, `/productos.json` y JSON-LD.
- **Carrito**: `localStorage` (`tq-cart-v1`), validado contra `/productos.json` al entrar.
- **Favicon y OG por defecto**: `pnpm brand:assets` los regenera desde los SVG de `src/assets/brand`.

---

## Pendientes

Lo que falta definir o completar (en el sitio aparece como `PENDIENTE`):

- [ ] **Cloudflare**: crear el token y cargar los secrets
      `CLOUDFLARE_API_TOKEN` y `CLOUDFLARE_ACCOUNT_ID` en GitHub (sección 2.2).
- [ ] **URLs de Facebook e Instagram**: `/admin` → Ajustes (hoy apuntan a `…/PENDIENTE`).
- [ ] **ID de Google Analytics 4**: variable `PUBLIC_GA_ID` en GitHub (sección 5).
- [ ] **Correo de contacto** en `/privacidad`.
- [ ] **Plazo de retención de datos de GA4** en `/privacidad` (sugerido: 14 meses) y configurarlo
      igual en GA4.
- [ ] **Revisión legal** de `/privacidad` y `/cookies` por un profesional, incluido si corresponde
      identificar al titular de los datos (hoy figura solo «Three Queens Calzados»).
- [ ] **Productos reales**: cargarlos desde `/admin` y borrar los `ejemplo-*`.
- [ ] **Tabla de talles**: confirmar las medidas en cm (son aproximadas).
- [ ] **Dominio propio** (opcional): cambiar `SITE_URL` y `site_url` en el CMS (sección 2.2).
- [ ] **Token del CMS**: crearlo y anotar su vencimiento (sección 3).
