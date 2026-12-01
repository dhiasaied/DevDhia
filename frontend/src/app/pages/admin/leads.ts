import { Component, computed, inject, signal } from "@angular/core";
import { DatePipe } from "@angular/common";
import { FormsModule } from "@angular/forms";
import { Api, Session } from "../../core/api";
import { BUDGETS, LEAD_STATUS_LABELS, LEAD_STATUSES, PROJECT_TYPES, type Department, type Lead, type LeadStatus } from "../../core/domain";
import { Toasts } from "../../shared/ui";

/** Project requests from the public form, with the AI triage for the sales team. */
@Component({
  selector: "dd-leads",
  imports: [FormsModule, DatePipe],
  template: `
    <div class="page-head">
      <h1>Demandes de projet <span class="mut">({{ leads().length }})</span></h1>
      <div class="toolbar">
        <label class="sr-only" for="lf">Statut</label>
        <select id="lf" [ngModel]="filter()" (ngModelChange)="filter.set($event)">
          <option value="">Tous les statuts</option>
          @for (s of statuses; track s) { <option [value]="s">{{ statusLabels[s] }}</option> }
        </select>
      </div>
    </div>
    <div class="leads-layout">
      <ul class="lead-list" aria-label="Demandes">
        @for (l of filtered(); track l.id) {
          <li>
            <button [class.active]="selected()?.id === l.id" (click)="select(l)">
              <span class="pill st-{{ l.status }}">{{ statusLabels[l.status] }}</span>
              <b>{{ l.name }}</b> <span class="mut">· {{ l.company || '—' }}</span>
              <span class="small mut">{{ types[l.projectType] }} · {{ budgets[l.budget] }} · {{ l.createdAt | date: 'dd/MM/yy HH:mm' }}</span>
              @if (l.triage) { <span class="prio prio-{{ l.triage.priority }}">priorité {{ l.triage.priority }}</span> }
            </button>
          </li>
        } @empty { <li class="empty">Aucune demande pour l'instant. Le formulaire public est sur <code>/projet</code>.</li> }
      </ul>

      @if (selected(); as l) {
        <section class="card lead-detail">
          <header class="page-head">
            <div><h2>{{ l.name }} <span class="mut">· {{ l.company || 'particulier' }}</span></h2>
              <p class="mut small"><a [href]="'mailto:' + l.email">{{ l.email }}</a> · DD-{{ ref(l.id) }} · reçu le {{ l.createdAt | date: 'dd/MM/yyyy à HH:mm' }}</p></div>
          </header>
          <dl class="kv">
            <dt>Type</dt><dd>{{ types[l.projectType] }}</dd>
            <dt>Budget</dt><dd>{{ budgets[l.budget] }}</dd>
            <dt>Échéance</dt><dd>{{ l.deadline || '—' }}</dd>
          </dl>
          <p class="pre">{{ l.description }}</p>

          <h3>Analyse IA</h3>
          @if (l.triage; as t) {
            <div class="triage">
              <p>{{ t.summary }}</p>
              <div class="tri-grid">
                <div><span class="mut small">Durée estimée</span><b>{{ t.durationWeeks }} semaines</b></div>
                <div><span class="mut small">Complexité</span><b>{{ t.complexity }}</b></div>
                <div><span class="mut small">Priorité</span><b class="prio-{{ t.priority }}">{{ t.priority }}</b></div>
              </div>
              <p class="mut small">Équipe proposée</p>
              <ul class="team-chips">
                @for (m of t.team; track m.departmentId) {
                  <li [style.border-color]="deptColor(m.departmentId)"><span class="sw" [style.background]="deptColor(m.departmentId)"></span>{{ deptName(m.departmentId) }} × {{ m.people }}</li>
                }
              </ul>
              <div class="grid2">
                <div><p class="mut small">Risques</p><ul>@for (r of t.risks; track r) { <li>{{ r }}</li> }</ul></div>
                <div><p class="mut small">Questions à poser</p><ul>@for (q of t.questions; track q) { <li>{{ q }}</li> }</ul></div>
              </div>
            </div>
          } @else { <p class="mut">Pas encore d'analyse (IA non configurée au moment de la demande).</p> }
          @if (session.isEditor()) {
            <button class="btn ghost sm" [disabled]="busy()" (click)="triage(l)">{{ busy() ? 'Analyse…' : l.triage ? "Relancer l'analyse IA" : "Lancer l'analyse IA" }}</button>

            <h3>Suivi</h3>
            <form class="form-grid" (ngSubmit)="save(l)">
              <div class="field"><label for="ls">Statut</label>
                <select id="ls" name="status" [(ngModel)]="edit.status">@for (s of statuses; track s) { <option [value]="s">{{ statusLabels[s] }}</option> }</select></div>
              <div class="field span2"><label for="ln">Notes internes</label>
                <textarea id="ln" name="notes" rows="3" maxlength="4000" [(ngModel)]="edit.notes"></textarea></div>
              <div class="row end span2"><button class="btn sm">Enregistrer</button></div>
            </form>
          } @else if (l.notes) { <h3>Notes</h3><p class="pre">{{ l.notes }}</p> }
        </section>
      } @else { <section class="card empty">Sélectionnez une demande.</section> }
    </div>`,
})
export default class LeadsComponent {
  private api = inject(Api);
  private toasts = inject(Toasts);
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
  ref(id: number) { return String(id).padStart(5, "0"); }
  deptName(id: string) { return this.depts().find((d) => d.id === id)?.name ?? id; }
  deptColor(id: string) { return this.depts().find((d) => d.id === id)?.color ?? "#888"; }

  private replace(l: Lead) {
    this.leads.update((list) => list.map((x) => (x.id === l.id ? l : x)));
    this.select(l);
  }

  async save(l: Lead) {
    try {
      this.replace(await this.api.patch<Lead>(`/api/leads/${l.id}`, this.edit));
      this.toasts.ok("Demande mise à jour");
    } catch (e) {
      this.toasts.error(e);
    }
  }

  async triage(l: Lead) {
    this.busy.set(true);
    try {
      this.replace(await this.api.post<Lead>(`/api/leads/${l.id}/triage`));
      this.toasts.ok("Analyse IA terminée");
    } catch (e) {
      this.toasts.error(e);
    } finally {
      this.busy.set(false);
    }
  }
}
