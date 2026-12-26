import { Component, Input } from '@angular/core';
import { NzTagModule } from 'ng-zorro-antd/tag';

/** Stato del veicolo con lo stesso colore in ogni schermata. */
@Component({
  selector: 'app-stato-auto',
  standalone: true,
  imports: [NzTagModule],
  template: `
    <nz-tag [nzColor]="stato === 'Disponibile' ? 'green' : stato === 'Venduta' ? 'blue' : 'orange'">
      {{ stato }}
    </nz-tag>
  `,
})
export class StatoAutoComponent {
  @Input() stato: string | undefined = '';
}
