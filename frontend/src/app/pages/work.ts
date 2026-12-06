import { Component, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Api } from "../core/api";
import type { CaseStudy, Testimonial } from "../core/domain";
import { SiteHeaderComponent } from "../shared/public";

/** Portfolio: published case studies and testimonials (only those clients agreed to publish). */
@Component({
  selector: "dd-work",
  imports: [RouterLink, SiteHeaderComponent],
  template: `
    <dd-site-header />
    <main class="content-page" id="main">
      <p class="kicker">Work</p>
      <h1>Case studies</h1>
      <p class="lead">What we were asked to build, how we built it and what changed for the client.</p>
      @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
      @if (cases(); as list) {
        @if (list.length) {
          <ul class="case-grid">
            @for (c of list; track c.id) {
              <li class="card case">
                <p class="mut small">{{ c.industry }}@if (c.year) { · {{ c.year }} }</p>
                <h2><a [routerLink]="['/work', c.slug]">{{ c.title }}</a></h2>
                <p>{{ c.summary }}</p>
                @if (c.services.length) { <p class="tags">@for (s of c.services; track s) { <span class="tag">{{ s }}</span> }</p> }
              </li>
            }
          </ul>
        } @else {
          <p class="card empty">Our first case studies are being written up. In the meantime, <a routerLink="/contact">ask us</a> for references.</p>
        }
      } @else if (!error()) {
        <div class="spinner"><span></span>Loading…</div>
      }
      @if (testimonials().length) {
        <section aria-labelledby="t-title">
          <h2 id="t-title">What clients say</h2>
          <ul class="quote-grid">
            @for (t of testimonials(); track t.id) {
              <li class="card quote">
                <blockquote>“{{ t.quote }}”</blockquote>
                <p class="small"><b>{{ t.author }}</b>@if (t.role) {, {{ t.role }}}@if (t.company) { · {{ t.company }}}</p>
                @if (t.rating) { <p class="stars" [attr.aria-label]="t.rating + ' out of 5'">{{ '★'.repeat(t.rating) }}</p> }
              </li>
            }
          </ul>
        </section>
      }
      <section class="cta-band">
        <h2>Your project could be next.</h2>
        <div class="row"><a class="btn lg" routerLink="/project">Start a project</a></div>
      </section>
    </main>`,
})
export default class WorkComponent {
  private api = inject(Api);
  cases = signal<CaseStudy[] | null>(null);
  testimonials = signal<Testimonial[]>([]);
  error = signal<string | null>(null);

  constructor() {
    this.api.get<CaseStudy[]>("/api/public/work").then((c) => this.cases.set(c), (e: Error) => this.error.set(e.message));
    this.api.get<Testimonial[]>("/api/public/testimonials").then((t) => this.testimonials.set(t), () => undefined);
  }
}
