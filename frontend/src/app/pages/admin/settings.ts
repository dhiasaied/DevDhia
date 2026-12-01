import { Component, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Api, ApiError } from "../../core/api";
import { Toasts } from "../../shared/ui";

interface S { anthropicKey: string | null; keySource: "settings" | "env" | null; aiModel: string }

@Component({
  selector: "dd-settings",
  imports: [FormsModule],
  template: `
    <h1>Paramètres IA</h1>
    <section class="card narrow">
      <p>Le studio IA de DevDhia écrit les scripts des reels, les légendes et les hooks, et analyse les demandes de projet. Il utilise Claude (Anthropic).</p>
      @if (s(); as s) {
        <dl class="kv">
          <dt>Clé actuelle</dt>
          <dd>
            @if (s.anthropicKey) { <code>{{ s.anthropicKey }}</code> <span class="mut">({{ s.keySource === 'env' ? "variable d'environnement" : 'chiffrée en base (libsodium)' }})</span> }
            @else { <span class="mut">aucune</span> }
          </dd>
        </dl>
        <form class="form-grid" (ngSubmit)="save(key ? { anthropicApiKey: key } : {})">
          <div class="field span2" [class.has-error]="errors()['anthropicApiKey']">
            <label for="sk">Nouvelle clé API Anthropic</label>
            <input id="sk" type="password" name="key" autocomplete="off" placeholder="sk-ant-…" [(ngModel)]="key" />
            <small class="hint">Jamais renvoyée en clair par l'API.</small><small class="err">{{ errors()['anthropicApiKey'] }}</small>
          </div>
          <div class="field span2">
            <label for="sm">Modèle</label>
            <select id="sm" name="model" [(ngModel)]="model">
              <option value="claude-opus-5-5">Claude Opus 5.5 (recommandé)</option>
              <option value="claude-sonnet-5-5">Claude Sonnet 5.5 (plus rapide, moins cher)</option>
              <option value="claude-fable-5-2">Claude Fable 5.2 (le plus capable)</option>
            </select>
          </div>
          <div class="row end span2">
            @if (s.keySource === 'settings') { <button type="button" class="btn ghost danger-text" (click)="save({ clearApiKey: true })">Supprimer la clé</button> }
            <button class="btn">Enregistrer</button>
          </div>
        </form>
      }
    </section>`,
})
export default class SettingsComponent {
  private api = inject(Api);
  private toasts = inject(Toasts);
  s = signal<S | null>(null);
  errors = signal<Record<string, string>>({});
  key = "";
  model = "claude-opus-5-5";

  constructor() {
    this.api.get<S>("/api/settings").then((s) => { this.s.set(s); this.model = s.aiModel; });
  }

  async save(body: Record<string, unknown>) {
    this.errors.set({});
    try {
      this.s.set(await this.api.put<S>("/api/settings", { aiModel: this.model, ...body }));
      this.key = "";
      this.toasts.ok("Paramètres enregistrés");
    } catch (e) {
      if (e instanceof ApiError) this.errors.set(e.fields());
      this.toasts.error(e);
    }
  }
}
