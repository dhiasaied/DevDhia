import { Component, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { toDataURL } from "qrcode";
import { Api, ApiError, Session } from "../../core/api";
import { Toasts } from "../../shared/ui";

interface TwoFactorStatus { enabled: boolean; required: boolean; backupCodesLeft: number }

@Component({
  selector: "dd-account",
  imports: [FormsModule],
  template: `
    <h1>My account</h1>
    <section class="card narrow">
      <dl class="kv"><dt>Name</dt><dd>{{ session.user()?.name }}</dd><dt>E-mail</dt><dd>{{ session.user()?.email }}</dd></dl>
    </section>

    <section class="card narrow" aria-labelledby="tfa-title">
      <h2 id="tfa-title">Two-factor authentication</h2>
      @if (tfa(); as t) {
        @if (t.enabled) {
          <p><span class="pill ok">On</span> Sign-ins ask for a code from your authenticator app. Backup codes left: <b>{{ t.backupCodesLeft }}</b>.</p>
          @if (backupCodes().length) {
            <div class="backup-codes">
              <p><b>Save these backup codes now.</b> Each one works once if you lose your phone. They will not be shown again.</p>
              <ul class="mono">@for (c of backupCodes(); track c) { <li>{{ c }}</li> }</ul>
              <button class="btn ghost sm" type="button" (click)="copyCodes()">Copy the codes</button>
            </div>
          }
          @if (!t.required) {
            <form class="form-grid" (ngSubmit)="disable()">
              <div class="field"><label for="d-pass">Password</label><input id="d-pass" type="password" name="dpass" autocomplete="current-password" [(ngModel)]="disablePassword" /></div>
              <div class="field"><label for="d-code">Current 6-digit code</label><input id="d-code" name="dcode" inputmode="numeric" autocomplete="one-time-code" maxlength="6" [(ngModel)]="disableCode" /></div>
              <div class="row end span2"><button class="btn ghost danger-text" [disabled]="!disablePassword || !disableCode">Turn off two-factor authentication</button></div>
            </form>
          } @else {
            <p class="mut small">Two-factor authentication is mandatory for administrators and cannot be turned off.</p>
          }
        } @else {
          @if (t.required) { <p class="banner warn">Required for administrators: the back-office stays locked until it is on.</p> }
          @if (!setup()) {
            <p>Protect your account with a 6-digit code from an authenticator app (Google Authenticator, Microsoft Authenticator, 1Password, Bitwarden…).</p>
            <button class="btn" (click)="startSetup()">Set up two-factor authentication</button>
          } @else {
            <ol class="steps">
              <li>Scan this QR code with your authenticator app.</li>
              <li>Or enter this key manually: <code class="mono">{{ setup()!.secret }}</code></li>
              <li>Type the 6-digit code the app shows.</li>
            </ol>
            @if (qr()) { <img class="qr" [src]="qr()" width="200" height="200" alt="QR code to add DevDhia to your authenticator app" /> }
            <form class="row" (ngSubmit)="enable()">
              <label class="sr-only" for="e-code">6-digit code</label>
              <input id="e-code" name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" [(ngModel)]="code" />
              <button class="btn" [disabled]="code.length !== 6">Turn on</button>
            </form>
            @if (codeError()) { <p class="err small" role="alert">{{ codeError() }}</p> }
          }
        }
      }
    </section>

    <section class="card narrow">
      <h2>Change your password</h2>
      <form class="form-grid" (ngSubmit)="submit()">
        <div class="field span2" [class.has-error]="errors()['current']"><label for="ac">Current password</label><input id="ac" type="password" name="current" autocomplete="current-password" [(ngModel)]="current" /><small class="err">{{ errors()['current'] }}</small></div>
        <div class="field" [class.has-error]="errors()['next']"><label for="an">New password</label><input id="an" type="password" name="next" autocomplete="new-password" [(ngModel)]="next" aria-describedby="an-hint" /><small class="hint" id="an-hint">At least 12 characters, with an uppercase letter, a lowercase letter and a digit</small><small class="err">{{ errors()['next'] }}</small></div>
        <div class="field" [class.has-error]="errors()['confirm']"><label for="ak">Repeat the new password</label><input id="ak" type="password" name="confirm" autocomplete="new-password" [(ngModel)]="confirm" /><small class="err">{{ errors()['confirm'] }}</small></div>
        <div class="row end span2"><button class="btn" [disabled]="!current || !next">Change password</button></div>
      </form>
    </section>`,
})
export default class AccountComponent {
  private api = inject(Api);
  private toasts = inject(Toasts);
  session = inject(Session);
  current = "";
  next = "";
  confirm = "";
  code = "";
  disablePassword = "";
  disableCode = "";
  errors = signal<Record<string, string>>({});
  tfa = signal<TwoFactorStatus | null>(null);
  setup = signal<{ secret: string; uri: string } | null>(null);
  qr = signal<string | null>(null);
  codeError = signal<string | null>(null);
  backupCodes = signal<string[]>([]);

  constructor() {
    void this.loadTfa();
  }

  private async loadTfa() {
    this.tfa.set(await this.api.get<TwoFactorStatus>("/api/auth/2fa"));
  }

  async startSetup() {
    try {
      const s = await this.api.post<{ secret: string; uri: string }>("/api/auth/2fa/setup");
      this.setup.set(s);
      this.qr.set(await toDataURL(s.uri, { width: 200, margin: 1 }));
    } catch (e) {
      this.toasts.error(e);
    }
  }

  async enable() {
    this.codeError.set(null);
    try {
      const r = await this.api.post<{ backupCodes: string[] }>("/api/auth/2fa/enable", { code: this.code });
      this.backupCodes.set(r.backupCodes);
      this.setup.set(null);
      this.code = "";
      const u = this.session.user();
      if (u) this.session.user.set({ ...u, twoFactor: true });
      await this.loadTfa();
      this.toasts.ok("Two-factor authentication is on.");
    } catch (e) {
      this.codeError.set((e as Error).message);
    }
  }

  async disable() {
    try {
      await this.api.post("/api/auth/2fa/disable", { code: this.disableCode, password: this.disablePassword });
      this.disableCode = this.disablePassword = "";
      const u = this.session.user();
      if (u) this.session.user.set({ ...u, twoFactor: false });
      await this.loadTfa();
      this.toasts.ok("Two-factor authentication is off.");
    } catch (e) {
      this.toasts.error(e);
    }
  }

  copyCodes() {
    void navigator.clipboard?.writeText(this.backupCodes().join("\n")).then(() => this.toasts.ok("Backup codes copied"));
  }

  async submit() {
    this.errors.set({});
    if (this.next !== this.confirm) return this.errors.set({ confirm: "The two passwords do not match" });
    try {
      await this.api.post("/api/auth/password", { current: this.current, next: this.next });
      this.toasts.ok("Password changed. Your other sessions have been signed out.");
      this.current = this.next = this.confirm = "";
    } catch (e) {
      if (e instanceof ApiError) this.errors.set(e.fields());
      this.toasts.error(e);
    }
  }
}
