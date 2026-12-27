import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { RouterModule } from '@angular/router';
import { ContabilitaWorkspaceNavComponent } from './contabilita-workspace-nav';
import { FormsModule } from '@angular/forms';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { firstValueFrom } from 'rxjs';
import { ActivatedRoute } from '@angular/router';
import { environment } from '../../../environments/environment';
import { ActionDialogService } from '../../shared/action-dialog/action-dialog.service';

type ClasseConto = 'ATTIVITA' | 'PASSIVITA' | 'PATRIMONIO_NETTO' | 'COSTO' | 'RICAVO';
type StatoPrimaNota = 'BOZZA' | 'CONTABILIZZATA' | 'STORNATA' | 'ANNULLATA';
type StatoPeriodo = 'APERTO' | 'CHIUSO';
type RuoloAnagrafica = 'CLIENTE' | 'FORNITORE' | 'ENTRAMBI' | 'ALTRO';
type TipoPartitarioConto = 'NESSUNO' | 'CLIENTE' | 'FORNITORE';
type TipoPartitarioOperativo = 'CLIENTE' | 'FORNITORE';
type OrigineScrittura = 'MANUALE' | 'APERTURA' | 'RETTIFICA';
type TipoDocumento = 'FATTURA_ACQUISTO' | 'FATTURA_VENDITA' | 'NOTA_CREDITO' | 'NOTA_DEBITO' | 'ATTO_ACQUISTO' | 'ATTO_VENDITA' | 'RICEVUTA' | 'SPESE' | 'ALTRO';
type FonteImporto = 'TOTALE_DOCUMENTO' | 'TOTALE_DOCUMENTO_MENO_RITENUTE' | 'IMPONIBILE_DOCUMENTO' | 'IMPOSTA_DOCUMENTO' | 'RITENUTA_DOCUMENTO' | 'IMPORTO_ATTO' | 'RIEPILOGO_IVA_IMPONIBILE' | 'RIEPILOGO_IVA_IMPOSTA';
type VersoContabile = 'DARE' | 'AVERE';

interface ScadenzaDocumentale {
  documentoId: number;
  numeroDocumento: string | null;
  tipoDocumento: TipoDocumento;
  statoDocumento: string;
  dataDocumento: string;
  dataScadenza: string | null;
  controparte: string | null;
  totaleDocumento: number | null;
  valuta: string;
  primaNotaId: number | null;
  statoPrimaNota: StatoPrimaNota | null;
  darePartitarioCollegato: number;
  averePartitarioCollegato: number;
  residuoCerto: boolean;
  residuoIncerto: boolean;
  statoPagamenti: string;
  notaAffidabilita: string;
}

interface AnagraficaAmministrativa {
  id: number;
  denominazione: string;
  ruolo: RuoloAnagrafica;
}

interface RigaCausale {
  numeroRiga: number;
  contoId: number | null;
  fonteImporto: FonteImporto;
  verso: VersoContabile;
  descrizione: string;
  associaAnagraficaDocumento: boolean;
}

interface CausaleContabile {
  id: number;
  codice: string;
  descrizione: string;
  tipoDocumento: TipoDocumento;
  anagraficaId: number | null;
  anagraficaDenominazione?: string | null;
  attiva: boolean;
  versione: number;
  autocontabilizza: boolean;
  righe: RigaCausale[];
}

interface RigaPartitario {
  data: string;
  primaNotaId: number | null;
  descrizionePrimaNota: string;
  contoCodice: string | null;
  contoDescrizione: string | null;
  numeroRiga: number | null;
  descrizioneRiga: string | null;
  documentoId: number | null;
  numeroDocumento: string | null;
  dare: number;
  avere: number;
  saldoProgressivo: number;
}
interface ContoContabile {
  id: number;
  codice: string;
  descrizione: string;
  classe: ClasseConto;
  tipoPartitario: TipoPartitarioConto;
  contoPadreId?: number | null;
  contoPadreCodice?: string | null;
  movimentabile: boolean;
  attivo: boolean;
}

interface RigaPrimaNota {
  id?: number;
  numeroRiga: number;
  contoId: number | null;
  contoCodice?: string;
  contoDescrizione?: string;
  descrizione?: string;
  dare: number | null;
  avere: number | null;
  anagraficaId?: number | null;
  anagraficaDenominazione?: string | null;
}

interface PrimaNota {
  id: number;
  dataRegistrazione: string;
  descrizione: string;
  origine: OrigineScrittura | string;
  riferimentoOrigine?: string | null;
  stato: StatoPrimaNota;
  totaleDare: number;
  totaleAvere: number;
  differenza: number;
  utenteCreazione: string;
  utenteContabilizzazione?: string | null;
  contabilizzataIl?: string | null;
  stornoDiId?: number | null;
  documentoId?: number | null;
  numeroDocumento?: string | null;
  stornoId?: number | null;
  motivoStorno?: string | null;
  motivoAnnullamento?: string | null;
  utenteAnnullamento?: string | null;
  annullataIl?: string | null;
  righe: RigaPrimaNota[];
}

interface PeriodoContabile {
  id: number;
  anno: number;
  dataInizio: string;
  dataFine: string;
  stato: StatoPeriodo;
  chiusoIl?: string | null;
  chiusoDa?: string | null;
}

interface RigaBilancio {
  contoId: number;
  codice: string;
  descrizione: string;
  classe: ClasseConto;
  aperturaDare: number;
  aperturaAvere: number;
  movimentiDare: number;
  movimentiAvere: number;
  saldoFinaleDare: number;
  saldoFinaleAvere: number;
}

interface RigaMastro {
  data: string;
  primaNotaId: number | null;
  descrizione: string;
  documentoId?: number | null;
  numeroDocumento?: string | null;
  numeroRiga: number;
  dare: number;
  avere: number;
  saldoProgressivo: number;
}

@Component({
  selector: 'app-contabilita',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, NzModalModule, ContabilitaWorkspaceNavComponent],
  providers: [ActionDialogService],
  templateUrl: './contabilita.html',
  styleUrl: './contabilita.scss'
})
export class ContabilitaComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly actionDialog = inject(ActionDialogService);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly apiUrl = environment.apiUrl;

  sezione: 'conti' | 'causali' | 'prima-nota' | 'periodi' | 'bilancio' | 'partitario' | 'scadenze' = 'prima-nota';
  primaNotaDettaglioId: number | null = null;
  ricercaPrimaNota = '';
  filtroStatoPrimaNota: 'TUTTI' | StatoPrimaNota = 'TUTTI';
  primaNotaDal = this.dataIsoLocale(new Date(new Date().getFullYear(), 0, 1));
  primaNotaAl = this.dataIsoLocale(new Date());
  paginaPrimaNota = 0;
  readonly dimensionePaginaPrimaNota = 10;
  ricercaPartitario = '';
  paginaPartitario = 0;
  readonly dimensionePaginaPartitario = 20;
  conti: ContoContabile[] = [];
  causali: CausaleContabile[] = [];
  anagrafiche: AnagraficaAmministrativa[] = [];
  anagraficaPartitarioId: number | null = null;
  tipoPartitarioPartitario: TipoPartitarioOperativo = 'CLIENTE';
  partitario: RigaPartitario[] = [];
  partitarioCaricato = false;
  caricamentoPartitario = false;
  scadenzeDocumentali: ScadenzaDocumentale[] = [];
  caricamentoScadenziario = false;
  scadenziarioCaricato = false;
  ricercaScadenziario = '';
  paginaScadenziario = 0;
  readonly dimensionePaginaScadenziario = 20;
  primaNota: PrimaNota[] = [];
  periodi: PeriodoContabile[] = [];
  bilancio: RigaBilancio[] = [];
  mastro: RigaMastro[] = [];
  contoMastroId: number | null = null;
  reportDal = this.dataIsoLocale(new Date(new Date().getFullYear(), 0, 1));
  reportAl = this.dataIsoLocale(new Date());
  nuovoPeriodo = {
    anno: new Date().getFullYear(),
    dataInizio: this.dataIsoLocale(new Date(new Date().getFullYear(), 0, 1)),
    dataFine: this.dataIsoLocale(new Date(new Date().getFullYear(), 11, 31))
  };
  caricamento = false;
  salvataggio = false;
  errore = '';
  successo = '';

  nuovoConto = {
    codice: '',
    descrizione: '',
    classe: 'ATTIVITA' as ClasseConto,
    tipoPartitario: 'NESSUNO' as TipoPartitarioConto,
    contoPadreId: null as number | null,
    movimentabile: true,
    attivo: true
  };

  nuovaCausale: {
    id: number | null;
    codice: string;
    descrizione: string;
    tipoDocumento: TipoDocumento;
    anagraficaId: number | null;
    attiva: boolean;
    autocontabilizza: boolean;
    righe: RigaCausale[];
  } = this.modelloCausale();

  readonly tipiDocumento: { valore: TipoDocumento; etichetta: string }[] = [
    { valore: 'FATTURA_ACQUISTO', etichetta: 'Fattura di acquisto' },
    { valore: 'FATTURA_VENDITA', etichetta: 'Fattura di vendita' },
    { valore: 'NOTA_CREDITO', etichetta: 'Nota di credito' },
    { valore: 'NOTA_DEBITO', etichetta: 'Nota di debito' },
    { valore: 'ATTO_ACQUISTO', etichetta: 'Atto di acquisto' },
    { valore: 'ATTO_VENDITA', etichetta: 'Atto di vendita' },
    { valore: 'RICEVUTA', etichetta: 'Ricevuta' },
    { valore: 'SPESE', etichetta: 'Spese' },
    { valore: 'ALTRO', etichetta: 'Altro' }
  ];

  readonly fontiImporto: { valore: FonteImporto; etichetta: string }[] = [
    { valore: 'TOTALE_DOCUMENTO', etichetta: 'Totale documento' },
    { valore: 'TOTALE_DOCUMENTO_MENO_RITENUTE', etichetta: 'Totale al netto ritenute' },
    { valore: 'IMPONIBILE_DOCUMENTO', etichetta: 'Imponibile documento' },
    { valore: 'IMPOSTA_DOCUMENTO', etichetta: 'Imposta documento' },
    { valore: 'RITENUTA_DOCUMENTO', etichetta: 'Ritenuta' },
    { valore: 'IMPORTO_ATTO', etichetta: 'Importo atto' },
    { valore: 'RIEPILOGO_IVA_IMPONIBILE', etichetta: 'Riepilogo IVA · imponibile' },
    { valore: 'RIEPILOGO_IVA_IMPOSTA', etichetta: 'Riepilogo IVA · imposta' }
  ];

  nuovaScrittura = {
    dataRegistrazione: this.dataIsoLocale(new Date()),
    origine: 'MANUALE' as OrigineScrittura,
    riferimentoOrigine: '',
    descrizione: '',
    righe: [
      { numeroRiga: 1, contoId: null, anagraficaId: null, descrizione: '', dare: null, avere: null },
      { numeroRiga: 2, contoId: null, anagraficaId: null, descrizione: '', dare: null, avere: null }
    ] as { numeroRiga: number; contoId: number | null; anagraficaId: number | null; descrizione: string; dare: number | null; avere: number | null }[]
  };

  async ngOnInit(): Promise<void> {
    const sezione = this.route?.snapshot.data['sezione'];
    const sezioni: string[] = ['conti', 'causali', 'prima-nota', 'periodi', 'bilancio', 'partitario', 'scadenze'];
    if (sezioni.includes(sezione)) this.sezione = sezione as typeof this.sezione;
    const primaNotaId = Number(this.route?.snapshot.queryParamMap.get('primaNotaId'));
    this.primaNotaDettaglioId = Number.isInteger(primaNotaId) && primaNotaId > 0 ? primaNotaId : null;
    await this.carica();
    if (this.sezione === 'scadenze') await this.caricaScadenziario();
  }

  get scadenzeFiltrate(): ScadenzaDocumentale[] {
    const q = this.ricercaScadenziario.trim().toLocaleLowerCase('it-IT');
    return this.scadenzeDocumentali.filter(r => !q || [r.numeroDocumento || '', r.controparte || '', this.nomeTipoDocumento(r.tipoDocumento), String(r.documentoId)]
      .some(v => v.toLocaleLowerCase('it-IT').includes(q)));
  }

  get scadenzePaginata(): ScadenzaDocumentale[] {
    const start = this.paginaScadenziario * this.dimensionePaginaScadenziario;
    return this.scadenzeFiltrate.slice(start, start + this.dimensionePaginaScadenziario);
  }

  get numeroPagineScadenziario(): number {
    return Math.max(1, Math.ceil(this.scadenzeFiltrate.length / this.dimensionePaginaScadenziario));
  }

  paginaScadenziarioPrecedente(): void { this.paginaScadenziario = Math.max(0, this.paginaScadenziario - 1); }
  paginaScadenziarioSuccessiva(): void { this.paginaScadenziario = Math.min(this.numeroPagineScadenziario - 1, this.paginaScadenziario + 1); }

  async caricaScadenziario(): Promise<void> {
    if (this.caricamentoScadenziario) return;
    this.caricamentoScadenziario = true;
    this.scadenziarioCaricato = false;
    this.scadenzeDocumentali = [];
    this.errore = '';
    try {
      this.scadenzeDocumentali = await firstValueFrom(this.http.get<ScadenzaDocumentale[]>(`${this.apiUrl}/contabilita/scadenziario-documentale`));
      this.scadenziarioCaricato = true;
      this.paginaScadenziario = 0;
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile caricare lo scadenziario documentale.';
    } finally {
      this.caricamentoScadenziario = false;
    }
  }

  get primaNotaFiltrata(): PrimaNota[] {
    const query = this.ricercaPrimaNota.trim().toLocaleLowerCase('it-IT');
    return this.primaNota.filter(entry =>
      (this.filtroStatoPrimaNota === 'TUTTI' || entry.stato === this.filtroStatoPrimaNota) &&
      (!this.primaNotaDal || entry.dataRegistrazione >= this.primaNotaDal) &&
      (!this.primaNotaAl || entry.dataRegistrazione <= this.primaNotaAl) &&
      (!query || [String(entry.id), entry.descrizione, entry.riferimentoOrigine || '',
        entry.numeroDocumento || '', String(entry.documentoId || '')]
        .some(v => v.toLocaleLowerCase('it-IT').includes(query)))
    ).sort((a, b) => b.dataRegistrazione.localeCompare(a.dataRegistrazione));
  }

  get primaNotaPaginata(): PrimaNota[] {
    const start = this.paginaPrimaNota * this.dimensionePaginaPrimaNota;
    return this.primaNotaFiltrata.slice(start, start + this.dimensionePaginaPrimaNota);
  }

  get numeroPaginePrimaNota(): number {
    return Math.max(1, Math.ceil(this.primaNotaFiltrata.length / this.dimensionePaginaPrimaNota));
  }

  azzeraFiltriPrimaNota(): void {
    this.ricercaPrimaNota = '';
    this.filtroStatoPrimaNota = 'TUTTI';
    this.primaNotaDal = this.dataIsoLocale(new Date(new Date().getFullYear(), 0, 1));
    this.primaNotaAl = this.dataIsoLocale(new Date());
    this.paginaPrimaNota = 0;
  }

  cambiaFiltriPrimaNota(): void { this.paginaPrimaNota = 0; }
  paginaPrimaNotaPrecedente(): void { this.paginaPrimaNota = Math.max(0, this.paginaPrimaNota - 1); }
  paginaPrimaNotaSuccessiva(): void { this.paginaPrimaNota = Math.min(this.numeroPaginePrimaNota - 1, this.paginaPrimaNota + 1); }

  get partitarioFiltrato(): RigaPartitario[] {
    const query = this.ricercaPartitario.trim().toLocaleLowerCase('it-IT');
    return this.partitario.filter(r =>
      !query || [r.descrizionePrimaNota, r.contoCodice || '', r.contoDescrizione || '',
        r.numeroDocumento || '', String(r.documentoId || ''), String(r.primaNotaId || '')]
        .some(v => v.toLocaleLowerCase('it-IT').includes(query))
    );
  }

  get partitarioPaginato(): RigaPartitario[] {
    const start = this.paginaPartitario * this.dimensionePaginaPartitario;
    return this.partitarioFiltrato.slice(start, start + this.dimensionePaginaPartitario);
  }

  get numeroPaginePartitario(): number {
    return Math.max(1, Math.ceil(this.partitarioFiltrato.length / this.dimensionePaginaPartitario));
  }

  paginaPartitarioPrecedente(): void { this.paginaPartitario = Math.max(0, this.paginaPartitario - 1); }
  paginaPartitarioSuccessiva(): void { this.paginaPartitario = Math.min(this.numeroPaginePartitario - 1, this.paginaPartitario + 1); }

  nomeTipoDocumento(tipo: string): string {
    const etichette: Record<string, string> = {
      FATTURA_ACQUISTO: 'Fattura di acquisto', FATTURA_VENDITA: 'Fattura di vendita',
      NOTA_CREDITO: 'Nota di credito', NOTA_DEBITO: 'Nota di debito',
      ATTO_ACQUISTO: 'Atto di acquisto', ATTO_VENDITA: 'Atto di vendita',
      RICEVUTA: 'Ricevuta', SPESE: 'Spese', ALTRO: 'Altro'
    };
    return etichette[tipo] || 'Tipo documento non specificato';
  }

  nomeRuoloAnagrafica(ruolo: string): string {
    if (ruolo === 'CLIENTE') return 'Cliente';
    if (ruolo === 'FORNITORE') return 'Fornitore';
    if (ruolo === 'ENTRAMBI') return 'Cliente e fornitore';
    return 'Altro';
  }

  etichettaStatoPrimaNota(stato: StatoPrimaNota): string {
    if (stato === 'BOZZA') return 'Bozza';
    if (stato === 'CONTABILIZZATA') return 'Contabilizzata';
    if (stato === 'STORNATA') return 'Stornata';
    return 'Annullata';
  }

  etichettaOrigine(origine: OrigineScrittura | string): string {
    if (origine === 'MANUALE') return 'Manuale';
    if (origine === 'APERTURA') return 'Apertura';
    if (origine === 'RETTIFICA') return 'Rettifica';
    return 'Altro';
  }

  async carica(): Promise<void> {
    this.caricamento = true;
    this.errore = '';
    try {
      const [conti, causali, anagrafiche, primaNota, periodi] = await Promise.all([
        firstValueFrom(this.http.get<ContoContabile[]>(`${this.apiUrl}/contabilita/conti`)),
        firstValueFrom(this.http.get<CausaleContabile[]>(`${this.apiUrl}/contabilita/causali`)),
        firstValueFrom(this.http.get<AnagraficaAmministrativa[]>(`${this.apiUrl}/amministrazione/anagrafiche`)),
        firstValueFrom(this.http.get<PrimaNota[]>(`${this.apiUrl}/contabilita/prima-nota`)),
        firstValueFrom(this.http.get<PeriodoContabile[]>(`${this.apiUrl}/contabilita/periodi`))
      ]);
      this.conti = conti;
      this.causali = causali;
      this.anagrafiche = anagrafiche;
      this.primaNota = primaNota;
      this.periodi = periodi;
    } catch {
      this.errore = 'Non è stato possibile caricare il piano dei conti e la prima nota.';
    } finally {
      this.caricamento = false;
    }
  }

  get totaleAperturaDare(): number {
    return this.bilancio.reduce((totale, riga) => totale + riga.aperturaDare, 0);
  }

  get totaleAperturaAvere(): number {
    return this.bilancio.reduce((totale, riga) => totale + riga.aperturaAvere, 0);
  }

  get totaleMovimentiDare(): number {
    return this.bilancio.reduce((totale, riga) => totale + riga.movimentiDare, 0);
  }

  get totaleMovimentiAvere(): number {
    return this.bilancio.reduce((totale, riga) => totale + riga.movimentiAvere, 0);
  }

  get totaleSaldoFinaleDare(): number {
    return this.bilancio.reduce((totale, riga) => totale + riga.saldoFinaleDare, 0);
  }

  get totaleSaldoFinaleAvere(): number {
    return this.bilancio.reduce((totale, riga) => totale + riga.saldoFinaleAvere, 0);
  }

  get differenzaAperturaBilancio(): number {
    return Number((this.totaleAperturaDare - this.totaleAperturaAvere).toFixed(2));
  }

  get differenzaMovimentiBilancio(): number {
    return Number((this.totaleMovimentiDare - this.totaleMovimentiAvere).toFixed(2));
  }

  get differenzaSaldoFinaleBilancio(): number {
    return Number((this.totaleSaldoFinaleDare - this.totaleSaldoFinaleAvere).toFixed(2));
  }

  periodoApertoPerData(data: string): boolean {
    return this.periodi.some(p => p.stato === 'APERTO' && p.dataInizio <= data && p.dataFine >= data);
  }

  async creaPeriodo(): Promise<void> {
    if (this.salvataggio) return;
    this.salvataggio = true;
    this.errore = '';
    try {
      await firstValueFrom(this.http.post<PeriodoContabile>(`${this.apiUrl}/contabilita/periodi`, this.nuovoPeriodo));
      await this.carica();
      this.mostraSuccesso('Periodo contabile aperto.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile creare il periodo contabile.';
    } finally {
      this.salvataggio = false;
    }
  }

  async chiudiPeriodo(periodo: PeriodoContabile): Promise<void> {
    if (this.salvataggio) return;
    this.actionDialog.open({
      title: 'Chiudi periodo contabile',
      description: 'La chiusura blocca la contabilizzazione delle scritture nel periodo. Verifica prima che non restino bozze o operazioni da completare.',
      summary: [{ label: 'Periodo', value: String(periodo.anno) + ' · ' + periodo.dataInizio + ' – ' + periodo.dataFine },
        { label: 'Stato attuale', value: periodo.stato }],
      reasonRequired: true, reasonLabel: 'Motivo obbligatorio della chiusura', confirmLabel: 'Chiudi periodo',
      execute: async ({ reason }) => {
        this.salvataggio = true;
        try {
          await firstValueFrom(this.http.post<PeriodoContabile>(
            `${this.apiUrl}/contabilita/periodi/${periodo.id}/chiudi`, { motivo: reason }
          ));
          await this.carica();
          this.mostraSuccesso('Periodo contabile chiuso.');
        } finally { this.salvataggio = false; }
      }
    });
  }

  async riapriPeriodo(periodo: PeriodoContabile): Promise<void> {
    if (this.salvataggio) return;
    this.actionDialog.open({
      title: 'Riapri periodo contabile',
      description: 'La riapertura consente nuove operazioni nel periodo. Verifica i collegamenti fiscali e le scritture già contabilizzate prima di procedere.',
      summary: [{ label: 'Periodo', value: String(periodo.anno) + ' · ' + periodo.dataInizio + ' – ' + periodo.dataFine },
        { label: 'Stato attuale', value: periodo.stato }],
      reasonRequired: true, reasonLabel: 'Motivo obbligatorio della riapertura', confirmLabel: 'Riapri periodo',
      execute: async ({ reason }) => {
        this.salvataggio = true;
        try {
          await firstValueFrom(this.http.post<PeriodoContabile>(
            `${this.apiUrl}/contabilita/periodi/${periodo.id}/riapri`, { motivo: reason }
          ));
          await this.carica();
          this.mostraSuccesso('Periodo contabile riaperto.');
        } finally { this.salvataggio = false; }
      }
    });
  }

  async caricaBilancio(): Promise<void> {
    this.errore = '';
    this.bilancio = [];
    try {
      this.bilancio = await firstValueFrom(this.http.get<RigaBilancio[]>(
        `${this.apiUrl}/contabilita/bilancio-verifica/completo`,
        { params: { dal: this.reportDal, al: this.reportAl } }
      ));
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile generare il bilancio di verifica.';
    }
  }

  async caricaPartitario(): Promise<void> {
    if (this.caricamentoPartitario) return;
    if (!this.anagraficaPartitarioId) {
      this.partitario = [];
      this.partitarioCaricato = false;
      this.errore = 'Seleziona un cliente o fornitore per consultare il partitario.';
      return;
    }
    this.errore = '';
    this.partitario = [];
    this.partitarioCaricato = false;
    this.caricamentoPartitario = true;
    try {
      this.partitario = await firstValueFrom(this.http.get<RigaPartitario[]>(
        `${this.apiUrl}/contabilita/partitari/${this.tipoPartitarioPartitario}/${this.anagraficaPartitarioId}`,
        { params: { dal: this.reportDal, al: this.reportAl } }
      ));
      this.partitarioCaricato = true;
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile caricare il partitario.';
    } finally {
      this.caricamentoPartitario = false;
    }
  }

  aggiornaAnagraficaPartitario(anagraficaId: number | null): void {
    this.anagraficaPartitarioId = anagraficaId;
    this.partitario = [];
    this.partitarioCaricato = false;
  }

  aggiornaDatePartitario(): void {
    this.partitario = [];
    this.partitarioCaricato = false;
  }

  aggiornaTipoPartitario(tipo: TipoPartitarioOperativo): void {
    this.tipoPartitarioPartitario = tipo;
    if (!this.anagraficheCompatibiliPartitario().some(a => a.id === this.anagraficaPartitarioId)) {
      this.anagraficaPartitarioId = null;
    }
    this.partitario = [];
    this.partitarioCaricato = false;
  }

  anagraficheCompatibiliPartitario(): AnagraficaAmministrativa[] {
    return this.anagrafiche.filter(a => a.ruolo === this.tipoPartitarioPartitario || a.ruolo === 'ENTRAMBI');
  }

  get saldoFinalePartitario(): number {
    return this.partitario.length
      ? this.partitario[this.partitario.length - 1].saldoProgressivo
      : 0;
  }

  async caricaMastro(): Promise<void> {
    if (!this.contoMastroId) return;
    this.errore = '';
    this.mastro = [];
    try {
      this.mastro = await firstValueFrom(this.http.get<RigaMastro[]>(
        `${this.apiUrl}/contabilita/mastri/${this.contoMastroId}`,
        { params: { dal: this.reportDal, al: this.reportAl } }
      ));
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile caricare il mastro.';
    }
  }

  aggiornaMovimentabilitaConto(movimentabile: boolean): void {
    this.nuovoConto.movimentabile = movimentabile;
    if (!movimentabile) this.nuovoConto.tipoPartitario = 'NESSUNO';
  }

  aggiornaContoRiga(riga: { contoId: number | null; anagraficaId: number | null }, contoId: number | null): void {
    riga.contoId = contoId;
    if (!this.anagraficheCompatibili(contoId).some(a => a.id === riga.anagraficaId)) {
      riga.anagraficaId = null;
    }
  }

  richiedeAnagrafica(contoId: number | null): boolean {
    const conto = this.conti.find(c => c.id === contoId);
    return conto !== undefined && conto.tipoPartitario !== 'NESSUNO';
  }

  anagraficheCompatibili(contoId: number | null): AnagraficaAmministrativa[] {
    const conto = this.conti.find(c => c.id === contoId);
    if (!conto) return [];
    if (conto.tipoPartitario === 'CLIENTE') {
      return this.anagrafiche.filter(a => a.ruolo === 'CLIENTE' || a.ruolo === 'ENTRAMBI');
    }
    if (conto.tipoPartitario === 'FORNITORE') {
      return this.anagrafiche.filter(a => a.ruolo === 'FORNITORE' || a.ruolo === 'ENTRAMBI');
    }
    return [];
  }

  nomeTipoPartitario(tipo: TipoPartitarioConto): string {
    return tipo === 'CLIENTE' ? 'Clienti' : tipo === 'FORNITORE' ? 'Fornitori' : 'Non previsto';
  }

  async creaConto(): Promise<void> {
    if (this.salvataggio) return;
    this.salvataggio = true;
    this.errore = '';
    try {
      await firstValueFrom(this.http.post<ContoContabile>(`${this.apiUrl}/contabilita/conti`, this.nuovoConto));
      this.nuovoConto = { codice: '', descrizione: '', classe: 'ATTIVITA', tipoPartitario: 'NESSUNO', contoPadreId: null, movimentabile: true, attivo: true };
      await this.carica();
      this.mostraSuccesso('Conto aggiunto al piano dei conti.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile creare il conto.';
    } finally {
      this.salvataggio = false;
    }
  }

  private modelloCausale() {
    return {
      id: null as number | null,
      codice: '',
      descrizione: '',
      tipoDocumento: 'FATTURA_ACQUISTO' as TipoDocumento,
      anagraficaId: null as number | null,
      attiva: true,
      autocontabilizza: false,
      righe: [
        this.nuovaRigaCausale(1),
        this.nuovaRigaCausale(2)
      ]
    };
  }

  private nuovaRigaCausale(numeroRiga: number): RigaCausale {
    return {
      numeroRiga,
      contoId: null,
      fonteImporto: 'TOTALE_DOCUMENTO',
      verso: numeroRiga === 1 ? 'DARE' : 'AVERE',
      descrizione: '',
      associaAnagraficaDocumento: false
    };
  }

  aggiungiRigaCausale(): void {
    this.nuovaCausale.righe.push(this.nuovaRigaCausale(this.nuovaCausale.righe.length + 1));
  }

  rimuoviRigaCausale(index: number): void {
    if (this.nuovaCausale.righe.length <= 2) return;
    this.nuovaCausale.righe.splice(index, 1);
    this.nuovaCausale.righe.forEach((riga, i) => riga.numeroRiga = i + 1);
  }

  cambiaAnagraficaCausale(anagraficaId: number | null): void {
    this.nuovaCausale.anagraficaId = anagraficaId;
    if (!anagraficaId) this.nuovaCausale.autocontabilizza = false;
  }

  modificaCausale(causale: CausaleContabile): void {
    this.nuovaCausale = {
      id: causale.id,
      codice: causale.codice,
      descrizione: causale.descrizione,
      tipoDocumento: causale.tipoDocumento,
      anagraficaId: causale.anagraficaId,
      attiva: causale.attiva,
      autocontabilizza: causale.autocontabilizza,
      righe: causale.righe.map(riga => ({ ...riga }))
    };
    this.errore = '';
    this.successo = '';
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  nuovaCausaleVuota(): void {
    this.nuovaCausale = this.modelloCausale();
    this.errore = '';
  }

  async salvaCausale(): Promise<void> {
    if (this.salvataggio) return;
    if (this.nuovaCausale.righe.length < 2 || this.nuovaCausale.righe.some(r => !r.contoId || !r.descrizione.trim())) {
      this.errore = 'Completa almeno due righe indicando conto e descrizione.';
      return;
    }
    // La verifica server-side resta autoritativa: il controllo UI evita configurazioni evidentemente incoerenti.
    if (this.nuovaCausale.autocontabilizza && !this.nuovaCausale.anagraficaId) {
      this.errore = "Per l'autocontabilizzazione devi associare una controparte specifica.";
      return;
    }
    this.salvataggio = true;
    this.errore = '';
    const payload = {
      codice: this.nuovaCausale.codice,
      descrizione: this.nuovaCausale.descrizione,
      tipoDocumento: this.nuovaCausale.tipoDocumento,
      anagraficaId: this.nuovaCausale.anagraficaId,
      attiva: this.nuovaCausale.attiva,
      autocontabilizza: this.nuovaCausale.autocontabilizza,
      righe: this.nuovaCausale.righe.map(riga => ({
        numeroRiga: riga.numeroRiga,
        contoId: riga.contoId,
        fonteImporto: riga.fonteImporto,
        verso: riga.verso,
        descrizione: riga.descrizione,
        associaAnagraficaDocumento: riga.associaAnagraficaDocumento
      }))
    };
    try {
      if (this.nuovaCausale.id) {
        await firstValueFrom(this.http.put<CausaleContabile>(
          `${this.apiUrl}/contabilita/causali/${this.nuovaCausale.id}`, payload
        ));
      } else {
        await firstValueFrom(this.http.post<CausaleContabile>(`${this.apiUrl}/contabilita/causali`, payload));
      }
      this.nuovaCausale = this.modelloCausale();
      await this.carica();
      this.mostraSuccesso('Causale contabile salvata.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile salvare la causale.';
    } finally {
      this.salvataggio = false;
    }
  }

  aggiungiRiga(): void {
    this.nuovaScrittura.righe.push({
      numeroRiga: this.nuovaScrittura.righe.length + 1,
      contoId: null,
      anagraficaId: null,
      descrizione: '',
      dare: null,
      avere: null
    });
  }

  rimuoviRiga(index: number): void {
    if (this.nuovaScrittura.righe.length <= 2) return;
    this.nuovaScrittura.righe.splice(index, 1);
    this.nuovaScrittura.righe.forEach((riga, i) => riga.numeroRiga = i + 1);
  }

  get totaleDareBozza(): number {
    return this.nuovaScrittura.righe.reduce((totale, riga) => totale + (Number(riga.dare) || 0), 0);
  }

  get totaleAvereBozza(): number {
    return this.nuovaScrittura.righe.reduce((totale, riga) => totale + (Number(riga.avere) || 0), 0);
  }

  get differenzaBozza(): number {
    return Number((this.totaleDareBozza - this.totaleAvereBozza).toFixed(2));
  }

  get righeBozzaValide(): boolean {
    return this.nuovaScrittura.righe.length >= 2 && this.nuovaScrittura.righe.every(riga => {
      const dare = Number(riga.dare);
      const avere = Number(riga.avere);
      const importiValidi = [dare, avere].every(importo =>
        Number.isFinite(importo) && importo >= 0
          && Math.abs(importo * 100 - Math.round(importo * 100)) < 0.0000001
      );
      const anagraficaValida = !this.richiedeAnagrafica(riga.contoId)
        || this.anagraficheCompatibili(riga.contoId).some(a => a.id === riga.anagraficaId);
      return importiValidi && anagraficaValida
        && ((dare > 0 && avere === 0) || (avere > 0 && dare === 0));
    });
  }

  get contiMovimentabili(): ContoContabile[] {
    return this.conti.filter(conto => conto.attivo && conto.movimentabile);
  }

  async creaBozzaPrimaNota(): Promise<void> {
    if (this.salvataggio) return;
    if (this.nuovaScrittura.righe.some(riga => this.richiedeAnagrafica(riga.contoId)
        && !this.anagraficheCompatibili(riga.contoId).some(a => a.id === riga.anagraficaId))) {
      this.errore = 'Per ogni conto clienti o fornitori è obbligatorio selezionare una controparte con ruolo compatibile.';
      return;
    }
    if (!this.righeBozzaValide) {
      this.errore = 'Ogni riga deve avere un importo positivo solo in Dare oppure solo in Avere, con massimo due decimali.';
      return;
    }
    this.salvataggio = true;
    this.errore = '';
    const payload = {
      dataRegistrazione: this.nuovaScrittura.dataRegistrazione,
      descrizione: this.nuovaScrittura.descrizione,
      documentoId: null,
      origine: this.nuovaScrittura.origine,
      riferimentoOrigine: this.nuovaScrittura.riferimentoOrigine.trim() || null,
      chiaveIdempotenza: null,
      righe: this.nuovaScrittura.righe.map(riga => ({
        contoId: riga.contoId,
        numeroRiga: riga.numeroRiga,
        anagraficaId: riga.anagraficaId,
        descrizione: riga.descrizione,
        dare: riga.dare,
        avere: riga.avere
      }))
    };
    try {
      await firstValueFrom(this.http.post<PrimaNota>(`${this.apiUrl}/contabilita/prima-nota/bozze`, payload));
      this.nuovaScrittura = {
        dataRegistrazione: this.dataIsoLocale(new Date()),
        origine: 'MANUALE',
        riferimentoOrigine: '',
        descrizione: '',
        righe: [
          { numeroRiga: 1, contoId: null, anagraficaId: null, descrizione: '', dare: null, avere: null },
          { numeroRiga: 2, contoId: null, anagraficaId: null, descrizione: '', dare: null, avere: null }
        ]
      };
      await this.carica();
      this.mostraSuccesso('Bozza di prima nota salvata. Contabilizzala solo dopo aver verificato la quadratura.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile salvare la bozza di prima nota.';
    } finally {
      this.salvataggio = false;
    }
  }

  async contabilizza(entry: PrimaNota): Promise<void> {
    if (entry.stato !== 'BOZZA' || Math.abs(entry.differenza) > 0.001 || this.salvataggio) return;
    this.actionDialog.open({
      title: 'Contabilizza scrittura di prima nota',
      description: 'La scrittura verrà registrata definitivamente in partita doppia. Verifica prima quadratura, conti, data e periodo aperto.',
      summary: [{ label: 'Scrittura', value: '#' + entry.id + ' · ' + entry.descrizione },
        { label: 'Data', value: entry.dataRegistrazione }, { label: 'Stato', value: entry.stato },
        { label: 'Differenza', value: this.formattaEuro(entry.differenza) }],
      confirmLabel: 'Contabilizza scrittura',
      execute: async () => {
        this.salvataggio = true;
        try {
          await firstValueFrom(this.http.post<PrimaNota>(`${this.apiUrl}/contabilita/prima-nota/${entry.id}/contabilizza`, {}));
          await this.carica();
          this.mostraSuccesso('Scrittura contabilizzata.');
        } finally { this.salvataggio = false; }
      }
    });
  }

  async annullaBozza(entry: PrimaNota): Promise<void> {
    if (entry.stato !== 'BOZZA' || this.salvataggio) return;
    this.actionDialog.open({
      title: 'Annulla bozza di prima nota',
      description: 'La bozza sarà annullata e conservata nello storico. Non verrà cancellata.',
      summary: [{ label: 'Scrittura', value: '#' + entry.id + ' · ' + entry.descrizione },
        { label: 'Data', value: entry.dataRegistrazione }, { label: 'Stato', value: entry.stato }],
      reasonRequired: true, reasonLabel: 'Motivo obbligatorio', confirmLabel: 'Annulla bozza',
      execute: async ({ reason }) => {
        this.salvataggio = true;
        try {
          await firstValueFrom(this.http.post<PrimaNota>(
            `${this.apiUrl}/contabilita/prima-nota/${entry.id}/annulla`, { motivo: reason }
          ));
          await this.carica();
          this.mostraSuccesso('Bozza annullata e conservata nello storico.');
        } finally { this.salvataggio = false; }
      }
    });
  }

  async storna(entry: PrimaNota): Promise<void> {
    if (entry.stato !== 'CONTABILIZZATA' || entry.stornoId != null || this.salvataggio) return;
    this.actionDialog.open({
      title: 'Storna scrittura contabilizzata',
      description: 'Verrà generata una scrittura inversa collegata all’originale. La registrazione contabilizzata non sarà modificata né eliminata.',
      summary: [{ label: 'Scrittura originaria', value: '#' + entry.id + ' · ' + entry.descrizione },
        { label: 'Data originaria', value: entry.dataRegistrazione }, { label: 'Stato', value: entry.stato }],
      dateLabel: 'Data registrazione dello storno', initialDate: this.dataIsoLocale(new Date()),
      reasonRequired: true, reasonLabel: 'Motivo obbligatorio dello storno',
      confirmLabel: 'Genera scrittura inversa',
      execute: async ({ reason, date }) => {
        const parsed = new Date(`${date}T00:00:00`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || Number.isNaN(parsed.getTime()) || this.dataIsoLocale(parsed) !== date) {
          throw new Error('Inserisci una data valida nel formato AAAA-MM-GG.');
        }
        this.salvataggio = true;
        try {
          await firstValueFrom(this.http.post<PrimaNota>(
            `${this.apiUrl}/contabilita/prima-nota/${entry.id}/storna`, { dataRegistrazione: date, motivo: reason }
          ));
          await this.carica();
          this.mostraSuccesso('Scrittura inversa generata e collegata alla registrazione originaria.');
        } finally { this.salvataggio = false; }
      }
    });
  }

  nomeClasse(classe: ClasseConto): string {
    return ({
      ATTIVITA: 'Attività',
      PASSIVITA: 'Passività',
      PATRIMONIO_NETTO: 'Patrimonio netto',
      COSTO: 'Costo',
      RICAVO: 'Ricavo'
    } as Record<ClasseConto, string>)[classe];
  }

  formattaEuro(value?: number | null): string {
    return value == null ? '—' : new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
  }

  private dataIsoLocale(data: Date): string {
    const anno = data.getFullYear();
    const mese = String(data.getMonth() + 1).padStart(2, '0');
    const giorno = String(data.getDate()).padStart(2, '0');
    return `${anno}-${mese}-${giorno}`;
  }

  private mostraSuccesso(messaggio: string): void {
    this.successo = messaggio;
    window.setTimeout(() => this.successo = '', 4500);
  }
}
