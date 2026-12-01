import * as THREE from "three";
import { PALETTE } from "../core/domain";

const MONO = '"JetBrains Mono", ui-monospace, monospace';
const SANS = 'Inter, "Segoe UI", system-ui, sans-serif';

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d")!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Lit panel above each room, e.g. « DÉPARTEMENT WEB » (PDF §06, reel 3 language). */
export function panelTexture(label: string, color: string): THREE.CanvasTexture {
  return canvasTexture(1024, 160, (g) => {
    g.fillStyle = "#0b0e15";
    g.fillRect(0, 0, 1024, 160);
    g.strokeStyle = color;
    g.lineWidth = 6;
    g.strokeRect(8, 8, 1008, 144);
    g.fillStyle = color;
    g.fillRect(28, 40, 10, 80);
    g.fillStyle = "#f3f5fa";
    g.font = `800 64px ${SANS}`;
    g.textBaseline = "middle";
    fitText(g, label.toUpperCase(), 60, 82, 940, 64, SANS, 800);
  });
}

/** The room's wall screen with its live numbers (PDF §05 « les preuves »). */
export function screenTexture(title: string, metrics: { label: string; value: string }[], color: string): THREE.CanvasTexture {
  return canvasTexture(1024, 576, (g) => {
    g.fillStyle = "#070a10";
    g.fillRect(0, 0, 1024, 576);
    g.fillStyle = color;
    g.fillRect(0, 0, 1024, 10);
    g.fillStyle = PALETTE.screen;
    g.font = `700 34px ${MONO}`;
    g.textBaseline = "top";
    g.fillText(title.toUpperCase(), 40, 36);
    const rows = metrics.slice(0, 4);
    const top = 110;
    const rowH = Math.min(115, (576 - top - 20) / Math.max(1, rows.length));
    rows.forEach((m, i) => {
      const y = top + i * rowH;
      g.fillStyle = "#8b93a7";
      fitText(g, m.label, 40, y + 4, 600, 30, MONO, 500);
      const isBad = /panne/i.test(m.value);
      g.fillStyle = isBad ? "#ff4d4d" : /^\+|✔|★/.test(m.value) ? "#4ade80" : "#ffffff";
      g.textAlign = "right";
      fitText(g, m.value, 984, y - 4, 360, 64, MONO, 700, "right");
      g.textAlign = "left";
      g.fillStyle = "#1a2030";
      g.fillRect(40, y + rowH - 14, 944, 2);
    });
  });
}

/** Scrolling code for desk monitors: one shared texture, its offset is animated. */
let codeTex: THREE.CanvasTexture | null = null;
export function codeTexture(): THREE.CanvasTexture {
  if (codeTex) return codeTex;
  const lines = [
    "export async function build() {", "  const app = await create();", "  for (const t of tests) run(t);",
    "  return deploy(app, { env });", "}", "const sprint = 34;", "if (bugs.open > 3) fix();", "query.select('*')",
    "  .where({ ready: true })", "git push origin main", "npm run test ✔", "render(<App />, root);",
  ];
  codeTex = canvasTexture(256, 512, (g) => {
    g.fillStyle = "#0a0f1a";
    g.fillRect(0, 0, 256, 512);
    g.font = `600 15px ${MONO}`;
    const colors = ["#7fd8ff", "#c4b5fd", "#86efac", "#fde68a", "#f9a8d4", "#e5e7eb"];
    for (let i = 0; i < 26; i++) {
      g.fillStyle = colors[i % colors.length];
      const l = lines[i % lines.length];
      g.fillText(l.slice(0, 26), 8 + (i % 3) * 8, 18 + i * 19.5);
    }
  });
  codeTex.wrapS = codeTex.wrapT = THREE.RepeatWrapping;
  codeTex.repeat.set(1, 0.5);
  return codeTex;
}

/** Neon logo in the hall. */
export function logoTexture(): THREE.CanvasTexture {
  return canvasTexture(1024, 256, (g) => {
    g.clearRect(0, 0, 1024, 256);
    // DevDhia wordmark: « DEV » white, « DHIA » accent
    g.font = `900 150px "Space Grotesk", Montserrat, ${SANS}`;
    g.textBaseline = "middle";
    g.textAlign = "left";
    g.shadowColor = PALETTE.accent;
    g.shadowBlur = 40;
    const dev = g.measureText("DEV").width;
    const total = dev + g.measureText("DHIA").width;
    const x0 = (1024 - total) / 2;
    g.fillStyle = "#ffffff";
    g.fillText("DEV", x0, 130);
    g.fillStyle = PALETTE.accent;
    g.fillText("DHIA", x0 + dev, 130);
  });
}

export function signTexture(text: string, bg: string, fg = "#ffffff"): THREE.CanvasTexture {
  return canvasTexture(512, 192, (g) => {
    g.fillStyle = bg;
    g.fillRect(0, 0, 512, 192);
    g.fillStyle = fg;
    g.textAlign = "center";
    g.textBaseline = "middle";
    fitText(g, text, 256, 96, 470, 90, SANS, 900, "center");
  });
}

function fitText(g: CanvasRenderingContext2D, s: string, x: number, y: number, maxW: number, size: number, family: string, weight: number, align: CanvasTextAlign = "left") {
  let px = size;
  g.textAlign = align;
  do {
    g.font = `${weight} ${px}px ${family}`;
    if (g.measureText(s).width <= maxW) break;
    px -= 2;
  } while (px > 12);
  g.fillText(s, x, y);
}

/** Badge « Prénom · Rôle » with a status dot, or a white speech bubble. Rendered as a sprite texture. */
export function labelTexture(text: string, opts: { kind: "badge" | "bubble"; border?: string; dot?: string }): { tex: THREE.CanvasTexture; aspect: number } {
  const font = `${opts.kind === "badge" ? 600 : 600} 30px ${SANS}`;
  const probe = document.createElement("canvas").getContext("2d")!;
  probe.font = font;
  const padX = 22, dotW = opts.dot ? 26 : 0;
  const w = Math.ceil(probe.measureText(text).width + padX * 2 + dotW);
  const h = opts.kind === "bubble" ? 66 : 54;
  const tex = canvasTexture(w, h, (g) => {
    const r = 14;
    const bodyH = opts.kind === "bubble" ? 52 : h;
    g.beginPath();
    g.roundRect(2, 2, w - 4, bodyH - 4, r);
    if (opts.kind === "bubble") {
      g.moveTo(w / 2 - 9, bodyH - 3); g.lineTo(w / 2, h - 2); g.lineTo(w / 2 + 9, bodyH - 3);
    }
    g.fillStyle = opts.kind === "bubble" ? "#ffffff" : "rgba(14,17,24,0.94)";
    g.fill();
    if (opts.border) { g.lineWidth = 4; g.strokeStyle = opts.border; g.stroke(); }
    if (opts.dot) { g.fillStyle = opts.dot; g.beginPath(); g.arc(padX + 7, bodyH / 2, 8, 0, Math.PI * 2); g.fill(); }
    g.font = font;
    g.textBaseline = "middle";
    g.fillStyle = opts.kind === "bubble" ? "#111111" : "#ffffff";
    g.fillText(text, padX + dotW, bodyH / 2 + 1);
  });
  return { tex, aspect: w / h };
}
