import { Component, EventEmitter, Input, Output } from '@angular/core';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';

/** Intestazione unica di pagina: titolo, sottotitolo, ritorno opzionale e azioni proiettate. */
@Component({
  selector: 'app-page-header',
  standalone: true,
  imports: [NzButtonModule, NzIconModule],
  template: `
    @if (back) {
      <button nz-button nzType="default" type="button" aria-label="Indietro" (click)="backClick.emit()">
        <span nz-icon nzType="arrow-left"></span>
      </button>
    }
    <div class="titles">
      <h1>{{ heading }}</h1>
      @if (subtitle) { <p>{{ subtitle }}</p> }
    </div>
    <div class="actions"><ng-content></ng-content></div>
  `,
  styles: `
    :host { display: flex; flex-wrap: wrap; align-items: center; gap: 12px; }
    .titles { flex: 1 1 220px; min-width: 0; }
    h1 { margin: 0; font-size: 24px; font-weight: 800; line-height: 1.25; }
    p { margin: 2px 0 0; color: var(--muted); }
    .actions { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }
    .actions:empty { display: none; }
  `,
})
export class PageHeaderComponent {
  @Input({ required: true }) heading = '';
  @Input() subtitle = '';
  @Input() back = false;
  @Output() backClick = new EventEmitter<void>();
}
