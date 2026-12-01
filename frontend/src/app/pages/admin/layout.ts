import { Component, computed, inject } from "@angular/core";
import { Router, RouterLink, RouterLinkActive, RouterOutlet } from "@angular/router";
import { Session } from "../../core/api";
import { ROLE_LABELS, type Role } from "../../core/domain";
import { LogoComponent } from "../../shared/ui";

@Component({
  selector: "dd-admin-layout",
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LogoComponent],
  template: `
    <div class="admin">
      <a href="#main" class="skip">Aller au contenu</a>
      <aside class="admin-nav">
        <a routerLink="/" aria-label="DevDhia"><dd-logo /></a>
        <nav aria-label="Back-office">
          @for (l of links(); track l.to) {
            <a [routerLink]="l.to" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: l.to === '/admin' }">{{ l.label }}</a>
          }
        </nav>
        <div class="admin-user">
          <a routerLink="/" class="btn ghost sm full">Voir le bâtiment 3D</a>
          <p><b>{{ session.user()?.name }}</b><br /><span class="mut">{{ roleLabel() }}</span></p>
          <button class="btn ghost sm full" (click)="logout()">Se déconnecter</button>
        </div>
      </aside>
      <main id="main" class="admin-main" tabindex="-1"><router-outlet /></main>
    </div>`,
})
export default class AdminLayoutComponent {
  session = inject(Session);
  private router = inject(Router);
  private all: { to: string; label: string; min: Role }[] = [
    { to: "/admin", label: "Tableau de bord", min: "viewer" },
    { to: "/admin/projets", label: "Demandes de projet", min: "viewer" },
    { to: "/admin/equipe", label: "Équipe (50)", min: "viewer" },
    { to: "/admin/departements", label: "Départements", min: "viewer" },
    { to: "/admin/ecrans", label: "Écrans des salles", min: "viewer" },
    { to: "/admin/episodes", label: "Épisodes & scripts", min: "viewer" },
    { to: "/admin/utilisateurs", label: "Utilisateurs", min: "admin" },
    { to: "/admin/parametres", label: "Paramètres IA", min: "admin" },
    { to: "/admin/audit", label: "Journal d'audit", min: "admin" },
    { to: "/admin/compte", label: "Mon compte", min: "viewer" },
  ];
  links = computed(() => (this.session.user(), this.all.filter((l) => this.session.can(l.min))));
  roleLabel = computed(() => (this.session.user() ? ROLE_LABELS[this.session.user()!.role] : ""));

  async logout() {
    await this.session.logout();
    await this.router.navigateByUrl("/");
  }
}
