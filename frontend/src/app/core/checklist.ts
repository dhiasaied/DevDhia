import type { Shot } from "./domain";

export interface Check { id: string; label: string; ok: boolean }

/**
 * PDF §09 « Checklist qualité avant publication », evaluated automatically on a shot list.
 * Items that can't be judged from data (e.g. readability without sound) stay manual in the UI.
 */
export function qualityChecks(shots: Shot[], cta: string): Check[] {
  const total = shots.length ? shots[shots.length - 1].end : 0;
  const first = shots[0];
  const last = shots[shots.length - 1];
  const stops = shots.filter((s) => s.roomId !== "overview");
  const ctaWord = (cta.match(/\b([A-ZÉÈ]{3,})\b/) ?? [])[1];
  const NUM_WORDS = /(^|[^\p{L}])(deux|trois|quatre|cinq|six|sept|huit|neuf|dix|onze|douze|vingt|cent|mille)(?![\p{L}])/iu;
  const hasNumber = (s: Shot) => /\d/.test(s.onScreen) || /\d/.test(s.voice) || NUM_WORDS.test(s.voice);
  return [
    { id: "overview-first", label: "Le bâtiment entier apparaît dans les 2 premières secondes", ok: !!first && first.roomId === "overview" && first.start === 0 && first.end <= 3 },
    { id: "hook", label: "Hook écrit à l'écran dès le premier plan", ok: !!first && first.onScreen.trim().length > 0 },
    { id: "duration", label: "Durée entre 35 et 60 s", ok: total >= 35 && total <= 60 },
    { id: "stops", label: "Au moins 6 arrêts dans les salles", ok: stops.length >= 6 },
    { id: "stop-text", label: "Chaque arrêt a un nom de salle ou un texte à l'écran", ok: stops.length > 0 && stops.every((s) => s.onScreen.trim().length > 0) },
    { id: "numbers", label: "Au moins la moitié des arrêts montrent un chiffre", ok: stops.length > 0 && stops.filter(hasNumber).length >= Math.ceil(stops.length / 2) },
    { id: "human", label: "Au moins un détail humain ou drôle (cafétéria, vue 1re personne…)", ok: shots.some((s) => s.roomId === "cafeteria" || s.move === "fpv") },
    { id: "cta", label: "CTA dit à l'oral ET écrit à l'écran", ok: !!last && !!ctaWord && last.voice.toUpperCase().includes(ctaWord) && last.onScreen.toUpperCase().includes(ctaWord) },
    { id: "loop", label: "La fin raccorde avec le début (boucle)", ok: !!last && last.roomId === "overview" },
  ];
}
