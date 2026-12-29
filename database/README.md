# Persistencia editorial

Configurar backend/.env a partir de backend/.env.example con DB_HOST, DB_PORT, DB_NAME, DB_USER y DB_PASSWORD. La base MySQL debe existir. Al arrancar, el backend aplica 001-edition.sql y carga las secciones iniciales. El usuario necesita CREATE y REFERENCES para el alta de tablas y SELECT, INSERT, UPDATE y DELETE para las operaciones editoriales. DB_PUBLIC_KEY puede indicar la ruta absoluta de la clave pública confiable del servidor MySQL para caching_sha2_password. No enviar credenciales ni claves privadas al frontend.

Si no hay configuración MySQL en desarrollo se usa database/agrolegales.sqlite. Es una base independiente. Si se configura MySQL y falla, el servidor no cambia silenciosamente de base. En producción DB_USER es obligatorio. Para bases remotas configurar transporte cifrado antes del despliegue.

articles.category conserva la primera asignación de cada noticia existente. Las adicionales se guardan en article_extra_categories y se actualizan dentro de la misma transacción que la noticia. La imagen se almacena una sola vez.
