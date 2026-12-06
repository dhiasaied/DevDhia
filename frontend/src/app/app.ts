import { Component, inject } from "@angular/core";
import { toSignal } from "@angular/core/rxjs-interop";
import { NavigationEnd, Router, RouterOutlet } from "@angular/router";
import { filter, map } from "rxjs";
import { AssistantComponent } from "./shared/assistant";
import { CookieNoticeComponent, FooterComponent } from "./shared/public";
import { ConfirmComponent, ToastsComponent } from "./shared/ui";

@Component({
  selector: "app-root",
  imports: [RouterOutlet, ToastsComponent, ConfirmComponent, FooterComponent, CookieNoticeComponent, AssistantComponent],
  template: `
    <a class="skip-link" href="#main">Skip to content</a>
    <router-outlet />
    @if (isPublic()) {
      <dd-footer />
      <dd-assistant />
      <dd-cookie-notice />
    }
    <dd-toasts /><dd-confirm />`,
})
export class App {
  private router = inject(Router);
  /** Footer, assistant and cookie notice belong to the public site, not the back-office or the reel player. */
  isPublic = toSignal(
    this.router.events.pipe(
      filter((e): e is NavigationEnd => e instanceof NavigationEnd),
      map((e) => !/^\/(admin|reel)(\/|$|\?)/.test(e.urlAfterRedirects)),
    ),
    { initialValue: false },
  );
}
