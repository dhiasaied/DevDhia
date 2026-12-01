import { Component, computed, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Api } from "../../core/api";
import { EPISODE_STATUS_LABELS, LEAD_STATUS_LABELS, STATUS_COLORS, STATUS_LABELS, STATUSES, type Episode } from "../../core/domain";

interface Dash {
  headcount: { total: number; target: number };
  departments: { id: string; name: string; color: string; target: number; actual: number }[];
  episodes: Record<string, number>;
  statuses: Record<string, number>;
  leads: Record<string, number>;
  upcoming: Episode[];
  hooks: string[];
}

@Component({
  selector: "dd-dashboard",
  imports: [RouterLink],
  template: `
    <h1>Tableau de bord</h1>
    @if (error()) { <p class="err">{{ error() }}</p> }
    @if (d(); as d) {
      <div class="kpis">
        <div class="kpi"><span>Effectif</span><b>{{ d.headcount.total }}<small>/{{ d.headcount.target }}</small></b></div>
        <div class="kpi accent"><span>Demandes nouvelles</span><b>{{ d.leads['new'] ?? 0 }}</b><a routerLink="/admin/projets">Voir →</a></div>
        @for (s of epStatuses; track s[0]) { <div class="kpi"><span>Épisodes · {{ s[1] }}</span><b>{{ d.episodes[s[0]] ?? 0 }}</b></div> }
      </div>
      <div class="grid2">
        <section class="card">
          <h2>Effectif par département</h2>
          <p class="mut small">Barre = effectif actuel · trait = objectif du plan</p>
          <ul class="bars">
            @for (dept of d.departments; track dept.id) {
              <li>
                <span class="lbl">{{ dept.name }}</span>
                <span class="track"><span class="fill" [style.width.%]="dept.actual / max() * 100" [style.background]="dept.color"></span><span class="target" [style.left.%]="dept.target / max() * 100"></span></span>
                <span class="val" [class.warn]="dept.actual !== dept.target">{{ dept.actual }}/{{ dept.target }}</span>
              </li>
            }
          </ul>
        </section>
        <section class="card">
          <h2>En ce moment</h2>
          <ul class="status-list">
            @for (s of statuses; track s) { <li><span class="dot" [style.background]="colors[s]"></span>{{ labels[s] }}<b>{{ d.statuses[s] ?? 0 }}</b></li> }
          </ul>
          <h2 class="mt">Demandes de projet</h2>
          <ul class="status-list">
            @for (s of leadStatuses; track s[0]) { <li>{{ s[1] }}<b>{{ d.leads[s[0]] ?? 0 }}</b></li> }
          </ul>
          <h2 class="mt">Prochaines publications</h2>
          <ul class="upcoming">
            @for (e of d.upcoming; track e.id) { <li><span class="mono">{{ e.publishDate }}</span><a [routerLink]="['/admin/episodes', e.id]">#{{ e.number }} {{ e.title }}</a></li> }
          </ul>
        </section>
      </div>
      <section class="card">
        <h2>Banque de hooks</h2>
        <ul class="hooks">@for (h of d.hooks; track h) { <li>« {{ h }} »</li> }</ul>
      </section>
    } @else if (!error()) { <div class="spinner"><span></span>Chargement…</div> }`,
})
export default class DashboardComponent {
  private api = inject(Api);
  d = signal<Dash | null>(null);
  error = signal<string | null>(null);
  max = computed(() => Math.max(1, ...(this.d()?.departments.map((x) => Math.max(x.target, x.actual)) ?? [1])));
  statuses = STATUSES;
  colors = STATUS_COLORS;
  labels = STATUS_LABELS;
  epStatuses = Object.entries(EPISODE_STATUS_LABELS);
  leadStatuses = Object.entries(LEAD_STATUS_LABELS);

  constructor() {
    this.api.get<Dash>("/api/dashboard").then((d) => this.d.set(d), (e) => this.error.set(e.message));
  }
}
