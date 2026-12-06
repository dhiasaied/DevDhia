import { Component, inject, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { Api, ApiError } from "../core/api";
import { BUDGETS, PROJECT_TYPES } from "../core/domain";
import { Site } from "../core/site";
import { ContactLinksComponent, TurnstileComponent } from "../shared/public";
import { LogoComponent } from "../shared/ui";

interface Form {
  name: string; email: string; company: string; projectType: string; budget: string; deadline: string;
  description: string; consent: boolean; website: string;
}

/** Public project request: CAPTCHA-protected, rate-limited, confirmed by e-mail and triaged by AI in the background. */
@Component({
  selector: "dd-project",
  imports: [FormsModule, RouterLink, LogoComponent, TurnstileComponent, ContactLinksComponent],
  template: `
    <main class="project-page" id="main">
      <header class="page-top"><a routerLink="/" aria-label="DevDhia home"><dd-logo /></a><a routerLink="/" class="muted-link">← Back to the building</a></header>
      <div class="project-grid">
        <section class="project-pitch">
          <p class="kicker">Start a project</p>
          <h1>Tell us what you want to build.</h1>
          <p class="lead">Your request lands on the ground floor with <b>Marketing &amp; Sales</b>. A person reads it within two working days, together with a first estimate of the team it needs.</p>
          <ol class="steps">
            <li><b>Sales</b> · we call you back and clarify the brief</li>
            <li><b>Project Management</b> · the project is split into tasks</li>
            <li><b>Design → Development → QA</b> · we build and test</li>
            <li><b>Infrastructure</b> · we go live and keep watch</li>
          </ol>
        </section>

        @if (reference()) {
          <section class="card success-card" aria-live="polite">
            <div class="check-anim" aria-hidden="true">✓</div>
            <h2 tabindex="-1" id="sent-title">Request sent — thank you!</h2>
            <p>Your reference: <code class="ref">{{ reference() }}</code></p>
            <p class="mut">A confirmation is on its way to <b>{{ sentTo() }}</b>. Keep this reference for our conversations — we reply within two working days.</p>
            <h3 class="small-title">Want to talk sooner?</h3>
            <dd-contact-links [big]="true" />
            <div class="row">
              <a class="btn" routerLink="/">Back to the building</a>
              <a class="btn ghost" routerLink="/work">See our work</a>
            </div>
          </section>
        } @else {
          <form class="card form-grid" (ngSubmit)="submit()" novalidate aria-describedby="p-required">
            <p class="span2 mut small" id="p-required">Fields marked * are required.</p>
            <div class="field" [class.has-error]="errors()['name']">
              <label for="p-name">Your name *</label>
              <input id="p-name" name="name" autocomplete="name" [(ngModel)]="form.name" required maxlength="80"
                [attr.aria-invalid]="!!errors()['name']" [attr.aria-describedby]="errors()['name'] ? 'e-name' : null" />
              @if (errors()['name']) { <small class="err" id="e-name">{{ errors()['name'] }}</small> }
            </div>
            <div class="field" [class.has-error]="errors()['email']">
              <label for="p-email">Work e-mail *</label>
              <input id="p-email" name="email" type="email" autocomplete="email" [(ngModel)]="form.email" required maxlength="180"
                [attr.aria-invalid]="!!errors()['email']" [attr.aria-describedby]="errors()['email'] ? 'e-email' : null" />
              @if (errors()['email']) { <small class="err" id="e-email">{{ errors()['email'] }}</small> }
            </div>
            <div class="field">
              <label for="p-company">Company</label>
              <input id="p-company" name="company" autocomplete="organization" [(ngModel)]="form.company" maxlength="120" />
            </div>
            <div class="field">
              <label for="p-deadline">Target date</label>
              <input id="p-deadline" name="deadline" placeholder="e.g. June 2027" [(ngModel)]="form.deadline" maxlength="40" />
            </div>
            <fieldset class="span2 chips">
              <legend>Project type</legend>
              @for (t of types; track t[0]) {
                <label class="chip" [class.on]="form.projectType === t[0]">
                  <input type="radio" name="projectType" [value]="t[0]" [(ngModel)]="form.projectType" /> {{ t[1] }}
                </label>
              }
            </fieldset>
            <fieldset class="span2 chips">
              <legend>Budget</legend>
              @for (b of budgets; track b[0]) {
                <label class="chip" [class.on]="form.budget === b[0]">
                  <input type="radio" name="budget" [value]="b[0]" [(ngModel)]="form.budget" /> {{ b[1] }}
                </label>
              }
            </fieldset>
            <div class="field span2" [class.has-error]="errors()['description']">
              <label for="p-desc">Your project *</label>
              <textarea id="p-desc" name="description" rows="6" [(ngModel)]="form.description" maxlength="4000"
                [attr.aria-invalid]="!!errors()['description']" aria-describedby="p-desc-hint"
                placeholder="Context, users, key features, platforms, constraints…"></textarea>
              <small class="hint" id="p-desc-hint">{{ form.description.length }}/4000 · at least 30 characters</small>
              @if (errors()['description']) { <small class="err">{{ errors()['description'] }}</small> }
            </div>
            <!-- honeypot: invisible to humans -->
            <div class="hp" aria-hidden="true"><label>Website <input name="website" tabindex="-1" autocomplete="off" [(ngModel)]="form.website" /></label></div>
            <label class="check span2" [class.has-error]="errors()['consent']">
              <input type="checkbox" name="consent" [(ngModel)]="form.consent" />
              <span>I agree that DevDhia uses this information to answer my request, including an AI-assisted first analysis, as described in the
                <a routerLink="/privacy" target="_blank">privacy policy</a>. Never sold or shared for marketing.</span>
            </label>
            @if (errors()['consent']) { <small class="err span2">{{ errors()['consent'] }}</small> }
            @if (site.info(); as i) {
              <div class="span2"><dd-turnstile [siteKey]="i.turnstileSiteKey" (token)="captcha.set($event)" /></div>
            }
            @if (message()) { <p class="err span2" role="alert">{{ message() }}</p> }
            <div class="row end span2">
              <button class="btn lg" [disabled]="busy() || !captcha()">{{ busy() ? 'Sending…' : !captcha() ? 'Checking you are human…' : 'Send my request' }}</button>
            </div>
          </form>
        }
      </div>
    </main>`,
})
export default class ProjectComponent {
  private api = inject(Api);
  site = inject(Site);
  types = Object.entries(PROJECT_TYPES);
  budgets = Object.entries(BUDGETS);
  form: Form = { name: "", email: "", company: "", projectType: "web", budget: "unknown", deadline: "", description: "", consent: false, website: "" };
  errors = signal<Record<string, string>>({});
  message = signal<string | null>(null);
  busy = signal(false);
  captcha = signal("");
  reference = signal<string | null>(null);
  sentTo = signal("");
  private turnstile = viewChild(TurnstileComponent);

  constructor() {
    void this.site.load();
  }

  async submit() {
    this.busy.set(true);
    this.errors.set({});
    this.message.set(null);
    try {
      const r = await this.api.post<{ reference: string }>("/api/public/leads", { ...this.form, captcha: this.captcha() });
      this.sentTo.set(this.form.email);
      this.reference.set(r.reference);
      queueMicrotask(() => document.getElementById("sent-title")?.focus());
    } catch (e) {
      if (e instanceof ApiError && e.details.length) this.errors.set(e.fields());
      else this.message.set((e as Error).message);
      this.turnstile()?.reset(); // tokens are single-use
    } finally {
      this.busy.set(false);
    }
  }
}
