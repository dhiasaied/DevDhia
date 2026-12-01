import { Component, computed, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { Api, ApiError, Session } from "../../core/api";
import { qualityChecks } from "../../core/checklist";
import {
  CAMERA_MOVES, EPISODE_FORMATS, EPISODE_STATUS_LABELS, EPISODE_STATUSES, FORMAT_LABELS, MOVE_LABELS,
  type Episode, type Room, type Shot,
} from "../../core/domain";
import { Confirm, Toasts } from "../../shared/ui";

type AiTask = "script" | "caption" | "hooks";
interface AiProposal { id: number; task: AiTask; model: string; usage: { input: number; output: number }; data: any }
interface EpisodeForm { title: string; hook: string; format: string; content: string; status: string; publishDate: string | null; caption: string; cta: string }

@Component({
  selector: "dd-episode-editor",
  imports: [FormsModule, RouterLink],
  template: `
    @if (ep(); as e) {
      <div class="page-head">
        <h1><a routerLink="/admin/episodes" class="mut">Épisodes</a> / #{{ e.number }} {{ e.title }}</h1>
        @if (shots().length) { <a class="btn" [routerLink]="['/reel', e.id]">▶ Prévisualiser le reel</a> }
      </div>
      <div class="grid2 wide-left">
        <section class="card">
          <h2>Fiche de l'épisode</h2>
          <form class="form-grid" (ngSubmit)="saveEpisode()">
            <div class="field" [class.has-error]="errors()['title']"><label for="et">Titre</label><input id="et" name="title" [disabled]="!editable()" [(ngModel)]="form.title" /><small class="err">{{ errors()['title'] }}</small></div>
            <div class="field" [class.has-error]="errors()['hook']"><label for="eh">Hook (lisible en &lt; 1 s)</label><input id="eh" name="hook" [disabled]="!editable()" [(ngModel)]="form.hook" /><small class="err">{{ errors()['hook'] }}</small></div>
            <div class="field"><label for="ef">Format</label><select id="ef" name="format" [disabled]="!editable()" [(ngModel)]="form.format">@for (f of formats; track f) { <option [value]="f">{{ formatLabels[f] }}</option> }</select></div>
            <div class="field"><label for="es">Statut</label><select id="es" name="status" [disabled]="!editable()" [(ngModel)]="form.status">@for (s of statuses; track s) { <option [value]="s">{{ statusLabels[s] }}</option> }</select></div>
            <div class="field"><label for="ed">Date de publication</label><input id="ed" type="date" name="publishDate" [disabled]="!editable()" [(ngModel)]="form.publishDate" /></div>
            <div class="field"><label for="ec">CTA (mot-clé)</label><input id="ec" name="cta" placeholder="Commente DEVDHIA" [disabled]="!editable()" [ngModel]="form.cta" (ngModelChange)="form.cta = $event; cta.set($event)" /></div>
            <div class="field span2"><label for="eo">Contenu</label><textarea id="eo" name="content" rows="2" [disabled]="!editable()" [(ngModel)]="form.content"></textarea></div>
            <div class="field span2"><label for="ecap">Légende Instagram</label><textarea id="ecap" name="caption" rows="7" [disabled]="!editable()" [(ngModel)]="form.caption"></textarea></div>
            @if (editable()) { <div class="row end span2"><button class="btn" [disabled]="saving()">Enregistrer la fiche</button></div> }
          </form>
        </section>

        <section class="card">
          <h2>Checklist qualité</h2>
          <ul class="checks">
            @for (c of checks(); track c.id) { <li [class.ok]="c.ok" [class.ko]="!c.ok"><span aria-hidden="true">{{ c.ok ? '✔' : '✕' }}</span>{{ c.label }}</li> }
          </ul>
          <p class="mut small">À vérifier à l'œil : sous-titres hors des zones UI d'Instagram, aucune marque ni décor copié d'un jeu existant.</p>

          @if (editable()) {
            <div class="ai-panel">
              <h2>Studio IA</h2>
              @if (aiStatus(); as s) {
                @if (!s.configured) {
                  <p class="warn-box">IA non configurée. Un administrateur peut ajouter une clé API Anthropic dans <a routerLink="/admin/parametres">Paramètres IA</a>.</p>
                } @else {
                  <p class="mut small">Modèle : {{ s.model }} · les propositions ne sont appliquées qu'après validation.</p>
                  <div class="row">
                    <label class="radio"><input type="radio" name="variant" value="A" [(ngModel)]="variant" /> A · vraie boîte</label>
                    <label class="radio"><input type="radio" name="variant" value="B" [(ngModel)]="variant" /> B · agents IA</label>
                  </div>
                  <label class="sr-only" for="ai-i">Consignes</label>
                  <textarea id="ai-i" rows="2" maxlength="500" placeholder="Consignes (facultatif) : ton, durée, salle à mettre en avant…" [(ngModel)]="instructions"></textarea>
                  <div class="row wrap">
                    <button class="btn sm" [disabled]="!!busy()" (click)="run('script')">{{ busy() === 'script' ? 'Écriture…' : 'Générer le script' }}</button>
                    <button class="btn ghost sm" [disabled]="!!busy()" (click)="run('caption')">{{ busy() === 'caption' ? '…' : 'Légende + hashtags' }}</button>
                    <button class="btn ghost sm" [disabled]="!!busy()" (click)="run('hooks')">{{ busy() === 'hooks' ? '…' : '6 hooks' }}</button>
                  </div>
                }
              }
              @if (proposal(); as p) {
                <div class="proposal" aria-live="polite">
                  <div class="mut small">Proposition · {{ p.model }} · {{ p.usage.input + p.usage.output }} tokens</div>
                  @switch (p.task) {
                    @case ('script') {
                      <ol class="prop-shots">@for (s of p.data.shots; track $index) { <li><span class="mono">{{ s.start }}–{{ s.end }}s</span> <b>{{ s.onScreen }}</b> — {{ s.voice }}</li> }</ol>
                      <button class="btn sm" (click)="applyScript(p.data.shots)">Utiliser ce script</button>
                    }
                    @case ('caption') {
                      <pre class="caption-preview">{{ p.data.caption }}
{{ hashtags(p.data.hashtags) }}</pre>
                      <button class="btn sm" (click)="form.caption = p.data.caption + '\n' + hashtags(p.data.hashtags); proposal.set(null)">Utiliser cette légende</button>
                    }
                    @case ('hooks') {
                      <ul class="hook-list">@for (h of p.data.hooks; track h.hook) { <li><b>« {{ h.hook }} »</b><span class="mut small">{{ h.why }}</span><button class="btn ghost sm" (click)="form.hook = h.hook">Utiliser</button></li> }</ul>
                    }
                  }
                  <button class="btn ghost sm" (click)="proposal.set(null)">Ignorer</button>
                </div>
              }
            </div>
          }
        </section>
      </div>

      <section class="card">
        <div class="page-head">
          <h2>Script plan par plan <span class="mut">· {{ shots().length }} plans · {{ total() }} s</span></h2>
          @if (editable()) {
            <div class="row"><button class="btn ghost sm" (click)="addShot()">+ Plan</button><button class="btn sm" [disabled]="!dirty()" (click)="saveShots()">Enregistrer le script</button></div>
          }
        </div>
        @if (!shots().length) { <p class="mut">Aucun plan. Ajoutez-en ou générez un script avec l'IA.</p> }
        @else {
          <div class="table-scroll">
            <table class="table shots">
              <thead><tr><th>Début</th><th>Fin</th><th>Salle</th><th>Mouvement</th><th>Image</th><th>Voix off</th><th>Texte à l'écran</th>@if (editable()) { <th><span class="sr-only">Retirer</span></th> }</tr></thead>
              <tbody>
                @for (s of shots(); track $index; let i = $index) {
                  <tr>
                    <td><input type="number" step="0.5" min="0" [attr.aria-label]="'Début plan ' + (i + 1)" [class.bad]="shotErr(i, 'start')" [title]="shotErr(i, 'start') ?? ''" [disabled]="!editable()" [ngModel]="s.start" (ngModelChange)="upd(i, { start: +$event })" /></td>
                    <td><input type="number" step="0.5" min="0" [attr.aria-label]="'Fin plan ' + (i + 1)" [class.bad]="shotErr(i, 'end')" [title]="shotErr(i, 'end') ?? ''" [disabled]="!editable()" [ngModel]="s.end" (ngModelChange)="upd(i, { end: +$event })" /></td>
                    <td><select [attr.aria-label]="'Salle plan ' + (i + 1)" [class.bad]="shotErr(i, 'roomId')" [disabled]="!editable()" [ngModel]="s.roomId" (ngModelChange)="upd(i, { roomId: $event })">
                      <option value="overview">Vue d'ensemble</option>@for (r of rooms(); track r.id) { <option [value]="r.id">{{ r.name }}</option> }</select></td>
                    <td><select [attr.aria-label]="'Mouvement plan ' + (i + 1)" [disabled]="!editable()" [ngModel]="s.move" (ngModelChange)="upd(i, { move: $event })">@for (m of moves; track m) { <option [value]="m">{{ moveLabels[m] }}</option> }</select></td>
                    <td><textarea rows="2" [attr.aria-label]="'Image plan ' + (i + 1)" [disabled]="!editable()" [ngModel]="s.image" (ngModelChange)="upd(i, { image: $event })"></textarea></td>
                    <td><textarea rows="2" [attr.aria-label]="'Voix off plan ' + (i + 1)" [disabled]="!editable()" [ngModel]="s.voice" (ngModelChange)="upd(i, { voice: $event })"></textarea></td>
                    <td><input [attr.aria-label]="'Texte plan ' + (i + 1)" [disabled]="!editable()" [ngModel]="s.onScreen" (ngModelChange)="upd(i, { onScreen: $event })" /></td>
                    @if (editable()) { <td><button class="icon-btn" [attr.aria-label]="'Retirer le plan ' + (i + 1)" (click)="removeShot(i)">✕</button></td> }
                  </tr>
                }
              </tbody>
            </table>
          </div>
        }
        <p class="mut small">Texte à l'écran : entourez le mot-clé de **doubles astérisques** pour l'accent orange. Export vidéo : <code>npm run render:reel -- --episode {{ e.id }}</code></p>
      </section>
    } @else { <div class="spinner"><span></span>Chargement…</div> }`,
})
export default class EpisodeEditorComponent {
  private api = inject(Api);
  private toasts = inject(Toasts);
  private confirm = inject(Confirm);
  private session = inject(Session);
  private id = Number(inject(ActivatedRoute).snapshot.paramMap.get("id"));
  editable = computed(() => this.session.isEditor());
  ep = signal<Episode | null>(null);
  rooms = signal<Room[]>([]);
  shots = signal<Shot[]>([]);
  cta = signal("");
  dirty = signal(false);
  saving = signal(false);
  errors = signal<Record<string, string>>({});
  shotErrors = signal<Record<string, string>>({});
  aiStatus = signal<{ configured: boolean; model: string } | null>(null);
  busy = signal<AiTask | null>(null);
  proposal = signal<AiProposal | null>(null);
  variant: "A" | "B" = "A";
  instructions = "";
  form: EpisodeForm = { title: "", hook: "", format: "screen", content: "", status: "idea", publishDate: null, caption: "", cta: "" };
  formats = EPISODE_FORMATS;
  formatLabels = FORMAT_LABELS;
  statuses = EPISODE_STATUSES;
  statusLabels = EPISODE_STATUS_LABELS;
  moves = CAMERA_MOVES;
  moveLabels = MOVE_LABELS;
  checks = computed(() => qualityChecks(this.shots(), this.cta()));
  total = computed(() => (this.shots().length ? this.shots()[this.shots().length - 1].end : 0).toFixed(0));

  constructor() {
    this.api.get<Episode>(`/api/episodes/${this.id}`).then((e) => this.setEpisode(e));
    this.api.get<Room[]>("/api/rooms").then((r) => this.rooms.set(r));
    if (this.session.isEditor()) this.api.get<{ configured: boolean; model: string }>("/api/ai/status").then((s) => this.aiStatus.set(s));
  }

  private setEpisode(e: Episode) {
    this.ep.set(e);
    this.form = { title: e.title, hook: e.hook, format: e.format, content: e.content, status: e.status, publishDate: e.publishDate, caption: e.caption, cta: e.cta };
    this.cta.set(e.cta);
    this.shots.set(e.shots ?? []);
    this.dirty.set(false);
  }

  shotErr(i: number, k: string) { return this.shotErrors()[`shots.${i}.${k}`]; }
  hashtags(tags: string[]) { return tags.map((h) => `#${h}`).join(" "); }

  upd(i: number, p: Partial<Shot>) {
    this.shots.update((s) => s.map((x, k) => (k === i ? { ...x, ...p } : x)));
    this.dirty.set(true);
  }
  addShot() {
    const last = this.shots().at(-1);
    const start = last ? last.end : 0;
    this.shots.update((s) => [...s, { start, end: start + 4, roomId: "overview", move: "dolly", image: "", voice: "", onScreen: "" }]);
    this.dirty.set(true);
  }
  removeShot(i: number) {
    this.shots.update((s) => s.filter((_, k) => k !== i));
    this.dirty.set(true);
  }

  async saveEpisode() {
    this.saving.set(true);
    this.errors.set({});
    try {
      await this.api.put(`/api/episodes/${this.id}`, { ...this.form, publishDate: this.form.publishDate || null });
      this.toasts.ok("Épisode enregistré");
    } catch (e) {
      if (e instanceof ApiError) this.errors.set(e.fields());
      this.toasts.error(e);
    } finally {
      this.saving.set(false);
    }
  }

  async saveShots() {
    this.shotErrors.set({});
    try {
      const updated = await this.api.put<Episode>(`/api/episodes/${this.id}/shots`, { shots: this.shots().map(({ id: _id, ...s }) => s) });
      this.shots.set(updated.shots ?? []);
      this.dirty.set(false);
      this.toasts.ok("Script enregistré");
    } catch (e) {
      if (e instanceof ApiError) this.shotErrors.set(e.fields());
      this.toasts.error(e);
    }
  }

  async run(task: AiTask) {
    this.busy.set(task);
    try {
      this.proposal.set(await this.api.post<AiProposal>("/api/ai/generate", { task, episodeId: this.id, variant: this.variant, instructions: this.instructions }));
    } catch (e) {
      this.toasts.error(e);
    } finally {
      this.busy.set(null);
    }
  }

  async applyScript(shots: Shot[]) {
    if (this.shots().length && !(await this.confirm.ask(`Remplacer les ${this.shots().length} plans actuels par les ${shots.length} plans proposés ? (pensez à enregistrer ensuite)`))) return;
    this.shots.set(shots);
    this.dirty.set(true);
    this.proposal.set(null);
  }
}
