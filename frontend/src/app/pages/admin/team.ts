import { Component, computed, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Api, ApiError, Session } from "../../core/api";
import { STATUS_COLORS, STATUS_LABELS, STATUSES, fullName, type Department, type Employee, type Status } from "../../core/domain";
import { Confirm, ModalComponent, Toasts } from "../../shared/ui";

type EmployeeForm = Omit<Employee, "id">;
const blank = (departmentId = "web"): EmployeeForm => ({ firstName: "", lastName: "", role: "", departmentId, team: "", status: "coding", statusText: "" });

/** The 50 characters of the building (PDF §04 casting). */
@Component({
  selector: "dd-team",
  imports: [FormsModule, ModalComponent],
  template: `
    <div class="page-head">
      <h1>Team <span class="mut">({{ list().length }}/{{ target() }})</span></h1>
      @if (session.isEditor()) { <button class="btn" (click)="open(null)">+ Add a character</button> }
    </div>
    <div class="toolbar">
      <label class="sr-only" for="tq">Search</label>
      <input id="tq" placeholder="Search a name or role…" [ngModel]="q()" (ngModelChange)="q.set($event)" />
      <label class="sr-only" for="td">Department</label>
      <select id="td" [ngModel]="dept()" (ngModelChange)="dept.set($event)">
        <option value="">All departments</option>
        @for (d of depts(); track d.id) { <option [value]="d.id">{{ d.name }}</option> }
      </select>
    </div>
    <table class="table">
      <thead><tr><th scope="col">Name</th><th scope="col">Role (badge)</th><th scope="col">Department</th><th scope="col">Team</th><th scope="col">Status</th><th scope="col">Bubble</th>@if (session.isEditor()) { <th><span class="sr-only">Actions</span></th> }</tr></thead>
      <tbody>
        @for (e of rows(); track e.id) {
          <tr>
            <td><b>{{ full(e) }}</b></td><td>{{ e.role }}</td>
            <td><span class="sw" [style.background]="color(e.departmentId)"></span>{{ name(e.departmentId) }}</td>
            <td class="mut">{{ e.team || '—' }}</td>
            <td><span class="dot" [style.background]="colors[e.status]"></span>{{ labels[e.status] }}</td>
            <td class="mut">{{ e.statusText || '—' }}</td>
            @if (session.isEditor()) {
              <td class="actions">
                <button class="btn ghost sm" (click)="open(e)">Edit</button>
                <button class="btn ghost sm danger-text" (click)="remove(e)">Delete</button>
              </td>
            }
          </tr>
        } @empty { <tr><td colspan="7" class="empty">No character matches.</td></tr> }
      </tbody>
    </table>

    @if (editing(); as ed) {
      <dd-modal [title]="ed.id ? 'Edit ' + full(form) : 'New character'" (closed)="editing.set(null)">
        <form class="form-grid" (ngSubmit)="save()">
          <div class="field" [class.has-error]="errors()['firstName']"><label for="ef">First name</label><input id="ef" name="firstName" maxlength="40" [(ngModel)]="form.firstName" /><small class="err">{{ errors()['firstName'] }}</small></div>
          <div class="field" [class.has-error]="errors()['lastName']"><label for="el">Last name</label><input id="el" name="lastName" maxlength="40" [(ngModel)]="form.lastName" /><small class="err">{{ errors()['lastName'] }}</small></div>
          <div class="field" [class.has-error]="errors()['role']"><label for="er">Role shown on the badge</label><input id="er" name="role" maxlength="60" [(ngModel)]="form.role" /><small class="err">{{ errors()['role'] }}</small></div>
          <div class="field"><label for="ed">Department</label><select id="ed" name="departmentId" [(ngModel)]="form.departmentId">@for (d of depts(); track d.id) { <option [value]="d.id">{{ d.name }}</option> }</select></div>
          <div class="field"><label for="et">Team / desk cluster</label><input id="et" name="team" maxlength="40" placeholder="front, back, ios…" [(ngModel)]="form.team" /></div>
          <div class="field"><label for="es">Status</label><select id="es" name="status" [(ngModel)]="form.status">@for (s of statuses; track s) { <option [value]="s">{{ labels[s] }}</option> }</select></div>
          <div class="field"><label for="eb">Status bubble</label><input id="eb" name="statusText" maxlength="80" placeholder="e.g. DB migration 80%" [(ngModel)]="form.statusText" /></div>
          <div class="row end span2"><button type="button" class="btn ghost" (click)="editing.set(null)">Cancel</button><button class="btn" [disabled]="busy()">Save</button></div>
        </form>
      </dd-modal>
    }`,
})
export default class TeamComponent {
  private api = inject(Api);
  private toasts = inject(Toasts);
  private confirm = inject(Confirm);
  session = inject(Session);
  list = signal<Employee[]>([]);
  depts = signal<Department[]>([]);
  q = signal("");
  dept = signal("");
  editing = signal<{ id: number | null } | null>(null);
  errors = signal<Record<string, string>>({});
  busy = signal(false);
  form: EmployeeForm = blank();
  statuses: Status[] = STATUSES;
  colors = STATUS_COLORS;
  full = fullName;
  labels = STATUS_LABELS;
  target = computed(() => this.depts().reduce((s, d) => s + d.target, 0));
  rows = computed(() => this.list().filter((e) =>
    (!this.dept() || e.departmentId === this.dept()) && (!this.q() || `${fullName(e)} ${e.role}`.toLowerCase().includes(this.q().toLowerCase()))));

  constructor() {
    void this.load();
    this.api.get<Department[]>("/api/departments").then((d) => this.depts.set(d));
  }
  private async load() { this.list.set(await this.api.get<Employee[]>("/api/employees")); }
  name(id: string) { return this.depts().find((d) => d.id === id)?.name ?? id; }
  color(id: string) { return this.depts().find((d) => d.id === id)?.color ?? "#888"; }

  open(e: Employee | null) {
    this.errors.set({});
    this.form = e ? { firstName: e.firstName, lastName: e.lastName ?? "", role: e.role, departmentId: e.departmentId, team: e.team, status: e.status, statusText: e.statusText } : blank(this.dept() || "web");
    this.editing.set({ id: e?.id ?? null });
  }

  async save() {
    const id = this.editing()?.id;
    this.busy.set(true);
    try {
      if (id) await this.api.put(`/api/employees/${id}`, this.form);
      else await this.api.post("/api/employees", this.form);
      this.toasts.ok(id ? "Character updated" : "Character added");
      this.editing.set(null);
      await this.load();
    } catch (e) {
      if (e instanceof ApiError) this.errors.set(e.fields());
      this.toasts.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  async remove(e: Employee) {
    if (!(await this.confirm.ask(`Delete ${fullName(e)} (${e.role})? Their desk will disappear from the building.`))) return;
    try {
      await this.api.delete(`/api/employees/${e.id}`);
      this.toasts.ok("Deleted");
      await this.load();
    } catch (err) {
      this.toasts.error(err);
    }
  }
}
