import { Component, inject, signal } from "@angular/core";
import { DatePipe, JsonPipe } from "@angular/common";
import { Api } from "../../core/api";
import type { AuditEntry } from "../../core/domain";

const PAGE = 50;

@Component({
  selector: "dd-audit",
  imports: [DatePipe, JsonPipe],
  template: `
    <h1>Audit log <span class="mut">({{ total() }})</span></h1>
    <table class="table">
      <thead><tr><th scope="col">Date</th><th scope="col">User</th><th scope="col">Action</th><th scope="col">Target</th><th scope="col">IP</th><th scope="col">Details</th></tr></thead>
      <tbody>
        @for (a of items(); track a.id) {
          <tr>
            <td class="mono small">{{ a.at | date: 'MMM d, y HH:mm:ss' }}</td>
            <td>{{ a.userEmail ?? '—' }}</td>
            <td><code [class.danger-text]="a.action.includes('failed') || a.action.includes('locked') || a.action.includes('throttled')">{{ a.action }}</code></td>
            <td>{{ a.target }}</td>
            <td class="mono small">{{ a.ip }}</td>
            <td class="mono small details" [title]="a.details | json">{{ a.details | json }}</td>
          </tr>
        }
      </tbody>
    </table>
    <div class="row">
      <button class="btn ghost sm" [disabled]="offset() === 0" (click)="go(offset() - page)">← Newer</button>
      <span class="mut">{{ offset() + 1 }}–{{ min(offset() + page, total()) }} / {{ total() }}</span>
      <button class="btn ghost sm" [disabled]="offset() + page >= total()" (click)="go(offset() + page)">Older →</button>
    </div>`,
})
export default class AuditComponent {
  private api = inject(Api);
  items = signal<AuditEntry[]>([]);
  total = signal(0);
  offset = signal(0);
  page = PAGE;
  min = Math.min;
  constructor() { this.go(0); }
  go(o: number) {
    this.offset.set(Math.max(0, o));
    this.api.get<{ total: number; items: AuditEntry[] }>(`/api/audit?limit=${PAGE}&offset=${this.offset()}`).then((r) => {
      this.items.set(r.items);
      this.total.set(r.total);
    });
  }
}
