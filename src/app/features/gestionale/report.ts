// report.component.ts - COMPLETO E CORRETTO CON GRAFICI DINAMICI

import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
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
import { GestioneService, Auto } from './gestione.service';
import { Periodo, PERIODO_VUOTO } from './economia.models';
import { NgxChartsModule, LegendPosition } from '@swimlane/ngx-charts';
import { NzCollapseModule } from 'ng-zorro-antd/collapse'; // ✅ NUOVO
import * as XLSX from 'xlsx';

interface KPI {
  marginePeriodo: number;
  autoVendutePeriodo: number;
  venditeSenzaMargine: number;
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
  movimento: { data: string; importo: number };
  auto: Auto;
  costoTotale: number;
  margine: number | null;
  marginePercentuale: number | null;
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
  private route = inject(ActivatedRoute);
  filtroPerditeAnno = false;
  
  loading = false;
  periodoSelezionato: 'mese' | 'trimestre' | 'anno' = 'mese';
  
  periodoOptions = ['mese', 'trimestre', 'anno'];
  
  kpi: KPI = {
    marginePeriodo: 0,
    autoVendutePeriodo: 0,
    venditeSenzaMargine: 0,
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

  /** Intervallo selezionato con un click sul grafico. La data finale è esclusiva. */
  filtroGraficoAttivo: { label: string; dataInizio: string; dataFineEsclusiva: string } | null = null;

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
    this.filtroPerditeAnno = this.route.snapshot.queryParamMap.get('filtro') === 'perdite-anno';
    if (this.filtroPerditeAnno) this.periodoSelezionato = 'anno';
    this.loadDashboard();
  }

  async loadDashboard(): Promise<void> {
    this.loading = true;
    try {
      await this.gestioneService.loadAuto();
      await this.gestioneService.loadMovimenti();
      
      const economia = this.gestioneService.economia();
      if (!economia) throw new Error('Dati economici non disponibili');

      // Vendite concluse, con le cifre calcolate dal backend
      this.vendite = economia.veicoli.flatMap(e => {
        const auto = this.gestioneService.getAutoById(e.veicoloId);
        if (!auto || e.prezzoVendita === null || e.dataVendita === null) return [];
        return [{
          movimento: { data: e.dataVendita, importo: e.prezzoVendita },
          auto,
          costoTotale: e.costoTotale,
          margine: e.margineRealizzato,
          marginePercentuale: e.marginalita,
          giorniVendita: e.giorni
        }];
      });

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
    const economia = this.gestioneService.economia();
    const stock = economia?.veicoli.filter(v => v.inStock) ?? [];
    this.kpi.autoInStock = economia?.totali.veicoliInStock ?? 0;
    this.kpi.valoreStock = economia?.totali.capitaleImmobilizzato ?? 0;
    this.kpi.giacenzaMedia = stock.length
      ? Math.round(stock.reduce((sum, v) => sum + v.giorni, 0) / stock.length)
      : 0;
    this.kpi.autoFerme60 = stock.filter(v => v.giorni > 60).length;
  }

  private riga(mese: string, p: Periodo = PERIODO_VUOTO): DatiMensili {
    return {
      mese,
      margine: p.margine,
      autoVendute: p.vendute,
      marginePercentuale: p.marginalita ?? 0,
      ricavi: p.ricavi,
      costi: p.costi
    };
  }

  calcolaDatiMensili(): void {
    const anno = new Date().getFullYear();
    const mesi = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
    this.datiMensili = mesi.map((nome, i) =>
      this.riga(nome, this.gestioneService.economia()?.mesi[`${anno}-${String(i + 1).padStart(2, '0')}`]));
  }

  calcolaDatiPerPeriodo(): DatiMensili[] {
    const anno = new Date().getFullYear();
    const economia = this.gestioneService.economia();
    switch (this.periodoSelezionato) {
      case 'trimestre':
        return [1, 2, 3, 4].map(t => this.riga(`Q${t}`, economia?.trimestri[`${anno}-Q${t}`]));
      case 'anno':
        return [anno - 2, anno - 1, anno].map(a => this.riga(String(a), economia?.anni[String(a)]));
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
    const margini = this.getVenditePeriodo()
      .map(v => v.marginePercentuale)
      .filter((m): m is number => m !== null);
    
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
    const venditeConDati: TopAuto[] = this.getVenditePeriodo()
      .flatMap(v => v.margine === null ? [] : [{
      marca: v.auto.marca,
      modello: v.auto.modello,
      targa: v.auto.targa,
      margine: v.margine,
      marginePercentuale: v.marginePercentuale ?? 0,
      giorniVendita: v.giorniVendita,
      dataVendita: v.movimento.data,
      prezzoVendita: v.movimento.importo,
      costoTotale: v.costoTotale
    }]);
    
    this.topAutoVendute = [...venditeConDati]
      .sort((a, b) => b.margine - a.margine)
      .slice(0, 5);
    
    this.worstAutoVendute = [...venditeConDati]
      .sort((a, b) => a.margine - b.margine)
      .slice(0, 5);
  }

  calcolaAutoProblematiche(): void {
    this.autoProblematiche = (this.gestioneService.economia()?.veicoli ?? [])
      .filter(e => e.inStock && e.giorni > 60)
      .flatMap(e => {
        const auto = this.gestioneService.getAutoById(e.veicoloId);
        return auto ? [{
          auto,
          giorniGiacenza: e.giorni,
          costoTotale: e.costoTotale,
          immobilizzoCapitale: e.costoImmobilizzo ?? 0
        }] : [];
      })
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
    this.filtroPerditeAnno = false;
    this.filtroGraficoAttivo = null;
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

  private periodoCorrente(): { periodo: Periodo; mesi: number[]; anno: number } {
    const oggi = new Date();
    const anno = oggi.getFullYear(), m = oggi.getMonth(), t = Math.floor(m / 3);
    const economia = this.gestioneService.economia();
    if (this.periodoSelezionato === 'trimestre') {
      return { periodo: economia?.trimestri[`${anno}-Q${t + 1}`] ?? PERIODO_VUOTO, mesi: [t * 3, t * 3 + 1, t * 3 + 2], anno };
    }
    if (this.periodoSelezionato === 'anno') {
      return { periodo: economia?.anni[String(anno)] ?? PERIODO_VUOTO, mesi: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11], anno };
    }
    return { periodo: economia?.mesi[`${anno}-${String(m + 1).padStart(2, '0')}`] ?? PERIODO_VUOTO, mesi: [m], anno };
  }

  /** Recupera i KPI economici dello stesso intervallo selezionato sul grafico. */
  private periodoDalFiltroGrafico(): Periodo {
    if (!this.filtroGraficoAttivo) return this.periodoCorrente().periodo;

    const [anno, mese] = this.filtroGraficoAttivo.dataInizio.split('-').map(Number);
    const economia = this.gestioneService.economia();
    if (!economia || !anno || !mese) return PERIODO_VUOTO;

    if (this.periodoSelezionato === 'mese') {
      return economia.mesi[this.filtroGraficoAttivo.dataInizio.slice(0, 7)] ?? PERIODO_VUOTO;
    }

    if (this.periodoSelezionato === 'trimestre') {
      const trimestre = Math.floor((mese - 1) / 3) + 1;
      return economia.trimestri[`${anno}-Q${trimestre}`] ?? PERIODO_VUOTO;
    }

    return economia.anni[String(anno)] ?? PERIODO_VUOTO;
  }

  aggiornaKPIPerPeriodo(): void {
    const p = this.filtroGraficoAttivo
      ? this.periodoDalFiltroGrafico()
      : this.periodoCorrente().periodo;

    this.kpi.ricaviPeriodo = p.ricavi;
    this.kpi.costiPeriodo = p.costi;
    this.kpi.marginePeriodo = p.margine;
    this.kpi.autoVendutePeriodo = p.vendute;
    this.kpi.venditeSenzaMargine = p.venditeSenzaMargine;
    this.kpi.marginePercentualePonderato = p.marginalita ?? 0;
  }

  rimuoviFiltroGrafico(): void {
    this.filtroGraficoAttivo = null;
    this.aggiornaKPIPerPeriodo();
  }

  rimuoviFiltroPerdite(): void {
    this.filtroPerditeAnno = false;
  }

  /**
   * Seleziona/deseleziona la barra cliccata e traduce la categoria del grafico
   * nell'intervallo temporale da applicare alla tabella.
   */
  onGraficoSelect(event: { name?: string | number } | null): void {
    this.filtroPerditeAnno = false;
    const nome = String(event?.name ?? '').trim();
    if (!nome) return;

    const annoCorrente = new Date().getFullYear();
    let anno = annoCorrente;
    let meseInizio: number;
    let mesiDurata: number;

    if (this.periodoSelezionato === 'mese') {
      const mesi = ['Gen', 'Feb', 'Mar', 'Apr', 'Mag', 'Giu', 'Lug', 'Ago', 'Set', 'Ott', 'Nov', 'Dic'];
      const indiceMese = mesi.findIndex(mese => mese.toLowerCase() === nome.toLowerCase());
      if (indiceMese < 0) return;
      meseInizio = indiceMese;
      mesiDurata = 1;
    } else if (this.periodoSelezionato === 'trimestre') {
      const trimestre = /^Q([1-4])$/i.exec(nome);
      if (!trimestre) return;
      meseInizio = (Number(trimestre[1]) - 1) * 3;
      mesiDurata = 3;
    } else {
      if (!/^\d{4}$/.test(nome)) return;
      anno = Number(nome);
      meseInizio = 0;
      mesiDurata = 12;
    }

    const dataInizio = `${anno}-${String(meseInizio + 1).padStart(2, '0')}-01`;
    const dataFine = new Date(anno, meseInizio + mesiDurata, 1);
    const dataFineEsclusiva = `${dataFine.getFullYear()}-${String(dataFine.getMonth() + 1).padStart(2, '0')}-01`;
    const label = this.periodoSelezionato === 'mese'
      ? `${nome} ${anno}`
      : this.periodoSelezionato === 'trimestre'
        ? `${nome} ${anno}`
        : nome;

    this.filtroGraficoAttivo = this.filtroGraficoAttivo?.dataInizio === dataInizio
      ? null
      : { label, dataInizio, dataFineEsclusiva };

    // Le card economiche e la tabella devono rappresentare lo stesso intervallo.
    this.aggiornaKPIPerPeriodo();
  }

  /** Vendite concluse nel periodo corrente o nell'intervallo selezionato sul grafico. */
  getVenditePeriodo(): VenditaCompleta[] {
    if (this.filtroPerditeAnno) {
      const anno = String(new Date().getFullYear());
      return this.vendite.filter(v => v.movimento.data.startsWith(anno) && (v.margine ?? 0) < 0);
    }
    if (this.filtroGraficoAttivo) {
      const { dataInizio, dataFineEsclusiva } = this.filtroGraficoAttivo;
      return this.vendite.filter(v => {
        const data = v.movimento.data.slice(0, 10);
        return data >= dataInizio && data < dataFineEsclusiva;
      });
    }

    const { mesi, anno } = this.periodoCorrente();
    return this.vendite.filter(v => {
      const [a, m] = v.movimento.data.split('-').map(Number);
      return a === anno && mesi.includes(m - 1) && (!this.filtroPerditeAnno || (v.margine ?? 0) < 0);
    });
  }

  get venditePeriodo(): VenditaCompleta[] {
    return this.getVenditePeriodo();
  }

  get titoloPeriodoKpi(): string {
    if (this.filtroGraficoAttivo) return this.filtroGraficoAttivo.label;
    return this.periodoSelezionato.charAt(0).toUpperCase() + this.periodoSelezionato.slice(1);
  }

  get titoloMargine(): string {
    return `Margine ${this.titoloPeriodoKpi}`;
  }

  get titoloAutoVendute(): string {
    return `Auto Vendute ${this.titoloPeriodoKpi}`;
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