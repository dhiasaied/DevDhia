import { Component, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { Api, ApiError, Session } from "../../core/api";
import type { CaseStudy, Testimonial } from "../../core/domain";
import { Confirm, ModalComponent, Toasts } from "../../shared/ui";

type CaseForm = Omit<CaseStudy, "id" | "updatedAt" | "services" | "results"> & { services: string; results: string };
type QuoteForm = Required<Omit<Testimonial, "id">>;

const emptyCase = (): CaseForm => ({ slug: "", title: "", client: "", industry: "", services: "", summary: "", challenge: "", solution: "", results: "", year: new Date().getFullYear(), url: "", published: false, sort: 0 });
const emptyQuote = (): QuoteForm => ({ author: "", role: "", company: "", quote: "", rating: 5, consent: false, published: false, sort: 0 });

/** Portfolio management: case studies (/work) and testimonials. Only real clients, published with their consent. */
@Component({
  selector: "dd-content",
  imports: [FormsModule, RouterLink, ModalComponent],
  template: `
    <div class="row between"><h1>Case studies &amp; testimonials</h1><a class="btn ghost sm" routerLink="/work" target="_blank">View the public page ↗</a></div>

    <section class="card">
      <div class="row between"><h2>Case studies</h2>@if (session.isEditor()) { <button class="btn sm" (click)="editCase(null)">New case study</button> }</div>
      <table class="table">
        <thead><tr><th scope="col">Title</th><th scope="col">Client</th><th scope="col">Year</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
        <tbody>
          @for (c of cases(); track c.id) {
            <tr>
              <td><b>{{ c.title }}</b><br /><span class="mut small mono">/work/{{ c.slug }}</span></td><td>{{ c.client }}</td><td>{{ c.year }}</td>
              <td><span class="pill" [class.ok]="c.published">{{ c.published ? 'Published' : 'Draft' }}</span></td>
              <td class="actions">@if (session.isEditor()) {
                <button class="btn ghost sm" (click)="editCase(c)">Edit</button>
                <button class="btn ghost sm danger-text" (click)="removeCase(c)">Delete</button>
              }</td>
            </tr>
          } @empty { <tr><td colspan="5" class="mut">No case studies yet. Publish real projects only, with the client's agreement.</td></tr> }
        </tbody>
      </table>
    </section>

    <section class="card">
      <div class="row between"><h2>Testimonials</h2>@if (session.isEditor()) { <button class="btn sm" (click)="editQuote(null)">New testimonial</button> }</div>
      <table class="table">
        <thead><tr><th scope="col">Quote</th><th scope="col">Author</th><th scope="col">Consent</th><th scope="col">Status</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
        <tbody>
          @for (t of quotes(); track t.id) {
            <tr>
              <td>“{{ t.quote }}”</td><td>{{ t.author }}<br /><span class="mut small">{{ t.role }} {{ t.company }}</span></td>
              <td>{{ t.consent ? 'Yes' : 'No' }}</td>
              <td><span class="pill" [class.ok]="t.published">{{ t.published ? 'Published' : 'Hidden' }}</span></td>
              <td class="actions">@if (session.isEditor()) {
                <button class="btn ghost sm" (click)="editQuote(t)">Edit</button>
                <button class="btn ghost sm danger-text" (click)="removeQuote(t)">Delete</button>
              }</td>
            </tr>
          } @empty { <tr><td colspan="5" class="mut">No testimonials yet.</td></tr> }
        </tbody>
      </table>
    </section>

    @if (caseForm(); as f) {
      <dd-modal [title]="caseId() ? 'Edit case study' : 'New case study'" [wide]="true" (closed)="caseForm.set(null)">
        <form class="form-grid" (ngSubmit)="saveCase(f)">
          <div class="field" [class.has-error]="errors()['title']"><label for="c-title">Title *</label><input id="c-title" name="title" [(ngModel)]="f.title" maxlength="120" /><small class="err">{{ errors()['title'] }}</small></div>
          <div class="field" [class.has-error]="errors()['slug']"><label for="c-slug">URL slug *</label><input id="c-slug" name="slug" [(ngModel)]="f.slug" placeholder="clinic-booking-app" maxlength="80" /><small class="err">{{ errors()['slug'] }}</small></div>
          <div class="field"><label for="c-client">Client</label><input id="c-client" name="client" [(ngModel)]="f.client" maxlength="120" /></div>
          <div class="field"><label for="c-ind">Industry</label><input id="c-ind" name="industry" [(ngModel)]="f.industry" maxlength="80" /></div>
          <div class="field"><label for="c-year">Year</label><input id="c-year" name="year" type="number" [(ngModel)]="f.year" /></div>
          <div class="field" [class.has-error]="errors()['url']"><label for="c-url">Live URL</label><input id="c-url" name="url" [(ngModel)]="f.url" placeholder="https://…" /><small class="err">{{ errors()['url'] }}</small></div>
          <div class="field span2" [class.has-error]="hasPrefix('services')"><label for="c-svc">Departments involved (department ids, comma-separated)</label><input id="c-svc" name="services" [(ngModel)]="f.services" placeholder="web, design, qa" /><small class="err">{{ hasPrefix('services') }}</small></div>
          <div class="field span2" [class.has-error]="errors()['summary']"><label for="c-sum">Summary * (shown on the list and in search results)</label><textarea id="c-sum" name="summary" rows="2" maxlength="300" [(ngModel)]="f.summary"></textarea><small class="err">{{ errors()['summary'] }}</small></div>
          <div class="field span2"><label for="c-ch">The challenge</label><textarea id="c-ch" name="challenge" rows="3" maxlength="4000" [(ngModel)]="f.challenge"></textarea></div>
          <div class="field span2"><label for="c-so">What we built</label><textarea id="c-so" name="solution" rows="3" maxlength="4000" [(ngModel)]="f.solution"></textarea></div>
          <div class="field span2"><label for="c-res">Results (one per line)</label><textarea id="c-res" name="results" rows="3" [(ngModel)]="f.results"></textarea></div>
          <div class="field"><label for="c-sort">Order</label><input id="c-sort" name="sort" type="number" min="0" [(ngModel)]="f.sort" /></div>
          <label class="check"><input type="checkbox" name="published" [(ngModel)]="f.published" /> Published</label>
          <div class="row end span2"><button type="button" class="btn ghost" (click)="caseForm.set(null)">Cancel</button><button class="btn">Save</button></div>
        </form>
      </dd-modal>
    }

    @if (quoteForm(); as f) {
      <dd-modal [title]="quoteId() ? 'Edit testimonial' : 'New testimonial'" (closed)="quoteForm.set(null)">
        <form class="form-grid" (ngSubmit)="saveQuote(f)">
          <div class="field span2" [class.has-error]="errors()['quote']"><label for="q-q">Quote *</label><textarea id="q-q" name="quote" rows="3" maxlength="600" [(ngModel)]="f.quote"></textarea><small class="err">{{ errors()['quote'] }}</small></div>
          <div class="field" [class.has-error]="errors()['author']"><label for="q-a">Author *</label><input id="q-a" name="author" [(ngModel)]="f.author" maxlength="80" /><small class="err">{{ errors()['author'] }}</small></div>
          <div class="field"><label for="q-r">Role</label><input id="q-r" name="role" [(ngModel)]="f.role" maxlength="80" /></div>
          <div class="field"><label for="q-c">Company</label><input id="q-c" name="company" [(ngModel)]="f.company" maxlength="120" /></div>
          <div class="field"><label for="q-s">Rating</label><select id="q-s" name="rating" [(ngModel)]="f.rating"><option [ngValue]="null">—</option>@for (n of [5, 4, 3, 2, 1]; track n) { <option [ngValue]="n">{{ n }} / 5</option> }</select></div>
          <label class="check span2"><input type="checkbox" name="consent" [(ngModel)]="f.consent" /> The client agreed in writing to the publication of this quote with their name</label>
          <label class="check span2" [class.has-error]="errors()['published']"><input type="checkbox" name="published" [(ngModel)]="f.published" [disabled]="!f.consent" /> Published</label>
          @if (errors()['published']) { <small class="err span2">{{ errors()['published'] }}</small> }
          <div class="row end span2"><button type="button" class="btn ghost" (click)="quoteForm.set(null)">Cancel</button><button class="btn">Save</button></div>
        </form>
      </dd-modal>
    }`,
})
export default class ContentComponent {
  private api = inject(Api);
  private toasts = inject(Toasts);
  private confirm = inject(Confirm);
  session = inject(Session);
  cases = signal<CaseStudy[]>([]);
  quotes = signal<Testimonial[]>([]);
  caseForm = signal<CaseForm | null>(null);
  caseId = signal<number | null>(null);
  quoteForm = signal<QuoteForm | null>(null);
  quoteId = signal<number | null>(null);
  errors = signal<Record<string, string>>({});

  constructor() {
    void this.load();
  }

  private async load() {
    const [c, t] = await Promise.all([this.api.get<CaseStudy[]>("/api/case-studies"), this.api.get<Testimonial[]>("/api/testimonials")]);
    this.cases.set(c);
    this.quotes.set(t);
  }

  hasPrefix(p: string): string {
    return Object.entries(this.errors()).find(([k]) => k.startsWith(p))?.[1] ?? "";
  }

  editCase(c: CaseStudy | null) {
    this.errors.set({});
    this.caseId.set(c?.id ?? null);
    this.caseForm.set(c ? { ...c, services: c.services.join(", "), results: c.results.join("\n") } : emptyCase());
  }

  editQuote(t: Testimonial | null) {
    this.errors.set({});
    this.quoteId.set(t?.id ?? null);
    this.quoteForm.set(t ? { ...emptyQuote(), ...t } as QuoteForm : emptyQuote());
  }

  async saveCase(f: CaseForm) {
    this.errors.set({});
    const body = {
      ...f,
      services: f.services.split(",").map((s) => s.trim()).filter(Boolean),
      results: f.results.split("\n").map((s) => s.trim()).filter(Boolean),
      year: f.year ? Number(f.year) : null,
    };
    try {
      const id = this.caseId();
      await (id ? this.api.put(`/api/case-studies/${id}`, body) : this.api.post("/api/case-studies", body));
      this.caseForm.set(null);
      this.toasts.ok("Case study saved");
      await this.load();
    } catch (e) {
      if (e instanceof ApiError) this.errors.set(e.fields());
      this.toasts.error(e);
    }
  }

  async saveQuote(f: QuoteForm) {
    this.errors.set({});
    try {
      const id = this.quoteId();
      await (id ? this.api.put(`/api/testimonials/${id}`, f) : this.api.post("/api/testimonials", f));
      this.quoteForm.set(null);
      this.toasts.ok("Testimonial saved");
      await this.load();
    } catch (e) {
      if (e instanceof ApiError) this.errors.set(e.fields());
      this.toasts.error(e);
    }
  }

  async removeCase(c: CaseStudy) {
    if (!(await this.confirm.ask(`Delete the case study "${c.title}"?`))) return;
    await this.api.delete(`/api/case-studies/${c.id}`).catch((e) => this.toasts.error(e));
    await this.load();
  }

  async removeQuote(t: Testimonial) {
    if (!(await this.confirm.ask(`Delete the testimonial by ${t.author}?`))) return;
    await this.api.delete(`/api/testimonials/${t.id}`).catch((e) => this.toasts.error(e));
    await this.load();
  }
}
