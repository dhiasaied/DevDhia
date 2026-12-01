/**
 * Pure geometry of the DevDhia building: where every room, desk and camera sits.
 * Kept free of three.js so it is unit-testable.
 */
import type { Employee, Room } from "../core/domain";

export const COL_W = 4;       // width of one grid column
export const ROW_D = 6;       // depth of one grid row
export const LEVEL_H = 4.4;   // floor-to-floor height
export const WALL_H = 2.4;    // back/side walls (front walls are cut away)
export const GRID_COLS = 6;
export const BUILDING_W = GRID_COLS * COL_W; // 24
export const BUILDING_D = 2 * ROW_D;         // 12

export type V3 = [number, number, number];

export interface RoomBox {
  id: string;
  x0: number; x1: number; z0: number; z1: number; y: number;
  cx: number; cz: number; w: number; d: number;
}

export function roomBox(r: Pick<Room, "id" | "level" | "col" | "row" | "cols" | "rows">): RoomBox {
  const x0 = r.col * COL_W - BUILDING_W / 2;
  const z0 = r.row * ROW_D - BUILDING_D / 2;
  const w = r.cols * COL_W;
  const d = r.rows * ROW_D;
  return { id: r.id, x0, x1: x0 + w, z0, z1: z0 + d, y: (r.level - 1) * LEVEL_H, cx: x0 + w / 2, cz: z0 + d / 2, w, d };
}

export interface Seat {
  employee: Employee;
  /** desk centre */
  pos: V3;
  kind: "desk" | "couch" | "queue";
}

/**
 * Seats for the people of one room: desks in rows facing the back wall (-z), so the
 * camera (front-right) sees their backs and their monitors, like an isometric diorama.
 */
export function deskSeats(box: RoomBox, people: Employee[]): Seat[] {
  const spacingX = 1.45;
  const spacingZ = 1.9;
  const usableW = box.w - 1.2;
  const perRow = Math.max(1, Math.floor(usableW / spacingX));
  const rows = Math.ceil(people.length / perRow);
  const startZ = box.z0 + 2.2; // leave room for the wall screen / props at the back
  return people.map((employee, i) => {
    const row = Math.floor(i / perRow);
    const inRow = Math.min(perRow, people.length - row * perRow);
    const col = i % perRow;
    const x = box.cx + (col - (inRow - 1) / 2) * spacingX;
    const z = Math.min(startZ + row * spacingZ, box.z1 - 0.9 - (rows - 1 - row) * 0.1);
    return { employee, pos: [x, box.y, z], kind: "desk" as const };
  });
}

/** A short queue in front of the coffee machine (PDF: « trois persos font la queue »). */
export function queueSeats(box: RoomBox, people: Employee[]): Seat[] {
  return people.map((employee, i) => ({
    employee,
    pos: [box.x0 + 2.0 + i * 0.85, box.y, box.z0 + 1.6 + (i % 2) * 0.25] as V3,
    kind: "queue" as const,
  }));
}

/** Couch spots in the playtest corner of the games studio. */
export function couchSeats(box: RoomBox, people: Employee[]): Seat[] {
  return people.map((employee, i) => ({ employee, pos: [box.x1 - 2.3 + i * 0.7, box.y, box.z1 - 1.3] as V3, kind: "couch" as const }));
}

/** Places all 50 people: desks by department; people on break go to the cafeteria queue (or the games couch). */
export function placeEveryone(rooms: Room[], employees: Employee[]): Seat[] {
  const byRoom = new Map(rooms.map((r) => [r.id, roomBox(r)]));
  const seats: Seat[] = [];
  const cafeteria = byRoom.get("cafeteria");
  const queue: Employee[] = [];
  for (const room of rooms) {
    if (!room.departmentId) continue;
    const box = byRoom.get(room.id)!;
    const members = employees.filter((e) => e.departmentId === room.departmentId && e.status !== "off");
    const onBreak = members.filter((e) => e.status === "break");
    const atDesk = members.filter((e) => e.status !== "break");
    seats.push(...deskSeats(box, atDesk));
    if (room.props.includes("couch")) seats.push(...couchSeats(box, onBreak));
    else queue.push(...onBreak);
  }
  if (cafeteria) seats.push(...queueSeats(cafeteria, queue.slice(0, 6)));
  return seats;
}

/* ---------------- cameras ---------------- */

export interface CameraPose { pos: V3; target: V3; fov: number }

export const OVERVIEW: CameraPose = { pos: [30, 27, 34], target: [0, 3.6, 0], fov: 34 };

/** Front-right isometric view of one room, framed for a 9:16 or 16:9 frame. */
export function roomPose(box: RoomBox, closeness = 1): CameraPose {
  const size = Math.max(box.w * 0.9, box.d) * 0.95 + 3;
  const k = size / closeness;
  return {
    target: [box.cx, box.y + 1.0, box.cz],
    // ~50° elevation so a back-row room is not hidden by the wall of the room in front of it
    pos: [box.cx + k * 0.45, box.y + 1.0 + k * 1.1, box.cz + k * 0.85],
    fov: 38,
  };
}

/** Close-up on the room's wall screen (PDF move « zoom écran »). */
export function screenPose(box: RoomBox): CameraPose {
  const s = wallScreenRect(box);
  const t: V3 = [s.x, s.y, s.z];
  // far enough for the whole screen to fill most of a 9:16 frame (fov 40)
  const dist = s.w * 2.6 + 0.3;
  return { target: t, pos: [s.x + 0.25, s.y + 0.2, s.z + dist], fov: 40 };
}

/** Centre and size of the wall screen on a room's back wall (shared by the mesh and the camera). */
export function wallScreenRect(box: RoomBox) {
  const w = Math.min(box.w * 0.5, 3.4);
  const h = (w * 9) / 16;
  return { x: box.x1 - 0.35 - w / 2, y: box.y + 0.9 + h / 2, z: box.z0 + 0.1, w, h };
}

/** First-person view at eye height (PDF move « vue 1re personne »). */
export function fpvPose(box: RoomBox, progress: number): CameraPose {
  // eye height, walking in from the front-right corner towards the back-left of the room
  const x = box.x1 - 1.0 - progress * (box.w * 0.3);
  const z = box.z1 - 0.6 - progress * (box.d * 0.2);
  return { pos: [x, box.y + 1.6, z], target: [box.x0 + 1.4, box.y + 1.15, box.z0 + 1.1], fov: 52 };
}

export function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}
export function lerpPose(a: CameraPose, b: CameraPose, t: number): CameraPose {
  return {
    pos: [lerp(a.pos[0], b.pos[0], t), lerp(a.pos[1], b.pos[1], t), lerp(a.pos[2], b.pos[2], t)],
    target: [lerp(a.target[0], b.target[0], t), lerp(a.target[1], b.target[1], t), lerp(a.target[2], b.target[2], t)],
    fov: lerp(a.fov, b.fov, t),
  };
}
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
