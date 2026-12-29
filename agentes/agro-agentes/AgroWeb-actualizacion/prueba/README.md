# AgroWeb — Diario Rural

Prototipo visual de un portal de noticias agropecuarias. Los artículos, la pizarra de granos y los datos de clima son de demostración; las fotos son ilustrativas generadas para el prototipo, no documentación de los hechos.

## Tecnologías
- Vite + React + Tailwind CSS.
- Node.js + Express (estructura inicial, sin endpoints).
- MySQL (conector mysql2 y configuración de conexión preparada; sin tablas).

## Levantar localmente

Requiere Node.js 24 (incluye npm). Abrir la carpeta raíz del proyecto en VS Code:

```sh
npm install
npm run dev
```

Abrir http://localhost:5173/ en el navegador. El frontend funciona independientemente del backend y MySQL.
Para compilar y previsualizar producción:

```sh
npm run build
npm start
```

## GitHub Pages

Repositorio: https://github.com/hberrino/agroweb. Los pushes a `main` ejecutan el workflow de build y deploy.

En GitHub, ir a Settings > Pages > Build and deployment > Source, seleccionar GitHub Actions. El workflow incluido en .github/workflows/pages.yml compila y publica únicamente frontend/dist. Puede ejecutarse manualmente en Actions.

URL esperada tras el despliegue: https://hberrino.github.io/agroweb/

La configuración Vite utiliza rutas relativas, para funcionar bajo /agroweb/. GitHub Pages no ejecuta el backend: cuando se implemente el panel editorial, se deberá alojar Express y MySQL en otro servicio y definir la URL de la API.

## Estructura
- frontend/src: UI en React, estilos Tailwind/CSS, datos de demostración e imágenes locales.
- backend/src: esqueleto para API Express.
- database: futuros scripts y migraciones.

El servidor Express puede iniciarse aparte con `npm run dev:back`; por ahora no tiene rutas de aplicación. Copiar backend/.env.example a backend/.env y configurar las credenciales cuando se utilice MySQL. Nunca publicar el archivo .env.
