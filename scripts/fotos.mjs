// Procesa las fotos originales para la web.
//   Entrada:  fotos/originales/*.jpg|jpeg|png|webp|tif
//   Salida:   fotos/web/NN-800.webp y NN-1600.webp  +  fotos/fotos.js
// Corrige la rotación del celular/cámara, quita metadatos (GPS incluido),
// comprime a WebP y crea una miniatura borrosa para la carga progresiva.
// Los pies de foto ya escritos en fotos/fotos.js se conservan.
import sharp from "sharp";
import { readdir, mkdir, rm, readFile, writeFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import path from "node:path";

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const ORIG = path.join(RAIZ, "fotos/originales");
const WEB = path.join(RAIZ, "fotos/web");
const LISTA = path.join(RAIZ, "fotos/fotos.js");
const ANCHOS = [800, 1600];
const EXT = /\.(jpe?g|png|webp|tiff?)$/i;

if (!existsSync(ORIG)) {
  console.log("No existe fotos/originales/: no hay fotos que procesar.");
  process.exit(0);
}

const archivos = (await readdir(ORIG)).filter(f => EXT.test(f))
  .sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
if (!archivos.length) {
  console.log("fotos/originales/ está vacía.");
  process.exit(0);
}

// conservar pies de foto escritos a mano
const pies = {};
if (existsSync(LISTA)) {
  const txt = await readFile(LISTA, "utf8");
  for (const m of txt.matchAll(/original:\s*"([^"]+)"[^}]*?pie:\s*"((?:[^"\\]|\\.)*)"/g)) pies[m[1]] = JSON.parse(`"${m[2]}"`);
}

await rm(WEB, { recursive: true, force: true });
await mkdir(WEB, { recursive: true });

const salida = [];
for (const [i, nombre] of archivos.entries()) {
  const id = String(i + 1).padStart(2, "0");
  const base = sharp(path.join(ORIG, nombre), { failOn: "none" }).rotate();
  const { width, height } = await base.clone().toBuffer({ resolveWithObject: true }).then(r => r.info);
  const srcset = [];
  for (const w of ANCHOS) {
    const ancho = Math.min(w, width);
    const archivo = `fotos/web/${id}-${w}.webp`;
    await base.clone().resize({ width: ancho, withoutEnlargement: true })
      .webp({ quality: w > 1000 ? 72 : 70, effort: 5 }).toFile(path.join(RAIZ, archivo));
    srcset.push(`${archivo} ${ancho}w`);
  }
  const lqip = await base.clone().resize(24).blur(1).webp({ quality: 40 }).toBuffer();
  salida.push({
    original: nombre,
    src: `fotos/web/${id}-${ANCHOS[0]}.webp`,
    srcset: srcset.join(", "),
    w: width, h: height,
    lqip: `data:image/webp;base64,${lqip.toString("base64")}`,
    pie: pies[nombre] ?? "",
  });
  process.stdout.write(`\r${i + 1}/${archivos.length} ${nombre}            `);
}

const js = `/*
  ARCHIVO GENERADO por "npm run fotos" a partir de fotos/originales/.
  Puedes editar a mano solo el campo "pie" (pie de foto): se conserva
  la próxima vez que proceses las fotos.

  Orden en la página: 1-3 "El viaje" · 4 pantalla completa · 5-6 "Compartir"
  · 7-8 "El ritual" · 9 pantalla completa · todas en la galería.
*/
window.FOTOS = [
${salida.map(f => `  { original: ${JSON.stringify(f.original)}, pie: ${JSON.stringify(f.pie)},
    src: ${JSON.stringify(f.src)}, srcset: ${JSON.stringify(f.srcset)},
    w: ${f.w}, h: ${f.h}, lqip: ${JSON.stringify(f.lqip)} },`).join("\n")}
];
`;
await writeFile(LISTA, js);
console.log(`\n${salida.length} fotos listas en fotos/web/ y fotos/fotos.js actualizado.`);
