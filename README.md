# AgroLegales

Portal en React y Vite con API Express. Usar Node.js 24. Ejecutar npm ci desde la raíz y abrir dos terminales con npm run dev:back y npm run dev:front. Abrir http://127.0.0.1:5173/ y /redactor.

## Redacción

El recuadro Formato JSON muestra las instrucciones, los campos y los límites. Copiar instrucciones y JSON incluye la guía y la plantilla para pegar junto al enlace de la noticia en un chat con IA. Adjuntar JSON carga un borrador local en el formulario. Admite un objeto, noticia o articulos con un único elemento. Requiere titular y cuerpo. Si hay varias fuentes se importa la primera. Revisar la información, adjuntar la foto y usar Vista previa antes de publicar. La categoría se elige manualmente. Se ignora cualquier categoría del archivo.

Las publicaciones se guardan en el servidor. Cada registro tiene una foto opcional WebP, contenido, categoría, fecha y versión. Las notas de ejemplo siguen en el frontend. Los borradores y publicaciones que existían exclusivamente en IndexedDB no se migran automáticamente. Usar una copia de seguridad antes de cambiar de motor.

## Servidor y datos

Ver database/README.md. Para producción compilar con npm run build y ejecutar npm start -w backend con NODE_ENV=production. Express escucha en 127.0.0.1 y sirve frontend/dist y /api. El panel y las escrituras requieren sesión. Para Lightsail mantener el acceso de redacción interno mediante túnel a localhost y configurar HTTPS y copias de seguridad para el sitio público. Por defecto solo se admiten escrituras HTTP del mismo origen en localhost o 127.0.0.1. Para acceder desde el VPS por https://agrolegales.online/redactor configurar ADMIN_HTTPS=true y un proxy HTTPS local que conserve Host y sobrescriba X-Forwarded-Proto y X-Forwarded-For con los valores reales. Restringir /redactor y la API administrativa a la red privada. Mantener públicos únicamente GET /api/edition y GET /api/edition/photo/:id para la lectura editorial. Cambiar la contraseña de prueba antes de desplegar.

GitHub Pages sirve únicamente el frontend estático sin la API de redacción. El workflow actualiza mercados a las 18:35 de Argentina. En el servidor Express las cotizaciones de Agroempresario se refrescan al iniciar y diariamente a esa hora. Si falla se reintenta cada 15 minutos. El formato externo puede cambiar.

## Clima

El tablero pide permiso al navegador y consulta Open-Meteo con coordenadas aproximadas. Funciona en localhost o HTTPS. La búsqueda usa localidades argentinas de Georef y geocodificación internacional de Open-Meteo y GeoNames. El pronóstico se actualiza cada hora. La cobertura editorial local es independiente.

Origen de frontend/public/localidades.json: https://apis.datos.gob.ar/georef/api/localidades?max=5000&campos=nombre,centroide,provincia,departamento

## Acceso de redacción

El servidor lee ADMIN_USER, ADMIN_HASH y SESSION_SECRET desde backend/.env. Nunca versionar ese archivo. ADMIN_HASH guarda la sal hexadecimal de 16 bytes, dos puntos y el resultado hexadecimal de scrypt de 64 bytes con N=131072, r=8 y p=1. SESSION_SECRET debe ser un valor aleatorio independiente de al menos 32 caracteres. Sin configuración se bloquea el ingreso. Las sesiones duran hasta ocho horas y se invalidan al reiniciar Express. Se admiten cinco intentos fallidos por IP cada quince minutos.

En Gestionar se pueden filtrar, editar y eliminar las noticias guardadas. Una categoría se puede renombrar con sus notas y eliminar solo cuando queda vacía. Noticias relevantes identifica la portada y permanece fija. El borrado de la noticia incluye su imagen y es definitivo.

Cada noticia requiere una o más categorías. En Gestionar → Editar se pueden agregar o quitar secciones. Marcar Noticias relevantes incorpora la nota a la portada. Desmarcarla conserva las demás asignaciones. Eliminar borra la publicación completa y su foto en todas las secciones.

## Privacidad

La página /#privacidad se enlaza al pie de la portada y de cada sección. Antes del despliegue, completar en frontend/.env.local las variables públicas VITE_PRIVACY_OWNER, VITE_PRIVACY_ADDRESS y VITE_PRIVACY_EMAIL. Revisar el aviso con el responsable del sitio y ajustar plazos de conservación, proveedores, registros de infraestructura y finalidades según el despliegue real. No publicar secretos en variables VITE_.
