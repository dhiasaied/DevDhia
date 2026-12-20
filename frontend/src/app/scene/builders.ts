/**
 * Imperative three.js builders for the DevDhia building (PDF §05/§06): rooms, props, characters.
 * Every animated object registers an updater (t = scene time in seconds) so frames are reproducible.
 */
import * as THREE from "three";
import { STATUS_COLORS, fullName, type Department, type Employee, type PropKind, type Room } from "../core/domain";
import { LEVEL_H, WALL_H, roomBox, wallScreenRect, type RoomBox, type Seat } from "./layout";
import { codeTexture, labelTexture, logoTexture, panelTexture, screenTexture, signTexture } from "./textures";

export type Updater = (t: number) => void;

/* ---------------- shared caches ---------------- */
const geo = {
  box: new THREE.BoxGeometry(1, 1, 1),
  plane: new THREE.PlaneGeometry(1, 1),
  sphere: new THREE.SphereGeometry(1, 14, 12),
  cyl: new THREE.CylinderGeometry(1, 1, 1, 12),
};
const stdCache = new Map<string, THREE.MeshStandardMaterial>();
export function std(color: string, extra: Partial<THREE.MeshStandardMaterialParameters> = {}): THREE.MeshStandardMaterial {
  const key = color + JSON.stringify(extra);
  let m = stdCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });
    stdCache.set(key, m);
  }
  return m;
}
const basic = (color: string) => new THREE.MeshBasicMaterial({ color, toneMapped: false });

function box(w: number, h: number, d: number, mat: THREE.Material, x = 0, y = 0, z = 0, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(geo.box, mat);
  m.scale.set(w, h, d);
  m.position.set(x, y, z);
  m.castShadow = cast;
  m.receiveShadow = true;
  return m;
}
function cyl(rTop: number, rBot: number, h: number, mat: THREE.Material, seg = 12): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, h, seg), mat);
  m.castShadow = true;
  return m;
}
function plane(w: number, h: number, mat: THREE.Material): THREE.Mesh {
  const m = new THREE.Mesh(geo.plane, mat);
  m.scale.set(w, h, 1);
  return m;
}
function texPlane(w: number, h: number, tex: THREE.Texture, transparent = false): THREE.Mesh {
  return plane(w, h, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false, transparent }));
}

/* ---------------- building ---------------- */

export interface BuiltBuilding {
  root: THREE.Group;
  /** per level, so floors above a focused room can be hidden */
  levels: Map<number, THREE.Group>;
  floors: THREE.Mesh[];
  updaters: Updater[];
  setSelected(id: string | null): void;
  dispose(): void;
}

export function buildBuilding(rooms: Room[], departments: Department[]): BuiltBuilding {
  const root = new THREE.Group();
  const levels = new Map<number, THREE.Group>();
  const floors: THREE.Mesh[] = [];
  const updaters: Updater[] = [];
  const disposables: { dispose(): void }[] = [];
  const deptName = new Map(departments.map((d) => [d.id, d.name]));

  for (const level of [1, 2, 3]) {
    const g = new THREE.Group();
    g.name = `level-${level}`;
    levels.set(level, g);
    root.add(g);
    const lr = rooms.filter((r) => r.level === level);
    if (!lr.length) continue;
    const boxes = lr.map(roomBox);
    const x0 = Math.min(...boxes.map((b) => b.x0)), x1 = Math.max(...boxes.map((b) => b.x1));
    const z0 = Math.min(...boxes.map((b) => b.z0)), z1 = Math.max(...boxes.map((b) => b.z1));
    const y = (level - 1) * LEVEL_H;
    g.add(box(x1 - x0 + 0.4, 0.34, z1 - z0 + 0.4, std("#2a2f3c", { roughness: 0.9 }), (x0 + x1) / 2, y - 0.18, (z0 + z1) / 2));
    g.add(box(x1 - x0 + 0.4, 0.04, 0.02, basic("#ffd9a8"), (x0 + x1) / 2, y - 0.02, z1 + 0.21, false));
    if (level === 3) {
      const glass = new THREE.MeshPhysicalMaterial({ color: "#bfe3ff", transparent: true, opacity: 0.15, roughness: 0.05 });
      g.add(box(x1 - x0, 1.1, 0.04, glass, (x0 + x1) / 2, y + 0.55, z1 + 0.05, false));
      g.add(box(0.04, WALL_H, z1 - z0, glass, x1 + 0.02, y + WALL_H / 2, (z0 + z1) / 2, false));
    }
  }

  const floorMats = new Map<string, THREE.MeshStandardMaterial>();
  for (const room of rooms) {
    const b = roomBox(room);
    const g = levels.get(room.level)!;
    const outdoor = room.id === "terrace";
    const floorColor = outdoor
      ? "#2f6d43"
      : new THREE.Color(room.color).lerp(new THREE.Color("#d8cbb6"), room.color === "#1c1f2a" ? 0.55 : 0.35).getStyle();
    const fm = new THREE.MeshStandardMaterial({ color: floorColor, roughness: 0.85 });
    floorMats.set(room.id, fm);
    const floor = plane(b.w - 0.08, b.d - 0.08, fm);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(b.cx, b.y + 0.01, b.cz);
    floor.receiveShadow = true;
    floor.userData = { roomId: room.id };
    floors.push(floor);
    g.add(floor);

    if (!outdoor) {
      g.add(box(b.w, WALL_H, 0.08, std("#3a3f4f", { roughness: 0.9 }), b.cx, b.y + WALL_H / 2, b.z0 + 0.04));
      g.add(box(0.08, WALL_H, b.d, std("#343949", { roughness: 0.9 }), b.x0 + 0.04, b.y + WALL_H / 2, b.cz, false));
      g.add(box(b.w, 0.44, 0.08, std("#3a3f4f"), b.cx, b.y + 0.22, b.z1 - 0.04, false));
      const glass = new THREE.MeshPhysicalMaterial({ color: "#cfe8ff", transparent: true, opacity: 0.1, roughness: 0.05 });
      g.add(box(0.03, WALL_H, b.d - 0.1, glass, b.x1 - 0.03, b.y + WALL_H / 2, b.cz, false));
      const n = Math.max(1, Math.round(b.w / 4));
      for (let i = 0; i < n; i++) {
        const lamp = cyl(0.22, 0.26, 0.05, std("#e8c08f"));
        lamp.position.set(b.x0 + (i + 0.5) * (b.w / n), b.y + WALL_H + 0.2, b.cz);
        g.add(lamp);
      }
      const light = new THREE.PointLight("#ffd2a1", Math.min(14, 5 + b.w * 0.8), b.w + 5, 1.6);
      light.position.set(b.cx, b.y + WALL_H, b.cz + 0.6);
      g.add(light);
    }

    // lit panel « DÉPARTEMENT … »
    const label = room.departmentId ? `${deptName.get(room.departmentId) ?? room.name} Department` : room.name;
    const ptex = panelTexture(label, room.color);
    disposables.push(ptex);
    const pw = Math.min(b.w - 0.5, 4.6);
    const panel = texPlane(pw, pw * (160 / 1024), ptex);
    panel.position.set(b.x0 + 0.25 + pw / 2, b.y + WALL_H + 0.42, b.z0 + 0.1);
    g.add(panel);

    // wall screen with the room's numbers (PDF §05 « les preuves »)
    const hasScreen = (room.departmentId || room.id === "pitch" || room.id === "hall" || room.props.includes("kpiScreen")) && room.metrics.length > 0;
    if (hasScreen) {
      const s = wallScreenRect(b);
      const stex = screenTexture(room.name, room.metrics, room.color);
      disposables.push(stex);
      const frame = box(s.w + 0.12, s.h + 0.12, 0.04, std("#0b0d12"), s.x, s.y, s.z - 0.01, false);
      const screen = texPlane(s.w, s.h, stex);
      screen.position.set(s.x, s.y, s.z + 0.015);
      g.add(frame, screen);
    }

    for (const kind of room.props) {
      const p = buildProp(kind, b, room.color);
      if (p) {
        g.add(p.object);
        if (p.update) updaters.push(p.update);
      }
    }
  }

  // ground
  const ground = new THREE.Mesh(new THREE.CircleGeometry(60, 48), std("#121722", { roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.36;
  ground.receiveShadow = true;
  root.add(ground);
  const grid = new THREE.GridHelper(120, 60, "#1c2333", "#161c28");
  grid.position.y = -0.35;
  root.add(grid);

  // scrolling code on every desk monitor (one shared texture)
  updaters.push((t) => {
    codeTexture().offset.y = -(t * 0.05) % 1;
  });

  return {
    root, levels, floors, updaters,
    setSelected(id) {
      for (const [rid, m] of floorMats) {
        const room = rooms.find((r) => r.id === rid)!;
        m.emissive.set(rid === id ? room.color : "#000000");
        m.emissiveIntensity = rid === id ? 0.35 : 0;
      }
    },
    dispose() {
      // canvas textures hold most of the GPU memory; cached materials are shared and kept
      disposables.forEach((d) => d.dispose());
      floorMats.forEach((m) => m.dispose());
    },
  };
}

/* ---------------- props ---------------- */

function buildProp(kind: PropKind, b: RoomBox, accent: string): { object: THREE.Object3D; update?: Updater } | null {
  const { x0, x1, z0, z1, y, cx, cz } = b;
  const g = new THREE.Group();
  switch (kind) {
    case "kanban": {
      const w = b.w - 1.6;
      g.position.set(x0 + 0.8, y + 0.9, z0 + 0.12);
      g.add(box(w, 1.6, 0.04, std("#f4f1ea"), w / 2, 0.75, 0, false));
      ["#ef4444", "#f59e0b", "#22c55e"].forEach((c, i) => g.add(box(w / 3 - 0.1, 0.08, 0.01, basic(c), (i + 0.5) * (w / 3), 1.5, 0.03, false)));
      const hues = ["#fde68a", "#bfdbfe", "#fbcfe8", "#bbf7d0"];
      for (let i = 0; i < 21; i++) {
        const c = i % 3, r = Math.floor(i / 3);
        g.add(box(0.28, 0.16, 0.01, std(hues[i % 4]), (c + 0.5) * (w / 3) + ((i % 2) - 0.5) * 0.35, 1.25 - r * 0.2, 0.03, false));
      }
      const moving = box(0.3, 0.18, 0.01, basic("#ff7a1a"), w / 3, 0.15, 0.04, false);
      g.add(moving);
      return { object: g, update: (t) => { moving.position.x = w / 3 + 0.35 + ((Math.sin(t * 0.6) + 1) / 2) * (w / 3); } };
    }
    case "ovalTable": {
      g.position.set(cx, y, z0 + b.d * 0.58);
      const top = cyl(1, 1, 0.06, std("#e8e2d6", { roughness: 0.4 }), 32);
      top.scale.set(1.8, 1, 0.9);
      top.position.y = 0.74;
      const foot = cyl(0.12, 0.2, 0.74, std("#333333"), 8);
      foot.position.y = 0.37;
      g.add(top, foot);
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        g.add(box(0.42, 0.9, 0.42, std("#2a2d38"), Math.cos(a) * 2.2, 0.45, Math.sin(a) * 1.25));
      }
      return { object: g };
    }
    case "phoneWall": {
      const x = x1 - 0.12, zA = z0 + 0.6, zB = z1 - 0.6;
      g.add(box(0.05, 1.6, zB - zA + 0.2, std("#1a1d26"), x, y + 1.35, (zA + zB) / 2, false));
      const mat = basic("#7fd8ff");
      for (let i = 0; i < 23; i++) { // "23 test devices"
        const p = plane(0.18, 0.34, mat);
        p.rotation.y = -Math.PI / 2;
        p.position.set(x - 0.04, y + 0.9 + Math.floor(i / 8) * 0.45, zA + ((i % 8) + 0.5) * ((zB - zA) / 8));
        g.add(p);
      }
      return { object: g, update: (t) => mat.color.set(Math.sin(t * 1.5) > -0.3 ? "#7fd8ff" : "#1b2432") };
    }
    case "couch": {
      g.position.set(x1 - 1.6, y, z1 - 0.7);
      g.add(box(2.6, 0.45, 0.8, std("#4b2a6b"), 0, 0.3, 0), box(2.6, 0.55, 0.18, std("#5b347f"), 0, 0.65, 0.33));
      g.add(box(1.8, 1.0, 0.06, std("#111111", { emissive: "#2244aa", emissiveIntensity: 0.7 }), -0.3, 1.25, -1.9, false));
      return { object: g };
    }
    case "levelBoard": {
      const tex = signTexture("LEVEL 3 · SPAWN → BOSS · HEATMAP", "#f5f0e6", "#1c1f2a");
      const p = texPlane(2.4, 0.9, tex);
      p.position.set(x0 + 0.9 + 1.2, y + 1.5, z0 + 0.12);
      return { object: p };
    }
    case "tablets":
    case "moodboard": {
      g.position.set(x1 - 2.4, y + 1.0, z0 + 0.12);
      g.add(box(2, 1.3, 0.03, std("#e9e4da"), 0.9, 0.55, 0, false));
      ["#ff8a1f", "#ffd9a8", "#7fd8ff", "#e2364f", "#11b5a4", "#7b4dff", "#f4f1ea", "#1c1f2a", "#e8b400"].forEach((c, i) => {
        const p = plane(0.55, 0.32, basic(c));
        p.position.set(0.25 + (i % 3) * 0.65, 0.95 - Math.floor(i / 3) * 0.4, 0.03);
        p.rotation.z = ((i % 3) - 1) * 0.05;
        g.add(p);
      });
      return { object: g };
    }
    case "turntable": {
      g.position.set(x1 - 0.9, y, z1 - 0.9);
      const base = cyl(0.35, 0.35, 0.9, std("#2a2d38"), 16);
      base.position.y = 0.45;
      const disc = cyl(0.32, 0.32, 0.04, std(accent), 24);
      disc.position.y = 0.93;
      g.add(base, disc, box(0.08, 0.26, 0.08, std("#ffd9a8"), 0.12, 1.08, 0));
      return { object: g, update: (t) => { disc.rotation.y = t * 2.4; } };
    }
    case "duck": {
      g.position.set(x1 - 0.7, y + 0.78, z1 - 1.0);
      const yellow = std("#ffd21f");
      const body = new THREE.Mesh(geo.sphere, yellow); body.scale.setScalar(0.16);
      const head = new THREE.Mesh(geo.sphere, yellow); head.scale.setScalar(0.1); head.position.set(0, 0.17, 0.06);
      const beak = new THREE.Mesh(new THREE.ConeGeometry(0.04, 0.09, 8), std("#ff8a1f")); beak.position.set(0, 0.16, 0.17); beak.rotation.x = Math.PI / 2;
      g.add(body, head, beak, box(0.6, 0.04, 0.5, std("#d7c4a5"), 0, -0.39, 0));
      return { object: g };
    }
    case "neonLogo": {
      const mat = new THREE.MeshBasicMaterial({ map: logoTexture(), transparent: true, toneMapped: false });
      const p = plane(4.2, 1.05, mat);
      p.position.set(x0 + b.w * 0.42, y + 1.75, z0 + 0.13);
      // flickers on, then stays lit (« le logo néon DEVDHIA s'allume »)
      return { object: p, update: (t) => { mat.opacity = t % 30 > 0.6 || Math.sin(t * 60) > 0 ? 1 : 0.25; } };
    }
    case "globe": {
      g.position.set(cx, y, z1 - 1.4);
      const foot = cyl(0.1, 0.3, 0.8, std("#333333"), 8);
      foot.position.y = 0.4;
      const spin = new THREE.Group();
      spin.position.y = 1.3;
      const earth = new THREE.Mesh(geo.sphere, std("#1d4ed8", { roughness: 0.5 }));
      earth.scale.setScalar(0.5);
      spin.add(earth);
      for (let i = 0; i < 9; i++) { // "9 client countries"
        const lat = (((i * 37) % 120) - 60) * (Math.PI / 180), lon = (i * 71 * Math.PI) / 180;
        const d = new THREE.Mesh(geo.sphere, basic("#ff7a1a"));
        d.scale.setScalar(0.045);
        d.position.set(Math.cos(lat) * Math.cos(lon) * 0.52, Math.sin(lat) * 0.52, Math.cos(lat) * Math.sin(lon) * 0.52);
        spin.add(d);
      }
      g.add(foot, spin);
      return { object: g, update: (t) => { spin.rotation.y = t * 0.4; } };
    }
    case "cabinets":
      g.add(box(0.6, 1.3, 0.6, std("#9aa0ab", { metalness: 0.3 }), x0 + 0.45, y + 0.65, z1 - 1.6));
      g.add(box(0.6, 1.3, 0.6, std("#9aa0ab", { metalness: 0.3 }), x0 + 0.45, y + 0.65, z1 - 0.9));
      return { object: g };
    case "racks": {
      const xs = x0 + b.w * 0.48, z = z0 + 1.4;
      const leds: THREE.MeshBasicMaterial[] = [];
      [0, 0.9, 1.8, 2.7].forEach((dx) => {
        g.add(box(0.7, 2.0, 0.9, std("#111318", { metalness: 0.5, roughness: 0.4 }), xs + dx, y + 1.0, z));
        for (let j = 0; j < 10; j++) {
          const m = basic("#4ade80");
          leds.push(m);
          const p = plane(0.06, 0.04, m);
          p.position.set(xs + dx - 0.2 + (j % 2) * 0.12, y + 0.3 + j * 0.17, z + 0.46);
          g.add(p);
        }
      });
      return { object: g, update: (t) => leds.forEach((m, i) => m.color.set(Math.sin(t * (3 + (i % 7)) + i) > 0.2 ? (i % 5 === 0 ? "#facc15" : "#4ade80") : "#0d2a17")) };
    }
    case "glassDoor":
      return { object: box(1.2, 2.3, 0.05, new THREE.MeshPhysicalMaterial({ color: "#9fd9c4", transparent: true, opacity: 0.28, roughness: 0.05 }), x0 + b.w * 0.42, y + 1.2, z1 - 0.05, false) };
    case "babyfoot": {
      g.position.set(cx - 0.5, y, z1 - 1.3);
      g.add(box(1.4, 0.25, 0.8, std("#2d6a4f"), 0, 0.85, 0));
      [-0.6, 0.6].forEach((x) => g.add(box(0.1, 0.8, 0.7, std("#5a3b22"), x, 0.4, 0)));
      [-0.4, -0.13, 0.13, 0.4].forEach((x) => {
        const rod = cyl(0.015, 0.015, 1.2, std("#cccccc", { metalness: 0.8 }), 6);
        rod.rotation.x = Math.PI / 2;
        rod.position.set(x, 0.95, 0);
        g.add(rod);
      });
      return { object: g };
    }
    case "arcade": {
      g.position.set(x1 - 0.8, y, z0 + 0.9);
      g.rotation.y = -0.4;
      const scr = plane(0.6, 0.45, basic("#7fd8ff"));
      scr.position.set(0, 1.25, 0.36);
      g.add(box(0.8, 1.8, 0.7, std("#e2364f"), 0, 0.9, 0), scr, box(0.6, 0.05, 0.2, std("#111111"), 0, 0.92, 0.38));
      return { object: g };
    }
    case "coffee": {
      g.position.set(x0 + 0.9, y, z0 + 0.7);
      const sign = texPlane(0.9, 0.34, signTexture("OUT OF ORDER", "#ff3b30"));
      sign.position.set(0, 1.95, 0.05);
      g.add(box(1.4, 0.9, 0.6, std("#8a6a4f"), 0, 0.45, 0), box(0.7, 0.8, 0.5, std("#2b2b2b", { metalness: 0.6, roughness: 0.3 }), 0, 1.3, 0), sign);
      return { object: g, update: (t) => { sign.visible = Math.sin(t * 4) > -0.6; } };
    }
    case "trees":
      [[x0 + 1.4, z0 + 1.6], [x1 - 1.6, z0 + 1.4], [cx + 1, z1 - 1.5], [x0 + 2.4, z1 - 1.2]].forEach(([x, z], i) => {
        const trunk = cyl(0.1, 0.14, 1, std("#5a3b22"), 6);
        trunk.position.set(x, y + 0.5, z);
        const top = new THREE.Mesh(new THREE.ConeGeometry(0.75, 1.8, 8), std(i % 2 ? "#2f7d4f" : "#3b8f5a"));
        top.position.set(x, y + 1.5, z);
        top.castShadow = true;
        g.add(trunk, top);
      });
      return { object: g };
    case "benches":
      g.add(box(1.2, 0.12, 0.45, std("#b08156"), cx - 1.2, y + 0.4, cz + 0.3), box(1.2, 0.12, 0.45, std("#b08156"), cx + 0.4, y + 0.4, cz + 0.3));
      return { object: g };
    default:
      return null; // kpiScreen, wideScreens, bugScreen, projectsScreen, budgetScreen: the wall screen covers them
  }
}

/* ---------------- characters ---------------- */

const SKIN = ["#f1c7a5", "#e0a984", "#c68a62", "#9a6440", "#6e4428", "#f6d5bd"];
const HAIR = ["#1b1410", "#3b2416", "#6b4423", "#c48a3a", "#d9d2c5", "#8b2f1c", "#222222"];
const ACCESSORY: Record<string, "headset" | "stylus" | "gamepad" | "lock" | null> = {
  web: "headset", mobile: "headset", desktop: "headset", design: "stylus", games: "gamepad", infra: "lock",
};
const hash = (n: number) => ((n * 2654435761) >>> 0) % 1000;
const hairGeo = new THREE.SphereGeometry(0.2, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2);
const headsetGeo = new THREE.TorusGeometry(0.215, 0.025, 6, 16, Math.PI);
const torsoGeo = new THREE.CylinderGeometry(0.17, 0.22, 0.56, 10);
const headGeo = new THREE.SphereGeometry(0.2, 14, 12);

export interface BuiltCharacter {
  root: THREE.Group;
  /** pickable meshes */
  hit: THREE.Object3D[];
  employee: Employee;
  level: number;
  update: Updater;
  setHover(on: boolean): void;
  setBadge(on: boolean): void;
  setBubble(on: boolean): void;
  dispose(): void;
}

/** A low-poly « toy » character: department colour, job accessory, looping animation, badge and bubble sprites. */
export function buildCharacter(seat: Seat, color: string, level: number): BuiltCharacter {
  const e = seat.employee;
  const h = hash(e.id);
  const phase = (h % 100) / 16;
  const seated = seat.kind === "desk" || seat.kind === "couch";
  const root = new THREE.Group();
  root.position.set(...seat.pos);
  const disposables: { dispose(): void }[] = [];

  if (seat.kind === "desk") {
    root.add(box(1.2, 0.06, 0.66, std("#c9a27a", { roughness: 0.6 }), 0, 0.74, 0));
    root.add(box(0.05, 0.74, 0.6, std("#8a6a4f"), -0.5, 0.37, 0), box(0.05, 0.74, 0.6, std("#8a6a4f"), 0.5, 0.37, 0));
    const screenMat = e.status === "off" ? basic("#0b0d12") : new THREE.MeshBasicMaterial({ map: codeTexture(), toneMapped: false });
    [-0.27, 0.27].forEach((x, i) => {
      const mon = new THREE.Group();
      mon.position.set(x, 1.02, -0.18);
      mon.rotation.y = (i === 0 ? 1 : -1) * 0.12;
      const face = plane(0.44, 0.28, screenMat);
      face.position.z = 0.017;
      mon.add(box(0.48, 0.32, 0.03, std("#14161c"), 0, 0, 0, false), face);
      root.add(mon);
    });
  }

  const person = new THREE.Group();
  person.rotation.y = seat.kind === "queue" ? -Math.PI / 2 : Math.PI;
  if (seat.kind === "desk") person.position.z = 0.45;
  root.add(person);
  const body = new THREE.Group();
  person.add(body);

  const torsoY = seated ? 0.95 : 1.12;
  if (seated) body.add(box(0.5, 0.08, 0.5, std("#20232c"), 0, 0.5, 0));
  else body.add(box(0.14, 0.84, 0.16, std("#262a36"), -0.1, 0.42, 0), box(0.14, 0.84, 0.16, std("#262a36"), 0.1, 0.42, 0));

  const torsoMat = new THREE.MeshStandardMaterial({ color, roughness: 0.7 });
  disposables.push(torsoMat);
  const torso = new THREE.Mesh(torsoGeo, torsoMat);
  torso.position.y = torsoY;
  torso.castShadow = true;
  const armMat = std(color);
  const armL = box(0.09, 0.09, 0.42, armMat, -0.25, torsoY + 0.18, 0);
  const armR = box(0.09, 0.09, 0.42, armMat, 0.25, torsoY + 0.18, 0);
  armL.rotation.x = armR.rotation.x = -0.2;
  const head = new THREE.Group();
  head.position.y = torsoY + 0.5;
  const skull = new THREE.Mesh(headGeo, std(SKIN[h % SKIN.length]));
  skull.castShadow = true;
  const hair = new THREE.Mesh(hairGeo, std(HAIR[(h >> 3) % HAIR.length], { roughness: 0.9 }));
  hair.position.set(0, 0.06, -0.02);
  hair.scale.set(1.05, 0.8, 1.05);
  head.add(skull, hair);
  const acc = ACCESSORY[e.departmentId] ?? null;
  if (acc === "headset") head.add(new THREE.Mesh(headsetGeo, std("#111111")));
  body.add(torso, armL, armR, head);
  if (acc === "gamepad" && seat.kind === "couch") body.add(box(0.24, 0.05, 0.12, std("#111111"), 0, torsoY + 0.1, 0.32));
  if (acc === "lock") body.add(box(0.1, 0.12, 0.05, std("#facc15", { metalness: 0.6 }), 0.22, torsoY - 0.1, 0.12));

  // sprites: badge "Full name · Role" + status dot, and speech bubble
  const badge = sprite(`${fullName(e)} · ${e.role}`, "badge", torsoY + 0.95, color, STATUS_COLORS[e.status]);
  const bubble = e.statusText ? sprite(`${e.firstName} : ${e.statusText}`, "bubble", torsoY + 1.05) : null;
  badge.visible = false;
  person.add(badge);
  if (bubble) person.add(bubble);
  disposables.push(badge.material, (badge.material as THREE.SpriteMaterial).map!);
  if (bubble) disposables.push(bubble.material, (bubble.material as THREE.SpriteMaterial).map!);

  let hovered = false, badgeOn = false, bubbleOn = true;
  const refresh = () => {
    badge.visible = hovered || badgeOn;
    if (bubble) bubble.visible = bubbleOn && !badge.visible;
    torsoMat.emissive.set(hovered ? color : "#000000");
    torsoMat.emissiveIntensity = hovered ? 0.5 : 0;
  };

  const update: Updater = (time) => {
    const t = time + phase;
    if (seat.kind === "desk" && e.status === "coding") {
      armL.rotation.x = -1.15 + Math.sin(t * 14) * 0.12;
      armR.rotation.x = -1.15 + Math.sin(t * 14 + 1.7) * 0.12;
      head.rotation.x = Math.sin(t * 1.3) * 0.05;
    } else if (e.status === "meeting") {
      head.rotation.y = Math.sin(t * 0.9) * 0.5;
      armR.rotation.x = -0.6 + Math.sin(t * 3) * 0.35;
    } else if (e.status === "review") {
      head.rotation.x = 0.18 + Math.sin(t * 0.8) * 0.06;
      armL.rotation.x = -0.9;
      armR.rotation.x = -1.6 + Math.sin(t * 0.6) * 0.1;
    } else {
      body.position.y = Math.abs(Math.sin(t * 2.2)) * 0.03;
      head.rotation.y = Math.sin(t * 0.7) * 0.35;
      if (seat.kind === "couch") armL.rotation.x = armR.rotation.x = -1.0 + Math.sin(t * 10) * 0.08;
    }
  };

  torso.userData = { employeeId: e.id };
  skull.userData = { employeeId: e.id };
  return {
    root, hit: [torso, skull], employee: e, level, update,
    setHover(on) { hovered = on; refresh(); },
    setBadge(on) { badgeOn = on; refresh(); },
    setBubble(on) { bubbleOn = on; refresh(); },
    dispose() { disposables.forEach((d) => d.dispose()); },
  };
}

function sprite(text: string, kind: "badge" | "bubble", y: number, border?: string, dot?: string): THREE.Sprite {
  const { tex, aspect } = labelTexture(text, { kind, border, dot });
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true, toneMapped: false }));
  const hgt = kind === "bubble" ? 0.34 : 0.3;
  s.scale.set(hgt * aspect, hgt, 1);
  s.position.y = y;
  s.renderOrder = 10;
  return s;
}
