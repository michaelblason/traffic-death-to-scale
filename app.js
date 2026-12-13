/* Shown to scale — one person icon = one death. Horizontal scroll. */
(() => {
  "use strict";

  // responsive sizing: shorter screens use smaller blocks so they fit vertically
  const SHORT = window.innerHeight < 560;
  const ROWS = SHORT ? 7 : 10;
  const CELL = SHORT ? 34 : 46;
  const MIN_LABEL_W = 170;
  // phones render at 1x to keep canvas memory manageable
  const DPR = window.innerWidth < 700 ? 1 : Math.min(window.devicePixelRatio || 1, 2);

  // Canvas raster is the expensive part: cap each canvas near 3 megapixels so no
  // canvas approaches the per-canvas limits browsers enforce (Safari caps at 16.7M)
  // and redrawing one stays cheap.
  const CHUNK = Math.max(12, Math.min(60, Math.floor(3e6 / (CELL * ROWS * CELL * DPR * DPR))));
  // Only canvases this close to the viewport keep a backing store.
  const AHEAD_VW = 1.5;
  const KEEP_VW = 3;

  const ICON_SRC = "icon.png";
  const BBOX = { x: 162, y: 13, w: 188, h: 486 }; // trimmed alpha box (512 basis)
  const ASPECT = BBOX.w / BBOX.h;
  const SIZE = CELL * 0.94;
  const OFFSET = (CELL - SIZE) / 2;

  const C = {
    occupant: "#4E79A7",
    pedestrian: "#F28E2B",
    motorcyclist: "#E15759",
    bicyclist: "#76B7B2",
    truck: "#9C755F",
    other: "#BAB0AC",
    trespasser: "#E15759",
    gradeCrossing: "#F28E2B",
    trainAccident: "#4E79A7",
    railOther: "#BAB0AC",
    firearm: "#B07AA1",
    nonFirearm: "#FF9DA7",
    tornado: "#59A14F",
    transit: "#EDC948",
  };

  // Raw counts. All 2024 (single year).
  const SCENES = [
    { id: "one", title: "1 person", one: true, parts: [{ label: "person", n: 1, color: "#111111" }] },
    { id: "tornado", title: "Tornado deaths in the US", year: 2024,
      parts: [{ label: "Tornadoes", n: 52, color: C.tornado }] },
    { id: "transit", title: "Public transit deaths in the US", year: 2024,
      parts: [{ label: "Public transit", n: 345, color: C.transit }] },
    { id: "rail", title: "Rail deaths in the US", year: 2024,
      parts: [
        { label: "Trespassers", n: 685, color: C.trespasser },
        { label: "Grade crossings", n: 268, color: C.gradeCrossing },
        { label: "Other", n: 21, color: C.railOther },
        { label: "Train accidents", n: 7, color: C.trainAccident },
      ] },
    { id: "bike", title: "Bicyclist deaths in the US", year: 2024,
      parts: [{ label: "Killed by a motor vehicle", n: 1075, color: C.bicyclist }] },
    { id: "ped", title: "Pedestrian deaths in the US", year: 2024,
      parts: [{ label: "Killed by a motor vehicle", n: 7080, color: C.pedestrian }] },
    { id: "homicide", title: "Homicides in the US", year: 2024,
      parts: [
        { label: "Firearm", n: 15364, color: C.firearm },
        { label: "Other methods", n: 4798, color: C.nonFirearm },
      ] },
    { id: "motor", title: "Motor vehicle crash deaths in the US", year: 2024,
      parts: [
        { label: "Vehicle occupants", n: 22713, color: C.occupant },
        { label: "Pedestrians", n: 7080, color: C.pedestrian },
        { label: "Motorcyclists", n: 6228, color: C.motorcyclist },
        { label: "Bicyclists", n: 1075, color: C.bicyclist },
        { label: "Large-truck occupants", n: 920, color: C.truck },
        { label: "Other", n: 1238, color: C.other },
      ] },
  ];

  const totalOf = (s) => s.parts.reduce((a, p) => a + p.n, 0);
  const segCols = (n) => Math.max(1, Math.ceil(n / ROWS));
  const fmt = (n) => n.toLocaleString("en-US");

  const PERSON = new Path2D(
    "M12 2.75a3.25 3.25 0 1 1 0 6.5 3.25 3.25 0 0 1 0-6.5z" +
    "M12 10.5c-3.6 0-6.5 1.9-6.5 4.6V19h13v-3.9c0-2.7-2.9-4.6-6.5-4.6z"
  );

  let ICON = null;
  const sprites = new Map();

  function tintSprite(color) {
    if (sprites.has(color)) return sprites.get(color);
    const S = Math.max(2, Math.ceil(SIZE * DPR));
    const c = document.createElement("canvas");
    c.width = S; c.height = S;
    const g = c.getContext("2d");
    if (ICON) {
      const dw = S * ASPECT;
      g.drawImage(ICON, BBOX.x, BBOX.y, BBOX.w, BBOX.h, (S - dw) / 2, 0, dw, S);
      g.globalCompositeOperation = "source-in";
      g.fillStyle = color;
      g.fillRect(0, 0, S, S);
    } else {
      g.translate(S / 2, S / 2);
      g.scale((S * 0.8) / 24, (S * 0.8) / 24);
      g.fillStyle = color;
      g.fill(PERSON);
    }
    sprites.set(color, c);
    return c;
  }

  function drawSegment(ctx, part, startCol, cols) {
    const sprite = tintSprite(part.color);
    for (let j = 0; j < cols; j++) {
      const col = startCol + j;
      for (let r = 0; r < ROWS; r++) {
        if (col * ROWS + r >= part.n) return;
        ctx.drawImage(sprite, j * CELL + OFFSET, r * CELL + OFFSET, SIZE, SIZE);
      }
    }
  }

  const chunks = [];

  function addCanvases(parent, part) {
    const cols = segCols(part.n);
    for (let c0 = 0; c0 < cols; c0 += CHUNK) {
      const cw = Math.min(CHUNK, cols - c0);
      const canvas = document.createElement("canvas");
      canvas.style.width = cw * CELL + "px";
      canvas.style.height = ROWS * CELL + "px";
      canvas.width = 0;
      canvas.height = 0;
      parent.appendChild(canvas);
      chunks.push({ canvas, part, startCol: c0, cols: cw, x: 0, w: cw * CELL });
    }
  }

  // ---- lazy raster: only canvases near the viewport hold pixels -------------

  function drawChunk(c) {
    if (c.canvas.width) return;
    c.canvas.width = Math.round(c.cols * CELL * DPR);
    c.canvas.height = Math.round(ROWS * CELL * DPR);
    const ctx = c.canvas.getContext("2d");
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    drawSegment(ctx, c.part, c.startCol, c.cols);
  }

  function releaseChunk(c) {
    if (!c.canvas.width && !c.canvas.height) return;
    c.canvas.width = 0;
    c.canvas.height = 0;
  }

  // Canvas positions are fixed by the layout, so measure them once (and on resize).
  let measured = false;

  function measure() {
    const sx = window.scrollX;
    chunks.forEach((c) => {
      c.x = c.canvas.getBoundingClientRect().left + sx;
    });
    measured = true;
  }

  let paintQueued = false;

  function queuePaint() {
    if (paintQueued) return;
    paintQueued = true;
    requestAnimationFrame(paint);
  }

  const inView = (c, sx, vw) => c.x + c.w > sx && c.x < sx + vw;

  // Called from the scroll handler so the frame the browser is about to show
  // already has pixels; prefetching and releasing happen a frame later.
  function paintVisible() {
    if (!measured) measure();
    const sx = window.scrollX;
    const vw = window.innerWidth;
    chunks.forEach((c) => {
      if (!c.canvas.width && inView(c, sx, vw)) drawChunk(c);
    });
  }

  function paint() {
    paintQueued = false;
    if (!measured) measure();
    const sx = window.scrollX;
    const vw = window.innerWidth;
    const keep = vw * KEEP_VW;
    const ahead = vw * AHEAD_VW;

    const upcoming = [];
    chunks.forEach((c) => {
      if (c.canvas.width) {
        if (c.x + c.w < sx - keep || c.x > sx + vw + keep) releaseChunk(c);
      } else if (inView(c, sx, vw)) {
        drawChunk(c);
      } else if (c.x >= sx + vw && c.x < sx + vw + ahead) {
        upcoming.push(c);
      }
    });

    // Prefetch just ahead of the viewport without blowing the frame budget.
    const t0 = performance.now();
    let i = 0;
    while (i < upcoming.length && performance.now() - t0 < 8) drawChunk(upcoming[i++]);
    if (i < upcoming.length) queuePaint();
  }

  function estRowWidth(parts, showCount) {
    let w = 0;
    parts.forEach((p, i) => {
      if (i) w += 16;
      w += 17 + p.label.length * 6.6;
      if (showCount) w += 8 + String(p.n).length * 7;
    });
    return w;
  }

  function buildScene(scene) {
    const total = totalOf(scene);
    const section = document.createElement("section");
    section.className = "scene";

    const head = document.createElement("div");
    head.className = "scene-head";
    head.innerHTML =
      `<div class="lbl-title">${scene.title}</div>` +
      (scene.one ? "" : `<div class="lbl-count">${fmt(total)}${scene.year ? `<small>${scene.year}</small>` : ""}</div>`);
    section.appendChild(head);

    const block = document.createElement("div");
    block.className = "block";
    const showCount = scene.parts.length > 1;
    const single = scene.parts.length === 1; // single-category: colored, no legend
    // multi-category: order sections smallest -> largest, with residual "Other"
    // buckets always trailing so they never break up the named categories
    const isOther = (p) => /^other\b/i.test(p.label);
    const parts = single
      ? scene.parts
      : [...scene.parts].sort((a, b) => (isOther(a) ? 1 : 0) - (isOther(b) ? 1 : 0) || a.n - b.n);

    const groups = [];
    let cur = null;
    parts.forEach((part) => {
      const w = segCols(part.n) * CELL;
      if (w >= MIN_LABEL_W || scene.one) {
        if (cur) { groups.push(cur); cur = null; }
        groups.push({ parts: [part], w });
      } else {
        if (!cur) cur = { parts: [], w: 0 };
        cur.parts.push(part);
        cur.w += w;
      }
    });
    if (cur) groups.push(cur);

    groups.forEach((g) => {
      const needed = scene.one || single ? 0 : estRowWidth(g.parts, showCount) + 40;
      const seg = document.createElement("div");
      seg.className = "segment";
      seg.style.width = Math.max(g.w, needed) + "px";

      if (!scene.one && !single) {
        const lab = document.createElement("div");
        lab.className = "seg-label";
        lab.innerHTML = g.parts
          .map(
            (p) =>
              `<span class="item"><i style="background:${p.color}"></i><span>${p.label}</span>` +
              (showCount ? `<b>${fmt(p.n)}</b>` : "") +
              `</span>`
          )
          .join("");
        seg.appendChild(lab);
      }

      const row = document.createElement("div");
      row.className = "seg-canvases";
      g.parts.forEach((p) => addCanvases(row, p));
      seg.appendChild(row);
      block.appendChild(seg);
    });

    section.appendChild(block);
    return section;
  }

  // ---- attributions panel (revealed by scrolling left) -------------------
  const SOURCES = [
    {
      title: "Motor vehicle, pedestrian &amp; bicyclist deaths",
      detail: "NHTSA Fatality Analysis Reporting System (FARS), standardized by the Insurance Institute for Highway Safety. FARS is the original census of fatal crashes.",
      links: [
        ["NHTSA FARS", "https://www.nhtsa.gov/research-data/fatality-analysis-reporting-system-fars"],
        ["IIHS Fatality Facts", "https://www.iihs.org/research-areas/fatality-statistics/detail/yearly-snapshot"],
      ],
    },
    {
      title: "Railroad deaths",
      detail: "Federal Railroad Administration (FRA) safety data — trespassers, highway-rail grade crossings, train accidents. Compiled by the Bureau of Transportation Statistics.",
      links: [
        ["FRA Safety Data", "https://safetydata.fra.dot.gov/OfficeofSafety/"],
        ["BTS", "https://www.bts.gov/"],
      ],
    },
    {
      title: "Public transit deaths",
      detail: "Federal Transit Administration (FTA) National Transit Database (NTD) Safety &amp; Security data. Compiled by the Bureau of Transportation Statistics.",
      links: [
        ["FTA NTD", "https://www.transit.dot.gov/ntd"],
        ["BTS", "https://www.bts.gov/"],
      ],
    },
    {
      title: "Tornado deaths",
      detail: "NOAA Storm Prediction Center (SPC) severe-weather database, summed fatality counts.",
      links: [["NOAA SPC", "https://www.spc.noaa.gov/wcm/"]],
    },
    {
      title: "Homicides",
      detail: "CDC / National Center for Health Statistics (NCHS), National Vital Statistics System — provisional counts.",
      links: [["CDC NCHS / NVSS", "https://www.cdc.gov/nchs/nvss/index.htm"]],
    },
  ];

  function buildAttrPanel() {
    const panel = document.createElement("section");
    panel.className = "attr-panel";
    panel.id = "attrPanel";
    const items = SOURCES.map(
      (s) => `<li>
        <div class="src-title">${s.title}</div>
        <div class="src-detail">${s.detail}</div>
        <div class="src-links">${s.links
          .map(([t, u]) => `<a href="${u}" target="_blank" rel="noopener">${t}</a>`)
          .join(" · ")}</div>
      </li>`
    ).join("");
    panel.innerHTML = `
      <h2>Data &amp; attributions</h2>
      <p class="attr-sub">Annual deaths in the United States, 2024, shown to scale. One icon = one death.</p>
      <ul class="src-list">${items}</ul>
      <div class="icon-credit">
        <img src="${ICON_SRC}" alt="" width="26" height="26" />
        <span>Person icon by
          <a href="https://www.flaticon.com/free-icon/people_6098680" target="_blank" rel="noopener">Uniconlabs</a>
          on Flaticon.</span>
      </div>`;
    const strip = document.getElementById("strip");
    strip.insertBefore(panel, strip.firstChild);
    return panel;
  }

  function buildTitleScreen() {
    const t = document.createElement("section");
    t.className = "title-screen";
    t.id = "titleScreen";
    t.innerHTML = "<h1>Traffic Deaths,<br>Shown to Scale</h1>";
    document.getElementById("strip").appendChild(t);
  }

  function render() {
    const strip = document.getElementById("strip");
    SCENES.forEach((s) => strip.appendChild(buildScene(s)));
  }

  function setupAttribution() {
    const btn = document.getElementById("attrBtn");
    const panel = document.getElementById("attrPanel");
    const firstScene = document.getElementById("titleScreen");
    if (!btn || !panel || !firstScene) return;

    const absLeft = (el) => el.getBoundingClientRect().left + window.scrollX;
    const revealX = () => Math.max(0, absLeft(panel) - 16);
    const startX = () => absLeft(firstScene);

    const update = () => {
      const mid = (revealX() + startX()) / 2;
      const revealed = window.scrollX < mid - 40;
      btn.setAttribute("aria-expanded", revealed ? "true" : "false");
      panel.classList.toggle("is-open", revealed);
      // button belongs to the opening page only — hide once you scroll right past the title
      btn.classList.toggle("hidden", window.scrollX > startX() + 8);
    };

    btn.addEventListener("click", () => {
      const mid = (revealX() + startX()) / 2;
      const toReveal = window.scrollX > mid;
      window.scrollTo({ left: toReveal ? revealX() : startX(), behavior: "smooth" });
    });

    window.addEventListener("scroll", update, { passive: true });

    // start with the first scene flush left (attributions hidden off to the left)
    const snapStart = () => {
      window.scrollTo({ left: startX(), behavior: "auto" });
      update();
    };
    requestAnimationFrame(snapStart);
    setTimeout(snapStart, 120);
    window.addEventListener("load", snapStart);
  }

  function setupInteraction() {
    const hint = document.getElementById("scrollHint");
    const bar = document.getElementById("progressBar");

    const onScroll = () => {
      const max = document.documentElement.scrollWidth - window.innerWidth;
      bar.style.width = (max > 0 ? (window.scrollX / max) * 100 : 0) + "%";
      const title = document.getElementById("titleScreen");
      const ts = title ? title.getBoundingClientRect().left + window.scrollX : 0;
      // arrow shows on the opening screen (and the attributions panel), hides in the data
      hint.classList.toggle("hidden", window.scrollX > ts + 8);
    };
    window.addEventListener("scroll", onScroll, { passive: true });

    window.addEventListener("keydown", (e) => {
      if (e.key === "ArrowRight") window.scrollBy(360, 0);
      else if (e.key === "ArrowLeft") window.scrollBy(-360, 0);
      else if (e.key === "Home") window.scrollTo(0, 0);
    });

    let down = false, startX = 0, startScroll = 0;
    const body = document.body;
    body.addEventListener("pointerdown", (e) => {
      if (e.pointerType === "touch") return;
      down = true;
      startX = e.clientX;
      startScroll = window.scrollX;
      body.style.cursor = "grabbing";
    });
    window.addEventListener("pointermove", (e) => {
      if (!down) return;
      window.scrollTo(startScroll - (e.clientX - startX), 0);
    });
    window.addEventListener("pointerup", () => {
      down = false;
      body.style.cursor = "";
    });

    onScroll();
  }

  function paintStart() {
    measure();
    paint();
    window.addEventListener("scroll", () => { paintVisible(); queuePaint(); }, { passive: true });
    window.addEventListener("resize", () => { measure(); paintVisible(); queuePaint(); });
  }

  function boot() {
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    buildAttrPanel();
    buildTitleScreen();
    render();
    setupInteraction();
    setupAttribution();

    // Draw nothing until the sprite is ready, but let the page paint first.
    const img = new Image();
    img.onload = () => { ICON = img; paintStart(); };
    img.onerror = () => { ICON = null; paintStart(); };
    img.src = ICON_SRC;
  }

  boot();
})();
