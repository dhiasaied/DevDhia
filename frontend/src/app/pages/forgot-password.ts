import { Component, inject, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { Api } from "../core/api";
import { Site } from "../core/site";
import { TurnstileComponent } from "../shared/public";
import { LogoComponent } from "../shared/ui";

/** Password reset request. The answer is the same whether or not the account exists (no account enumeration). */
@Component({
  selector: "dd-forgot-password",
  imports: [FormsModule, RouterLink, LogoComponent, TurnstileComponent],
  template: `
    <main class="login-page" id="main">
      <form class="login-card" (ngSubmit)="submit()" novalidate>
        <dd-logo [big]="true" />
        <h1>Forgot your password?</h1>
        @if (done()) {
          <p role="status">{{ done() }}</p>
          <p class="mut small">The link is valid for 60 minutes and can be used once. Check your spam folder if nothing arrives.</p>
        } @else {
          <p class="mut small">Enter your back-office e-mail address and we will send you a link to choose a new password.</p>
          <div class="field"><label for="f-email">E-mail</label>
            <input id="f-email" name="email" type="email" autocomplete="username" required [(ngModel)]="email" /></div>
          @if (site.info(); as i) { <dd-turnstile [siteKey]="i.turnstileSiteKey" (token)="captcha.set($event)" /> }
          @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
          <button class="btn full" [disabled]="busy() || !email || !captcha()">{{ busy() ? 'Sending…' : 'Send the reset link' }}</button>
        }
        <a routerLink="/login" class="muted-link">← Back to sign in</a>
      </form>
    </main>`,
})
export default class ForgotPasswordComponent {
  private api = inject(Api);
  site = inject(Site);
  email = "";
  captcha = signal("");
  busy = signal(false);
  error = signal<string | null>(null);
  done = signal<string | null>(null);
  private turnstile = viewChild(TurnstileComponent);

  constructor() {
    void this.site.load();
  }

  async submit() {
    this.busy.set(true);
    this.error.set(null);
    try {
      const r = await this.api.post<{ message: string }>("/api/auth/forgot-password", { email: this.email, captcha: this.captcha() });
      this.done.set(r.message);
    } catch (e) {
      this.error.set((e as Error).message);
      this.turnstile()?.reset();
    } finally {
      this.busy.set(false);
    }
  }
}
