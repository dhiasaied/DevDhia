import type { Shot } from "./domain";

export interface Check { id: string; label: string; ok: boolean }

/**
 * PDF §09 "Quality checklist before publishing", evaluated automatically on a shot list.
 * Items that can't be judged from data (e.g. readability without sound) stay manual in the UI.
 */
export function qualityChecks(shots: Shot[], cta: string): Check[] {
  const total = shots.length ? shots[shots.length - 1].end : 0;
  const first = shots[0];
  const last = shots[shots.length - 1];
  const stops = shots.filter((s) => s.roomId !== "overview");
  const ctaWord = (cta.match(/\b([A-Z]{3,})\b/) ?? [])[1];
  const NUM_WORDS = /(^|[^\p{L}])(two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|fifteen|twenty|thirty|forty|fifty|hundred|thousand|dozen)(?![\p{L}])/iu;
  const hasNumber = (s: Shot) => /\d/.test(s.onScreen) || /\d/.test(s.voice) || NUM_WORDS.test(s.voice);
  return [
    { id: "overview-first", label: "The whole building is visible in the first 2 seconds", ok: !!first && first.roomId === "overview" && first.start === 0 && first.end <= 3 },
    { id: "hook", label: "Hook written on screen from the first shot", ok: !!first && first.onScreen.trim().length > 0 },
    { id: "duration", label: "Length between 35 and 60 s", ok: total >= 35 && total <= 60 },
    { id: "stops", label: "At least 6 stops in rooms", ok: stops.length >= 6 },
    { id: "stop-text", label: "Every stop has a room name or on-screen text", ok: stops.length > 0 && stops.every((s) => s.onScreen.trim().length > 0) },
    { id: "numbers", label: "At least half of the stops show a number", ok: stops.length > 0 && stops.filter(hasNumber).length >= Math.ceil(stops.length / 2) },
    { id: "human", label: "At least one human or funny detail (cafeteria, first-person view…)", ok: shots.some((s) => s.roomId === "cafeteria" || s.move === "fpv") },
    { id: "cta", label: "CTA spoken AND written on screen", ok: !!last && !!ctaWord && last.voice.toUpperCase().includes(ctaWord) && last.onScreen.toUpperCase().includes(ctaWord) },
    { id: "loop", label: "The ending loops back to the start", ok: !!last && last.roomId === "overview" },
  ];
}
