import { Component, OnInit, effect, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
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
import { environment } from '../../../../environments/environment';
import { PeriodoFiscaleService } from '../../fiscale/periodo-fiscale.service';

interface AvvisoFiscaleDashboard {
  id: string;
  titolo: string;
  descrizione: string;
  livello: 'critico' | 'attenzione' | 'informativo';
  azione: string;
  link: string;
  conteggio: number;
}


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
  readonly periodoFiscale = inject(PeriodoFiscaleService);
  private readonly apiUrl = environment.apiUrl;
  avvisiFiscali: AvvisoFiscaleDashboard[] = [];
  caricamentoFiscale = true;
  erroreFiscale = false;
  private ultimoPeriodoFiscale = '';
  private ultimaVersioneDati = -1;

  loading = true;
  errore = false;
  dati: DatiDashboard | null = null;
  oggi = new Date();

  constructor() {
    effect(() => {
      const periodo = this.periodoFiscale.periodo();
      const versione = this.periodoFiscale.versioneDati();
      if (this.ultimoPeriodoFiscale === '') {
        this.ultimoPeriodoFiscale = periodo;
        this.ultimaVersioneDati = versione;
        return;
      }
      if (periodo !== this.ultimoPeriodoFiscale || versione !== this.ultimaVersioneDati) {
        this.ultimoPeriodoFiscale = periodo;
        this.ultimaVersioneDati = versione;
        void this.caricaAvvisiFiscali();
      }
    });
  }

  cambiaPeriodoFiscale(valore: string): void {
    this.periodoFiscale.imposta(valore);
  }

  ngOnInit(): void {
    void this.carica();
    void this.caricaAvvisiFiscali();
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

  async caricaAvvisiFiscali(): Promise<void> {
    this.caricamentoFiscale = true;
    this.erroreFiscale = false;
    try {
      const periodo = this.periodoFiscale.intervallo();
      const [revisione, liquidazioni, f24] = await Promise.all([
        firstValueFrom(this.http.get<any>(this.apiUrl + '/iva/revisione/documenti', {
          params: { dal: periodo.dal, al: periodo.al }
        })),
        firstValueFrom(this.http.get<any[]>(this.apiUrl + '/iva/liquidazioni-periodiche')),
        firstValueFrom(this.http.get<any[]>(this.apiUrl + '/iva/f24'))
      ]);
      const documenti = revisione?.documenti || [];
      const daRevisionare = documenti.filter((d: any) => d.statoRevisione === 'DA_CONFERMARE').length;
      const snapshotObsoleti = documenti.filter((d: any) => d.snapshotStale === true).length;
      const righeNonQuadrate = documenti.reduce((totale: number, d: any) =>
        totale + (d.righe || []).filter((r: any) => r.calcoloCoerente === false).length, 0);
      const liquidazioniPeriodo = (liquidazioni || []).filter((l: any) =>
        l.prospetto?.dal === periodo.dal && l.prospetto?.al === periodo.al);
      const bozze = liquidazioniPeriodo.filter((l: any) => l.stato === 'BOZZA').length;
      const idsLiquidazioni = new Set(liquidazioniPeriodo.map((l: any) => l.id));
      const f24DaVerificare = (f24 || []).filter((m: any) =>
        m.stato === 'DA_VERIFICARE' && (idsLiquidazioni.has(m.liquidazioneId)
          || (m.periodoDal === periodo.dal && m.periodoAl === periodo.al))).length;

      const avvisi: AvvisoFiscaleDashboard[] = [];
      if (snapshotObsoleti) avvisi.push({
        id: 'snapshot-obsoleto', titolo: 'Snapshot IVA da rianalizzare',
        descrizione: \`\${snapshotObsoleti} documenti usano una versione parser/snapshot obsoleta. La revisione e gli scenari non devono trattarli come quadrati.\`,
        livello: 'critico', azione: 'Rianalizza gli XML archiviati', link: '/admin/fiscale/revisione-fatture', conteggio: snapshotObsoleti
      });
      if (righeNonQuadrate) avvisi.push({
        id: 'quadratura', titolo: 'Quadrature IVA da verificare',
        descrizione: `${righeNonQuadrate} righe del periodo presentano una differenza tra dettaglio e riepilogo.`,
        livello: 'critico', azione: 'Apri la revisione IVA', link: '/admin/fiscale/revisione-fatture', conteggio: righeNonQuadrate
      });
      if (daRevisionare) avvisi.push({
        id: 'revisione', titolo: 'Documenti in coda di revisione IVA',
        descrizione: `${daRevisionare} documenti attendono classificazione e controllo.`,
        livello: 'attenzione', azione: 'Esamina i documenti', link: '/admin/fiscale/revisione-fatture', conteggio: daRevisionare
      });
      if (bozze) avvisi.push({
        id: 'liquidazione', titolo: 'Liquidazioni ancora in bozza',
        descrizione: `${bozze} liquidazioni del trimestre non sono confermate e non costituiscono saldo ufficiale.`,
        livello: 'attenzione', azione: 'Apri il workspace liquidazione', link: '/admin/fiscale/liquidazione', conteggio: bozze
      });
      if (f24DaVerificare) avvisi.push({
        id: 'f24', titolo: 'Righe F24 da verificare',
        descrizione: `${f24DaVerificare} righe collegate al periodo attendono verifica.`,
        livello: 'informativo', azione: 'Apri F24', link: '/admin/fiscale/f24', conteggio: f24DaVerificare
      });
      this.avvisiFiscali = avvisi;
    } catch (e) {
      console.error('Errore caricamento alert fiscali:', e);
      this.avvisiFiscali = [];
      this.erroreFiscale = true;
    } finally {
      this.caricamentoFiscale = false;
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
