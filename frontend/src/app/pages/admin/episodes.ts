import { Component, inject, signal } from "@angular/core";
import { RouterLink } from "@angular/router";
import { Api } from "../../core/api";
import { EPISODE_STATUS_LABELS, FORMAT_LABELS, type Episode } from "../../core/domain";

@Component({
  selector: "dd-episodes",
  imports: [RouterLink],
  template: `
    <h1>The series: {{ list().length }} episodes</h1>
    <p class="mut">Plan cadence: 3 reels a week (Monday, Wednesday, Friday, between 6 and 8 pm).</p>
    <table class="table">
      <thead><tr><th scope="col">#</th><th scope="col">Title / content</th><th scope="col">Format</th><th scope="col">Status</th><th scope="col">Publish date</th><th scope="col">Shots</th><th><span class="sr-only">Actions</span></th></tr></thead>
      <tbody>
        @for (e of list(); track e.id) {
          <tr>
            <td class="mono">{{ e.number }}</td>
            <td><a [routerLink]="['/admin/episodes', e.id]"><b>{{ e.title }}</b></a><div class="mut small">{{ e.content }}</div></td>
            <td>{{ formats[e.format] }}</td>
            <td><span class="pill st-{{ e.status }}">{{ statuses[e.status] }}</span></td>
            <td class="mono">{{ e.publishDate ?? '—' }}</td>
            <td class="mono">{{ e.shotCount }}</td>
            <td class="actions">
              <a class="btn ghost sm" [routerLink]="['/admin/episodes', e.id]">Open</a>
              @if (e.shotCount) { <a class="btn ghost sm" [routerLink]="['/reel', e.id]">▶ Reel</a> }
            </td>
          </tr>
        }
      </tbody>
    </table>`,
})
export default class EpisodesComponent {
  private api = inject(Api);
  list = signal<Episode[]>([]);
  formats = FORMAT_LABELS;
  statuses = EPISODE_STATUS_LABELS;
  constructor() { this.api.get<Episode[]>("/api/episodes").then((l) => this.list.set(l)); }
}
