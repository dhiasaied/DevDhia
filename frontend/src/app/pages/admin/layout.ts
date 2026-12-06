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
      <a href="#main" class="skip">Skip to content</a>
      <aside class="admin-nav">
        <a routerLink="/" aria-label="DevDhia"><dd-logo /></a>
        <nav aria-label="Back-office">
          @for (l of links(); track l.to) {
            <a [routerLink]="l.to" routerLinkActive="active" [routerLinkActiveOptions]="{ exact: l.to === '/admin' }">{{ l.label }}</a>
          }
        </nav>
        <div class="admin-user">
          <a routerLink="/" class="btn ghost sm full">View the 3D building</a>
          <p><b>{{ session.user()?.name }}</b><br /><span class="mut">{{ roleLabel() }}</span></p>
          <button class="btn ghost sm full" (click)="logout()">Sign out</button>
        </div>
      </aside>
      <main id="main" class="admin-main" tabindex="-1">
        @if (session.isAdmin() && !session.user()?.twoFactor) {
          <p class="banner warn" role="alert">Administrators must turn on two-factor authentication. <a routerLink="/admin/account">Set it up now</a> — other back-office pages stay locked until then.</p>
        }
        <router-outlet />
      </main>
    </div>`,
})
export default class AdminLayoutComponent {
  session = inject(Session);
  private router = inject(Router);
  private all: { to: string; label: string; min: Role }[] = [
    { to: "/admin", label: "Dashboard", min: "viewer" },
    { to: "/admin/requests", label: "Project requests", min: "viewer" },
    { to: "/admin/team", label: "Team (50)", min: "viewer" },
    { to: "/admin/departments", label: "Departments", min: "viewer" },
    { to: "/admin/screens", label: "Room screens", min: "viewer" },
    { to: "/admin/episodes", label: "Episodes & scripts", min: "viewer" },
    { to: "/admin/content", label: "Case studies & testimonials", min: "editor" },
    { to: "/admin/insights", label: "Traffic & AI usage", min: "admin" },
    { to: "/admin/users", label: "Users", min: "admin" },
    { to: "/admin/settings", label: "Settings", min: "admin" },
    { to: "/admin/audit", label: "Audit log", min: "admin" },
    { to: "/admin/account", label: "My account", min: "viewer" },
  ];
  links = computed(() => (this.session.user(), this.all.filter((l) => this.session.can(l.min))));
  roleLabel = computed(() => (this.session.user() ? ROLE_LABELS[this.session.user()!.role] : ""));

  async logout() {
    await this.session.logout();
    await this.router.navigateByUrl("/");
  }
}
