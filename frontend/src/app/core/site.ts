import { Injectable, inject, signal } from "@angular/core";
import { Api } from "./api";

export interface PublicContact {
  /** e-mail split and reversed by the API: reassembled only on demand */
  email: { u: string; d: string } | null;
  whatsapp: { display: string; url: string } | null;
  linkedin: string | null;
}
export interface SiteInfo {
  contact: PublicContact;
  turnstileSiteKey: string;
  privacyVersion: string;
  retentionMonths: number;
  assistant: boolean;
}

/** Site-wide public information from the back-office settings (contact details, CAPTCHA key…). */
@Injectable({ providedIn: "root" })
export class Site {
  private api = inject(Api);
  readonly info = signal<SiteInfo | null>(null);
  private loading: Promise<SiteInfo | null> | null = null;

  load(): Promise<SiteInfo | null> {
    this.loading ??= this.api.get<SiteInfo>("/api/public/site")
      .then((i) => { this.info.set(i); return i; })
      .catch(() => { this.loading = null; return null; });
    return this.loading;
  }

  /** Builds the e-mail address only when a visitor asks for it (scrapers reading the HTML never see it). */
  static email(c: PublicContact | null | undefined): string | null {
    if (!c?.email) return null;
    const rev = (s: string) => [...s].reverse().join("");
    return `${rev(c.email.u)}@${rev(c.email.d)}`;
  }
}
