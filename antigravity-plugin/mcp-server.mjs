#!/usr/bin/env node
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import { spawn } from "node:child_process";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

function resolveSplashHome() {
  const candidates = [
    process.env.AGY_SPLASH_HOME,
    path.join(process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"), "AntigravityZeroGSplash"),
    path.resolve(__dirname, ".."),
  ].filter(Boolean);
  for (const dir of candidates) {
    if (fs.existsSync(path.join(dir, "config.json")) && fs.existsSync(path.join(dir, "presets"))) {
      return dir;
    }
  }
  return candidates[0];
}

const SPLASH_HOME = resolveSplashHome();
const CONFIG_PATH = path.join(SPLASH_HOME, "config.json");
const PRESETS_DIR = path.join(SPLASH_HOME, "presets");
const RUNTIME_CONFIG_PATH = path.join(SPLASH_HOME, "splash", "runtime-config.js");

function readJson(p) {
  return JSON.parse(fs.readFileSync(p, "utf8").replace(/^\uFEFF/, ""));
}

function listPresets() {
  if (!fs.existsSync(PRESETS_DIR)) return [];
  const out = [];
  for (const entry of fs.readdirSync(PRESETS_DIR, { withFileTypes: true }).sort((a, b) => a.name.localeCompare(b.name))) {
    if (!entry.isDirectory()) continue;
    const pj = path.join(PRESETS_DIR, entry.name, "preset.json");
    if (fs.existsSync(pj)) {
      try {
        out.push(readJson(pj));
      } catch {}
    }
  }
  return out;
}

function toFileUrl(relPath) {
  if (!relPath) return "";
  const abs = path.isAbsolute(relPath) ? relPath : path.join(SPLASH_HOME, relPath);
  if (!fs.existsSync(abs)) return "";
  return pathToFileURL(abs).href;
}

function syncRuntimeConfig(cfg) {
  const presets = listPresets();
  const active = presets.find((p) => p.id === cfg.activePreset) || null;
  let artUrls = null;
  if (active && (active.sketchInk || active.blueprint) && !cfg.customImage) {
    artUrls = {
      closed: toFileUrl(active.closed),
      awake: toFileUrl(active.awake),
      sketchInk: toFileUrl(active.sketchInk || active.blueprint),
      impactInvert: toFileUrl(active.impactInvert || active.impactBw),
      impactCrimson: toFileUrl(active.impactCrimson || active.impactGold),
    };
  }
  const payload = {
    userName: cfg.userName || os.userInfo().username || "Pilot",
    playMode: cfg.playMode || "fixed",
    activePreset: cfg.activePreset || "01-eclipse-sovereign",
    theme: cfg.theme || "eclipse-gold",
    customColors: cfg.customColors || { enabled: false, primary: "#F5B73B", secondary: "#5CE1E6", bg: "#07080D" },
    fxStyle: cfg.fxStyle || "sakuga-slash",
    astrolabeStyle: cfg.astrolabeStyle || "armillary",
    revealStyle: cfg.revealStyle || "laser-vertical",
    particleDensity: cfg.particleDensity || "high",
    shakeIntensity: Number(cfg.shakeIntensity ?? 1.0),
    mouseParallax: cfg.mouseParallax !== false,
    durationSec: Number(cfg.durationSec ?? 6.5),
    tagline: cfg.tagline || "Beyond the stars, gravity lets go.",
    subtitleCn: cfg.subtitleCn || "引力失重 · 异瞳觉醒",
    rarityTag: cfg.rarityTag || (active && active.rarityTag) || "ZERO-G // PROTOCOL",
    lateNightGreeting: cfg.lateNightGreeting !== false,
    showRarityBadge: cfg.showRarityBadge !== false,
    enableSound: cfg.enableSound !== false,
    artUrls,
    customImageUrl: toFileUrl(cfg.customImage),
    customClosedImageUrl: toFileUrl(cfg.customClosedImage),
    customAudioUrl: toFileUrl(cfg.customAudio),
    customVoiceUrl: toFileUrl(cfg.customVoice),
    previewOnly: false,
  };
  fs.writeFileSync(RUNTIME_CONFIG_PATH, `window.__AGY_SPLASH_CONFIG = ${JSON.stringify(payload)};`, "utf8");
}

const TOOLS = [
  {
    name: "splash_get_status",
    description: "Get the current Antigravity Zero-G Splash configuration, install directory, and all available character preset packs.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "splash_set_style",
    description: "Update Antigravity Zero-G Splash style settings (character preset, gacha playMode, theme, 3D astrolabe geometry, awakening FX, reveal scan, greeting, or sound).",
    inputSchema: {
      type: "object",
      properties: {
        activePreset: { type: "string", description: "Preset id, e.g. 01-eclipse-sovereign, 02-astral-architect, 03-crimson-ronin, 04-celestial-oracle, 05-mecha-seraph" },
        playMode: { type: "string", enum: ["fixed", "random", "sequential"] },
        theme: { type: "string", enum: ["eclipse-gold", "astral-cyan", "crimson-zero", "sakura-void", "emerald-matrix"] },
        astrolabeStyle: { type: "string", enum: ["armillary", "orbit-blades", "cyber-hex", "minimal"] },
        fxStyle: { type: "string", enum: ["sakuga-slash", "constellation-burst", "glitch-overdrive", "eclipse-corona"] },
        revealStyle: { type: "string", enum: ["laser-vertical", "radial-iris", "constellation-draw"] },
        particleDensity: { type: "string", enum: ["high", "medium", "low"] },
        shakeIntensity: { type: "number" },
        mouseParallax: { type: "boolean" },
        durationSec: { type: "number" },
        userName: { type: "string" },
        tagline: { type: "string" },
        subtitleCn: { type: "string" },
        enableSound: { type: "boolean" },
      },
      additionalProperties: false,
    },
  },
  {
    name: "splash_open_studio",
    description: "Launch the Zero-G Studio visual configurator window on Windows so the user can drag-and-drop portraits and scrub the animation timeline.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "splash_preview",
    description: "Launch a fullscreen preview of the current Antigravity Zero-G startup animation without starting a new Antigravity window.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
];

function handleToolCall(name, args = {}) {
  if (name === "splash_get_status") {
    const cfg = fs.existsSync(CONFIG_PATH) ? readJson(CONFIG_PATH) : {};
    const presets = listPresets().map((p) => ({
      id: p.id,
      name: p.name,
      theme: p.theme,
      fxStyle: p.fxStyle,
      astrolabeStyle: p.astrolabeStyle,
    }));
    return { splashHome: SPLASH_HOME, config: cfg, presets };
  }

  if (name === "splash_set_style") {
    const cfg = fs.existsSync(CONFIG_PATH) ? readJson(CONFIG_PATH) : {};
    const presets = listPresets();
    if (args.activePreset) {
      const match = presets.find((p) => p.id === args.activePreset);
      if (match) {
        cfg.activePreset = match.id;
        if (!args.theme && match.theme) cfg.theme = match.theme;
        if (!args.fxStyle && match.fxStyle) cfg.fxStyle = match.fxStyle;
        if (!args.astrolabeStyle && match.astrolabeStyle) cfg.astrolabeStyle = match.astrolabeStyle;
        if (!args.revealStyle && match.revealStyle) cfg.revealStyle = match.revealStyle;
        if (!args.tagline && match.tagline) cfg.tagline = match.tagline;
        if (!args.subtitleCn && match.subtitleCn) cfg.subtitleCn = match.subtitleCn;
        if (match.rarityTag) cfg.rarityTag = match.rarityTag;
        if (match.blueprint) {
          cfg.customImage = "";
          cfg.customClosedImage = "";
        }
      }
    }
    const allowed = [
      "activePreset", "playMode", "theme", "astrolabeStyle", "fxStyle", "revealStyle",
      "particleDensity", "shakeIntensity", "mouseParallax", "durationSec",
      "userName", "tagline", "subtitleCn", "enableSound",
    ];
    for (const k of allowed) {
      if (args[k] !== undefined) cfg[k] = args[k];
    }
    fs.writeFileSync(CONFIG_PATH, JSON.stringify(cfg, null, 2), "utf8");
    syncRuntimeConfig(cfg);
    return { ok: true, splashHome: SPLASH_HOME, updatedConfig: cfg };
  }

  if (name === "splash_open_studio") {
    const studioPs1 = path.join(SPLASH_HOME, "studio.ps1");
    if (!fs.existsSync(studioPs1)) {
      throw new Error(`studio.ps1 not found at ${studioPs1}`);
    }
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-WindowStyle", "Hidden", "-ExecutionPolicy", "Bypass", "-File", studioPs1],
      { detached: true, stdio: "ignore", windowsHide: true }
    );
    child.unref();
    return { ok: true, launched: studioPs1 };
  }

  if (name === "splash_preview") {
    const launchPs1 = path.join(SPLASH_HOME, "launch.ps1");
    if (!fs.existsSync(launchPs1)) {
      throw new Error(`launch.ps1 not found at ${launchPs1}`);
    }
    const child = spawn(
      "powershell.exe",
      ["-NoProfile", "-WindowStyle", "Hidden", "-ExecutionPolicy", "Bypass", "-File", launchPs1, "-PreviewOnly"],
      { detached: true, stdio: "ignore", windowsHide: true }
    );
    child.unref();
    return { ok: true, previewLaunched: launchPs1 };
  }

  throw new Error(`Unknown tool: ${name}`);
}

function sendMsg(obj) {
  process.stdout.write(JSON.stringify(obj) + "\n");
}

function handleRpc(msg) {
  const { id, method, params } = msg || {};
  if (method === "notifications/initialized" || method === "initialized") {
    return;
  }
  if (method === "initialize") {
    sendMsg({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: (params && params.protocolVersion) || "2024-11-05",
        capabilities: { tools: {} },
        serverInfo: { name: "antigravity-splash", version: "3.0.0" },
      },
    });
    return;
  }
  if (method === "ping") {
    sendMsg({ jsonrpc: "2.0", id, result: {} });
    return;
  }
  if (method === "tools/list") {
    sendMsg({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
    return;
  }
  if (method === "tools/call") {
    try {
      const data = handleToolCall(params?.name, params?.arguments || {});
      sendMsg({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] },
      });
    } catch (err) {
      sendMsg({
        jsonrpc: "2.0",
        id,
        result: { isError: true, content: [{ type: "text", text: String(err?.message || err) }] },
      });
    }
    return;
  }
  if (id !== undefined) {
    sendMsg({ jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
}

// Parse newline-delimited JSON-RPC or Content-Length framed JSON-RPC cleanly
let buf = Buffer.alloc(0);
process.stdin.on("data", (chunk) => {
  buf = Buffer.concat([buf, chunk]);
  while (buf.length > 0) {
    const asText = buf.toString("utf8");
    if (asText.startsWith("Content-Length:")) {
      const headerEnd = buf.indexOf("\r\n\r\n");
      if (headerEnd === -1) break;
      const header = buf.slice(0, headerEnd).toString("utf8");
      const m = /Content-Length:\s*(\d+)/i.exec(header);
      if (!m) break;
      const len = parseInt(m[1], 10);
      const total = headerEnd + 4 + len;
      if (buf.length < total) break;
      const payload = buf.slice(headerEnd + 4, total).toString("utf8");
      buf = buf.slice(total);
      try {
        handleRpc(JSON.parse(payload));
      } catch {}
    } else {
      const nl = buf.indexOf("\n");
      if (nl === -1) break;
      const line = buf.slice(0, nl).toString("utf8").trim();
      buf = buf.slice(nl + 1);
      if (!line) continue;
      try {
        handleRpc(JSON.parse(line));
      } catch {}
    }
  }
});
