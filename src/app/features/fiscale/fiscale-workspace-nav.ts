import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Component, Input, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { PeriodoFiscaleService } from './periodo-fiscale.service';

type PassoFiscale = 'periodo' | 'revisione' | 'registri' | 'liquidazione' | 'f24';

@Component({
  selector: 'app-fiscale-workspace-nav',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './fiscale-workspace-nav.html',
  styleUrl: './fiscale-workspace-nav.scss'
})
export class FiscaleWorkspaceNavComponent {
  @Input() activeStep: PassoFiscale = 'periodo';
  readonly periodo = inject(PeriodoFiscaleService);
  readonly passi: { id: PassoFiscale; label: string; path: string }[] = [
    { id: 'periodo', label: 'Periodo', path: '/admin/fiscale/periodo' },
    { id: 'revisione', label: 'Revisione fatture', path: '/admin/fiscale/revisione-fatture' },
    { id: 'registri', label: 'Registri', path: '/admin/fiscale/registri' },
    { id: 'liquidazione', label: 'Liquidazione', path: '/admin/fiscale/liquidazione' },
    { id: 'f24', label: 'F24', path: '/admin/fiscale/f24' }
  ];

  get indicePassoAttivo(): number {
    return this.passi.findIndex(p => p.id === this.activeStep);
  }

  get opzioniPeriodo(): { value: string; label: string }[] { return this.periodo.opzioni; }

  cambiaPeriodo(valore: string): void {
    this.periodo.imposta(valore);
  }
}
