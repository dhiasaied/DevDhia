import { Component, inject, signal } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { Api, ApiError, Session } from "../../core/api";
import { Toasts } from "../../shared/ui";

@Component({
  selector: "dd-account",
  imports: [FormsModule],
  template: `
    <h1>Mon compte</h1>
    <section class="card narrow">
      <dl class="kv"><dt>Nom</dt><dd>{{ session.user()?.name }}</dd><dt>Email</dt><dd>{{ session.user()?.email }}</dd></dl>
      <h2>Changer le mot de passe</h2>
      <form class="form-grid" (ngSubmit)="submit()">
        <div class="field span2" [class.has-error]="errors()['current']"><label for="ac">Mot de passe actuel</label><input id="ac" type="password" name="current" autocomplete="current-password" [(ngModel)]="current" /><small class="err">{{ errors()['current'] }}</small></div>
        <div class="field" [class.has-error]="errors()['next']"><label for="an">Nouveau mot de passe</label><input id="an" type="password" name="next" autocomplete="new-password" [(ngModel)]="next" /><small class="hint">12 caractères min., majuscule, minuscule, chiffre</small><small class="err">{{ errors()['next'] }}</small></div>
        <div class="field" [class.has-error]="errors()['confirm']"><label for="ak">Confirmer</label><input id="ak" type="password" name="confirm" autocomplete="new-password" [(ngModel)]="confirm" /><small class="err">{{ errors()['confirm'] }}</small></div>
        <div class="row end span2"><button class="btn" [disabled]="!current || !next">Modifier</button></div>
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
  errors = signal<Record<string, string>>({});

  async submit() {
    this.errors.set({});
    if (this.next !== this.confirm) return this.errors.set({ confirm: "Les deux mots de passe diffèrent" });
    try {
      await this.api.post("/api/auth/password", { current: this.current, next: this.next });
      this.toasts.ok("Mot de passe modifié. Vos autres sessions ont été déconnectées.");
      this.current = this.next = this.confirm = "";
    } catch (e) {
      if (e instanceof ApiError) this.errors.set(e.fields());
      this.toasts.error(e);
    }
  }
}
