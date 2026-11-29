(function () {
  "use strict";

  const THEMES = {
    "eclipse-gold": { bg: "#07080D", primary: "#F5B73B", secondary: "#5CE1E6", silver: "#E8EEFF", crimson: "#D4162B" },
    "astral-cyan": { bg: "#060A12", primary: "#5CE1E6", secondary: "#A6C8FF", silver: "#EAF6FF", crimson: "#2563EB" },
    "crimson-zero": { bg: "#090608", primary: "#D4162B", secondary: "#F5B73B", silver: "#F5ECEE", crimson: "#FF2E43" },
    "sakura-void": { bg: "#0B070D", primary: "#FF6B9D", secondary: "#FFD6E5", silver: "#FFF0F5", crimson: "#E11D48" },
    "emerald-matrix": { bg: "#050C0A", primary: "#10E5A0", secondary: "#7CFFE0", silver: "#E6FFF6", crimson: "#059669" },
  };

  function hexToRgbTuple(hex) {
    const clean = String(hex || "#F5B73B").replace("#", "").trim();
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.padEnd(6, "0");
    return [
      parseInt(full.slice(0, 2), 16) || 0,
      parseInt(full.slice(2, 4), 16) || 0,
      parseInt(full.slice(4, 6), 16) || 0,
    ];
  }

  function buildPalette(cfgObj) {
    const base = Object.assign({}, THEMES[cfgObj.theme] || THEMES["eclipse-gold"]);
    if (cfgObj.customColors && cfgObj.customColors.enabled) {
      if (cfgObj.customColors.bg) base.bg = cfgObj.customColors.bg;
      if (cfgObj.customColors.primary) base.primary = cfgObj.customColors.primary;
      if (cfgObj.customColors.secondary) base.secondary = cfgObj.customColors.secondary;
    }
    const [pr, pg, pb] = hexToRgbTuple(base.primary);
    const [sr, sg, sb] = hexToRgbTuple(base.secondary);
    const [lr, lg, lb] = hexToRgbTuple(base.silver);
    const [br, bgC, bb] = hexToRgbTuple(base.bg);
    return {
      ...base,
      bgRgb: `${br}, ${bgC}, ${bb}`,
      primaryRgb: `${pr}, ${pg}, ${pb}`,
      secondaryRgb: `${sr}, ${sg}, ${sb}`,
      silverRgb: `${lr}, ${lg}, ${lb}`,
      tintMatrix: `${(pr / 255).toFixed(2)} 0 0 0 0  ${(pg / 255).toFixed(2)} 0 0 0 0  ${(pb / 255).toFixed(2)} 0 0 0 0  0 0 0 1 0`,
    };
  }

  const urlParams = new URLSearchParams(window.location.search);
  const isStudio = urlParams.get("studio") === "1";

  let cfg = Object.assign(
    {
      userName: "Pilot",
      playMode: "fixed",
      activePreset: "01-eclipse-sovereign",
      theme: "eclipse-gold",
      customColors: { enabled: false, primary: "#F5B73B", secondary: "#5CE1E6", bg: "#07080D" },
      fxStyle: "sakuga-slash",
      astrolabeStyle: "armillary",
      revealStyle: "laser-vertical",
      particleDensity: "high",
      shakeIntensity: 1.0,
      mouseParallax: true,
      durationSec: 6.5,
      tagline: "Beyond the stars, gravity lets go.",
      subtitleCn: "引力失重 · 异瞳觉醒",
      rarityTag: "01 // ECLIPSE SOVEREIGN",
      lateNightGreeting: true,
      showRarityBadge: true,
      enableSound: true,
      customAudioUrl: "",
      customVoiceUrl: "",
      customImageUrl: "",
      customClosedImageUrl: "",
    },
    window.__AGY_SPLASH_CONFIG || {}
  );

  if (urlParams.get("theme") && THEMES[urlParams.get("theme")]) cfg.theme = urlParams.get("theme");
  if (urlParams.get("fxStyle")) cfg.fxStyle = urlParams.get("fxStyle");
  if (urlParams.get("astrolabeStyle")) cfg.astrolabeStyle = urlParams.get("astrolabeStyle");
  if (urlParams.get("revealStyle")) cfg.revealStyle = urlParams.get("revealStyle");
  if (urlParams.get("user")) cfg.userName = urlParams.get("user");

  let palette = buildPalette(cfg);
  const tintNode = document.getElementById("ag-edge-tint");
  if (tintNode) tintNode.setAttribute("values", palette.tintMatrix);

  const canvas = document.getElementById("stage");
  const ctx = canvas.getContext("2d", { alpha: true });
  const W = 1920;
  const H = 1080;

  // Offscreen buffer for clean diagonal 22-deg screen-split collapse
  const splitBuf = document.createElement("canvas");
  splitBuf.width = W;
  splitBuf.height = H;
  const sctx = splitBuf.getContext("2d");
  // Lazily created buffer for the phase-1 line-art draw-on reveal
  let drawBuf = null;

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(window.innerWidth * dpr);
    canvas.height = Math.round(window.innerHeight * dpr);
  }
  resizeCanvas();
  window.addEventListener("resize", resizeCanvas);

  // Deterministic math
  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function clamp(x, a, b) {
    return x < a ? a : x > b ? b : x;
  }
  function lerp(a, b, t) {
    return a + (b - a) * t;
  }
  function smoothstep(e0, e1, x) {
    const t = clamp((x - e0) / (e1 - e0), 0, 1);
    return t * t * (3 - 2 * t);
  }
  function easeOutExpo(x) {
    const t = clamp(x, 0, 1);
    return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
  }
  function easeInOutCubic(x) {
    const t = clamp(x, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }


  // ------------------------------------------------------------
  // Ink-brush typography (Ma Shan Zheng, SIL OFL 1.1) + procedural brush swashes
  // ------------------------------------------------------------
  const BRUSH = '"Ma Shan Zheng", "STXingkai", "KaiTi", serif';

  // Hand-painted bristle swash from (x0,y0) to (x1,y1); prog 0..1 paints it left to right
  function paintSwash(c, x0, y0, x1, y1, thick, rgb, seed, prog, alpha) {
    if (prog <= 0 || alpha <= 0) return;
    const r = mulberry32(seed);
    const dx = x1 - x0, dy = y1 - y0;
    const len = Math.hypot(dx, dy);
    const nx = -dy / len, ny = dx / len;
    const bend = (r() - 0.5) * thick * 0.9;
    const end = Math.min(1, prog);
    const steps = 40;
    const half = (u, ph) => thick * 0.5 * Math.pow(Math.sin(Math.min(1, u * 1.08) * Math.PI), 0.55) * (0.85 + 0.15 * Math.sin(u * 17 + ph));
    c.save();
    c.lineCap = "round";
    c.beginPath();
    for (let i = 0; i <= steps; i++) {
      const u = (i / steps) * end;
      const b = Math.sin(u * Math.PI) * bend + half(u, seed);
      const px = x0 + dx * u + nx * b, py = y0 + dy * u + ny * b;
      if (i === 0) c.moveTo(px, py); else c.lineTo(px, py);
    }
    for (let i = steps; i >= 0; i--) {
      const u = (i / steps) * end;
      const b = Math.sin(u * Math.PI) * bend - half(u, seed + 2);
      c.lineTo(x0 + dx * u + nx * b, y0 + dy * u + ny * b);
    }
    c.closePath();
    c.fillStyle = `rgba(${rgb}, ${(alpha * 0.82).toFixed(3)})`;
    c.fill();
    // dry bristles (飞白) trailing along the stroke
    for (let i = 0; i < 34; i++) {
      const off = (r() - 0.5) * thick * 1.05;
      const s0 = r() * 0.12, s1 = Math.min(end, 0.72 + r() * 0.34);
      const a = alpha * (0.25 + r() * 0.6), lw = 0.8 + r() * (thick / 16);
      if (s1 <= s0) continue;
      c.strokeStyle = `rgba(${rgb}, ${a.toFixed(3)})`;
      c.lineWidth = lw;
      c.beginPath();
      for (let k = 0; k <= 12; k++) {
        const u = s0 + (s1 - s0) * (k / 12);
        const b = Math.sin(u * Math.PI) * bend + off * (0.6 + 0.4 * Math.sin(u * Math.PI));
        const px = x0 + dx * u + nx * b, py = y0 + dy * u + ny * b;
        if (k === 0) c.moveTo(px, py); else c.lineTo(px, py);
      }
      c.stroke();
    }
    c.restore();
  }

  // Pre-rendered calligraphy glyph: rough ink, 飞白 streaks, splatter, white halo, red seal
  const brushCache = {};
  function brushGlyph(ch, size, seed, sealText) {
    const key = ch + size + seed + (sealText || "");
    if (brushCache[key]) return brushCache[key];
    const S = Math.round(size * 1.6);
    const glyph = document.createElement("canvas");
    glyph.width = glyph.height = S;
    const gc = glyph.getContext("2d");
    const r = mulberry32(seed);
    gc.textAlign = "center";
    gc.textBaseline = "middle";
    gc.font = `${size}px ${BRUSH}`;
    gc.fillStyle = "#0A0A0E";
    for (let i = 0; i < 4; i++) gc.fillText(ch, S / 2 + (r() - 0.5) * 7, S / 2 + (r() - 0.5) * 7);
    // 飞白 only where the brush runs dry: the trailing (right / lower-right) third of the strokes,
    // carved by a soft-edged band so the glyph body stays solid ink
    const dry = document.createElement("canvas");
    dry.width = dry.height = S;
    const dc = dry.getContext("2d");
    for (let i = 0; i < 70; i++) {
      const y = S * (0.2 + r() * 0.62), x = S * (0.5 + r() * 0.24);
      const L = 40 + r() * 150;
      dc.strokeStyle = `rgba(0,0,0,${(0.55 + r() * 0.45).toFixed(2)})`;
      dc.lineWidth = 1 + r() * 3.2;
      dc.beginPath();
      dc.moveTo(x, y);
      dc.quadraticCurveTo(x + L * 0.5, y - L * 0.12 + (r() - 0.5) * 10, x + L, y - L * 0.3);
      dc.stroke();
    }
    dc.globalCompositeOperation = "destination-in";
    const band = dc.createLinearGradient(S * 0.45, 0, S * 0.8, 0);
    band.addColorStop(0, "rgba(0,0,0,0)");
    band.addColorStop(0.45, "rgba(0,0,0,1)");
    band.addColorStop(1, "rgba(0,0,0,1)");
    dc.fillStyle = band;
    dc.fillRect(0, 0, S, S);
    gc.globalCompositeOperation = "destination-out";
    gc.drawImage(dry, 0, 0);
    gc.globalCompositeOperation = "source-over";
    const out = document.createElement("canvas");
    out.width = out.height = S;
    const oc = out.getContext("2d");
    const halo = document.createElement("canvas");
    halo.width = halo.height = S;
    const hc = halo.getContext("2d");
    hc.filter = "blur(9px)";
    for (let i = 0; i < 3; i++) hc.drawImage(glyph, 0, 0);
    hc.filter = "none";
    hc.globalCompositeOperation = "source-in";
    hc.fillStyle = "#FFFFFF";
    hc.fillRect(0, 0, S, S);
    oc.drawImage(halo, 0, 0);
    oc.drawImage(halo, 0, 0);
    oc.drawImage(glyph, 0, 0);
    // ink spray flung along the slash direction (drawn after the halo so drops stay pure ink)
    oc.fillStyle = "#0A0A0E";
    for (let i = 0; i < 46; i++) {
      const u = r();
      const px = S * (0.58 + u * 0.36) + (r() - 0.5) * S * 0.08;
      const py = S * (0.42 - u * 0.24) + (r() - 0.5) * S * 0.16;
      const rad = (r() < 0.8 ? 1.2 + r() * 4.5 : 6 + r() * 9) * (1 - u * 0.5);
      oc.beginPath();
      oc.ellipse(px, py, rad * 1.6, rad, -0.45, 0, Math.PI * 2);
      oc.fill();
    }
    if (sealText) {
      const ss = size * 0.2;
      oc.save();
      oc.translate(S * 0.75, S * 0.72);
      oc.rotate(-0.08);
      oc.fillStyle = "#C8161E";
      oc.fillRect(-ss / 2, -ss, ss, ss * 2);
      oc.fillStyle = "#FFF4EC";
      oc.textAlign = "center";
      oc.textBaseline = "middle";
      oc.font = `${Math.round(ss * 0.78)}px ${BRUSH}`;
      [...sealText].forEach((c2, i) => oc.fillText(c2, 0, -ss * 0.5 + i * ss));
      oc.globalCompositeOperation = "destination-out";
      for (let i = 0; i < 90; i++) {
        oc.fillStyle = `rgba(0,0,0,${(0.3 + r() * 0.7).toFixed(2)})`;
        oc.fillRect((r() - 0.5) * ss, (r() - 0.5) * ss * 2, 1 + r() * 3, 1 + r() * 3);
      }
      oc.restore();
    }
    brushCache[key] = out;
    return out;
  }

  // Dynamic preset art loader
  const ART = {};
  const DEFAULT_ART_URLS = {
    closed: "../presets/01-eclipse-sovereign/closed.webp",
    awake: "../presets/01-eclipse-sovereign/awake.webp",
    sketchInk: "../presets/01-eclipse-sovereign/sketch_ink.png",
    impactInvert: "../presets/01-eclipse-sovereign/impact_invert.webp",
    impactCrimson: "../presets/01-eclipse-sovereign/impact_crimson.webp",
  };
  let loadedArtSig = "";

  function loadArtUrls(urlsObj, onDone) {
    const u = urlsObj || {};
    const normalized = {
      closed: u.closed || DEFAULT_ART_URLS.closed,
      awake: u.awake || DEFAULT_ART_URLS.awake,
      sketchInk: u.sketchInk || u.blueprint || DEFAULT_ART_URLS.sketchInk,
      impactInvert: u.impactInvert || u.impactBw || DEFAULT_ART_URLS.impactInvert,
      impactCrimson: u.impactCrimson || u.impactGold || DEFAULT_ART_URLS.impactCrimson,
    };
    const sig = JSON.stringify(normalized);
    if (sig === loadedArtSig) {
      if (onDone) onDone();
      return Promise.resolve();
    }
    loadedArtSig = sig;
    return Promise.all(
      Object.entries(normalized).map(
        ([k, src]) =>
          new Promise((resolve) => {
            if (!src) {
              delete ART[k];
              resolve();
              return;
            }
            const im = new Image();
            im.onload = () => {
              ART[k] = im;
              resolve();
            };
            im.onerror = () => resolve();
            im.src = src;
          })
      )
    ).then(() => {
      if (onDone) onDone();
    });
  }
  const imagesReady = loadArtUrls(cfg.artUrls);

  // Custom DOM layer fallback (user-dropped raw PNG/JPG without pre-baked files)
  const customLayer = document.getElementById("custom-layer");
  const customClosed = document.getElementById("custom-img-closed");
  const customAwake = document.getElementById("custom-img-awake");
  const customBlue = document.getElementById("custom-img-blueprint");
  let useCustomDom = false;

  function syncCustomLayerSources() {
    useCustomDom = Boolean(cfg.customImageUrl);
    if (useCustomDom && customLayer && customAwake && customBlue && customClosed) {
      customLayer.style.display = "block";
      document.body.style.background = palette.bg;
      [customAwake, customBlue, customClosed].forEach((el) => {
        el.style.objectFit = "contain";
      });
      customAwake.src = cfg.customImageUrl;
      customBlue.src = cfg.customImageUrl;
      customClosed.src = cfg.customClosedImageUrl || cfg.customImageUrl;
    } else if (customLayer) {
      customLayer.style.display = "none";
    }
  }
  syncCustomLayerSources();

  // Interactive mouse parallax
  let pointerX = 0;
  let pointerY = 0;
  let smoothPX = 0;
  let smoothPY = 0;
  window.addEventListener("mousemove", (e) => {
    if (!cfg.mouseParallax) return;
    pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  });

  // Seeded particles, Voronoi impact shards, speed spikes & ink margin strokes
  const rng = mulberry32(20261128);
  const stars = Array.from({ length: 180 }, () => ({
    x: rng(),
    y: rng(),
    r: 0.8 + rng() * 1.9,
    sp: 0.4 + rng() * 1.9,
    ph: rng() * Math.PI * 2,
    bright: 0.25 + rng() * 0.75,
  }));
  const shards = Array.from({ length: 64 }, () => ({
    angle: rng() * Math.PI * 2,
    dist: 140 + rng() * 720,
    z: 0.3 + rng() * 1.45,
    size: 4 + rng() * 13,
    rot: rng() * Math.PI * 2,
    spin: (rng() - 0.5) * 3.4,
    isAccent: rng() > 0.32,
  }));
  const voronoiShards = Array.from({ length: 18 }, (_, i) => {
    const a = (i / 18) * Math.PI * 2 + (rng() - 0.5) * 0.25;
    const pts = Array.from({ length: 4 }, (__, k) => {
      const pa = (k / 4) * Math.PI * 2 + rng() * 0.6;
      const pr = 22 + rng() * 36;
      return [Math.cos(pa) * pr, Math.sin(pa) * pr];
    });
    return { ang: a, spd: 950 + rng() * 1450, rotSpd: (rng() - 0.5) * 9, pts, accent: rng() > 0.45 };
  });
  const impactSpikes = Array.from({ length: 48 }, (_, i) => ({
    ang: (i / 48) * Math.PI * 2 + (rng() - 0.5) * 0.05,
    r0: 80 + rng() * 150,
    len: 500 + rng() * 640,
    w: 2 + rng() * 10,
    accent: rng() > 0.52,
  }));
  const marginStrokes = Array.from({ length: 24 }, () => ({
    side: rng() > 0.5 ? 1 : -1,
    xOff: 40 + rng() * 210,
    y0: rng() * H,
    len: 70 + rng() * 160,
    spd: 900 + rng() * 1100,
    w: 1.5 + rng() * 2.5,
  }));
  const glitchSlices = Array.from({ length: 16 }, () => ({
    y: rng() * H,
    h: 10 + rng() * 44,
    dx: (rng() - 0.5) * 140,
    accent: rng() > 0.5,
  }));

  function project3D(px, py, pz, rx, ry, rz, cx, cy, fov) {
    const y1 = py * Math.cos(rx) - pz * Math.sin(rx);
    const z1 = py * Math.sin(rx) + pz * Math.cos(rx);
    const x1 = px;
    const x2 = x1 * Math.cos(ry) + z1 * Math.sin(ry);
    const z2 = -x1 * Math.sin(ry) + z1 * Math.cos(ry);
    const y2 = y1;
    const x3 = x2 * Math.cos(rz) - y2 * Math.sin(rz);
    const y3 = x2 * Math.sin(rz) + y2 * Math.cos(rz);
    const s = fov / (fov + z2);
    return { x: cx + x3 * s, y: cy + y3 * s, z: z2, s };
  }

  function drawAstrolabeRing(r, rx, ry, rz, alpha, colorRgb, width, ticks, passMode, collapse, segsOverride) {
    if (alpha <= 0.005) return;
    const cx = W * 0.5 + smoothPX * 16;
    const cy = H * 0.44 + smoothPY * 12;
    const fov = 980;
    const segs = segsOverride || 120;
    const rr = r * (1 - collapse * 0.94);
    ctx.save();
    ctx.lineWidth = width;
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = project3D(Math.cos(a0) * rr, Math.sin(a0) * rr, 0, rx, ry, rz, cx, cy, fov);
      const p1 = project3D(Math.cos(a1) * rr, Math.sin(a1) * rr, 0, rx, ry, rz, cx, cy, fov);
      const isFront = (p0.z + p1.z) * 0.5 < 0;
      if (passMode === "back" && isFront) continue;
      if (passMode === "front" && !isFront) continue;
      const depthFade = isFront ? 1.0 : 0.38;
      ctx.strokeStyle = `rgba(${colorRgb}, ${(alpha * depthFade).toFixed(3)})`;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();

      if (ticks && i % 4 === 0) {
        const len = i % 16 === 0 ? 18 : 8;
        const pTick = project3D(Math.cos(a0) * (rr - len), Math.sin(a0) * (rr - len), 0, rx, ry, rz, cx, cy, fov);
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y);
        ctx.lineTo(pTick.x, pTick.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function drawAstrolabeLayer(spin, alpha, passMode, collapse) {
    if (alpha <= 0.01) return;
    const tiltX = smoothPY * 0.14;
    const tiltY = smoothPX * 0.16;
    const st = cfg.astrolabeStyle || "armillary";

    if (st === "minimal") {
      drawAstrolabeRing(430, 1.18 + tiltX, spin * 0.35 + tiltY, 0.18, alpha * 0.55, palette.primaryRgb, 1.8, false, passMode, collapse, 96);
      return;
    }
    if (st === "cyber-hex") {
      drawAstrolabeRing(420, 1.08 + tiltX, spin * 0.6 + tiltY, 0.22, alpha * 0.85, palette.primaryRgb, 2.5, false, passMode, collapse, 6);
      drawAstrolabeRing(520, 0.84 + tiltX, -spin * 0.45 + tiltY, -0.35, alpha * 0.58, palette.secondaryRgb, 1.8, false, passMode, collapse, 6);
      drawAstrolabeRing(310, 1.32 + tiltX, spin * 0.9 + tiltY, 0.45, alpha * 0.62, palette.silverRgb, 1.5, false, passMode, collapse, 8);
      if (passMode === "front") {
        ctx.save();
        ctx.strokeStyle = `rgba(${palette.primaryRgb}, ${(alpha * 0.58).toFixed(3)})`;
        ctx.lineWidth = 2;
        const pad = 44;
        const bl = 28;
        [[pad, pad, 1, 1], [W - pad, pad, -1, 1], [pad, H - pad, 1, -1], [W - pad, H - pad, -1, -1]].forEach(([bx, by, sx, sy]) => {
          ctx.beginPath();
          ctx.moveTo(bx, by + sy * bl);
          ctx.lineTo(bx, by);
          ctx.lineTo(bx + sx * bl, by);
          ctx.stroke();
        });
        ctx.restore();
      }
      return;
    }
    if (st === "orbit-blades") {
      const cx = W * 0.5 + smoothPX * 16;
      const cy = H * 0.44 + smoothPY * 12;
      const rr = 435 * (1 - collapse * 0.94);
      ctx.save();
      [0, Math.PI].forEach((offset, idx) => {
        const segs = 36;
        for (let i = 0; i < segs; i++) {
          const a0 = offset + spin * 1.45 + (i / segs) * 1.45;
          const a1 = offset + spin * 1.45 + ((i + 1) / segs) * 1.45;
          const rx = 1.15 + tiltX;
          const ry = 0.45 + tiltY + idx * 0.25;
          const rz = idx === 0 ? 0.35 : -0.35;
          const p0 = project3D(Math.cos(a0) * rr, Math.sin(a0) * rr, 0, rx, ry, rz, cx, cy, 980);
          const p1 = project3D(Math.cos(a1) * rr, Math.sin(a1) * rr, 0, rx, ry, rz, cx, cy, 980);
          const isFront = (p0.z + p1.z) * 0.5 < 0;
          if (passMode === "back" && isFront) continue;
          if (passMode === "front" && !isFront) continue;
          const taper = Math.sin((i / segs) * Math.PI);
          ctx.strokeStyle =
            idx === 0 ? `rgba(${palette.primaryRgb}, ${(alpha * 0.92).toFixed(3)})` : `rgba(${palette.secondaryRgb}, ${(alpha * 0.78).toFixed(3)})`;
          ctx.lineWidth = 2 + taper * 9;
          ctx.beginPath();
          ctx.moveTo(p0.x, p0.y);
          ctx.lineTo(p1.x, p1.y);
          ctx.stroke();
        }
      });
      ctx.restore();
      drawAstrolabeRing(320, 1.28 + tiltX, -spin * 0.5 + tiltY, 0.12, alpha * 0.5, palette.silverRgb, 1.4, true, passMode, collapse);
      return;
    }
    drawAstrolabeRing(395, 1.12 + tiltX + Math.sin(spin * 0.4) * 0.18, spin * 0.55 + tiltY, 0.25, alpha * 0.88, palette.primaryRgb, 2.4, true, passMode, collapse);
    drawAstrolabeRing(515, 0.82 + tiltX, -spin * 0.42 + 0.8 + tiltY, 0.68, alpha * 0.56, palette.silverRgb, 1.4, true, passMode, collapse);
    drawAstrolabeRing(300, 1.32 + tiltX, spin * 0.85 + tiltY, -0.45, alpha * 0.65, palette.secondaryRgb, 1.7, false, passMode, collapse);
  }

  // 12fps Procedural Hand-Drawn Anime Lightning Arcs (high-energy sakuga glow + crisp core)
  function drawAnimeLightning(frame12, cx, cy, alpha, colorRgb, radiusScale) {
    drawAnimeLightningOn(ctx, frame12, cx, cy, alpha, colorRgb, radiusScale);
  }

  function drawStar(cx, cy, r, alpha, color) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.16, cy - r * 0.16);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx + r * 0.16, cy + r * 0.16);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.16, cy + r * 0.16);
    ctx.lineTo(cx - r, cy);
    ctx.lineTo(cx - r * 0.16, cy - r * 0.16);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawChevron(cx, cy, size, alpha) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.translate(cx, cy);
    ctx.fillStyle = palette.silver;
    ctx.beginPath();
    ctx.moveTo(0, -size);
    ctx.lineTo(size * 0.72, size * 0.75);
    ctx.lineTo(size * 0.38, size * 0.75);
    ctx.lineTo(0, -size * 0.18);
    ctx.lineTo(-size * 0.38, size * 0.75);
    ctx.lineTo(-size * 0.72, size * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = palette.primary;
    ctx.beginPath();
    ctx.arc(0, size * 0.32, size * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function getGreeting() {
    const h = new Date().getHours();
    const name = cfg.userName || "Pilot";
    if (cfg.lateNightGreeting && h >= 0 && h < 5) return `Late night coding, ${name}`;
    if (h < 12) return `Good morning, ${name}`;
    if (h < 18) return `Good afternoon, ${name}`;
    return `Good evening, ${name}`;
  }

  // Render the 1920x1080 virtual stage onto any target context
  function renderVirtualStage(g, t, isSplitRender) {
    const f12 = Math.floor(t * 12);
    const boRng = mulberry32(f12 * 3571 + 17);
    const boilX = (boRng() - 0.5) * 4.4;
    const boilY = (boRng() - 0.5) * 4.4;

    if (!isSplitRender) {
      g.fillStyle = palette.bg;
      g.fillRect(0, 0, W, H);
    } else {
      g.clearRect(0, 0, W, H);
    }

    // Camera impulse, sakuga rotation snap & damped spring recovery
    const shakeAmp = Number(cfg.shakeIntensity ?? 1.0);
    let camScale = 1.0;
    let camRot = 0;
    let shakeX = 0;
    let shakeY = 0;

    if (t < 0.85) {
      camScale = lerp(1.10, 1.02, easeOutExpo(t / 0.85));
    } else if (t >= 0.85 && t < 1.32) {
      camScale = 1.04;
    } else if (t >= 1.32 && t < 1.55) {
      camScale = lerp(1.03, 0.985, (t - 1.32) / 0.23); // breath pull-in
    } else if (t >= 1.55 && t < 1.83) {
      const step = Math.floor((t - 1.55) / 0.06);
      camScale = step % 2 === 0 ? 1.16 : 1.09;
      camRot = (step % 2 === 0 ? -0.032 : 0.034) * Math.min(1.5, shakeAmp);
      shakeX = (boRng() - 0.5) * 26 * shakeAmp;
      shakeY = (boRng() - 0.5) * 20 * shakeAmp;
    } else if (t >= 1.83 && t < 2.25) {
      const k = Math.exp(-(t - 1.83) * 10.5);
      camScale = 1.0 + 0.12 * k * Math.min(1.4, shakeAmp);
      shakeX = Math.sin(t * 220) * 16 * k * shakeAmp;
      shakeY = Math.cos(t * 180) * 12 * k * shakeAmp;
    } else if (t >= 2.25 && t < 5.15) {
      camScale = 1.0 + 0.024 * Math.sin((t - 2.25) * 0.9);
    }

    g.save();
    g.translate(W * 0.5 + shakeX, H * 0.5 + shakeY);
    g.rotate(camRot);
    g.scale(camScale, camScale);
    g.translate(-W * 0.5, -H * 0.5);

    // Eclipse corona behind subject
    const coronaA =
      t < 1.55
        ? smoothstep(0.05, 1.1, t) * 0.28
        : lerp(0.92, 0.45, clamp((t - 1.83) / 2.2, 0, 1)) * (1 - smoothstep(5.05, 5.45, t));
    if (coronaA > 0.01) {
      const gr = g.createRadialGradient(W * 0.5, H * 0.43, 40, W * 0.5, H * 0.43, 600);
      gr.addColorStop(0, `rgba(${palette.primaryRgb}, ${(coronaA * 0.52).toFixed(3)})`);
      gr.addColorStop(0.45, `rgba(${palette.secondaryRgb}, ${(coronaA * 0.16).toFixed(3)})`);
      gr.addColorStop(1, "rgba(7,8,13,0)");
      g.fillStyle = gr;
      g.fillRect(0, 0, W, H);
    }

    // 3D Astrolabe BACK pass (Phase 1 & Phase 4)
    const spin = t < 1.32 ? t * 0.72 : t < 1.55 ? 1.32 * 0.72 : 0.95 + (t - 1.55) * 1.05;
    const ringAlpha = (t < 0.85 ? smoothstep(0.1, 0.6, t) * 0.5 : t >= 1.83 ? 1.0 : 0.25) * (1 - smoothstep(5.05, 5.35, t));
    if (!isSplitRender || t < 5.25) {
      drawAstrolabeLayerOn(g, spin, ringAlpha, "back", 0);
    }

    // --------------------------------------------------------
    // PHASE 1 (0.00 - 0.85s): 12fps Hand-Drawn Genga Sketch Boil + 3 Brush Slashes
    // --------------------------------------------------------
    const midX = -smoothPX * 10;
    const midY = -smoothPY * 8;
    const floatY = t >= 1.83 ? Math.sin((t - 1.83) * 1.9) * 8 - 4 : 0;
    const charLift = t >= 1.95 ? -44 * smoothstep(1.95, 2.75, t) : 0;

    if (t < 0.85 && ART.sketchInk) {
      // Lines draw themselves outward from the chest core (pen-on-paper reveal)
      if (!drawBuf) {
        drawBuf = document.createElement("canvas");
        drawBuf.width = W;
        drawBuf.height = H;
      }
      const dg = drawBuf.getContext("2d");
      dg.globalCompositeOperation = "source-over";
      dg.clearRect(0, 0, W, H);
      dg.drawImage(ART.sketchInk, 0, 0, W, H);
      const rp = easeInOutCubic(clamp(t / 0.72, 0, 1));
      const rr = 40 + rp * Math.hypot(W, H) * 0.62;
      const rg = dg.createRadialGradient(W * 0.5, H * 0.56, 0, W * 0.5, H * 0.56, rr);
      rg.addColorStop(0, "rgba(0,0,0,1)");
      rg.addColorStop(0.82, "rgba(0,0,0,1)");
      rg.addColorStop(1, "rgba(0,0,0,0)");
      dg.globalCompositeOperation = "destination-in";
      dg.fillStyle = rg;
      dg.fillRect(0, 0, W, H);
      g.save();
      g.translate(boilX, boilY);
      g.globalCompositeOperation = "screen";
      g.globalAlpha = 0.98;
      g.drawImage(drawBuf, 0, 0, W, H);
      g.restore();

      // 3 Diagonal white-gold ink brush slashes carving the screen
      [0.08, 0.32, 0.56].forEach((ts, idx) => {
        if (t >= ts && t <= ts + 0.35) {
          const p = easeOutExpo((t - ts) / 0.24);
          const fade = 1 - smoothstep(ts + 0.16, ts + 0.35, t);
          g.save();
          g.translate(W * (0.28 + idx * 0.22), H * (0.32 + idx * 0.14));
          g.rotate(-0.56 + idx * 0.28);
          g.fillStyle = idx === 1 ? `rgba(${palette.primaryRgb}, ${fade.toFixed(3)})` : `rgba(${palette.silverRgb}, ${fade.toFixed(3)})`;
          g.fillRect(-750 * p, -4, 1500 * p, 8 * fade + 1.5);
          g.restore();
        }
      });
    }

    // --------------------------------------------------------
    // PHASE 2 (0.85 - 1.55s): Dual Tilted Manga Close-Up Panels + Closed-Eyes Breath Hold
    // --------------------------------------------------------
    if (t >= 0.85 && t < 1.32) {
      g.save();
      if (ART.sketchInk) {
        g.globalCompositeOperation = "screen";
        g.globalAlpha = 0.45;
        g.drawImage(ART.sketchInk, boilX, boilY, W, H);
        g.globalCompositeOperation = "source-over";
        g.globalAlpha = 1;
      }

      const drawMangaPanel = (label, cropX, cropY, cropW, cropH, cx, cy, pw, ph, rot, enterDir) => {
        const pT = clamp((t - 0.85) / 0.24, 0, 1);
        const slideIn = easeOutExpo(pT);
        g.save();
        g.translate(cx + (1 - slideIn) * enterDir * 220, cy);
        g.rotate(rot);
        g.beginPath();
        g.rect(-pw * 0.5, -ph * 0.5, pw, ph);
        g.clip();
        g.fillStyle = "#07080D";
        g.fillRect(-pw * 0.5, -ph * 0.5, pw, ph);

        const zoomSrc = ART.awake || ART.impactInvert;
        if (zoomSrc) {
          g.save();
          g.filter = "contrast(1.38) saturate(0.75) brightness(1.06)";
          g.drawImage(zoomSrc, cropX, cropY, cropW, cropH, -pw * 0.5 + boilX * 1.4, -ph * 0.5 + boilY * 1.4, pw, ph);
          g.restore();
        }
        if (ART.sketchInk) {
          g.save();
          g.globalCompositeOperation = "screen";
          g.globalAlpha = 0.78;
          g.drawImage(ART.sketchInk, cropX, cropY, cropW, cropH, -pw * 0.5 + boilX * 2, -ph * 0.5 + boilY * 2, pw, ph);
          g.restore();
        }
        g.strokeStyle = palette.primary;
        g.lineWidth = 6;
        g.strokeRect(-pw * 0.5 + 3, -ph * 0.5 + 3, pw - 6, ph - 6);
        g.fillStyle = palette.primary;
        g.fillRect(-pw * 0.5, -ph * 0.5, 290, 38);
        g.fillStyle = "#07080D";
        g.font = '800 18px "Segoe UI", "Microsoft YaHei UI", sans-serif';
        g.textAlign = "left";
        g.fillText(label, -pw * 0.5 + 16, -ph * 0.5 + 25);
        g.restore();
      };

      // Top tilted Eye Close-Up panel
      drawMangaPanel("SEQ 01 // OCULAR LOCK", W * 0.25, H * 0.20, W * 0.50, H * 0.23, W * 0.52, H * 0.33, 1340, 330, -0.09, -1);
      // Bottom tilted Hands / Core Close-Up panel (enters slightly staggered at 0.90s so dual impact hits by 0.95s)
      if (t >= 0.89) {
        drawMangaPanel("SEQ 02 // CORE IGNITION", W * 0.24, H * 0.52, W * 0.52, H * 0.25, W * 0.48, H * 0.71, 1340, 330, 0.08, 1);
      }

      // Strong 12fps anime lightning across both manga panels
      drawAnimeLightningOn(g, f12, W * 0.5, H * 0.48, 0.98, palette.primaryRgb, 1.55);
      g.restore();
    } else if (t >= 1.32 && t < 1.55) {
      // Closed-eyes breath freeze + inward-pulling energy lines
      g.save();
      g.translate(midX, midY);
      if (ART.closed) g.drawImage(ART.closed, 0, 0, W, H);
      if (ART.sketchInk) {
        g.globalCompositeOperation = "screen";
        g.globalAlpha = 0.65;
        g.drawImage(ART.sketchInk, boilX * 0.5, boilY * 0.5, W, H);
      }
      g.restore();
      const pull = (t - 1.32) / 0.23;
      drawStar(W * 0.5, H * 0.56, 22 * (1 - pull * 0.6), 0.95, palette.silver);
    }

    // --------------------------------------------------------
    // PHASE 3 (1.55 - 1.83s): 8-Frame Sakuga Impact Explosion!
    // --------------------------------------------------------
    if (t >= 1.55 && t < 1.83) {
      const p3 = t - 1.55;
      if (p3 < 0.06 && ART.impactInvert) {
        g.drawImage(ART.impactInvert, 0, 0, W, H);
      } else if (p3 < 0.12 && ART.impactCrimson) {
        g.drawImage(ART.impactCrimson, 0, 0, W, H);
      } else if (p3 < 0.20) {
        // Giant Sakuga Impact Crimson + Voronoi Shards + Crisp Overlying Kanji!
        g.fillStyle = "#07080D";
        g.fillRect(0, 0, W, H);
        if (ART.impactCrimson) {
          g.globalAlpha = 0.78;
          g.drawImage(ART.impactCrimson, 0, 0, W, H);
          g.globalAlpha = 1;
        } else if (ART.impactInvert) {
          g.globalAlpha = 0.65;
          g.drawImage(ART.impactInvert, 0, 0, W, H);
          g.globalAlpha = 1;
        }
      } else if (ART.impactInvert) {
        g.drawImage(ART.impactInvert, 0, 0, W, H);
      }

      // 48 Jagged Manga Impact Spikes
      g.save();
      g.globalCompositeOperation = "screen";
      for (let i = 0; i < impactSpikes.length; i++) {
        const sp = impactSpikes[i];
        g.strokeStyle = sp.accent ? `rgba(${palette.primaryRgb}, 0.85)` : "rgba(255,255,255,0.72)";
        g.lineWidth = sp.w;
        g.beginPath();
        g.moveTo(W * 0.5 + Math.cos(sp.ang) * sp.r0, H * 0.44 + Math.sin(sp.ang) * sp.r0);
        g.lineTo(W * 0.5 + Math.cos(sp.ang) * (sp.r0 + sp.len), H * 0.44 + Math.sin(sp.ang) * (sp.r0 + sp.len));
        g.stroke();
      }
      g.restore();

      // Explosive Voronoi Shards during peak impact frames!
      const idt = p3 + 0.12;
      for (let i = 0; i < voronoiShards.length; i++) {
        const vs = voronoiShards[i];
        const dist = idt * vs.spd * 0.65;
        const vx = W * 0.5 + Math.cos(vs.ang) * dist;
        const vy = H * 0.44 + Math.sin(vs.ang) * dist * 0.68;
        g.save();
        g.translate(vx, vy);
        g.rotate(idt * vs.rotSpd);
        g.fillStyle = vs.accent ? `rgba(${palette.primaryRgb}, 0.92)` : "rgba(255,255,255,0.86)";
        g.strokeStyle = "#07080D";
        g.lineWidth = 3;
        g.beginPath();
        vs.pts.forEach(([px, py], idx) => (idx === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
        g.closePath();
        g.fill();
        g.stroke();
        g.restore();
      }

      // Calligraphy 「破」 slams in over the impact frames: brush swash + ink glyph + seal
      if (p3 >= 0.07 && p3 < 0.28) {
        const k = clamp((p3 - 0.07) / 0.06, 0, 1);
        const slam = 1 + 0.28 * (1 - easeOutExpo(k));
        g.save();
        paintSwash(g, W * 0.16, H * 0.66, W * 0.86, H * 0.3, 210, palette.primaryRgb, 4242, easeOutExpo(k * 1.4), 0.95);
        g.translate(W * 0.5, H * 0.47);
        g.rotate(-0.07);
        g.scale(slam, slam);
        const po = brushGlyph("破", 620, 77, "失重");
        g.drawImage(po, -po.width / 2, -po.height / 2);
        g.restore();
      }
    }

    // --------------------------------------------------------
    // PHASE 4 (1.83 - 5.25s): Living Denoised Cel Awakening + 12fps Ink & Lightning
    // --------------------------------------------------------
    if (t >= 1.83 && t < 5.35) {
      const charFadeOut = isSplitRender ? 1.0 : 1 - smoothstep(5.05, 5.32, t);
      if (!useCustomDom && ART.awake) {
        g.save();
        g.translate(midX, floatY + charLift + midY);
        g.globalAlpha = charFadeOut;
        g.drawImage(ART.awake, 0, 0, W, H);

        // Living 12fps pulsing Genga ink highlight so it NEVER feels like a dead static frame
        if (ART.sketchInk) {
          g.globalCompositeOperation = "screen";
          const inkPulse = 0.34 + 0.18 * Math.sin(t * 9.0);
          g.globalAlpha = charFadeOut * inkPulse;
          g.drawImage(ART.sketchInk, boilX * 0.55, boilY * 0.55, W, H);
        }
        g.restore();
      }

      // Voronoi Explosion Shards flying outward (1.83 -> 2.40s)
      if (t >= 1.83 && t <= 2.40) {
        const dt = t - 1.65;
        const fade = 1 - smoothstep(2.05, 2.40, t);
        for (let i = 0; i < voronoiShards.length; i++) {
          const vs = voronoiShards[i];
          const dist = dt * vs.spd;
          const vx = W * 0.5 + Math.cos(vs.ang) * dist;
          const vy = H * 0.44 + Math.sin(vs.ang) * dist * 0.68;
          g.save();
          g.translate(vx, vy);
          g.rotate(dt * vs.rotSpd);
          g.fillStyle = vs.accent ? `rgba(${palette.primaryRgb}, ${(fade * 0.85).toFixed(3)})` : `rgba(${palette.silverRgb}, ${(fade * 0.72).toFixed(3)})`;
          g.beginPath();
          vs.pts.forEach(([px, py], idx) => (idx === 0 ? g.moveTo(px, py) : g.lineTo(px, py)));
          g.closePath();
          g.fill();
          g.restore();
        }
      }

      // 12fps Crackling Anime Lightning around Character & Core (1.83 -> 5.05s)
      if (t >= 1.83 && t < 5.08) {
        const la = (t < 2.5 ? 0.98 : 0.72) * (1 - smoothstep(4.65, 5.08, t));
        drawAnimeLightningOn(g, f12, W * 0.5 + midX, H * 0.48 + floatY + charLift, la, palette.primaryRgb, t < 2.4 ? 1.55 : 1.25);
      }

      // Flying ink speed-strokes along outer left/right margins
      if (t >= 1.85 && t < 4.95) {
        const ma = smoothstep(1.85, 2.1, t) * (1 - smoothstep(4.5, 4.95, t));
        g.save();
        for (let i = 0; i < marginStrokes.length; i++) {
          const ms = marginStrokes[i];
          const mx = ms.side > 0 ? W - ms.xOff : ms.xOff;
          const my = ((ms.y0 - (t - 1.85) * ms.spd) % (H + 240) + (H + 240)) % (H + 240) - 120;
          g.strokeStyle = i % 3 === 0 ? `rgba(${palette.primaryRgb}, ${(ma * 0.55).toFixed(3)})` : `rgba(${palette.silverRgb}, ${(ma * 0.30).toFixed(3)})`;
          g.lineWidth = ms.w;
          g.beginPath();
          g.moveTo(mx, my);
          g.lineTo(mx, my + ms.len);
          g.stroke();
        }
        g.restore();
      }
    }

    // FX Burst Overlays (1.83 -> 2.45s)
    if (t >= 1.83 && t <= 2.45) {
      const f = 1 - clamp((t - 1.83) / 0.62, 0, 1);
      g.save();
      g.globalCompositeOperation = "screen";
      if (cfg.fxStyle === "glitch-overdrive") {
        for (let i = 0; i < glitchSlices.length; i++) {
          const gl = glitchSlices[i];
          const jitter = Math.sin(t * 95 + i * 3) * gl.dx * f;
          g.fillStyle = gl.accent ? `rgba(${palette.primaryRgb}, ${(f * 0.58).toFixed(3)})` : `rgba(${palette.secondaryRgb}, ${(f * 0.58).toFixed(3)})`;
          g.fillRect(Math.max(0, jitter), gl.y, W * 0.85, gl.h * f + 2);
        }
      } else {
        const flG = g.createLinearGradient(0, H * 0.36, W, H * 0.36);
        flG.addColorStop(0, "rgba(0,0,0,0)");
        flG.addColorStop(0.5, `rgba(${palette.primaryRgb}, ${(f * 0.92).toFixed(3)})`);
        flG.addColorStop(1, "rgba(0,0,0,0)");
        g.fillStyle = flG;
        g.fillRect(0, H * 0.352, W, 16 * f + 2);
      }
      const swR = easeOutExpo((t - 1.83) / 0.55) * 1120;
      g.strokeStyle = `rgba(${palette.primaryRgb}, ${(f * 0.88).toFixed(3)})`;
      g.lineWidth = 4.5 * f + 1;
      g.beginPath();
      g.arc(W * 0.5, H * 0.44, swR, 0, Math.PI * 2);
      g.stroke();
      g.restore();
    }

    // 3D Astrolabe FRONT pass
    drawAstrolabeLayerOn(g, spin, ringAlpha, "front", 0);

    // Floating zero-G geometric shards
    if (t >= 1.83 && t < 5.25 && cfg.particleDensity !== "low") {
      const shardLimit = cfg.particleDensity === "medium" ? 28 : shards.length;
      const sa = smoothstep(1.83, 2.15, t) * (1 - smoothstep(4.85, 5.25, t));
      const dt = t - 1.83;
      for (let i = 0; i < shardLimit; i++) {
        const sh = shards[i];
        const d = sh.dist + dt * 42 * sh.z;
        const px = W * 0.5 + Math.cos(sh.angle + dt * 0.14) * d + smoothPX * 22 * sh.z;
        const py = H * 0.46 + Math.sin(sh.angle + dt * 0.14) * d * 0.62 - dt * 18 * sh.z + smoothPY * 16 * sh.z;
        g.save();
        g.translate(px, py);
        g.rotate(sh.rot + dt * sh.spin);
        g.fillStyle = sh.isAccent ? `rgba(${palette.primaryRgb}, ${(sa * 0.72).toFixed(3)})` : `rgba(${palette.silverRgb}, ${(sa * 0.48).toFixed(3)})`;
        g.beginPath();
        g.moveTo(0, -sh.size);
        g.lineTo(sh.size * 0.55, 0);
        g.lineTo(0, sh.size * 0.65);
        g.lineTo(-sh.size * 0.45, 0);
        g.closePath();
        g.fill();
        g.restore();
      }
    }

    // 1-Frame white flash on awakening snap (1.83 -> 1.90s)
    if (t >= 1.83 && t <= 1.91 && cfg.fxStyle !== "eclipse-corona") {
      const fl = 1 - (t - 1.83) / 0.08;
      g.fillStyle = `rgba(255,255,255, ${(fl * 0.42).toFixed(3)})`;
      g.fillRect(0, 0, W, H);
    }

    g.restore();

    // Unshaken HUD Layer (always pinned safely inside 1920x1080 even during sakuga camera impact!)
    if (!isSplitRender && cfg.showRarityBadge && t >= 0.2 && t <= 5.15) {
      const ba = smoothstep(0.2, 0.55, t) * (1 - smoothstep(4.8, 5.15, t));
      const tag = cfg.rarityTag || "ZERO-G // PROTOCOL";
      g.save();
      g.globalAlpha = ba;
      g.font = '600 15px "Segoe UI", "PingFang SC", "Microsoft YaHei UI", sans-serif';
      const tw = Math.max(180, g.measureText(tag).width + 30);
      g.fillStyle = "rgba(7,8,13,0.68)";
      g.fillRect(68, 60, tw, 46);
      g.textAlign = "left";
      g.fillStyle = `rgba(${palette.silverRgb}, 0.92)`;
      g.fillText(tag, 84, 86);
      g.fillStyle = palette.primary;
      g.fillRect(84, 96, 96, 2.5);
      g.restore();
    }

    // Bottom HUD revealed via crisp horizontal gold ink-slash wipe (2.15 -> 5.15s)
    if (!isSplitRender && t >= 2.15 && t <= 5.15) {
      const wipe = easeOutExpo(clamp((t - 2.15) / 0.35, 0, 1));
      const ta = 1 - smoothstep(4.78, 5.15, t);
      g.save();
      g.globalAlpha = ta;
      g.beginPath();
      const halfSpan = wipe * (W * 0.52);
      g.rect(W * 0.5 - halfSpan, H * 0.78, halfSpan * 2, H * 0.22);
      g.clip();

      const sc = g.createLinearGradient(0, H * 0.78, 0, H);
      sc.addColorStop(0, "rgba(7,8,13,0)");
      sc.addColorStop(0.38, `rgba(${palette.bgRgb}, 0.86)`);
      sc.addColorStop(1, `rgba(${palette.bgRgb}, 0.98)`);
      g.fillStyle = sc;
      g.fillRect(0, H * 0.78, W, H * 0.22);

      // hand-painted ink swash under the brush title
      const sw = easeOutExpo(clamp((t - 2.2) / 0.42, 0, 1));
      paintSwash(g, W * 0.5 - 260, 902, W * 0.5 + 270, 884, 78, palette.primaryRgb, 913, sw, 0.78);
      g.textAlign = "center";
      g.shadowColor = "rgba(0,0,0,0.9)";
      g.shadowBlur = 16;
      const tIn = easeOutExpo(clamp((t - 2.3) / 0.3, 0, 1));
      g.save();
      g.translate(W * 0.5, 928);
      g.scale(1.18 - 0.18 * tIn, 1.18 - 0.18 * tIn);
      g.globalAlpha *= tIn;
      g.fillStyle = palette.silver;
      g.font = `96px ${BRUSH}`;
      g.fillText("反重力", 0, 0);
      g.restore();

      g.fillStyle = `rgba(${palette.silverRgb}, 0.82)`;
      g.font = '600 15px "Segoe UI", sans-serif';
      g.fillText("A  N  T  I  G  R  A  V  I  T  Y", W * 0.5, 966);

      g.fillStyle = palette.primary;
      g.font = `30px ${BRUSH}`;
      g.fillText((cfg.subtitleCn || "").replace(/\s*·\s*/g, "\u3000"), W * 0.5, 1008);
      g.fillStyle = `rgba(${palette.silverRgb}, 0.72)`;
      g.font = 'italic 400 17px "Georgia", serif';
      g.fillText(`${getGreeting()}  \u2014  ${cfg.tagline || ""}`, W * 0.5, 1042);
      g.restore();
    }

    // Sync custom DOM fallback if used
    if (useCustomDom && customAwake && customClosed && customBlue) {
      const bpAlpha = t < 0.85 ? smoothstep(0.05, 0.45, t) : t < 1.83 ? 0.35 : 0;
      const closedOp = t >= 1.32 && t < 1.55 ? 1 : 0;
      const awakeOp = t >= 1.83 && t < 5.25 ? 1 - smoothstep(4.95, 5.25, t) : 0;
      customBlue.style.opacity = String(bpAlpha.toFixed(3));
      customBlue.style.clipPath = "inset(0 0 0 0)";
      const tf = `translate3d(${(shakeX * 0.3 + midX * 0.3).toFixed(1)}px, ${(floatY * 0.4).toFixed(1)}px, 0) scale(${camScale.toFixed(4)})`;
      customClosed.style.opacity = String(closedOp.toFixed(3));
      customClosed.style.transform = tf;
      customAwake.style.opacity = String(awakeOp.toFixed(3));
      customAwake.style.transform = tf;
      customAwake.style.filter = t >= 1.55 && t < 1.83 ? "grayscale(1) contrast(3.2) brightness(1.4)" : "none";
    }
  }

  // Context-parameterized helpers so splitBuf shares exact same drawing code
  function drawAstrolabeLayerOn(g, spin, alpha, passMode, collapse) {
    if (alpha <= 0.01) return;
    const tiltX = smoothPY * 0.14;
    const tiltY = smoothPX * 0.16;
    const st = cfg.astrolabeStyle || "armillary";
    const drawR = (r, rx, ry, rz, a, rgb, w, tk, sg) => {
      const cx = W * 0.5 + smoothPX * 16;
      const cy = H * 0.44 + smoothPY * 12;
      const segs = sg || 120;
      const rr = r * (1 - collapse * 0.94);
      g.save();
      g.lineWidth = w;
      for (let i = 0; i < segs; i++) {
        const a0 = (i / segs) * Math.PI * 2;
        const a1 = ((i + 1) / segs) * Math.PI * 2;
        const p0 = project3D(Math.cos(a0) * rr, Math.sin(a0) * rr, 0, rx, ry, rz, cx, cy, 980);
        const p1 = project3D(Math.cos(a1) * rr, Math.sin(a1) * rr, 0, rx, ry, rz, cx, cy, 980);
        const isFront = (p0.z + p1.z) * 0.5 < 0;
        if (passMode === "back" && isFront) continue;
        if (passMode === "front" && !isFront) continue;
        g.strokeStyle = `rgba(${rgb}, ${(a * (isFront ? 1.0 : 0.38)).toFixed(3)})`;
        g.beginPath();
        g.moveTo(p0.x, p0.y);
        g.lineTo(p1.x, p1.y);
        g.stroke();
        if (tk && i % 4 === 0) {
          const len = i % 16 === 0 ? 18 : 8;
          const pt = project3D(Math.cos(a0) * (rr - len), Math.sin(a0) * (rr - len), 0, rx, ry, rz, cx, cy, 980);
          g.beginPath();
          g.moveTo(p0.x, p0.y);
          g.lineTo(pt.x, pt.y);
          g.stroke();
        }
      }
      g.restore();
    };
    if (st === "minimal") {
      drawR(430, 1.18 + tiltX, spin * 0.35 + tiltY, 0.18, alpha * 0.55, palette.primaryRgb, 1.8, false, 96);
    } else if (st === "cyber-hex") {
      drawR(420, 1.08 + tiltX, spin * 0.6 + tiltY, 0.22, alpha * 0.85, palette.primaryRgb, 2.5, false, 6);
      drawR(520, 0.84 + tiltX, -spin * 0.45 + tiltY, -0.35, alpha * 0.58, palette.secondaryRgb, 1.8, false, 6);
      drawR(310, 1.32 + tiltX, spin * 0.9 + tiltY, 0.45, alpha * 0.62, palette.silverRgb, 1.5, false, 8);
      if (passMode === "front") {
        g.save();
        g.strokeStyle = `rgba(${palette.primaryRgb}, ${(alpha * 0.58).toFixed(3)})`;
        g.lineWidth = 2;
        const pad = 44;
        const bl = 28;
        [[pad, pad, 1, 1], [W - pad, pad, -1, 1], [pad, H - pad, 1, -1], [W - pad, H - pad, -1, -1]].forEach(([bx, by, sx, sy]) => {
          g.beginPath();
          g.moveTo(bx, by + sy * bl);
          g.lineTo(bx, by);
          g.lineTo(bx + sx * bl, by);
          g.stroke();
        });
        g.restore();
      }
    } else if (st === "orbit-blades") {
      const cx = W * 0.5 + smoothPX * 16;
      const cy = H * 0.44 + smoothPY * 12;
      const rr = 435 * (1 - collapse * 0.94);
      g.save();
      [0, Math.PI].forEach((offset, idx) => {
        const segs = 36;
        for (let i = 0; i < segs; i++) {
          const a0 = offset + spin * 1.45 + (i / segs) * 1.45;
          const a1 = offset + spin * 1.45 + ((i + 1) / segs) * 1.45;
          const p0 = project3D(Math.cos(a0) * rr, Math.sin(a0) * rr, 0, 1.15 + tiltX, 0.45 + tiltY + idx * 0.25, idx === 0 ? 0.35 : -0.35, cx, cy, 980);
          const p1 = project3D(Math.cos(a1) * rr, Math.sin(a1) * rr, 0, 1.15 + tiltX, 0.45 + tiltY + idx * 0.25, idx === 0 ? 0.35 : -0.35, cx, cy, 980);
          const isFront = (p0.z + p1.z) * 0.5 < 0;
          if (passMode === "back" && isFront) continue;
          if (passMode === "front" && !isFront) continue;
          const taper = Math.sin((i / segs) * Math.PI);
          g.strokeStyle = idx === 0 ? `rgba(${palette.primaryRgb}, ${(alpha * 0.92).toFixed(3)})` : `rgba(${palette.secondaryRgb}, ${(alpha * 0.78).toFixed(3)})`;
          g.lineWidth = 2 + taper * 9;
          g.beginPath();
          g.moveTo(p0.x, p0.y);
          g.lineTo(p1.x, p1.y);
          g.stroke();
        }
      });
      g.restore();
      drawR(320, 1.28 + tiltX, -spin * 0.5 + tiltY, 0.12, alpha * 0.5, palette.silverRgb, 1.4, true, 120);
    } else {
      drawR(395, 1.12 + tiltX + Math.sin(spin * 0.4) * 0.18, spin * 0.55 + tiltY, 0.25, alpha * 0.88, palette.primaryRgb, 2.4, true, 120);
      drawR(515, 0.82 + tiltX, -spin * 0.42 + 0.8 + tiltY, 0.68, alpha * 0.56, palette.silverRgb, 1.4, true, 120);
      drawR(300, 1.32 + tiltX, spin * 0.85 + tiltY, -0.45, alpha * 0.65, palette.secondaryRgb, 1.7, false, 120);
    }
  }

  function drawAnimeLightningOn(g, frame12, cx, cy, alpha, colorRgb, radiusScale) {
    if (alpha <= 0.01) return;
    const lrng = mulberry32(frame12 * 7919 + 131);
    g.save();
    g.globalCompositeOperation = "screen";
    g.lineCap = "round";
    g.lineJoin = "round";
    for (let a = 0; a < 7; a++) {
      const baseAng = lrng() * Math.PI * 2;
      let px = cx + Math.cos(baseAng) * (110 * radiusScale);
      let py = cy + Math.sin(baseAng) * (85 * radiusScale);
      const pts = [[px, py]];
      const branches = [];
      for (let s = 0; s < 8; s++) {
        const ang = baseAng + (lrng() - 0.5) * 1.15;
        const step = (44 + lrng() * 68) * radiusScale;
        px += Math.cos(ang) * step;
        py += Math.sin(ang) * step;
        pts.push([px, py]);
        if ((s === 2 || s === 5) && lrng() > 0.25) {
          branches.push([
            [px, py],
            [px + Math.cos(ang + (lrng() > 0.5 ? 0.78 : -0.78)) * 90 * radiusScale, py + Math.sin(ang + (lrng() > 0.5 ? 0.78 : -0.78)) * 90 * radiusScale],
          ]);
        }
      }
      // Glow halo pass
      g.strokeStyle = `rgba(${colorRgb}, ${(alpha * 0.48).toFixed(3)})`;
      g.lineWidth = (9.5 - a * 0.6) * radiusScale;
      g.beginPath();
      pts.forEach(([x, y], idx) => (idx === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      branches.forEach(([p0, p1]) => { g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); });
      g.stroke();
      // Crisp bright core pass
      g.strokeStyle = a % 2 === 0 ? `rgba(255,255,255, ${(alpha * 0.92).toFixed(3)})` : `rgba(${colorRgb}, ${alpha.toFixed(3)})`;
      g.lineWidth = 3.2 - a * 0.22;
      g.beginPath();
      pts.forEach(([x, y], idx) => (idx === 0 ? g.moveTo(x, y) : g.lineTo(x, y)));
      branches.forEach(([p0, p1]) => { g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); });
      g.stroke();
    }
    g.restore();
  }

  let voicePlayed = false;

  function renderAt(rawSec) {
    const dur = Math.max(3.5, Number(cfg.durationSec) || 6.5);
    const scaleT = dur / 6.5;
    const t = clamp(rawSec / scaleT, 0, 6.5);

    smoothPX += (pointerX - smoothPX) * 0.12;
    smoothPY += (pointerY - smoothPY) * 0.12;

    if (!isStudio && cfg.enableSound && cfg.customVoiceUrl && !voicePlayed && t >= 1.83) {
      voicePlayed = true;
      const vEl = document.getElementById("voice-audio");
      if (vEl) {
        vEl.src = cfg.customVoiceUrl;
        vEl.volume = 0.92;
        vEl.play().catch(() => {});
      }
    }

    const cw = canvas.width;
    const ch = canvas.height;
    ctx.clearRect(0, 0, cw, ch);

    // Fill 100% of any aspect ratio (16:10, 16:9, 21:9) with void + full-bleed star dust
    if (!useCustomDom) {
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, cw, ch);
      for (let i = 0; i < stars.length; i++) {
        const st = stars[i];
        const tw = 0.45 + 0.55 * Math.sin(t * st.sp + st.ph);
        ctx.fillStyle = `rgba(${palette.silverRgb}, ${(st.bright * tw * 0.55).toFixed(3)})`;
        ctx.fillRect(st.x * cw, st.y * ch, st.r, st.r);
      }
    }

    // CONTAIN-FIT virtual 1920x1080 stage so ZERO badges/titles ever clip on 16:10 DPI!
    const scale = Math.min(cw / W, ch / H);
    const ox = (cw - W * scale) * 0.5;
    const oy = (ch - H * scale) * 0.5;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    if (t < 5.15) {
      renderVirtualStage(ctx, t, false);
    } else {
      // PHASE 5 (5.15 - 6.50s): Diagonal 22-deg Screen-Split Collapse + Chevron Reveal!
      renderVirtualStage(sctx, 4.78, true);
      // Softly feather outer 14% horizontal edges of splitBuf so hair/artwork never reveals a hard vertical edge when sliding
      sctx.save();
      sctx.globalCompositeOperation = "destination-in";
      const edgeMask = sctx.createLinearGradient(0, 0, W, 0);
      edgeMask.addColorStop(0, "rgba(0,0,0,0)");
      edgeMask.addColorStop(0.14, "rgba(0,0,0,1)");
      edgeMask.addColorStop(0.86, "rgba(0,0,0,1)");
      edgeMask.addColorStop(1, "rgba(0,0,0,0)");
      sctx.fillStyle = edgeMask;
      sctx.fillRect(0, 0, W, H);
      sctx.restore();

      const spP = easeInOutCubic(clamp((t - 5.18) / 0.56, 0, 1));
      const slide = spP * 680;
      const dx = Math.cos(0.38) * slide;
      const dy = Math.sin(0.38) * slide;
      const halfScale = 1 + spP * 0.14;
      const splitFade = 1 - smoothstep(5.48, 5.88, t);

      if (splitFade > 0.01) {
        ctx.save();
        ctx.globalAlpha = splitFade;
        // Top-left split half
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-400, -400);
        ctx.lineTo(W + 400, -400);
        ctx.lineTo(W + 400, H * 0.24 - 400 * 0.27);
        ctx.lineTo(-400, H * 0.76 + 400 * 0.27);
        ctx.closePath();
        ctx.clip();
        ctx.translate(W * 0.5 - dx, H * 0.5 - dy);
        ctx.scale(halfScale, halfScale);
        ctx.drawImage(splitBuf, -W * 0.5, -H * 0.5);
        ctx.restore();

        // Bottom-right split half
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(-400, H * 0.76 + 400 * 0.27);
        ctx.lineTo(W + 400, H * 0.24 - 400 * 0.27);
        ctx.lineTo(W + 400, H + 400);
        ctx.lineTo(-400, H + 400);
        ctx.closePath();
        ctx.clip();
        ctx.translate(W * 0.5 + dx, H * 0.5 + dy);
        ctx.scale(halfScale, halfScale);
        ctx.drawImage(splitBuf, -W * 0.5, -H * 0.5);
        ctx.restore();
        ctx.restore();
      }

      // Razor-sharp diagonal cut slash line (5.15 -> 5.55s)
      if (t <= 5.65) {
        const lineA = 1 - smoothstep(5.32, 5.65, t);
        ctx.save();
        ctx.strokeStyle = `rgba(${palette.primaryRgb}, ${lineA.toFixed(3)})`;
        ctx.lineWidth = 8 * lineA + 2;
        ctx.beginPath();
        ctx.moveTo(-40, H * 0.77);
        ctx.lineTo(W + 40, H * 0.23);
        ctx.stroke();
        ctx.restore();
      }

      // Antigravity Chevron Logo & Ready Badge in center
      if (t >= 5.38) {
        const logoIn = easeOutExpo(clamp((t - 5.38) / 0.48, 0, 1));
        const logoFade = 1 - smoothstep(6.15, 6.48, t);
        drawChevron(W * 0.5, H * 0.45, 60 * (0.7 + 0.3 * logoIn), logoIn * logoFade);
        if (t >= 5.58) {
          ctx.save();
          ctx.globalAlpha = smoothstep(5.58, 5.88, t) * logoFade;
          ctx.textAlign = "center";
          ctx.fillStyle = palette.silver;
          ctx.font = `44px ${BRUSH}`;
          ctx.fillText("零重力\u3000已就绪", W * 0.5, H * 0.585);
          ctx.fillStyle = `rgba(${palette.silverRgb}, 0.6)`;
          ctx.font = '600 13px "Segoe UI", sans-serif';
          ctx.fillText("W O R K S P A C E   R E A D Y", W * 0.5, H * 0.585 + 40);
          ctx.restore();
        }
      }
    }

    if (t >= 6.25) {
      const endDark = smoothstep(6.25, 6.5, t);
      ctx.fillStyle = `rgba(${palette.bgRgb}, ${endDark.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
  }

  // Audio playback
  const audioEl = document.getElementById("ignition-audio");
  if (!isStudio && cfg.enableSound && audioEl) {
    if (cfg.customAudioUrl) audioEl.src = cfg.customAudioUrl;
    audioEl.volume = 0.85;
    audioEl.play().catch(() => {});
  }

  let closed = false;
  function finishAndClose() {
    if (closed || isStudio) return;
    closed = true;
    document.title = "__AGY_DONE__";
    try {
      window.close();
    } catch {}
  }

  if (!isStudio) {
    window.addEventListener("click", finishAndClose);
    window.addEventListener("keydown", (e) => {
      if (e.key === "Escape" || e.key === " " || e.key === "Enter") {
        finishAndClose();
      }
    });
  }

  let studioPlaying = isStudio;
  let studioTime = isStudio ? 2.8 : 0;
  let lastFrameMs = performance.now();

  window.__renderSplashAt = function (sec) {
    studioTime = clamp(Number(sec) || 0, 0, Number(cfg.durationSec) || 6.5);
    renderAt(studioTime);
  };
  window.__AGY_SET_PLAYING = function (playing) {
    studioPlaying = Boolean(playing);
    lastFrameMs = performance.now();
  };
  window.__AGY_UPDATE_CONFIG = function (patch) {
    cfg = Object.assign({}, cfg, patch || {});
    palette = buildPalette(cfg);
    if (tintNode) tintNode.setAttribute("values", palette.tintMatrix);
    syncCustomLayerSources();
    if (cfg.artUrls) {
      loadArtUrls(cfg.artUrls, () => renderAt(studioTime));
    } else {
      renderAt(studioTime);
    }
  };

  window.addEventListener("message", (ev) => {
    const d = ev.data;
    if (!d || typeof d !== "object") return;
    if (d.type === "updateConfig") window.__AGY_UPDATE_CONFIG(d.config);
    if (d.type === "seek") window.__renderSplashAt(d.time);
    if (d.type === "setPlaying") window.__AGY_SET_PLAYING(d.playing);
  });

  const isHeadlessVerify = urlParams.has("t");
  const fontsReady = document.fonts
    ? Promise.all([document.fonts.load(`96px ${BRUSH}`, "破反重力已就绪"), document.fonts.ready]).catch(() => {})
    : Promise.resolve();
  if (isHeadlessVerify) {
    Promise.all([fontsReady, imagesReady]).then(() => {
      renderAt(parseFloat(urlParams.get("t")) || 0);
    });
    return;
  }

  Promise.race([
    Promise.all([fontsReady, imagesReady]),
    new Promise((r) => setTimeout(r, 400)),
  ]).then(() => {
    const startMs = performance.now();
    lastFrameMs = startMs;
    function tick(now) {
      if (closed) return;
      const dur = Math.max(3.5, Number(cfg.durationSec) || 6.5);
      if (isStudio) {
        if (studioPlaying) {
          const dt = (now - lastFrameMs) / 1000;
          studioTime = (studioTime + dt) % (dur + 0.25);
          if (window.parent && window.parent !== window) {
            window.parent.postMessage({ type: "timeUpdate", time: Math.min(studioTime, dur) }, "*");
          }
        }
        lastFrameMs = now;
        renderAt(Math.min(studioTime, dur));
        requestAnimationFrame(tick);
        return;
      }
      const elapsed = (now - startMs) / 1000;
      renderAt(Math.min(elapsed, dur));
      if (elapsed >= dur + 0.08) {
        finishAndClose();
        return;
      }
      requestAnimationFrame(tick);
    }
    requestAnimationFrame(tick);
  });
})();
