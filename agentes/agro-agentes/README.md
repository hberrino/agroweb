# AgroLegales · Mesa de redacción

Abrí esta carpeta en Codex y pegá el siguiente mensaje en un chat nuevo.

> Leé AGENTS.md e INSTRUCTIVO-AGROLEGALES.md. Coordiná una edición para AgroLegales. Primero preguntame qué quiero buscar y esperá. Después mostrame las candidatas verificadas y dejame elegir. Entregá un JSON y una imagen por nota elegida, sin publicar.

Podés responder en una sola frase, por ejemplo «Energía, inversiones en Vaca Muerta de la última semana, con foco en empleo en Neuquén». Después de ver los resultados, indicá «La 2 y la 4». Si ya existe una selección, pasá su ruta para retomar.

El instructivo para otro GPT está en [INSTRUCTIVO-AGROLEGALES.md](INSTRUCTIVO-AGROLEGALES.md). Las definiciones de investigador, redactor, visual y preparador están activas en las carpetas .codex/agents y .agents/skills. No hace falta reinstalar la plantilla visual. Reabrí la carpeta si Codex todavía muestra los perfiles anteriores.

Los pares para el diario quedan en outputs/FECHA/seleccion-IDS/para-diario/. El ZIP mencionado más abajo pertenece al editor anterior y es opcional. El procedimiento nuevo usa Python 3 y la biblioteca estándar. Para una nueva investigación se necesita acceso web.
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

El flujo completo incluye la selección de imágenes. Para una edición ya existente, pedí explícitamente ejecutar solo la etapa visual sobre la ruta de su JSON de artículos. La validación `python scripts/imagenes.py <carpeta>` comprueba estructura, referencias a artículos y archivos locales; no sustituye la revisión humana de derechos y contexto.

En el editor local, desplegá **Agregar imagen de cabecera** o **Editar / reemplazar imagen** para subir JPG, PNG o WebP de hasta 10 MB, completar pie y descripción accesible, o retirar la cabecera. Guardá con **Guardar imagen / pie**. Las cargas manuales quedan con permisos pendientes de revisión y se conservan en `imagenes_editadas.json`; no alteran imágenes del agente ni artículos originales. Las imágenes aparecerán también en la edición HTML y al imprimir/guardar PDF.

Requisitos: Codex con subagentes personalizados y herramientas de búsqueda o navegación autorizadas; Python 3 para comprobar el intercambio JSON. El agente principal coordina el flujo. Para trabajar solo una etapa, indica "Ejecutá solo agro-investigacion" o "Redactá solo las noticias de <ruta>/noticias.json". No requiere alojar servidores. La estructura se ha comprobado estáticamente; la investigación real depende del entorno de Codex. No existe publicación automática; los artículos quedan como borradores para revisión editorial.

Referencias oficiales: https://learn.chatgpt.com/docs/build-skills y https://learn.chatgpt.com/docs/agent-configuration/subagents.
