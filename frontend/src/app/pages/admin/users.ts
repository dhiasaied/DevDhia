import { Component, inject, signal } from "@angular/core";
import { DatePipe } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { Api, ApiError, Session } from "../../core/api";
import { ROLE_LABELS, ROLES, type Role } from "../../core/domain";
import { ModalComponent, Toasts } from "../../shared/ui";

interface U { id: number; email: string; name: string; role: Role; disabled: boolean; locked: boolean; lastLoginAt: string | null }

@Component({
  selector: "dd-users",
  imports: [FormsModule, ModalComponent, DatePipe],
  template: `
    <div class="page-head"><h1>Utilisateurs</h1><button class="btn" (click)="open(null)">+ Inviter</button></div>
    <ul class="role-help">
      <li><b>Administrateur</b> : tout, y compris utilisateurs, paramètres IA et journal d'audit</li>
      <li><b>Éditeur</b> : équipe, écrans, épisodes, demandes de projet et studio IA</li>
      <li><b>Lecteur</b> : lecture seule du back-office</li>
    </ul>
    <table class="table">
      <thead><tr><th>Nom</th><th>Email</th><th>Rôle</th><th>État</th><th>Dernière connexion</th><th><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>
        @for (u of list(); track u.id) {
          <tr>
            <td><b>{{ u.name }}</b>@if (u.id === session.user()?.id) { <span class="mut"> (vous)</span> }</td>
            <td>{{ u.email }}</td>
            <td>{{ labels[u.role] }}</td>
            <td>
              @if (u.disabled) { <span class="pill st-idea">Désactivé</span> }
              @else if (u.locked) { <span class="pill warn">Verrouillé</span> }
              @else { <span class="pill st-published">Actif</span> }
            </td>
            <td class="mono small">{{ u.lastLoginAt ? (u.lastLoginAt | date: 'dd/MM/yyyy HH:mm') : '—' }}</td>
            <td class="actions">
              @if (u.locked) { <button class="btn ghost sm" (click)="unlock(u)">Déverrouiller</button> }
              <button class="btn ghost sm" (click)="open(u)">Modifier</button>
            </td>
          </tr>
        }
      </tbody>
    </table>
    @if (editing(); as ed) {
      <dd-modal [title]="ed.id ? 'Modifier ' + form.name : 'Nouvel utilisateur'" (closed)="editing.set(null)">
        <form class="form-grid" (ngSubmit)="save()">
          <div class="field" [class.has-error]="errors()['email']"><label for="ue">Email</label><input id="ue" type="email" name="email" [disabled]="!!ed.id" [(ngModel)]="form.email" /><small class="err">{{ errors()['email'] }}</small></div>
          <div class="field" [class.has-error]="errors()['name']"><label for="un">Nom</label><input id="un" name="name" [(ngModel)]="form.name" /><small class="err">{{ errors()['name'] }}</small></div>
          <div class="field"><label for="ur">Rôle</label><select id="ur" name="role" [(ngModel)]="form.role">@for (r of roles; track r) { <option [value]="r">{{ labels[r] }}</option> }</select></div>
          <div class="field" [class.has-error]="errors()['password']">
            <label for="up">{{ ed.id ? 'Nouveau mot de passe (facultatif)' : 'Mot de passe initial' }}</label>
            <input id="up" type="password" name="password" autocomplete="new-password" [(ngModel)]="form.password" />
            <small class="hint">12 caractères min., majuscule, minuscule, chiffre</small><small class="err">{{ errors()['password'] }}</small>
          </div>
          @if (ed.id) { <label class="check span2"><input type="checkbox" name="disabled" [(ngModel)]="form.disabled" /> Compte désactivé (déconnecte immédiatement)</label> }
          <div class="row end span2"><button type="button" class="btn ghost" (click)="editing.set(null)">Annuler</button><button class="btn">Enregistrer</button></div>
        </form>
      </dd-modal>
    }`,
})
export default class UsersComponent {
  private api = inject(Api);
  private toasts = inject(Toasts);
  session = inject(Session);
  list = signal<U[]>([]);
  editing = signal<{ id: number | null } | null>(null);
  errors = signal<Record<string, string>>({});
  form = { email: "", name: "", role: "editor" as Role, password: "", disabled: false };
  roles = ROLES;
  labels = ROLE_LABELS;

  constructor() { void this.load(); }
  private async load() { this.list.set(await this.api.get<U[]>("/api/users")); }

  open(u: U | null) {
    this.errors.set({});
    this.form = u ? { email: u.email, name: u.name, role: u.role, password: "", disabled: u.disabled } : { email: "", name: "", role: "editor", password: "", disabled: false };
    this.editing.set({ id: u?.id ?? null });
  }

  async save() {
    const id = this.editing()?.id;
    try {
      if (id) await this.api.put(`/api/users/${id}`, { name: this.form.name, role: this.form.role, disabled: this.form.disabled, password: this.form.password });
      else await this.api.post("/api/users", { email: this.form.email, name: this.form.name, role: this.form.role, password: this.form.password });
      this.toasts.ok("Utilisateur enregistré");
      this.editing.set(null);
      await this.load();
    } catch (e) {
      if (e instanceof ApiError) this.errors.set(e.fields());
      this.toasts.error(e);
    }
  }

  async unlock(u: U) {
    try {
      await this.api.post(`/api/users/${u.id}/unlock`);
      this.toasts.ok("Compte déverrouillé");
      await this.load();
    } catch (e) {
      this.toasts.error(e);
    }
  }
}
