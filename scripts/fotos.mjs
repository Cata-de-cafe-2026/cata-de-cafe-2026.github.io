// Procesa las fotos originales para la web.
//   Entrada:  fotos/originales/*.jpg|jpeg|png|webp|tif
//   Salida:   fotos/web/NN-800.webp y NN-1600.webp  +  fotos/fotos.js
// Corrige la rotación y la exposición, quita metadatos (GPS incluido),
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

// fotos/orden.txt (una foto por línea, con o sin extensión; lo que va tras # se ignora):
//   _DSC5725            → va en ese lugar
//   _DSC5816 luz=1.3    → además se aclara un 30 % extra
//   - _DSC5844          → no se publica
// Las fotos no listadas van después, en orden alfabético (en una cámara, el orden en que se tomaron).
const todos = (await readdir(ORIG)).filter(f => EXT.test(f))
  .sort((a, b) => a.localeCompare(b, "es", { numeric: true }));
const sinExt = f => f.replace(/\.[^.]+$/, "").toLowerCase();
const ORDEN = path.join(RAIZ, "fotos/orden.txt");
const lineas = existsSync(ORDEN)
  ? (await readFile(ORDEN, "utf8")).split("\n").map(l => l.replace(/#.*/, "").trim()).filter(Boolean)
  : [];
const excluidas = lineas.filter(l => l.startsWith("-")).map(l => sinExt(l.slice(1).trim()));
const luz = {};
const preferidas = lineas.filter(l => !l.startsWith("-")).map(l => {
  const [nombre, ...opciones] = l.split(/\s+/);
  for (const o of opciones) { const m = o.match(/^luz=([\d.]+)$/); if (m) luz[sinExt(nombre)] = +m[1]; }
  return sinExt(nombre);
});
const faltan = [...preferidas, ...excluidas].filter(n => !todos.some(f => sinExt(f) === n));
if (faltan.length) console.warn("Aviso: en fotos/orden.txt hay fotos que no existen:", faltan.join(", "));
const archivos = [
  ...preferidas.map(n => todos.find(f => sinExt(f) === n)).filter(Boolean),
  ...todos.filter(f => !preferidas.includes(sinExt(f))),
].filter(f => !excluidas.includes(sinExt(f)));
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

// Corrección automática de exposición, foto por foto.
// Estira los niveles (punto negro/blanco) y aplica una curva gamma para llevar
// el brillo medio a un valor estándar: rescata las fotos oscuras y baja las quemadas.
const BRILLO_OBJETIVO = 0.42;
function corregirExposicion(px) {
  const hist = new Uint32Array(256);
  for (let i = 0; i < px.length; i += 3) hist[Math.round(.2126 * px[i] + .7152 * px[i + 1] + .0722 * px[i + 2])]++;
  const total = px.length / 3;
  const percentil = q => { let acc = 0; for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc >= total * q) return v; } return 255; };
  const negro = Math.min(percentil(.005), 20);
  const blanco = Math.max(percentil(.995), 90);
  const estirar = v => Math.min(1, Math.max(0, (v - negro) / (blanco - negro)));
  let suma = 0;
  for (let v = 0; v < 256; v++) suma += hist[v] * estirar(v);
  const media = suma / total;
  const gamma = media > .35 && media < .5 ? 1 : Math.min(1.8, Math.max(.35, Math.log(BRILLO_OBJETIVO) / Math.log(Math.max(media, .001))));
  const lut = new Uint8Array(256);
  for (let v = 0; v < 256; v++) lut[v] = Math.round(255 * Math.pow(estirar(v), gamma));
  for (let i = 0; i < px.length; i++) px[i] = lut[px[i]];
  return { mediaAntes: percentil(.5) / 255, gamma };
}

// Conserva el detalle (luminancia) a resolución completa y toma el color de una versión suavizada:
// elimina las manchas magenta/verdes típicas de una foto oscura aclarada.
async function quitarRuidoDeColor(px, { width, height }, gamma) {
  const suave = await sharp(px, { raw: { width, height, channels: 3 } })
    .resize(Math.round(width / 16)).resize(width, height, { kernel: "cubic" }).raw().toBuffer();
  const Y = (b, i) => .2126 * b[i] + .7152 * b[i + 1] + .0722 * b[i + 2];
  // cuanto más hubo que aclarar, menos color confiable queda en la foto
  const color = gamma < .45 ? .3 : gamma < .6 ? .6 : .85;
  for (let i = 0; i < px.length; i += 3) {
    const y = Y(px, i), ys = Y(suave, i);
    for (let c = 0; c < 3; c++) px[i + c] = Math.max(0, Math.min(255, y + (suave[i + c] - ys) * color));
  }
}

const salida = [];
for (const [i, nombre] of archivos.entries()) {
  const id = String(i + 1).padStart(2, "0");
  const ruta = path.join(ORIG, nombre);
  const meta = await sharp(ruta).metadata();
  const girada = (meta.orientation || 1) >= 5;
  const [width, height] = girada ? [meta.height, meta.width] : [meta.width, meta.height];

  // se trabaja sobre la versión grande ya reducida (rápido y suficiente para la web)
  const { data, info } = await sharp(ruta, { failOn: "none" }).rotate()
    .resize({ width: ANCHOS.at(-1), withoutEnlargement: true }).removeAlpha().raw()
    .toBuffer({ resolveWithObject: true });
  const { gamma } = corregirExposicion(data);
  const raw = { raw: { width: info.width, height: info.height, channels: 3 } };
  if (gamma < .7) await quitarRuidoDeColor(data, info, gamma); // al aclarar mucho aparece ruido de color
  const extra = luz[sinExt(nombre)];
  if (extra) { // luz extra pedida a mano: curva que aclara los medios tonos sin quemar los blancos
    const curva = Uint8Array.from({ length: 256 }, (_, v) => Math.round(255 * Math.pow(v / 255, 1 / Math.max(.3, Math.min(3, extra)))));
    for (let k = 0; k < data.length; k++) data[k] = curva[data[k]];
  }
  let base = sharp(data, raw);
  if (gamma < .6) base = sharp(await base.median(3).raw().toBuffer(), raw);

  const srcset = [];
  for (const w of ANCHOS) {
    const ancho = Math.min(w, info.width);
    const archivo = `fotos/web/${id}-${w}.webp`;
    await base.clone().resize({ width: ancho }).webp({ quality: w > 1000 ? 72 : 70, effort: 5 }).toFile(path.join(RAIZ, archivo));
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
  process.stdout.write(`\r${i + 1}/${archivos.length} ${nombre} (exposición: gamma ${gamma.toFixed(2)})            `);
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
