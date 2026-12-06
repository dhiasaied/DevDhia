import { Component, effect, inject, input, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Api, ApiError } from "../core/api";
import type { CaseStudy } from "../core/domain";
import { Seo } from "../core/seo";
import { SiteHeaderComponent } from "../shared/public";

@Component({
  selector: "dd-case-study",
  imports: [RouterLink, SiteHeaderComponent],
  template: `
    <dd-site-header />
    <main class="content-page narrow" id="main">
      <a routerLink="/work" class="muted-link">← All case studies</a>
      @if (item(); as c) {
        <article>
          <p class="kicker">{{ c.industry }}@if (c.year) { · {{ c.year }} }</p>
          <h1>{{ c.title }}</h1>
          <p class="lead">{{ c.summary }}</p>
          <dl class="facts">
            @if (c.client) { <div><dt>Client</dt><dd>{{ c.client }}</dd></div> }
            @if (c.services.length) { <div><dt>Services</dt><dd>{{ c.services.join(', ') }}</dd></div> }
            @if (c.url) { <div><dt>Live</dt><dd><a [href]="c.url" target="_blank" rel="noopener noreferrer">{{ c.url }}</a></dd></div> }
          </dl>
          @if (c.challenge) { <h2>The challenge</h2><p class="pre">{{ c.challenge }}</p> }
          @if (c.solution) { <h2>What we built</h2><p class="pre">{{ c.solution }}</p> }
          @if (c.results.length) { <h2>Results</h2><ul>@for (r of c.results; track $index) { <li>{{ r }}</li> }</ul> }
        </article>
        <section class="cta-band"><h2>Want a result like this?</h2><a class="btn lg" routerLink="/project">Start a project</a></section>
      } @else if (missing()) {
        <h1>Case study not found</h1><p>It may have been unpublished. <a routerLink="/work">See all case studies</a>.</p>
      } @else if (error()) {
        <p class="err" role="alert">{{ error() }}</p>
      } @else {
        <div class="spinner"><span></span>Loading…</div>
      }
    </main>`,
})
export default class CaseStudyComponent {
  private api = inject(Api);
  private seo = inject(Seo);
  slug = input.required<string>();
  item = signal<CaseStudy | null>(null);
  missing = signal(false);
  error = signal<string | null>(null);

  constructor() {
    effect(() => {
      const slug = this.slug();
      this.item.set(null);
      this.api.get<CaseStudy>(`/api/public/work/${encodeURIComponent(slug)}`).then(
        (c) => {
          this.item.set(c);
          this.seo.set({ title: `${c.title} · DevDhia case study`, description: c.summary.slice(0, 160) });
        },
        (e: unknown) => (e instanceof ApiError && e.status === 404 ? this.missing.set(true) : this.error.set((e as Error).message)),
      );
    });
  }
}
