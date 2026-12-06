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
@Component({
  selector: "dd-contact-links",
  imports: [TPipe],
  template: `
    @if (contact(); as c) {
      <ul class="contact-links" [class.big]="big()">
        @if (c.email) {
          <li>
            <span class="ci" aria-hidden="true">✉</span>
            @if (email(); as e) {
              <a [href]="'mailto:' + e">{{ e }}</a>
            } @else {
              <button type="button" class="linklike" (click)="reveal()">{{ 'Show e-mail address' | t }}</button>
            }
          </li>
        }
        @if (c.whatsapp) {
          <li><span class="ci" aria-hidden="true">💬</span><a [href]="c.whatsapp.url" target="_blank" rel="noopener noreferrer">WhatsApp {{ c.whatsapp.display }}</a></li>
        }
        @if (c.linkedin) {
          <li><span class="ci" aria-hidden="true">in</span><a [href]="c.linkedin" target="_blank" rel="noopener noreferrer">LinkedIn</a></li>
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
