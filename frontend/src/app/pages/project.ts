import { Component, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { Api, ApiError } from "../core/api";
import { BUDGETS, PROJECT_TYPES } from "../core/domain";
import { LogoComponent } from "../shared/ui";

interface Form {
  name: string; email: string; company: string; projectType: string; budget: string; deadline: string;
  description: string; consent: boolean; website: string;
}

/** Public project request: validated, rate-limited and triaged by AI for the sales team. */
@Component({
  selector: "dd-project",
  imports: [FormsModule, RouterLink, LogoComponent],
  template: `
    <main class="project-page">
      <header class="page-top"><a routerLink="/" aria-label="Retour au bâtiment"><dd-logo /></a><a routerLink="/" class="muted-link">← Retour au bâtiment</a></header>
      <div class="project-grid">
        <section class="project-pitch">
          <p class="kicker">Démarrer un projet</p>
          <h1>Dites-nous ce que vous voulez construire.</h1>
          <p class="lead">Votre demande arrive au rez-de-chaussée, chez <b>Marketing &amp; ventes</b>. Elle est lue par un humain sous 48 h ouvrées, avec une première analyse de l'équipe à mobiliser.</p>
          <ol class="steps">
            <li><b>Ventes</b> · on vous rappelle et on clarifie le besoin</li>
            <li><b>Gestion de projet</b> · le projet est découpé en tâches</li>
            <li><b>Design → Dev → QA</b> · on construit, on teste</li>
            <li><b>Infrastructure</b> · on met en ligne et on surveille</li>
          </ol>
        </section>

        @if (reference()) {
          <section class="card success-card" aria-live="polite">
            <div class="check-anim" aria-hidden="true">✓</div>
            <h2>Demande envoyée</h2>
            <p>Votre référence : <code class="ref">{{ reference() }}</code></p>
            <p class="mut">Nous vous répondons à <b>{{ form.email }}</b>. Gardez cette référence pour nos échanges.</p>
            <a class="btn" routerLink="/">Retour au bâtiment</a>
          </section>
        } @else {
          <form class="card form-grid" (ngSubmit)="submit()" novalidate>
            <div class="field" [class.has-error]="errors()['name']">
              <label for="p-name">Votre nom *</label>
              <input id="p-name" name="name" autocomplete="name" [(ngModel)]="form.name" required maxlength="80" />
              @if (errors()['name']) { <small class="err">{{ errors()['name'] }}</small> }
            </div>
            <div class="field" [class.has-error]="errors()['email']">
              <label for="p-email">Email professionnel *</label>
              <input id="p-email" name="email" type="email" autocomplete="email" [(ngModel)]="form.email" required maxlength="180" />
              @if (errors()['email']) { <small class="err">{{ errors()['email'] }}</small> }
            </div>
            <div class="field">
              <label for="p-company">Entreprise</label>
              <input id="p-company" name="company" autocomplete="organization" [(ngModel)]="form.company" maxlength="120" />
            </div>
            <div class="field">
              <label for="p-deadline">Échéance souhaitée</label>
              <input id="p-deadline" name="deadline" placeholder="ex. juin 2027" [(ngModel)]="form.deadline" maxlength="40" />
            </div>
            <fieldset class="span2 chips">
              <legend>Type de projet</legend>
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
              <label for="p-desc">Votre projet *</label>
              <textarea id="p-desc" name="description" rows="6" [(ngModel)]="form.description" maxlength="4000"
                placeholder="Contexte, utilisateurs, fonctionnalités clés, plateformes, contraintes…"></textarea>
              <small class="hint">{{ form.description.length }}/4000 · 30 caractères minimum</small>
              @if (errors()['description']) { <small class="err">{{ errors()['description'] }}</small> }
            </div>
            <!-- honeypot: invisible to humans -->
            <div class="hp" aria-hidden="true"><label>Site web <input name="website" tabindex="-1" autocomplete="off" [(ngModel)]="form.website" /></label></div>
            <label class="check span2" [class.has-error]="errors()['consent']">
              <input type="checkbox" name="consent" [(ngModel)]="form.consent" />
              J'accepte que DevDhia utilise ces informations pour répondre à ma demande (analyse assistée par IA comprise). Aucune revente.
            </label>
            @if (errors()['consent']) { <small class="err span2">{{ errors()['consent'] }}</small> }
            @if (message()) { <p class="err span2" role="alert">{{ message() }}</p> }
            <div class="row end span2">
              <button class="btn lg" [disabled]="busy()">{{ busy() ? 'Envoi…' : 'Envoyer la demande' }}</button>
            </div>
          </form>
        }
      </div>
    </main>`,
})
export default class ProjectComponent {
  private api = inject(Api);
  types = Object.entries(PROJECT_TYPES);
  budgets = Object.entries(BUDGETS);
  form: Form = { name: "", email: "", company: "", projectType: "web", budget: "unknown", deadline: "", description: "", consent: false, website: "" };
  errors = signal<Record<string, string>>({});
  message = signal<string | null>(null);
  busy = signal(false);
  reference = signal<string | null>(null);

  async submit() {
    this.busy.set(true);
    this.errors.set({});
    this.message.set(null);
    try {
      const r = await this.api.post<{ reference: string }>("/api/leads", this.form);
      this.reference.set(r.reference);
    } catch (e) {
      if (e instanceof ApiError && e.details.length) this.errors.set(e.fields());
      else this.message.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
