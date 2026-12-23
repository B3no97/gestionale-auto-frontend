import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzStatisticModule } from 'ng-zorro-antd/statistic';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzToolTipModule } from 'ng-zorro-antd/tooltip';
import { NzEmptyModule } from 'ng-zorro-antd/empty';
import { GestioneService } from '../gestione.service';
import { calcolaDashboard, DatiDashboard, LivelloAzione } from './dashboard-calcoli';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    CommonModule, RouterLink, NzCardModule, NzStatisticModule, NzGridModule, NzAlertModule,
    NzButtonModule, NzSpinModule, NzTagModule, NzIconModule, NzToolTipModule, NzEmptyModule
  ],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.scss']
})
export class DashboardComponent implements OnInit {
  private gestione = inject(GestioneService);

  loading = true;
  errore = false;
  dati: DatiDashboard | null = null;
  oggi = new Date();

  ngOnInit(): void {
    this.carica();
  }

  async carica(): Promise<void> {
    this.loading = true;
    this.errore = false;
    try {
      const [vetrine] = await Promise.all([
        this.gestione.loadAutoInVetrina(true),
        this.gestione.loadAuto(true),
        this.gestione.loadMovimenti()
      ]);
      this.dati = calcolaDashboard(
        this.gestione.autoList(), this.gestione.movimenti(),
        vetrine.filter(v => v.pubblicata).map(v => ({ autoId: v.autoId, prezzoVendita: v.prezzoVendita })),
        new Date()
      );
    } catch (e) {
      console.error('Errore caricamento dashboard:', e);
      this.dati = null;
      this.errore = true;
    } finally {
      this.loading = false;
    }
  }

  coloreLivello(l: LivelloAzione): string {
    return l === 'critico' ? 'red' : l === 'attenzione' ? 'orange' : 'blue';
  }

  etichettaLivello(l: LivelloAzione): string {
    return l === 'critico' ? 'Urgente' : l === 'attenzione' ? 'Da controllare' : 'Informativo';
  }

  coloreValore(v: number): string {
    return v < 0 ? '#ff4d4f' : '#389e0d';
  }
}
