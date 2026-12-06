import { Component, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Api } from "../core/api";
import type { HqData } from "../core/domain";
import { SiteHeaderComponent } from "../shared/public";

/** What each department builds, straight from the back-office data. */
@Component({
  selector: "dd-services",
  imports: [RouterLink, SiteHeaderComponent],
  template: `
    <dd-site-header />
    <main class="content-page" id="main">
      <p class="kicker">Services</p>
      <h1>Eleven departments, one team for your product.</h1>
      <p class="lead">From the first sketch to the servers that keep it running, every DevDhia project is staffed from the same building. Here is who does what.</p>
      @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
      @if (data(); as d) {
        <ul class="service-grid">
          @for (dept of d.departments; track dept.id) {
            <li class="card service">
              <span class="sw" [style.background]="dept.color" aria-hidden="true"></span>
              <h2>{{ dept.name }}</h2>
              <p>{{ dept.description }}</p>
              <p class="mut small">{{ count(dept.id) }} people</p>
            </li>
          }
        </ul>
      } @else if (!error()) {
        <div class="spinner"><span></span>Loading…</div>
      }
      <section class="cta-band">
        <h2>Have a project in mind?</h2>
        <p>Describe it in a few lines. You get a reference number straight away and an answer from a person within two working days.</p>
        <div class="row"><a class="btn lg" routerLink="/project">Start a project</a><a class="btn ghost lg" routerLink="/">Explore the building in 3D</a></div>
      </section>
    </main>`,
})
export default class ServicesComponent {
  private api = inject(Api);
  data = signal<HqData | null>(null);
  error = signal<string | null>(null);

  constructor() {
    this.api.get<HqData>("/api/public/hq").then((d) => this.data.set(d), (e: Error) => this.error.set(e.message));
  }

  count(id: string) {
    return this.data()?.employees.filter((e) => e.departmentId === id).length ?? 0;
  }
}
