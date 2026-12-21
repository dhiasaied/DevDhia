import { describe, expect, it } from "vitest";
import data from "../../../../backend/data/devdhia.json";
import { qualityChecks } from "../core/checklist";
import type { Employee, Room, Shot } from "../core/domain";
import { OVERVIEW, placeEveryone, roomBox, screenPose, wallScreenRect } from "./layout";
import { accentWords, cameraAt, chunkVoice, parseAccent, shotAt, subtitleAt } from "./timeline";

const screens = data.screens as Record<string, { label: string; value: string }[]>;
const rooms: Room[] = (data.rooms as Omit<Room, "metrics">[]).map((r) => ({ ...r, metrics: screens[r.id] ?? [] }));
const employees: Employee[] = (data.employees as Omit<Employee, "id">[]).map((e, i) => ({ ...e, id: i + 1 }));
const shots = data.pilotShots as Shot[];
const roomMap = new Map(rooms.map((r) => [r.id, r]));

describe("DevDhia data (production plan)", () => {
  it("has 50 people split exactly as the 11 department targets", () => {
    expect(employees).toHaveLength(50);
    expect(employees.every((e) => e.firstName && e.lastName)).toBe(true);
    expect(new Set(employees.map((e) => `${e.firstName} ${e.lastName}`)).size).toBe(50);
    for (const d of data.departments) expect(employees.filter((e) => e.departmentId === d.id)).toHaveLength(d.target);
  });
  it("never mentions the old working title", () => {
    expect(JSON.stringify(data)).not.toMatch(/studio 50/i);
  });
});

describe("building layout", () => {
  it("rooms of the same level never overlap", () => {
    for (const level of [1, 2, 3]) {
      const boxes = rooms.filter((r) => r.level === level).map(roomBox);
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const [a, b] = [boxes[i], boxes[j]];
          expect(a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1, `${a.id} vs ${b.id}`).toBe(false);
        }
    }
  });

  it("seats all 50 people inside their room; breaks go to the coffee queue or the games couch", () => {
    const seats = placeEveryone(rooms, employees);
    expect(seats).toHaveLength(50);
    for (const s of seats) {
      const room = s.kind === "queue" ? roomMap.get("cafeteria")! : rooms.find((r) => r.departmentId === s.employee.departmentId)!;
      const b = roomBox(room);
      expect(s.pos[0]).toBeGreaterThan(b.x0);
      expect(s.pos[0]).toBeLessThan(b.x1);
      expect(s.pos[2]).toBeGreaterThan(b.z0);
      expect(s.pos[2]).toBeLessThan(b.z1);
    }
    expect(seats.filter((s) => s.kind === "queue").map((s) => s.employee.firstName).sort()).toEqual(["Isabella", "Martín", "Mateo"]);
    expect(seats.find((s) => s.employee.firstName === "Pablo")!.kind).toBe("couch");
  });

  it("the screen zoom aims at the wall screen and fits a 9:16 frame", () => {
    const box = roomBox(roomMap.get("direction")!);
    const s = wallScreenRect(box);
    const p = screenPose(box);
    expect(p.target).toEqual([s.x, s.y, s.z]);
    const halfH = Math.tan(((p.fov / 2) * Math.PI) / 180) * (p.pos[2] - s.z);
    expect(s.w / 2).toBeLessThan(halfH * (9 / 16));
  });
});

describe("reel timeline", () => {
  it("starts and ends on the overview so the reel loops", () => {
    expect(cameraAt(shots, roomMap, 55).pos.map((n) => +n.toFixed(3))).toEqual(OVERVIEW.pos);
    expect(cameraAt(shots, roomMap, 0).target).toEqual(OVERVIEW.target);
  });
  it("is deterministic and has no jump at a cut", () => {
    expect(cameraAt(shots, roomMap, 12.34)).toEqual(cameraAt(shots, roomMap, 12.34));
    const a = cameraAt(shots, roomMap, 16.999), b = cameraAt(shots, roomMap, 17.001);
    expect(Math.hypot(...a.pos.map((v, i) => v - b.pos[i]))).toBeLessThan(0.5);
  });
  it("finds the active shot", () => {
    expect(shots[shotAt(shots, 20)].roomId).toBe("web");
    expect(shots[shotAt(shots, 99)].roomId).toBe("overview");
  });
});

describe("subtitles and checklist", () => {
  it("parses **accent** words and shows 1–3 words at a time inside each shot", () => {
    expect(parseAccent("COMMENTE **DEVDHIA**")).toEqual([{ text: "COMMENTE ", accent: false }, { text: "DEVDHIA", accent: true }]);
    expect(accentWords(shots[5]).has("147")).toBe(true);
    for (const s of shots) {
      const chunks = chunkVoice(s);
      for (const c of chunks) {
        expect(c.words.length).toBeGreaterThan(0);
        expect(c.words.length).toBeLessThanOrEqual(3);
        expect(c.start).toBeGreaterThanOrEqual(s.start);
        expect(c.end).toBeLessThanOrEqual(s.end);
      }
    }
    expect(subtitleAt(shots, 0.5)?.words.join(" ")).toContain("Fifty");
  });
  it("the pilot passes every automatic quality check; a broken script does not", () => {
    expect(qualityChecks(shots, "Comment DEVDHIA").filter((c) => !c.ok)).toEqual([]);
    const ids = qualityChecks(shots.slice(0, 5), "").filter((c) => !c.ok).map((c) => c.id);
    expect(ids).toEqual(expect.arrayContaining(["loop", "cta", "duration"]));
  });
});

describe("quality checklist (English)", () => {
  it("counts English number words in the voice-over", async () => {
    const { qualityChecks } = await import("../core/checklist");
    const stop = (voice: string) => ({ start: 0, end: 4, roomId: "web", move: "dolly" as const, image: "", voice, onScreen: "Web" });
    const ok = qualityChecks([stop("Twelve developers ship daily"), stop("nothing here")], "Comment DEVDHIA").find((c) => c.id === "numbers");
    expect(ok?.ok).toBe(true);
    const ko = qualityChecks([stop("no figures"), stop("still none")], "").find((c) => c.id === "numbers");
    expect(ko?.ok).toBe(false);
  });
});
