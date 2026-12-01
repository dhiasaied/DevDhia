/**
 * Turns an episode's shot list (PDF §07) into a camera pose and subtitle state for any time t.
 * Deterministic: the same t always yields the same frame (needed for frame-by-frame export).
 */
import type { Room, Shot } from "../core/domain";
import {
  OVERVIEW, easeInOut, fpvPose, lerpPose, roomBox, roomPose, screenPose, type CameraPose,
} from "./layout";

const BLEND = 0.6; // seconds to glide from the previous shot into the next

function orbitPose(angle: number, radius = 45, height = 27): CameraPose {
  return { pos: [Math.sin(angle) * radius, height, Math.cos(angle) * radius], target: OVERVIEW.target, fov: 34 };
}
const OVERVIEW_ANGLE = Math.atan2(OVERVIEW.pos[0], OVERVIEW.pos[2]);

/** Pose of a shot at local progress p ∈ [0,1]. */
export function shotPose(shot: Shot, rooms: Map<string, Room>, p: number): CameraPose {
  const room = rooms.get(shot.roomId);
  if (!room || shot.roomId === "overview") {
    if (shot.move === "pullback") return lerpPose(orbitPose(OVERVIEW_ANGLE + 0.25, 24, 14), OVERVIEW, easeInOut(p));
    // orbit (default for overview): fast 60° turn ending on the canonical overview
    return orbitPose(OVERVIEW_ANGLE - 1.05 * (1 - easeInOut(p)));
  }
  const box = roomBox(room);
  switch (shot.move) {
    case "dolly":
      return lerpPose(roomPose(box, 0.55), roomPose(box, 1.15), easeInOut(p));
    case "track": {
      const a = roomPose(box, 1.25), b = roomPose(box, 1.25);
      a.pos[0] -= box.w * 0.35; a.target[0] -= box.w * 0.35;
      b.pos[0] += box.w * 0.3; b.target[0] += box.w * 0.3;
      return lerpPose(a, b, p);
    }
    case "screen":
      return lerpPose(roomPose(box, 1.1), screenPose(box), easeInOut(Math.min(1, p * 1.4)));
    case "fpv":
      return fpvPose(box, p);
    case "pullback":
      return lerpPose(roomPose(box, 1.1), OVERVIEW, easeInOut(p));
    case "orbit":
    default: {
      const base = roomPose(box, 0.9);
      const ang = (p - 0.5) * 0.6;
      const dx = base.pos[0] - base.target[0], dz = base.pos[2] - base.target[2];
      return {
        ...base,
        pos: [base.target[0] + dx * Math.cos(ang) - dz * Math.sin(ang), base.pos[1], base.target[2] + dx * Math.sin(ang) + dz * Math.cos(ang)],
      };
    }
  }
}

export function shotAt(shots: Shot[], t: number): number {
  if (!shots.length) return -1;
  for (let i = 0; i < shots.length; i++) if (t < shots[i].end) return Math.max(i, 0);
  return shots.length - 1;
}

export function cameraAt(shots: Shot[], rooms: Map<string, Room>, t: number): CameraPose {
  const i = shotAt(shots, t);
  if (i < 0) return OVERVIEW;
  const s = shots[i];
  const p = Math.min(1, Math.max(0, (t - s.start) / Math.max(0.001, s.end - s.start)));
  const pose = shotPose(s, rooms, p);
  const since = t - s.start;
  if (i > 0 && since < BLEND) {
    const prev = shotPose(shots[i - 1], rooms, 1);
    return lerpPose(prev, pose, easeInOut(since / BLEND));
  }
  return pose;
}

export const duration = (shots: Shot[]) => (shots.length ? shots[shots.length - 1].end : 0);

/* ---------------- subtitles ---------------- */

export interface Token { text: string; accent: boolean }

/** "CE N'EST PAS UN **JEU**" → tokens with the **accent** words flagged (orange in the PDF palette). */
export function parseAccent(s: string): Token[] {
  const out: Token[] = [];
  const re = /\*\*(.+?)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(s))) {
    if (m.index > last) out.push({ text: s.slice(last, m.index), accent: false });
    out.push({ text: m[1], accent: true });
    last = m.index + m[0].length;
  }
  if (last < s.length) out.push({ text: s.slice(last), accent: false });
  return out.filter((t) => t.text.length > 0);
}

export interface Chunk { words: string[]; start: number; end: number }

/**
 * Word-by-word captions (PDF: 1 to 3 words at a time). Without an audio alignment the voice
 * is spread evenly over the shot, weighted by word length so long words stay longer.
 */
export function chunkVoice(shot: Shot, maxWords = 3): Chunk[] {
  const words = shot.voice.split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  const groups: string[][] = [];
  let cur: string[] = [];
  for (const w of words) {
    cur.push(w);
    if (cur.length >= maxWords || /[.,;:!?…]$/.test(w)) {
      groups.push(cur);
      cur = [];
    }
  }
  if (cur.length) groups.push(cur);
  const t0 = shot.start + 0.1;
  const t1 = shot.end - 0.15;
  const weights = groups.map((g) => g.join(" ").length + 4);
  const total = weights.reduce((a, b) => a + b, 0);
  let acc = t0;
  return groups.map((g, i) => {
    const len = ((t1 - t0) * weights[i]) / total;
    const c = { words: g, start: acc, end: acc + len };
    acc += len;
    return c;
  });
}

export function subtitleAt(shots: Shot[], t: number): Chunk | null {
  const i = shotAt(shots, t);
  if (i < 0 || t < shots[i].start || t > shots[i].end) return null;
  return chunkVoice(shots[i]).find((c) => t >= c.start && t < c.end) ?? null;
}

/** Words to colour in the subtitle: numbers and words that are accented in the on-screen text. */
export function accentWords(shot: Shot): Set<string> {
  const set = new Set<string>();
  for (const t of parseAccent(shot.onScreen)) if (t.accent) t.text.split(/\s+/).forEach((w) => set.add(norm(w)));
  return set;
}
export const norm = (w: string) => w.toLowerCase().replace(/[^\p{L}\p{N}%]/gu, "");
