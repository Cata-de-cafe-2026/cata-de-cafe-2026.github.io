// Genera docs/ (la carpeta que publica GitHub Pages): una sola página con CSS y JS minificados e incrustados
// (menos peticiones = carga más rápida), más logos, fotos optimizadas e imagen para compartir.
import { transform } from "esbuild";
import { readFile, writeFile, mkdir, rm, cp } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";
import { gzipSync } from "node:zlib";

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const DIST = path.join(RAIZ, "docs");
const leer = f => readFile(path.join(RAIZ, f), "utf8");
const objetivo = ["chrome100", "safari15", "firefox100", "edge100"];

const [html, css, js, fotos] = await Promise.all([leer("index.html"), leer("css/estilos.css"), leer("js/app.js"), leer("fotos/fotos.js")]);
const cssMin = (await transform(css, { loader: "css", minify: true, target: objetivo })).code.trim();
const jsMin = (await transform(js, { loader: "js", minify: true, target: objetivo })).code.trim();
const fotosMin = (await transform(fotos, { loader: "js", minify: true, target: objetivo })).code.trim();

// primero se compacta el HTML y después se incrusta el código (para no tocar su contenido)
// fotos.js en línea en el <head>; app.js al final del <body> (equivale a defer)
const salida = html
  .replace(/<!--[\s\S]*?-->/g, "")
  .replace(/\n\s*/g, "\n")
  .replace(/>\n</g, "><")
  .replace('<link rel="stylesheet" href="css/estilos.css">', () => `<style>${cssMin}</style>`)
  .replace('<script src="fotos/fotos.js" defer></script>', () => `<script>${fotosMin}</script>`)
  .replace('<script src="js/app.js" defer></script>', "")
  .replace("</body>", () => `<script>${jsMin}</script></body>`);

if (salida.includes('href="css/') || salida.includes('src="js/')) throw new Error("No se incrustaron los recursos");

await rm(DIST, { recursive: true, force: true });
await mkdir(DIST, { recursive: true });
await writeFile(path.join(DIST, "index.html"), salida);
await writeFile(path.join(DIST, ".nojekyll"), ""); // GitHub Pages: servir los archivos tal cual
await cp(path.join(RAIZ, "assets"), path.join(DIST, "assets"), { recursive: true });
if (existsSync(path.join(RAIZ, "fotos/web"))) await cp(path.join(RAIZ, "fotos/web"), path.join(DIST, "fotos/web"), { recursive: true });

const kb = b => (b / 1024).toFixed(1) + " KB";
const fuente = Buffer.byteLength(html) + Buffer.byteLength(css) + Buffer.byteLength(js);
console.log(`docs/index.html: ${kb(Buffer.byteLength(salida))} (${kb(gzipSync(salida).length)} gzip) · fuente original ${kb(fuente)} en 3 archivos`);
