import { Component, ElementRef, inject, signal, viewChild } from "@angular/core";
import { FormsModule } from "@angular/forms";
import { RouterLink } from "@angular/router";
import { Api, ApiError } from "../core/api";
import { TPipe } from "../core/i18n";
import { Site } from "../core/site";
import { TurnstileComponent } from "./public";

interface Msg { role: "user" | "assistant"; content: string; cta?: "project" | "contact" | null }

/** The public AI assistant: answers questions about DevDhia and guides visitors to the project form. */
@Component({
  selector: "dd-assistant",
  imports: [FormsModule, RouterLink, TPipe, TurnstileComponent],
  host: { "(document:keydown.escape)": "open.set(false)" },
  template: `
    @if (site.info()?.assistant) {
      @if (!open()) {
        <button class="assistant-fab" (click)="toggle()" [attr.aria-label]="'Open the DevDhia assistant' | t">
          <span aria-hidden="true">✦</span> {{ 'Ask DevDhia' | t }}
        </button>
      } @else {
        <section class="assistant" role="dialog" aria-modal="false" [attr.aria-label]="'DevDhia assistant' | t">
          <header>
            <div><b>{{ 'DevDhia assistant' | t }}</b><span class="mut small">{{ 'AI · answers can be imperfect' | t }}</span></div>
            <button class="icon-btn" (click)="open.set(false)" [attr.aria-label]="'Close' | t">✕</button>
          </header>
          <div class="a-log" #log aria-live="polite">
            <p class="a-msg assistant">{{ 'Hi! Ask me about our services — web, mobile, desktop, games — or how a project works. Please don\\'t share personal data here.' | t }}</p>
            @for (m of messages(); track $index) {
              <p class="a-msg" [class.user]="m.role === 'user'" [class.assistant]="m.role === 'assistant'">{{ m.content }}</p>
              @if (m.cta === 'project') { <a class="btn sm a-cta" routerLink="/project" (click)="open.set(false)">{{ 'Start a project' | t }} →</a> }
              @if (m.cta === 'contact') { <a class="btn sm a-cta" routerLink="/contact" (click)="open.set(false)">{{ 'Contact the team' | t }} →</a> }
            }
            @if (busy()) { <p class="a-msg assistant typing" [attr.aria-label]="'The assistant is typing' | t"><span></span><span></span><span></span></p> }
            @if (error()) { <p class="err small" role="alert">{{ error() }}</p> }
          </div>
          @if (needsCaptcha()) {
            <dd-turnstile [siteKey]="site.info()!.turnstileSiteKey" (token)="captcha = $event" />
          }
          <form class="a-input" (ngSubmit)="send()">
            <label class="sr-only" for="a-q">{{ 'Your question' | t }}</label>
            <input id="a-q" name="q" [(ngModel)]="draft" maxlength="800" autocomplete="off" [placeholder]="'Type your question…' | t" [disabled]="busy() || messages().length >= 12" />
            <button class="btn sm" [disabled]="busy() || !draft.trim() || (needsCaptcha() && !captcha)">{{ 'Send' | t }}</button>
          </form>
        </section>
      }
    }`,
})
export class AssistantComponent {
  private api = inject(Api);
  site = inject(Site);
  open = signal(false);
  busy = signal(false);
  error = signal<string | null>(null);
  messages = signal<Msg[]>([]);
  needsCaptcha = signal(true);
  draft = "";
  captcha = "";
  private log = viewChild<ElementRef<HTMLElement>>("log");

  constructor() {
    void this.site.load();
  }

  toggle(): void {
    this.open.set(true);
    queueMicrotask(() => document.getElementById("a-q")?.focus());
  }

  async send(): Promise<void> {
    const q = this.draft.trim();
    if (!q) return;
    this.error.set(null);
    this.messages.update((m) => [...m, { role: "user", content: q }]);
    this.draft = "";
    this.busy.set(true);
    this.scroll();
    try {
      const history = this.messages().map(({ role, content }) => ({ role, content }));
      const r = await this.api.post<{ reply: string; cta: Msg["cta"] }>("/api/public/assistant", { messages: history, captcha: this.captcha });
      this.needsCaptcha.set(false);
      this.messages.update((m) => [...m, { role: "assistant", content: r.reply, cta: r.cta }]);
    } catch (e) {
      // keep the question so the visitor can retry
      this.messages.update((m) => m.slice(0, -1));
      this.draft = q;
      this.error.set(e instanceof ApiError ? e.message : String(e));
      if (e instanceof ApiError && e.code === "captcha_failed") this.needsCaptcha.set(true);
    } finally {
      this.busy.set(false);
      this.captcha = "";
      this.scroll();
    }
  }

  private scroll(): void {
    queueMicrotask(() => {
      const el = this.log()?.nativeElement;
      if (el) el.scrollTop = el.scrollHeight;
    });
  }
}
