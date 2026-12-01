/** DevDhia domain types and constants shared by the 3D scene, the reel player and the back-office. */

export type Role = "admin" | "editor" | "viewer";
export type Status = "coding" | "meeting" | "review" | "break" | "off";
export type CameraMove = "orbit" | "dolly" | "track" | "screen" | "fpv" | "pullback";
export type EpisodeFormat = "screen" | "facecam" | "staged" | "quiz";
export type EpisodeStatus = "idea" | "scripted" | "produced" | "published";
export type LeadStatus = "new" | "qualified" | "contacted" | "won" | "lost";

export type PropKind =
  | "kpiScreen" | "kanban" | "ovalTable" | "phoneWall" | "wideScreens" | "couch" | "levelBoard"
  | "tablets" | "moodboard" | "turntable" | "bugScreen" | "duck" | "neonLogo" | "projectsScreen"
  | "globe" | "cabinets" | "budgetScreen" | "racks" | "glassDoor" | "babyfoot" | "arcade"
  | "coffee" | "trees" | "benches";

export interface Metric { label: string; value: string }
export interface Department { id: string; name: string; color: string; target: number; description: string; sort: number }
export interface Room {
  id: string; name: string; level: 1 | 2 | 3; col: number; row: number; cols: number; rows: number;
  departmentId: string | null; color: string; props: PropKind[]; description: string; metrics: Metric[];
}
export interface Employee { id: number; firstName: string; role: string; departmentId: string; team: string; status: Status; statusText: string }
export interface Shot { id?: number; start: number; end: number; roomId: string; move: CameraMove; image: string; voice: string; onScreen: string }
export interface Episode {
  id: number; number: number; title: string; hook: string; format: EpisodeFormat; content: string; status: EpisodeStatus;
  publishDate: string | null; caption: string; cta: string; updatedAt: string; shotCount: number; shots?: Shot[];
}
export interface HqData { departments: Department[]; rooms: Room[]; employees: Employee[]; alerts: { title: string; body: string }[] }
export interface SessionUser { id: number; email: string; name: string; role: Role }
export interface LeadTriage {
  summary: string; departments: string[]; team: { departmentId: string; people: number }[];
  durationWeeks: number; complexity: "faible" | "moyenne" | "élevée"; risks: string[]; questions: string[]; priority: "basse" | "normale" | "haute";
}
export interface Lead {
  id: number; name: string; email: string; company: string; projectType: string; budget: string; deadline: string;
  description: string; status: LeadStatus; triage: LeadTriage | null; notes: string; createdAt: string;
}
export interface AuditEntry { id: number; at: string; userEmail: string | null; action: string; target: string; ip: string; details: unknown }

export const STATUSES: Status[] = ["coding", "meeting", "review", "break", "off"];
export const CAMERA_MOVES: CameraMove[] = ["orbit", "dolly", "track", "screen", "fpv", "pullback"];
export const EPISODE_FORMATS: EpisodeFormat[] = ["screen", "facecam", "staged", "quiz"];
export const EPISODE_STATUSES: EpisodeStatus[] = ["idea", "scripted", "produced", "published"];
export const LEAD_STATUSES: LeadStatus[] = ["new", "qualified", "contacted", "won", "lost"];
export const ROLES: Role[] = ["admin", "editor", "viewer"];

/** PDF §06 palette. */
export const PALETTE = { night: "#0e1118", accent: "#ff7a1a", lamp: "#ffd9a8", screen: "#7fd8ff" };

/** PDF §06: green = coding, violet = meeting, yellow = review. */
export const STATUS_COLORS: Record<Status, string> = { coding: "#22c55e", meeting: "#8b5cf6", review: "#eab308", break: "#38bdf8", off: "#6b7280" };
export const STATUS_LABELS: Record<Status, string> = { coding: "en train de coder", meeting: "en réunion", review: "en revue", break: "en pause", off: "absent" };
export const MOVE_LABELS: Record<CameraMove, string> = { orbit: "Orbite", dolly: "Plongée", track: "Travelling", screen: "Zoom écran", fpv: "1re personne", pullback: "Dézoom final" };
export const FORMAT_LABELS: Record<EpisodeFormat, string> = { screen: "Écran pur", facecam: "Face-cam + écran", staged: "Mise en scène", quiz: "Quiz" };
export const EPISODE_STATUS_LABELS: Record<EpisodeStatus, string> = { idea: "Idée", scripted: "Scripté", produced: "Produit", published: "Publié" };
export const LEAD_STATUS_LABELS: Record<LeadStatus, string> = { new: "Nouveau", qualified: "Qualifié", contacted: "Contacté", won: "Gagné", lost: "Perdu" };
export const ROLE_LABELS: Record<Role, string> = { admin: "Administrateur", editor: "Éditeur", viewer: "Lecteur" };
export const PROJECT_TYPES: Record<string, string> = { web: "Site / app web", mobile: "Application mobile", desktop: "Logiciel desktop", game: "Jeu vidéo", design: "Design / UI-UX", other: "Autre" };
export const BUDGETS: Record<string, string> = { "<10k": "< 10 k€", "10-30k": "10–30 k€", "30-80k": "30–80 k€", "80k+": "80 k€ et plus", unknown: "Je ne sais pas encore" };
