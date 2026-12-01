import { Component, ElementRef, Injectable, effect, inject, input, output, signal, viewChild } from "@angular/core";

/* ---------------- toasts ---------------- */
export interface Toast { id: number; kind: "ok" | "error"; text: string }

@Injectable({ providedIn: "root" })
export class Toasts {
  readonly items = signal<Toast[]>([]);
  ok(text: string) { this.push("ok", text); }
  error(e: unknown) { this.push("error", e instanceof Error ? e.message : String(e)); }
  drop(id: number) { this.items.update((l) => l.filter((t) => t.id !== id)); }
  private push(kind: Toast["kind"], text: string) {
    const id = Date.now() + Math.random();
    this.items.update((l) => [...l, { id, kind, text }]);
    setTimeout(() => this.drop(id), 4500);
  }
}

@Component({
  selector: "dd-toasts",
  template: `
    <div class="toasts" role="status" aria-live="polite">
      @for (t of toasts.items(); track t.id) {
        <button class="toast" [class.error]="t.kind === 'error'" (click)="toasts.drop(t.id)">{{ t.text }}</button>
      }
    </div>`,
})
export class ToastsComponent {
  toasts = inject(Toasts);
}

/* ---------------- modal ---------------- */
@Component({
  selector: "dd-modal",
  host: { "(document:keydown.escape)": "closed.emit()" },
  template: `
    <div class="modal-back" (mousedown)="$event.target === $event.currentTarget && closed.emit()">
      <div #box class="modal" [class.wide]="wide()" role="dialog" aria-modal="true" [attr.aria-label]="title()">
        <header>
          <h2>{{ title() }}</h2>
          <button class="icon-btn" type="button" (click)="closed.emit()" aria-label="Fermer">✕</button>
        </header>
        <ng-content />
      </div>
    </div>`,
})
export class ModalComponent {
  title = input.required<string>();
  wide = input(false);
  closed = output<void>();
  private box = viewChild.required<ElementRef<HTMLElement>>("box");
  private previous = document.activeElement as HTMLElement | null;

  constructor() {
    effect((onCleanup) => {
      const el = this.box().nativeElement;
      queueMicrotask(() => el.querySelector<HTMLElement>("input,select,textarea,button:not(.icon-btn)")?.focus());
      onCleanup(() => this.previous?.focus());
    });
  }
}

/* ---------------- confirm ---------------- */
@Injectable({ providedIn: "root" })
export class Confirm {
  readonly pending = signal<{ message: string; resolve: (v: boolean) => void } | null>(null);
  ask(message: string): Promise<boolean> {
    return new Promise((resolve) => this.pending.set({ message, resolve }));
  }
  close(v: boolean) {
    this.pending()?.resolve(v);
    this.pending.set(null);
  }
}

@Component({
  selector: "dd-confirm",
  imports: [ModalComponent],
  template: `
    @if (confirm.pending(); as p) {
      <dd-modal title="Confirmer" (closed)="confirm.close(false)">
        <p>{{ p.message }}</p>
        <div class="row end">
          <button class="btn ghost" (click)="confirm.close(false)">Annuler</button>
          <button class="btn danger" (click)="confirm.close(true)">Confirmer</button>
        </div>
      </dd-modal>
    }`,
})
export class ConfirmComponent {
  confirm = inject(Confirm);
}

/** The DevDhia wordmark: « Dev » + « Dhia » in the accent colour. */
@Component({
  selector: "dd-logo",
  template: `<span class="logo" [class.big]="big()"><span class="dev">Dev</span><span class="dhia">Dhia</span></span>`,
})
export class LogoComponent {
  big = input(false);
}
