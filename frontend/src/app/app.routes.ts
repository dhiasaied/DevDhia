import type { Routes } from "@angular/router";
import { requireRole } from "./core/guards";

export const routes: Routes = [
  { path: "", title: "DevDhia — la boîte de dev qui tient dans un écran", loadComponent: () => import("./pages/home") },
  { path: "projet", title: "Démarrer un projet · DevDhia", loadComponent: () => import("./pages/project") },
  { path: "connexion", title: "Connexion · DevDhia", loadComponent: () => import("./pages/login") },
  { path: "reel/:id", title: "Reel · DevDhia", canActivate: [requireRole("viewer")], loadComponent: () => import("./pages/reel") },
  {
    path: "admin",
    canActivate: [requireRole("viewer")],
    loadComponent: () => import("./pages/admin/layout"),
    children: [
      { path: "", title: "Tableau de bord · DevDhia", loadComponent: () => import("./pages/admin/dashboard") },
      { path: "projets", title: "Demandes de projet · DevDhia", loadComponent: () => import("./pages/admin/leads") },
      { path: "equipe", title: "Équipe · DevDhia", loadComponent: () => import("./pages/admin/team") },
      { path: "departements", title: "Départements · DevDhia", loadComponent: () => import("./pages/admin/departments") },
      { path: "ecrans", title: "Écrans · DevDhia", loadComponent: () => import("./pages/admin/screens") },
      { path: "episodes", title: "Épisodes · DevDhia", loadComponent: () => import("./pages/admin/episodes") },
      { path: "episodes/:id", title: "Épisode · DevDhia", loadComponent: () => import("./pages/admin/episode-editor") },
      { path: "utilisateurs", title: "Utilisateurs · DevDhia", canActivate: [requireRole("admin")], loadComponent: () => import("./pages/admin/users") },
      { path: "parametres", title: "Paramètres IA · DevDhia", canActivate: [requireRole("admin")], loadComponent: () => import("./pages/admin/settings") },
      { path: "audit", title: "Audit · DevDhia", canActivate: [requireRole("admin")], loadComponent: () => import("./pages/admin/audit") },
      { path: "compte", title: "Mon compte · DevDhia", loadComponent: () => import("./pages/admin/account") },
    ],
  },
  { path: "**", title: "Introuvable · DevDhia", loadComponent: () => import("./pages/not-found") },
];
