import { Component, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Api, ApiError, Session } from "../../core/api";
import type { Department } from "../../core/domain";
import { ModalComponent, Toasts } from "../../shared/ui";

@Component({
  selector: "dd-departments",
  imports: [FormsModule, ModalComponent],
  template: `
    <h1>Départements</h1>
    <p class="mut">Chaque département a une couleur signature : sol de la salle, badge et liseré des personnages.</p>
    <div class="dept-grid">
      @for (d of list(); track d.id) {
        <article class="dept-card" [style.border-top-color]="d.color">
          <header><span class="sw" [style.background]="d.color"></span><h2>{{ d.name }}</h2><span class="pill" [style.background]="d.color">{{ d.target }}</span></header>
          <p class="mut">{{ d.description }}</p>
          @if (session.isEditor()) { <button class="btn ghost sm" (click)="open(d)">Modifier</button> }
        </article>
      }
    </div>
    @if (editing(); as id) {
      <dd-modal [title]="'Modifier ' + form.name" (closed)="editing.set(null)">
        <form class="form-grid" (ngSubmit)="save(id)">
          <div class="field" [class.has-error]="errors()['name']"><label for="dn">Nom</label><input id="dn" name="name" [(ngModel)]="form.name" /><small class="err">{{ errors()['name'] }}</small></div>
          <div class="field"><label for="dc">Couleur signature</label><div class="row"><input id="dc" type="color" name="color" [(ngModel)]="form.color" /><code>{{ form.color }}</code></div></div>
          <div class="field" [class.has-error]="errors()['target']"><label for="dt">Objectif d'effectif</label><input id="dt" type="number" name="target" min="0" max="500" [(ngModel)]="form.target" /><small class="err">{{ errors()['target'] }}</small></div>
          <div class="field" [class.has-error]="errors()['description']"><label for="dd">Description</label><input id="dd" name="description" [(ngModel)]="form.description" /><small class="err">{{ errors()['description'] }}</small></div>
          <div class="row end span2"><button type="button" class="btn ghost" (click)="editing.set(null)">Annuler</button><button class="btn">Enregistrer</button></div>
        </form>
      </dd-modal>
    }`,
})
export default class DepartmentsComponent {
  private api = inject(Api);
  private toasts = inject(Toasts);
  session = inject(Session);
  list = signal<Department[]>([]);
  editing = signal<string | null>(null);
  errors = signal<Record<string, string>>({});
  form = { name: "", color: "#000000", target: 0, description: "" };

  constructor() { void this.load(); }
  private async load() { this.list.set(await this.api.get<Department[]>("/api/departments")); }

  open(d: Department) {
    this.errors.set({});
    this.form = { name: d.name, color: d.color, target: d.target, description: d.description };
    this.editing.set(d.id);
  }

  async save(id: string) {
    try {
      await this.api.put(`/api/departments/${id}`, { ...this.form, target: Number(this.form.target) });
      this.toasts.ok("Département mis à jour");
      this.editing.set(null);
      await this.load();
    } catch (e) {
      if (e instanceof ApiError) this.errors.set(e.fields());
      this.toasts.error(e);
    }
  }
}
