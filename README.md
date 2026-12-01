# Cata de café · Hotel Dann Carlton × Xeridas Coffees

Página web interactiva para entregar al cliente las fotos de la cata dentro de toda la experiencia.

## Cómo agregar las fotos
1. Copia las fotos a la carpeta `fotos/`.
2. Abre `fotos/fotos.js` y agrega una línea por foto, por ejemplo:
   `{ src: "fotos/01.jpg", pie: "La mesa lista en el Salón Versalles" },`
3. Las fotos 4 y 9 de la lista van a pantalla completa: elige fotos horizontales.

No hace falta editar las fotos: la página les aplica un filtro de color cálido (menos exposición, tono cálido, grano y viñeta)
para que las fotos sobreexpuestas se vean intencionales.

## Ver la página
Abre `index.html` en el navegador, o publícala con GitHub Pages / Netlify.

## Estructura
- `index.html`: contenido
- `css/estilos.css`: diseño (colores y tipografías de la invitación)
- `js/app.js`: interacciones (tarjetas, rueda de sabores, procesos, calculadora, galería)
- `assets/logos/`: logos vectorizados (SVG) de Dann Carlton y Xeridas
