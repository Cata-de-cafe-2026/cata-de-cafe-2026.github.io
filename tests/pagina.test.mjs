// Pruebas de la página: responsividad, interacciones, fotos y accesibilidad básica.
// Ejecutar con:  npm test
import { test, before, after, describe } from "node:test";
import assert from "node:assert/strict";
import { mkdtemp, mkdir, cp, symlink, rm, readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { tmpdir } from "node:os";
import path from "node:path";
import { chromium, servir, abrir, recorrer } from "./utilidades.mjs";

const RAIZ = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const CAPTURAS = process.env.CAPTURAS; // carpeta opcional para guardar capturas
const N_FOTOS = 12;

const PANTALLAS = {
  "celular-320": { width: 320, height: 568, isMobile: true, hasTouch: true },
  "celular-375": { width: 375, height: 667, isMobile: true, hasTouch: true },
  "celular-390": { width: 390, height: 844, isMobile: true, hasTouch: true },
  "celular-430": { width: 430, height: 932, isMobile: true, hasTouch: true },
  "celular-horizontal": { width: 844, height: 390, isMobile: true, hasTouch: true },
  "tablet-768": { width: 768, height: 1024, isMobile: true, hasTouch: true },
  "tablet-horizontal": { width: 1024, height: 768, hasTouch: true },
  "portatil-1366": { width: 1366, height: 768 },
  "escritorio-1440": { width: 1440, height: 900 },
  "escritorio-1920": { width: 1920, height: 1080 },
  "monitor-2560": { width: 2560, height: 1440 },
};

let navegador, srvDist, srvRaiz, srvFotos, temporal;

before(async () => {
  // Proyecto de prueba con 12 fotos grandes y sobreexpuestas, procesadas con el script real
  temporal = await mkdtemp(path.join(tmpdir(), "cata-"));
  for (const d of ["index.html", "css", "js", "assets", "scripts", "fotos/fotos.js"]) await cp(path.join(RAIZ, d), path.join(temporal, d), { recursive: true });
  await symlink(path.join(RAIZ, "node_modules"), path.join(temporal, "node_modules"));
  await mkdir(path.join(temporal, "fotos/originales"), { recursive: true });
  const { default: sharp } = await import("sharp");
  for (let i = 0; i < N_FOTOS; i++) {
    const [w, h] = i % 3 === 0 ? [4000, 3000] : [3000, 4000];
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><rect width="100%" height="100%" fill="#f7f3ee"/>
      <circle cx="${w * .3}" cy="${h * .6}" r="${w * .2}" fill="#b48a64"/><circle cx="${w * .7}" cy="${h * .4}" r="${w * .15}" fill="#d9c7b0"/></svg>`;
    await sharp(Buffer.from(svg)).jpeg({ quality: 92 }).toFile(path.join(temporal, `fotos/originales/IMG_${1000 + i}.jpg`));
  }
  execFileSync("node", ["scripts/fotos.mjs"], { cwd: temporal, stdio: "pipe" });
  execFileSync("node", ["scripts/build.mjs"], { cwd: temporal, stdio: "pipe" });

  navegador = await chromium.launch();
  srvDist = await servir(path.join(RAIZ, "docs"));
  srvRaiz = await servir(RAIZ);
  srvFotos = await servir(path.join(temporal, "docs"));
});

after(async () => {
  await navegador?.close();
  srvDist?.cerrar(); srvRaiz?.cerrar(); srvFotos?.cerrar();
  if (temporal) await rm(temporal, { recursive: true, force: true });
});

/* ---------------- responsividad ---------------- */
describe("responsividad", () => {
  for (const [nombre, pantalla] of Object.entries(PANTALLAS)) {
    test(nombre, async () => {
      const { width, height, ...resto } = pantalla;
      const { ctx, pagina, errores } = await abrir(navegador, srvFotos.url, { viewport: { width, height }, ...resto });
      await recorrer(pagina);
      await pagina.evaluate(() => document.querySelectorAll(".revelar").forEach(e => e.classList.add("visible")));

      const r = await pagina.evaluate(() => {
        const vw = document.documentElement.clientWidth;
        const caja = s => document.querySelector(s)?.getBoundingClientRect();
        const choca = (a, b) => a && b && a.width && b.width && !(a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top);
        // elementos de contenido que se salen de la pantalla (las fotos panorámicas recortan a propósito)
        const fuera = [...document.querySelectorAll("main *, header *, footer *")]
          .filter(e => !e.closest(".momento, .colgantes, .visor, svg") && getComputedStyle(e).display !== "none")
          .filter(e => { const b = e.getBoundingClientRect(); return b.width && (b.right > vw + 1 || b.left < -1); })
          .map(e => e.className || e.tagName);
        const textoPequeno = [...document.querySelectorAll("p, li, button, span, h1, h2, h3, figcaption, cite, a")]
          .filter(e => e.offsetParent && e.childNodes.length && [...e.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()))
          .filter(e => parseFloat(getComputedStyle(e).fontSize) < 11).map(e => e.className || e.tagName);
        const conGuiones = [...document.querySelectorAll("body *")].filter(e => getComputedStyle(e).hyphens === "auto").map(e => e.className || e.tagName);
        const objetivosPequenos = [...document.querySelectorAll(".nota, .procesos__botones button, .opciones button, .contador__boton, .boton-oro, .boton-ver-mas, .tarjeta, .baja")]
          .filter(e => e.offsetParent).filter(e => { const b = e.getBoundingClientRect(); return b.height < 40 || b.width < 40; })
          .map(e => e.className);
        const adornos = [...document.querySelectorAll(".adorno")].map(e => e.getBoundingClientRect());
        // se mide el texto real (no la caja del bloque, que ocupa todo el ancho)
        const texto = s => { const r = document.createRange(); r.selectNodeContents(document.querySelector(s)); return r.getBoundingClientRect(); };
        const titulos = [".sobretitulo", ".presenta", ".titulo-cata", ".lema", ".portada__texto", ".dato-evento"].map(texto);
        return {
          scroll: document.documentElement.scrollWidth, vw, fuera, textoPequeno, objetivosPequenos, conGuiones,
          adornoSobreTitulo: adornos.some(a => titulos.some(t => choca(a, t))),
          portadaVisible: caja(".titulo-cata__cafe").bottom <= innerHeight + 2 || innerHeight < 500,
          imagenesRotas: [...document.images].filter(i => i.getAttribute("src") && i.complete && i.naturalWidth === 0).map(i => i.src),
        };
      });

      if (CAPTURAS) {
        await pagina.evaluate(() => scrollTo(0, 0));
        await pagina.screenshot({ path: path.join(CAPTURAS, `${nombre}.png`), fullPage: true });
      }
      await ctx.close();

      assert.equal(r.scroll, r.vw, `hay desplazamiento horizontal (${r.scroll}px en ${r.vw}px)`);
      assert.deepEqual(r.fuera, [], "elementos que se salen de la pantalla");
      assert.deepEqual(r.textoPequeno, [], "texto demasiado pequeño");
      assert.deepEqual(r.conGuiones, [], "hay palabras que se pueden cortar con guion");
      assert.deepEqual(r.objetivosPequenos, [], "botones demasiado pequeños para tocar");
      assert.equal(r.adornoSobreTitulo, false, "un adorno colgante tapa el título");
      assert.ok(r.portadaVisible, "el título 'café' no cabe en la primera pantalla");
      assert.deepEqual(r.imagenesRotas, [], "imágenes rotas");
      assert.deepEqual(errores, [], "errores en consola");
    });
  }
});

/* ---------------- interacciones ---------------- */
describe("interacciones", () => {
  for (const [nombre, opciones] of [["escritorio", {}], ["celular", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }]]) {
    test(`tarjetas, rueda, procesos y receta para casa (${nombre})`, async () => {
      const { ctx, pagina, errores } = await abrir(navegador, srvFotos.url, opciones);
      const tocar = async sel => { const el = pagina.locator(sel).first(); await el.scrollIntoViewIfNeeded(); opciones.hasTouch ? await el.tap() : await el.click(); };

      // tarjeta: gira y vuelve
      const t = pagina.locator(".tarjeta").first();
      await tocar(".tarjeta");
      assert.equal(await t.getAttribute("aria-pressed"), "true");
      await tocar(".tarjeta");
      assert.equal(await t.getAttribute("aria-pressed"), "false");

      // rueda de sabores
      await pagina.locator("#rueda").scrollIntoViewIfNeeded();
      await pagina.locator('.sector[data-i="0"]').dispatchEvent("click");
      assert.equal(await pagina.textContent("#familia"), "Frutal");
      assert.equal(await pagina.locator(".nota").count(), 6);
      for (const n of ["Fresa", "Mora", "Cereza"]) await tocar(`.nota:text-is("${n}")`);
      assert.equal(await pagina.textContent("#cuenta"), "3");
      assert.ok(await pagina.isVisible("#medalla"));
      // las notas elegidas se recuerdan al cambiar de familia
      await pagina.locator('.sector[data-i="3"]').dispatchEvent("click");
      assert.equal(await pagina.textContent("#familia"), "Dulce");
      await pagina.locator('.sector[data-i="0"]').dispatchEvent("click");
      assert.equal(await pagina.locator('.nota[aria-pressed="true"]').count(), 3);
      await tocar('.nota:text-is("Fresa")');
      assert.equal(await pagina.textContent("#cuenta"), "2");
      // teclado
      await pagina.locator('.sector[data-i="7"]').focus();
      await pagina.keyboard.press("Enter");
      assert.equal(await pagina.textContent("#familia"), "Herbal");

      // procesos
      await tocar('[data-proceso="natural"]');
      assert.equal(await pagina.textContent("#procesoTitulo"), "Natural");
      assert.equal(await pagina.locator('[data-proceso="natural"]').getAttribute("aria-selected"), "true");
      assert.equal((await pagina.locator(".medidor__fila span:last-child").allTextContents()).join(), "Suave,Alto,Alto,Alto");

      // receta para casa: arranca con 2 tazas, equilibrado, filtro
      assert.equal(await pagina.textContent("#gramos"), "24");
      assert.equal(await pagina.textContent("#agua"), "360");
      assert.match(await pagina.textContent("#cucharadas"), /3 ½ cucharadas/);
      assert.equal(await pagina.locator("#pasos li").count(), 4);
      assert.equal(await pagina.textContent("#reloj"), "3:00");
      await tocar('[data-cambio="1"]'); await tocar('[data-cambio="1"]');
      assert.equal(await pagina.textContent("#tazas"), "4");
      assert.equal(await pagina.textContent("#agua"), "720");
      assert.equal(await pagina.textContent("#gramos"), "48");
      assert.equal(await pagina.locator("#tazasDibujo svg").count(), 4);
      await tocar('[data-valor="13"]');
      assert.equal(await pagina.textContent("#gramos"), "55");
      for (let i = 0; i < 3; i++) await tocar('[data-cambio="-1"]');
      assert.equal(await pagina.textContent("#tazas"), "1", "no baja de 1 taza");
      assert.ok(await pagina.locator('[data-cambio="-1"]').isDisabled());
      assert.equal(await pagina.textContent("#gramos"), "14");
      // método: la prensa cambia molienda, pasos y temporizador; la eléctrica no tiene temporizador
      await tocar('[data-valor="prensa"]');
      assert.match(await pagina.textContent("#molienda"), /Gruesa/);
      assert.equal(await pagina.textContent("#reloj"), "4:00");
      await tocar('[data-valor="electrica"]');
      assert.ok(await pagina.isHidden("#temporizador"));
      await tocar('[data-valor="filtro"]');
      // temporizador: inicia, avanza, pausa y reinicia
            await tocar("#tempIniciar");
      assert.equal(await pagina.textContent("#tempIniciar"), "Pausar");
      await pagina.waitForTimeout(1300);
      assert.notEqual(await pagina.textContent("#reloj"), "3:00", "el reloj avanza");
      await tocar("#tempIniciar");
      assert.equal(await pagina.textContent("#tempIniciar"), "Continuar");
      await tocar("#tempReiniciar");
      assert.equal(await pagina.textContent("#reloj"), "3:00");

      await ctx.close();
      assert.deepEqual(errores, []);
    });
  }

  test("diseño dinámico: barra de progreso e inclinación 3D (solo con mouse)", async () => {
    const { ctx, pagina, errores } = await abrir(navegador, srvFotos.url);
    await pagina.evaluate(() => scrollTo(0, (document.documentElement.scrollHeight - innerHeight) / 2));
    await pagina.waitForTimeout(150);
    const escala = await pagina.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector(".progreso")).transform).a);
    assert.ok(escala > .4 && escala < .6, `la barra de progreso marca ${escala}`);
    const foto = pagina.locator(".galeria .foto").first();
    await foto.scrollIntoViewIfNeeded();
    const b = await foto.boundingBox();
    await pagina.mouse.move(b.x + b.width * .9, b.y + b.height * .1);
    await pagina.waitForTimeout(100);
    const ry = await foto.evaluate(el => parseFloat(el.style.getPropertyValue("--ry")));
    assert.ok(ry > 2, "la foto se inclina hacia el mouse");
    await ctx.close();
    assert.deepEqual(errores, []);

    const cel = await abrir(navegador, srvFotos.url, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    assert.equal(await cel.pagina.locator(".inclinable").count(), 0, "en pantallas táctiles no hay inclinación");
    await cel.ctx.close();
  });

  for (const [nombre, opciones, columnas] of [["escritorio", {}, 4], ["celular", { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true }, 2]]) {
    test(`galería: dos filas y botón "ver todas las fotos" (${nombre})`, async () => {
      const { ctx, pagina, errores } = await abrir(navegador, srvFotos.url, opciones);
      const visibles = () => pagina.locator("#galeriaGrid .foto:not([hidden])").count();
      assert.equal(await visibles(), columnas * 2, "se ven solo dos filas");
      const boton = pagina.locator("#verMas");
      await boton.scrollIntoViewIfNeeded();
      assert.ok(await boton.isVisible());
      assert.match(await boton.textContent(), new RegExp(`Ver todas las fotos \\(${N_FOTOS}\\)`));
      const caja = await boton.boundingBox();
      assert.ok(caja.height >= 52 && caja.width >= 220, "el botón es grande y llamativo");
      // las fotos ocultas no se descargan antes de tiempo
      await pagina.waitForTimeout(500);
      const ocultaCargada = await pagina.evaluate(() => [...document.querySelectorAll("#galeriaGrid .foto[hidden] img")].some(i => i.complete && i.naturalWidth));
      assert.equal(ocultaCargada, false);
      opciones.hasTouch ? await boton.tap() : await boton.click();
      assert.equal(await visibles(), N_FOTOS);
      assert.equal(await boton.getAttribute("aria-expanded"), "true");
      assert.match(await boton.textContent(), /Ver menos/);
      opciones.hasTouch ? await boton.tap() : await boton.click();
      assert.equal(await visibles(), columnas * 2);
      await ctx.close();
      assert.deepEqual(errores, []);
    });
  }

  test("visor de fotos: abrir, navegar, teclado y cerrar", async () => {
    const { ctx, pagina, errores } = await abrir(navegador, srvFotos.url);
    const primera = pagina.locator("#galeriaGrid .foto").first();
    await primera.scrollIntoViewIfNeeded();
    await primera.click();
    assert.ok(await pagina.isVisible("#visor"));
    assert.equal(await pagina.textContent(".visor__contador"), `1 / ${N_FOTOS}`);
    assert.equal(await pagina.evaluate(() => document.activeElement.className), "visor__cerrar");
    assert.equal(await pagina.evaluate(() => getComputedStyle(document.documentElement).overflow), "hidden");
    await pagina.keyboard.press("ArrowRight");
    assert.equal(await pagina.textContent(".visor__contador"), `2 / ${N_FOTOS}`);
    await pagina.click(".visor__flecha--izq");
    await pagina.click(".visor__flecha--izq");
    assert.equal(await pagina.textContent(".visor__contador"), `${N_FOTOS} / ${N_FOTOS}`);
    // la foto del visor usa la versión grande
    await pagina.waitForFunction(() => document.querySelector(".visor img").complete);
    assert.match(await pagina.evaluate(() => document.querySelector(".visor img").currentSrc), /-1600\.webp$/);
    // el foco no se escapa del visor
    for (let i = 0; i < 5; i++) await pagina.keyboard.press("Tab");
    assert.ok(await pagina.evaluate(() => document.querySelector("#visor").contains(document.activeElement)));
    await pagina.keyboard.press("Escape");
    assert.ok(await pagina.isHidden("#visor"));
    assert.equal(await pagina.evaluate(() => document.activeElement.dataset.i), "0", "el foco vuelve a la foto");
    // abrir con teclado
    await pagina.keyboard.press("Enter");
    assert.ok(await pagina.isVisible("#visor"));
    await pagina.click("#visor", { position: { x: 5, y: 300 } });
    assert.ok(await pagina.isHidden("#visor"), "clic en el fondo cierra");
    await ctx.close();
    assert.deepEqual(errores, []);
  });

  test("visor en celular: deslizar cambia de foto", async () => {
    const { ctx, pagina, errores } = await abrir(navegador, srvFotos.url, { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const f = pagina.locator("#galeriaGrid .foto").nth(2);
    await f.scrollIntoViewIfNeeded();
    await f.tap();
    assert.equal(await pagina.textContent(".visor__contador"), `3 / ${N_FOTOS}`);
    await pagina.evaluate(() => {
      const v = document.querySelector("#visor"), t = (x) => new Touch({ identifier: 1, target: v, clientX: x, clientY: 400 });
      v.dispatchEvent(new TouchEvent("touchstart", { touches: [t(300)], changedTouches: [t(300)], bubbles: true }));
      v.dispatchEvent(new TouchEvent("touchend", { touches: [], changedTouches: [t(120)], bubbles: true }));
    });
    assert.equal(await pagina.textContent(".visor__contador"), `4 / ${N_FOTOS}`);
    // los botones caben y no se montan sobre la foto
    const cajas = await pagina.evaluate(() => [".visor__flecha--izq", ".visor__flecha--der", ".visor__cerrar"].map(s => document.querySelector(s).getBoundingClientRect().toJSON()));
    for (const c of cajas) assert.ok(c.left >= 0 && c.right <= 390 && c.bottom <= 844);
    await ctx.close();
    assert.deepEqual(errores, []);
  });
});

/* ---------------- fotos y rendimiento ---------------- */
describe("fotos y rendimiento", () => {
  test("el script de fotos genera WebP livianos con medidas y miniatura", async () => {
    const lista = await readFile(path.join(temporal, "fotos/fotos.js"), "utf8");
    const FOTOS = new Function("window", lista + "; return window.FOTOS")({});
    assert.equal(FOTOS.length, N_FOTOS);
    for (const f of FOTOS) {
      assert.match(f.srcset, /-800\.webp 800w, .*-1600\.webp 1600w/);
      assert.ok(f.w >= 3000 && f.h >= 3000, "conserva las medidas originales");
      assert.ok(f.lqip.startsWith("data:image/webp;base64,") && f.lqip.length < 1200, "miniatura borrosa pequeña");
    }
    const { default: sharp } = await import("sharp");
    const m = await sharp(path.join(temporal, "fotos/web/01-1600.webp")).metadata();
    assert.equal(m.width, 1600);
    assert.equal(m.exif, undefined, "sin metadatos (GPS, cámara)");
  });

  test("los pies de foto escritos a mano se conservan al reprocesar", async () => {
    const archivo = path.join(temporal, "fotos/fotos.js");
    const { writeFile } = await import("node:fs/promises");
    await writeFile(archivo, (await readFile(archivo, "utf8")).replace('pie: ""', 'pie: "La mesa \\"lista\\""'));
    execFileSync("node", ["scripts/fotos.mjs"], { cwd: temporal, stdio: "pipe" });
    assert.match(await readFile(archivo, "utf8"), /original: "IMG_1000\.jpg", pie: "La mesa \\"lista\\""/);
  });

  test("solo se descargan las fotos cercanas y en el tamaño justo", async () => {
    const { ctx, pagina, errores } = await abrir(navegador, srvFotos.url, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true });
    const pedidas = () => pagina.evaluate(() => performance.getEntriesByType("resource").filter(r => r.name.includes("/fotos/web/")).map(r => r.name));
    await pagina.waitForTimeout(400);
    const alInicio = new Set((await pedidas()).map(u => u.replace(/-\d+\.webp$/, ""))).size;
    assert.ok(alInicio <= 4, `al abrir se bajan ${alInicio} fotos (deberían ser solo las cercanas)`);
    await recorrer(pagina, { volver: false });
    await pagina.waitForLoadState("networkidle");
    const todas = await pedidas();
    assert.ok(todas.length > alInicio);
    assert.ok(todas.every(u => u.endsWith("-800.webp")), "en celular basta la versión de 800 px: " + todas.filter(u => !u.endsWith("-800.webp")));
    await ctx.close();
    assert.deepEqual(errores, []);
  });

  test("la página publicada pesa poco y no hace peticiones extra", async () => {
    // se mide el código de la página, sin la lista de fotos (que crece con cada foto)
    const html = (await readFile(path.join(RAIZ, "docs/index.html"), "utf8")).replace(/<script>window\.FOTOS=[\s\S]*?<\/script>/, "");
    const { gzipSync } = await import("node:zlib");
    assert.ok(gzipSync(html).length < 25 * 1024, `HTML+CSS+JS comprimido: ${gzipSync(html).length} bytes`);
    const { ctx, pagina, errores } = await abrir(navegador, srvDist.url);
    const locales = await pagina.evaluate(() => performance.getEntriesByType("resource").map(r => r.name).filter(u => u.startsWith(location.origin) && !u.includes("/fotos/web/")));
    assert.deepEqual(locales, [], "CSS y JS van incrustados: ninguna petición aparte de las fotos");
    await ctx.close();
    assert.deepEqual(errores, []);
  });

  test("animación de destellos: barata y se pausa con la pestaña oculta", async () => {
    const { ctx, pagina, errores } = await abrir(navegador, srvDist.url);
    const cdp = await ctx.newCDPSession(pagina);
    await cdp.send("Performance.enable");
    const tiempo = async () => (await cdp.send("Performance.getMetrics")).metrics.find(m => m.name === "ScriptDuration").value;
    const t0 = await tiempo();
    await pagina.waitForTimeout(2000);
    const usoPorSegundo = (await tiempo() - t0) / 2;
    assert.ok(usoPorSegundo < .05, `la animación usa ${(usoPorSegundo * 100).toFixed(1)}% de CPU de scripts`);
    await pagina.evaluate(() => {
      Object.defineProperty(document, "hidden", { value: true, configurable: true });
      document.dispatchEvent(new Event("visibilitychange"));
    });
    const t1 = await tiempo();
    await pagina.waitForTimeout(800);
    assert.ok(await tiempo() - t1 < .002, "sigue animando con la pestaña oculta");
    await ctx.close();
    assert.deepEqual(errores, []);
  });
});

/* ---------------- casos especiales ---------------- */
describe("casos especiales", () => {
  test("sin fotos todavía: muestra marcos de espera, sin errores", async () => {
    const ctx = await navegador.newContext();
    const pagina = await ctx.newPage();
    const errores = [];
    pagina.on("pageerror", e => errores.push(e.message));
    await pagina.route("**/fotos/fotos.js", r => r.fulfill({ contentType: "text/javascript", body: "window.FOTOS=[];" }));
    await pagina.goto(srvRaiz.url);
    await recorrer(pagina);
    assert.equal(await pagina.locator("#galeriaGrid .foto--vacia").count(), 6);
    assert.equal(await pagina.locator("[data-foto].foto--vacia").count(), 11);
    // las fotos vacías no abren el visor
    await pagina.locator("#galeriaGrid .foto").first().click();
    assert.ok(await pagina.isHidden("#visor"));
    await ctx.close();
    assert.deepEqual(errores, []);
  });

  test("una foto que no existe muestra un aviso en vez de romperse", async () => {
    const ctx = await navegador.newContext();
    const pagina = await ctx.newPage();
    const errores = [];
    pagina.on("pageerror", e => errores.push(e.message));
    await pagina.route("**/fotos/fotos.js", r => r.fulfill({ contentType: "text/javascript", body: 'window.FOTOS=[{src:"fotos/no-existe.jpg",pie:"x"},null,{}];' }));
    await pagina.goto(srvRaiz.url);
    await pagina.locator("#galeriaGrid").scrollIntoViewIfNeeded();
    await pagina.waitForSelector("#galeriaGrid .foto--vacia");
    assert.match(await pagina.textContent("#galeriaGrid .foto"), /No se encontró/);
    assert.equal(await pagina.locator("#galeriaGrid .foto").count(), 1, "las entradas vacías se ignoran");
    await pagina.locator("#galeriaGrid .foto").click();
    assert.ok(await pagina.isHidden("#visor"), "una foto rota no abre el visor");
    await ctx.close();
    assert.deepEqual(errores, []);
  });

  test("con movimiento reducido todo el contenido es visible y sin animación", async () => {
    const { ctx, pagina, errores } = await abrir(navegador, srvFotos.url, { reducedMotion: "reduce" });
    await pagina.locator("#galeria").scrollIntoViewIfNeeded();
    await pagina.waitForTimeout(300);
    const r = await pagina.evaluate(() => ({
      anim: getComputedStyle(document.querySelector(".colgante")).animationName,
      opacidad: getComputedStyle(document.querySelector("#galeria .encabezado")).opacity,
    }));
    assert.equal(r.anim, "none");
    assert.equal(r.opacidad, "1");
    await ctx.close();
    assert.deepEqual(errores, []);
  });

  test("sin JavaScript el texto se ve igual", async () => {
    const ctx = await navegador.newContext({ javaScriptEnabled: false });
    const pagina = await ctx.newPage();
    await pagina.goto(srvDist.url);
    assert.equal(await pagina.evaluate(() => getComputedStyle(document.querySelector(".lema")).opacity), "1");
    await ctx.close();
  });

  test("accesibilidad básica: textos alternativos, nombres y orden de títulos", async () => {
    const { ctx, pagina, errores } = await abrir(navegador, srvFotos.url);
    const r = await pagina.evaluate(() => ({
      imgSinAlt: [...document.images].filter(i => !i.alt).length,
      botonesSinNombre: [...document.querySelectorAll("button, [role=button]")].filter(b => !(b.textContent.trim() || b.getAttribute("aria-label"))).length,
      h1: document.querySelectorAll("h1").length,
      idioma: document.documentElement.lang,
      ogImagen: document.querySelector('meta[property="og:image"]')?.content,
    }));
    assert.equal(r.imgSinAlt, 0);
    assert.equal(r.botonesSinNombre, 0);
    assert.equal(r.h1, 1);
    assert.equal(r.idioma, "es");
    // la imagen para compartir apunta a la dirección pública; se comprueba que el archivo exista en la página publicada
    assert.match(r.ogImagen, /^https:\/\/cata-de-cafe-2026\.github\.io\//);
    const og = await pagina.request.get(new URL(new URL(r.ogImagen).pathname.slice(1), srvFotos.url).href);
    assert.equal(og.status(), 200, "falta la imagen para compartir (assets/og.jpg)");
    await ctx.close();
    assert.deepEqual(errores, []);
  });
});
