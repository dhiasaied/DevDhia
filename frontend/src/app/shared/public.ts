import { Component, ElementRef, type OnDestroy, effect, inject, input, output, signal, viewChild } from "@angular/core";
import { RouterLink, RouterLinkActive } from "@angular/router";
import { TPipe } from "../core/i18n";
import { Site, type PublicContact } from "../core/site";
import { LogoComponent } from "./ui";

/* ------------------------------------------------------------------ */
/* Cloudflare Turnstile (CAPTCHA)                                       */
/* ------------------------------------------------------------------ */

interface TurnstileApi {
  render(el: HTMLElement, opts: Record<string, unknown>): string;
  reset(id: string): void;
  remove(id: string): void;
}
declare global {
  interface Window { turnstile?: TurnstileApi }
}

let scriptLoading: Promise<void> | null = null;
function loadTurnstile(): Promise<void> {
  if (window.turnstile) return Promise.resolve();
  scriptLoading ??= new Promise<void>((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
    s.async = true;
    s.onload = () => resolve();
    s.onerror = () => { scriptLoading = null; reject(new Error("Turnstile failed to load")); };
    document.head.appendChild(s);
  });
  return scriptLoading;
}

/** Privacy-friendly CAPTCHA widget; emits a fresh token, or '' when it expires. */
@Component({
  selector: "dd-turnstile",
  imports: [TPipe],
  template: `
    <div class="turnstile" #box></div>
    @if (failed()) { <p class="err small" role="alert">{{ 'The security check could not load. Check your connection or ad blocker, then reload the page.' | t }}</p> }`,
})
export class TurnstileComponent implements OnDestroy {
  siteKey = input.required<string>();
  token = output<string>();
  failed = signal(false);
  private box = viewChild.required<ElementRef<HTMLElement>>("box");
  private widgetId: string | null = null;

  constructor() {
    effect(() => {
      const key = this.siteKey();
      const el = this.box().nativeElement;
      if (!key || this.widgetId) return;
      loadTurnstile()
        .then(() => {
          this.widgetId = window.turnstile!.render(el, {
            sitekey: key,
            theme: "dark",
            appearance: "interaction-only",
            callback: (t: string) => this.token.emit(t),
            "expired-callback": () => this.token.emit(""),
            "error-callback": () => this.token.emit(""),
          });
        })
        .catch(() => this.failed.set(true));
    });
  }

  /** Tokens are single-use: call after each submission. */
  reset(): void {
    if (this.widgetId) window.turnstile?.reset(this.widgetId);
    this.token.emit("");
  }

  ngOnDestroy(): void {
    if (this.widgetId) window.turnstile?.remove(this.widgetId);
  }
}

/* ------------------------------------------------------------------ */
/* Contact details (from the back-office settings)                      */
/* ------------------------------------------------------------------ */

/** E-mail (revealed on click, never present in the HTML), WhatsApp click-to-chat and LinkedIn. */
/* Contact icons: envelope (drawn to match), WhatsApp and LinkedIn logos from Simple Icons (CC0). 24×24, filled with currentColor. */
@Component({
  selector: "dd-contact-links",
  imports: [TPipe],
  template: `
    @if (contact(); as c) {
      <ul class="contact-links" [class.big]="big()">
        @if (c.email) {
          <li>
            <span class="ci" aria-hidden="true"><svg class="ci-svg" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true" focusable="false" data-icon="mail"><path d="M2 6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v.4l-10 6.25L2 6.4V6zm0 2.75V18a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V8.75l-9.47 5.92a1 1 0 0 1-1.06 0L2 8.75z"/></svg></span>
            @if (email(); as e) {
              <a [href]="'mailto:' + e">{{ e }}</a>
            } @else {
              <button type="button" class="linklike" (click)="reveal()">{{ 'Show e-mail address' | t }}</button>
            }
          </li>
        }
        @if (c.whatsapp) {
          <li><span class="ci" aria-hidden="true"><svg class="ci-svg" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true" focusable="false" data-icon="whatsapp"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413z"/></svg></span><a [href]="c.whatsapp.url" target="_blank" rel="noopener noreferrer">WhatsApp {{ c.whatsapp.display }}</a></li>
        }
        @if (c.linkedin) {
          <li><span class="ci" aria-hidden="true"><svg class="ci-svg" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" aria-hidden="true" focusable="false" data-icon="linkedin"><path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.75 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 4.455v6.286zM5.337 7.433a2.062 2.062 0 1 1 0-4.125 2.062 2.062 0 0 1 0 4.125zM7.119 20.452H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/></svg></span><a [href]="c.linkedin" target="_blank" rel="noopener noreferrer">LinkedIn</a></li>
        }
      </ul>
    }`,
})
export class ContactLinksComponent {
  private site = inject(Site);
  big = input(false);
  contact = signal<PublicContact | null>(null);
  email = signal<string | null>(null);

  constructor() {
    void this.site.load().then((i) => this.contact.set(i?.contact ?? null));
  }

  reveal(): void {
    this.email.set(Site.email(this.contact()));
  }
}

/* ------------------------------------------------------------------ */
/* Header for the content pages                                          */
/* ------------------------------------------------------------------ */

@Component({
  selector: "dd-site-header",
  imports: [RouterLink, RouterLinkActive, TPipe, LogoComponent],
  template: `
    <header class="site-header">
      <a routerLink="/" [attr.aria-label]="'DevDhia home' | t"><dd-logo /></a>
      <nav [attr.aria-label]="'Main' | t">
        <a routerLink="/services" routerLinkActive="active" ariaCurrentWhenActive="page">{{ 'Services' | t }}</a>
        <a routerLink="/work" routerLinkActive="active" ariaCurrentWhenActive="page">{{ 'Work' | t }}</a>
        <a routerLink="/contact" routerLinkActive="active" ariaCurrentWhenActive="page">{{ 'Contact' | t }}</a>
        <a class="btn sm" routerLink="/project">{{ 'Start a project' | t }}</a>
      </nav>
    </header>`,
})
export class SiteHeaderComponent {}

/* ------------------------------------------------------------------ */
/* Footer & cookie notice                                               */
/* ------------------------------------------------------------------ */

@Component({
  selector: "dd-footer",
  imports: [RouterLink, TPipe, LogoComponent, ContactLinksComponent],
  template: `
    <footer class="site-footer">
      <div class="f-brand">
        <dd-logo />
        <p class="mut small">{{ 'A 50-person software company: web, mobile, desktop and games.' | t }}</p>
      </div>
      <nav class="f-nav" [attr.aria-label]="'Footer' | t">
        <a routerLink="/">{{ 'The building' | t }}</a>
        <a routerLink="/services">{{ 'Services' | t }}</a>
        <a routerLink="/work">{{ 'Work' | t }}</a>
        <a routerLink="/project">{{ 'Start a project' | t }}</a>
        <a routerLink="/contact">{{ 'Contact' | t }}</a>
        <a routerLink="/privacy">{{ 'Privacy' | t }}</a>
      </nav>
      <div class="f-contact">
        <p class="f-title">{{ 'Contact' | t }}</p>
        <dd-contact-links />
      </div>
      <p class="f-legal mut small">© {{ year }} DevDhia · {{ 'No tracking cookies.' | t }}</p>
    </footer>`,
})
export class FooterComponent {
  year = new Date().getFullYear();
}

/**
 * Cookie notice. DevDhia sets no advertising or analytics cookies: only a strictly necessary session cookie
 * (sign-in, assistant security check), so no consent is required — the notice informs and links the policy.
 */
@Component({
  selector: "dd-cookie-notice",
  imports: [RouterLink, TPipe],
  template: `
    @if (visible()) {
      <div class="cookie-notice" role="region" [attr.aria-label]="'Cookie notice' | t">
        <p>{{ 'We only use a strictly necessary session cookie — no advertising or tracking cookies. Our visitor statistics are anonymous and cookie-free.' | t }}
          <a routerLink="/privacy">{{ 'Privacy policy' | t }}</a></p>
        <button class="btn sm" (click)="dismiss()">{{ 'Got it' | t }}</button>
      </div>
    }`,
})
export class CookieNoticeComponent {
  visible = signal(false);
  constructor() {
    try {
      this.visible.set(localStorage.getItem("dd_cookie_notice") !== "1");
    } catch {
      this.visible.set(true);
    }
  }
  dismiss(): void {
    try {
      localStorage.setItem("dd_cookie_notice", "1");
    } catch { /* private mode */ }
    this.visible.set(false);
  }
}
