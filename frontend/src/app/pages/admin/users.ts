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
    <div class="page-head"><h1>Users</h1><button class="btn" (click)="open(null)">+ Add a user</button></div>
    <ul class="role-help">
      <li><b>Administrator</b>: everything, including users, settings and the audit log (two-factor authentication required)</li>
      <li><b>Editor</b>: team, screens, episodes, project requests, case studies and the AI studio</li>
      <li><b>Viewer</b>: read-only access to the back-office</li>
    </ul>
    <table class="table">
      <thead><tr><th scope="col">Name</th><th scope="col">E-mail</th><th scope="col">Role</th><th scope="col">State</th><th scope="col">Last sign-in</th><th><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>
        @for (u of list(); track u.id) {
          <tr>
            <td><b>{{ u.name }}</b>@if (u.id === session.user()?.id) { <span class="mut"> (you)</span> }</td>
            <td>{{ u.email }}</td>
            <td>{{ labels[u.role] }}</td>
            <td>
              @if (u.disabled) { <span class="pill st-idea">Disabled</span> }
              @else if (u.locked) { <span class="pill warn">Locked</span> }
              @else { <span class="pill st-published">Active</span> }
            </td>
            <td class="mono small">{{ u.lastLoginAt ? (u.lastLoginAt | date: 'MMM d, y HH:mm') : '—' }}</td>
            <td class="actions">
              @if (u.locked) { <button class="btn ghost sm" (click)="unlock(u)">Unlock</button> }
              <button class="btn ghost sm" (click)="open(u)">Edit</button>
            </td>
          </tr>
        }
      </tbody>
    </table>
    @if (editing(); as ed) {
      <dd-modal [title]="ed.id ? 'Edit ' + form.name : 'New user'" (closed)="editing.set(null)">
        <form class="form-grid" (ngSubmit)="save()">
          <div class="field" [class.has-error]="errors()['email']"><label for="ue">E-mail</label><input id="ue" type="email" name="email" [disabled]="!!ed.id" [(ngModel)]="form.email" /><small class="err">{{ errors()['email'] }}</small></div>
          <div class="field" [class.has-error]="errors()['name']"><label for="un">Name</label><input id="un" name="name" [(ngModel)]="form.name" /><small class="err">{{ errors()['name'] }}</small></div>
          <div class="field"><label for="ur">Role</label><select id="ur" name="role" [(ngModel)]="form.role">@for (r of roles; track r) { <option [value]="r">{{ labels[r] }}</option> }</select></div>
          <div class="field" [class.has-error]="errors()['password']">
            <label for="up">{{ ed.id ? 'New password (optional)' : 'Initial password' }}</label>
            <input id="up" type="password" name="password" autocomplete="new-password" [(ngModel)]="form.password" />
            <small class="hint">At least 12 characters, with an uppercase letter, a lowercase letter and a digit</small><small class="err">{{ errors()['password'] }}</small>
          </div>
          @if (ed.id) { <label class="check span2"><input type="checkbox" name="disabled" [(ngModel)]="form.disabled" /> Account disabled (signs the user out immediately)</label> }
          <div class="row end span2"><button type="button" class="btn ghost" (click)="editing.set(null)">Cancel</button><button class="btn">Save</button></div>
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
      this.toasts.ok("User saved");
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
      this.toasts.ok("Account unlocked");
      await this.load();
    } catch (e) {
      this.toasts.error(e);
    }
  }
}
