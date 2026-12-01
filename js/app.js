(() => {
  "use strict";
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const FOTOS = Array.isArray(window.FOTOS) ? window.FOTOS : [];
  const reducido = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- fotos ---------- */
  const iconoTaza = '<svg viewBox="0 0 48 48"><path d="M8 20h26v8a12 12 0 0 1-12 12h-2A12 12 0 0 1 8 28z"/><path d="M34 23h3a5 5 0 0 1 0 10h-4"/><path d="M17 8c-2 3 2 5 0 8M24 6c-2 3 2 5 0 8"/></svg>';

  function llenarFoto(fig, foto, i) {
    fig.innerHTML = "";
    if (foto && foto.src) {
      const img = new Image();
      img.loading = "lazy";
      img.decoding = "async";
      img.src = foto.src;
      img.alt = foto.pie || "Momento de la cata de café";
      fig.appendChild(img);
      if (foto.pie && !fig.closest(".momento")) {
        const cap = document.createElement("figcaption");
        cap.textContent = foto.pie;
        fig.appendChild(cap);
      }
      img.onerror = () => { fig.classList.add("foto--vacia"); fig.innerHTML = `<span class="vacia">${iconoTaza}No se encontró ${foto.src}</span>`; };
    } else {
      fig.classList.add("foto--vacia");
      fig.innerHTML = `<span class="vacia">${iconoTaza}Foto ${i + 1}</span>`;
    }
  }

  $$("[data-foto]").forEach(fig => {
    const i = +fig.dataset.foto;
    if (!FOTOS.length) return llenarFoto(fig, null, i);
    // si hay menos fotos que espacios, se reutilizan en ciclo
    llenarFoto(fig, FOTOS[i % FOTOS.length], i);
  });

  const grid = $("#galeriaGrid");
  const lista = FOTOS.length ? FOTOS : Array.from({ length: 6 }, () => null);
  lista.forEach((foto, i) => {
    const fig = document.createElement("figure");
    fig.className = "foto revelar";
    fig.tabIndex = foto ? 0 : -1;
    llenarFoto(fig, foto, i);
    if (foto) {
      fig.addEventListener("click", () => abrirVisor(i));
      fig.addEventListener("keydown", e => { if (e.key === "Enter") abrirVisor(i); });
    }
    grid.appendChild(fig);
  });

  /* visor */
  const visor = $("#visor");
  let actual = 0;
  function mostrar(i) {
    actual = (i + FOTOS.length) % FOTOS.length;
    const f = FOTOS[actual];
    $("img", visor).src = f.src;
    $("img", visor).alt = f.pie || "";
    $("figcaption", visor).textContent = f.pie || "";
    $("figcaption", visor).hidden = !f.pie;
  }
  function abrirVisor(i) { mostrar(i); visor.hidden = false; document.body.style.overflow = "hidden"; $(".visor__cerrar").focus(); }
  function cerrarVisor() { visor.hidden = true; document.body.style.overflow = ""; }
  $(".visor__cerrar").onclick = cerrarVisor;
  $(".visor__flecha--izq").onclick = () => mostrar(actual - 1);
  $(".visor__flecha--der").onclick = () => mostrar(actual + 1);
  visor.addEventListener("click", e => { if (e.target === visor) cerrarVisor(); });
  addEventListener("keydown", e => {
    if (visor.hidden) return;
    if (e.key === "Escape") cerrarVisor();
    if (e.key === "ArrowLeft") mostrar(actual - 1);
    if (e.key === "ArrowRight") mostrar(actual + 1);
  });
  let toqueX = null;
  visor.addEventListener("touchstart", e => { toqueX = e.touches[0].clientX; }, { passive: true });
  visor.addEventListener("touchend", e => {
    if (toqueX === null) return;
    const dx = e.changedTouches[0].clientX - toqueX;
    if (Math.abs(dx) > 50) mostrar(actual + (dx < 0 ? 1 : -1));
    toqueX = null;
  });

  /* ---------- revelado al hacer scroll ---------- */
  const obs = new IntersectionObserver(entradas => {
    entradas.forEach(en => { if (en.isIntersecting) { en.target.classList.add("visible"); obs.unobserve(en.target); } });
  }, { threshold: .15, rootMargin: "0px 0px -40px 0px" });
  $$(".revelar, .linea li").forEach((el, i) => {
    if (el.closest(".portada")) el.style.transitionDelay = (i * .12) + "s";
    obs.observe(el);
  });

  /* índice lateral */
  const enlaces = $$(".indice a");
  const secciones = enlaces.map(a => $(a.getAttribute("href")));
  const obsIndice = new IntersectionObserver(entradas => {
    entradas.forEach(en => {
      if (en.isIntersecting) {
        enlaces.forEach(a => a.classList.toggle("activo", a.getAttribute("href") === "#" + en.target.id));
      }
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  secciones.forEach(s => s && obsIndice.observe(s));

  /* parallax de los momentos */
  const momentos = $$(".momento");
  function parallax() {
    const h = innerHeight;
    momentos.forEach(m => {
      const r = m.getBoundingClientRect();
      if (r.bottom < 0 || r.top > h) return;
      const p = (r.top + r.height / 2 - h / 2) / h;
      m.style.setProperty("--parallax", (p * -60).toFixed(1) + "px");
    });
  }
  if (!reducido) { addEventListener("scroll", parallax, { passive: true }); parallax(); }

  /* ---------- tarjetas ---------- */
  $$(".tarjeta").forEach(t => t.addEventListener("click", () => {
    t.setAttribute("aria-pressed", t.getAttribute("aria-pressed") === "true" ? "false" : "true");
  }));

  /* ---------- rueda de sabores ---------- */
  const FAMILIAS = [
    { n: "Frutal", c: "#c9875f", d: "Frutas rojas, de hueso o tropicales. Muy típico de los cafés de altura.", notas: ["Fresa", "Mora", "Cereza", "Durazno", "Mango", "Uva"] },
    { n: "Cítrico", c: "#e6c36c", d: "La acidez brillante que se siente en los costados de la lengua.", notas: ["Limón", "Mandarina", "Naranja", "Toronja"] },
    { n: "Floral", c: "#d9b9a4", d: "Aromas delicados que se sienten sobre todo en la nariz.", notas: ["Jazmín", "Azahar", "Rosa", "Manzanilla"] },
    { n: "Dulce", c: "#e3c08a", d: "El dulzor natural del grano: nada de azúcar añadida.", notas: ["Panela", "Caramelo", "Miel", "Vainilla", "Melaza"] },
    { n: "Chocolate", c: "#9b6b4b", d: "Del cacao amargo al chocolate con leche. Un clásico colombiano.", notas: ["Cacao", "Chocolate oscuro", "Chocolate con leche"] },
    { n: "Nueces", c: "#b98f62", d: "Notas tostadas y redondas que le dan calidez a la taza.", notas: ["Almendra", "Avellana", "Maní", "Nuez"] },
    { n: "Especiado", c: "#a8754e", d: "Especias cálidas, perfectas para una mañana de diciembre.", notas: ["Canela", "Clavo", "Nuez moscada", "Pimienta"] },
    { n: "Herbal", c: "#8fa585", d: "Notas verdes y frescas, como una hierba recién cortada.", notas: ["Hierbabuena", "Té negro", "Hierba fresca"] },
  ];
  const TOTAL = FAMILIAS.reduce((s, f) => s + f.notas.length, 0);
  const elegidas = new Set();
  const svg = $("#ruedaSvg");
  const NS = "http://www.w3.org/2000/svg";
  const R1 = 92, R2 = 196, paso = 2 * Math.PI / FAMILIAS.length;
  const punto = (r, a) => [r * Math.sin(a), -r * Math.cos(a)];

  [R1 - 8, R2 + 10].forEach(r => {
    const c = document.createElementNS(NS, "circle");
    c.setAttribute("r", r); c.setAttribute("class", "anillo"); svg.appendChild(c);
  });
  FAMILIAS.forEach((f, i) => {
    const a0 = i * paso + .012, a1 = (i + 1) * paso - .012;
    const [x0, y0] = punto(R2, a0), [x1, y1] = punto(R2, a1), [x2, y2] = punto(R1, a1), [x3, y3] = punto(R1, a0);
    const g = document.createElementNS(NS, "g");
    g.setAttribute("class", "sector");
    g.setAttribute("tabindex", "0");
    g.setAttribute("role", "button");
    g.setAttribute("aria-label", f.n);
    const p = document.createElementNS(NS, "path");
    p.setAttribute("d", `M${x0},${y0} A${R2},${R2} 0 0 1 ${x1},${y1} L${x2},${y2} A${R1},${R1} 0 0 0 ${x3},${y3} Z`);
    p.setAttribute("fill", f.c);
    const am = (a0 + a1) / 2, [tx, ty] = punto((R1 + R2) / 2, am);
    let rot = am * 180 / Math.PI;
    if (rot > 90 && rot < 270) rot += 180;
    const t = document.createElementNS(NS, "text");
    t.setAttribute("x", tx); t.setAttribute("y", ty);
    t.setAttribute("text-anchor", "middle"); t.setAttribute("dominant-baseline", "middle");
    t.setAttribute("transform", `rotate(${rot} ${tx} ${ty})`);
    t.textContent = f.n;
    g.append(p, t);
    g.addEventListener("click", () => elegirFamilia(i));
    g.addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); elegirFamilia(i); } });
    svg.appendChild(g);
  });

  function elegirFamilia(i) {
    const f = FAMILIAS[i];
    $$(".sector", svg).forEach((g, j) => g.classList.toggle("activo", j === i));
    svg.classList.add("hay-activo");
    $("#familia").textContent = f.n;
    $("#familia").style.color = f.c;
    $("#descripcion").textContent = f.d;
    const cont = $("#notas");
    cont.innerHTML = "";
    f.notas.forEach((n, k) => {
      const b = document.createElement("button");
      b.className = "nota";
      b.textContent = n;
      b.style.animationDelay = (k * .05) + "s";
      b.setAttribute("aria-pressed", elegidas.has(n));
      b.onclick = () => {
        elegidas.has(n) ? elegidas.delete(n) : elegidas.add(n);
        b.setAttribute("aria-pressed", elegidas.has(n));
        actualizarCuenta();
      };
      cont.appendChild(b);
    });
  }
  function actualizarCuenta() {
    const c = $("#cuenta");
    c.textContent = elegidas.size;
    c.classList.remove("pulso"); void c.offsetWidth; c.classList.add("pulso");
    const m = $("#medalla");
    const n = elegidas.size;
    let txt = "";
    if (n >= 12) txt = "Paladar de catador profesional. ¡Impresionante!";
    else if (n >= 7) txt = "Tienes un paladar curioso y entrenado.";
    else if (n >= 3) txt = "¡Vas muy bien! Cada taza te enseñará algo nuevo.";
    m.hidden = !txt;
    m.textContent = txt ? `${txt} (${n} de ${TOTAL} notas)` : "";
  }

  /* ---------- procesos ---------- */
  const PROCESOS = {
    lavado: { t: "Lavado", d: "Se retira la pulpa y el mucílago con agua antes de secar el grano. Es el proceso tradicional en Colombia: da tazas limpias, brillantes y con una acidez muy clara.", m: { Acidez: 85, Dulzor: 60, Cuerpo: 55, "Notas frutales": 45 } },
    honey: { t: "Honey", d: "Se quita la pulpa pero se deja secar el grano con parte de su mucílago, esa capa pegajosa que parece miel. El resultado es más dulce y redondo.", m: { Acidez: 65, Dulzor: 85, Cuerpo: 70, "Notas frutales": 65 } },
    natural: { t: "Natural", d: "La cereza entera se seca al sol con el grano adentro. El fruto le transfiere sus azúcares: tazas intensas, con mucho cuerpo y notas a fruta madura.", m: { Acidez: 50, Dulzor: 90, Cuerpo: 85, "Notas frutales": 95 } },
  };
  const medidores = $("#medidores");
  Object.keys(PROCESOS.lavado.m).forEach(k => {
    medidores.insertAdjacentHTML("beforeend",
      `<div class="medidor"><div class="medidor__fila"><span>${k}</span><span data-v="${k}"></span></div><div class="medidor__barra"><i data-b="${k}" style="width:0"></i></div></div>`);
  });
  function elegirProceso(clave) {
    const p = PROCESOS[clave];
    $$(".procesos__botones button").forEach(b => b.setAttribute("aria-selected", b.dataset.proceso === clave));
    $("#procesoTitulo").textContent = p.t;
    $("#procesoTexto").textContent = p.d;
    Object.entries(p.m).forEach(([k, v]) => {
      medidores.querySelector(`[data-b="${k}"]`).style.width = v + "%";
      medidores.querySelector(`[data-v="${k}"]`).textContent = v >= 80 ? "Alto" : v >= 60 ? "Medio" : "Suave";
    });
  }
  $$(".procesos__botones button").forEach(b => b.onclick = () => elegirProceso(b.dataset.proceso));
  elegirProceso("lavado");

  /* ---------- calculadora ---------- */
  const ML_TAZA = 180;
  let ratio = 15;
  const tazaSvg = '<svg viewBox="0 0 48 48"><path class="vapor" d="M19 10c-2 3 2 5 0 8M26 8c-2 3 2 5 0 8"/><path d="M8 22h26v6a12 12 0 0 1-12 12h-2A12 12 0 0 1 8 28z"/><path d="M34 24h3a4.5 4.5 0 0 1 0 9h-4"/><path d="M5 43h34"/></svg>';
  function calcular() {
    const n = +$("#tazas").value;
    const agua = n * ML_TAZA;
    $("#agua").textContent = agua;
    $("#gramos").textContent = Math.round(agua / ratio);
    const d = $("#tazasDibujo");
    if (d.children.length !== n) d.innerHTML = tazaSvg.repeat(n);
  }
  $("#tazas").addEventListener("input", calcular);
  $$(".calculadora__perfil button").forEach(b => b.onclick = () => {
    $$(".calculadora__perfil button").forEach(x => x.setAttribute("aria-checked", x === b));
    ratio = +b.dataset.ratio;
    calcular();
  });
  calcular();

  /* ---------- destellos dorados (bokeh) ---------- */
  const cv = $("#destellos"), ctx = cv.getContext("2d");
  let W, H, puntos = [];
  function medir() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const n = Math.round(Math.min(90, W * H / 16000));
    puntos = Array.from({ length: n }, () => ({
      x: Math.random() * W, y: Math.random() * H,
      r: Math.random() < .12 ? 2 + Math.random() * 3.5 : .5 + Math.random() * 1.4,
      v: .08 + Math.random() * .25, f: Math.random() * Math.PI * 2, s: .005 + Math.random() * .02,
    }));
  }
  function dibujar() {
    ctx.clearRect(0, 0, W, H);
    for (const p of puntos) {
      p.f += p.s; p.y -= p.v; p.x += Math.sin(p.f) * .15;
      if (p.y < -10) { p.y = H + 10; p.x = Math.random() * W; }
      const a = .25 + Math.sin(p.f) * .25 + .25;
      const g = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 3);
      g.addColorStop(0, `rgba(245,214,150,${a})`);
      g.addColorStop(1, "rgba(245,214,150,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(p.x, p.y, p.r * 3, 0, Math.PI * 2); ctx.fill();
    }
    if (!reducido) requestAnimationFrame(dibujar);
  }
  medir(); dibujar();
  addEventListener("resize", medir);
})();
