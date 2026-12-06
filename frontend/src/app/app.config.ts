import { provideHttpClient, withFetch, withInterceptors } from "@angular/common/http";
import {
  type ApplicationConfig,
  ErrorHandler,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from "@angular/core";
import { provideRouter, withComponentInputBinding, withInMemoryScrolling } from "@angular/router";
import { routes } from "./app.routes";
import { apiInterceptor } from "./core/api";
import { Seo } from "./core/seo";
import { PageAnalytics, ReportingErrorHandler } from "./core/telemetry";

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    provideRouter(routes, withComponentInputBinding(), withInMemoryScrolling({ scrollPositionRestoration: "top", anchorScrolling: "enabled" })),
    provideHttpClient(withFetch(), withInterceptors([apiInterceptor])),
    { provide: ErrorHandler, useClass: ReportingErrorHandler },
    provideAppInitializer(() => {
      inject(Seo).init();
      inject(PageAnalytics).init();
    }),
  ],
};
