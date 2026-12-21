import type { Routes } from "@angular/router";
import { requireRole } from "./core/guards";
import type { SeoData } from "./core/seo";

const seo = (title: string, description: string, noindex = false): { seo: SeoData } => ({ seo: { title, description, noindex } });
const priv = (title: string) => seo(`${title} · DevDhia`, "DevDhia back-office.", true);

export const routes: Routes = [
  {
    path: "",
    loadComponent: () => import("./pages/home"),
    data: seo(
      "DevDhia — Fifty builders. One building. Press start.",
      "DevDhia is a 50-person software development company — web, mobile, desktop and games — presented as an explorable 3D building. Start your project today.",
    ),
  },
  {
    path: "services",
    loadComponent: () => import("./pages/services"),
    data: seo("Services · DevDhia", "Web platforms, mobile apps, desktop software, video games, design, QA and infrastructure — what DevDhia's eleven departments build for you."),
  },
  {
    path: "work",
    loadComponent: () => import("./pages/work"),
    data: seo("Work & case studies · DevDhia", "Selected DevDhia projects: the challenge, what we built and the measurable results, plus what our clients say."),
  },
  { path: "work/:slug", loadComponent: () => import("./pages/case-study"), data: seo("Case study · DevDhia", "A DevDhia case study.") },
  {
    path: "project",
    loadComponent: () => import("./pages/project"),
    data: seo("Start a project · DevDhia", "Tell DevDhia about your web, mobile, desktop or game project. You get a reference number and a reply within two working days."),
  },
  {
    path: "contact",
    loadComponent: () => import("./pages/contact"),
    data: seo("Contact · DevDhia", "Contact DevDhia by e-mail, WhatsApp or LinkedIn, or send a project request."),
  },
  { path: "privacy", loadComponent: () => import("./pages/privacy"), data: seo("Privacy policy · DevDhia", "How DevDhia collects, uses, keeps and deletes personal data, and your rights under the GDPR.") },
  { path: "login", loadComponent: () => import("./pages/login"), data: priv("Sign in") },
  { path: "forgot-password", loadComponent: () => import("./pages/forgot-password"), data: priv("Forgot password") },
  { path: "reset-password", loadComponent: () => import("./pages/reset-password"), data: priv("Choose a new password") },
  { path: "reel/:id", canActivate: [requireRole("viewer")], loadComponent: () => import("./pages/reel"), data: priv("Reel") },
  {
    path: "admin",
    canActivate: [requireRole("viewer")],
    loadComponent: () => import("./pages/admin/layout"),
    children: [
      { path: "", loadComponent: () => import("./pages/admin/dashboard"), data: priv("Dashboard") },
      { path: "requests", loadComponent: () => import("./pages/admin/leads"), data: priv("Project requests") },
      { path: "team", loadComponent: () => import("./pages/admin/team"), data: priv("Team") },
      { path: "departments", loadComponent: () => import("./pages/admin/departments"), data: priv("Departments") },
      { path: "screens", loadComponent: () => import("./pages/admin/screens"), data: priv("Screens") },
      { path: "episodes", loadComponent: () => import("./pages/admin/episodes"), data: priv("Episodes") },
      { path: "episodes/:id", loadComponent: () => import("./pages/admin/episode-editor"), data: priv("Episode") },
      { path: "content", canActivate: [requireRole("editor")], loadComponent: () => import("./pages/admin/content"), data: priv("Case studies & testimonials") },
      { path: "users", canActivate: [requireRole("admin")], loadComponent: () => import("./pages/admin/users"), data: priv("Users") },
      { path: "settings", canActivate: [requireRole("admin")], loadComponent: () => import("./pages/admin/settings"), data: priv("Settings") },
      { path: "insights", canActivate: [requireRole("admin")], loadComponent: () => import("./pages/admin/insights"), data: priv("Traffic & AI usage") },
      { path: "audit", canActivate: [requireRole("admin")], loadComponent: () => import("./pages/admin/audit"), data: priv("Audit log") },
      { path: "account", loadComponent: () => import("./pages/admin/account"), data: priv("My account") },
    ],
  },
  { path: "**", loadComponent: () => import("./pages/not-found"), data: seo("Page not found · DevDhia", "This page does not exist.", true) },
];
