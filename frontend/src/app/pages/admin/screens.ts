import { Component, computed, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Api, Session } from "../../core/api";
import type { Metric, Room } from "../../core/domain";
import { Toasts } from "../../shared/ui";

/** PDF §05 « Ce que montre chaque écran (les preuves) »: editable, shown live in the 3D building. */
@Component({
  selector: "dd-screens",
  imports: [FormsModule],
  template: `
    <h1>Écrans des salles</h1>
    <p class="mut">Les chiffres affichés sur l'écran mural de chaque salle. Utilisez de vraies données : ce sont les « preuves » des reels.</p>
    @for (level of [3, 2, 1]; track level) {
      <h2 class="level-title">Niveau {{ level }}</h2>
      <div class="screen-grid">
        @for (r of byLevel(level); track r.id) {
          <article class="screen-card">
            <header><span class="sw" [style.background]="r.color"></span><h3>{{ r.name }}</h3></header>
            <table class="table compact">
              <thead><tr><th>Libellé</th><th>Valeur</th>@if (editable()) { <th><span class="sr-only">Retirer</span></th> }</tr></thead>
              <tbody>
                @for (m of metrics(r); track $index; let i = $index) {
                  <tr>
                    @if (editable()) {
                      <td><input [attr.aria-label]="'Libellé ' + (i + 1)" maxlength="60" [ngModel]="m.label" (ngModelChange)="update(r, i, { label: $event })" /></td>
                      <td><input [attr.aria-label]="'Valeur ' + (i + 1)" class="mono" maxlength="40" [ngModel]="m.value" (ngModelChange)="update(r, i, { value: $event })" /></td>
                      <td><button class="icon-btn" aria-label="Retirer la ligne" [disabled]="metrics(r).length <= 1" (click)="removeRow(r, i)">✕</button></td>
                    } @else {
                      <td>{{ m.label }}</td><td><b class="mono">{{ m.value }}</b></td>
                    }
                  </tr>
                }
              </tbody>
            </table>
            @if (editable()) {
              <div class="row">
                <button class="btn ghost sm" [disabled]="metrics(r).length >= 6" (click)="addRow(r)">+ Ligne</button>
                <button class="btn sm" [disabled]="!draft()[r.id] || saving() === r.id" (click)="save(r)">{{ saving() === r.id ? '…' : 'Enregistrer' }}</button>
              </div>
            }
          </article>
        }
      </div>
    }`,
})
export default class ScreensComponent {
  private api = inject(Api);
  private toasts = inject(Toasts);
  private session = inject(Session);
  editable = computed(() => this.session.isEditor());
  rooms = signal<Room[]>([]);
  draft = signal<Record<string, Metric[]>>({});
  saving = signal<string | null>(null);

  constructor() { this.api.get<Room[]>("/api/rooms").then((r) => this.rooms.set(r)); }
  byLevel(l: number) { return this.rooms().filter((r) => r.level === l); }
  metrics(r: Room) { return this.draft()[r.id] ?? r.metrics; }
  private setDraft(r: Room, m: Metric[]) { this.draft.update((d) => ({ ...d, [r.id]: m })); }
  update(r: Room, i: number, p: Partial<Metric>) { this.setDraft(r, this.metrics(r).map((m, k) => (k === i ? { ...m, ...p } : m))); }
  addRow(r: Room) { this.setDraft(r, [...this.metrics(r), { label: "Nouveau", value: "0" }]); }
  removeRow(r: Room, i: number) { this.setDraft(r, this.metrics(r).filter((_, k) => k !== i)); }

  async save(r: Room) {
    this.saving.set(r.id);
    try {
      const updated = await this.api.put<Room>(`/api/rooms/${r.id}/screen`, { metrics: this.metrics(r) });
      this.rooms.update((list) => list.map((x) => (x.id === r.id ? updated : x)));
      this.draft.update(({ [r.id]: _omit, ...rest }) => rest);
      this.toasts.ok(`Écran « ${r.name} » mis à jour`);
    } catch (e) {
      this.toasts.error(e);
    } finally {
      this.saving.set(null);
    }
  }
}
