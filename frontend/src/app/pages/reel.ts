import { Component, ElementRef, NgZone, OnDestroy, computed, effect, inject, signal, viewChild } from "@angular/core";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { Api } from "../core/api";
import type { Episode, HqData } from "../core/domain";
import { SceneEngine } from "../scene/engine";
import { accentWords, duration, norm, parseAccent, shotAt, subtitleAt } from "../scene/timeline";

declare global {
  interface Window {
    __reel?: { duration: number; ready: boolean; seek: (t: number) => Promise<void> };
  }
}

/**
 * 9:16 reel player (1080×1920). `?capture=1` renders at exact size without controls and exposes
 * window.__reel.seek(t) for scripts/render-reel.mjs (frame-by-frame MP4 export).
 */
@Component({
  selector: "dd-reel",
  imports: [RouterLink],
  host: { "(window:resize)": "fit()" },
  template: `
    @if (error()) {
      <div class="center-page"><p class="err">{{ error() }}</p><a routerLink="/admin/episodes">Back to episodes</a></div>
    } @else if (episode(); as ep) {
      @if (!ep.shots?.length) {
        <div class="center-page">
          <p>Episode {{ ep.number }} doesn't have a shot-by-shot script yet.</p>
          <a class="btn" [routerLink]="['/admin/episodes', ep.id]">Write or generate the script</a>
        </div>
      } @else {
        <div [class]="capture ? 'reel-capture' : 'reel-page'">
          <div class="reel-frame" data-testid="reel-frame" [style.transform]="capture ? null : 'scale(' + scale() + ')'">
            <div class="reel-canvas" #host></div>
            <div class="reel-brand"><span class="dev">Dev</span><span class="dhia">Dhia</span></div>
            @if (shot(); as s) {
              <div class="reel-onscreen" [attr.data-shot]="shotIndex()">
                @for (tk of tokens(); track $index) { <span [class.acc]="tk.accent">{{ tk.text }}</span> }
              </div>
            }
            @if (subtitle(); as sub) {
              <div class="reel-sub">
                @for (w of sub.words; track $index) { <span [class.acc]="isAccent(w)">{{ w }} </span> }
              </div>
            }
          </div>
          @if (!capture) {
            <div class="reel-controls">
              <a [routerLink]="['/admin/episodes', ep.id]" class="btn ghost sm">← Episode {{ ep.number }}</a>
              <button class="btn sm" (click)="playing.set(!playing())">{{ playing() ? 'Pause' : 'Play' }}</button>
              <input type="range" min="0" [max]="total()" step="0.01" [value]="t()" aria-label="Position" (input)="scrub($any($event.target).valueAsNumber)" />
              <span class="mono">{{ t().toFixed(1) }} / {{ total().toFixed(0) }} s · shot {{ shotIndex() + 1 }}/{{ ep.shots!.length }}</span>
            </div>
          }
        </div>
      }
    } @else {
      <div class="center-page"><div class="spinner"><span></span>Loading the reel…</div></div>
    }`,
})
export default class ReelComponent implements OnDestroy {
  private api = inject(Api);
  private zone = inject(NgZone);
  private route = inject(ActivatedRoute);
  capture = this.route.snapshot.queryParamMap.get("capture") === "1";
  private host = viewChild<ElementRef<HTMLElement>>("host");
  private engine: SceneEngine | null = null;
  private raf = 0;

  hq = signal<HqData | null>(null);
  episode = signal<Episode | null>(null);
  error = signal<string | null>(null);
  t = signal(0);
  playing = signal(!this.capture);
  scale = signal(1);

  shots = computed(() => this.episode()?.shots ?? []);
  total = computed(() => duration(this.shots()));
  shotIndex = computed(() => shotAt(this.shots(), this.t()));
  shot = computed(() => this.shots()[this.shotIndex()] ?? null);
  tokens = computed(() => parseAccent(this.shot()?.onScreen ?? ""));
  subtitle = computed(() => subtitleAt(this.shots(), this.t()));
  private accents = computed(() => (this.shot() ? accentWords(this.shot()!) : new Set<string>()));

  constructor() {
    const id = Number(this.route.snapshot.paramMap.get("id"));
    Promise.all([this.api.get<HqData>("/api/public/hq"), this.api.get<Episode>(`/api/episodes/${id}`)])
      .then(([h, e]) => { this.hq.set(h); this.episode.set(e); })
      .catch((e) => this.error.set(e.message));
    this.fit();

    effect(() => {
      const el = this.host()?.nativeElement;
      const hq = this.hq();
      if (!el || !hq || this.engine) return;
      this.zone.runOutsideAngular(() => {
        this.engine = new SceneEngine(el, { mode: "reel", capture: this.capture });
        this.engine.setShots(this.shots());
        this.engine.setData(hq);
        this.engine.seek(0);
      });
      if (this.capture) this.exposeCaptureApi();
      else this.play();
    });
  }

  isAccent(w: string) {
    return this.accents().has(norm(w)) || /\d/.test(w);
  }

  fit() {
    if (!this.capture) this.scale.set(Math.min((window.innerHeight - 80) / 1920, (window.innerWidth - 32) / 1080));
  }

  scrub(v: number) {
    this.t.set(v);
    this.engine?.setTime(v);
  }

  /** Live playback; the reel loops back to the opening shot (PDF: fin = plan d'ouverture). */
  private play() {
    let last = performance.now();
    const step = (now: number) => {
      this.raf = requestAnimationFrame(step);
      if (!this.playing()) { last = now; return; }
      let next = this.t() + (now - last) / 1000;
      last = now;
      if (next >= this.total()) next = 0;
      this.t.set(next);
      this.engine?.setTime(next);
    };
    this.raf = requestAnimationFrame(step);
  }

  private exposeCaptureApi() {
    window.__reel = {
      duration: this.total(),
      ready: false,
      seek: (time: number) => new Promise<void>((resolve) => {
        this.t.set(time);
        this.engine?.seek(time);
        // let Angular paint the overlays, then resolve
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
      }),
    };
    setTimeout(() => { if (window.__reel) window.__reel.ready = true; }, 1500); // fonts + textures
  }

  ngOnDestroy() {
    cancelAnimationFrame(this.raf);
    this.engine?.dispose();
    delete window.__reel;
  }
}
