import { Injectable, Pipe, type PipeTransform, computed, inject, signal } from "@angular/core";

/**
 * Lightweight runtime i18n. Source strings are English and double as keys: `{{ 'Start a project' | t }}`.
 * Other languages are dictionaries mapping the English text to its translation; a missing entry falls back
 * to English. Placeholders use {name}: `{{ 'Floor {n}' | t: { n: 2 } }}`.
 */
export type Lang = "en";
export const LANGS: { code: Lang; label: string; dir: "ltr" | "rtl" }[] = [{ code: "en", label: "English", dir: "ltr" }];

const DICTIONARIES: Record<Lang, Record<string, string>> = { en: {} };

@Injectable({ providedIn: "root" })
export class I18n {
  readonly lang = signal<Lang>("en");
  readonly dir = computed(() => LANGS.find((l) => l.code === this.lang())?.dir ?? "ltr");

  t(text: string, params?: Record<string, string | number>): string {
    const out = DICTIONARIES[this.lang()][text] ?? text;
    return params ? out.replace(/\{(\w+)\}/g, (_, k: string) => String(params[k] ?? `{${k}}`)) : out;
  }
}

@Pipe({ name: "t", pure: false })
export class TPipe implements PipeTransform {
  private i18n = inject(I18n);
  transform(text: string, params?: Record<string, string | number>): string {
    return this.i18n.t(text, params);
  }
}
