/* Story map runtime: builds the chapters from config.js, drives the MapLibre map with scrollama,
   and handles the chapter menu and the code/figure pop-out. */
(function () {
  const D = window.TOD_DATA.layers;
  const $ = (sel) => document.querySelector(sel);
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const bullet = ([label, color]) => `<span class="bullet ${color}">${label}</span>`;

  // ---------------------------------------------------------------- story DOM
  const story = $("#story"), menuList = $("#menu-list");
  config.chapters.forEach((ch, i) => {
    const step = el("section", `step ${ch.alignment}`);
    step.id = ch.id; step.dataset.index = i;
    if (ch.alignment === "full") {
      step.appendChild(el("div", "cover",
        `<h1>${config.title}: ${config.subtitle}</h1><p class="sub">Could New York City find 700,000 homes within a 15-minute walk of the rail stations it already has?</p>` +
        `<div class="by">${config.byline}</div><div class="scroll-hint">Scroll</div>`));
    } else {
      const card = el("div", "card");
      card.appendChild(el("div", "bullet-row", `${bullet(ch.bullet)}<span>${ch.navTitle}</span>`));
      (ch.text || []).forEach(t => card.appendChild(el("p", null, t)));
      if (ch.links) card.appendChild(el("div", "links", ch.links.map(l => `<a href="${l.href}">${l.label} →</a>`).join("")));
      if (ch.popout) {
        const b = el("button", "popout-button", "More details");
        b.addEventListener("click", () => openPopout(ch.popout));
        card.appendChild(b);
      }
      step.appendChild(card);
    }
    story.appendChild(step);

    const li = el("li");
    li.innerHTML = `<a href="#${ch.id}">${bullet(ch.bullet)}<span>${ch.navTitle}</span></a>`;
    li.firstChild.addEventListener("click", (e) => { e.preventDefault(); closeMenu(); document.getElementById(ch.id).scrollIntoView({ behavior: "smooth" }); });
    menuList.appendChild(li);
  });

  // ---------------------------------------------------------------- menu
  const menuBtn = $("#menu-button"), menu = $("#menu"), scrim = $("#menu-scrim");
  function openMenu() { menu.classList.add("open"); menuBtn.classList.add("open"); scrim.classList.add("on"); menuBtn.setAttribute("aria-expanded", "true"); menu.setAttribute("aria-hidden", "false"); }
  function closeMenu() { menu.classList.remove("open"); menuBtn.classList.remove("open"); scrim.classList.remove("on"); menuBtn.setAttribute("aria-expanded", "false"); menu.setAttribute("aria-hidden", "true"); }
  menuBtn.addEventListener("click", () => menu.classList.contains("open") ? closeMenu() : openMenu());
  scrim.addEventListener("click", closeMenu);

  // ---------------------------------------------------------------- pop-out
  const popout = $("#popout"), figPane = $("#popout-figure"), codeEl = $("#popout-code code");
  function showTab(name) {
    popout.querySelectorAll(".tab").forEach(t => t.classList.toggle("active", t.dataset.tab === name));
    popout.querySelectorAll(".pane").forEach(p => p.classList.toggle("active", p.id === `popout-${name}`));
  }
  function openPopout(p) {
    // title, figure and caption, then the pop-out's own paragraphs (same body style as the chapter cards)
    figPane.innerHTML = `<div class="pop-title">${p.title}</div>`
      + (p.figure ? `<img src="${p.figure}" alt="${p.title}"><div class="caption">${p.caption || ""}</div>` : "")
      + (p.text && p.text.length ? `<div class="pop-text">${p.text.map(t => `<p>${t}</p>`).join("")}</div>` : "");
    codeEl.textContent = p.code || "";
    codeEl.removeAttribute("data-highlighted");
    if (window.hljs) hljs.highlightElement(codeEl);
    showTab(p.figure ? "figure" : "code");
    popout.classList.add("open"); popout.setAttribute("aria-hidden", "false");
    document.documentElement.classList.add("popout-open");      // freezes the story behind the panel
    popout.querySelector(".popout-body").scrollTop = 0;
  }
  function closePopout() {
    popout.classList.remove("open"); popout.setAttribute("aria-hidden", "true");
    document.documentElement.classList.remove("popout-open");
  }
  popout.querySelectorAll(".tab").forEach(t => t.addEventListener("click", () => showTab(t.dataset.tab)));
  $("#popout-close").addEventListener("click", closePopout);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closePopout(); closeMenu(); } });

  // ---------------------------------------------------------------- map
  if (config.accessToken && window.mapboxgl) mapboxgl.accessToken = config.accessToken;
  const first = config.chapters[0].location;
  let map = null, mapReady = false;
  // Interactive like a story map: drag to pan, buttons or double-click to zoom. The wheel keeps scrolling the story
  // (scroll zoom off), and cooperative gestures let one finger scroll the page on touch screens while two fingers move the map.
  try {
    map = new maplibregl.Map({
      container: "map", style: config.style, center: first.center, zoom: first.zoom, pitch: first.pitch, bearing: first.bearing,
      interactive: true, scrollZoom: false, cooperativeGestures: true, doubleClickZoom: true, attributionControl: true,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: true, visualizePitch: true }), "top-right");
    map.addControl(mapButton("reset", "Return to this chapter's view", () => { if (current && current.location) map.flyTo({ ...current.location, duration: 1200, essential: true }); }), "top-right");
    window.storyMap = map;
  } catch (err) {
    console.warn("map unavailable (no WebGL?); the story still scrolls", err);
  }

  // a one-button MapLibre control
  function mapButton(kind, title, onClick) {
    return { onAdd() {
      const box = el("div", "maplibregl-ctrl maplibregl-ctrl-group");
      const btn = el("button", `story-ctrl story-ctrl-${kind}`); btn.type = "button"; btn.title = title; btn.setAttribute("aria-label", title);
      btn.addEventListener("click", () => onClick(btn)); box.appendChild(btn); this._box = box; return box;
    }, onRemove() { this._box.remove(); } };
  }

  const BLUE = "#0062CF", GREEN = "#009952", PINK = "#ee7fac", PURPLE = "#9A38A1", ORANGE = "#EB6800";
  // paint property that carries each layer's opacity
  const opacityProp = { walksheds: "fill-opacity", "walksheds-line": "line-opacity", stations: "circle-opacity", parks: "fill-opacity",
    reserved: "fill-opacity", historic: "fill-opacity", airport: "fill-opacity", ridership: "fill-opacity" };

  if (map) map.on("load", () => {
    const src = (name, data) => map.addSource(name, { type: "geojson", data });
    src("walksheds", D.walksheds); src("stations", D.stations); src("parks", D.parks); src("reserved", D.reserved);
    src("historic", D.historic); src("airport", D.airport);
    // draw order, bottom to top: walksheds first, then the carve-out layers (parks, reserved land, historic districts,
    // airport surfaces) on top of them, then the ridership choropleth and the station dots
    map.addLayer({ id: "walksheds", type: "fill", source: "walksheds", paint: { "fill-color": BLUE, "fill-opacity": 0 } });
    map.addLayer({ id: "walksheds-line", type: "line", source: "walksheds", paint: { "line-color": BLUE, "line-width": 0.8, "line-opacity": 0 } });
    map.addLayer({ id: "parks", type: "fill", source: "parks", paint: { "fill-color": GREEN, "fill-opacity": 0 } });
    map.addLayer({ id: "reserved", type: "fill", source: "reserved", paint: { "fill-color": PINK, "fill-opacity": 0 } });
    map.addLayer({ id: "historic", type: "fill", source: "historic", paint: { "fill-color": PURPLE, "fill-opacity": 0 } });
    map.addLayer({ id: "airport", type: "fill", source: "airport",
      paint: { "fill-color": ORANGE, "fill-opacity": 0, "fill-outline-color": ORANGE } });
    map.addLayer({ id: "ridership", type: "fill", source: "walksheds", paint: {
      "fill-color": ["case", ["==", ["typeof", ["get", "ridership_change_pct"]], "number"],
        ["interpolate", ["linear"], ["get", "ridership_change_pct"], 0, "#dce9fb", 25, BLUE, 55, "#001f5c"], "#d9d9d9"],
      "fill-opacity": 0, "fill-outline-color": "#ffffff" } });
    map.addLayer({ id: "stations", type: "circle", source: "stations", paint: {
      "circle-radius": ["interpolate", ["linear"], ["zoom"], 9, 1.5, 13, 4], "circle-color": "#111111",
      "circle-stroke-color": "#ffffff", "circle-stroke-width": 1, "circle-opacity": 0, "circle-stroke-opacity": 0 } });
    mapReady = true;
    enter(current || config.chapters[0], true);      // re-apply whichever chapter the reader is on
  });

  function setOpacity(id, value, ms = 600) {
    if (!mapReady || !map.getLayer(id)) return;
    map.setPaintProperty(id, opacityProp[id], value, { duration: ms });
    if (id === "stations") map.setPaintProperty(id, "circle-stroke-opacity", value);
  }

  // ---------------------------------------------------------------- chapters
  const backdrop = $("#backdrop");
  let current = null;
  function enter(ch, immediate) {
    current = ch;
    document.querySelectorAll(".step").forEach(s => s.classList.toggle("active", s.id === ch.id));
    menuList.querySelectorAll("a").forEach(a => a.classList.toggle("active", a.getAttribute("href") === `#${ch.id}`));
    if (ch.location && mapReady) {
      const target = { ...ch.location, duration: immediate ? 0 : 2200, essential: true };
      immediate ? map.jumpTo(ch.location) : map.flyTo(target);
    }
    config.layers.forEach(name => {
      const v = (ch.layers && ch.layers[name]) || 0;
      setOpacity(name, v);
      if (name === "walksheds") setOpacity("walksheds-line", v ? Math.min(1, v + 0.4) : 0);
    });
    if (ch.background) { backdrop.style.backgroundImage = `url("${ch.background}")`; backdrop.classList.add("on"); }
    else backdrop.classList.remove("on");
  }

  // the story scrolls whether or not the map is up
  enter(config.chapters[0], true);
  const scroller = scrollama();
  scroller.setup({ step: ".step", offset: 0.5 })
    .onStepEnter(({ element }) => enter(config.chapters[+element.dataset.index]));
  window.addEventListener("resize", scroller.resize);

  // deep links: ?chapter=<id> jumps to a chapter, &popout=1 opens its code/figure panel
  const params = new URLSearchParams(location.search);
  const start = config.chapters.find(c => c.id === params.get("chapter"));
  if (start) {
    setTimeout(() => {
      document.getElementById(start.id).scrollIntoView({ behavior: "instant", block: "start" });
      enter(start, true);
      if (params.get("popout") && start.popout) openPopout(start.popout);
    }, 300);
  }
})();
