(function () {
  "use strict";

  const THEMES = {
    "eclipse-gold": {
      bg: "#07080D",
      primary: "#F5B73B",
      secondary: "#5CE1E6",
      silver: "#E8EEFF",
      crimson: "#D4162B",
    },
    "astral-cyan": {
      bg: "#060A12",
      primary: "#5CE1E6",
      secondary: "#A6C8FF",
      silver: "#EAF6FF",
      crimson: "#2563EB",
    },
    "crimson-zero": {
      bg: "#090608",
      primary: "#D4162B",
      secondary: "#F5B73B",
      silver: "#F5ECEE",
      crimson: "#FF2E43",
    },
    "sakura-void": {
      bg: "#0B070D",
      primary: "#FF6B9D",
      secondary: "#FFD6E5",
      silver: "#FFF0F5",
      crimson: "#E11D48",
    },
    "emerald-matrix": {
      bg: "#050C0A",
      primary: "#10E5A0",
      secondary: "#7CFFE0",
      silver: "#E6FFF6",
      crimson: "#059669",
    },
  };

  function hexToRgbTuple(hex) {
    const clean = String(hex || "#F5B73B").replace("#", "").trim();
    const full = clean.length === 3 ? clean.split("").map((c) => c + c).join("") : clean.padEnd(6, "0");
    const r = parseInt(full.slice(0, 2), 16) || 0;
    const g = parseInt(full.slice(2, 4), 16) || 0;
    const b = parseInt(full.slice(4, 6), 16) || 0;
    return [r, g, b];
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
      activePreset: "default-eclipse",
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
      subtitleCn: "引力失重 · 协议苏醒",
      rarityTag: "ZERO-G // ECLIPSE",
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

  // URL overrides for quick testing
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

  // Built-in or active-preset aligned art layers (supports dynamic hot-swap via cfg.artUrls)
  const ART = {};
  const DEFAULT_ART_URLS = {
    closed: "../presets/01-eclipse-sovereign/closed.jpg",
    awake: "../presets/01-eclipse-sovereign/awake.jpg",
    blueprint: "../presets/01-eclipse-sovereign/blueprint.png",
    impactBw: "../presets/01-eclipse-sovereign/impact_bw.jpg",
    impactGold: "../presets/01-eclipse-sovereign/impact_accent.jpg",
  };
  let loadedArtSig = "";

  function loadArtUrls(urlsObj, onDone) {
    const urls = Object.assign({}, DEFAULT_ART_URLS, urlsObj || {});
    const sig = JSON.stringify(urls);
    if (sig === loadedArtSig) {
      if (onDone) onDone();
      return Promise.resolve();
    }
    loadedArtSig = sig;
    return Promise.all(
      Object.entries(urls).map(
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

  // Custom DOM layer setup (works for single or dual MJ custom images)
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
      customAwake.src = cfg.customImageUrl;
      customBlue.src = cfg.customImageUrl;
      customClosed.src = cfg.customClosedImageUrl || cfg.customImageUrl;
    } else if (customLayer) {
      customLayer.style.display = "none";
    }
  }
  syncCustomLayerSources();

  // Interactive mouse parallax state
  let pointerX = 0;
  let pointerY = 0;
  let smoothPX = 0;
  let smoothPY = 0;
  window.addEventListener("mousemove", (e) => {
    if (!cfg.mouseParallax) return;
    pointerX = (e.clientX / Math.max(1, window.innerWidth) - 0.5) * 2;
    pointerY = (e.clientY / Math.max(1, window.innerHeight) - 0.5) * 2;
  });

  // Seeded particles & geometry
  const rng = mulberry32(20261128);
  const stars = Array.from({ length: 180 }, () => ({
    x: rng() * W,
    y: rng() * H,
    r: 0.7 + rng() * 1.9,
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
    spin: (rng() - 0.5) * 3.2,
    isAccent: rng() > 0.35,
  }));
  const speedRays = Array.from({ length: 36 }, (_, i) => ({
    ang: (i / 36) * Math.PI * 2 + (rng() - 0.5) * 0.08,
    w: 2 + rng() * 5.5,
    inner: 110 + rng() * 140,
    len: 520 + rng() * 500,
    accent: rng() > 0.45,
  }));
  const glitchSlices = Array.from({ length: 14 }, () => ({
    y: rng() * H,
    h: 12 + rng() * 48,
    dx: (rng() - 0.5) * 120,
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
      const depthFade = isFront ? 1.0 : 0.4;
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
      drawAstrolabeRing(430, 1.18 + tiltX, spin * 0.35 + tiltY, 0.18, alpha * 0.55, palette.primaryRgb, 1.6, false, passMode, collapse, 96);
      return;
    }

    if (st === "cyber-hex") {
      // Rotating hexagonal wireframe arrays (6 segments)
      drawAstrolabeRing(420, 1.08 + tiltX, spin * 0.6 + tiltY, 0.22, alpha * 0.85, palette.primaryRgb, 2.4, false, passMode, collapse, 6);
      drawAstrolabeRing(520, 0.84 + tiltX, -spin * 0.45 + tiltY, -0.35, alpha * 0.58, palette.secondaryRgb, 1.8, false, passMode, collapse, 6);
      drawAstrolabeRing(310, 1.32 + tiltX, spin * 0.9 + tiltY, 0.45, alpha * 0.62, palette.silverRgb, 1.5, false, passMode, collapse, 8);
      if (passMode === "front") {
        // 4 crisp HUD corner targeting brackets
        ctx.save();
        ctx.strokeStyle = `rgba(${palette.primaryRgb}, ${(alpha * 0.55).toFixed(3)})`;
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
      // High-speed twin crescent orbital blades + core meridian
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
          ctx.strokeStyle = idx === 0 ? `rgba(${palette.primaryRgb}, ${(alpha * 0.92).toFixed(3)})` : `rgba(${palette.secondaryRgb}, ${(alpha * 0.78).toFixed(3)})`;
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

    // Default: armillary
    drawAstrolabeRing(395, 1.12 + tiltX + Math.sin(spin * 0.4) * 0.18, spin * 0.55 + tiltY, 0.25, alpha * 0.88, palette.primaryRgb, 2.4, true, passMode, collapse);
    drawAstrolabeRing(515, 0.82 + tiltX, -spin * 0.42 + 0.8 + tiltY, 0.68, alpha * 0.56, palette.silverRgb, 1.4, true, passMode, collapse);
    drawAstrolabeRing(300, 1.32 + tiltX, spin * 0.85 + tiltY, -0.45, alpha * 0.65, palette.secondaryRgb, 1.7, false, passMode, collapse);
  }

  function drawStar(cx, cy, r, alpha, color) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r * 0.18, cy - r * 0.18);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx + r * 0.18, cy + r * 0.18);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r * 0.18, cy + r * 0.18);
    ctx.lineTo(cx - r, cy);
    ctx.lineTo(cx - r * 0.18, cy - r * 0.18);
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
    if (cfg.lateNightGreeting && h >= 0 && h < 5) {
      return `Late night coding, ${name}`;
    }
    if (h < 12) return `Good morning, ${name}`;
    if (h < 18) return `Good afternoon, ${name}`;
    return `Good evening, ${name}`;
  }

  let voicePlayed = false;

  function renderAt(rawSec) {
    const dur = Math.max(3.5, Number(cfg.durationSec) || 6.5);
    const scaleT = dur / 6.5;
    const t = clamp(rawSec / scaleT, 0, 6.5);

    // Smooth pointer parallax interpolation
    smoothPX += (pointerX - smoothPX) * 0.12;
    smoothPY += (pointerY - smoothPY) * 0.12;

    if (!isStudio && cfg.enableSound && cfg.customVoiceUrl && !voicePlayed && t >= 1.85) {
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

    if (!useCustomDom) {
      ctx.fillStyle = palette.bg;
      ctx.fillRect(0, 0, cw, ch);
    }

    const scale = Math.max(cw / W, ch / H);
    const ox = (cw - W * scale) * 0.5;
    const oy = (ch - H * scale) * 0.5;
    ctx.save();
    ctx.translate(ox, oy);
    ctx.scale(scale, scale);

    // Camera impulse & shake
    const hitT = t - 1.85;
    const shakeAmp = Number(cfg.shakeIntensity ?? 1.0);
    let camScale = 1.0;
    let shakeX = 0;
    let shakeY = 0;
    if (t < 1.65) {
      camScale = lerp(1.06, 1.0, easeOutExpo(t / 1.65));
    } else if (t >= 1.85 && t < 2.25) {
      const k = Math.exp(-hitT * 9.5);
      camScale = 1.0 + 0.065 * k * Math.min(1.5, shakeAmp);
      shakeX = Math.sin(t * 210) * 14 * k * shakeAmp;
      shakeY = Math.cos(t * 173) * 10 * k * shakeAmp;
    } else if (t >= 2.25 && t < 5.35) {
      camScale = 1.0 + 0.022 * Math.sin((t - 2.25) * 0.8);
    } else if (t >= 5.35) {
      camScale = lerp(1.02, 0.88, easeInOutCubic((t - 5.35) / 1.15));
    }

    ctx.save();
    ctx.translate(W * 0.5 + shakeX, H * 0.5 + shakeY);
    ctx.scale(camScale, camScale);
    ctx.translate(-W * 0.5, -H * 0.5);

    // Star dust
    const starLimit = cfg.particleDensity === "low" ? 60 : cfg.particleDensity === "medium" ? 120 : stars.length;
    for (let i = 0; i < starLimit; i++) {
      const st = stars[i];
      const tw = 0.45 + 0.55 * Math.sin(t * st.sp + st.ph);
      const lift = t > 1.85 ? (t - 1.85) * 18 * st.sp : 0;
      const sy = (st.y - lift + H * 4) % H;
      ctx.fillStyle = `rgba(${palette.silverRgb}, ${(st.bright * tw * 0.65).toFixed(3)})`;
      ctx.fillRect(st.x - smoothPX * 6, sy - smoothPY * 6, st.r, st.r);
    }

    // Eclipse corona
    const coronaAlpha =
      t < 1.85
        ? smoothstep(0.15, 1.4, t) * 0.25
        : lerp(0.86, 0.44, clamp((t - 1.85) / 2.2, 0, 1)) * (1 - smoothstep(5.45, 6.1, t));
    if (coronaAlpha > 0.01) {
      const gr = ctx.createRadialGradient(W * 0.5, H * 0.43, 40, W * 0.5, H * 0.43, 580);
      gr.addColorStop(0, `rgba(${palette.primaryRgb}, ${(coronaAlpha * 0.5).toFixed(3)})`);
      gr.addColorStop(0.45, `rgba(${palette.secondaryRgb}, ${(coronaAlpha * 0.15).toFixed(3)})`);
      gr.addColorStop(1, "rgba(7,8,13,0)");
      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, W, H);
    }

    // Volumetric light rays for eclipse-corona & sakuga-slash
    if (t >= 1.9 && (cfg.fxStyle === "eclipse-corona" || cfg.fxStyle === "sakuga-slash")) {
      const ra = smoothstep(1.9, 2.4, t) * (1 - smoothstep(5.2, 5.7, t)) * (cfg.fxStyle === "eclipse-corona" ? 0.22 : 0.12);
      if (ra > 0.005) {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        for (let i = 0; i < 4; i++) {
          const rx = 420 + i * 310 + Math.sin(t * 0.7 + i) * 32;
          const rg = ctx.createLinearGradient(rx - 140, 0, rx + 260, H);
          rg.addColorStop(0, `rgba(${palette.primaryRgb}, ${ra.toFixed(3)})`);
          rg.addColorStop(1, "rgba(0,0,0,0)");
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(rx - 180, 0);
          ctx.lineTo(rx - 40, 0);
          ctx.lineTo(rx + 360, H);
          ctx.lineTo(rx + 180, H);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }
    }

    const collapse = smoothstep(5.25, 6.05, t);
    const ringAlpha = smoothstep(0.05, 0.55, t) * (1 - smoothstep(5.95, 6.25, t));
    const spin = t < 1.65 ? t * 0.65 : t < 1.85 ? 1.65 * 0.65 : 1.07 + (t - 1.85) * (0.95 + collapse * 3.8);

    // Astrolabe BACK pass
    drawAstrolabeLayer(spin, ringAlpha, "back", collapse);

    // Character layers
    const charFadeOut = 1 - smoothstep(5.2, 5.78, t);
    const charLift = t >= 1.95 ? -44 * smoothstep(1.95, 2.9, t) : 0;
    const floatY = (t >= 1.85 ? Math.sin((t - 1.85) * 1.8) * 8 - 4 : 0) + charLift;
    const midShiftX = -smoothPX * 10;
    const midShiftY = -smoothPY * 8;

    if (!useCustomDom) {
      ctx.save();
      ctx.translate(midShiftX, floatY + midShiftY);
      if (t < 1.85 && ART.closed) {
        const cAlpha = smoothstep(1.25, 1.65, t);
        if (cAlpha > 0.01) {
          ctx.globalAlpha = cAlpha;
          ctx.drawImage(ART.closed, 0, 0, W, H);
          ctx.globalAlpha = 1;
        }
      }
      if (t < 1.92 && ART.blueprint) {
        const bpAlpha = smoothstep(0.15, 0.65, t) * (1 - smoothstep(1.65, 1.9, t));
        const scanP = clamp((t - 0.12) / 1.45, 0, 1);
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = bpAlpha * 0.92;
        ctx.beginPath();
        if (cfg.revealStyle === "radial-iris") {
          ctx.arc(W * 0.5, H * 0.44, scanP * 1180, 0, Math.PI * 2);
        } else if (cfg.revealStyle === "constellation-draw") {
          const halfW = scanP * W * 0.56;
          ctx.rect(W * 0.5 - halfW, 0, halfW * 2, H);
        } else {
          const scanY = lerp(-80, H + 80, scanP);
          ctx.rect(0, 0, W, t < 1.57 ? scanY : H);
        }
        ctx.clip();
        ctx.drawImage(ART.blueprint, 0, 0, W, H);
        ctx.restore();

        if (t >= 0.12 && t <= 1.57 && cfg.revealStyle === "laser-vertical") {
          const scanY = lerp(-80, H + 80, scanP);
          const lineGrad = ctx.createLinearGradient(0, scanY - 24, 0, scanY + 6);
          lineGrad.addColorStop(0, "rgba(0,0,0,0)");
          lineGrad.addColorStop(0.85, `rgba(${palette.primaryRgb}, 0.55)`);
          lineGrad.addColorStop(1, `rgba(${palette.silverRgb}, 0.95)`);
          ctx.fillStyle = lineGrad;
          ctx.fillRect(0, scanY - 24, W, 28);
        }
      }

      // Awakening frames by fxStyle
      if (cfg.fxStyle === "sakuga-slash" && t >= 1.85 && t < 1.91 && ART.impactBw) {
        ctx.drawImage(ART.impactBw, 0, 0, W, H);
      } else if (cfg.fxStyle === "sakuga-slash" && t >= 1.91 && t < 1.97 && ART.impactGold) {
        ctx.drawImage(ART.impactGold, 0, 0, W, H);
      } else if (t >= 1.85 && ART.awake && charFadeOut > 0.01) {
        ctx.globalAlpha = charFadeOut;
        ctx.drawImage(ART.awake, 0, 0, W, H);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    } else if (customAwake && customClosed && customBlue) {
      const bpAlpha = smoothstep(0.15, 0.65, t) * (1 - smoothstep(1.65, 1.92, t));
      const scanPct = clamp((t - 0.12) / 1.45, 0, 1) * 100;
      const closedOp = t < 1.85 ? smoothstep(1.15, 1.6, t) * (cfg.customClosedImageUrl ? 1 : 0.55) : 0;
      const awakeOp = t >= 1.85 ? charFadeOut : 0;

      customBlue.style.opacity = String(bpAlpha.toFixed(3));
      if (cfg.revealStyle === "radial-iris") {
        customBlue.style.clipPath = `circle(${scanPct * 1.1}% at 50% 44%)`;
      } else if (cfg.revealStyle === "constellation-draw") {
        const insetX = Math.max(0, 50 - scanPct * 0.55);
        customBlue.style.clipPath = `inset(0 ${insetX}% 0 ${insetX}%)`;
      } else {
        customBlue.style.clipPath = t < 1.57 ? `inset(0 0 ${100 - scanPct}% 0)` : "inset(0 0 0 0)";
      }

      const tf = `translate3d(${(shakeX * 0.4 + midShiftX * 0.4).toFixed(1)}px, ${(floatY * 0.5 + midShiftY * 0.4).toFixed(1)}px, 0) scale(${camScale.toFixed(4)})`;
      customClosed.style.opacity = String(closedOp.toFixed(3));
      customClosed.style.transform = tf;
      customAwake.style.opacity = String(awakeOp.toFixed(3));
      customAwake.style.transform = tf;
      customAwake.style.filter =
        cfg.fxStyle === "sakuga-slash" && t >= 1.85 && t < 1.97 ? "grayscale(1) contrast(3.2) brightness(1.4)" : "none";
    }

    // FX Burst Overlays (1.85 -> 2.45s)
    if (t >= 1.85 && t <= 2.45) {
      const f = 1 - clamp((t - 1.85) / 0.6, 0, 1);
      ctx.save();
      ctx.globalCompositeOperation = "screen";

      if (cfg.fxStyle === "sakuga-slash") {
        for (let i = 0; i < speedRays.length; i++) {
          const sr = speedRays[i];
          const r0 = sr.inner + (1 - f) * 130;
          const r1 = r0 + sr.len * f;
          ctx.strokeStyle = sr.accent
            ? `rgba(${palette.primaryRgb}, ${(f * 0.72).toFixed(3)})`
            : `rgba(${palette.silverRgb}, ${(f * 0.55).toFixed(3)})`;
          ctx.lineWidth = sr.w * f + 0.5;
          ctx.beginPath();
          ctx.moveTo(W * 0.5 + Math.cos(sr.ang) * r0, H * 0.38 + Math.sin(sr.ang) * r0);
          ctx.lineTo(W * 0.5 + Math.cos(sr.ang) * r1, H * 0.38 + Math.sin(sr.ang) * r1);
          ctx.stroke();
        }
        const flG = ctx.createLinearGradient(0, H * 0.36, W, H * 0.36);
        flG.addColorStop(0, "rgba(0,0,0,0)");
        flG.addColorStop(0.5, `rgba(${palette.primaryRgb}, ${(f * 0.92).toFixed(3)})`);
        flG.addColorStop(1, "rgba(0,0,0,0)");
        ctx.fillStyle = flG;
        ctx.fillRect(0, H * 0.352, W, 16 * f + 2);
      } else if (cfg.fxStyle === "constellation-burst") {
        for (let i = 0; i < 16; i++) {
          const a = (i / 16) * Math.PI * 2 + 0.1;
          const rEnd = easeOutExpo(1 - f) * 860 + 120;
          ctx.strokeStyle = `rgba(${palette.secondaryRgb}, ${(f * 0.65).toFixed(3)})`;
          ctx.lineWidth = 1.6;
          ctx.beginPath();
          ctx.moveTo(W * 0.5, H * 0.44);
          ctx.lineTo(W * 0.5 + Math.cos(a) * rEnd, H * 0.44 + Math.sin(a) * rEnd);
          ctx.stroke();
          drawStar(W * 0.5 + Math.cos(a) * rEnd, H * 0.44 + Math.sin(a) * rEnd, 11 * f + 3, f, palette.silver);
        }
      } else if (cfg.fxStyle === "glitch-overdrive") {
        for (let i = 0; i < glitchSlices.length; i++) {
          const gl = glitchSlices[i];
          const jitter = Math.sin(t * 95 + i * 3) * gl.dx * f;
          ctx.fillStyle = gl.accent
            ? `rgba(${palette.primaryRgb}, ${(f * 0.55).toFixed(3)})`
            : `rgba(${palette.secondaryRgb}, ${(f * 0.55).toFixed(3)})`;
          ctx.fillRect(Math.max(0, jitter), gl.y, W * 0.85, gl.h * f + 2);
        }
      }

      // Universal shockwave ring
      const swR = easeOutExpo((t - 1.85) / 0.55) * 1040;
      ctx.strokeStyle = `rgba(${palette.primaryRgb}, ${(f * 0.85).toFixed(3)})`;
      ctx.lineWidth = 4 * f + 1;
      ctx.beginPath();
      ctx.arc(W * 0.5, H * 0.44, swR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Astrolabe FRONT pass
    drawAstrolabeLayer(spin, ringAlpha, "front", collapse);

    // Floating zero-G geometric shards (density-scaled)
    if (t >= 1.85 && t < 5.75 && cfg.particleDensity !== "low") {
      const shardLimit = cfg.particleDensity === "medium" ? 28 : shards.length;
      const sa = smoothstep(1.85, 2.15, t) * (1 - smoothstep(5.15, 5.75, t));
      const dt = t - 1.85;
      for (let i = 0; i < shardLimit; i++) {
        const sh = shards[i];
        const d = sh.dist + dt * 42 * sh.z;
        const px = W * 0.5 + Math.cos(sh.angle + dt * 0.14) * d + smoothPX * 22 * sh.z;
        const py = H * 0.46 + Math.sin(sh.angle + dt * 0.14) * d * 0.62 - dt * 18 * sh.z + smoothPY * 16 * sh.z;
        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(sh.rot + dt * sh.spin);
        ctx.fillStyle = sh.isAccent
          ? `rgba(${palette.primaryRgb}, ${(sa * 0.72).toFixed(3)})`
          : `rgba(${palette.silverRgb}, ${(sa * 0.48).toFixed(3)})`;
        ctx.beginPath();
        ctx.moveTo(0, -sh.size);
        ctx.lineTo(sh.size * 0.55, 0);
        ctx.lineTo(0, sh.size * 0.65);
        ctx.lineTo(-sh.size * 0.45, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
    }

    // Center dormant star (before awakening)
    if (t < 1.85) {
      const starPulse = 14 + Math.sin(t * 14) * 3;
      drawStar(W * 0.5, H * 0.56, starPulse, smoothstep(0.02, 0.3, t), palette.silver);
    }

    // Top-left Rarity / Protocol Telemetry Badge
    if (cfg.showRarityBadge && t >= 0.35 && t <= 5.35) {
      const ba = smoothstep(0.35, 0.75, t) * (1 - smoothstep(4.9, 5.35, t));
      ctx.save();
      ctx.globalAlpha = ba;
      ctx.textAlign = "left";
      ctx.fillStyle = `rgba(${palette.silverRgb}, 0.62)`;
      ctx.font = '600 15px "Segoe UI", "PingFang SC", "Microsoft YaHei UI", sans-serif';
      ctx.fillText(cfg.rarityTag || "ZERO-G // PROTOCOL", 84, 86);
      ctx.fillStyle = palette.primary;
      ctx.fillRect(84, 98, 96, 2);
      ctx.restore();
    }

    // Bottom HUD & Title Choreography (clean dark scrim, clear of face & hands)
    if (t >= 2.25 && t <= 5.45) {
      const ta = smoothstep(2.25, 2.7, t) * (1 - smoothstep(4.95, 5.45, t));
      ctx.save();
      ctx.globalAlpha = ta;
      const sc = ctx.createLinearGradient(0, H * 0.78, 0, H);
      sc.addColorStop(0, "rgba(7,8,13,0)");
      sc.addColorStop(0.38, `rgba(${palette.bgRgb}, 0.84)`);
      sc.addColorStop(1, `rgba(${palette.bgRgb}, 0.97)`);
      ctx.fillStyle = sc;
      ctx.fillRect(0, H * 0.78, W, H * 0.22);

      ctx.textAlign = "center";
      ctx.shadowColor = "rgba(0,0,0,0.85)";
      ctx.shadowBlur = 14;
      ctx.fillStyle = palette.silver;
      ctx.font = '700 46px "Georgia", "Songti SC", "SimSun", serif';
      ctx.fillText("A N T I G R A V I T Y", W * 0.5, 938);

      ctx.fillStyle = palette.primary;
      ctx.font = '600 24px "Segoe UI", "PingFang SC", "Microsoft YaHei UI", sans-serif';
      ctx.fillText(getGreeting(), W * 0.5, 982);

      ctx.fillStyle = `rgba(${palette.silverRgb}, 0.88)`;
      ctx.font = '400 18px "Segoe UI", "PingFang SC", "Microsoft YaHei UI", sans-serif';
      ctx.fillText(`${cfg.subtitleCn || ""}  ·  ${cfg.tagline || ""}`, W * 0.5, 1018);
      ctx.restore();
    }

    // Collapse into Antigravity Chevron Emblem (5.35 -> 6.50s)
    if (t >= 5.35) {
      const logoIn = easeOutExpo(clamp((t - 5.45) / 0.5, 0, 1));
      const logoFade = 1 - smoothstep(6.15, 6.48, t);
      drawChevron(W * 0.5, H * 0.45, 58 * (0.7 + 0.3 * logoIn), logoIn * logoFade);
      if (t >= 5.65) {
        ctx.save();
        ctx.globalAlpha = smoothstep(5.65, 5.95, t) * logoFade;
        ctx.textAlign = "center";
        ctx.fillStyle = palette.silver;
        ctx.font = '600 22px "Segoe UI", "PingFang SC", "Microsoft YaHei UI", sans-serif';
        ctx.fillText("WORKSPACE READY · 零重力协议已就绪", W * 0.5, H * 0.58);
        ctx.restore();
      }
    }

    // Fast punchy peak flash (except calm eclipse-corona mode)
    if (t >= 1.85 && t <= 1.98 && cfg.fxStyle !== "eclipse-corona") {
      const fl = 1 - clamp((t - 1.85) / 0.13, 0, 1);
      ctx.fillStyle = `rgba(${palette.silverRgb}, ${(fl * 0.45).toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (t >= 6.22) {
      const endDark = smoothstep(6.22, 6.5, t);
      ctx.fillStyle = `rgba(${palette.bgRgb}, ${endDark.toFixed(3)})`;
      ctx.fillRect(0, 0, W, H);
    }

    ctx.restore();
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

  // Live Studio Preview & Verification API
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
  const fontsReady = document.fonts && document.fonts.ready ? document.fonts.ready : Promise.resolve();
  if (isHeadlessVerify) {
    Promise.all([fontsReady, imagesReady]).then(() => {
      renderAt(parseFloat(urlParams.get("t")) || 0);
    });
    return;
  }

  Promise.race([
    Promise.all([fontsReady, imagesReady]),
    new Promise((r) => setTimeout(r, 350)),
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
