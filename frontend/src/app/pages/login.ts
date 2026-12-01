import { Component, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { ActivatedRoute, Router, RouterLink } from "@angular/router";
import { Session } from "../core/api";
import { LogoComponent } from "../shared/ui";

@Component({
  selector: "dd-login",
  imports: [FormsModule, RouterLink, LogoComponent],
  template: `
    <main class="login-page">
      <form class="login-card" (ngSubmit)="submit()" novalidate>
        <dd-logo [big]="true" />
        <h1>Back-office</h1>
        <div class="field"><label for="l-email">Email</label>
          <input id="l-email" name="email" type="email" autocomplete="username" required [(ngModel)]="email" /></div>
        <div class="field"><label for="l-pass">Mot de passe</label>
          <input id="l-pass" name="password" type="password" autocomplete="current-password" required [(ngModel)]="password" /></div>
        @if (error()) { <p class="err" role="alert">{{ error() }}</p> }
        <button class="btn full" [disabled]="busy() || !email || !password">{{ busy() ? 'Connexion…' : 'Se connecter' }}</button>
        <a routerLink="/" class="muted-link">← Retour au bâtiment</a>
      </form>
    </main>`,
})
export default class LoginComponent {
  private session = inject(Session);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  email = "";
  password = "";
  error = signal<string | null>(null);
  busy = signal(false);

  async submit() {
    this.busy.set(true);
    this.error.set(null);
    try {
      await this.session.login(this.email, this.password);
      const back = this.route.snapshot.queryParamMap.get("retour");
      // only same-app paths: no open redirect
      await this.router.navigateByUrl(back && back.startsWith("/") && !back.startsWith("//") ? back : "/admin");
    } catch (e) {
      this.error.set((e as Error).message);
    } finally {
      this.busy.set(false);
    }
  }
}
