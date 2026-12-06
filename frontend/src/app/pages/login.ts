import { Component, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { ApiError, Session } from "../core/api";
import { LogoComponent } from "../shared/ui";

/** Back-office sign-in; accounts with two-factor authentication get a second step for the 6-digit code. */
@Component({
  selector: "dd-login",
  imports: [FormsModule, RouterLink, LogoComponent],
  template: `
    <main class="login-page" id="main">
      <form class="login-card" (ngSubmit)="submit()" novalidate>
        <dd-logo [big]="true" />
        <h1>Back-office</h1>
        @if (!needOtp()) {
          <div class="field"><label for="l-email">E-mail</label>
            <input id="l-email" name="email" type="email" autocomplete="username" required [(ngModel)]="email" /></div>
          <div class="field"><label for="l-pass">Password</label>
            <input id="l-pass" name="password" type="password" autocomplete="current-password" required [(ngModel)]="password" /></div>
        } @else {
          <p class="mut small">Enter the 6-digit code from your authenticator app, or one of your backup codes.</p>
          <div class="field"><label for="l-otp">Authentication code</label>
            <input id="l-otp" name="otp" inputmode="numeric" autocomplete="one-time-code" maxlength="11" required [(ngModel)]="otp" /></div>
        }
        @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
        <button class="btn full" [disabled]="busy() || !email || !password || (needOtp() && !otp.trim())">{{ busy() ? 'Signing in…' : needOtp() ? 'Verify' : 'Sign in' }}</button>
        @if (needOtp()) {
          <button type="button" class="linklike" (click)="needOtp.set(false); otp = ''; error.set(null)">Use another account</button>
        } @else {
          <a routerLink="/forgot-password" class="muted-link">Forgot your password?</a>
        }
        <a routerLink="/" class="muted-link">← Back to the building</a>
      </form>
    </main>`,
})
export default class LoginComponent {
  private session = inject(Session);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  email = "";
  password = "";
  otp = "";
  needOtp = signal(false);
  error = signal<string | null>(null);
  busy = signal(false);

  async submit() {
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.session.login(this.email, this.password, this.needOtp() ? this.otp.trim() : undefined);
      const back = this.route.snapshot.queryParamMap.get("next");
      // only same-app paths: no open redirect
      await this.router.navigateByUrl(back && back.startsWith("/") && !back.startsWith("//") ? back : "/admin");
    } catch (e) {
      if (e instanceof ApiError && e.code === "otp_required") {
        this.needOtp.set(true);
        queueMicrotask(() => document.getElementById("l-otp")?.focus());
      } else {
        this.error.set((e as Error).message);
        if (e instanceof ApiError && e.code === "otp_invalid") this.otp = "";
      }
    } finally {
      this.busy.set(false);
    }
  }
}
