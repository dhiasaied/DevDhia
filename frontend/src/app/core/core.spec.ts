import { TestBed } from "@angular/core/testing";
import { provideRouter } from "@angular/router";
import { Meta, Title } from "@angular/platform-browser";
import { describe, expect, it } from "vitest";
import { I18n } from "./i18n";
import { Seo } from "./seo";
import { Site } from "./site";

describe("i18n", () => {
  it("returns English source text and fills {placeholders}", () => {
    const i18n = TestBed.inject(I18n);
    expect(i18n.lang()).toBe("en");
    expect(i18n.dir()).toBe("ltr");
    expect(i18n.t("Start a project")).toBe("Start a project");
    expect(i18n.t("Floor {n} of {total}", { n: 2, total: 3 })).toBe("Floor 2 of 3");
    expect(i18n.t("Hello {who}")).toBe("Hello {who}");
  });
});

describe("Site contact details", () => {
  it("reassembles the e-mail only on demand from the reversed parts sent by the API", () => {
    const rev = (s: string) => [...s].reverse().join("");
    const contact = { email: { u: rev("dhiasaied733"), d: rev("gmail.com") }, whatsapp: null, linkedin: null };
    expect(JSON.stringify(contact)).not.toContain("dhiasaied733@gmail.com");
    expect(Site.email(contact)).toBe("dhiasaied733@gmail.com");
    expect(Site.email(null)).toBeNull();
    expect(Site.email({ email: null, whatsapp: null, linkedin: null })).toBeNull();
  });
});

describe("SEO tags", () => {
  it("sets title, description, robots, Open Graph and canonical", () => {
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const seo = TestBed.inject(Seo);
    seo.set({ title: "Services · DevDhia", description: "What we build.", noindex: true });
    const meta = TestBed.inject(Meta);
    expect(TestBed.inject(Title).getTitle()).toBe("Services · DevDhia");
    expect(meta.getTag('name="description"')?.content).toBe("What we build.");
    expect(meta.getTag('name="robots"')?.content).toBe("noindex, nofollow");
    expect(meta.getTag('property="og:title"')?.content).toBe("Services · DevDhia");
    expect(document.head.querySelector<HTMLLinkElement>("link[rel=canonical]")?.href).toMatch(/^http/);
  });
});
