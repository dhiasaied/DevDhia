import { Component, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, RouterLink } from "@angular/router";
import { Api, ApiError } from "../core/api";
import { LogoComponent } from "../shared/ui";

/** Sets a new password from the single-use link sent by e-mail. */
@Component({
  selector: "dd-reset-password",
  imports: [FormsModule, RouterLink, LogoComponent],
  template: `
    <main class="login-page" id="main">
      <form class="login-card" (ngSubmit)="submit()" novalidate>
        <dd-logo [big]="true" />
        <h1>Choose a new password</h1>
        @if (done()) {
          <p role="status">Your password has been changed. You can now sign in.</p>
          <a class="btn full" routerLink="/login">Sign in</a>
        } @else if (!token) {
          <p class="err" role="alert">This link is incomplete. Request a new one.</p>
          <a class="btn full" routerLink="/forgot-password">Request a new link</a>
        } @else {
          <p class="mut small">At least 12 characters, with an uppercase letter, a lowercase letter and a digit.</p>
          <div class="field"><label for="r-pass">New password</label>
            <input id="r-pass" name="password" type="password" autocomplete="new-password" required [(ngModel)]="password" /></div>
          <div class="field"><label for="r-pass2">Repeat the new password</label>
            <input id="r-pass2" name="password2" type="password" autocomplete="new-password" required [(ngModel)]="password2" /></div>
          @if (password2 && password !== password2) { <p class="err small">The two passwords do not match.</p> }
          @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
          <button class="btn full" [disabled]="busy() || !password || password !== password2">{{ busy() ? 'Saving…' : 'Save the new password' }}</button>
          <a routerLink="/forgot-password" class="muted-link">Request a new link</a>
        }
      </form>
    </main>`,
})
export default class ResetPasswordComponent {
  private api = inject(Api);
  token = inject(ActivatedRoute).snapshot.queryParamMap.get("token") ?? "";
  password = "";
  password2 = "";
  busy = signal(false);
  error = signal<string | null>(null);
  done = signal(false);

  async submit() {
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.api.post("/api/auth/reset-password", { token: this.token, password: this.password });
      this.done.set(true);
    } catch (e) {
      this.error.set(e instanceof ApiError && e.details.length ? e.details.map((d) => d.message).join(" ") : (e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
