/**
 * DevDhia scene engine (framework-free three.js): the 3D building, its 50 characters, the explore
 * camera with fly-to, and the deterministic reel camera driven by a shot list.
 */
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { PALETTE, type HqData, type Room, type Shot } from "../core/domain";
import { buildBuilding, buildCharacter, type BuiltBuilding, type BuiltCharacter } from "./builders";
import { OVERVIEW, lerpPose, placeEveryone, roomBox, roomPose, type CameraPose } from "./layout";
import { cameraAt, shotAt } from "./timeline";

export interface EngineOptions {
  mode: "explore" | "reel";
  /** reel export: render only on demand, fixed pixel ratio, readable drawing buffer */
  capture?: boolean;
  onSelectRoom?: (id: string | null) => void;
  onHoverEmployee?: (id: number | null) => void;
}

export class SceneEngine {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(OVERVIEW.fov, 1, 0.1, 400);
  private controls: OrbitControls | null = null;
  private building: BuiltBuilding | null = null;
  private characters: BuiltCharacter[] = [];
  private rooms = new Map<string, Room>();
  private levelOfDept = new Map<string, number>();
  private shots: Shot[] = [];
  private focus: string | null = null;
  private maxLevel = 3;
  private bubbles = true;
  private anim: { from: CameraPose; to: CameraPose; t: number } | null = null;
  private clock = new THREE.Clock();
  private manualTime: number | null = null;
  private raf = 0;
  private resizeObs: ResizeObserver;
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private hovered: BuiltCharacter | null = null;
  private down = { x: 0, y: 0 };
  private target = new THREE.Vector3();
  private disposed = false;

  constructor(private host: HTMLElement, private opts: EngineOptions) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !!opts.capture, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(opts.capture ? 1 : Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.domElement.setAttribute("aria-label", "The DevDhia building in 3D. Click a room to visit it.");
    this.renderer.domElement.setAttribute("role", "img");
    host.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(PALETTE.night);
    this.scene.fog = new THREE.Fog(PALETTE.night, 55, 120);
    this.scene.add(new THREE.HemisphereLight("#5b6b9a", "#0b0d14", 0.55), new THREE.AmbientLight("#ffffff", 0.18));
    const moon = new THREE.DirectionalLight("#a9bfff", 0.9);
    moon.position.set(18, 30, 20);
    moon.castShadow = true;
    moon.shadow.mapSize.set(2048, 2048);
    Object.assign(moon.shadow.camera, { left: -22, right: 22, top: 22, bottom: -22 });
    moon.shadow.bias = -0.0004;
    this.scene.add(moon);

    this.camera.position.set(...OVERVIEW.pos);
    this.camera.lookAt(...OVERVIEW.target);

    if (opts.mode === "explore") {
      this.controls = new OrbitControls(this.camera, this.renderer.domElement);
      this.controls.target.set(...OVERVIEW.target);
      this.controls.enableDamping = true;
      this.controls.dampingFactor = 0.08;
      this.controls.minDistance = 4;
      this.controls.maxDistance = 80;
      this.controls.maxPolarAngle = Math.PI / 2.15;
      this.controls.addEventListener("start", () => (this.anim = null));
      const el = this.renderer.domElement;
      el.addEventListener("pointermove", this.onPointerMove);
      el.addEventListener("pointerdown", this.onPointerDown);
      el.addEventListener("pointerup", this.onPointerUp);
    }

    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(host);
    this.resize();
    if (!opts.capture) this.loop();
  }

  /* ---------------- data ---------------- */

  setData(data: HqData): void {
    this.clearWorld();
    this.rooms = new Map(data.rooms.map((r) => [r.id, r]));
    this.levelOfDept = new Map(data.rooms.filter((r) => r.departmentId).map((r) => [r.departmentId!, r.level]));
    this.building = buildBuilding(data.rooms, data.departments);
    this.scene.add(this.building.root);
    const colorOf = new Map(data.departments.map((d) => [d.id, d.color]));
    const cafeteriaLevel = this.rooms.get("cafeteria")?.level ?? 1;
    for (const seat of placeEveryone(data.rooms, data.employees)) {
      const level = seat.kind === "queue" ? cafeteriaLevel : this.levelOfDept.get(seat.employee.departmentId) ?? 1;
      const c = buildCharacter(seat, colorOf.get(seat.employee.departmentId) ?? "#888888", level);
      this.characters.push(c);
      this.scene.add(c.root);
    }
    this.applyVisibility();
    this.building.setSelected(this.opts.mode === "explore" ? this.focus : null);
    this.renderOnce();
  }

  setShots(shots: Shot[]): void {
    this.shots = shots;
  }

  setBubbles(on: boolean): void {
    this.bubbles = on;
    this.applyVisibility();
  }

  /** Explore mode: glide to a room (PDF « plongée »), or back to the overview with null. */
  focusRoom(id: string | null): void {
    this.focus = id;
    const room = id ? this.rooms.get(id) : null;
    this.maxLevel = room ? room.level : 3;
    this.building?.setSelected(id);
    this.applyVisibility();
    const to = this.fitAspect(room ? roomPose(roomBox(room)) : OVERVIEW);
    const from: CameraPose = {
      pos: this.camera.position.toArray() as CameraPose["pos"],
      target: (this.controls ? this.controls.target.toArray() : OVERVIEW.target) as CameraPose["target"],
      fov: this.camera.fov,
    };
    this.anim = { from, to, t: 0 };
  }

  /**
   * Shift the rendered image horizontally (fraction of the width, >0 = building moves right) without
   * moving the camera — used to leave room for the intro headline on wide screens.
   */
  setFrameShift(fraction: number): void {
    this.frameShift = fraction;
    this.applyViewOffset();
  }
  private frameShift = 0;
  private applyViewOffset(): void {
    const w = this.host.offsetWidth || 1;
    const h = this.host.offsetHeight || 1;
    const shift = w / h > 1.2 ? this.frameShift : 0;
    if (shift) this.camera.setViewOffset(w, h, -shift * w, 0, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }

  /** Live reel preview: drive the time; the render loop draws the frame. */
  setTime(t: number): void {
    this.manualTime = t;
  }

  /** Reel / export: set the scene time explicitly and render that exact frame. */
  seek(t: number): void {
    this.manualTime = t;
    this.applyReelCamera(t);
    this.tick(t);
    this.renderOnce();
  }

  /* ---------------- internals ---------------- */

  private applyVisibility(): void {
    const reelShot = this.opts.mode === "reel" ? this.shots[shotAt(this.shots, this.manualTime ?? 0)] : undefined;
    const focusId = this.opts.mode === "reel" ? reelShot?.roomId ?? null : this.focus;
    const room = focusId ? this.rooms.get(focusId) : undefined;
    const maxLevel = room ? room.level : this.opts.mode === "reel" ? 3 : this.maxLevel;
    this.building?.levels.forEach((g, level) => (g.visible = level <= maxLevel));
    const badgeDept = room?.departmentId ?? null;
    const screenShot = reelShot?.move === "screen"; // the screen is the subject: no badge over it
    for (const c of this.characters) {
      c.root.visible = c.level <= maxLevel;
      c.setBadge(!screenShot && !!badgeDept && badgeDept === c.employee.departmentId);
      const bubbles = this.opts.mode === "explore" && this.bubbles && (!this.focus || badgeDept === c.employee.departmentId);
      c.setBubble(bubbles);
    }
  }

  private lastReelShot = -2;
  private applyReelCamera(t: number): void {
    if (this.opts.mode !== "reel") return;
    const i = shotAt(this.shots, t);
    if (i !== this.lastReelShot) {
      this.lastReelShot = i;
      this.applyVisibility();
    }
    const p = cameraAt(this.shots, this.rooms, t);
    this.camera.position.set(...p.pos);
    this.target.set(...p.target);
    this.camera.lookAt(this.target);
    if (Math.abs(this.camera.fov - p.fov) > 0.01) {
      this.camera.fov = p.fov;
      this.camera.updateProjectionMatrix();
    }
  }

  private tick(t: number): void {
    this.building?.updaters.forEach((u) => u(t));
    for (const c of this.characters) if (c.root.visible) c.update(t);
  }

  private loop = (): void => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const dt = Math.min(0.1, this.clock.getDelta());
    const t = this.manualTime ?? this.clock.elapsedTime;
    if (this.anim && this.controls) {
      const a = this.anim;
      a.t = Math.min(1, a.t + dt / 1.1);
      const k = a.t < 0.5 ? 4 * a.t ** 3 : 1 - (-2 * a.t + 2) ** 3 / 2;
      const p = lerpPose(a.from, a.to, k);
      this.camera.position.set(...p.pos);
      this.controls.target.set(...p.target);
      this.camera.fov = p.fov;
      this.camera.updateProjectionMatrix();
      if (a.t >= 1) this.anim = null;
    }
    this.controls?.update();
    this.applyReelCamera(t);
    this.tick(t);
    this.renderer.render(this.scene, this.camera);
  };

  private renderOnce(): void {
    this.renderer.render(this.scene, this.camera);
  }

  private resize(): void {
    const w = this.host.offsetWidth || 1;
    const h = this.host.offsetHeight || 1;
    this.renderer.setSize(w, h, true);
    this.camera.aspect = w / h;
    this.applyViewOffset();
    if (this.opts.mode === "explore" && !this.focus && !this.anim) {
      const p = this.fitAspect(OVERVIEW);
      this.camera.position.set(...p.pos);
      this.controls?.target.set(...p.target);
    }
    this.renderOnce();
  }

  /** Portrait screens see less width: pull the camera back so the building still fits. */
  private fitAspect(p: CameraPose): CameraPose {
    const aspect = this.camera.aspect;
    const k = aspect >= 1.2 ? 1 : Math.min(2.7, 1.4 / aspect);
    if (k === 1) return p;
    return { ...p, pos: [0, 1, 2].map((i) => p.target[i] + (p.pos[i] - p.target[i]) * k) as CameraPose["pos"] };
  }

  private pick(e: PointerEvent): THREE.Intersection | undefined {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.camera);
    const targets: THREE.Object3D[] = [];
    for (const c of this.characters) if (c.root.visible) targets.push(...c.hit);
    this.building?.floors.forEach((f) => f.parent?.visible && targets.push(f));
    return this.raycaster.intersectObjects(targets, false)[0];
  }

  private onPointerMove = (e: PointerEvent): void => {
    const hit = this.pick(e);
    const id = hit?.object.userData["employeeId"] as number | undefined;
    const next = id ? this.characters.find((c) => c.employee.id === id) ?? null : null;
    if (next !== this.hovered) {
      this.hovered?.setHover(false);
      next?.setHover(true);
      this.hovered = next;
      this.opts.onHoverEmployee?.(next?.employee.id ?? null);
    }
    this.renderer.domElement.style.cursor = id || hit?.object.userData["roomId"] ? "pointer" : "";
  };

  private onPointerDown = (e: PointerEvent): void => {
    this.down = { x: e.clientX, y: e.clientY };
  };

  private onPointerUp = (e: PointerEvent): void => {
    if (Math.hypot(e.clientX - this.down.x, e.clientY - this.down.y) > 5) return; // it was a drag
    const hit = this.pick(e);
    const roomId = hit?.object.userData["roomId"] as string | undefined;
    const empId = hit?.object.userData["employeeId"] as number | undefined;
    if (roomId) this.opts.onSelectRoom?.(roomId);
    else if (empId) {
      const emp = this.characters.find((c) => c.employee.id === empId)?.employee;
      const room = [...this.rooms.values()].find((r) => r.departmentId === emp?.departmentId);
      if (room) this.opts.onSelectRoom?.(room.id);
    }
  };

  private clearWorld(): void {
    this.characters.forEach((c) => {
      this.scene.remove(c.root);
      c.dispose();
    });
    this.characters = [];
    if (this.building) {
      this.scene.remove(this.building.root);
      this.building.dispose();
      this.building = null;
    }
  }

  dispose(): void {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.resizeObs.disconnect();
    this.controls?.dispose();
    this.clearWorld();
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}
