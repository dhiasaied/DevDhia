#!/usr/bin/env node
/**
 * Exports an episode's reel to MP4 (1080×1920, H.264), frame by frame (PDF §09 step 4 & 8).
 *
 *   DEVDHIA_EMAIL=… DEVDHIA_PASSWORD=… npm run render:reel -- --episode 1 [--fps 30] [--from 0] [--to 55]
 *                                                              [--base http://localhost:5196] [--out renders/episode-1.mp4]
 *
 * Needs the app running, ffmpeg on PATH and a Chromium (installed Chrome is used by default).
 * The video has no audio track: lay the voice-over and music on top in your editor.
 */
import { spawn } from "node:child_process";
import { totp } from "./totp.mjs";
import { mkdirSync } from "node:fs";
import path from "node:path";
import { parseArgs } from "node:util";
import { chromium } from "@playwright/test";

try {
  process.loadEnvFile(".env.e2e");
} catch {
  /* credentials may come from the environment */
}

const { values: a } = parseArgs({
  options: {
    episode: { type: "string" },
    fps: { type: "string", default: "30" },
    from: { type: "string", default: "0" },
    to: { type: "string" },
    base: { type: "string", default: process.env.DEVDHIA_BASE ?? "http://localhost:5196" },
    out: { type: "string" },
    browser: { type: "string", default: "chrome" },
  },
});
if (!a.episode || !/^\d+$/.test(a.episode)) {
  console.error("Usage: npm run render:reel -- --episode <id> [--fps 30] [--from s] [--to s] [--out file.mp4]");
  process.exit(1);
}
const email = process.env.DEVDHIA_EMAIL;
const password = process.env.DEVDHIA_PASSWORD;
if (!email || !password) {
  console.error("Set DEVDHIA_EMAIL and DEVDHIA_PASSWORD (any back-office account; see .env.e2e).");
  process.exit(1);
}
const fps = Math.min(60, Math.max(1, Number(a.fps)));
const out = path.resolve(a.out ?? `renders/episode-${a.episode}.mp4`);
mkdirSync(path.dirname(out), { recursive: true });

const browser = await chromium.launch({
  channel: a.browser === "chromium" ? undefined : a.browser,
  args: ["--use-angle=default", "--enable-gpu-rasterization", "--ignore-gpu-blocklist"],
});
try {
  const context = await browser.newContext({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
  const login = await context.request.post(`${a.base}/api/auth/login`, {
    headers: { "x-devdhia": "1", "content-type": "application/json" },
    // accounts with two-factor authentication: DEVDHIA_TOTP_SECRET (written by app:user:create --with-2fa)
    data: process.env.DEVDHIA_TOTP_SECRET ? { email, password, otp: totp(process.env.DEVDHIA_TOTP_SECRET) } : { email, password },
  });
  if (!login.ok()) throw new Error(`Login failed (${login.status()}): ${await login.text()}`);

  const page = await context.newPage();
  page.on("pageerror", (e) => console.error("[page]", e.message));
  await page.goto(`${a.base}/reel/${a.episode}?capture=1`, { waitUntil: "networkidle" });
  await page.waitForFunction(() => window.__reel?.ready === true, null, { timeout: 60_000 });
  const total = await page.evaluate(() => window.__reel.duration);
  const from = Math.max(0, Number(a.from));
  const to = Math.min(total, a.to ? Number(a.to) : total);
  const frames = Math.max(1, Math.round((to - from) * fps));
  console.log(`Rendering episode ${a.episode}: ${from}s → ${to}s, ${frames} frames @ ${fps} fps → ${out}`);

  const ff = spawn("ffmpeg", [
    "-y", "-loglevel", "error", "-f", "image2pipe", "-framerate", String(fps), "-i", "-",
    "-c:v", "libx264", "-preset", "medium", "-crf", "18", "-pix_fmt", "yuv420p", "-movflags", "+faststart", out,
  ], { stdio: ["pipe", "inherit", "inherit"] });
  const ffDone = new Promise((res, rej) => ff.on("close", (c) => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`)))));

  const frame = page.locator('[data-testid="reel-frame"]');
  const started = Date.now();
  for (let i = 0; i < frames; i++) {
    const t = from + i / fps;
    await page.evaluate((x) => window.__reel.seek(x), t);
    const buf = await frame.screenshot({ type: "jpeg", quality: 92 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once("drain", r));
    if (i % fps === 0) {
      const pct = ((i / frames) * 100).toFixed(0);
      process.stdout.write(`\r  ${pct}%  (${((Date.now() - started) / 1000).toFixed(0)} s)   `);
    }
  }
  ff.stdin.end();
  await ffDone;
  console.log(`\nDone: ${out}`);
} finally {
  await browser.close();
}
