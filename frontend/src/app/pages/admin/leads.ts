import { Component, computed, inject, signal } from "@angular/core";
import { DatePipe } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { Api, Session } from "../../core/api";
import { BUDGETS, LEAD_STATUS_LABELS, LEAD_STATUSES, PROJECT_TYPES, TRIAGE_STATUS_LABELS, type Department, type Lead, type LeadStatus } from "../../core/domain";
import { Confirm, Toasts } from "../../shared/ui";

/** Project requests from the public form, with the AI triage for the sales team. */
@Component({
  selector: "dd-leads",
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page-head">
      <h1>Project requests <span class="mut">({{ leads().length }})</span></h1>
      <div class="toolbar">
        <label class="sr-only" for="lf">Status</label>
        <select id="lf" [ngModel]="filter()" (ngModelChange)="filter.set($event)">
          <option value="">All statuses</option>
          @for (s of statuses; track s) { <option [value]="s">{{ statusLabels[s] }}</option> }
        </select>
      </div>
    </div>
    <div class="leads-layout">
      <ul class="lead-list" aria-label="Requests">
        @for (l of filtered(); track l.id) {
          <li>
            <button [class.active]="selected()?.id === l.id" (click)="select(l)">
              <span class="pill st-{{ l.status }}">{{ statusLabels[l.status] }}</span>
              <b>{{ l.name }}</b> <span class="mut">· {{ l.company || '—' }}</span>
              <span class="small mut">{{ types[l.projectType] }} · {{ budgets[l.budget] }} · {{ l.createdAt | date: 'MMM d, y HH:mm' }}</span>
              @if (l.triage) { <span class="prio prio-{{ l.triage.priority }}">{{ l.triage.priority }} priority</span> }
            </button>
          </li>
        } @empty { <li class="empty">No requests yet. The public form is at <code>/project</code>.</li> }
      </ul>

      @if (selected(); as l) {
        <section class="card lead-detail">
          <header class="page-head">
            <div><h2>{{ l.name }} <span class="mut">· {{ l.company || 'individual' }}</span></h2>
              <p class="mut small"><a [href]="'mailto:' + l.email">{{ l.email }}</a> · {{ l.reference }} · received {{ l.createdAt | date: 'MMM d, y, HH:mm' }}</p></div>
          </header>
          <dl class="kv">
            <dt>Type</dt><dd>{{ types[l.projectType] }}</dd>
            <dt>Budget</dt><dd>{{ budgets[l.budget] }}</dd>
            <dt>Target date</dt><dd>{{ l.deadline || '—' }}</dd>
            <dt>Consent</dt><dd>{{ l.consentAt ? (l.consentAt | date: 'MMM d, y') + ' · policy ' + (l.privacyVersion || '—') : '—' }}</dd>
          </dl>
          <p class="pre">{{ l.description }}</p>

          <h3>AI analysis <span class="pill tri-{{ l.triageStatus }}">{{ triageLabels[l.triageStatus] }}</span></h3>
          @if (l.triage; as t) {
            <div class="triage">
              <p>{{ t.summary }}</p>
              <div class="tri-grid">
                <div><span class="mut small">Estimated duration</span><b>{{ t.durationWeeks }} weeks</b></div>
                <div><span class="mut small">Complexity</span><b>{{ t.complexity }}</b></div>
                <div><span class="mut small">Priority</span><b class="prio-{{ t.priority }}">{{ t.priority }}</b></div>
              </div>
              <p class="mut small">Suggested team</p>
              <ul class="team-chips">
                @for (m of t.team; track m.departmentId) {
                  <li [style.border-color]="deptColor(m.departmentId)"><span class="sw" [style.background]="deptColor(m.departmentId)"></span>{{ deptName(m.departmentId) }} × {{ m.people }}</li>
                }
              </ul>
              <div class="grid2">
                <div><p class="mut small">Risks</p><ul>@for (r of t.risks; track r) { <li>{{ r }}</li> }</ul></div>
                <div><p class="mut small">Questions to ask</p><ul>@for (q of t.questions; track q) { <li>{{ q }}</li> }</ul></div>
              </div>
            </div>
          } @else if (l.triageStatus === 'pending') { <p class="mut">The AI analysis is running in the background. Refresh in a moment.</p>
          } @else if (l.triageStatus === 'failed') { <p class="mut">The AI analysis failed (see the logs). You can run it again.</p>
          } @else { <p class="mut">No analysis yet (AI was not configured when the request arrived).</p> }
          @if (session.isEditor()) {
            <button class="btn ghost sm" [disabled]="busy()" (click)="triage(l)">{{ busy() ? 'Analysing…' : l.triage ? 'Run the AI analysis again' : 'Run the AI analysis' }}</button>

            <h3>Follow-up</h3>
            <form class="form-grid" (ngSubmit)="save(l)">
              <div class="field"><label for="ls">Status</label>
                <select id="ls" name="status" [(ngModel)]="edit.status">@for (s of statuses; track s) { <option [value]="s">{{ statusLabels[s] }}</option> }</select></div>
              <div class="field span2"><label for="ln">Internal notes</label>
                <textarea id="ln" name="notes" rows="3" maxlength="4000" [(ngModel)]="edit.notes"></textarea></div>
              <div class="row end span2"><button class="btn sm">Save</button></div>
            </form>
          } @else if (l.notes) { <h3>Notes</h3><p class="pre">{{ l.notes }}</p> }
          @if (session.isEditor()) {
            <h3>Personal data (GDPR)</h3>
            <div class="row">
              <button class="btn ghost sm" (click)="exportLead(l)">Export data (JSON)</button>
              <button class="btn ghost sm danger-text" (click)="erase(l)">Delete permanently</button>
            </div>
          }
        </section>
      } @else { <section class="card empty">Select a request.</section> }
    </div>`,
})
export default class LeadsComponent {
  private api = inject(Api);
  private toasts = inject(Toasts);
  private confirm = inject(Confirm);
  triageLabels = TRIAGE_STATUS_LABELS;
  session = inject(Session);
  leads = signal<Lead[]>([]);
  depts = signal<Department[]>([]);
  filter = signal<string>("");
  selected = signal<Lead | null>(null);
  busy = signal(false);
  edit: { status: LeadStatus; notes: string } = { status: "new", notes: "" };
  statuses = LEAD_STATUSES;
  statusLabels = LEAD_STATUS_LABELS;
  types = PROJECT_TYPES;
  budgets = BUDGETS;
  filtered = computed(() => this.leads().filter((l) => !this.filter() || l.status === this.filter()));

  constructor() {
    void this.load();
    this.api.get<Department[]>("/api/departments").then((d) => this.depts.set(d));
  }

  private async load() {
    try {
      this.leads.set(await this.api.get<Lead[]>("/api/leads"));
      if (!this.selected() && this.leads().length) this.select(this.leads()[0]);
    } catch (e) {
      this.toasts.error(e);
    }
  }

  select(l: Lead) {
    this.selected.set(l);
    this.edit = { status: l.status, notes: l.notes };
  }
  deptName(id: string) { return this.depts().find((d) => d.id === id)?.name ?? id; }
  deptColor(id: string) { return this.depts().find((d) => d.id === id)?.color ?? "#888"; }

  private replace(l: Lead) {
    this.leads.update((list) => list.map((x) => (x.id === l.id ? l : x)));
    this.select(l);
  }

  async save(l: Lead) {
    try {
      this.replace(await this.api.patch<Lead>(`/api/leads/${l.id}`, this.edit));
      this.toasts.ok("Request updated");
    } catch (e) {
      this.toasts.error(e);
    }
  }

  async triage(l: Lead) {
    this.busy.set(true);
    try {
      this.replace(await this.api.post<Lead>(`/api/leads/${l.id}/triage`));
      this.toasts.ok("AI analysis complete");
    } catch (e) {
      this.toasts.error(e);
    } finally {
      this.busy.set(false);
    }
  }

  /** Right of access / portability: the request as a JSON file. */
  async exportLead(l: Lead) {
    try {
      const data = await this.api.get<unknown>(`/api/leads/${l.id}/export`);
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const a = Object.assign(document.createElement("a"), { href: url, download: `${l.reference}.json` });
      a.click();
      URL.revokeObjectURL(url);
    } catch (e) {
      this.toasts.error(e);
    }
  }

  /** Right to erasure. */
  async erase(l: Lead) {
    if (!(await this.confirm.ask(`Permanently delete ${l.reference} (${l.name})? This cannot be undone.`))) return;
    try {
      await this.api.delete(`/api/leads/${l.id}`);
      this.leads.update((list) => list.filter((x) => x.id !== l.id));
      this.selected.set(null);
      this.toasts.ok("Request deleted");
    } catch (e) {
      this.toasts.error(e);
    }
  }
}
