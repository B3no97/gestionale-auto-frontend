import { CommonModule } from '@angular/common';
import { Component, Input } from '@angular/core';
import { RouterModule } from '@angular/router';

type PassoContabile = 'prima-nota' | 'partitario' | 'bilancio' | 'scadenze';

@Component({
  selector: 'app-contabilita-workspace-nav',
  standalone: true,
  imports: [CommonModule, RouterModule],
  templateUrl: './contabilita-workspace-nav.html',
  styleUrl: './contabilita-workspace-nav.scss'
})
export class ContabilitaWorkspaceNavComponent {
  @Input() activeStep: PassoContabile = 'prima-nota';
  readonly passi: { id: PassoContabile; label: string; path: string }[] = [
    { id: 'prima-nota', label: 'Prima nota', path: '/admin/contabilita/prima-nota' },
    { id: 'partitario', label: 'Partitari', path: '/admin/contabilita/partitari' },
    { id: 'bilancio', label: 'Bilancio', path: '/admin/contabilita/bilancio' },
    { id: 'scadenze', label: 'Scadenze', path: '/admin/contabilita/scadenze' }
  ];

  get indicePassoAttivo(): number {
    return this.passi.findIndex(p => p.id === this.activeStep);
  }
}
