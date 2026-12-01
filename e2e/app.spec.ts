import { expect, test, type Page } from "@playwright/test";

const email = process.env.DEVDHIA_EMAIL;
const password = process.env.DEVDHIA_PASSWORD;
const shots = process.env.E2E_SHOTS; // set to a folder to keep screenshots for review

async function snap(page: Page, name: string) {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png` });
}

test("home: intro, 3D building, team panel and room card", async ({ page }) => {
  await page.goto("/");
  await expect(page).toHaveTitle(/DevDhia/);
  await expect(page.getByRole("heading", { name: /Ce n.est pas un jeu vidéo/ })).toBeVisible();
  await expect(page.locator(".hq-canvas canvas")).toBeVisible({ timeout: 30_000 });
  await page.waitForTimeout(1500);
  await snap(page, "01-home-intro");
  await page.getByRole("button", { name: "Explorer le bâtiment" }).click();
  await expect(page.locator(".intro")).toHaveCount(0);
  await expect(page.locator(".team-panel li")).toHaveCount(11);
  await page.locator(".team-panel li button", { hasText: "Jeux" }).click();
  await expect(page.getByRole("heading", { name: "Studio Jeux" })).toBeVisible();
  await expect(page.locator(".room-card .people li")).toHaveCount(7);
  await page.waitForTimeout(1800);
  await snap(page, "02-home-room");
  await page.keyboard.press("Escape");
  await expect(page.locator(".room-card")).toHaveCount(0);
  await expect(page.getByText(/studio 50/i)).toHaveCount(0);
});

test("public project request with validation", async ({ page }) => {
  await page.goto("/projet");
  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  await expect(page.locator(".field.has-error").first()).toBeVisible();
  await page.getByLabel("Votre nom *").fill("Sana Ben Ali");
  await page.getByLabel("Email professionnel *").fill("sana@example.org");
  await page.getByLabel("Entreprise").fill("FitClub SA");
  await page.locator("label.chip", { hasText: "Application mobile" }).click();
  await page.locator("label.chip", { hasText: "30–80 k€" }).click();
  await page.getByLabel("Votre projet *").fill("Une application mobile de réservation pour nos 12 salles de sport, avec paiement en ligne et notifications.");
  await page.getByRole("checkbox").check();
  await snap(page, "03-project-form");
  await page.getByRole("button", { name: "Envoyer la demande" }).click();
  await expect(page.getByRole("heading", { name: "Demande envoyée" })).toBeVisible();
  await expect(page.locator(".ref")).toHaveText(/^DD-\d{5}$/);
  await snap(page, "04-project-sent");
});

test("back-office requires a login", async ({ page }) => {
  await page.goto("/admin");
  await expect(page).toHaveURL(/\/connexion/);
  await page.getByLabel("Email").fill("nobody@devdhia.local");
  await page.getByLabel("Mot de passe").fill("wrong-password");
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("alert")).toContainText("incorrect");
});

test.describe("signed in", () => {
  test.skip(!email || !password, "run bin/console app:user:create … --write-env=../.env.e2e first");

  test.beforeEach(async ({ page }) => {
    await page.goto("/connexion");
    await page.getByLabel("Email").fill(email!);
    await page.getByLabel("Mot de passe").fill(password!);
    await page.getByRole("button", { name: "Se connecter" }).click();
    await expect(page).toHaveURL(/\/admin$/);
  });

  test("dashboard, project requests and admin pages", async ({ page }) => {
    await expect(page.locator(".kpi").first()).toContainText("50/50");
    await snap(page, "05-dashboard");
    await page.getByRole("link", { name: "Demandes de projet" }).click();
    await expect(page.locator(".lead-list li").first()).toContainText("Sana");
    await snap(page, "06-leads");
    for (const [link, heading] of [["Utilisateurs", "Utilisateurs"], ["Paramètres IA", "Paramètres IA"], ["Journal d'audit", "Journal d'audit"], ["Équipe (50)", "Équipe"]]) {
      await page.getByRole("link", { name: link }).click();
      await expect(page.getByRole("heading", { level: 1, name: new RegExp(heading) })).toBeVisible();
    }
    await expect(page.locator("tbody tr")).toHaveCount(50);
  });

  test("pilot episode: all quality checks pass and the reel plays", async ({ page }) => {
    await page.getByRole("link", { name: "Épisodes & scripts" }).click();
    await expect(page.locator("tbody tr")).toHaveCount(16);
    await page.getByRole("link", { name: "Ce n'est pas un jeu vidéo" }).click();
    await expect(page.locator(".checks li.ok")).toHaveCount(9);
    await expect(page.locator(".table.shots tbody tr")).toHaveCount(13);
    await expect(page.locator(".ai-panel")).toContainText(/IA non configurée|Modèle :/);
    await snap(page, "07-episode-editor");
    await page.getByRole("link", { name: "▶ Prévisualiser le reel" }).click();
    await expect(page.getByTestId("reel-frame").locator("canvas")).toBeVisible({ timeout: 30_000 });
    await expect(page.locator(".reel-onscreen")).not.toBeEmpty();
    await page.waitForTimeout(2500);
    await snap(page, "08-reel");
  });
});
