import { HttpClient, HttpErrorResponse, type HttpInterceptorFn } from "@angular/common/http";
import { Injectable, computed, inject, signal } from "@angular/core";
import { Router } from "@angular/router";
import { firstValueFrom } from "rxjs";
import type { Role, SessionUser } from "./domain";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string, public details: { path: string; message: string }[] = []) {
    super(message);
  }
  /** { path: message } for inline form errors */
  fields(): Record<string, string> {
    return Object.fromEntries(this.details.map((d) => [d.path, d.message]));
  }
}

/** Same-origin cookies + the custom header that the API's CSRF guard requires on writes. */
export const apiInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.url.startsWith("/api/") ? req.clone({ withCredentials: true, setHeaders: { "X-DevDhia": "1" } }) : req);

@Injectable({ providedIn: "root" })
export class Api {
  private http = inject(HttpClient);
  private router = inject(Router);

  async request<T>(method: string, url: string, body?: unknown): Promise<T> {
    try {
      return await firstValueFrom(this.http.request<T>(method, url, { body: body ?? undefined }));
    } catch (e) {
      if (e instanceof HttpErrorResponse) {
        const err = e.error?.error ?? {};
        const apiErr = new ApiError(e.status, err.code ?? "error", err.message ?? (e.status === 0 ? "The server cannot be reached. Check your connection." : `Error ${e.status}`), err.details ?? []);
        if (e.status === 401 && !url.startsWith("/api/auth/")) {
          inject_session_reset?.();
          void this.router.navigate(["/login"], { queryParams: { next: this.router.url } });
        }
        if (e.status === 403 && apiErr.code === "twofa_required" && !this.router.url.startsWith("/admin/account")) {
          void this.router.navigate(["/admin/account"], { queryParams: { setup2fa: 1 } });
        }
        throw apiErr;
      }
      throw e;
    }
  }
  get<T>(url: string) { return this.request<T>("GET", url); }
  post<T>(url: string, body?: unknown) { return this.request<T>("POST", url, body ?? {}); }
  put<T>(url: string, body: unknown) { return this.request<T>("PUT", url, body); }
  patch<T>(url: string, body: unknown) { return this.request<T>("PATCH", url, body); }
  delete<T>(url: string) { return this.request<T>("DELETE", url); }
}

let inject_session_reset: (() => void) | null = null;

const RANK: Record<Role, number> = { viewer: 1, editor: 2, admin: 3 };

@Injectable({ providedIn: "root" })
export class Session {
  private api = inject(Api);
  readonly user = signal<SessionUser | null>(null);
  readonly checked = signal(false);
  readonly isEditor = computed(() => this.can("editor"));
  readonly isAdmin = computed(() => this.can("admin"));

  constructor() {
    inject_session_reset = () => this.user.set(null);
  }

  can(min: Role): boolean {
    const u = this.user();
    return !!u && RANK[u.role] >= RANK[min];
  }

  async load(): Promise<void> {
    if (this.checked()) return;
    try {
      const { user } = await this.api.get<{ user: SessionUser | null }>("/api/auth/session");
      this.user.set(user);
    } catch {
      this.user.set(null);
    } finally {
      this.checked.set(true);
    }
  }

  async login(email: string, password: string, otp?: string): Promise<void> {
    const { user } = await this.api.post<{ user: SessionUser }>("/api/auth/login", otp ? { email, password, otp } : { email, password });
    this.user.set(user);
    this.checked.set(true);
  }

  async logout(): Promise<void> {
    await this.api.post("/api/auth/logout").catch(() => undefined);
    this.user.set(null);
  }
}
