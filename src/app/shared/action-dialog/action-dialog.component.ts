import { CommonModule } from '@angular/common';
import { Component, Inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { NZ_MODAL_DATA, NzModalRef } from 'ng-zorro-antd/modal';
import { ActionDialogOptions } from './action-dialog.types';

@Component({
  selector: 'app-action-dialog',
  standalone: true,
  imports: [CommonModule, FormsModule],
  template: `
    <section class="action-dialog" role="dialog" aria-modal="true"
      [attr.aria-labelledby]="'action-dialog-title'"
      [attr.aria-describedby]="'action-dialog-description'" (keydown.escape)="cancel()">
      <h2 id="action-dialog-title">{{ data.title }}</h2>
      <p id="action-dialog-description">{{ data.description }}</p>
      <dl *ngIf="data.summary?.length" class="action-dialog-summary">
        <ng-container *ngFor="let item of data.summary">
          <dt>{{ item.label }}</dt><dd>{{ item.value }}</dd>
        </ng-container>
      </dl>
      <label *ngIf="data.dateLabel" for="action-dialog-date">{{ data.dateLabel }}</label>
      <input *ngIf="data.dateLabel" id="action-dialog-date" type="date" [(ngModel)]="date" (ngModelChange)="validationError = ''"
        [disabled]="loading">
      <label *ngIf="data.reasonRequired || data.reasonLabel" for="action-dialog-reason">
        {{ data.reasonLabel || 'Motivo' }}<span *ngIf="data.reasonRequired"> (obbligatorio)</span>
      </label>
      <textarea *ngIf="data.reasonRequired || data.reasonLabel" id="action-dialog-reason"
        [(ngModel)]="reason" (ngModelChange)="validationError = ''" [placeholder]="data.reasonPlaceholder || 'Descrivi il motivo dell’operazione'"
        [disabled]="loading" rows="4" maxlength="1000" autofocus></textarea>
      <p *ngIf="validationError" class="action-dialog-error" role="alert">{{ validationError }}</p>
      <p *ngIf="error" class="action-dialog-error" role="alert" aria-live="assertive">{{ error }}</p>
      <div class="action-dialog-actions">
        <button type="button" class="secondary" (click)="cancel()" [disabled]="loading" autofocus>Annulla</button>
        <button type="button" class="primary" (click)="confirm()" [disabled]="loading">
          {{ loading ? 'Operazione in corso…' : data.confirmLabel }}
        </button>
      </div>
    </section>
  `,
  styles: [`
    .action-dialog { display:grid; gap:12px; color:var(--text-primary, #202124); }
    .action-dialog h2 { margin:0; font-size:1.15rem; }
    .action-dialog p { margin:0; line-height:1.5; }
    .action-dialog-summary { display:grid; grid-template-columns:minmax(110px, .7fr) 1.3fr; gap:6px 12px; margin:0; padding:12px; background:var(--surface-muted, #f5f6f7); border-radius:8px; }
    .action-dialog-summary dt { font-weight:600; }
    .action-dialog-summary dd { margin:0; overflow-wrap:anywhere; }
    .action-dialog label { font-weight:600; }
    .action-dialog textarea,.action-dialog input { width:100%; min-width:0; padding:10px; border:1px solid #9ca3af; border-radius:6px; font:inherit; }
    .action-dialog-error { color:#b42318; }
    .action-dialog-actions { display:flex; justify-content:flex-end; flex-wrap:wrap; gap:8px; margin-top:8px; }
    @media(max-width:480px) { .action-dialog-summary { grid-template-columns:1fr; } .action-dialog-actions button { flex:1 1 100%; min-height:44px; } }
  `]
})
export class ActionDialogComponent {
  reason = '';
  date = '';
  loading = false;
  error = '';
  validationError = '';

  constructor(
    @Inject(NZ_MODAL_DATA) readonly data: ActionDialogOptions,
    private readonly modal: NzModalRef
  ) {
    this.reason = data.initialReason || '';
    this.date = data.initialDate || '';
  }

  cancel(): void { if (!this.loading) this.modal.close(false); }

  async confirm(): Promise<void> {
    if (this.loading) return;
    if (this.data.reasonRequired && !this.reason.trim()) {
      this.validationError = 'Inserisci un motivo prima di continuare.';
      return;
    }
    if (this.data.dateLabel && !this.date) {
      this.validationError = 'Seleziona una data valida.';
      return;
    }
    this.validationError = '';
    this.error = '';
    this.loading = true;
    try {
      await this.data.execute({ reason: this.reason.trim(), date: this.date });
      this.modal.close(true);
    } catch (error: any) {
      this.error = error?.error?.message || error?.message || 'Operazione non riuscita. Nessuna conferma è stata registrata.';
    } finally {
      this.loading = false;
    }
  }
}
