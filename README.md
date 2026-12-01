# Cata de café · Hotel Dann Carlton × Xeridas Coffees

Página web interactiva para entregar al cliente las fotos de la cata dentro de toda la experiencia.

## Agregar las fotos (recomendado)
Necesitas [Node.js](https://nodejs.org) instalado.

1. `npm install` (solo la primera vez)
2. Copia las fotos tal cual salen de la cámara a `fotos/originales/` (el orden alfabético es el orden en la página).
3. `npm run build`

El script de fotos:
- corrige la rotación,
- quita los metadatos (incluido el GPS),
- crea versiones WebP de 800 y 1600 px,
- genera una miniatura borrosa para la carga progresiva,
- y escribe `fotos/fotos.js` solo.

Una foto de cámara de 6–10 MB queda en unos 100–300 KB.

Para poner pies de foto, edita el campo `pie` en `fotos/fotos.js`. Se conserva aunque vuelvas a procesar las fotos.

**Orden en la página:**
- Fotos 1 a 3: "El viaje".
- Foto 4: pantalla completa.
- Fotos 5 y 6: "Compartir".
- Fotos 7 y 8: "El ritual".
- Foto 9: pantalla completa.
- Todas las fotos aparecen también en la galería.

Para las fotos 4 y 9 usa fotos horizontales.

Las fotos no necesitan edición. La página les aplica un filtro de color cálido (baja la exposición y añade tono café, grano y viñeta) para que las sobreexpuestas se vean intencionales.

## Publicar
Sube el contenido de la carpeta **`dist/`** a GitHub Pages, Netlify, Vercel o cualquier hosting. Es una sola página con el CSS y el JS minificados e incrustados.

Cuando tengas la dirección final, cambia `assets/og.jpg` en la etiqueta `og:image` de `index.html` por la URL completa (`https://…/assets/og.jpg`). Así WhatsApp mostrará la vista previa al compartir el enlace. Después vuelve a ejecutar `npm run build`.

## Pruebas
`npm test` compila la página y la prueba en Chromium:
- **Responsividad:** 11 tamaños de pantalla, de celular de 320 px a monitor 2560, incluidos celular y tablet en horizontal. Revisa que no haya desplazamiento lateral, que nada se salga de la pantalla, que el texto sea legible, que los botones tengan buen tamaño para el dedo y que los adornos no tapen el título.
- **Interacciones:** tarjetas, rueda de sabores (con mouse, toque y teclado), procesos, calculadora y visor de fotos (flechas, teclado, deslizar con el dedo y el foco dentro del visor).
- **Fotos:** se procesan 12 fotos grandes de prueba. Se verifica que no se descarguen fotos innecesarias, que en celular solo baje la versión de 800 px y que una foto faltante muestre un aviso.
- **Rendimiento:** el peso total de la página y el consumo de CPU de la animación, que se pausa cuando la pestaña está oculta.
- **Accesibilidad:** textos alternativos, nombres de botones, movimiento reducido y lectura sin JavaScript.

## Estructura
- `index.html`, `css/estilos.css`, `js/app.js`: el código fuente (también funciona abriéndolo directamente).
- `fotos/`: `fotos.js` (la lista) y `web/` (las versiones optimizadas).
- `assets/logos/`: logos vectorizados de Dann Carlton y Xeridas.
- `assets/og.jpg`: la imagen de vista previa al compartir el enlace.
- `scripts/`: procesamiento de fotos y compilación.
- `tests/`: las pruebas.
