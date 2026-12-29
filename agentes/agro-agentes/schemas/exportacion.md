# Contrato de importación editorial (versión 1)

El exportador entrega ZIP de borradores guardados. No publica, ni se conecta al portal.

## Exportación individual

```text
noticia-<edicion>-<id>-<titulo>.zip
├── noticia.json
└── portada.jpg              # opcional; también .png o .webp
```

`noticia.json` (UTF-8) contiene:

| Campo | Significado |
| --- | --- |
| `version`, `tipo` | Versión del contrato (1) y `noticia`. |
| `id_externo` | Identificador estable de la noticia en una ejecución; permite prevenir duplicados al importar. |
| `edicion_id`, `noticia_id` | Carpeta original y N01…N05. |
| `estado` | Siempre `borrador`. |
| `fecha_redaccion`, `fecha_publicacion_fuente`, `fecha_hecho` | Fechas ISO; `fecha_hecho` puede ser null. Ninguna es una fecha de publicación real en el portal. |
| `categoria`, `alcance` | Tema de investigación y ámbito territorial. El portal puede mapearlos a sus propias categorías. |
| `volanta`, `titular`, `bajada`, `lead`, `cuerpo`, `cierre` | Último contenido guardado. `cuerpo` es un array ordenado de párrafos de texto plano. |
| `editada` | Indica si el texto guardado difiere del borrador original. |
| `fuentes`, `pendientes_revision` | Referencias completas y límites editoriales. |
| `imagen` | Estado y metadatos de portada (ver abajo). |

### Imagen de portada

- `local`: `archivo` es el nombre relativo de la imagen incluida en el ZIP; `mime` indica su formato. Copiarla al almacenamiento del portal. Se conserva la fuente original cuando existe.
- `remota_pendiente`: `archivo` es null y `imagen_url` apunta al archivo remoto encontrado, no descargado. El portal puede intentar recuperarlo tras comprobar disponibilidad, permisos y formato. `pagina_url` conserva la ficha original.
- `referencia_pendiente`: existe una candidata, pero falta una URL directa verificada o falta autorización. No importar la portada automáticamente; usar `pagina_url` y `candidatas` para revisión humana.
- `sin_imagen`: no hay portada elegida o se retiró manualmente. No añadir una portada automáticamente.

La imagen puede incluir `autor`, `licencia`, `licencia_url`, `derechos`, `contexto`, `alt`, `pie`, `tipo`, `evidencia_permiso`, `pagina_url`, `imagen_url`, `limitaciones` y `candidatas`. El crédito y contexto deben mantenerse. Una imagen manual puede tener `derechos: pendiente`. No interpretar derechos verificados como aprobación de publicación, ni una URL remota como archivo disponible.

## Exportación completa

```text
edicion-<edicion>.zip
├── edicion.json
├── N01/
│   ├── noticia.json
│   └── portada.jpg
├── N02/
│   └── noticia.json
└── ...
```

`edicion.json` contiene `version`, `tipo: edicion`, `edicion_id`, `fecha_redaccion`, `cantidad` y `noticias`, lista de índices con `id_externo`, `noticia_id`, `titular` y `archivo` relativo al ZIP. Cada noticia utiliza exactamente el contrato individual y su portada es relativa a su propia carpeta.

## Recomendaciones al implementar la importación en el portal

Validar versión, tamaño, JSON, rutas internas sin escapes, formato de imágenes y tipo MIME; tratar texto como texto plano, no HTML ejecutable. Si se permite recuperar `imagen_url` desde el backend, restringir destinos a HTTPS públicos y bloquear direcciones privadas y redirecciones inseguras. Usar `id_externo` para detectar importaciones repetidas y requerir revisión humana antes de publicar. El exportador no implementa el importador del portal.
