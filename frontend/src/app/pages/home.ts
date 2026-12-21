import { Component, ElementRef, NgZone, OnDestroy, computed, effect, inject, signal, viewChild } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Api, Session } from "../core/api";
import { STATUS_COLORS, STATUS_LABELS, fullName, type HqData } from "../core/domain";
import { SceneEngine } from "../scene/engine";
import { LogoComponent } from "../shared/ui";

@Component({
  selector: "dd-home",
  imports: [RouterLink, LogoComponent],
  host: { "(document:keydown.escape)": "select(null)" },
  template: `
    <main class="hq" id="main">
      <div class="hq-canvas" #host></div>

      @if (error()) {
        <div class="center-page overlay"><p class="err">The building could not be loaded: {{ error() }}</p></div>
      } @else if (!data()) {
        <div class="center-page overlay"><div class="spinner"><span></span>Opening DevDhia…</div></div>
      }

      <header class="hq-top">
        <a routerLink="/" class="brand-link" aria-label="DevDhia home"><dd-logo /></a>
        @if (data(); as d) {
          <div class="hq-stats">
            <span><b>{{ d.employees.length }}</b> people</span>
            <span><b>{{ d.departments.length }}</b> departments</span>
            <span><b>3</b> floors</span>
          </div>
        }
        <nav class="hq-nav" aria-label="Main">
          <a class="btn ghost sm hide-sm" routerLink="/services">Services</a>
          <a class="btn ghost sm hide-sm" routerLink="/work">Work</a>
          <a class="btn ghost sm hide-sm" routerLink="/contact">Contact</a>
          <button class="btn ghost sm hide-sm" (click)="toggleBubbles()" [attr.aria-pressed]="bubbles()">{{ bubbles() ? 'Hide' : 'Show' }} speech bubbles</button>
          <button class="btn ghost sm hide-sm" (click)="select(null)" [disabled]="!focus()">Overview</button>
          <a class="btn ghost sm" routerLink="/project">Start a project</a>
          <a class="btn sm" [routerLink]="session.user() ? '/admin' : '/login'">{{ session.user() ? 'Back-office' : 'Sign in' }}</a>
        </nav>
      </header>

      @if (intro() && data()) {
        <section class="intro" aria-labelledby="intro-title">
          <p class="kicker">Software studio · Web · Mobile · Desktop · Games</p>
          <h1 id="intro-title"><span>Fifty builders.</span> <span>One building.</span> <span>Press <em>start</em>.</span></h1>
          <p class="lead">It's <b>DevDhia</b>: 50 people, 11 departments, one building. Step inside, click a room and watch us build.</p>
          <div class="row">
            <button class="btn lg" (click)="intro.set(false)">Explore the building</button>
            <a class="btn ghost lg" routerLink="/project">Start a project</a>
          </div>
        </section>
      }

      @if (data(); as d) {
        <aside class="team-panel" [class.hidden-intro]="intro()" [class.closed]="!panelOpen()" aria-label="Team">
          <button class="team-toggle" (click)="panelOpen.set(!panelOpen())" [attr.aria-expanded]="panelOpen()">Team {{ panelOpen() ? '▾' : '▸' }}</button>
          @if (panelOpen()) {
            <ul>
              @for (dept of d.departments; track dept.id) {
                <li>
                  <button [class.active]="focus() === roomOfDept().get(dept.id)" (click)="select(roomOfDept().get(dept.id) ?? null)">
                    <span class="sw" [style.background]="dept.color"></span>
                    <span class="name">{{ dept.name }}</span>
                    <span class="count">{{ online(dept.id) }}/{{ members(dept.id).length }}</span>
                  </button>
                </li>
              }
            </ul>
          }
        </aside>
      }

      @if (room(); as r) {
        <section class="room-card" [attr.aria-label]="r.name">
          <header>
            <span class="sw" [style.background]="r.color"></span>
            <div><h2>{{ r.name }}</h2><p>Floor {{ r.level }} · {{ r.description }}</p></div>
            <button class="icon-btn" (click)="select(null)" aria-label="Close">✕</button>
          </header>
          @if (r.metrics.length) {
            <dl class="metrics">
              @for (m of r.metrics; track m.label) { <div><dt>{{ m.label }}</dt><dd>{{ m.value }}</dd></div> }
            </dl>
          }
          @if (r.departmentId) {
            <ul class="people">
              @for (p of members(r.departmentId); track p.id) {
                <li>
                  <span class="dot" [style.background]="statusColors[p.status]" [title]="statusLabels[p.status]"></span>
                  <b>{{ full(p) }}</b> <span class="mut">· {{ p.role }}</span>
                  @if (p.statusText) { <span class="status-text">{{ p.statusText }}</span> }
                </li>
              }
            </ul>
          }
        </section>
      }

      @if (alert(); as a) {
        <div class="retro-alert" role="alert">
          <div class="bar"><span>{{ a.title }}</span><button (click)="alertIndex.set(null)" aria-label="Close">✕</button></div>
          <div class="body"><span class="warn" aria-hidden="true">⚠</span><p><b>{{ a.title }}</b> {{ a.body }}</p></div>
          <div class="foot"><button (click)="alertIndex.set(null)">OK</button></div>
        </div>
      }
      @if (!intro()) { <p class="hq-hint">Drag to rotate · scroll to zoom · click a room · Esc to go back</p> }
    </main>`,
})
export default class HomeComponent implements OnDestroy {
  private api = inject(Api);
  private zone = inject(NgZone);
  session = inject(Session);
  private host = viewChild.required<ElementRef<HTMLElement>>("host");
  private engine: SceneEngine | null = null;
  private timers: ReturnType<typeof setTimeout>[] = [];
  private alertsStarted = false;

  data = signal<HqData | null>(null);
  error = signal<string | null>(null);
  focus = signal<string | null>(null);
  bubbles = signal(true);
  intro = signal(true);
  panelOpen = signal(typeof window === "undefined" || window.innerWidth > 760);
  alertIndex = signal<number | null>(null);
  statusColors = STATUS_COLORS;
  full = fullName;
  statusLabels = STATUS_LABELS;

  roomOfDept = computed(() => new Map(this.data()?.rooms.filter((r) => r.departmentId).map((r) => [r.departmentId!, r.id]) ?? []));
  room = computed(() => this.data()?.rooms.find((r) => r.id === this.focus()) ?? null);
  alert = computed(() => {
    const i = this.alertIndex();
    return i === null ? null : this.data()?.alerts[i] ?? null;
  });

  constructor() {
    void this.session.load();
    // while the intro headline is shown, the building sits on the right; the alert gags start after it
    effect(() => {
      const intro = this.intro();
      this.engine?.setFrameShift(intro ? 0.2 : 0);
      if (!intro && this.data() && !this.alertsStarted) {
        this.alertsStarted = true;
        this.startAlerts(this.data()!.alerts.length);
      }
    });
    void this.load();
    const refresh = setInterval(() => void this.load(), 30_000); // the wall screens stay live
    this.timers.push(refresh as unknown as ReturnType<typeof setTimeout>);

    effect(() => {
      const d = this.data();
      if (!d) return;
      if (!this.engine) {
        this.zone.runOutsideAngular(() => {
          this.engine = new SceneEngine(this.host().nativeElement, {
            mode: "explore",
            onSelectRoom: (id) => this.zone.run(() => this.select(id)),
          });
        });
      }
      this.engine!.setData(d);
      this.engine!.focusRoom(this.focus());
      this.engine!.setFrameShift(this.intro() ? 0.2 : 0);
    });
  }

  private async load() {
    try {
      this.data.set(await this.api.get<HqData>("/api/public/hq"));
    } catch (e) {
      if (!this.data()) this.error.set((e as Error).message);
    }
  }

  members(deptId: string) {
    return this.data()?.employees.filter((e) => e.departmentId === deptId) ?? [];
  }
  online(deptId: string) {
    return this.members(deptId).filter((e) => e.status !== "off").length;
  }

  select(id: string | null) {
    this.intro.set(false);
    this.focus.set(id);
    this.engine?.focusRoom(id);
  }

  toggleBubbles() {
    this.bubbles.update((b) => !b);
    this.engine?.setBubbles(this.bubbles());
  }

  /** PDF §06: a retro notification gag every ~22 s, auto-dismissed. */
  private startAlerts(count: number) {
    if (!count) return;
    let n = -1;
    const show = () => {
      n = (n + 1) % count;
      this.alertIndex.set(n);
      this.timers.push(setTimeout(() => this.alertIndex() === n && this.alertIndex.set(null), 7000));
    };
    this.timers.push(setTimeout(show, 6000));
    this.timers.push(setInterval(show, 22_000) as unknown as ReturnType<typeof setTimeout>);
  }

  ngOnDestroy() {
    this.timers.forEach((t) => { clearTimeout(t); clearInterval(t); });
    this.engine?.dispose();
  }
}
