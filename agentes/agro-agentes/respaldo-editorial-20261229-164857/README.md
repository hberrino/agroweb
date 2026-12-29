# Agro Agentes — investigación y redacción con Codex

Proyecto independiente con tres etapas especializadas: investigación, redacción y selección visual. Sin claves incluidas. No publica en ningún sitio.

## Cómo ejecutarlo
1. Extraé el ZIP conservando las carpetas ocultas `.agents` y `.codex`.
2. Abrí la carpeta `agro-agentes` en Codex (o VS Code con la extensión de Codex). Confiá en el proyecto si revisaste los archivos. Las definiciones se cargan desde la raíz del proyecto. En CLI, abrí una terminal en esa carpeta y ejecutá `codex`.
3. Asegurate de que tu entorno tenga acceso web/búsqueda habilitado y autorización para consultar fuentes. No hace falta configurar una API adicional en este proyecto, pero una sesión sin búsqueda ni red no puede investigar noticias reales. Debe poder usar subagentes; si no, el coordinador advertirá y ofrecerá modo secuencial.
4. Copiá este prompt al chat de Codex:

> Ejecutá el flujo editorial agro completo según AGENTS.md. Usá primero agro-investigador y agro-investigacion; buscá y verificá aproximadamente cinco noticias recientes de agroeconomía argentina y Necochea. Validá el JSON. Después delegá en agro-redactor con agro-redaccion. Validá los artículos y delegá en agro-visual con agro-imagenes para buscar una cabecera reutilizable por artículo. Generá el lector y mostrame los resultados y limitaciones. No publiques nada.

## Archivos
- AGENTS.md: orquestación y reglas.
- .codex/agents/: definiciones TOML de los subagentes.
- .agents/skills/: procedimientos especializados en SKILL.md.
- schemas/contrato.md: campos de intercambio.
- scripts/validar.py: comprobación de estructura y trazabilidad de IDs.
- outputs/: cada ejecución crea una subcarpeta con seleccion.md, noticias.json, articulos.md y articulos.json.
- configuracion-visual/: plantillas del tercer agente y su skill, listas para instalar manualmente si las carpetas ocultas están protegidas; ver `INSTALAR.md`.
- Cada edición puede contener `imagenes.json`, `imagenes/` y `imagenes_editadas.json`. Los originales no se sobrescriben al editar.

## Modo lectura local

Después de una ejecución con artículos, podés generar una edición HTML autónoma con:

```powershell
python scripts/generar_lectura.py
```

Por defecto usa la última ejecución que contiene `articulos.json`. Para elegir otra, indicá su carpeta, por ejemplo `python scripts/generar_lectura.py outputs/2026-12-18_131552`.

Abrí `lectura.html` dentro de esa carpeta con doble clic. No requiere servidor ni conexión a internet para leer los artículos. Los enlaces a las fuentes sí requieren conexión. El botón **Imprimir / PDF** permite guardar una copia en PDF mediante el navegador. La edición mantiene el estado de borrador y los pendientes de revisión.

## Modo editor local

En Windows, abrí `Abrir-editor.cmd` con doble clic desde la carpeta principal. También podés ejecutar `python scripts/editor_local.py` (o agregar la ruta de una ejecución como argumento). Se abre el navegador en `http://127.0.0.1:8765/`. Dejá esa terminal abierta mientras trabajás.

En la barra superior, el selector **Edición** lista las carpetas con artículos de `outputs/` por fecha en orden cronológico; empieza en 1 y se renumera automáticamente al agregar o eliminar carpetas. Al abrir el editor sin indicar una carpeta, se muestra la edición más reciente. El selector se actualiza periódicamente mientras el editor está abierto. Cada edición mantiene sus propios artículos e imágenes, incluidos los cambios manuales. Para aplicar una actualización del servidor, cerrá la terminal anterior y reabrí `Abrir-editor.cmd`.

### Exportar al portal de noticias

En cada artículo, pulsá **Exportar noticia** para descargar un ZIP con `noticia.json` y, si está disponible, su `portada.jpg`, `.png` o `.webp`. **Exportar todas las noticias** descarga un ZIP con `edicion.json` y una carpeta por artículo. Siempre se exportan los cambios guardados, incluidas imágenes manuales y pies editados. Si falta la portada y se conoce una URL directa autorizada, queda registrada como remota pendiente; si solo hay una ficha de referencia, requiere revisión manual. No se publica nada ni se modifica el portal. El formato para desarrollar el importador está documentado en `schemas/exportacion.md`.

En cada noticia, elegí **Editar noticia**, modificá los campos y pulsá **Guardar**. Los párrafos del cuerpo se separan con una línea vacía. El servidor escucha únicamente en tu propia PC y escribe los cambios en `articulos_editados.json`, conservando las fuentes, la investigación y el borrador original `articulos.json`. También regenera `lectura.html` para consultar los cambios sin servidor. Si abriste ese HTML por doble clic, necesitás iniciar el editor local para guardar cambios en disco. No se publica nada.

### Cabeceras de imágenes

**Descarga con Python:** el agente visual prepara `candidatas_imagenes.json` por edición. Luego ejecuta `python scripts/descargar_imagenes.py <carpeta>` para recuperar las cabeceras. Si Codex no tiene internet desde la terminal, abrí `Descargar-imagenes.cmd` con doble clic desde el Explorador de Windows (requiere Python e internet en tu PC). Por defecto procesa la última edición con candidatas. Guarda los archivos locales, actualiza el manifiesto y regenera la lectura, sin modificar los textos ni las imágenes editadas manualmente. Revisá visualmente las fotos antes de publicar. Fijate en el resultado de la consola: si una descarga falla, queda pendiente y se puede reintentar.

Después de instalar el agente visual (ver `configuracion-visual/INSTALAR.md`), el flujo completo incluye la selección de imágenes. Para una edición ya existente, pedí explícitamente ejecutar solo la etapa visual sobre la ruta de su JSON de artículos. La validación `python scripts/imagenes.py <carpeta>` comprueba estructura, referencias a artículos y archivos locales; no sustituye la revisión humana de derechos y contexto.

En el editor local, desplegá **Agregar imagen de cabecera** o **Editar / reemplazar imagen** para subir JPG, PNG o WebP de hasta 10 MB, completar pie y descripción accesible, o retirar la cabecera. Guardá con **Guardar imagen / pie**. Las cargas manuales quedan con permisos pendientes de revisión y se conservan en `imagenes_editadas.json`; no alteran imágenes del agente ni artículos originales. Las imágenes aparecerán también en la edición HTML y al imprimir/guardar PDF.

Requisitos: Codex con subagentes personalizados y herramientas de búsqueda o navegación autorizadas; Python 3 para comprobar el intercambio JSON. El agente principal coordina el flujo. Para trabajar solo una etapa, indica "Ejecutá solo agro-investigacion" o "Redactá solo las noticias de <ruta>/noticias.json". No requiere alojar servidores. La estructura se ha comprobado estáticamente; la investigación real depende del entorno de Codex. No existe publicación automática; los artículos quedan como borradores para revisión editorial.

Referencias oficiales: https://learn.chatgpt.com/docs/build-skills y https://learn.chatgpt.com/docs/agent-configuration/subagents.
