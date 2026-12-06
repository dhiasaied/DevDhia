import { Component, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Api, ApiError } from "../../core/api";
import { Toasts } from "../../shared/ui";

interface Limits { dailyBudgetUsd: number; assistantEnabled: boolean; assistantDailyMessages: number }
interface Contact { email: string; whatsapp: string; whatsappMessage: string; linkedin: string }
interface S { anthropicKey: string | null; keySource: "settings" | "env" | null; aiModel: string; limits: Limits; leadRetentionMonths: number; contact: Contact }

@Component({
  selector: "dd-settings",
  imports: [FormsModule],
  template: `
    <h1>Settings</h1>
    @if (s(); as s) {
      <section class="card narrow" aria-labelledby="ai-title">
        <h2 id="ai-title">AI (Claude by Anthropic)</h2>
        <p>DevDhia's AI studio writes reel scripts, captions and hooks, analyses project requests and powers the website assistant.</p>
        <dl class="kv">
          <dt>Current key</dt>
          <dd>
            @if (s.anthropicKey) { <code>{{ s.anthropicKey }}</code> <span class="mut">({{ s.keySource === 'env' ? 'environment variable' : 'encrypted in the database (libsodium)' }})</span> }
            @else { <span class="mut">none — AI features are off</span> }
          </dd>
        </dl>
        <form class="form-grid" (ngSubmit)="save(key ? { anthropicApiKey: key } : {})">
          <div class="field span2" [class.has-error]="errors()['anthropicApiKey']">
            <label for="sk">New Anthropic API key</label>
            <input id="sk" type="password" name="key" autocomplete="off" placeholder="sk-ant-…" [(ngModel)]="key" />
            <small class="hint">Never sent back in clear by the API.</small><small class="err">{{ errors()['anthropicApiKey'] }}</small>
          </div>
          <div class="field span2">
            <label for="sm">Model</label>
            <select id="sm" name="model" [(ngModel)]="form.aiModel">
              <option value="claude-opus-5-5">Claude Opus 5.5 (recommended)</option>
              <option value="claude-sonnet-5-5">Claude Sonnet 5.5 (faster, cheaper)</option>
              <option value="claude-haiku-5-5">Claude Haiku 5.5 (fastest, cheapest)</option>
              <option value="claude-fable-5-2">Claude Fable 5.2 (most capable)</option>
            </select>
          </div>
          <div class="field" [class.has-error]="errors()['dailyBudgetUsd']">
            <label for="sb">Daily AI budget (USD)</label>
            <input id="sb" type="number" name="budget" min="0" max="1000" step="0.5" [(ngModel)]="form.dailyBudgetUsd" />
            <small class="hint">AI calls stop for the day once the estimated cost reaches this amount. 0 turns AI off.</small>
          </div>
          <div class="field" [class.has-error]="errors()['assistantDailyMessages']">
            <label for="sam">Assistant messages per day</label>
            <input id="sam" type="number" name="amsg" min="0" max="100000" [(ngModel)]="form.assistantDailyMessages" />
          </div>
          <label class="check span2"><input type="checkbox" name="aen" [(ngModel)]="form.assistantEnabled" /> Show the AI assistant on the public website</label>
          <div class="field" [class.has-error]="errors()['leadRetentionMonths']">
            <label for="sr">Keep project requests for (months)</label>
            <input id="sr" type="number" name="ret" min="1" max="120" [(ngModel)]="form.leadRetentionMonths" />
            <small class="hint">Requests not marked "won" are deleted automatically after this period (GDPR).</small>
          </div>
          <div class="row end span2">
            @if (s.keySource === 'settings') { <button type="button" class="btn ghost danger-text" (click)="save({ clearApiKey: true })">Remove the key</button> }
            <button class="btn">Save</button>
          </div>
        </form>
      </section>

      <section class="card narrow" aria-labelledby="c-title">
        <h2 id="c-title">Contact details</h2>
        <p>Shown in the site footer, on the Contact page and after a project request. The e-mail address is never written into the page HTML.</p>
        <form class="form-grid" (ngSubmit)="saveContact()">
          <div class="field span2" [class.has-error]="cerrors()['email']">
            <label for="ce">E-mail (also receives new project requests)</label>
            <input id="ce" type="email" name="cemail" [(ngModel)]="contact.email" />
            <small class="err">{{ cerrors()['email'] }}</small>
          </div>
          <div class="field" [class.has-error]="cerrors()['whatsapp']">
            <label for="cw">WhatsApp number</label>
            <input id="cw" name="cwa" placeholder="+216 92 021 578" [(ngModel)]="contact.whatsapp" />
            <small class="err">{{ cerrors()['whatsapp'] }}</small>
          </div>
          <div class="field" [class.has-error]="cerrors()['linkedin']">
            <label for="cl">LinkedIn URL</label>
            <input id="cl" name="cli" placeholder="https://linkedin.com/in/…" [(ngModel)]="contact.linkedin" />
            <small class="err">{{ cerrors()['linkedin'] }}</small>
          </div>
          <div class="field span2">
            <label for="cm">Pre-filled WhatsApp message</label>
            <input id="cm" name="cmsg" maxlength="200" [(ngModel)]="contact.whatsappMessage" />
          </div>
          <div class="row end span2"><button class="btn">Save contact details</button></div>
        </form>
      </section>
    }`,
})
export default class SettingsComponent {
  private api = inject(Api);
  private toasts = inject(Toasts);
  s = signal<S | null>(null);
  errors = signal<Record<string, string>>({});
  cerrors = signal<Record<string, string>>({});
  key = "";
  form = { aiModel: "claude-opus-5-5", dailyBudgetUsd: 5, assistantEnabled: true, assistantDailyMessages: 300, leadRetentionMonths: 24 };
  contact: Contact = { email: "", whatsapp: "", whatsappMessage: "", linkedin: "" };

  constructor() {
    this.api.get<S>("/api/settings").then((s) => this.apply(s));
  }

  private apply(s: S) {
    this.s.set(s);
    this.form = { aiModel: s.aiModel, ...s.limits, leadRetentionMonths: s.leadRetentionMonths };
    this.contact = { ...s.contact };
  }

  async save(body: Record<string, unknown>) {
    this.errors.set({});
    try {
      this.apply(await this.api.put<S>("/api/settings", { ...this.form, ...body }));
      this.key = "";
      this.toasts.ok("Settings saved");
    } catch (e) {
      if (e instanceof ApiError) this.errors.set(e.fields());
      this.toasts.error(e);
    }
  }

  async saveContact() {
    this.cerrors.set({});
    try {
      this.apply(await this.api.put<S>("/api/settings/contact", this.contact));
      this.toasts.ok("Contact details saved");
    } catch (e) {
      if (e instanceof ApiError) this.cerrors.set(e.fields());
      this.toasts.error(e);
    }
  }
}
