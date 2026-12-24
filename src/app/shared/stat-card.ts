import { Component, Input } from '@angular/core';

/** Riquadro KPI: etichetta, valore già formattato e note proiettate. */
@Component({
  selector: 'app-stat',
  standalone: true,
  template: `
    <span class="label">{{ label }}</span>
    <strong class="value" [class.positive]="tone === 'positive'" [class.negative]="tone === 'negative'">
      {{ loading ? '…' : value }}
    </strong>
    <div class="note"><ng-content></ng-content></div>
  `,
  styles: `
    :host {
      display: flex; flex-direction: column; gap: 4px; padding: 16px;
      background: var(--surface); border: 1px solid var(--line); border-radius: var(--radius);
    }
    .label { font-size: 13px; font-weight: 600; color: var(--muted); }
    .value { font-size: 26px; font-weight: 800; line-height: 1.2; letter-spacing: -0.02em; overflow-wrap: anywhere; }
    .note { font-size: 12px; color: var(--muted); }
    .note:empty { display: none; }
  `,
})
export class StatCardComponent {
  @Input({ required: true }) label = '';
  @Input() value: string | number | null = null;
  @Input() tone: 'positive' | 'negative' | null = null;
  @Input() loading = false;
}
