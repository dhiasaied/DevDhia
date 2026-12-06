import { Component, computed, inject, signal } from "@angular/core";
import { DecimalPipe } from "@angular/common";
import { Api } from "../../core/api";

interface Day { day: string; views: number; visitors: number }
interface Page { path: string; views: number; visitors: number }
interface AiRow { day: string; feature: string; requests: number; failures: number; inputTokens: number; outputTokens: number; costUsd: number }
interface Insights { traffic: { daily: Day[]; pages: Page[] }; ai: { history: AiRow[]; spentTodayUsd: number; dailyBudgetUsd: number } }

/** Privacy-friendly traffic (anonymous daily counts) and AI usage/cost for the last 30 days. */
@Component({
  selector: "dd-insights",
  imports: [DecimalPipe],
  template: `
    <h1>Traffic &amp; AI usage <span class="mut small">· last 30 days</span></h1>
    @if (d(); as d) {
      <div class="stat-row">
        <div class="card stat"><span class="mut small">Page views</span><b>{{ totals().views }}</b></div>
        <div class="card stat"><span class="mut small">Daily visitors (sum)</span><b>{{ totals().visitors }}</b></div>
        <div class="card stat"><span class="mut small">AI requests</span><b>{{ ai().requests }}</b></div>
        <div class="card stat"><span class="mut small">AI cost (estimate)</span><b>\${{ ai().cost | number: '1.2-2' }}</b></div>
        <div class="card stat"><span class="mut small">AI spent today</span><b>\${{ d.ai.spentTodayUsd | number: '1.2-4' }} / \${{ d.ai.dailyBudgetUsd }}</b></div>
      </div>

      <section class="card">
        <h2>Page views per day</h2>
        @if (d.traffic.daily.length) {
          <div class="col-chart" role="img" [attr.aria-label]="'Page views per day, peak ' + maxViews()">
            @for (x of d.traffic.daily; track x.day) {
              <div class="col" [title]="x.day + ': ' + x.views + ' views, ' + x.visitors + ' visitors'">
                <span class="bar" [style.height.%]="(x.views / maxViews()) * 100"></span>
                <span class="lbl">{{ x.day.slice(5) }}</span>
              </div>
            }
          </div>
        } @else { <p class="mut">No visits recorded yet.</p> }
      </section>

      <div class="grid2">
        <section class="card">
          <h2>Top pages</h2>
          <table class="table compact">
            <thead><tr><th scope="col">Page</th><th scope="col">Views</th><th scope="col">Visitors</th></tr></thead>
            <tbody>
              @for (p of d.traffic.pages; track p.path) { <tr><td class="mono">{{ p.path }}</td><td>{{ p.views }}</td><td>{{ p.visitors }}</td></tr> }
              @empty { <tr><td colspan="3" class="mut">Nothing yet</td></tr> }
            </tbody>
          </table>
        </section>
        <section class="card">
          <h2>AI usage by feature</h2>
          <table class="table compact">
            <thead><tr><th scope="col">Feature</th><th scope="col">Requests</th><th scope="col">Failures</th><th scope="col">Tokens in/out</th><th scope="col">Cost</th></tr></thead>
            <tbody>
              @for (f of byFeature(); track f.feature) {
                <tr><td>{{ f.feature }}</td><td>{{ f.requests }}</td><td>{{ f.failures }}</td><td class="mono">{{ f.inputTokens }} / {{ f.outputTokens }}</td><td>\${{ f.costUsd | number: '1.2-4' }}</td></tr>
              } @empty { <tr><td colspan="5" class="mut">No AI calls yet</td></tr> }
            </tbody>
          </table>
        </section>
      </div>
      <p class="mut small">Visitors are counted with a salted hash that changes every day: nobody can be followed from one day to the next. Browsers sending Do-Not-Track or Global Privacy Control are not counted.</p>
    } @else {
      <div class="spinner"><span></span>Loading…</div>
    }`,
})
export default class InsightsComponent {
  private api = inject(Api);
  d = signal<Insights | null>(null);
  totals = computed(() => (this.d()?.traffic.daily ?? []).reduce((a, x) => ({ views: a.views + x.views, visitors: a.visitors + x.visitors }), { views: 0, visitors: 0 }));
  maxViews = computed(() => Math.max(1, ...(this.d()?.traffic.daily ?? []).map((x) => x.views)));
  byFeature = computed(() => {
    const m = new Map<string, AiRow>();
    for (const r of this.d()?.ai.history ?? []) {
      const a = m.get(r.feature) ?? { ...r, requests: 0, failures: 0, inputTokens: 0, outputTokens: 0, costUsd: 0 };
      a.requests += r.requests; a.failures += r.failures; a.inputTokens += r.inputTokens; a.outputTokens += r.outputTokens; a.costUsd += r.costUsd;
      m.set(r.feature, a);
    }
    return [...m.values()];
  });
  ai = computed(() => this.byFeature().reduce((a, f) => ({ requests: a.requests + f.requests, cost: a.cost + f.costUsd }), { requests: 0, cost: 0 }));

  constructor() {
    this.api.get<Insights>("/api/insights").then((d) => this.d.set(d));
  }
}
