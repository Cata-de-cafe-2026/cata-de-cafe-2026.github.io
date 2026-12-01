// Servidor estático mínimo + navegador para las pruebas.
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

const require = createRequire(import.meta.url);
let playwright;
try { playwright = require("playwright"); } catch { playwright = require("@playwright/test"); }
export const { chromium } = playwright;

const TIPOS = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".jpg": "image/jpeg", ".png": "image/png" };

export function servir(raiz) {
  return new Promise(ok => {
    const srv = createServer(async (req, res) => {
      const ruta = decodeURIComponent(new URL(req.url, "http://x").pathname);
      const archivo = path.join(raiz, ruta.endsWith("/") ? ruta + "index.html" : ruta);
      if (!archivo.startsWith(raiz)) { res.writeHead(403).end(); return; }
      try {
        await stat(archivo);
        res.writeHead(200, { "content-type": TIPOS[path.extname(archivo)] || "application/octet-stream" });
        res.end(await readFile(archivo));
      } catch { res.writeHead(404).end(); }
    });
    srv.listen(0, "127.0.0.1", () => ok({ url: `http://127.0.0.1:${srv.address().port}/`, cerrar: () => srv.close() }));
  });
}

/** Abre la página, registra errores y bloquea Google Fonts si no hay red (las pruebas no dependen de ella). */
export async function abrir(navegador, url, opciones = {}) {
  const ctx = await navegador.newContext({ viewport: { width: 1440, height: 900 }, ...opciones });
  const pagina = await ctx.newPage();
  const errores = [];
  pagina.on("pageerror", e => errores.push(e.message));
  pagina.on("console", m => { if (m.type() === "error" && !/fonts\.(googleapis|gstatic)/.test(m.text())) errores.push(m.text()); });
  pagina.on("requestfailed", r => { if (!/fonts\.(googleapis|gstatic)/.test(r.url())) errores.push("falló " + r.url()); });
  await pagina.goto(url, { waitUntil: "load" });
  await pagina.evaluate(() => document.fonts.ready);
  return { ctx, pagina, errores };
}

/** Recorre la página como una persona (dispara cargas diferidas y revelados) y vuelve arriba. */
export async function recorrer(pagina, { volver = true } = {}) {
  await pagina.evaluate(async volver => {
    const espera = ms => new Promise(r => setTimeout(r, ms));
    for (let y = 0; y < document.documentElement.scrollHeight; y += innerHeight * .8) { scrollTo(0, y); await espera(120); }
    await espera(300);
    if (volver) scrollTo(0, 0);
  }, volver);
}
