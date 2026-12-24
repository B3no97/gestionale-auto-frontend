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
import { GestioneService, Auto, Movimento } from './gestione.service';
import { NgxChartsModule, LegendPosition } from '@swimlane/ngx-charts';
import { NzCollapseModule } from 'ng-zorro-antd/collapse'; // ✅ NUOVO
import * as XLSX from 'xlsx';

interface KPI {
  marginePeriodo: number;
  autoVendutePeriodo: number;
  marginePercentualePonderato: number;
  ricaviPeriodo: number;
  costiPeriodo: number;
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
}

import { PageHeaderComponent } from '../../shared/page-header';
import { StatCardComponent } from '../../shared/stat-card';

@Component({
  selector: 'app-report',
  standalone: true,
  imports: [
    PageHeaderComponent, StatCardComponent,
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
  
  kpi: KPI = {
    marginePeriodo: 0,
    autoVendutePeriodo: 0,
    marginePercentualePonderato: 0,
    ricaviPeriodo: 0,
    costiPeriodo: 0,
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
    domain: ['#1d5468']
  };
  
  colorSchemePie: any = {
    domain: ['#b42318', '#a76200', '#1a7f4e', '#1d5468']
  };

  ngOnInit(): void {
    this.loadDashboard();
  }

  async loadDashboard(): Promise<void> {
    this.loading = true;
    try {
      await this.gestioneService.loadAuto();
      await this.gestioneService.loadMovimenti();
      
      this.movimentiVendita = this.gestioneService.movimenti()
        .filter(m => m.tipo === 'Ricavo' && m.categoria.toLowerCase() === 'vendita');
      
      this.vendite = this.movimentiVendita.map(movimento => {
        const auto = this.gestioneService.getAutoById(movimento.veicoloId);
        if (!auto) return null;
        
        const costoTotale = this.gestioneService.getTotaleCostiByAuto(movimento.veicoloId);
        const margine = movimento.importo - costoTotale;
        // Margine % = margine / prezzo di vendita (stessa base della percentuale ponderata)
        const marginePercentuale = movimento.importo > 0
          ? Math.round((margine / movimento.importo) * 100 * 100) / 100
          : 0;
        
        const dataAcquisto = new Date(auto.dataAcquisto);
        const dataVendita = new Date(movimento.data);
        const giorniVendita = Math.floor(
          (dataVendita.getTime() - dataAcquisto.getTime()) / (1000 * 60 * 60 * 24)
        );
        
        return {
          movimento,
          auto,
          costoTotale,
          margine,
          marginePercentuale,
          giorniVendita
        };
      }).filter(v => v !== null) as VenditaCompleta[];
      
      this.calcolaKPIStock();
      this.aggiornaKPIPerPeriodo();
      this.calcolaDatiMensili();
      this.preparaDatiGrafici();
      this.calcolaDistribuzioneMargine();
      this.calcolaTopAuto();
      this.calcolaAutoProblematiche();
      
    } catch (error) {
      console.error('Errore caricamento dashboard:', error);
    } finally {
      this.loading = false;
    }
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
    const annoCorrente = oggi.getFullYear();
    const mesi = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
    
    this.datiMensili = [];
    
    for (let i = 0; i < 12; i++) {
      const venditeDelMese = this.vendite.filter(v => {
        const dataVendita = new Date(v.movimento.data);
        return dataVendita.getMonth() === i && 
               dataVendita.getFullYear() === annoCorrente;
      });
      
      const margine = venditeDelMese.reduce((sum, v) => sum + v.margine, 0);
      const ricavi = venditeDelMese.reduce((sum, v) => sum + v.movimento.importo, 0);
      const costi = venditeDelMese.reduce((sum, v) => sum + v.costoTotale, 0);
      const marginePerc = ricavi > 0 ? Math.round((margine / ricavi) * 1000) / 10 : 0;
      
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
    const annoCorrente = oggi.getFullYear();
    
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
          const marginePerc = ricavi > 0 ? Math.round((margine / ricavi) * 1000) / 10 : 0;
          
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
          const marginePerc = ricavi > 0 ? Math.round((margine / ricavi) * 1000) / 10 : 0;
          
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
    const margini = this.getVenditePeriodo().map(v => v.marginePercentuale);
    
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
    const venditeConDati: TopAuto[] = this.getVenditePeriodo().map(v => ({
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
    return value >= 0 ? '#1a7f4e' : '#b42318';
  }

  getMargineColor(margine: number): string {
    if (margine < 0) return '#b42318';
    if (margine < 10) return '#a76200';
    return '#1a7f4e';
  }

  getGiacenzaColor(giorni: number): string {
    if (giorni > 90) return 'red';
    if (giorni > 60) return 'orange';
    if (giorni > 30) return 'gold';
    return 'green';
  }

  onPeriodoChange(value: string | number): void {
    this.periodoSelezionato = value as 'mese' | 'trimestre' | 'anno';
    this.aggiornaKPIPerPeriodo();
    this.preparaDatiGrafici();
    this.calcolaDistribuzioneMargine();
    this.calcolaTopAuto();
  }

  esportaDati(): void {
    // Prepara i dati per Excel - TUTTE le vendite
    const excelData = this.vendite.map(v => ({
      'Auto': `${v.auto.marca} ${v.auto.modello}`,
      'Targa': v.auto.targa,
      'Data Vendita': new Date(v.movimento.data).toLocaleDateString('it-IT'),
      'Prezzo Vendita': v.movimento.importo,
      'Costo Totale': v.costoTotale,
      'Margine': v.margine,
      'Margine %': v.marginePercentuale,
      'Giorni Vendita': v.giorniVendita
    }));

    const ws: XLSX.WorkSheet = XLSX.utils.json_to_sheet(excelData);
    const wb: XLSX.WorkBook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Vendite');

    const range = XLSX.utils.decode_range(ws['!ref'] || 'A1');
    for (let C = range.s.c; C <= range.e.c; ++C) {
      const address = XLSX.utils.encode_col(C) + "1";
      if (!ws[address]) continue;
      ws[address].s = {
        font: { bold: true },
        fill: { fgColor: { rgb: "1890FF" } }
      };
    }

    const fileName = `report_vendite_${new Date().toISOString().split('T')[0]}.xlsx`;
    XLSX.writeFile(wb, fileName);
  }

  aggiornaKPIPerPeriodo(): void {
    const venditeFiltrate = this.getVenditePeriodo();

    const ricavi = venditeFiltrate.reduce((sum, v) => sum + v.movimento.importo, 0);
    const costi = venditeFiltrate.reduce((sum, v) => sum + v.costoTotale, 0);
    this.kpi.ricaviPeriodo = ricavi;
    this.kpi.costiPeriodo = costi;
    this.kpi.marginePeriodo = ricavi - costi;
    this.kpi.autoVendutePeriodo = venditeFiltrate.length;

    // Margine % ponderato = margine totale / ricavi totali (non la media delle percentuali)
    this.kpi.marginePercentualePonderato = ricavi > 0
      ? Math.round(((ricavi - costi) / ricavi) * 1000) / 10
      : 0;
  }

  /** Vendite del periodo selezionato (mese/trimestre/anno correnti), escluse date future. */
  getVenditePeriodo(): VenditaCompleta[] {
    const oggi = new Date();
    const annoCorrente = oggi.getFullYear();
    let mesi: number[];
    switch (this.periodoSelezionato) {
      case 'mese':
        mesi = [oggi.getMonth()];
        break;
      case 'trimestre': {
        const inizio = Math.floor(oggi.getMonth() / 3) * 3;
        mesi = [inizio, inizio + 1, inizio + 2];
        break;
      }
      default:
        mesi = Array.from({ length: 12 }, (_, i) => i);
    }
    const fineOggi = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate(), 23, 59, 59);
    return this.vendite.filter(v => {
      const d = new Date(v.movimento.data);
      return mesi.includes(d.getMonth()) && d.getFullYear() === annoCorrente && d <= fineOggi;
    });
  }

  get venditePeriodo(): VenditaCompleta[] {
    return this.getVenditePeriodo();
  }

  get titoloMargine(): string {
    const periodo = this.periodoSelezionato.charAt(0).toUpperCase() + this.periodoSelezionato.slice(1);
    return `Margine ${periodo}`;
  }

  get titoloAutoVendute(): string {
    const periodo = this.periodoSelezionato.charAt(0).toUpperCase() + this.periodoSelezionato.slice(1);
    return `Auto Vendute ${periodo}`;
  }

  get titoloGraficoMargine(): string {
    const mappaPeriodo: Record<string, string> = {
      'mese': 'Mensile',
      'trimestre': 'Trimestrale',
      'anno': 'Annuale'
    };
    return `Margine ${mappaPeriodo[this.periodoSelezionato]}`;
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
    const oggi = new Date();
    const sessantaGiorniFa = new Date(oggi);
    sessantaGiorniFa.setDate(oggi.getDate() - 60);
    
    this.router.navigate(['/admin/inventario'], {
      queryParams: {
        stato: 'Disponibile',
        dataAcquistoMax: sessantaGiorniFa.toISOString().split('T')[0]
      }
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