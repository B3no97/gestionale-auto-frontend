import { Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../../environments/environment';
import { PeriodoFiscaleService } from '../../fiscale/periodo-fiscale.service';
import { CommonModule } from '@angular/common';
import { RouterLink } from '@angular/router';
import { NzCardModule } from 'ng-zorro-antd/card';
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

import { PageHeaderComponent } from '../../../shared/page-header';
import { StatCardComponent } from '../../../shared/stat-card';

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [
    PageHeaderComponent, StatCardComponent,
    CommonModule, RouterLink, NzCardModule, NzGridModule, NzAlertModule,
    NzButtonModule, NzSpinModule, NzTagModule, NzIconModule, NzToolTipModule, NzEmptyModule
  ],
  templateUrl: './dashboard.html',
  styleUrls: ['./dashboard.scss']
})
export class DashboardComponent implements OnInit {
  private gestione = inject(GestioneService);
  private http = inject(HttpClient);
  private periodoFiscale = inject(PeriodoFiscaleService);
  attivitaAmministrative: { documenti: number; iva: number; liquidazioni: number; f24: number; vendite: number } | null = null;
  attivitaLoading = true;
  attivitaErrore = false;
  loading = true;
  errore = false;
  dati: DatiDashboard | null = null;
  oggi = new Date();

  ngOnInit(): void {
    void this.carica();
    void this.caricaAttivitaAmministrative();
  }

  async caricaAttivitaAmministrative(): Promise<void> {
    this.attivitaLoading = true;
    this.attivitaErrore = false;
    this.attivitaAmministrative = null;
    const { dal, al } = this.periodoFiscale.intervallo();
    try {
      const [documenti, coda, revisione, liquidazioni, movimentiF24] = await Promise.all([
        firstValueFrom(this.http.get<any[]>(environment.apiUrl + '/amministrazione/documenti')),
        firstValueFrom(this.http.get<any[]>(environment.apiUrl + '/amministrazione/importazioni/coda')),
        firstValueFrom(this.http.get<any>(environment.apiUrl + '/iva/revisione/documenti', { params: { dal, al } })),
        firstValueFrom(this.http.get<any[]>(environment.apiUrl + '/iva/liquidazioni-periodiche')),
        firstValueFrom(this.http.get<any[]>(environment.apiUrl + '/iva/f24'))
      ]);
      const documentiDaControllare = (documenti || []).filter(d => d.stato === 'BOZZA').length
        + (coda || []).filter(q => ['DA_REVISIONARE', 'ERRORE'].includes(q.stato)).length;
      const documentiIva = Array.isArray(revisione?.documenti) ? revisione.documenti : [];
      const ivaDaClassificare = documentiIva.filter((d: any) => d.statoRevisione === 'DA_CONFERMARE').length;
      const liquidazioniPeriodo = (liquidazioni || []).filter((l: any) =>
        l.prospetto?.dal === dal && l.prospetto?.al === al);
      const idsLiquidazioni = new Set(liquidazioniPeriodo.map((l: any) => l.id));
      const f24Periodo = (movimentiF24 || []).filter((m: any) =>
        (m.periodoDal === dal && m.periodoAl === al)
        || (m.liquidazioneId != null && idsLiquidazioni.has(m.liquidazioneId)));
      const venditeDaChiudere = documentiIva.filter((d: any) =>
        d.tipo === 'FATTURA_VENDITA' && !['CONFERMATA', 'CONFERMATA_STAGING'].includes(d.statoRevisione)).length;
      this.attivitaAmministrative = {
        documenti: documentiDaControllare,
        iva: ivaDaClassificare,
        liquidazioni: liquidazioniPeriodo.length,
        f24: f24Periodo.filter((m: any) => m.stato === 'DA_VERIFICARE').length,
        vendite: venditeDaChiudere
      };
    } catch (e) {
      console.error('Errore caricamento attività amministrative:', e);
      this.attivitaErrore = true;
      this.attivitaAmministrative = null;
    } finally {
      this.attivitaLoading = false;
    }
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
      const economia = this.gestione.economia();
      if (!economia) throw new Error('Dati economici non disponibili');
      this.dati = calcolaDashboard(
        this.gestione.autoList(), economia,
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

  tono(v: number): 'positive' | 'negative' {
    return v < 0 ? 'negative' : 'positive';
  }
}
