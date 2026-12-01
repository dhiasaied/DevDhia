import { inject } from "@angular/core";
import { Router, type CanActivateFn } from "@angular/router";
import { Session } from "./api";
import type { Role } from "./domain";

/** Route guard: signed in with at least `min`. The API enforces the same rule on every request. */
export const requireRole = (min: Role): CanActivateFn => async (_route, state) => {
  const session = inject(Session);
  const router = inject(Router);
  await session.load();
  if (!session.user()) return router.createUrlTree(["/connexion"], { queryParams: { retour: state.url } });
  if (!session.can(min)) return router.createUrlTree(["/admin"]);
  return true;
};
