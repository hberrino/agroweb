# Contrato JSON v1

UTF-8, JSON estricto, fechas YYYY-MM-DD, sin comentarios ni bloques Markdown dentro del archivo. Campos obligatorios. Los datos de ejemplo en este documento describen tipos, no son noticias.

## noticias.json
Objeto raíz:
- `version`: 1 (entero).
- `fecha_busqueda`: fecha.
- `estado`: "completo" (5 noticias), "parcial" (0–4), "sin_acceso_web" (0).
- `cobertura`: texto describiendo búsquedas, intervalo y alcance.
- `limitaciones`: lista de textos (vacía si ninguna).
- `noticias`: lista de objetos con:
  - `id`: N01...N05, único.
  - `titulo`, `tema`, `resumen`, `impacto`: textos no vacíos.
  - `fecha_publicacion`: fecha de la fuente principal.
  - `fecha_hecho`: fecha o null si no consta.
  - `alcance`: "internacional", "nacional", "regional" o "local".
  - `fuentes`: lista no vacía de objetos: `id` (F01... único dentro de la noticia), `medio`, `titulo`, `url` (http/https real), `fecha` (fecha o null), `tipo` ("primaria" o "secundaria").
  - `hechos`: lista no vacía de objetos: `texto` y `fuentes_ids` (lista de IDs de fuentes de esa noticia).
  - `limitaciones`: lista de textos.

## articulos.json
Objeto raíz:
- `version`: 1.
- `fecha_redaccion`: fecha.
- `articulos`: lista de objetos:
  - `noticia_id` (ID de investigación).
  - `estado`: "borrador".
  - `volanta`, `titular`, `bajada`, `lead`, `cierre`: textos.
  - `cuerpo`: lista de párrafos no vacíos.
  - `fuentes`: lista de objetos originales de investigación, conservados sin cambios.
  - `pendientes_revision`: lista de textos.
- `omitidas`: lista de objetos con `noticia_id` y `motivo`; toda noticia debe aparecer exactamente una vez entre artículos y omitidas.

## imagenes.json

Objeto raíz con `version`: 1, `imagenes`: lista de exactamente una entrada por artículo de `articulos.json`, con `noticia_id` coincidente y único.

- `estado`: `seleccionada` o `sin_imagen`.
- `limitaciones`: lista de textos. Si `sin_imagen`, debe explicar el motivo; el resto de campos no es necesario.
- Si `seleccionada`: `archivo` (ruta relativa `imagenes/N01.jpg`, `.png` o `.webp`), `tipo` (`web`, `generada` o `manual`), `contexto` (`documental`, `ilustrativa` o `no_verificado`), `alt`, `pie`, `autor`, `licencia`, `evidencia_permiso`, `derechos` (`verificado` o `pendiente`), `pagina_url`, `imagen_url`, `licencia_url` (HTTP(S) o null). Los textos no pueden estar vacíos. Para `web`, las tres URL deben documentar la foto y sus condiciones; `derechos` debe ser `verificado` y el contexto debe estar identificado. Una imagen generada requiere autorización y un pie explícito de ilustración generada. No inventar metadatos.
- `imagenes_editadas.json` mantiene el mismo esquema, pero puede incluir solo las entradas modificadas a mano. Tiene prioridad sobre `imagenes.json` por ID. Las subidas manuales se registran con derechos pendientes, conservando las imágenes del agente. Las imágenes no sustituyen los hechos del artículo ni acreditan su veracidad.

## candidatas_imagenes.json

Objeto `version: 1`, `candidatas`: lista ordenada de hasta tres opciones por artículo. Cada candidata incluye `noticia_id`, `pagina_url`, `imagen_url` (HTTPS directa o null si se trata de una página `File:` de Wikimedia Commons), `autor`, `licencia`, `licencia_url`, `evidencia_permiso`, `derechos` (`verificado` o `pendiente`), `contexto` (`documental` o `ilustrativa`), `alt` y `pie`. El descargador solo usa candidatas verificadas; las pendientes son referencias para revisión. No es prueba de que exista un archivo local hasta que pase la descarga y la validación de `imagenes.json`.

## Entrega para AgroLegales

En articulos.json se admite nombre_archivo como descripción interna breve. El preparador genera FECHA-NID-descripcion.json y una foto de igual base en JPG, PNG o WebP. FECHA es la fecha de publicación de la fuente principal. Si falta la descripción se usa el titular abreviado. Por ejemplo, 2026-12-14-N02-quequen-acuerdo-tren-de-cargas.json y 2026-12-14-N02-quequen-acuerdo-tren-de-cargas.jpg. Los campos internos de seguimiento y la categoría se quedan fuera del archivo importable.
