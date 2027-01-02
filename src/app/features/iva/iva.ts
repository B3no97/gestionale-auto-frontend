import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, effect, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { FiscaleWorkspaceNavComponent } from '../fiscale/fiscale-workspace-nav';
import { PeriodoFiscaleService } from '../fiscale/periodo-fiscale.service';
import { ActionDialogService } from '../../shared/action-dialog/action-dialog.service';
import { propostaF24Trimestrale, propostaAccontoIva as calcolaPropostaAccontoIva, RegimeVersamentoTrimestrale, PropostaF24Iva } from './iva-f24-proposta';
export function messaggioErroreIva(error: any): string | null {
  const value = [error?.error?.message, error?.error?.detail, error?.error?.title,
    error?.error?.reason, error?.error?.error]
    .find(item => typeof item === 'string' && item.trim().length > 0);
  return value ? String(value).trim() : null;
}


type MetodoMargine = 'DA_VERIFICARE' | 'GLOBALE' | 'ANALITICO' | 'NON_APPLICABILE';
type ProvenienzaAcquisto = 'DA_VERIFICARE' | 'PRIVATO' | 'REGIME_MARGINE' | 'FRANCHIGIA_UE' | 'IVA_NON_DETRATTA' | 'ESENTE_ART_10_27_QUINQUIES' | 'ACQUISTO_IVA_DETRAIBILE' | 'IVA_ORDINARIA' | 'INTRACOMUNITARIO' | 'EXTRA_UE' | 'ALTRO';
type TrattamentoIva = 'DA_VERIFICARE' | 'REGIME_MARGINE' | 'ORDINARIO' | 'ESENTE' | 'NON_IMPONIBILE' | 'FUORI_CAMPO' | 'REVERSE_CHARGE';
type TrattamentoRigaIva = 'DA_VERIFICARE' | 'ORDINARIO' | 'ESENTE' | 'NON_IMPONIBILE' | 'FUORI_CAMPO' | 'REGIME_MARGINE' | 'REVERSE_CHARGE' | 'ALTRO';
type TipoOperazioneMargine = 'ACQUISTO' | 'VENDITA' | 'RIPARAZIONE' | 'SPESA_ACCESSORIA' | 'RETTIFICA_ACQUISTO' | 'RETTIFICA_VENDITA' | 'INTEGRAZIONE_ACQUISTO' | 'INTEGRAZIONE_VENDITA';

export function parametriAnteprimaAggregata(dal: string, al: string, riporto: number | null, credito: number | null): Record<string, string> {
  return {
    dal,
    al,
    riportoNegativoIniziale: String(riporto ?? 0),
    creditoIvaPrecedente: String(credito ?? 0)
  };
}

export function payloadApprovazioneAggregata(preview: any, ttlMinuti: number, motivo: string): Record<string, any> {
  if (preview?.versioneContratto !== environment.apiContractVersion || !preview?.snapshotHash || !preview?.dal || !preview?.al
      || !Array.isArray(preview.documentoIds) || preview.documentoIds.length === 0
      || preview.stato === 'APPROVATA' || preview.abilitata !== true) {
    throw new Error('Anteprima aggregata assente, vuota o già approvata.');
  }
  if (!Number.isInteger(ttlMinuti) || ttlMinuti < 5 || ttlMinuti > 1440) {
    throw new Error('La validità deve essere compresa tra 5 e 1440 minuti.');
  }
  if (!motivo?.trim()) throw new Error('La motivazione è obbligatoria.');
  return { versioneContratto: environment.apiContractVersion, dal: preview.dal, al: preview.al, documentoIds: [...preview.documentoIds],
    snapshotHash: preview.snapshotHash, ttlMinuti, motivo: motivo.trim() };
}

export function formattaEuroSeguro(value?: number | null): string {
  if (value == null || !Number.isFinite(value)) return '—';
  return new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
}

export function conteggioGruppo(value?: number | null): number {
  return value != null && Number.isFinite(value) && value >= 0 ? Math.trunc(value) : 0;
}

interface Auto {
  id: number;
  targa: string;
  marca: string;
  modello: string;
  stato: 'Disponibile' | 'Venduta';
}

interface Documento {
  id: number;
  tipo: string;
  tipoDocumentoXml?: string | null;
  stato: string;
  numeroDocumento?: string;
  descrizione?: string;
  dataDocumento: string;
  totale?: number | null;
}

interface ConfigurazioneIva {
  id: number;
  partitaIva: string;
  regimeFiscale: 'DA_VERIFICARE' | 'MARGINE' | 'ORDINARIO' | 'MISTO';
  metodoMargine: MetodoMargine;
  periodicita: 'DA_VERIFICARE' | 'MENSILE' | 'TRIMESTRALE';
  regimeVersamentoTrimestrale: RegimeVersamentoTrimestrale;
  stato: 'DA_CONFERMARE' | 'CONFERMATA';
  validaDal?: string | null;
  note?: string | null;
}

interface RegimeVeicolo {
  id: number;
  autoId: number;
  targa: string;
  marca: string;
  modello: string;
  documentoAcquistoId?: number | null;
  provenienzaAcquisto: ProvenienzaAcquisto;
  trattamento: TrattamentoIva;
  metodoMargine: MetodoMargine;
  statoVerifica: 'DA_VERIFICARE' | 'VALIDATO';
  riferimentoDocumentale?: string | null;
  noteVerifica?: string | null;
}

interface OperazioneMargine {
  id: number;
  autoId: number;
  targa: string;
  veicolo: string;
  documentoId: number;
  numeroDocumento?: string | null;
  dataDocumento: string;
  tipo: TipoOperazioneMargine;
  dataOperazione: string;
  annoProtocollo?: number | null;
  numeroProtocollo?: number | null;
  importoLordo: number;
  aliquotaIva?: number | null;
  riferimentoRiga?: string | null;
  note?: string | null;
  stato: 'DA_VERIFICARE' | 'VALIDATA' | 'STORNATA';
  metodoMargineSnapshot?: MetodoMargine | null;
  riferimentoNormativo?: string | null;
}

interface RegistrazioneIva {
  id: number;
  documentoId: number;
  numeroDocumento?: string | null;
  dataDocumento?: string | null;
  dataRegistrazione?: string | null;
  registroProtocollo?: string | null;
  annoProtocollo?: number | null;
  numeroProtocollo?: number | null;
  direzione: 'ACQUISTO' | 'VENDITA' | 'DA_VERIFICARE';
  stato: 'DA_VERIFICARE' | 'ANNULLATA' | 'VALIDATA' | 'CONTABILIZZATA' | 'STORNATA';
  righe: { aliquotaIva?: number | null; natura?: string | null; imponibile?: number | null; imposta?: number | null; trattamento?: TrattamentoRigaIva | null; percentualeDetraibilita?: number | null }[];
}

interface RigaIvaManuale {
  numeroRiga: number;
  aliquotaIva: number | null;
  natura: string;
  imponibile: number;
  imposta: number;
  esigibilitaIva: string;
  riferimentoNormativo: string;
  trattamento: TrattamentoRigaIva;
  percentualeDetraibilita: number | null;
}

interface RigaRegistroIva {
  registrazioneId: number;
  documentoId: number;
  numeroDocumento?: string | null;
  dataDocumento: string;
  dataRegistrazione: string;
  registroProtocollo?: string | null;
  annoProtocollo?: number | null;
  numeroProtocollo?: number | null;
  direzione: 'ACQUISTO' | 'VENDITA' | 'DA_VERIFICARE';
  numeroRiga: number;
  aliquotaIva?: number | null;
  natura?: string | null;
  imponibile?: number | null;
  imposta?: number | null;
  trattamento: TrattamentoRigaIva;
  percentualeDetraibilita?: number | null;
  impostaDetraibile: number;
  esigibilitaIva?: string | null;
}


interface LiquidazioneMargineGlobale {
  dal: string;
  al: string;
  periodicita: string;
  corrispettiviVendita: number;
  acquisti: number;
  riparazioni: number;
  speseAccessorie: number;
  rettificheAcquisti: number;
  rettificheVendite: number;
  margineDelPeriodo: number;
  eccedenzaNegativaIniziale: number;
  margineDopoRiporto: number;
  marginePositivoLordo: number;
  imponibileMargineTotale: number;
  ivaMargineTotale: number;
  eccedenzaNegativaDaRiportare: number;
  operazioniConsiderate: number;
  dettagli: { operazioneId: number; autoId: number; targa: string; documentoId: number; numeroDocumento?: string | null; dataOperazione: string; tipo: TipoOperazioneMargine; importo: number; aliquotaIva?: number | null; effettoSulCalcolo: string }[];
  ripartizioneAliquote?: { aliquotaIva: number; corrispettivi: number; percentualeRipartizione: number; margineLordo: number; imponibile: number; imposta: number }[];
  avvertenza: string;
}

interface LiquidazioneMargineSalvata {
  id: number;
  stato: 'BOZZA' | 'CONFERMATA' | 'ANNULLATA';
  prospetto: LiquidazioneMargineGlobale;
  creataDa: string;
  creataIl: string;
  confermataDa?: string | null;
  confermataIl?: string | null;
  annullataDa?: string | null;
  annullataIl?: string | null;
  motivoAnnullamento?: string | null;
}


interface LiquidazionePeriodicaIvaProspetto {
  dal: string;
  al: string;
  periodicita: string;
  ivaVenditeOrdinarie: number;
  ivaMargine: number;
  ivaVenditeTotali: number;
  ivaDetraibile: number;
  creditoPrecedente: number;
  saldo: number;
  importoDaVersare: number;
  creditoDaRiportare: number;
  righeRegistro: RigaRegistroIva[];
  avvertenza: string;
}

interface LiquidazionePeriodicaIvaSalvata {
  id: number;
  stato: 'BOZZA' | 'CONFERMATA' | 'ANNULLATA';
  prospetto: LiquidazionePeriodicaIvaProspetto;
  creataDa: string;
  creataIl: string;
  confermataDa?: string | null;
  confermataIl?: string | null;
  annullataDa?: string | null;
  annullataIl?: string | null;
  motivoAnnullamento?: string | null;
}

interface DifferimentoIvaView {
  id: number; liquidazioneId: number; anno: number; trimestre: number;
  importoPeriodo: number; importoRiportato: number; importoAggregato: number;
  importoDaVersare: number; stato: string; codiceTributo?: string | null; scadenza?: string | null;
}
interface PropostaAccontoAnnualeView {
  id: number; annoRiferimento: number; codiceTributo: string; baseCalcolo: number; importoProposto: number;
  importoGiaVersato: number; scadenza: string; metodoCalcolo: string;
}
interface RiconciliazioneAnnualeView {
  id: number; anno: number; stato: string; saldoDichiarazione: number;
  accontoF24Riconciliato: number; versamentiPeriodiciF24Riconciliati: number;
}
interface PropostaF24DaLiquidazione {
  id: number;
  liquidazioneId: number;
  codiceTributo: string;
  annoRiferimento: number;
  impostaBase: number;
  interessi: number;
  importoTotale: number;
  hashLiquidazione: string;
  scadenza: string;
  acconto6035Applicato: number;
}

interface MovimentoF24 {
  id: number;
  dataPagamento: string;
  protocollo?: string | null;
  codiceTributo: string;
  annoRiferimento: number;
  importoDebito: number;
  importoCredito: number;
  saldoNetto: number;
  liquidazioneId?: number | null;
  periodoDal?: string | null;
  periodoAl?: string | null;
  stato: 'DA_VERIFICARE' | 'VALIDATO' | 'ANNULLATO';
  note?: string | null;
  validatoIl?: string | null;
  motivoAnnullamento?: string | null;
}

interface RegistroIva {
  dal: string;
  al: string;
  baseDocumentiAcquistoNonMargine: number;
  impostaAcquisti: number;
  impostaDetraibile: number;
  baseDocumentiVenditaNonMargine: number;
  impostaVenditeOrdinarie: number;
  totaleRiepiloghiVenditeMargine: number;
  righe: RigaRegistroIva[];
}

@Component({
  selector: 'app-iva',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, FiscaleWorkspaceNavComponent],
  templateUrl: './iva.html',
  styleUrl: './iva.scss'
})
export class IvaComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly actionDialog = inject(ActionDialogService);
  private readonly route = inject(ActivatedRoute, { optional: true });
  private readonly router = inject(Router);
  private readonly apiUrl = environment.apiUrl;
  readonly periodoFiscale = inject(PeriodoFiscaleService);
  readonly versioneFrontend = environment.apiContractVersion;
  /** Gate deliberatamente chiuso finché Muse e Simone non verificano il runtime backend. */
  readonly approvazioneAggregataVerificaMuseSimone = false;
  private inizializzato = false;
  private ultimoPeriodo = '';
  private ultimaVersioneDati = -1;
  constructor() {
    effect(() => {
      const intervallo = this.periodoFiscale.intervallo();
      const periodo = this.periodoFiscale.periodo();
      const versioneDati = this.periodoFiscale.versioneDati();
      this.liquidazioneMargineDal = intervallo.dal;
      this.liquidazioneMargineAl = intervallo.al;
      this.anteprimaDal = intervallo.dal;
      this.anteprimaAl = intervallo.al;
      this.registroDal = intervallo.dal;
      this.registroAl = intervallo.al;
      this.paginaF24 = 0;
      const deveAggiornare = this.inizializzato
        && (periodo !== this.ultimoPeriodo || versioneDati !== this.ultimaVersioneDati);
      this.ultimoPeriodo = periodo;
      this.ultimaVersioneDati = versioneDati;
      if (deveAggiornare) {
        this.propostaF24DaLiquidazione = null;
        this.propostaF24DaLiquidazioneErrore = '';
        this.liquidazioneF24SelezionataId = null;
        this.differimentoLiquidazioneSelezionata = null;
        // Il cambio periodo invalida subito ogni risposta partita sul trimestre precedente.
        this.registroGenerazione++;
        this.anteprimaGenerazione++;
        this.registro = null;
        this.registroSuccesso = '';
        this.registroInCaricamento = false;
        this.anteprimaAggregata = null;
        this.anteprimaInCaricamento = false;
        this.liquidazioneMargine = null;
        this.anteprimaDal = intervallo.dal;
        this.anteprimaAl = intervallo.al;
        void this.carica();
      }
    });
  }

  sezione: 'periodo' | 'configurazione' | 'veicoli' | 'margine' | 'registrazioni' | 'registro' | 'anteprima' | 'liquidazione' | 'f24' = 'configurazione';
  caricamento = false;
  salvataggio = false;
  errore = '';
  successo = '';

  get configurazionePeriodoSicura(): boolean {
    const { dal } = this.periodoFiscale.intervallo();
    return this.configurazione.stato === 'CONFERMATA'
      && this.configurazione.periodicita === 'TRIMESTRALE'
      && this.configurazione.metodoMargine !== 'DA_VERIFICARE'
      && !!this.configurazione.validaDal
      && this.configurazione.validaDal <= dal;
  }

  get approvazioneAggregataConsentita(): boolean {
    return this.approvazioneAggregataVerificaMuseSimone && this.configurazionePeriodoSicura;
  }

  configurazione: ConfigurazioneIva = {
    id: 1,
    partitaIva: '02774460204',
    regimeFiscale: 'MARGINE',
    metodoMargine: 'DA_VERIFICARE',
    periodicita: 'TRIMESTRALE',
    regimeVersamentoTrimestrale: 'OPZIONE_ART7_DPR542',
    stato: 'DA_CONFERMARE',
    validaDal: null,
    note: 'Regime del margine indicato dall’azienda, da verificare documentalmente.'
  };

  auto: Auto[] = [];
  documenti: Documento[] = [];
  regimi: RegimeVeicolo[] = [];
  operazioni: OperazioneMargine[] = [];
  registrazioni: RegistrazioneIva[] = [];
  registro: RegistroIva | null = null;
  liquidazioneMargine: LiquidazioneMargineGlobale | null = null;
  liquidazioneMargineDal = '';
  liquidazioneMargineAl = '';
  liquidazioniMargine: LiquidazioneMargineSalvata[] = [];
  riportoNegativoIniziale: number | null = null;
  liquidazioniPeriodiche: LiquidazionePeriodicaIvaSalvata[] = [];
  liquidazioniMargineInCaricamento = false;
  creditoIvaPrecedente: number | null = null;
  anteprimaDal = '';
  anteprimaAl = '';
  anteprimaRiportoNegativoIniziale = 0;
  anteprimaCreditoIvaPrecedente = 0;
  anteprimaAggregata: any | null = null;
  anteprimaInCaricamento = false;
  approvazioneAggregataAnteprima: any | null = null;
  approvazioneAggregata: any | null = null;
  avvisoApprovazioneAggregata = '';
  ttlApprovazioneAggregataMinuti = 60;
  regimeVersamentoTrimestrale: RegimeVersamentoTrimestrale = 'OPZIONE_ART7_DPR542';
  debitoIvaDifferitoPrecedente = 0;
  saldoAnnualeNettoPrimaAcconto: number | null = null;
  accontoIvaVersato = 0;
  accontoIvaDaVersare = 0;
  movimentiF24: MovimentoF24[] = [];
  caricamentoF24 = false;
  propostaF24DaLiquidazione: PropostaF24DaLiquidazione | null = null;
  propostaF24DaLiquidazioneErrore = '';
  propostaF24DaLiquidazioneInCorso = false;
  liquidazioneF24SelezionataId: number | null = null;
  differimentoLiquidazioneSelezionata: DifferimentoIvaView | null = null;
  differimentoErrore = '';
  riconciliazioneAnnualeInCorso = false;
  riconciliazioneAnnualeErrore = '';
  riconciliazioneAnnualeRisultato: RiconciliazioneAnnualeView | null = null;
  riconciliazioneAnnuale = {
    anno: new Date().getFullYear(), saldoDichiarazione: 0, interessiDichiarazione: 0,
    accontoDichiarato: 0, versamentiPeriodiciDichiarati: 0,
    riferimentoDichiarazione: '', hashDichiarazione: '', motivo: ''
  };
  accontoAnnualeInCorso = false;
  accontoAnnualeErrore = '';
  accontoAnnualeRisultato: PropostaAccontoAnnualeView | null = null;
  accontoAnnuale = {
    annoRiferimento: new Date().getFullYear(), metodoCalcolo: 'STORICO',
    baseCalcolo: 0, riferimentoProva: '', hashProva: ''
  };
  registroInCaricamento = false;
  registroSuccesso = '';
  liquidazioniInCaricamento = false;
  liquidazioniErrore = '';
  private caricamentoGenerazione = 0;
  private registroGenerazione = 0;
  private anteprimaGenerazione = 0;
  private liquidazioniGenerazione = 0;
  private margineGenerazione = 0;
  private margineCalcoloGenerazione = 0;
  private f24Generazione = 0;
  ricercaF24 = '';
  filtroStatoF24: 'TUTTI' | 'DA_VERIFICARE' | 'VALIDATO' | 'ANNULLATO' = 'TUTTI';
  filtroPeriodoF24: 'PERIODO' | 'NON_COLLEGATI' | 'TUTTI' = 'PERIODO';
  paginaF24 = 0;
  readonly dimensionePaginaF24 = 10;
  nuovoF24 = {
    dataPagamento: new Date().toISOString().slice(0, 10),
    protocollo: '',
    codiceTributo: '6001',
    annoRiferimento: new Date().getFullYear(),
    importoDebito: 0,
    importoCredito: 0,
    liquidazioneId: null as number | null,
    note: ''
  };
  registroDal = new Date(new Date().getFullYear(), 0, 1).toISOString().slice(0, 10);
  registroAl = new Date().toISOString().slice(0, 10);

  classificazione = {
    autoId: null as number | null,
    provenienzaAcquisto: 'DA_VERIFICARE' as ProvenienzaAcquisto,
    trattamento: 'DA_VERIFICARE' as TrattamentoIva,
    metodoMargine: 'DA_VERIFICARE' as MetodoMargine,
    statoVerifica: 'DA_VERIFICARE' as 'DA_VERIFICARE' | 'VALIDATO',
    documentoAcquistoId: null as number | null,
    riferimentoDocumentale: '',
    noteVerifica: ''
  };

  nuovaOperazione = {
    autoId: null as number | null,
    documentoId: null as number | null,
    tipo: 'ACQUISTO' as TipoOperazioneMargine,
    importoLordo: null as number | null,
    aliquotaIva: null as number | null,
    riferimentoRiga: '',
    note: ''
  };

  apriAzioneModal(titolo: string, messaggio: string, etichettaConferma: string,
      richiedeMotivo: boolean, esegui: (motivo: string) => Promise<void>, motivoIniziale = ''): void {
    this.actionDialog.open({
      title: titolo,
      description: messaggio,
      reasonRequired: richiedeMotivo,
      reasonLabel: richiedeMotivo ? 'Motivo obbligatorio per l’audit' : undefined,
      initialReason: motivoIniziale,
      confirmLabel: etichettaConferma,
      execute: async ({ reason }) => {
        this.errore = '';
        await esegui(reason);
        if (this.errore) throw new Error(this.errore);
      }
    });
  }

  azioneRegistrazioneIva(registrazione: RegistrazioneIva, azione: 'annulla' | 'storna'): void {
    if (this.salvataggio || (azione === 'annulla' && registrazione.stato !== 'DA_VERIFICARE')
        || (azione === 'storna' && registrazione.stato !== 'VALIDATA')) return;
    const annullamento = azione === 'annulla';
    const totale = registrazione.righe.reduce((sum, r) => sum + (r.imponibile || 0), 0);
    const imposta = registrazione.righe.reduce((sum, r) => sum + (r.imposta || 0), 0);
    this.actionDialog.open({
      title: annullamento ? 'Annulla registrazione IVA' : 'Storna registrazione IVA',
      description: annullamento
        ? 'La registrazione DA_VERIFICARE sarà marcata ANNULLATA senza cancellare righe o documento. Non entrerà nei registri e nelle liquidazioni.'
        : 'La registrazione VALIDATA sarà marcata STORNATA. Lo storico e gli snapshot restano consultabili.',
      summary: [
        { label: 'Documento', value: (registrazione.numeroDocumento || ('#' + registrazione.documentoId)) },
        { label: 'Periodo', value: registrazione.dataDocumento || registrazione.dataRegistrazione || 'Non indicata' },
        { label: 'Imponibile riepiloghi', value: formattaEuroSeguro(totale) },
        { label: 'IVA riepiloghi', value: formattaEuroSeguro(imposta) },
        { label: 'Stato prima', value: registrazione.stato },
        { label: 'Stato dopo', value: annullamento ? 'ANNULLATA' : 'STORNATA' }
      ],
      reasonRequired: true,
      reasonLabel: 'Motivo obbligatorio (audit)',
      confirmLabel: annullamento ? 'Annulla registrazione' : 'Storna registrazione',
      execute: async ({ reason }) => {
        if (this.salvataggio || !reason.trim()) throw new Error('Il motivo è obbligatorio.');
        this.salvataggio = true;
        this.errore = '';
        try {
          await firstValueFrom(this.http.post<RegistrazioneIva>(
            `${this.apiUrl}/iva/registrazioni/${registrazione.id}/${azione}`, { motivo: reason.trim() }
          ));
          this.periodoFiscale.notificaModificaDati();
          await this.carica();
          this.mostraSuccesso(annullamento
            ? 'Registrazione IVA annullata. Documento e storico sono conservati.'
            : 'Registrazione IVA stornata. Documento e storico sono conservati.');
        } catch (error: any) {
          this.errore = error?.error?.message || 'Operazione non riuscita. Verificare i collegamenti fiscali e riprovare.';
          throw new Error(this.errore);
        } finally { this.salvataggio = false; }
      }
    });
  }

  get registrazioniPeriodo(): RegistrazioneIva[] {
    const { dal, al } = this.periodoFiscale.intervallo();
    return this.registrazioni.filter(r => {
      const data = (r.dataRegistrazione || r.dataDocumento || '').slice(0, 10);
      return !!data && data >= dal && data <= al;
    });
  }

  get registrazioniAttivePeriodo(): RegistrazioneIva[] {
    return this.registrazioniPeriodo.filter(r => r.stato !== 'ANNULLATA' && r.stato !== 'STORNATA');
  }

  get operazioniMarginePeriodo(): OperazioneMargine[] {
    const { dal, al } = this.periodoFiscale.intervallo();
    return this.operazioni.filter(op => {
      const data = (op.dataOperazione || op.dataDocumento || '').slice(0, 10);
      return !!data && data >= dal && data <= al;
    });
  }

  get registrazioniAttive(): RegistrazioneIva[] {
    return this.registrazioni.filter(r => r.stato !== 'ANNULLATA' && r.stato !== 'STORNATA');
  }

  ricercaDocumentoMargine = '';
  paginaDocumentoMargine = 0;
  readonly dimensionePaginaDocumentoMargine = 10;

  nuovaRegistrazioneManuale = {
    documentoId: null as number | null,
    dataRegistrazione: new Date().toISOString().slice(0, 10),
    direzione: 'ACQUISTO' as 'ACQUISTO' | 'VENDITA',
    tipoDocumentoXml: 'TD01',
    motivo: '',
    righe: [{
      numeroRiga: 1, aliquotaIva: 22, natura: '', imponibile: 0, imposta: 0,
      esigibilitaIva: 'I', riferimentoNormativo: '',
      trattamento: 'DA_VERIFICARE' as TrattamentoRigaIva, percentualeDetraibilita: null as number | null
    }] as RigaIvaManuale[]
  };

  avviaOperazioneDaVeicolo(veicoloId: number | null): void {
    if (!veicoloId) return;
    void this.router.navigate(['/admin/fiscale/registro-margine'], { queryParams: { veicoloId } });
  }

  ngOnInit(): void {
    this.route?.data.subscribe(data => {
      const routeSection = data['sezione'];
      if (typeof routeSection === 'string') this.sezione = routeSection as typeof this.sezione;
    });
    this.route?.queryParamMap.subscribe(params => {
      const veicoloId = Number(params.get('veicoloId'));
      const documentoId = Number(params.get('documentoId'));
      const tipo = params.get('tipo');
      this.nuovaOperazione.autoId = veicoloId > 0 ? veicoloId : null;
      this.nuovaOperazione.documentoId = documentoId > 0 ? documentoId : null;
      if (tipo === 'ACQUISTO' || tipo === 'VENDITA') this.nuovaOperazione.tipo = tipo;
      if (veicoloId > 0 || documentoId > 0) this.sezione = 'margine';
    });
    this.inizializzato = true;
    const sezione = this.route?.snapshot.data['sezione'];
    const sezioni: string[] = ['periodo', 'configurazione', 'veicoli', 'margine', 'registrazioni', 'registro', 'anteprima', 'liquidazione', 'f24'];
    if (sezioni.includes(sezione)) this.sezione = sezione as typeof this.sezione;
    void this.carica();
  }

  async carica(): Promise<void> {
    const generazione = ++this.caricamentoGenerazione;
    const periodo = this.periodoFiscale.periodo();
    this.caricamento = true;
    this.errore = '';
    try {
      const [config, auto, documenti, regimi, operazioni, registrazioni] = await Promise.all([
        firstValueFrom(this.http.get<ConfigurazioneIva>(`${this.apiUrl}/iva/configurazione`)),
        firstValueFrom(this.http.get<Auto[]>(`${this.apiUrl}/auto`)),
        firstValueFrom(this.http.get<Documento[]>(`${this.apiUrl}/amministrazione/documenti`)),
        firstValueFrom(this.http.get<RegimeVeicolo[]>(`${this.apiUrl}/iva/veicoli`)),
        firstValueFrom(this.http.get<OperazioneMargine[]>(`${this.apiUrl}/iva/margine/operazioni`)),
        firstValueFrom(this.http.get<RegistrazioneIva[]>(`${this.apiUrl}/iva/registrazioni`))
      ]);
      if (generazione !== this.caricamentoGenerazione || periodo !== this.periodoFiscale.periodo()) return;
      this.configurazione = {
        ...config,
        periodicita: config.periodicita || 'DA_VERIFICARE',
        regimeVersamentoTrimestrale: config.regimeVersamentoTrimestrale || 'OPZIONE_ART7_DPR542'
      };
      this.regimeVersamentoTrimestrale = this.configurazione.regimeVersamentoTrimestrale;
      this.inizializzaPeriodoMargine();
      this.auto = auto;
      this.documenti = documenti;
      this.regimi = regimi;
      this.operazioni = operazioni;
      this.registrazioni = registrazioni;
      await Promise.all([this.caricaLiquidazioniMargine(), this.caricaLiquidazioniPeriodiche()]);
    } catch (error: any) {
      if (generazione === this.caricamentoGenerazione) {
        this.errore = error?.error?.message || 'Non è stato possibile caricare i dati IVA.';
      }
    } finally {
      if (generazione === this.caricamentoGenerazione) this.caricamento = false;
    }
  }

  get documentiAcquisto(): Documento[] {
    const disponibili = this.documenti.filter(d => d.stato !== 'ARCHIVIATO');
    const acquisti = disponibili.filter(d => d.tipo === 'FATTURA_ACQUISTO' || d.tipo === 'ATTO_ACQUISTO' || d.tipo === 'RICEVUTA');
    return acquisti.length ? acquisti : disponibili;
  }

  richiedeAliquotaVendita(): boolean {
    return this.nuovaOperazione.tipo === 'VENDITA'
      || this.nuovaOperazione.tipo === 'RETTIFICA_VENDITA'
      || this.nuovaOperazione.tipo === 'INTEGRAZIONE_VENDITA';
  }

  aggiornaAliquotaOperazione(): void {
    if (!this.richiedeAliquotaVendita()) this.nuovaOperazione.aliquotaIva = null;
    this.paginaDocumentoMargine = 0;
  }

  get documentiOperazione(): Documento[] {
    const disponibili = this.documenti.filter(d => d.stato !== 'ARCHIVIATO');
    const coerenti = disponibili.filter(d => {
      switch (this.nuovaOperazione.tipo) {
        case 'ACQUISTO': return ['FATTURA_ACQUISTO', 'ATTO_ACQUISTO', 'RICEVUTA'].includes(d.tipo);
        case 'VENDITA': return ['FATTURA_VENDITA', 'ATTO_VENDITA'].includes(d.tipo);
        case 'RIPARAZIONE':
        case 'SPESA_ACCESSORIA': return ['FATTURA_ACQUISTO', 'SPESE'].includes(d.tipo);
        case 'RETTIFICA_ACQUISTO':
        case 'RETTIFICA_VENDITA': return d.tipo === 'NOTA_CREDITO';
        case 'INTEGRAZIONE_ACQUISTO':
        case 'INTEGRAZIONE_VENDITA': return d.tipo === 'NOTA_DEBITO';
      }
    });
    // Non lasciare la tendina vuota: i documenti di tipo ALTRO/manuale sono visibili,
    // ma il backend richiede motivazione e verifica prima di accettare l'operazione.
    return coerenti.length ? coerenti : disponibili;
  }

  get documentiOperazionePaginati(): Documento[] {
    const query = this.ricercaDocumentoMargine.trim().toLocaleLowerCase('it-IT');
    const filtrati = this.documentiOperazione.filter(d =>
      !query || [d.tipo, d.numeroDocumento || '', String(d.id), d.dataDocumento || '']
        .some(value => value.toLocaleLowerCase('it-IT').includes(query)));
    const start = this.paginaDocumentoMargine * this.dimensionePaginaDocumentoMargine;
    return filtrati.slice(start, start + this.dimensionePaginaDocumentoMargine);
  }

  get numeroPagineDocumentoMargine(): number {
    const query = this.ricercaDocumentoMargine.trim().toLocaleLowerCase('it-IT');
    const count = this.documentiOperazione.filter(d =>
      !query || [d.tipo, d.numeroDocumento || '', String(d.id), d.dataDocumento || '']
        .some(value => value.toLocaleLowerCase('it-IT').includes(query))).length;
    return Math.max(1, Math.ceil(count / this.dimensionePaginaDocumentoMargine));
  }

  paginaDocumentoPrecedente(): void {
    this.paginaDocumentoMargine = Math.max(0, this.paginaDocumentoMargine - 1);
  }

  paginaDocumentoSuccessiva(): void {
    this.paginaDocumentoMargine = Math.min(this.numeroPagineDocumentoMargine - 1, this.paginaDocumentoMargine + 1);
  }

  get documentoOperazioneSelezionato(): Documento | undefined {
    return this.documenti.find(d => d.id === this.nuovaOperazione.documentoId);
  }

  get documentoManualeSelezionato(): Documento | undefined {
    return this.documenti.find(d => d.id === this.nuovaRegistrazioneManuale.documentoId);
  }

  get richiedeMotivoDocumentoGenerico(): boolean {
    return this.documentoOperazioneSelezionato?.tipo === 'ALTRO';
  }

  get documentiOperazioneSenzaTipoCoerente(): boolean {
    const disponibili = this.documenti.filter(d => d.stato !== 'ARCHIVIATO');
    return disponibili.length > 0 && !disponibili.some(d => {
      switch (this.nuovaOperazione.tipo) {
        case 'ACQUISTO': return ['FATTURA_ACQUISTO', 'ATTO_ACQUISTO', 'RICEVUTA'].includes(d.tipo);
        case 'VENDITA': return ['FATTURA_VENDITA', 'ATTO_VENDITA'].includes(d.tipo);
        case 'RIPARAZIONE':
        case 'SPESA_ACCESSORIA': return ['FATTURA_ACQUISTO', 'SPESE'].includes(d.tipo);
        case 'RETTIFICA_ACQUISTO':
        case 'RETTIFICA_VENDITA': return d.tipo === 'NOTA_CREDITO';
        case 'INTEGRAZIONE_ACQUISTO':
        case 'INTEGRAZIONE_VENDITA': return d.tipo === 'NOTA_DEBITO';
      }
    });
  }


  inizializzaPeriodoMargine(): void {
    // Unica fonte di verità: il trimestre condiviso da revisione, anteprime e approvazione.
    const { dal, al } = this.periodoFiscale.intervallo();
    this.liquidazioneMargineDal = dal;
    this.liquidazioneMargineAl = al;
    this.anteprimaDal = dal;
    this.anteprimaAl = al;
    this.anteprimaAggregata = null;
    this.approvazioneAggregataAnteprima = null;
    this.approvazioneAggregata = null;
    this.liquidazioneMargine = null;
  }


  async caricaLiquidazioniMargine(): Promise<void> {
    const generazione = ++this.margineGenerazione;
    this.liquidazioniMargineInCaricamento = true;
    try {
      const risultato = await firstValueFrom(this.http.get<LiquidazioneMargineSalvata[]>(
        `${this.apiUrl}/iva/margine/liquidazioni`
      ));
      if (generazione === this.margineGenerazione) this.liquidazioniMargine = risultato;
    } catch (error: any) {
      if (generazione === this.margineGenerazione) {
        this.errore = error?.error?.message || 'Storico chiusure margine non disponibile.';
      }
    } finally {
      if (generazione === this.margineGenerazione) this.liquidazioniMargineInCaricamento = false;
    }
  }

  async creaBozzaLiquidazioneMargine(): Promise<void> {
    if (this.salvataggio) return;
    this.salvataggio = true;
    this.errore = '';
    try {
      await firstValueFrom(this.http.post<LiquidazioneMargineSalvata>(
        `${this.apiUrl}/iva/margine/liquidazioni/bozza`,
        {
          dal: this.periodoFiscale.intervallo().dal,
          al: this.periodoFiscale.intervallo().al,
          riportoNegativoIniziale: this.riportoNegativoIniziale
        }
      ));
      await this.caricaLiquidazioniMargine();
      this.riportoNegativoIniziale = null;
      this.mostraSuccesso('Bozza di chiusura del periodo salvata. Puoi confermarla dopo aver verificato il prospetto.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile salvare la bozza di chiusura.';
    } finally {
      this.salvataggio = false;
    }
  }


  async annullaBozzaLiquidazioneMargine(liquidazione: LiquidazioneMargineSalvata): Promise<void> {
    if (liquidazione.stato !== 'BOZZA' || this.salvataggio) return;
    this.apriAzioneModal('Annulla bozza margine', 'La bozza resterà nello storico con motivazione. Il periodo potrà essere rielaborato solo se non è chiuso.', 'Annulla bozza', true, async motivo => {
      this.salvataggio = true; this.errore = '';
      try {
        await firstValueFrom(this.http.post<LiquidazioneMargineSalvata>(
          `${this.apiUrl}/iva/margine/liquidazioni/${liquidazione.id}/annulla`, { motivo }
        ));
        await this.caricaLiquidazioniMargine();
        this.mostraSuccesso('Bozza annullata. Il periodo può essere nuovamente elaborato.');
      } catch (error: any) { this.errore = error?.error?.message || 'Non è stato possibile annullare la bozza.'; }
      finally { this.salvataggio = false; }
    });
  }  async confermaLiquidazioneMargine(liquidazione: LiquidazioneMargineSalvata): Promise<void> {
    if (liquidazione.stato !== 'BOZZA' || this.salvataggio) return;
    this.apriAzioneModal('Conferma chiusura margine', 'La conferma congela le operazioni del periodo: non potranno essere modificate o stornate.', 'Conferma chiusura', false, async () => {
      this.salvataggio = true; this.errore = '';
      try {
        await firstValueFrom(this.http.post<LiquidazioneMargineSalvata>(
          `${this.apiUrl}/iva/margine/liquidazioni/${liquidazione.id}/conferma`, {}
        ));
        await this.caricaLiquidazioniMargine();
        this.mostraSuccesso('Periodo confermato e congelato nello storico.');
      } catch (error: any) { this.errore = error?.error?.message || 'Non è stato possibile confermare il periodo.'; }
      finally { this.salvataggio = false; }
    });
  }  async calcolaAnteprimaAggregata(): Promise<void> {
    const generazione = ++this.anteprimaGenerazione;
    const periodo = this.periodoFiscale.periodo();
    const { dal, al } = this.periodoFiscale.intervallo();
    this.anteprimaDal = dal;
    this.anteprimaAl = al;
    this.errore = '';
    this.successo = '';
    this.anteprimaAggregata = null;
    this.anteprimaInCaricamento = true;
    try {
      const risultato = await firstValueFrom(this.http.get<any>(
        `${this.apiUrl}/iva/revisione/anteprima-aggregata`,
        { params: parametriAnteprimaAggregata(
          dal, al, this.anteprimaRiportoNegativoIniziale, this.anteprimaCreditoIvaPrecedente
        ) }
      ));
      if (generazione !== this.anteprimaGenerazione || periodo !== this.periodoFiscale.periodo()) return;
      if (risultato?.versioneEndpoint !== environment.apiContractVersion
          || risultato?.versioneContratto !== environment.apiContractVersion
          || risultato?.dal !== dal || risultato?.al !== al) {
        this.anteprimaAggregata = null;
        this.approvazioneAggregataAnteprima = null;
        this.avvisoApprovazioneAggregata = 'Anteprima non compatibile: richiesta API .21 e periodo condiviso identico.';
        this.errore = this.avvisoApprovazioneAggregata;
        return;
      }
      this.anteprimaAggregata = risultato;
      await this.caricaApprovazioneAggregata();
      this.mostraSuccesso(`Anteprima IVA calcolata per ${this.periodoFiscale.etichetta}. Nessun dato fiscale è stato registrato.`);
    } catch (error: any) {
      if (generazione === this.anteprimaGenerazione && periodo === this.periodoFiscale.periodo()) {
        this.errore = error?.error?.message || 'Non è stato possibile calcolare la simulazione aggregata IVA.';
      }
    } finally {
      if (generazione === this.anteprimaGenerazione) this.anteprimaInCaricamento = false;
    }
  }

  async caricaApprovazioneAggregata(): Promise<void> {
    if (!this.anteprimaAggregata) return;
    const { dal, al } = this.periodoFiscale.intervallo();
    this.anteprimaDal = dal; this.anteprimaAl = al;
    if (this.anteprimaAggregata.dal !== dal || this.anteprimaAggregata.al !== al) {
      this.approvazioneAggregataAnteprima = null;
      this.avvisoApprovazioneAggregata = 'Periodo non atomico: ricalcolare l’anteprima sul trimestre condiviso.';
      return;
    }
    try {
      const risultato = await firstValueFrom(this.http.get<any>(
        `${this.apiUrl}/iva/revisione/anteprima-aggregata/approvazione`,
        { params: { dal, al } }
      ));
      if (risultato?.versioneEndpoint !== environment.apiContractVersion
          || risultato?.versioneContratto !== environment.apiContractVersion
          || risultato?.dal !== dal || risultato?.al !== al) {
        this.approvazioneAggregataAnteprima = null;
        this.approvazioneAggregata = null;
        this.avvisoApprovazioneAggregata = 'Contratto approvazione o periodo non compatibile: attesa API .21 sul trimestre condiviso.';
        return;
      }
      this.approvazioneAggregataAnteprima = risultato;
      this.approvazioneAggregata = risultato;
      this.avvisoApprovazioneAggregata = '';
    } catch (error: any) {
      this.approvazioneAggregataAnteprima = null;
      this.approvazioneAggregata = null;
      this.avvisoApprovazioneAggregata = error?.error?.message || 'Endpoint approvazione .19 non disponibile: verificare il deploy backend prima di usare questa funzione.';
    }
  }

  approvaAnteprimaAggregata(): void {
    if (!this.approvazioneAggregataConsentita) {
      this.avvisoApprovazioneAggregata = !this.configurazionePeriodoSicura
        ? 'Approvazione bloccata: configurazione trimestrale esplicita non verificata per il periodo selezionato.'
        : 'Approvazione bloccata fino alla verifica live congiunta Muse/Simone del contratto .21.';
      return;
    }
    const p = this.approvazioneAggregataAnteprima;
    if (!p?.snapshotHash || !Array.isArray(p.documentoIds) || !p.documentoIds.length
        || this.salvataggio || p.stato === 'APPROVATA') return;
    this.apriAzioneModal('Approva anteprima IVA aggregata',
      `Saranno inclusi ${p.documenti} documenti nel periodo ${p.dal} – ${p.al}. L'approvazione scade automaticamente e viene invalidata se cambia anche un solo documento.`,
      'Approva snapshot', true, async (motivo) => {
        this.salvataggio = true;
        try {
          this.approvazioneAggregata = await firstValueFrom(this.http.post<any>(
            `${this.apiUrl}/iva/revisione/anteprima-aggregata/approvazione`,
            payloadApprovazioneAggregata(p, this.ttlApprovazioneAggregataMinuti, motivo)
          ));
          await this.caricaApprovazioneAggregata();
          this.mostraSuccesso('Approvazione registrata per il solo snapshot indicato. Nessuna fattura è stata validata.');
        } catch (error: any) {
          this.errore = error?.error?.message || 'Approvazione non riuscita: ricalcolare l’anteprima.';
          throw new Error(this.errore);
        } finally { this.salvataggio = false; }
      });
  }

  revocaApprovazioneAggregata(): void {
    const id = this.approvazioneAggregata?.id || this.approvazioneAggregata?.dettaglio?.[0]?.approvalId;
    if (!id || this.salvataggio) return;
    this.apriAzioneModal('Revoca approvazione aggregata',
      'La revoca blocca nuove validazioni e liquidazioni per tutti i documenti inclusi nello snapshot.',
      'Revoca approvazione', true, async (motivo) => {
        this.salvataggio = true;
        try {
          await firstValueFrom(this.http.post<any>(
            `${this.apiUrl}/iva/revisione/anteprima-aggregata/approvazione/${id}/revoca`, { motivo }
          ));
          await this.caricaApprovazioneAggregata();
          this.mostraSuccesso('Approvazione revocata e audit conservato.');
        } catch (error: any) {
          this.errore = error?.error?.message || 'Revoca non riuscita.';
          throw new Error(this.errore);
        } finally { this.salvataggio = false; }
      });
  }

  async calcolaMargineGlobale(): Promise<void> {
    const generazione = ++this.margineCalcoloGenerazione;
    const periodo = this.periodoFiscale.periodo();
    const { dal, al } = this.periodoFiscale.intervallo();
    this.liquidazioneMargine = null;
    this.errore = '';
    try {
      const risultato = await firstValueFrom(this.http.get<LiquidazioneMargineGlobale>(
        `${this.apiUrl}/iva/margine/liquidazione`, { params: { dal, al } }
      ));
      if (generazione === this.margineCalcoloGenerazione && periodo === this.periodoFiscale.periodo()) {
        this.liquidazioneMargine = risultato;
        this.mostraSuccesso(`Prospetto del margine calcolato per ${this.periodoFiscale.etichetta}.`);
      }
    } catch (error: any) {
      if (generazione === this.margineCalcoloGenerazione && periodo === this.periodoFiscale.periodo()) {
        this.errore = error?.error?.message || 'Non è stato possibile calcolare il prospetto del margine globale.';
      }
    }
  }


  get liquidazioniPeriodichePeriodo(): LiquidazionePeriodicaIvaSalvata[] {
    const { dal, al } = this.periodoFiscale.intervallo();
    return this.liquidazioniPeriodiche.filter(l => l.prospetto.dal === dal && l.prospetto.al === al);
  }

  get anniFiscaliDisponibili(): number[] {
    const years = this.liquidazioniPeriodiche.filter(l => l.stato === 'CONFERMATA')
      .map(l => Number(l.prospetto.al.slice(0, 4))).filter(y => y >= 2000 && y <= 2100);
    const current = new Date().getFullYear();
    return [...new Set([...years, current])].sort((a, b) => b - a);
  }

  rettificaLiquidazionePeriodica(liquidazione: LiquidazionePeriodicaIvaSalvata): void {
    if (liquidazione.stato !== 'CONFERMATA' || this.salvataggio) return;
    this.apriAzioneModal('Rettifica liquidazione del periodo',
      'La rettifica ricalcola la liquidazione selezionata e i periodi confermati successivi. La versione precedente resta nello storico; indica il motivo e verifica la sequenza prima di procedere.',
      'Avvia rettifica', true, async motivo => {
        this.salvataggio = true; this.errore = '';
        try {
          await firstValueFrom(this.http.post(this.apiUrl + '/iva/liquidazioni-periodiche/' + liquidazione.id + '/rettifiche', { motivo }));
          await this.caricaLiquidazioniPeriodiche();
          this.mostraSuccesso('Rettifica registrata con storico versioni. Verifica nuovamente le proposte F24 dei periodi coinvolti.');
        } catch (error: any) { this.errore = messaggioErroreIva(error) || 'Rettifica della liquidazione non riuscita.'; throw new Error(this.errore); }
        finally { this.salvataggio = false; }
      });
  }

  async registraDifferimentoLiquidazione(liquidazione: LiquidazionePeriodicaIvaSalvata): Promise<void> {
    if (liquidazione.stato !== 'CONFERMATA' || this.salvataggio) return;
    this.salvataggio = true; this.differimentoErrore = ''; this.differimentoLiquidazioneSelezionata = null;
    try {
      this.differimentoLiquidazioneSelezionata = await firstValueFrom(this.http.post<DifferimentoIvaView>(
        this.apiUrl + '/iva/liquidazioni-periodiche/' + liquidazione.id + '/differimento', null
      ));
      this.mostraSuccesso('Esito del differimento registrato per la liquidazione selezionata.');
    } catch (error: any) { this.differimentoErrore = messaggioErroreIva(error) || 'Non è stato possibile registrare il differimento.'; }
    finally { this.salvataggio = false; }
  }

  async confermaRiconciliazioneAnnuale(): Promise<void> {
    const form = this.riconciliazioneAnnuale;
    if (this.riconciliazioneAnnualeInCorso || !this.anniFiscaliDisponibili.includes(form.anno)
        || !form.riferimentoDichiarazione.trim() || !/^[0-9a-fA-F]{64}$/.test(form.hashDichiarazione)
        || !form.motivo.trim() || [form.saldoDichiarazione, form.accontoDichiarato, form.versamentiPeriodiciDichiarati]
          .some(v => !Number.isFinite(v) || v < 0)) {
      this.riconciliazioneAnnualeErrore = 'Completa anno, importi non negativi, riferimento, hash SHA-256 e motivazione.';
      return;
    }
    this.riconciliazioneAnnualeInCorso = true; this.riconciliazioneAnnualeErrore = '';
    try {
      this.riconciliazioneAnnualeRisultato = await firstValueFrom(this.http.post<RiconciliazioneAnnualeView>(
        this.apiUrl + '/iva/riconciliazioni-annuali', form
      ));
      this.mostraSuccesso('Riconciliazione annuale salvata con riferimento e hash della dichiarazione.');
    } catch (error: any) { this.riconciliazioneAnnualeErrore = messaggioErroreIva(error) || 'Riconciliazione annuale non riuscita.'; }
    finally { this.riconciliazioneAnnualeInCorso = false; }
  }

  async generaPropostaAccontoAnnuale(): Promise<void> {
    const form = this.accontoAnnuale;
    if (this.accontoAnnualeInCorso || !this.anniFiscaliDisponibili.includes(form.annoRiferimento)
        || !form.riferimentoProva.trim() || !/^[0-9a-fA-F]{64}$/.test(form.hashProva)
        || !Number.isFinite(form.baseCalcolo) || form.baseCalcolo < 0) {
      this.accontoAnnualeErrore = 'Completa anno, base non negativa, riferimento della prova e hash SHA-256.';
      return;
    }
    this.accontoAnnualeInCorso = true; this.accontoAnnualeErrore = '';
    try {
      this.accontoAnnualeRisultato = await firstValueFrom(this.http.post<PropostaAccontoAnnualeView>(
        this.apiUrl + '/iva/f24/6035/proposta', form
      ));
      this.mostraSuccesso('Proposta acconto 6035 calcolata dalla base e dalla prova selezionate. Nessun pagamento eseguito.');
    } catch (error: any) { this.accontoAnnualeErrore = messaggioErroreIva(error) || 'Proposta acconto non riuscita.'; }
    finally { this.accontoAnnualeInCorso = false; }
  }

  get liquidazioniConfermatePeriodo(): LiquidazionePeriodicaIvaSalvata[] {
    return this.liquidazioniPeriodichePeriodo.filter(l => l.stato === 'CONFERMATA');
  }

  get liquidazioneDellaPropostaF24(): LiquidazionePeriodicaIvaSalvata | null {
    const id = this.propostaF24DaLiquidazione?.liquidazioneId;
    return id ? this.liquidazioniPeriodiche.find(l => l.id === id) || null : null;
  }

  get liquidazioneSelezionataF24(): LiquidazionePeriodicaIvaSalvata | null {
    return this.liquidazioniConfermatePeriodo.find(l => l.id === this.liquidazioneF24SelezionataId) || null;
  }

  async generaPropostaF24DaLiquidazione(): Promise<void> {
    const liquidazione = this.liquidazioneSelezionataF24;
    if (!liquidazione || this.propostaF24DaLiquidazioneInCorso) return;
    this.propostaF24DaLiquidazioneInCorso = true;
    this.propostaF24DaLiquidazioneErrore = '';
    this.propostaF24DaLiquidazione = null;
    try {
      const proposta = await firstValueFrom(this.http.post<PropostaF24DaLiquidazione>(
        this.apiUrl + '/iva/liquidazioni-periodiche/' + liquidazione.id + '/f24-proposta', null
      ));
      if (proposta.liquidazioneId !== liquidazione.id || !proposta.scadenza
          || !Number.isFinite(Number(proposta.importoTotale)) || Number(proposta.importoTotale) < 0) {
        throw new Error('Il backend ha restituito una proposta F24 non coerente con la liquidazione selezionata.');
      }
      this.propostaF24DaLiquidazione = proposta;
      this.mostraSuccesso('Proposta F24 generata dalla liquidazione confermata. Nessun pagamento o invio è stato eseguito.');
    } catch (error: any) {
      this.propostaF24DaLiquidazioneErrore = error?.error?.message || error?.message
        || 'Non è stato possibile generare la proposta F24 dalla liquidazione selezionata.';
    } finally {
      this.propostaF24DaLiquidazioneInCorso = false;
    }
  }

  get liquidazioniMarginePeriodo(): LiquidazioneMargineSalvata[] {
    const { dal, al } = this.periodoFiscale.intervallo();
    return this.liquidazioniMargine.filter(l => l.prospetto.dal === dal && l.prospetto.al === al);
  }

  get liquidazioneIvaPrecedenteDaGestire(): LiquidazionePeriodicaIvaSalvata | null {
    return this.liquidazioniPeriodiche
      .filter(l => l.stato !== 'ANNULLATA' && l.prospetto.al < this.liquidazioneMargineDal)
      .sort((a, b) => b.prospetto.al.localeCompare(a.prospetto.al))[0] || null;
  }

  get haLiquidazioneIvaPrecedente(): boolean {
    return this.liquidazioneIvaPrecedenteDaGestire?.stato === 'CONFERMATA';
  }

  get haBozzaIvaPrecedente(): boolean {
    return this.liquidazioneIvaPrecedenteDaGestire?.stato === 'BOZZA';
  }

  async caricaLiquidazioniPeriodiche(): Promise<void> {
    const generazione = ++this.liquidazioniGenerazione;
    this.liquidazioniInCaricamento = true;
    this.liquidazioniErrore = '';
    try {
      const risultato = await firstValueFrom(this.http.get<LiquidazionePeriodicaIvaSalvata[]>(
        `${this.apiUrl}/iva/liquidazioni-periodiche`
      ));
      if (generazione === this.liquidazioniGenerazione) this.liquidazioniPeriodiche = risultato;
    } catch (error: any) {
      if (generazione === this.liquidazioniGenerazione) {
        this.liquidazioniErrore = messaggioErroreIva(error) || 'Storico liquidazioni non disponibile: riprovare.';
      }
    } finally {
      if (generazione === this.liquidazioniGenerazione) this.liquidazioniInCaricamento = false;
    }
  }

  async creaBozzaLiquidazionePeriodica(): Promise<void> {
    if (this.salvataggio) return;
    if (this.haBozzaIvaPrecedente) {
      this.errore = 'La liquidazione precedente è ancora in bozza. Gestisci quella bozza prima di procedere; non viene ignorata né sostituita.';
      return;
    }
    this.salvataggio = true;
    this.errore = '';
    try {
      await firstValueFrom(this.http.post<LiquidazionePeriodicaIvaSalvata>(
        `${this.apiUrl}/iva/liquidazioni-periodiche/bozza`,
        {
          dal: this.periodoFiscale.intervallo().dal,
          al: this.periodoFiscale.intervallo().al,
          creditoPrecedente: this.creditoIvaPrecedente
        }
      ));
      await this.caricaLiquidazioniPeriodiche();
      this.creditoIvaPrecedente = null;
      this.mostraSuccesso('Bozza di liquidazione IVA salvata. Verifica i dati prima della conferma.');
    } catch (error: any) {
      this.errore = messaggioErroreIva(error) || 'Non è stato possibile creare la bozza di liquidazione IVA.';
    } finally {
      this.salvataggio = false;
    }
  }

  async confermaLiquidazionePeriodica(liquidazione: LiquidazionePeriodicaIvaSalvata): Promise<void> {
    if (liquidazione.stato !== 'BOZZA' || this.salvataggio) return;
    this.apriAzioneModal('Conferma liquidazione IVA', 'La conferma congela le registrazioni del periodo. Verifica prima credito precedente, riporto margine, anomalie e documenti.', 'Conferma liquidazione', false, async () => {
      this.salvataggio = true; this.errore = '';
      try {
        await firstValueFrom(this.http.post<LiquidazionePeriodicaIvaSalvata>(
          `${this.apiUrl}/iva/liquidazioni-periodiche/${liquidazione.id}/conferma`, {}
        ));
        await this.caricaLiquidazioniPeriodiche();
        this.mostraSuccesso('Liquidazione IVA confermata e periodo congelato.');
      } catch (error: any) { this.errore = error?.error?.message || 'Non è stato possibile confermare la liquidazione IVA.'; }
      finally { this.salvataggio = false; }
    });
  }  async annullaBozzaLiquidazionePeriodica(liquidazione: LiquidazionePeriodicaIvaSalvata): Promise<void> {
    if (liquidazione.stato !== 'BOZZA' || this.salvataggio) return;
    this.apriAzioneModal('Annulla bozza liquidazione IVA', 'La bozza non verrà eliminata: sarà annullata con audit e motivazione.', 'Annulla bozza', true, async motivo => {
      this.salvataggio = true; this.errore = '';
      try {
        await firstValueFrom(this.http.post<LiquidazionePeriodicaIvaSalvata>(
          `${this.apiUrl}/iva/liquidazioni-periodiche/${liquidazione.id}/annulla`, { motivo }
        ));
        await this.caricaLiquidazioniPeriodiche();
        this.mostraSuccesso('Bozza IVA annullata con motivazione registrata.');
      } catch (error: any) { this.errore = error?.error?.message || 'Non è stato possibile annullare la bozza IVA.'; }
      finally { this.salvataggio = false; }
    });
  }  get movimentiF24Filtrati(): MovimentoF24[] {
    const periodo = this.periodoFiscale.intervallo();
    const query = this.ricercaF24.trim().toLocaleLowerCase('it-IT');
    return this.movimentiF24.filter(m => {
      const liquidazione = this.liquidazioniPeriodiche.find(l => l.id === m.liquidazioneId);
      const dal = m.periodoDal || liquidazione?.prospetto.dal || null;
      const al = m.periodoAl || liquidazione?.prospetto.al || null;
      const collegatoAlPeriodo = dal === periodo.dal && al === periodo.al;
      const nonCollegato = !m.periodoDal && !m.periodoAl && !m.liquidazioneId;
      const periodoCompatibile = this.filtroPeriodoF24 === 'TUTTI'
        || (this.filtroPeriodoF24 === 'PERIODO' && collegatoAlPeriodo)
        || (this.filtroPeriodoF24 === 'NON_COLLEGATI' && nonCollegato);
      return periodoCompatibile
        && (this.filtroStatoF24 === 'TUTTI' || m.stato === this.filtroStatoF24)
        && (!query || [m.protocollo || '', m.codiceTributo, String(m.annoRiferimento), m.note || '']
          .some(v => v.toLocaleLowerCase('it-IT').includes(query)));
    }).sort((a, b) => b.dataPagamento.localeCompare(a.dataPagamento));
  }

  get movimentiF24Paginati(): MovimentoF24[] {
    const inizio = this.paginaF24 * this.dimensionePaginaF24;
    return this.movimentiF24Filtrati.slice(inizio, inizio + this.dimensionePaginaF24);
  }

  get numeroPagineF24(): number {
    return Math.max(1, Math.ceil(this.movimentiF24Filtrati.length / this.dimensionePaginaF24));
  }

  cambiaFiltriF24(): void { this.paginaF24 = 0; }
  paginaF24Precedente(): void { this.paginaF24 = Math.max(0, this.paginaF24 - 1); }
  paginaF24Successiva(): void { this.paginaF24 = Math.min(this.numeroPagineF24 - 1, this.paginaF24 + 1); }

  etichettaStatoVerifica(stato: 'DA_VERIFICARE' | 'VALIDATO'): string {
    return stato === 'VALIDATO' ? 'Verificato' : 'Da verificare';
  }

  etichettaStatoOperazione(stato: OperazioneMargine['stato']): string {
    if (stato === 'VALIDATA') return 'Validata';
    if (stato === 'STORNATA') return 'Stornata';
    return 'Da verificare';
  }

  etichettaStatoRegistrazione(stato: RegistrazioneIva['stato']): string {
    if (stato === 'ANNULLATA') return 'Annullata';
    if (stato === 'VALIDATA') return 'IVA confermata';
    if (stato === 'CONTABILIZZATA') return 'Contabilizzata';
    if (stato === 'STORNATA') return 'Stornata';
    return 'Da verificare';
  }

  etichettaTrattamentoIva(trattamento: TrattamentoIva | TrattamentoRigaIva | string | null | undefined): string {
    if (trattamento === 'REGIME_MARGINE') return 'Regime del margine';
    if (trattamento === 'ORDINARIO') return 'Ordinario';
    if (trattamento === 'ESENTE') return 'Esente';
    if (trattamento === 'NON_IMPONIBILE') return 'Non imponibile';
    if (trattamento === 'FUORI_CAMPO') return 'Fuori campo IVA';
    if (trattamento === 'REVERSE_CHARGE') return 'Inversione contabile';
    if (trattamento === 'ALTRO') return 'Altro';
    return 'Da verificare';
  }

  etichettaStatoVeicolo(stato: string): string {
    if (stato === 'ATTIVO') return 'Attivo';
    if (stato === 'VENDUTO') return 'Venduto';
    if (stato === 'DISMESSO') return 'Dismesso';
    return stato || 'Non specificato';
  }

  etichettaStatoF24(stato: MovimentoF24['stato']): string {
    if (stato === 'DA_VERIFICARE') return 'Da verificare';
    if (stato === 'VALIDATO') return 'Validato';
    return 'Annullato';
  }

  etichettaStatoLiquidazione(stato: LiquidazionePeriodicaIvaSalvata['stato']): string {
    if (stato === 'BOZZA') return 'Bozza non ufficiale';
    if (stato === 'CONFERMATA') return 'Confermata';
    return 'Annullata';
  }

  saldoUfficialeLiquidazione(liquidazione: LiquidazionePeriodicaIvaSalvata): number | null {
    return liquidazione.stato === 'CONFERMATA' ? liquidazione.prospetto.saldo : null;
  }


  get propostaF24Iva(): PropostaF24Iva | null {
    const p = this.anteprimaAggregata;
    if (!p) return null;
    const saldo = p.saldoIvaProposto ?? p.scenariStimati?.margine?.saldoScenarioMargineStimato;
    const quartoTrimestreOpzione = this.anteprimaAl.endsWith('-12-31')
      && this.regimeVersamentoTrimestrale === 'OPZIONE_ART7_DPR542'
      && this.saldoAnnualeNettoPrimaAcconto != null;
    if ((saldo == null || !Number.isFinite(Number(saldo))) && !quartoTrimestreOpzione) return null;
    return propostaF24Trimestrale(this.anteprimaDal, this.anteprimaAl, saldo == null ? 0 : Number(saldo), this.regimeVersamentoTrimestrale,
      this.debitoIvaDifferitoPrecedente, this.saldoAnnualeNettoPrimaAcconto, this.accontoIvaVersato);
  }

  get propostaAccontoF24() {
    return calcolaPropostaAccontoIva(this.accontoIvaDaVersare, Number(this.anteprimaDal.slice(0, 4)));
  }

  esportaPropostaF24Csv(): void {
    const proposta = this.propostaF24Iva;
    if (!proposta) return;
    const rows = [
      ['Periodo', 'Codice tributo', 'Scadenza proposta', 'Base netta', 'Acconto scomputato', 'Credito acconto eccedente', 'Interessi', 'Totale proposto', 'Regime', 'Nota'],
      [`${this.anteprimaDal} - ${this.anteprimaAl}`, proposta.codiceTributo ?? '', proposta.scadenza ?? '',
        proposta.importoBase.toFixed(2), proposta.accontoScomputato.toFixed(2), proposta.creditoAccontoEccedente.toFixed(2),
        proposta.interesseTrimestrale.toFixed(2), proposta.totaleProposto.toFixed(2),
        proposta.regime, proposta.nota]
    ];
    const csv = rows.map(row => row.map(value => '"' + String(value ?? '').replace(/"/g, '""') + '"').join(';')).join('\\r\\n');
    const blob = new Blob(['\\uFEFF' + csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url; link.download = `vecto-proposta-f24-${this.anteprimaDal}.csv`;
    link.click(); URL.revokeObjectURL(url);
  }

  stampaPropostaF24(): void {
    if (this.propostaF24Iva) window.print();
  }

  async caricaMovimentiF24(): Promise<void> {
    this.caricamentoF24 = true;
    try {
      this.movimentiF24 = await firstValueFrom(this.http.get<MovimentoF24[]>(`${this.apiUrl}/iva/f24`));
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile caricare il registro F24.';
    } finally {
      this.caricamentoF24 = false;
    }
  }

  async creaMovimentoF24(): Promise<void> {
    if (this.salvataggio) return;
    this.salvataggio = true;
    this.errore = '';
    try {
      await firstValueFrom(this.http.post<MovimentoF24>(`${this.apiUrl}/iva/f24`, {
        ...this.nuovoF24,
        protocollo: this.nuovoF24.protocollo || null,
        note: this.nuovoF24.note || null
      }));
      this.nuovoF24 = {
        dataPagamento: new Date().toISOString().slice(0, 10),
        protocollo: '',
        codiceTributo: '6001',
        annoRiferimento: new Date().getFullYear(),
        importoDebito: 0,
        importoCredito: 0,
        liquidazioneId: null,
        note: ''
      };
      await this.caricaMovimentiF24();
      this.mostraSuccesso('Riga F24 registrata come da verificare.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile registrare il movimento F24.';
    } finally {
      this.salvataggio = false;
    }
  }

  async validaMovimentoF24(movimento: MovimentoF24): Promise<void> {
    if (movimento.stato !== 'DA_VERIFICARE' || this.salvataggio) return;
    this.apriAzioneModal('Valida riga F24', 'Confermi di aver verificato ricevuta, codice tributo, periodo e importi?', 'Valida F24', false, async () => {
      this.salvataggio = true; this.errore = '';
      try {
        await firstValueFrom(this.http.post(`${this.apiUrl}/iva/f24/${movimento.id}/valida`, {}));
        await this.caricaMovimentiF24();
        this.mostraSuccesso('Movimento F24 validato.');
      } catch (error: any) { this.errore = error?.error?.message || 'Non è stato possibile validare il movimento F24.'; }
      finally { this.salvataggio = false; }
    });
  }

  async caricaRegistro(): Promise<void> {
    const generazione = ++this.registroGenerazione;
    const periodo = this.periodoFiscale.periodo();
    const { dal, al } = this.periodoFiscale.intervallo();
    this.registro = null;
    this.registroSuccesso = '';
    this.registroInCaricamento = true;
    this.errore = '';
    try {
      const risultato = await firstValueFrom(this.http.get<RegistroIva>(
        `${this.apiUrl}/iva/registro`, { params: { dal, al } }
      ));
      if (generazione !== this.registroGenerazione || periodo !== this.periodoFiscale.periodo()) return;
      this.registro = risultato;
      this.registroSuccesso = `Registro IVA generato per ${this.periodoFiscale.etichetta} (${risultato.righe?.length ?? 0} righe).`;
      this.mostraSuccesso(this.registroSuccesso);
    } catch (error: any) {
      if (generazione === this.registroGenerazione && periodo === this.periodoFiscale.periodo()) {
        this.errore = error?.error?.message || 'Non è stato possibile generare il registro IVA.';
      }
    } finally {
      if (generazione === this.registroGenerazione) this.registroInCaricamento = false;
    }
  }

  get documentiPerRegistrazioneManuale(): Documento[] {
    return this.documenti.filter(d => d.stato !== 'ARCHIVIATO');
  }

  aggiungiRigaManuale(): void {
    const next = this.nuovaRegistrazioneManuale.righe.length + 1;
    this.nuovaRegistrazioneManuale.righe.push({
      numeroRiga: next, aliquotaIva: 22, natura: '', imponibile: 0, imposta: 0,
      esigibilitaIva: 'I', riferimentoNormativo: '',
      trattamento: 'DA_VERIFICARE', percentualeDetraibilita: null
    });
  }

  rimuoviRigaManuale(index: number): void {
    if (this.nuovaRegistrazioneManuale.righe.length <= 1) return;
    this.nuovaRegistrazioneManuale.righe.splice(index, 1);
    this.nuovaRegistrazioneManuale.righe.forEach((r, i) => r.numeroRiga = i + 1);
  }

  async creaBozzaRegistrazioneManuale(): Promise<void> {
    const form = this.nuovaRegistrazioneManuale;
    if (!form.documentoId || !form.dataRegistrazione || !form.righe.length || this.salvataggio) return;
    this.salvataggio = true; this.errore = '';
    try {
      await firstValueFrom(this.http.post<RegistrazioneIva>(
        `${this.apiUrl}/iva/documenti/${form.documentoId}/registrazione/bozza-manuale`,
        { dataRegistrazione: form.dataRegistrazione, direzione: form.direzione,
          tipoDocumentoXml: form.tipoDocumentoXml, motivo: form.motivo,
          righe: form.righe.map(r => ({ ...r, natura: r.natura || null })) }
      ));
      this.registrazioni = await firstValueFrom(this.http.get<RegistrazioneIva[]>(`${this.apiUrl}/iva/registrazioni`));
      this.mostraSuccesso('Bozza IVA manuale creata. Resta da verificare e non è contabilizzata.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile creare la bozza IVA manuale.';
    } finally { this.salvataggio = false; }
  }

  async salvaConfigurazione(): Promise<void> {
    if (this.salvataggio) return;
    this.salvataggio = true;
    this.errore = '';
    try {
      const { partitaIva, regimeFiscale, metodoMargine, periodicita, regimeVersamentoTrimestrale, stato, validaDal, note } = this.configurazione;
      this.configurazione = await firstValueFrom(this.http.put<ConfigurazioneIva>(
        `${this.apiUrl}/iva/configurazione`,
        { partitaIva, regimeFiscale, metodoMargine, periodicita, regimeVersamentoTrimestrale, stato, validaDal, note }
      ));
      this.regimeVersamentoTrimestrale = this.configurazione.regimeVersamentoTrimestrale;
      this.inizializzaPeriodoMargine();
      this.mostraSuccesso('Configurazione IVA salvata. Lo stato fiscale resta quello selezionato.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile salvare la configurazione IVA.';
    } finally {
      this.salvataggio = false;
    }
  }

  selezionaVeicolo(): void {
    if (!this.classificazione.autoId) return;
    const esistente = this.regimi.find(r => r.autoId === this.classificazione.autoId);
    this.classificazione = esistente ? {
      autoId: esistente.autoId,
      provenienzaAcquisto: esistente.provenienzaAcquisto,
      trattamento: esistente.trattamento,
      metodoMargine: esistente.metodoMargine,
      statoVerifica: esistente.statoVerifica,
      documentoAcquistoId: esistente.documentoAcquistoId ?? null,
      riferimentoDocumentale: esistente.riferimentoDocumentale || '',
      noteVerifica: esistente.noteVerifica || ''
    } : {
      autoId: this.classificazione.autoId,
      provenienzaAcquisto: 'DA_VERIFICARE',
      trattamento: 'DA_VERIFICARE',
      metodoMargine: 'DA_VERIFICARE',
      statoVerifica: 'DA_VERIFICARE',
      documentoAcquistoId: null,
      riferimentoDocumentale: '',
      noteVerifica: ''
    };
  }

  async salvaClassificazione(): Promise<void> {
    if (!this.classificazione.autoId || this.salvataggio) return;
    this.salvataggio = true;
    this.errore = '';
    try {
      const { autoId, ...request } = this.classificazione;
      await firstValueFrom(this.http.put<RegimeVeicolo>(
        `${this.apiUrl}/iva/veicoli/${autoId}/regime`, request
      ));
      await this.carica();
      this.mostraSuccesso('Classificazione IVA del veicolo salvata.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile salvare la classificazione IVA.';
    } finally {
      this.salvataggio = false;
    }
  }

  async creaOperazione(): Promise<void> {
    if (!this.nuovaOperazione.autoId || !this.nuovaOperazione.documentoId || !this.nuovaOperazione.importoLordo || this.salvataggio
        || (this.richiedeAliquotaVendita() && !this.nuovaOperazione.aliquotaIva)) return;
    this.salvataggio = true;
    this.errore = '';
    try {
      await firstValueFrom(this.http.post<OperazioneMargine>(
        `${this.apiUrl}/iva/margine/operazioni`, this.nuovaOperazione
      ));
      this.nuovaOperazione = { autoId: null, documentoId: null, tipo: 'ACQUISTO', importoLordo: null, aliquotaIva: null, riferimentoRiga: '', note: '' };
      await this.carica();
      this.mostraSuccesso('Operazione aggiunta al registro del margine, in attesa di verifica.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile inserire l’operazione nel registro del margine.';
    } finally {
      this.salvataggio = false;
    }
  }

  async validaOperazione(operazione: OperazioneMargine): Promise<void> {
    if (this.salvataggio) return;
    this.apriAzioneModal('Valida operazione del margine', 'Confermi documento, veicolo, provenienza, importo e ammissibilità al regime globale?', 'Valida operazione', true, async motivo => {
      this.salvataggio = true; this.errore = '';
      try {
        await firstValueFrom(this.http.post<OperazioneMargine>(
          `${this.apiUrl}/iva/margine/operazioni/${operazione.id}/valida`, { motivo }
        ));
        await this.carica();
        this.mostraSuccesso('Operazione del margine validata.');
      } catch (error: any) { this.errore = error?.error?.message || 'Non è stato possibile validare l’operazione.'; }
      finally { this.salvataggio = false; }
    }, 'Verificato con documento originale');
  }  async stornaOperazione(operazione: OperazioneMargine): Promise<void> {
    if (this.salvataggio) return;
    this.apriAzioneModal('Storna operazione del margine', 'Lo storno conserva l’operazione originale e registra motivo, utente e data. Il periodo chiuso resta bloccato.', 'Storna operazione', true, async motivo => {
      this.salvataggio = true; this.errore = '';
      try {
        await firstValueFrom(this.http.post<OperazioneMargine>(
          `${this.apiUrl}/iva/margine/operazioni/${operazione.id}/storna`, { motivo }
        ));
        await this.carica();
        this.mostraSuccesso('Operazione stornata e conservata nello storico.');
      } catch (error: any) { this.errore = error?.error?.message || 'Non è stato possibile stornare l’operazione.'; }
      finally { this.salvataggio = false; }
    });
  }  targaVeicolo(autoId: number): string {
    return this.auto.find(a => a.id === autoId)?.targa || String(autoId);
  }

  formattaEuro(value?: number | null): string {
    return formattaEuroSeguro(value);
  }

  conteggioGruppo(value?: number | null): number {
    return conteggioGruppo(value);
  }

  private mostraSuccesso(messaggio: string): void {
    this.successo = messaggio;
    window.setTimeout(() => this.successo = '', 4500);
  }
}
