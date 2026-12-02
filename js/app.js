(() => {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const FOTOS = Array.isArray(window.FOTOS) ? window.FOTOS.filter(f => f && f.src) : [];
  const reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ================= FOTOS ================= */
  const TAZA = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M8 20h26v8a12 12 0 0 1-12 12h-2A12 12 0 0 1 8 28z"/><path d="M34 23h3a5 5 0 0 1 0 10h-4"/><path d="M17 8c-2 3 2 5 0 8M24 6c-2 3 2 5 0 8"/></svg>';

  function vacia(fig, texto) {
    fig.classList.add("foto--vacia");
    if ("i" in fig.dataset) { delete fig.dataset.i; fig.removeAttribute("role"); fig.removeAttribute("aria-label"); fig.removeAttribute("tabindex"); }
    fig.style.backgroundImage = "";
    fig.innerHTML = `<span class="vacia">${TAZA}${texto}</span>`;
  }

  // sizes: cuánto ocupa la foto en pantalla, para que el navegador baje la variante justa
  function llenarFoto(fig, foto, n, { sizes = "(max-width: 760px) 50vw, 33vw", prioridad = false, pie = true } = {}) {
    if (!foto) return vacia(fig, `Foto ${n + 1}`);
    if (foto.lqip) fig.style.backgroundImage = `url("${foto.lqip}")`;
    const img = document.createElement("img");
    img.decoding = "async";
    img.loading = prioridad ? "eager" : "lazy";
    img.alt = foto.pie || `Momento de la cata de café, foto ${n + 1}`;
    if (foto.w && foto.h) { img.width = foto.w; img.height = foto.h; }
    if (foto.srcset) { img.srcset = foto.srcset; img.sizes = sizes; }
    img.addEventListener("load", () => img.classList.add("cargada"), { once: true });
    img.addEventListener("error", () => vacia(fig, `No se encontró<br>${foto.src.replace(/[<>&"]/g, "")}`), { once: true });
    img.src = foto.src;
    fig.replaceChildren(img);
    if (pie && foto.pie) {
      const cap = document.createElement("figcaption");
      cap.textContent = foto.pie;
      fig.append(cap);
    }
  }

  $$("[data-foto]").forEach(fig => {
    const n = +fig.dataset.foto;
    const panorama = !!fig.closest(".momento");
    llenarFoto(fig, FOTOS.length ? FOTOS[n % FOTOS.length] : null, n, {
      sizes: panorama ? "100vw" : fig.classList.contains("foto--alta") ? "(max-width: 760px) 100vw, 38vw" : undefined,
      pie: !panorama,
    });
  });

  /* galería (un solo listener para todas las fotos) */
  const grid = $("#galeriaGrid");
  const frag = document.createDocumentFragment();
  (FOTOS.length ? FOTOS : Array(6).fill(null)).forEach((foto, i) => {
    const fig = document.createElement("figure");
    fig.className = "foto revelar";
    if (foto) {
      fig.tabIndex = 0;
      fig.dataset.i = i;
      fig.setAttribute("role", "button");
      fig.setAttribute("aria-label", `Ver foto ${i + 1} en grande`);
    }
    llenarFoto(fig, foto, i, { sizes: "(max-width: 480px) 50vw, (max-width: 1024px) 33vw, 290px" });
    frag.append(fig);
  });
  grid.append(frag);
  const abrirDesde = e => {
    const fig = e.target.closest("[data-i]");
    if (fig && (e.type === "click" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); abrirVisor(+fig.dataset.i, fig); }
  };
  grid.addEventListener("click", abrirDesde);
  grid.addEventListener("keydown", abrirDesde);

  /* galería recogida: solo las dos primeras filas, el resto detrás del botón "Ver todas las fotos".
     Las fotos ocultas no se descargan hasta que se piden (carga diferida + display:none). */
  const figuras = [...grid.children];
  const caja = $("#galeriaMas"), verMas = $("#verMas"), verMasTexto = $("#verMasTexto"), nota = $("#galeriaNota");
  let abierta = false;
  function limitarGaleria() {
    const columnas = getComputedStyle(grid).gridTemplateColumns.split(" ").filter(Boolean).length || 1;
    const visibles = abierta ? figuras.length : columnas * 2;
    const ocultas = Math.max(0, figuras.length - visibles);
    figuras.forEach((f, i) => { f.hidden = i >= visibles; });
    grid.classList.toggle("galeria--recogida", !abierta && ocultas > 0);
    caja.hidden = !abierta && ocultas === 0;
    verMasTexto.textContent = abierta ? "Ver menos fotos" : `Ver todas las fotos (${figuras.length})`;
    nota.textContent = abierta ? "" : `Hay ${ocultas} fotos más de la mañana esperándote`;
    verMas.setAttribute("aria-expanded", abierta);
    verMas.classList.toggle("boton-ver-mas--abierto", abierta);
  }
  verMas.addEventListener("click", () => {
    const antes = figuras.filter(f => !f.hidden).length;
    abierta = !abierta;
    limitarGaleria();
    if (abierta) {
      figuras.slice(antes).forEach((f, k) => f.style.setProperty("--retraso", (k % 4) * .08 + "s"));
      figuras[antes]?.focus({ preventScroll: true });
    } else {
      $("#galeria").scrollIntoView({ behavior: reducido ? "auto" : "smooth" });
    }
  });
  let tGaleria;
  addEventListener("resize", () => { clearTimeout(tGaleria); tGaleria = setTimeout(limitarGaleria, 150); });
  limitarGaleria();

  /* ================= VISOR ================= */
  const visor = $("#visor");
  const vImg = $("img", visor), vCap = $("figcaption", visor), vCont = $(".visor__contador", visor);
  let actual = 0, origen = null;

  function mostrar(i) {
    actual = (i + FOTOS.length) % FOTOS.length;
    const f = FOTOS[actual];
    vImg.removeAttribute("srcset");
    if (f.srcset) { vImg.srcset = f.srcset; vImg.sizes = "100vw"; }
    vImg.src = f.src;
    vImg.alt = f.pie || `Foto ${actual + 1}`;
    vCap.textContent = f.pie || "";
    vCap.hidden = !f.pie;
    vCont.textContent = `${actual + 1} / ${FOTOS.length}`;
    // precarga la siguiente
    const sig = FOTOS[(actual + 1) % FOTOS.length];
    if (sig && sig !== f) { const p = new Image(); if (sig.srcset) { p.srcset = sig.srcset; p.sizes = "100vw"; } p.src = sig.src; }
  }
  function abrirVisor(i, desde) {
    origen = desde || document.activeElement;
    mostrar(i);
    visor.hidden = false;
    document.documentElement.style.overflow = "hidden";
    $(".visor__cerrar", visor).focus();
  }
  function cerrarVisor() {
    visor.hidden = true;
    document.documentElement.style.overflow = "";
    origen?.focus?.();
  }
  visor.addEventListener("click", e => {
    if (e.target === visor || e.target.closest(".visor__cerrar")) cerrarVisor();
    else if (e.target.closest(".visor__flecha--izq")) mostrar(actual - 1);
    else if (e.target.closest(".visor__flecha--der")) mostrar(actual + 1);
  });
  document.addEventListener("keydown", e => {
    if (visor.hidden) return;
    if (e.key === "Escape") cerrarVisor();
    else if (e.key === "ArrowLeft") mostrar(actual - 1);
    else if (e.key === "ArrowRight") mostrar(actual + 1);
    else if (e.key === "Tab") { // mantener el foco dentro del visor
      const b = $$("button", visor), [pri, ult] = [b[0], b[b.length - 1]];
      if (e.shiftKey && document.activeElement === pri) { e.preventDefault(); ult.focus(); }
      else if (!e.shiftKey && document.activeElement === ult) { e.preventDefault(); pri.focus(); }
    }
  });
  let toqueX = null;
  visor.addEventListener("touchstart", e => { toqueX = e.touches[0].clientX; }, { passive: true });
  visor.addEventListener("touchend", e => {
    if (toqueX === null) return;
    const dx = e.changedTouches[0].clientX - toqueX;
    if (Math.abs(dx) > 50) mostrar(actual + (dx < 0 ? 1 : -1));
    toqueX = null;
  }, { passive: true });

  /* ================= SCROLL ================= */
  const obs = new IntersectionObserver(entradas => {
    for (const en of entradas) if (en.isIntersecting) { en.target.classList.add("visible"); obs.unobserve(en.target); }
  }, { threshold: .12, rootMargin: "0px 0px -40px 0px" });
  $$(".portada .revelar").forEach((el, i) => { el.style.transitionDelay = i * .12 + "s"; });
  // en rejillas los elementos aparecen en cascada, no todos a la vez
  $$(".tarjetas, .galeria, .tira-fotos, .par-fotos, .linea").forEach(grupo =>
    [...grupo.children].forEach((el, i) => el.style.setProperty("--retraso", (i % 4) * .1 + "s")));
  $$(".revelar, .linea li").forEach(el => obs.observe(el));

  /* barra dorada de progreso de lectura */
  const progreso = document.createElement("div");
  progreso.className = "progreso";
  progreso.setAttribute("aria-hidden", "true");
  document.body.append(progreso);
  let progresoPendiente = false;
  const pintarProgreso = () => {
    progresoPendiente = false;
    const max = document.documentElement.scrollHeight - innerHeight;
    progreso.style.transform = `scaleX(${max > 0 ? Math.min(1, scrollY / max) : 0})`;
  };
  addEventListener("scroll", () => { if (!progresoPendiente) { progresoPendiente = true; requestAnimationFrame(pintarProgreso); } }, { passive: true });
  pintarProgreso();

  /* movimiento con el mouse (solo en computador y si no se pidió menos movimiento):
     las fotos y tarjetas se inclinan en 3D y la portada tiene profundidad */
  if (!reducido && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    const inclinar = (el, e) => {
      const r = el.getBoundingClientRect();
      const x = (e.clientX - r.left) / r.width - .5, y = (e.clientY - r.top) / r.height - .5;
      el.style.setProperty("--ry", (x * 8).toFixed(2) + "deg");
      el.style.setProperty("--rx", (y * -8).toFixed(2) + "deg");
    };
    document.addEventListener("pointermove", e => {
      const el = e.target.closest?.(".inclinable");
      if (el) requestAnimationFrame(() => inclinar(el, e));
    }, { passive: true });
    document.addEventListener("pointerout", e => {
      const el = e.target.closest?.(".inclinable");
      if (el && !el.contains(e.relatedTarget)) { el.style.setProperty("--rx", "0deg"); el.style.setProperty("--ry", "0deg"); }
    });
    $$(".tira-fotos .foto, .par-fotos .foto, .galeria .foto, .tarjeta").forEach(el => el.classList.add("inclinable"));

    const portada = $(".portada");
    portada.addEventListener("pointermove", e => requestAnimationFrame(() => {
      portada.style.setProperty("--mx", (e.clientX / innerWidth - .5).toFixed(3));
      portada.style.setProperty("--my", (e.clientY / innerHeight - .5).toFixed(3));
    }), { passive: true });
  }

  /* índice lateral */
  const enlaces = $$(".indice a");
  const obsIndice = new IntersectionObserver(entradas => {
    for (const en of entradas) if (en.isIntersecting)
      enlaces.forEach(a => a.classList.toggle("activo", a.hash === "#" + en.target.id));
  }, { rootMargin: "-45% 0px -50% 0px" });
  enlaces.forEach(a => { const s = $(a.hash); if (s) obsIndice.observe(s); });

  /* parallax: solo calcula los momentos visibles y una vez por frame */
  if (!reducido) {
    const visibles = new Set();
    let pendiente = false;
    const parallax = () => {
      pendiente = false;
      const h = innerHeight;
      for (const m of visibles) {
        const r = m.getBoundingClientRect();
        m.style.setProperty("--parallax", ((r.top + r.height / 2 - h / 2) / h * -60).toFixed(1) + "px");
      }
    };
    const pedir = () => { if (!pendiente && visibles.size) { pendiente = true; requestAnimationFrame(parallax); } };
    const obsMom = new IntersectionObserver(entradas => {
      for (const en of entradas) en.isIntersecting ? visibles.add(en.target) : visibles.delete(en.target);
      pedir();
    });
    $$(".momento").forEach(m => obsMom.observe(m));
    addEventListener("scroll", pedir, { passive: true });
  }

  /* ================= TARJETAS ================= */
  $(".tarjetas").addEventListener("click", e => {
    const t = e.target.closest(".tarjeta");
    if (t) t.setAttribute("aria-pressed", t.getAttribute("aria-pressed") !== "true");
  });

  /* ================= RUEDA DE SABORES ================= */
  const FAMILIAS = [
    ["Frutal", "#c9875f", "Frutas rojas, de hueso o tropicales. Muy típico de los cafés de altura.", "Fresa,Mora,Cereza,Durazno,Mango,Uva"],
    ["Cítrico", "#e6c36c", "La acidez brillante que se siente en los costados de la lengua.", "Limón,Mandarina,Naranja,Toronja"],
    ["Floral", "#d9b9a4", "Aromas delicados que se sienten sobre todo en la nariz.", "Jazmín,Azahar,Rosa,Manzanilla"],
    ["Dulce", "#e3c08a", "El dulzor natural del grano: nada de azúcar añadida.", "Panela,Caramelo,Miel,Vainilla,Melaza"],
    ["Chocolate", "#9b6b4b", "Del cacao amargo al chocolate con leche. Un clásico colombiano.", "Cacao,Chocolate oscuro,Chocolate con leche"],
    ["Nueces", "#b98f62", "Notas tostadas y redondas que le dan calidez a la taza.", "Almendra,Avellana,Maní,Nuez"],
    ["Especiado", "#a8754e", "Especias cálidas, perfectas para una mañana de diciembre.", "Canela,Clavo,Nuez moscada,Pimienta"],
    ["Herbal", "#8fa585", "Notas verdes y frescas, como una hierba recién cortada.", "Hierbabuena,Té negro,Hierba fresca"],
  ].map(([n, c, d, notas]) => ({ n, c, d, notas: notas.split(",") }));
  const TOTAL = FAMILIAS.reduce((s, f) => s + f.notas.length, 0);
  const elegidas = new Set();
  const svg = $("#ruedaSvg");
  const R1 = 92, R2 = 196, PASO = 2 * Math.PI / FAMILIAS.length;
  const pt = (r, a) => `${(r * Math.sin(a)).toFixed(2)},${(-r * Math.cos(a)).toFixed(2)}`;

  svg.innerHTML = `<circle class="anillo" r="${R1 - 8}"/><circle class="anillo" r="${R2 + 10}"/>` +
    FAMILIAS.map((f, i) => {
      const a0 = i * PASO + .012, a1 = (i + 1) * PASO - .012, am = (a0 + a1) / 2;
      const [tx, ty] = pt((R1 + R2) / 2, am).split(",");
      let rot = am * 180 / Math.PI; if (rot > 90 && rot < 270) rot += 180;
      return `<g class="sector" data-i="${i}" tabindex="0" role="button" aria-label="${f.n}">` +
        `<path fill="${f.c}" d="M${pt(R2, a0)}A${R2},${R2} 0 0 1 ${pt(R2, a1)}L${pt(R1, a1)}A${R1},${R1} 0 0 0 ${pt(R1, a0)}Z"/>` +
        `<text x="${tx}" y="${ty}" text-anchor="middle" dominant-baseline="middle" transform="rotate(${rot.toFixed(1)} ${tx} ${ty})">${f.n}</text></g>`;
    }).join("");

  const sectores = $$(".sector", svg);
  const elegirDesde = e => {
    const g = e.target.closest(".sector");
    if (g && (e.type === "click" || e.key === "Enter" || e.key === " ")) { e.preventDefault(); elegirFamilia(+g.dataset.i); }
  };
  svg.addEventListener("click", elegirDesde);
  svg.addEventListener("keydown", elegirDesde);

  const notasEl = $("#notas"), cuentaEl = $("#cuenta"), medallaEl = $("#medalla");
  function elegirFamilia(i) {
    const f = FAMILIAS[i];
    sectores.forEach((g, j) => { g.classList.toggle("activo", j === i); g.setAttribute("aria-pressed", j === i); });
    svg.classList.add("hay-activo");
    $("#familia").textContent = f.n;
    $("#familia").style.color = f.c;
    $("#descripcion").textContent = f.d;
    notasEl.innerHTML = f.notas.map((n, k) =>
      `<button class="nota" type="button" aria-pressed="${elegidas.has(n)}" style="animation-delay:${k * .05}s">${n}</button>`).join("");
  }
  notasEl.addEventListener("click", e => {
    const b = e.target.closest(".nota");
    if (!b) return;
    const n = b.textContent;
    elegidas.has(n) ? elegidas.delete(n) : elegidas.add(n);
    b.setAttribute("aria-pressed", elegidas.has(n));
    const c = elegidas.size;
    cuentaEl.textContent = c;
    cuentaEl.classList.remove("pulso"); void cuentaEl.offsetWidth; cuentaEl.classList.add("pulso");
    const txt = c >= 12 ? "Paladar de catador profesional. ¡Impresionante!"
      : c >= 7 ? "Tienes un paladar curioso y entrenado."
      : c >= 3 ? "¡Vas muy bien! Cada taza te enseñará algo nuevo." : "";
    medallaEl.hidden = !txt;
    medallaEl.textContent = txt && `${txt} (${c} de ${TOTAL} notas)`;
  });

  /* ================= PROCESOS ================= */
  const PROCESOS = {
    lavado: ["Lavado", "Se retira la pulpa y el mucílago con agua antes de secar el grano. Es el proceso tradicional en Colombia: da tazas limpias, brillantes y con una acidez muy clara.", [85, 60, 55, 45]],
    honey: ["Honey", "Se quita la pulpa pero se deja secar el grano con parte de su mucílago, esa capa pegajosa que parece miel. El resultado es más dulce y redondo.", [65, 85, 70, 65]],
    natural: ["Natural", "La cereza entera se seca al sol con el grano adentro. El fruto le transfiere sus azúcares: tazas intensas, con mucho cuerpo y notas a fruta madura.", [50, 90, 85, 95]],
  };
  const EJES = ["Acidez", "Dulzor", "Cuerpo", "Notas frutales"];
  const medidores = $("#medidores");
  medidores.innerHTML = EJES.map(k =>
    `<div class="medidor"><div class="medidor__fila"><span>${k}</span><span></span></div><div class="medidor__barra"><i></i></div></div>`).join("");
  const filas = $$(".medidor", medidores).map(m => [m.querySelector(".medidor__fila span:last-child"), m.querySelector("i")]);
  const botonesProceso = $$(".procesos__botones button");
  function elegirProceso(clave) {
    const [t, d, vals] = PROCESOS[clave];
    botonesProceso.forEach(b => b.setAttribute("aria-selected", b.dataset.proceso === clave));
    $("#procesoTitulo").textContent = t;
    $("#procesoTexto").textContent = d;
    vals.forEach((v, k) => {
      filas[k][1].style.transform = `scaleX(${v / 100})`;
      filas[k][0].textContent = v >= 80 ? "Alto" : v >= 60 ? "Medio" : "Suave";
    });
  }
  $(".procesos__botones").addEventListener("click", e => { const b = e.target.closest("button"); if (b) elegirProceso(b.dataset.proceso); });
  elegirProceso("lavado");

  /* ================= RECETA PARA CASA =================
     Tres preguntas (tazas, intensidad, método) → receta con cantidades, pasos y temporizador. */
  const ML_TAZA = 180, G_CUCHARADA = 7;
  const METODOS = {
    prensa: { molienda: "Gruesa, como sal marina", segundos: 240, pasos: [
      "Calienta el agua hasta que hierva y déjala reposar 30 segundos.",
      "Pon el café molido en la prensa y vierte toda el agua.",
      "Revuelve suave, tapa sin bajar el émbolo y espera 4 minutos.",
      "Baja el émbolo despacio y sirve de inmediato."] },
    filtro: { molienda: "Media, como azúcar", segundos: 180, pasos: [
      "Moja el filtro con agua caliente y bota esa agua.",
      "Pon el café y vierte solo un poco de agua para humedecerlo. Espera 30 segundos.",
      "Vierte el resto del agua en círculos lentos, del centro hacia afuera.",
      "En unos 3 minutos el café termina de pasar: sírvelo."] },
    electrica: { molienda: "Media, como azúcar", segundos: 0, pasos: [
      "Pon un filtro de papel en la cafetera y agrega el café molido.",
      "Llena el depósito con la cantidad de agua de tu receta.",
      "Enciéndela: ella se encarga del tiempo y la temperatura.",
      "Sirve apenas termine; recalentado, el café pierde su aroma."] },
  };
  const receta = { tazas: 2, intensidad: 15, metodo: "filtro" };
  const TAZA_VAPOR = '<svg viewBox="0 0 48 48"><path class="vapor" d="M19 10c-2 3 2 5 0 8M26 8c-2 3 2 5 0 8"/><path d="M8 22h26v6a12 12 0 0 1-12 12h-2A12 12 0 0 1 8 28z"/><path d="M34 24h3a4.5 4.5 0 0 1 0 9h-4"/><path d="M5 43h34"/></svg>';
  const tazasEl = $("#tazas"), dibujo = $("#tazasDibujo");
  // 3.5 → "3 ½", 0.5 → "½"
  const fraccion = n => { const e = Math.floor(n); return n - e ? (e ? `${e} ½` : "½") : `${e}`; };

  function pintarReceta() {
    const { tazas, intensidad, metodo } = receta, m = METODOS[metodo];
    const agua = tazas * ML_TAZA, gramos = Math.round(agua / intensidad);
    tazasEl.textContent = tazas;
    $$(".contador__boton").forEach(b => { b.disabled = (+b.dataset.cambio < 0 && tazas <= 1) || (+b.dataset.cambio > 0 && tazas >= 8); });
    while (dibujo.children.length < tazas) dibujo.insertAdjacentHTML("beforeend", TAZA_VAPOR);
    while (dibujo.children.length > tazas) dibujo.lastElementChild.remove();
    $("#agua").textContent = agua;
    $("#gramos").textContent = gramos;
    $("#cucharadas").textContent = `unas ${fraccion(Math.max(.5, Math.round(gramos / G_CUCHARADA * 2) / 2))} cucharadas soperas rasas`;
    $("#molienda").textContent = m.molienda;
    $("#tiempo").textContent = m.segundos ? `${m.segundos / 60} minutos` : "lo marca la cafetera";
    $("#pasos").innerHTML = m.pasos.map(p => `<li>${p}</li>`).join("");
    reiniciarTemporizador();
  }
  $(".contador").addEventListener("click", e => {
    const b = e.target.closest("[data-cambio]");
    if (!b) return;
    receta.tazas = Math.min(8, Math.max(1, receta.tazas + +b.dataset.cambio));
    pintarReceta();
  });
  $$(".receta .opciones").forEach(grupo => grupo.addEventListener("click", e => {
    const b = e.target.closest("[data-valor]");
    if (!b) return;
    $$("[data-valor]", grupo).forEach(x => x.setAttribute("aria-checked", x === b));
    const clave = grupo.dataset.grupo;
    receta[clave] = clave === "intensidad" ? +b.dataset.valor : b.dataset.valor;
    pintarReceta();
  }));

  /* temporizador con aro dorado */
  const aro = $("#aro"), reloj = $("#reloj"), tIniciar = $("#tempIniciar"), tReiniciar = $("#tempReiniciar"), tAviso = $("#tempAviso");
  const PERIMETRO = 2 * Math.PI * 52;
  aro.style.strokeDasharray = PERIMETRO;
  let restante = 0, total = 0, finEn = 0, intervalo = 0;
  const formato = seg => { const s = Math.ceil(seg); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; };
  function pintarReloj() {
    reloj.textContent = formato(Math.max(0, restante));
    aro.style.strokeDashoffset = total ? PERIMETRO * (1 - restante / total) : 0;
  }
  function detener() { clearInterval(intervalo); intervalo = 0; }
  function reiniciarTemporizador() {
    detener();
    total = restante = METODOS[receta.metodo].segundos;
    $("#temporizador").hidden = !total;
    tIniciar.textContent = "Iniciar temporizador";
    tReiniciar.hidden = true;
    tAviso.textContent = "";
    pintarReloj();
  }
  tIniciar.addEventListener("click", () => {
    if (intervalo) { // pausar
      detener();
      restante = (finEn - Date.now()) / 1000;
      tIniciar.textContent = "Continuar";
      return;
    }
    if (restante <= 0) restante = total;
    finEn = Date.now() + restante * 1000;
    tIniciar.textContent = "Pausar";
    tReiniciar.hidden = false;
    tAviso.textContent = "";
    intervalo = setInterval(() => {
      restante = (finEn - Date.now()) / 1000;
      if (restante <= 0) {
        restante = 0; detener();
        tIniciar.textContent = "Iniciar de nuevo";
        tAviso.textContent = "¡Listo! Sirve y disfruta tu café.";
        navigator.vibrate?.([200, 100, 200]);
      }
      pintarReloj();
    }, 250);
  });
  tReiniciar.addEventListener("click", reiniciarTemporizador);
  pintarReceta();

  /* ================= DESTELLOS DORADOS =================
     Un solo sprite pre-renderizado (en vez de un degradado por partícula y por frame),
     menos partículas en pantallas pequeñas y pausa cuando la pestaña no está visible. */
  const cv = $("#destellos"), ctx = cv.getContext("2d", { alpha: true });
  const sprite = document.createElement("canvas");
  sprite.width = sprite.height = 64;
  {
    const s = sprite.getContext("2d"), g = s.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(245,214,150,1)"); g.addColorStop(.25, "rgba(245,214,150,.55)"); g.addColorStop(1, "rgba(245,214,150,0)");
    s.fillStyle = g; s.fillRect(0, 0, 64, 64);
  }
  let W = 0, H = 0, puntos = [], raf = 0;
  function medir() {
    const dpr = Math.min(devicePixelRatio || 1, 1.5);
    if (W === innerWidth && Math.abs(H - innerHeight) < 120) return; // ignora la barra del navegador móvil
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(W < 760 ? 34 : 80, W * H / 16000));
    puntos = Array.from({ length: n }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: Math.random() < .12 ? 2 + Math.random() * 3.5 : .5 + Math.random() * 1.4,
      v: .08 + Math.random() * .25, f: Math.random() * 6.28, s: .005 + Math.random() * .02,
    }));
  }
  function dibujar() {
    ctx.clearRect(0, 0, W, H);
    for (const p of puntos) {
      p.f += p.s; p.y -= p.v; p.x += Math.sin(p.f) * .15;
      if (p.y < -12) { p.y = H + 12; p.x = Math.random() * W; }
      const d = p.r * 6;
      ctx.globalAlpha = .5 + Math.sin(p.f) * .25;
      ctx.drawImage(sprite, p.x - d / 2, p.y - d / 2, d, d);
    }
    raf = reducido ? 0 : requestAnimationFrame(dibujar);
  }
  medir(); dibujar();
  let tRes;
  addEventListener("resize", () => { clearTimeout(tRes); tRes = setTimeout(() => { medir(); if (reducido) dibujar(); }, 150); });
  document.addEventListener("visibilitychange", () => {
    if (reducido) return;
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) dibujar();
  });
})();
