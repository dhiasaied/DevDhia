import { DOCUMENT } from "@angular/common";
import { Injectable, inject } from "@angular/core";
import { Meta, Title } from "@angular/platform-browser";
import { ActivatedRoute, NavigationEnd, Router } from "@angular/router";
import { filter } from "rxjs";

export interface SeoData {
  title: string;
  description: string;
  /** keep private pages out of search engines */
  noindex?: boolean;
}

const DEFAULT: SeoData = {
  title: "DevDhia — Fifty builders. One building. Press start.",
  description: "DevDhia is a 50-person software development company — web, mobile, desktop and games — presented as an explorable 3D building. Start your project today.",
};

/**
 * Per-route <title>, meta description, canonical URL, Open Graph and Twitter tags, from the route's `data.seo`.
 * Pages can override with set() (e.g. a case study's own title).
 */
@Injectable({ providedIn: "root" })
export class Seo {
  private meta = inject(Meta);
  private title = inject(Title);
  private doc = inject(DOCUMENT);
  private router = inject(Router);
  private route = inject(ActivatedRoute);

  init(): void {
    this.router.events.pipe(filter((e) => e instanceof NavigationEnd)).subscribe(() => {
      let r = this.route.snapshot;
      while (r.firstChild) r = r.firstChild;
      this.set((r.data["seo"] as SeoData | undefined) ?? DEFAULT);
    });
  }

  set(seo: Partial<SeoData>): void {
    const s = { ...DEFAULT, ...seo };
    const url = this.doc.location.origin + this.router.url.split(/[?#]/)[0];
    this.title.setTitle(s.title);
    this.meta.updateTag({ name: "description", content: s.description });
    this.meta.updateTag({ name: "robots", content: s.noindex ? "noindex, nofollow" : "index, follow" });
    this.meta.updateTag({ property: "og:title", content: s.title });
    this.meta.updateTag({ property: "og:description", content: s.description });
    this.meta.updateTag({ property: "og:url", content: url });
    this.meta.updateTag({ name: "twitter:title", content: s.title });
    this.meta.updateTag({ name: "twitter:description", content: s.description });
    let link = this.doc.head.querySelector<HTMLLinkElement>("link[rel=canonical]");
    if (!link) {
      link = this.doc.createElement("link");
      link.rel = "canonical";
      this.doc.head.appendChild(link);
    }
    link.href = url;
  }
}
