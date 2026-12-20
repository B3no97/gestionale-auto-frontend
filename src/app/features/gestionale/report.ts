// report.component.ts - COMPLETO E CORRETTO CON GRAFICI DINAMICI

import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzStatisticModule } from 'ng-zorro-antd/statistic';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzSegmentedModule } from 'ng-zorro-antd/segmented';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzEmptyModule } from 'ng-zorro-antd/empty';
import { NzToolTipModule } from 'ng-zorro-antd/tooltip';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { GestioneService, Auto, Movimento } from './gestione.service';
import { NgxChartsModule, LegendPosition } from '@swimlane/ngx-charts';
import { NzCollapseModule } from 'ng-zorro-antd/collapse'; // ✅ NUOVO
import * as XLSX from 'xlsx';

interface KPI {
  marginePeriodo: number;
  autoVendutePeriodo: number;
  marginePercentualeMedio: number;
  valoreStock: number;
  autoInStock: number;
  giacenzaMedia: number;
  autoFerme60: number;
}

interface DatiMensili {
  mese: string;
  margine: number;
  autoVendute: number;
  marginePercentuale: number;
  ricavi: number;
  costi: number;
}

interface AutoProblematica {
  auto: Auto;
  giorniGiacenza: number;
  costoTotale: number;
  immobilizzoCapitale: number;
}

interface TopAuto {
  marca: string;
  modello: string;
  targa: string;
  margine: number;
  marginePercentuale: number;
  giorniVendita: number;
  dataVendita: string;
  prezzoVendita: number;
  costoTotale: number;
}

interface VenditaCompleta {
  movimento: Movimento;
  auto: Auto;
  costoTotale: number;
  margine: number;
  marginePercentuale: number;
  giorniVendita: number;
  /** Nessun costo registrato per l'auto: il margine sarebbe pari al prezzo e non è attendibile */
  datiIncompleti: boolean;
}

@Component({
  selector: 'app-report',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    NzCardModule,
    NzStatisticModule,
    NzGridModule,
    NzAlertModule,
    NzTableModule,
    NzTagModule,
    NzIconModule,
    NzDividerModule,
    NzSegmentedModule,
    NzSpinModule,
    NzEmptyModule,
    NzToolTipModule,
    NzButtonModule,
    NzSelectModule,
    NgxChartsModule,
    NzCollapseModule
  ],
  templateUrl: './report.html',
  styleUrls: ['./report.scss']
})
export class ReportComponent implements OnInit {
  gestioneService = inject(GestioneService);
  router = inject(Router);
  
  loading = false;
  periodoSelezionato: 'mese' | 'trimestre' | 'anno' = 'mese';
  
  periodoOptions = ['mese', 'trimestre', 'anno'];

  // Finestra analizzata: periodo + anno (+ mese o trimestre). Vale per KPI, tabella ed esportazione.
  annoSelezionato = new Date().getFullYear();
  indicePeriodo = new Date().getMonth();
  anniDisponibili: number[] = [this.annoSelezionato];
  venditePeriodo: VenditaCompleta[] = [];
  venditeSenzaCosti = 0;
  readonly nomiMesi = ['Gennaio', 'Febbraio', 'Marzo', 'Aprile', 'Maggio', 'Giugno',
    'Luglio', 'Agosto', 'Settembre', 'Ottobre', 'Novembre', 'Dicembre'];
  
  kpi: KPI = {
    marginePeriodo: 0,
    autoVendutePeriodo: 0,
    marginePercentualeMedio: 0,
    valoreStock: 0,
    autoInStock: 0,
    giacenzaMedia: 0,
    autoFerme60: 0
  };

  datiMargineChart: any[] = [];
  datiAutoVenduteChart: any[] = [];
  datiMarginePercChart: any[] = [];
  datiDistribuzioneMargine: any[] = [];
  
  datiMensili: DatiMensili[] = [];
  
  topAutoVendute: TopAuto[] = [];
  worstAutoVendute: TopAuto[] = [];
  autoProblematiche: AutoProblematica[] = [];
  
  vendite: VenditaCompleta[] = [];
  movimentiVendita: Movimento[] = [];

  showXAxis = true;
  showYAxis = true;
  gradient = false;
  showLegend = false;
  showXAxisLabel = true;
  showYAxisLabel = true;
  yAxisLabelMargine = 'Margine (€)';
  yAxisLabelAuto = 'Auto Vendute';
  yAxisLabelPerc = 'Margine (%)';
  legendPosition: LegendPosition = LegendPosition.Below;
  
  colorScheme: any = {
    domain: ['#52c41a', '#1890ff', '#722ed1', '#faad14']
  };
  
  colorSchemePie: any = {
    domain: ['#ff4d4f', '#faad14', '#52c41a', '#1890ff']
  };

  ngOnInit(): void {
    this.loadDashboard();
  }

  async loadDashboard(): Promise<void> {
    this.loading = true;
    try {
      await this.gestioneService.loadAuto();
      await this.gestioneService.loadMovimenti();
      
      // Include anche "Vendita con Permuta": prima queste vendite sparivano dal report
      this.movimentiVendita = this.gestioneService.movimenti()
        .filter(m => m.tipo === 'Ricavo' && m.categoria.toLowerCase().startsWith('vendita'));
      
      // Più movimenti "Vendita" sulla stessa auto (es. acconto e saldo) sono un'unica vendita
      const perAuto = new Map<number, Movimento[]>();
      this.movimentiVendita.forEach(m => perAuto.set(m.veicoloId, [...(perAuto.get(m.veicoloId) ?? []), m]));

      this.vendite = Array.from(perAuto.entries()).map(([veicoloId, movs]) => {
        const auto = this.gestioneService.getAutoById(veicoloId);
        if (!auto) return null;

        const ultimo = movs.reduce((a, b) => (b.data > a.data ? b : a));
        const movimento: Movimento = { ...ultimo, importo: movs.reduce((sum, m) => sum + m.importo, 0) };

        const costoTotale = this.gestioneService.getTotaleCostiByAuto(veicoloId);
        const margine = movimento.importo - costoTotale;
        const marginePercentuale = costoTotale > 0
          ? Math.round((margine / costoTotale) * 100 * 100) / 100
          : 0;

        const giorniVendita = Math.floor(
          (new Date(movimento.data).getTime() - new Date(auto.dataAcquisto).getTime()) / (1000 * 60 * 60 * 24)
        );

        return { movimento, auto, costoTotale, margine, marginePercentuale, giorniVendita, datiIncompleti: costoTotale <= 0 };
      }).filter(v => v !== null) as VenditaCompleta[];

      // Anni selezionabili: quelli con vendite + l'anno corrente
      const anni = new Set<number>([new Date().getFullYear()]);
      this.vendite.forEach(v => anni.add(new Date(v.movimento.data).getFullYear()));
      this.anniDisponibili = Array.from(anni).sort((a, b) => b - a);
      
      this.calcolaKPIStock();
      this.ricalcolaPeriodo();
      this.calcolaAutoProblematiche();
      
    } catch (error) {
      console.error('Errore caricamento dashboard:', error);
    } finally {
      this.loading = false;
    }
  }

  /** Ricalcola tutto ciò che dipende dalla finestra selezionata (KPI, grafici, tabella) */
  private ricalcolaPeriodo(): void {
    this.aggiornaKPIPerPeriodo();
    this.calcolaDatiMensili();
    this.preparaDatiGrafici();
    this.calcolaDistribuzioneMargine();
    this.calcolaTopAuto();
  }

  /** Vendite con costi registrati: le altre falserebbero medie e classifiche */
  private get venditeAttendibili(): VenditaCompleta[] {
    return this.venditePeriodo.filter(v => !v.datiIncompleti);
  }

  private inFinestra(v: VenditaCompleta): boolean {
    const data = new Date(v.movimento.data);
    if (data.getFullYear() !== this.annoSelezionato) return false;
    switch (this.periodoSelezionato) {
      case 'mese': return data.getMonth() === this.indicePeriodo;
      case 'trimestre': return Math.floor(data.getMonth() / 3) === this.indicePeriodo;
      default: return true;
    }
  }

  private indicePredefinito(periodo: 'mese' | 'trimestre' | 'anno'): number {
    const oggi = new Date();
    const corrente = this.annoSelezionato === oggi.getFullYear();
    if (periodo === 'mese') return corrente ? oggi.getMonth() : 11;
    if (periodo === 'trimestre') return corrente ? Math.floor(oggi.getMonth() / 3) : 3;
    return 0;
  }

  get opzioniIndice(): { label: string; value: number }[] {
    if (this.periodoSelezionato === 'mese') {
      return this.nomiMesi.map((label, value) => ({ label, value }));
    }
    return [1, 2, 3, 4].map((n, value) => ({ label: `${n}° trimestre`, value }));
  }

  get etichettaPeriodo(): string {
    switch (this.periodoSelezionato) {
      case 'mese': return `${this.nomiMesi[this.indicePeriodo]} ${this.annoSelezionato}`;
      case 'trimestre': return `${this.indicePeriodo + 1}° trimestre ${this.annoSelezionato}`;
      default: return `${this.annoSelezionato}`;
    }
  }

  onAnnoChange(anno: number): void {
    this.annoSelezionato = anno;
    this.indicePeriodo = this.indicePredefinito(this.periodoSelezionato);
    this.ricalcolaPeriodo();
  }

  onIndiceChange(indice: number): void {
    this.indicePeriodo = indice;
    this.ricalcolaPeriodo();
  }

  calcolaKPIStock(): void {
    const oggi = new Date();
    
    const autoList = this.gestioneService.autoList();
    const stockDisponibile = autoList.filter(a => a.stato === 'Disponibile');
    this.kpi.autoInStock = stockDisponibile.length;
    
    this.kpi.valoreStock = stockDisponibile.reduce((sum, auto) => {
      return sum + this.gestioneService.getTotaleCostiByAuto(auto.id);
    }, 0);
    
    if (stockDisponibile.length > 0) {
      const totaleGiorni = stockDisponibile.reduce((sum, auto) => {
        const dataAcquisto = new Date(auto.dataAcquisto);
        const giorni = Math.floor((oggi.getTime() - dataAcquisto.getTime()) / (1000 * 60 * 60 * 24));
        return sum + giorni;
      }, 0);
      this.kpi.giacenzaMedia = Math.round(totaleGiorni / stockDisponibile.length);
    }
    
    this.kpi.autoFerme60 = stockDisponibile.filter(auto => {
      const dataAcquisto = new Date(auto.dataAcquisto);
      const giorni = Math.floor((oggi.getTime() - dataAcquisto.getTime()) / (1000 * 60 * 60 * 24));
      return giorni > 60;
    }).length;
  }

  calcolaDatiMensili(): void {
    const oggi = new Date();
    const annoCorrente = this.annoSelezionato; // anno di riferimento scelto nel filtro
    const mesi = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
    
    this.datiMensili = [];
    
    // Nell'anno in corso si mostrano solo i mesi trascorsi (quelli futuri sarebbero sempre a zero)
    const mesiDaMostrare = annoCorrente === oggi.getFullYear() ? oggi.getMonth() + 1 : 12;

    for (let i = 0; i < mesiDaMostrare; i++) {
      const venditeDelMese = this.vendite.filter(v => {
        const dataVendita = new Date(v.movimento.data);
        return dataVendita.getMonth() === i && 
               dataVendita.getFullYear() === annoCorrente;
      });
      
      const margine = venditeDelMese.reduce((sum, v) => sum + v.margine, 0);
      const ricavi = venditeDelMese.reduce((sum, v) => sum + v.movimento.importo, 0);
      const costi = venditeDelMese.reduce((sum, v) => sum + v.costoTotale, 0);
      const marginePerc = costi > 0 ? Math.round((margine / costi) * 100) : 0;
      
      this.datiMensili.push({
        mese: mesi[i],
        margine: Math.round(margine),
        autoVendute: venditeDelMese.length,
        marginePercentuale: marginePerc,
        ricavi: Math.round(ricavi),
        costi: Math.round(costi)
      });
    }
  }

  calcolaDatiPerPeriodo(): DatiMensili[] {
    const oggi = new Date();
    const annoCorrente = this.annoSelezionato; // anno di riferimento scelto nel filtro
    
    switch (this.periodoSelezionato) {
      case 'mese':
        // Ultimi 12 mesi
        return this.datiMensili;
        
      case 'trimestre':
        // Ultimi 4 trimestri dell'anno corrente
        const trimestri: DatiMensili[] = [];
        for (let t = 0; t < 4; t++) {
          const meseInizio = t * 3;
          const meseFine = meseInizio + 2;
          
          const venditeTrimestre = this.vendite.filter(v => {
            const dataVendita = new Date(v.movimento.data);
            const mese = dataVendita.getMonth();
            return mese >= meseInizio && mese <= meseFine && 
                   dataVendita.getFullYear() === annoCorrente;
          });
          
          const margine = venditeTrimestre.reduce((sum, v) => sum + v.margine, 0);
          const ricavi = venditeTrimestre.reduce((sum, v) => sum + v.movimento.importo, 0);
          const costi = venditeTrimestre.reduce((sum, v) => sum + v.costoTotale, 0);
          const marginePerc = costi > 0 ? Math.round((margine / costi) * 100) : 0;
          
          trimestri.push({
            mese: `Q${t + 1}`,
            margine: Math.round(margine),
            autoVendute: venditeTrimestre.length,
            marginePercentuale: marginePerc,
            ricavi: Math.round(ricavi),
            costi: Math.round(costi)
          });
        }
        return trimestri;
        
      case 'anno':
        // Ultimi 3 anni
        const anni: DatiMensili[] = [];
        for (let a = 2; a >= 0; a--) {
          const anno = annoCorrente - a;
          const venditeAnno = this.vendite.filter(v => {
            const dataVendita = new Date(v.movimento.data);
            return dataVendita.getFullYear() === anno;
          });
          
          const margine = venditeAnno.reduce((sum, v) => sum + v.margine, 0);
          const ricavi = venditeAnno.reduce((sum, v) => sum + v.movimento.importo, 0);
          const costi = venditeAnno.reduce((sum, v) => sum + v.costoTotale, 0);
          const marginePerc = costi > 0 ? Math.round((margine / costi) * 100) : 0;
          
          anni.push({
            mese: anno.toString(),
            margine: Math.round(margine),
            autoVendute: venditeAnno.length,
            marginePercentuale: marginePerc,
            ricavi: Math.round(ricavi),
            costi: Math.round(costi)
          });
        }
        return anni;
        
      default:
        return this.datiMensili;
    }
  }

  preparaDatiGrafici(): void {
    const datiPeriodo = this.calcolaDatiPerPeriodo();
    
    this.datiMargineChart = [{
      name: 'Margine',
      series: datiPeriodo.map(d => ({
        name: d.mese,
        value: d.margine
      }))
    }];

    this.datiAutoVenduteChart = [{
      name: 'Auto Vendute',
      series: datiPeriodo.map(d => ({
        name: d.mese,
        value: d.autoVendute
      }))
    }];

    this.datiMarginePercChart = [{
      name: 'Margine %',
      series: datiPeriodo.map(d => ({
        name: d.mese,
        value: d.marginePercentuale
      }))
    }];
  }

  calcolaDistribuzioneMargine(): void {
    const margini = this.venditeAttendibili.map(v => v.marginePercentuale);
    
    const fasce = [
      { name: '< 0% (Perdita)', value: 0 },
      { name: '0-10%', value: 0 },
      { name: '10-20%', value: 0 },
      { name: '> 20%', value: 0 }
    ];
    
    margini.forEach(margine => {
      if (margine < 0) fasce[0].value++;
      else if (margine < 10) fasce[1].value++;
      else if (margine < 20) fasce[2].value++;
      else fasce[3].value++;
    });
    
    this.datiDistribuzioneMargine = fasce.filter(f => f.value > 0);
  }

  calcolaTopAuto(): void {
    const venditeConDati: TopAuto[] = this.venditeAttendibili.map(v => ({
      marca: v.auto.marca,
      modello: v.auto.modello,
      targa: v.auto.targa,
      margine: v.margine,
      marginePercentuale: v.marginePercentuale,
      giorniVendita: v.giorniVendita,
      dataVendita: v.movimento.data,
      prezzoVendita: v.movimento.importo,
      costoTotale: v.costoTotale
    }));
    
    this.topAutoVendute = [...venditeConDati]
      .sort((a, b) => b.margine - a.margine)
      .slice(0, 5);
    
    this.worstAutoVendute = [...venditeConDati]
      .sort((a, b) => a.margine - b.margine)
      .slice(0, 5);
  }

  calcolaAutoProblematiche(): void {
    const oggi = new Date();
    const autoList = this.gestioneService.autoList();
    const stockDisponibile = autoList.filter(a => a.stato === 'Disponibile');
    
    this.autoProblematiche = stockDisponibile
      .map(auto => {
        const dataAcquisto = new Date(auto.dataAcquisto);
        const giorniGiacenza = Math.floor((oggi.getTime() - dataAcquisto.getTime()) / (1000 * 60 * 60 * 24));
        const costoTotale = this.gestioneService.getTotaleCostiByAuto(auto.id);
        const immobilizzoCapitale = (costoTotale * 0.05 * giorniGiacenza) / 365;
        
        return {
          auto,
          giorniGiacenza,
          costoTotale,
          immobilizzoCapitale: Math.round(immobilizzoCapitale)
        };
      })
      .filter(item => item.giorniGiacenza > 60)
      .sort((a, b) => b.giorniGiacenza - a.giorniGiacenza);
  }

  getKPITrend(value: number): 'up' | 'down' {
    return value >= 0 ? 'up' : 'down';
  }

  getKPIColor(value: number): string {
    return value >= 0 ? '#52c41a' : '#ff4d4f';
  }

  getMargineColor(margine: number): string {
    if (margine < 0) return '#ff4d4f';
    if (margine < 10) return '#faad14';
    return '#52c41a';
  }

  getGiacenzaColor(giorni: number): string {
    if (giorni > 90) return 'red';
    if (giorni > 60) return 'orange';
    if (giorni > 30) return 'gold';
    return 'green';
  }

  onPeriodoChange(value: string | number): void {
    this.periodoSelezionato = value as 'mese' | 'trimestre' | 'anno';
    this.indicePeriodo = this.indicePredefinito(this.periodoSelezionato);
    this.ricalcolaPeriodo();
  }

  esportaDati(): void {
    // Prepara i dati per Excel - TUTTE le vendite
    const excelData = this.venditePeriodo.map(v => ({
      'Auto': `${v.auto.marca} ${v.auto.modello}`,
      'Targa': v.auto.targa,
      'Data Vendita': new Date(v.movimento.data).toLocaleDateString('it-IT'),
      'Prezzo Vendita': v.movimento.importo,
      'Costo Totale': v.costoTotale,
      'Margine': v.margine,
      'Margine %': v.marginePercentuale,
      'Giorni Vendita': v.giorniVendita,
      'Note': v.datiIncompleti ? 'Costi non registrati: margine non attendibile' : ''
    }));

    const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(excelData);
    const wb: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Vendite');

    // Foglio con le auto ancora in magazzino (non dipende dal periodo)
    const oggi = new Date();
    const giacenza = this.gestioneService.autoList()
      .filter(a => a.stato === 'Disponibile')
      .map(a => ({
        'Auto': `${a.marca} ${a.modello}`,
        'Targa': a.targa,
        'Data Acquisto': new Date(a.dataAcquisto).toLocaleDateString('it-IT'),
        'Giorni in magazzino': Math.floor((oggi.getTime() - new Date(a.dataAcquisto).getTime()) / (1000 * 60 * 60 * 24)),
        'Costo Totale': this.gestioneService.getTotaleCostiByAuto(a.id)
      }))
      .sort((x, y) => y['Giorni in magazzino'] - x['Giorni in magazzino']);
    XLSX.utils.book_append_sheet(wb, XLSX.utils.json_to_sheet(giacenza), 'Giacenza');

    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
    for (let C = range.s.c; C <= range.e.c; ++C) {
      const address = XLSX.utils.encode_col(C) + "1";
      if (!ws[address]) continue;
      ws[address].s = {
        font: { bold: true },
        fill: { fgColor: { rgb: "1890FF" } }
      };
    }

    const fileName = `report_vendite_${this.etichettaPeriodo.toLowerCase().replace(/\s+/g, '_')}.xlsx`;
    XLSX.writeFile(wb, fileName);
  }

  aggiornaKPIPerPeriodo(): void {
    this.venditePeriodo = this.vendite
      .filter(v => this.inFinestra(v))
      .sort((a, b) => b.movimento.data.localeCompare(a.movimento.data));
    this.venditeSenzaCosti = this.venditePeriodo.filter(v => v.datiIncompleti).length;

    this.kpi.marginePeriodo = this.venditeAttendibili.reduce((sum, v) => sum + v.margine, 0);
    this.kpi.autoVendutePeriodo = this.venditePeriodo.length;

    // Margine % ponderato (margine totale / costi totali): la media semplice dei % darebbe
    // lo stesso peso a un'auto da 500 € e a una da 30.000 €
    const costiTotali = this.venditeAttendibili.reduce((sum, v) => sum + v.costoTotale, 0);
    this.kpi.marginePercentualeMedio = costiTotali > 0
      ? Math.round((this.kpi.marginePeriodo / costiTotali) * 10000) / 100
      : 0;
  }

  get titoloMargine(): string {
    return `Margine ${this.etichettaPeriodo}`;
  }

  get titoloMarginePerc(): string {
    return `Margine % ${this.etichettaPeriodo}`;
  }

  get titoloAutoVendute(): string {
    return `Auto vendute ${this.etichettaPeriodo}`;
  }

  get titoloGraficoMargine(): string {
    const mappaPeriodo: Record<string, string> = {
      'mese': 'Mensile',
      'trimestre': 'Trimestrale',
      'anno': 'Annuale'
    };
    return `📈 Margine ${mappaPeriodo[this.periodoSelezionato]}`;
  }

  get labelAsseX(): string {
    const mappaPeriodo: Record<string, string> = {
      'mese': 'Mese',
      'trimestre': 'Trimestre',
      'anno': 'Anno'
    };
    return mappaPeriodo[this.periodoSelezionato];
  }

  navigaAutoFerme(): void {
    this.router.navigate(['/admin/inventario'], {
      queryParams: { stato: 'Disponibile', fermeOltre: 60 }
    });
  }


  /**
 * Ottiene gli ultimi N mesi dalla lista
 */
getUltimiNMesi(n: number): any[] {
  const dati = this.datiMargineChart[0]?.series || [];
  // Prendi gli ultimi N elementi (mesi più recenti)
  return dati.slice(-n);
}

/**
 * Ottiene i mesi precedenti (esclusi gli ultimi 3)
 */
getMesiPrecedenti(): any[] {
  const dati = this.datiMargineChart[0]?.series || [];
  // Prendi tutti tranne gli ultimi 3
  return dati.slice(0, -3);
}

/**
 * Calcola la larghezza della barra in percentuale (0-100%)
 */
getBarWidth(value: number): number {
  const datiPeriodo = this.calcolaDatiPerPeriodo();
  const valori = datiPeriodo.map(d => Math.abs(d.margine));
  const maxValore = Math.max(...valori, 1);
  
  return (Math.abs(value) / maxValore) * 100;
}

/**
 * Calcola la media del margine per il periodo selezionato
 */
calcolaMediaMargine(): number {
  const dati = this.datiMargineChart[0]?.series || [];
  if (dati.length === 0) return 0;
  
  const totale = dati.reduce((sum: number, d: any) => sum + d.value, 0);
  return Math.round(totale / dati.length);
}
  
}