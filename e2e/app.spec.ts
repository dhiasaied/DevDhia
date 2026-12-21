import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Browser, type Page } from "@playwright/test";
import { totp } from "../scripts/totp.mjs";

const email = process.env.DEVDHIA_EMAIL;
const password = process.env.DEVDHIA_PASSWORD;
const totpSecret = process.env.DEVDHIA_TOTP_SECRET;
const shots = process.env.E2E_SHOTS; // set to a folder to keep screenshots for review

async function snap(page: Page, name: string) {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png` });
}

/** WCAG 2.1 AA automated checks (axe-core). The WebGL canvas is excluded: it has its own aria-label. */
async function expectAccessible(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"]).exclude("canvas").exclude("iframe").analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).join(", ")}`)).toEqual([]);
}

async function dismissCookies(page: Page) {
  const btn = page.getByRole("button", { name: "Got it" });
  if (await btn.isVisible().catch(() => false)) await btn.click();
}

test("home: English intro, 3D building, team panel and room card", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle("DevDhia — Fifty builders. One building. Press start.");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.getByRole("heading", { name: /Fifty builders\. One building\. Press start\./ })).toBeVisible();
  await expect(page.locator(".hq-canvas canvas")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await snap(page, "01-home-intro");
  await page.getByRole("button", { name: "Explore the building" }).click();
  await expect(page.locator(".intro")).toHaveCount(0);
  await expect(page.locator(".team-panel li")).toHaveCount(11);
  await page.locator(".team-panel li button", { hasText: "Games" }).click();
  await expect(page.getByRole("heading", { name: "Game Studio" })).toBeVisible();
  await expect(page.locator(".room-card .people li")).toHaveCount(7);
  await expect(page.locator(".room-card .people")).toContainText("Luis Acosta");
  await expect(page.locator(".room-card .people")).toContainText("Pablo Montoya");
  await expect(page.locator(".room-card .people")).not.toContainText(/Théo|Ilyes/);
  await page.waitForTimeout(1800);
  await snap(page, "02-home-room");
  await page.keyboard.press("Escape");
  await expect(page.locator(".room-card")).toHaveCount(0);
  await expect(page.getByText(/studio 50/i)).toHaveCount(0);
});

test("footer and contact page: WhatsApp, LinkedIn, e-mail revealed on click only", async ({ page }) => {
  await page.goto("/contact");
  await dismissCookies(page);
  await expect(page.getByRole("heading", { level: 1, name: "Let's talk about your project." })).toBeVisible();
  const main = page.locator("main");
  await expect(main.getByRole("link", { name: /WhatsApp \+216 92 021 578/ })).toHaveAttribute(
    "href", "https://wa.me/21692021578?text=Hello%20DevDhia%2C%20I%27d%20like%20to%20discuss%20a%20project");
  await expect(main.getByRole("link", { name: "LinkedIn" })).toHaveAttribute("href", "https://linkedin.com/in/saied-dhia");
  expect(await page.content()).not.toContain("dhiasaied733@gmail.com");
  await main.getByRole("button", { name: "Show e-mail address" }).click();
  await expect(main.getByRole("link", { name: "dhiasaied733@gmail.com" })).toHaveAttribute("href", "mailto:dhiasaied733@gmail.com");
  await expect(page.locator("dd-footer").getByRole("link", { name: /WhatsApp/ })).toBeVisible();
  await snap(page, "03-contact");
  await expectAccessible(page);
});

test("services, work, privacy pages, SEO tags, sitemap and robots", async ({ page, request }) => {
  await page.goto("/services");
  await expect(page).toHaveTitle("Services · DevDhia");
  await expect(page.locator(".service-grid li")).toHaveCount(11);
  await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", "Services · DevDhia");
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", /\/services$/);
  await dismissCookies(page);
  await expectAccessible(page);

  await page.getByRole("navigation", { name: "Main" }).getByRole("link", { name: "Work", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Case studies" })).toBeVisible();
  await expectAccessible(page);

  await page.goto("/privacy");
  await expect(page.getByRole("heading", { level: 1, name: /How DevDhia handles your personal data/ })).toBeVisible();
  await expect(page.getByText(/24 months/)).toBeVisible();
  await expectAccessible(page);

  await page.goto("/login");
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");

  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.ok()).toBeTruthy();
  expect(await sitemap.text()).toContain("/services</loc>");
  const robots = await (await request.get("/robots.txt")).text();
  expect(robots).toContain("Disallow: /admin");
  expect(robots).toContain("Sitemap:");
});

test("public project request: validation, CAPTCHA, reference and contact details", async ({ page }) => {
  await page.goto("/project");
  await dismissCookies(page);
  await expect(page.getByRole("heading", { name: "Tell us what you want to build." })).toBeVisible();
  // Turnstile test keys always pass: the button unlocks once the token arrives
  const send = page.getByRole("button", { name: "Send my request" });
  await expect(send).toBeEnabled({ timeout: 30_000 });
  await send.click();
  await expect(page.locator(".field.has-error").first()).toBeVisible();
  await expect(page.getByText("Please describe your project in at least 30 characters.")).toBeVisible();
  await page.getByLabel("Your name *").fill("Sana Ben Ali");
  await page.getByLabel("Work e-mail *").fill("sana@example.org");
  await page.getByLabel("Company").fill("FitClub SA");
  await page.locator("label.chip", { hasText: "Mobile app" }).click();
  await page.locator("label.chip", { hasText: "€30k–80k" }).click();
  await page.getByLabel("Your project *").fill("A booking mobile app for our 12 gyms, with online payment and push notifications.");
  await page.getByRole("checkbox").check();
  await snap(page, "04-project-form");
  await expect(send).toBeEnabled({ timeout: 30_000 }); // a fresh single-use token after the failed attempt
  await send.click();
  await expect(page.getByRole("heading", { name: "Request sent — thank you!" })).toBeVisible();
  await expect(page.locator(".ref")).toHaveText(/^DD-\d{5}$/);
  await expect(page.locator(".success-card").getByRole("link", { name: /WhatsApp/ })).toBeVisible();
  await expect(page.locator(".success-card").getByRole("button", { name: "Show e-mail address" })).toBeVisible();
  await snap(page, "05-project-sent");
  await expectAccessible(page);
});

test("back-office requires a login; wrong credentials are refused", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/login/);
  await page.getByLabel("E-mail").fill("nobody@devdhia.local");
  await page.getByLabel("Password").fill("wrong-password");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("alert")).toContainText("Incorrect email or password");
  await page.getByRole("link", { name: "Forgot your password?" }).click();
  await expect(page.getByRole("heading", { name: "Forgot your password?" })).toBeVisible();
});

/* ---------------- signed in (admin with TOTP 2FA) ---------------- */

let lastStep = -1;
/** Signs in through the UI. A TOTP code is single-use, so wait for a fresh 30 s step when needed. */
async function signIn(page: Page) {
  await page.goto("/login");
  await page.getByLabel("E-mail").fill(email!);
  await page.getByLabel("Password").fill(password!);
  await page.getByRole("button", { name: "Sign in" }).click();
  if (totpSecret) {
    await expect(page.getByLabel("Authentication code")).toBeVisible();
    let step = Math.floor(Date.now() / 30_000);
    if (step <= lastStep) {
      await page.waitForTimeout((lastStep + 1) * 30_000 - Date.now() + 500);
      step = lastStep + 1;
    }
    lastStep = step;
    await page.getByLabel("Authentication code").fill(totp(totpSecret));
    await page.getByRole("button", { name: "Verify" }).click();
  }
  await expect(page).toHaveURL(/\/admin$/);
}

async function adminPage(browser: Browser, state: string): Promise<Page> {
  const ctx = await browser.newContext({ storageState: state });
  return ctx.newPage();
}

test.describe("signed in", () => {
  test.skip(!email || !password, "run bin/console app:user:create … --with-2fa --write-env=../.env.e2e first");
  test.describe.configure({ mode: "serial" });
  const state = "test-results/admin-state.json";

  test("two-factor sign-in", async ({ page }) => {
    await signIn(page);
    await page.context().storageState({ path: state });
  });

  test("dashboard, project requests and admin pages", async ({ browser }) => {
    const page = await adminPage(browser, state);
    await page.goto("/admin");
    await expect(page.locator(".kpi").first()).toContainText("50/50");
    await snap(page, "06-dashboard");
    await page.getByRole("link", { name: "Project requests" }).click();
    await expect(page.locator(".lead-list li").first()).toContainText("Sana");
    await expect(page.locator(".lead-detail")).toContainText(/DD-\d{5}/);
    await expect(page.getByRole("button", { name: "Export data (JSON)" })).toBeVisible();
    await snap(page, "07-leads");
    for (const [link, heading] of [
      ["Users", "Users"], ["Settings", "Settings"], ["Audit log", "Audit log"], ["Traffic & AI usage", "Traffic & AI usage"],
      ["Case studies & testimonials", "Case studies & testimonials"], ["Team (50)", "Team"],
    ]) {
      await page.getByRole("link", { name: link, exact: true }).click();
      await expect(page.getByRole("heading", { level: 1, name: new RegExp(heading.replace("&", "&")) })).toBeVisible();
    }
    await expect(page.locator("tbody tr")).toHaveCount(50);
    await expect(page.locator("tbody")).toContainText("Alejandro Morales");
    await expect(page.locator("tbody")).toContainText("Patricia Lozano");
    await page.getByRole("link", { name: "My account", exact: true }).click();
    await expect(page.getByText("Two-factor authentication is mandatory for administrators")).toBeVisible();
  });

  test("contact details are editable settings and appear on the public site", async ({ browser }) => {
    const page = await adminPage(browser, state);
    await page.goto("/admin/settings");
    const linkedin = page.getByLabel("LinkedIn URL");
    await expect(linkedin).toHaveValue("https://linkedin.com/in/saied-dhia");
    await expect(page.getByLabel("WhatsApp number")).toHaveValue("+216 92 021 578");
    await linkedin.fill("not-a-url");
    await page.getByRole("button", { name: "Save contact details" }).click();
    await expect(page.getByText("Use a https://linkedin.com/… address.")).toBeVisible();
    await linkedin.fill("https://linkedin.com/in/saied-dhia");
    await page.getByRole("button", { name: "Save contact details" }).click();
    await expect(page.getByText("Contact details saved")).toBeVisible();
  });

  test("pilot episode: all quality checks pass and the reel plays", async ({ browser }) => {
    const page = await adminPage(browser, state);
    await page.goto("/admin/episodes");
    await expect(page.locator("tbody tr")).toHaveCount(16);
    await page.getByRole("link", { name: "Fifty builders. One building. Press start." }).click();
    await expect(page.locator(".checks li.ok")).toHaveCount(9);
    await expect(page.locator(".table.shots tbody tr")).toHaveCount(13);
    await expect(page.locator(".ai-panel")).toContainText(/AI is not configured|Model:/);
    await snap(page, "08-episode-editor");
    await page.getByRole("link", { name: "▶ Preview the reel" }).click();
    await expect(page.getByTestId("reel-frame").locator("canvas")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(".reel-onscreen")).not.toBeEmpty();
    await page.waitForTimeout(2500);
    await snap(page, "09-reel");
  });
});
