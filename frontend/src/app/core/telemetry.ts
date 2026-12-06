import { HttpClient } from "@angular/common/http";
import { ErrorHandler, Injectable, inject } from "@angular/core";
import { NavigationEnd, Router } from "@angular/router";
import { filter } from "rxjs";

/**
 * Privacy-friendly page analytics: one anonymous hit per public page view. No cookies, no identifiers;
 * nothing is sent when the browser asks not to be tracked (Do-Not-Track / Global Privacy Control).
 */
@Injectable({ providedIn: "root" })
export class PageAnalytics {
  private http = inject(HttpClient);
  private router = inject(Router);

  init(): void {
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean; doNotTrack?: string };
    if (nav.doNotTrack === "1" || nav.globalPrivacyControl) return;
    this.router.events.pipe(filter((e): e is NavigationEnd => e instanceof NavigationEnd)).subscribe((e) => {
      const path = e.urlAfterRedirects.split(/[?#]/)[0];
      if (/^\/(admin|reel|reset-password|login)/.test(path)) return;
      this.http.post("/api/public/analytics", { path }).subscribe({ error: () => undefined });
    });
  }
}

/** Front-end error monitoring: uncaught errors are logged by the API (rate-limited, no personal data). */
@Injectable()
export class ReportingErrorHandler implements ErrorHandler {
  private http = inject(HttpClient);
  private sent = 0;

  handleError(error: unknown): void {
    console.error(error);
    if (this.sent >= 5) return; // at most a few reports per page load
    this.sent++;
    const e = error instanceof Error ? error : new Error(String(error));
    this.http.post("/api/public/client-errors", {
      message: e.message.slice(0, 500) || "Unknown error",
      path: location.pathname.slice(0, 300),
      stack: (e.stack ?? "").slice(0, 4000),
    }).subscribe({ error: () => undefined });
  }
}
