import { CommonModule } from '@angular/common';
import { Component, Input, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { PeriodoFiscaleService } from '../periodo-fiscale.service';

type PassoFiscale = 'periodo' | 'revisione' | 'registri' | 'liquidazione' | 'f24';

@Component({
  selector: 'app-fiscale-workspace-nav',
  standalone: true,
  imports: [CommonModule, RouterModule],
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

  get opzioniPeriodo(): { value: string; label: string }[] {
    const corrente = new Date();
    const annoCorrente = corrente.getFullYear();
    const trimestreCorrente = Math.floor(corrente.getMonth() / 3) + 1;
    const opzioni: { value: string; label: string }[] = [];
    for (let anno = annoCorrente - 2; anno <= annoCorrente + 1; anno++) {
      for (let trimestre = 1; trimestre <= 4; trimestre++) {
        opzioni.push({ value: `${anno}-T${trimestre}`, label: `T${trimestre} ${anno}` });
      }
    }
    const selezionato = this.periodo.periodo();
    if (!opzioni.some(o => o.value === selezionato)) {
      const [anno, trimestre] = selezionato.split('-T');
      opzioni.push({ value: selezionato, label: `T${trimestre} ${anno}` });
    }
    return opzioni.reverse();
  }

  cambiaPeriodo(valore: string): void {
    this.periodo.imposta(valore);
  }
}
