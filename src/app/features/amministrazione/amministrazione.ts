import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { AfterViewChecked, Component, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { ActivatedRoute, RouterModule } from '@angular/router';
import { environment } from '../../../environments/environment';
import { PeriodoFiscaleService } from '../fiscale/periodo-fiscale.service';
import { DecisioneIvaCondivisaComponent, validaDecisioneIvaCondivisa } from '../../shared/decisione-iva-condivisa/decisione-iva-condivisa';
import { AttiManualiComponent } from './atti-manuali';
import { DecisioneIvaBozzaService } from '../../shared/decisione-iva-condivisa/decisione-iva-bozza.service';
import { parseImportoEstratto, soggettoPerDirezione, sommaImportiEstratti } from './importazione-sicurezza';
import type { DirezioneImportazione } from './importazione-sicurezza';
import { nomeStatoAutomazione, puoRiprovareAutomazione } from './automazione-contabile';
import { ActionDialogService } from '../../shared/action-dialog/action-dialog.service';
import type { AutomazioneContabileView } from './automazione-contabile';

export function messaggioErroreBackend(error: any): string | null {
  const detail = [
    error?.error?.message, error?.error?.detail, error?.error?.title,
    error?.error?.reason, error?.error?.error
  ].find(value => typeof value === 'string' && value.trim().length > 0);
  return detail ? String(detail).trim() : null;
}

type Ruolo = 'CLIENTE' | 'FORNITORE' | 'ENTRAMBI' | 'ALTRO';
type TipoDocumento = 'FATTURA_ACQUISTO' | 'FATTURA_VENDITA' | 'NOTA_CREDITO' | 'NOTA_DEBITO' | 'ATTO_ACQUISTO' | 'ATTO_VENDITA' | 'RICEVUTA' | 'SPESE' | 'ALTRO';

interface Anagrafica {
  id: number;
  denominazione: string;
  ruolo: Ruolo;
  partitaIva?: string;
  codiceFiscale?: string;
  email?: string;
  telefono?: string;
  pec?: string;
  codiceSdi?: string;
  indirizzo?: string;
  comune?: string;
  cap?: string;
  provincia?: string;
  note?: string;
}

interface Documento {
  id: number;
  tipo: TipoDocumento;
  stato: 'BOZZA' | 'REGISTRATO' | 'ARCHIVIATO';
  numeroDocumento?: string;
  dataDocumento: string;
  dataScadenza?: string;
  anagrafica?: Anagrafica;
  imponibile?: number;
  imposta?: number;
  totale?: number;
  valuta: string;
  descrizione?: string;
  creatoIl?: string;
  modificatoIl?: string;
}

interface PrimaNotaAudit {
  id: number;
  dataRegistrazione: string;
  descrizione: string;
  stato: 'BOZZA' | 'CONTABILIZZATA' | 'STORNATA' | 'ANNULLATA';
  utenteCreazione?: string | null;
  utenteContabilizzazione?: string | null;
  utenteAnnullamento?: string | null;
  contabilizzataIl?: string | null;
  annullataIl?: string | null;
  motivoAnnullamento?: string | null;
  stornoDiId?: number | null;
  stornoId?: number | null;
  motivoStorno?: string | null;
}

interface EventoTimelineDocumento {
  data: string;
  titolo: string;
  fonte: string;
  utente?: string | null;
  descrizione?: string | null;
}

interface ImportazionePreview {
  formato: string;
  metodoEstrazione: string;
  tipoSuggerito: TipoDocumento;
  campiDocumento: Record<string, any>;
  cedentePrestatore: Record<string, string>;
  cessionarioCommittente: Record<string, string>;
  righe: Record<string, string>[];
  riepiloghiIva: Record<string, string>[];
  pagamenti: Record<string, string>[];
  veicolo: Record<string, string>;
  testoEstratto?: string;
  avvisi: string[];
}

interface ElementoCodaImportazione {
  id?: number;
  nomeFile: string;
  stato: 'ANALISI' | 'PRONTO' | 'ERRORE' | 'COMPLETATO' | 'IGNORATO' | 'ARCHIVIATO';
  preview?: ImportazionePreview;
  errore?: string;
  documentoId?: number;
  origine?: string;
  batchId?: string;
  sha256?: string;
  creatoIl?: string;
}

interface VeicoloImportazioneView {
  id: number | null; targa: string | null; numeroTelaio: string | null;
  marca: string | null; modello: string | null; stato: string; statoVeicolo: string | null;
  codiceErrore: string | null; messaggio: string | null; riga: number | null;
}
interface ImportazioneBozzaFatturaView {
  importazioneId: number;
  versione: number;
  documento: any | null;
  direzione: string | null;
  originiCampo: Record<string, string>;
}
interface ImportazioneCodaView {
  id: number;
  nomeOriginale: string;
  stato: 'DA_REVISIONARE' | 'REGISTRATA' | 'IGNORATA' | 'ERRORE' | 'ARCHIVIATA';
  preview: ImportazionePreview | null;
  errore: string | null;
  documentoId: number | null;
  creatoIl: string;
  sha256: string | null;
  dimensioneBytes: number;
  origine?: string;
  batchId?: string;
  percorsoEntry?: string;
}


interface AnteprimaArchiviazioneDocumentiRequest { documentoIds: number[]; batchId: string | null; }
interface EseguiArchiviazioneDocumentiRequest {
  documentoIds: number[]; batchId: string | null; previewToken: string; motivo: string; operazioneId: string; conferma: string;
}
interface RipristinoDocumentoRequest { motivo: string; }
interface AnteprimaArchiviazioneCodaRequest { importazioneIds: number[]; batchId: string | null; }
interface EseguiArchiviazioneCodaRequest {
  importazioneIds: number[]; batchId: string | null; previewToken: string; motivo: string; operazioneId: string; conferma: string;
}

interface AnteprimaArchiviazioneDocumenti {
  previewToken: string; selezionati: number; archiviabili: number; bloccati: number; totaleArchiviabile: number;
  elementi: { documentoId: number; tipo: string; numeroDocumento?: string; dataDocumento?: string;
    totale?: number; valuta?: string; stato: string; origine: string; batchId?: string | null; percorsoEntry?: string | null;
    importazioneIds: number[]; hash: string[]; allegati: number; collegamenti: { tipo: string; stato: string; conteggio: number; dettaglio: string }[]; blocchi: string[]; avvisi: string[]; fingerprint: string }[];
  anagrafiche: { anagraficaId: number; documentiAttiviFuoriSelezione: number; esito: string }[];
}
interface EsitoArchiviazioneDocumenti {
  operazioneId: string; richiesti: number; archiviati: number; giaArchiviati: number;
  bloccati: number; errori: number; elementi: { documentoId: number; esito: string; messaggio: string }[];
}
interface AnteprimaArchiviazioneCoda {
  previewToken: string; selezionati: number; archiviabili: number; bloccati: number;
  elementi: { importazioneId: number; nomeOriginale: string; stato: string; origine: string;
    batchId?: string | null; sha256?: string | null; documentoId?: number | null; blocchi: string[]; fingerprint: string }[];
}
interface EsitoArchiviazioneCoda {
  operazioneId: string; richiesti: number; archiviati: number; bloccati: number; errori: number;
  elementi: { importazioneId: number; esito: string; messaggio: string }[];
}
interface AnteprimaZipRiepilogo {
  sha256Archivio: string; entries: number; fileXml: number; metadataIgnorati: number;
  documentiAnalizzati: number; errori: number;
}

interface DownloadUrlAllegato {
  url: string;
  expiresInSeconds: number;
}

interface Allegato {
  id: number;
  nomeOriginale: string;
  tipoContenuto: string;
  dimensioneBytes: number;
  sha256: string;
  caricatoIl: string;
}

interface RigaRegistrazioneIva {
  id: number;
  numeroRiga: number;
  aliquotaIva?: number | null;
  natura?: string | null;
  imponibile?: number | null;
  imposta?: number | null;
  esigibilitaIva?: string | null;
  trattamento: 'DA_VERIFICARE' | 'ORDINARIO' | 'ESENTE' | 'NON_IMPONIBILE' | 'FUORI_CAMPO' | 'REGIME_MARGINE' | 'REVERSE_CHARGE' | 'ALTRO';
  percentualeDetraibilita?: number | null;
}

interface RegistrazioneIva {
  id: number;
  documentoId: number;
  dataRegistrazione: string;
  direzione: 'ACQUISTO' | 'VENDITA' | 'DA_VERIFICARE';
  stato: 'DA_VERIFICARE' | 'ANNULLATA' | 'VALIDATA' | 'CONTABILIZZATA' | 'STORNATA';
  righe: RigaRegistrazioneIva[];
  avvisi?: string | null;
}

interface EventoRegistrazioneIva {
  id: number;
  tipo: 'CREAZIONE_BOZZA' | 'MODIFICA_DATI' | 'VALIDAZIONE' | 'RIAPERTURA' | 'ANNULLAMENTO' | 'STORNO';
  utente: string;
  motivo?: string | null;
  datiPrecedenti?: string | null;
  datiSuccessivi?: string | null;
  creatoIl: string;
}

@Component({
  selector: 'app-amministrazione',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule, DecisioneIvaCondivisaComponent, AttiManualiComponent],
  templateUrl: './amministrazione.html',
  styleUrl: './amministrazione.scss'
})
export class AmministrazioneComponent implements OnInit, AfterViewChecked {
  private readonly http = inject(HttpClient);
  private readonly actionDialog = inject(ActionDialogService);
  private readonly decisioneIvaBozza = inject(DecisioneIvaBozzaService);
  private readonly route = inject(ActivatedRoute, { optional: true });
  readonly periodoFiscale = inject(PeriodoFiscaleService);
  private readonly baseUrl = `${environment.apiUrl}/amministrazione`;

  sezione: 'documenti' | 'anagrafiche' = 'documenti';
  anagrafiche: Anagrafica[] = [];
  documenti: Documento[] = [];
  vistaArchivio: 'ATTIVI' | 'ARCHIVIATI' = 'ATTIVI';
  ricercaDocumenti = '';
  filtroTipo: TipoDocumento | 'ATTI' | 'TUTTI' = 'TUTTI';
  filtroCoda: 'TUTTI' | 'DA_CONTROLLARE' | 'ERRORE' = 'TUTTI';
  mostraStrumentiCoda = false;
  filtroDirezione: 'TUTTE' | 'ACQUISTO' | 'VENDITA' = 'TUTTE';
  filtroPeriodo = '';
  filtroStato: 'TUTTI' | 'BOZZA' | 'REGISTRATO' | 'IVA_DA_VERIFICARE' | 'IVA_CONFERMATA' = 'TUTTI';
  filtroOrigine: 'TUTTE' | 'ZIP' | 'IMPORTAZIONE_STORICA' | 'MANUALE' = 'TUTTE';
  filtroStatoCoda: 'TUTTI' | 'REGISTRATA' | 'DA_REVISIONARE' | 'ERRORE' | 'IGNORATA' | 'ARCHIVIATA' = 'TUTTI';
  filtroAcquisizioneDal = '';
  filtroAcquisizioneAl = '';
  filtroBatchId = '';
  filtroHash = '';
  ordinamentoDocumenti: 'DATA_DESC' | 'DATA_ASC' | 'IMPORTO_DESC' = 'DATA_DESC';
  documentoDettaglio: Documento | null = null;
  @ViewChild('dettaglioDrawer') dettaglioDrawer?: ElementRef<HTMLElement>;
  private drawerFocusDaImpostare = false;
  private elementoFocusDrawer: HTMLElement | null = null;
  paginaDocumenti = 0;
  readonly dimensionePaginaDocumenti = 10;
  get documentiAttivi(): Documento[] { return this.documenti.filter(d => d.stato !== 'ARCHIVIATO'); }
  get documentiArchiviati(): Documento[] { return this.documenti.filter(d => d.stato === 'ARCHIVIATO'); }
  get documentiVisibili(): Documento[] { return this.vistaArchivio === 'ARCHIVIATI' ? this.documentiArchiviati : this.documentiAttivi; }
  get documentiFiltrati(): Documento[] {
    const query = this.ricercaDocumenti.trim().toLocaleLowerCase('it-IT');
    const filtrati = this.documentiVisibili.filter(d => {
      const direzione = this.direzionePerDocumento(d);
      const iva = this.registrazioniIva.get(d.id);
      const coda = this.importazioniPerDocumento(d.id);
      const origine = this.origineDocumento(d);
      const batch = this.batchDocumento(d);
      const hash = coda.map(q => q.sha256 || '').join(' ');
      const acquisizioni = coda.map(q => q.creatoIl).filter(Boolean).sort();
      const ultimaAcquisizione = acquisizioni[acquisizioni.length - 1] || '';
      const statoCoda = coda[0]?.stato || '';
      const statoCompatibile = this.filtroStato === 'TUTTI'
        || (this.filtroStato === 'BOZZA' && d.stato === 'BOZZA')
        || (this.filtroStato === 'REGISTRATO' && d.stato === 'REGISTRATO')
        || (this.filtroStato === 'IVA_DA_VERIFICARE' && iva?.stato === 'DA_VERIFICARE')
        || (this.filtroStato === 'IVA_CONFERMATA' && iva?.stato === 'VALIDATA')
        ;
      return (!query || [d.tipo, d.numeroDocumento || '', d.descrizione || '', d.dataDocumento || '',
        d.anagrafica?.denominazione || '', String(d.id), batch, hash].some(value =>
          value.toLocaleLowerCase('it-IT').includes(query)))
        && (this.filtroTipo === 'TUTTI' || d.tipo === this.filtroTipo
          || (this.filtroTipo === 'ATTI' && (d.tipo === 'ATTO_ACQUISTO' || d.tipo === 'ATTO_VENDITA')))
        && (this.filtroDirezione === 'TUTTE' || direzione === this.filtroDirezione)
        && (!this.filtroPeriodo || (d.dataDocumento || '').startsWith(this.filtroPeriodo))
        && statoCompatibile
        && (this.filtroOrigine === 'TUTTE' || origine === this.filtroOrigine)
        && (this.filtroStatoCoda === 'TUTTI' || statoCoda === this.filtroStatoCoda)
        && (!this.filtroBatchId || batch.toLowerCase().includes(this.filtroBatchId.trim().toLowerCase()))
        && (!this.filtroHash || hash.toLowerCase().includes(this.filtroHash.trim().toLowerCase()))
        && (!this.filtroAcquisizioneDal || (ultimaAcquisizione && ultimaAcquisizione.slice(0, 10) >= this.filtroAcquisizioneDal))
        && (!this.filtroAcquisizioneAl || (ultimaAcquisizione && ultimaAcquisizione.slice(0, 10) <= this.filtroAcquisizioneAl));
    });
    return filtrati.sort((a, b) => this.ordinamentoDocumenti === 'DATA_ASC'
      ? a.dataDocumento.localeCompare(b.dataDocumento)
      : this.ordinamentoDocumenti === 'IMPORTO_DESC'
        ? (b.totale ?? -Infinity) - (a.totale ?? -Infinity)
        : b.dataDocumento.localeCompare(a.dataDocumento));
  }
  get documentiPaginati(): Documento[] {
    const start = this.paginaDocumenti * this.dimensionePaginaDocumenti;
    return this.documentiFiltrati.slice(start, start + this.dimensionePaginaDocumenti);
  }
  get numeroPagineDocumenti(): number {
    return Math.max(1, Math.ceil(this.documentiFiltrati.length / this.dimensionePaginaDocumenti));
  }
  direzionePerDocumento(documento: Documento): 'ACQUISTO' | 'VENDITA' | 'DA_VERIFICARE' {
    if (['FATTURA_ACQUISTO', 'ATTO_ACQUISTO'].includes(documento.tipo)) return 'ACQUISTO';
    if (['FATTURA_VENDITA', 'ATTO_VENDITA'].includes(documento.tipo)) return 'VENDITA';
    return 'DA_VERIFICARE';
  }

  azzeraFiltriDocumenti(): void {
    this.ricercaDocumenti = '';
    this.filtroTipo = 'TUTTI';
    this.filtroDirezione = 'TUTTE';
    this.filtroPeriodo = '';
    this.filtroStato = 'TUTTI';
    this.filtroOrigine = 'TUTTE';
    this.filtroStatoCoda = 'TUTTI';
    this.filtroAcquisizioneDal = '';
    this.filtroAcquisizioneAl = '';
    this.filtroBatchId = '';
    this.filtroHash = '';
    this.ordinamentoDocumenti = 'DATA_DESC';
    this.paginaDocumenti = 0;
  }


  get codaImportazioniVisibili(): ElementoCodaImportazione[] {
    const batch = this.filtroBatchCoda.trim().toLowerCase();
    return this.codaImportazioni.filter(item =>
      (!batch || (item.batchId || '').toLowerCase().includes(batch))
      && (this.filtroTipo !== 'ATTI' || ['ATTO_ACQUISTO', 'ATTO_VENDITA'].includes(item.preview?.tipoSuggerito || ''))
      && (this.filtroCoda === 'TUTTI' || (this.filtroCoda === 'DA_CONTROLLARE' && ['PRONTO', 'ERRORE'].includes(item.stato))
        || (this.filtroCoda === 'ERRORE' && item.stato === 'ERRORE'))
    );
  }
  importazioniPerDocumento(documentoId: number): ImportazioneCodaView[] {
    return this.importazioniPersistenti.filter(item => item.documentoId === documentoId);
  }
  origineDocumento(documento: Documento): 'ZIP' | 'IMPORTAZIONE_STORICA' | 'MANUALE' {
    const coda = this.importazioniPerDocumento(documento.id);
    if (!coda.length) return 'MANUALE';
    return coda.some(item => item.origine === 'ZIP' || item.preview?.campiDocumento?.['_vectoOrigine'] === 'ZIP')
      ? 'ZIP' : 'IMPORTAZIONE_STORICA';
  }
  batchDocumento(documento: Documento): string {
    return this.importazioniPerDocumento(documento.id)
      .map(item => item.batchId || item.preview?.campiDocumento?.['_vectoBatchId'])
      .find((value): value is string => typeof value === 'string' && !!value) || '';
  }
  private batchIdDocumenti(ids: number[]): string | null {
    const batches = [...new Set(ids.map(id => {
      const documento = this.documenti.find(d => d.id === id);
      return documento ? this.batchDocumento(documento) : '';
    }))];
    return batches.length === 1 && batches[0] ? batches[0] : null;
  }
  private batchIdCoda(ids: number[]): string | null {
    const batches = [...new Set(ids.map(id => this.importazioniPersistenti.find(q => q.id === id)?.batchId || ''))];
    return batches.length === 1 && batches[0] ? batches[0] : null;
  }
  private idsArchiviabiliSelezionabili(): number[] {
    // La preview server-side determina i documenti effettivamente archiviabili.
    return this.documentiFiltrati.filter(d => d.stato !== 'ARCHIVIATO').map(d => d.id);
  }
  onFiltriDocumentiCambiati(): void {
    this.paginaDocumenti = 0;
    this.documentiSelezionatiArchiviazione.clear();
    this.anteprimaArchiviazione = null;
  }
  impostaSelezioneDocumentoArchiviazione(id: number, checked: boolean): void {
    if (this.archiviazioneBatchInCorso) return;
    if (checked) this.documentiSelezionatiArchiviazione.add(id);
    else this.documentiSelezionatiArchiviazione.delete(id);
    this.anteprimaArchiviazione = null;
  }
  selezionaPaginaArchiviazione(checked: boolean): void {
    for (const id of this.documentiPaginati.filter(d => this.idsArchiviabiliSelezionabili().includes(d.id)).map(d => d.id)) {
      if (checked) this.documentiSelezionatiArchiviazione.add(id);
      else this.documentiSelezionatiArchiviazione.delete(id);
    }
    this.anteprimaArchiviazione = null;
  }
  azzeraSelezioneArchiviazione(): void { this.documentiSelezionatiArchiviazione.clear(); this.anteprimaArchiviazione = null; }
  selezionaTuttiFiltratiArchiviazione(): void {
    this.idsArchiviabiliSelezionabili().forEach(id => this.documentiSelezionatiArchiviazione.add(id));
    this.anteprimaArchiviazione = null;
  }
  get documentiEsclusiDaSelezione(): Documento[] {
    return this.documentiAttivi.filter(d => !this.documentiSelezionatiArchiviazione.has(d.id));
  }
  get selezionatiArchiviazioneVisibili(): number {
    return this.documentiFiltrati.filter(d => this.documentiSelezionatiArchiviazione.has(d.id)).length;
  }
  async apriAnteprimaArchiviazione(): Promise<void> {
    const ids = Array.from(this.documentiSelezionatiArchiviazione);
    if (!ids.length || this.caricamentoAnteprimaArchiviazione) return;
    this.caricamentoAnteprimaArchiviazione = true;
    this.errore = '';
    this.esitoArchiviazioneBatch = null;
    try {
      const batchId = this.batchIdDocumenti(ids);
      this.anteprimaArchiviazione = await firstValueFrom(this.http.post<AnteprimaArchiviazioneDocumenti>(
        this.baseUrl + '/documenti/archiviazione/anteprima', { documentoIds: ids, batchId } satisfies AnteprimaArchiviazioneDocumentiRequest
      ));
      this.motivoArchiviazioneBatch = '';
      this.confermaArchiviazioneBatch = '';
    } catch (error: any) {
      this.errore = error?.error?.message || 'Anteprima archiviazione non disponibile.';
    } finally {
      this.caricamentoAnteprimaArchiviazione = false;
    }
  }
  async eseguiArchiviazioneBatch(): Promise<void> {
    const preview = this.anteprimaArchiviazione;
    if (!preview || preview.archiviabili !== preview.selezionati || preview.bloccati !== 0 ||
        !this.motivoArchiviazioneBatch.trim() || this.archiviazioneBatchInCorso) return;
    const phrase = preview.selezionati >= 10 ? 'ARCHIVIA ' + preview.selezionati + ' DOCUMENTI' : '';
    if (phrase && this.confermaArchiviazioneBatch !== phrase) return;
    this.archiviazioneBatchInCorso = true;
    try {
      const result = await firstValueFrom(this.http.post<EsitoArchiviazioneDocumenti>(
        this.baseUrl + '/documenti/archiviazione/esegui', {
          documentoIds: preview.elementi.map(e => e.documentoId),
          batchId: this.batchIdDocumenti(preview.elementi.map(e => e.documentoId)),
          previewToken: preview.previewToken,
          motivo: this.motivoArchiviazioneBatch.trim(),
          operazioneId: crypto.randomUUID(),
          conferma: this.confermaArchiviazioneBatch
        } satisfies EseguiArchiviazioneDocumentiRequest
      ));
      this.esitoArchiviazioneBatch = result;
      this.periodoFiscale.notificaModificaDati();
      this.documentiSelezionatiArchiviazione.clear();
      await this.caricaTutto();
      await this.caricaCodaImportazioni();
      this.anteprimaArchiviazione = null;
      this.mostraSuccesso('Archiviazione completata: ' + result.archiviati + ' documenti archiviati, ' +
        result.bloccati + ' bloccati, ' + result.errori + ' errori. Nessun file è stato eliminato fisicamente.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Archiviazione non eseguita: l’anteprima potrebbe essere scaduta. Ricalcolala.';
      this.anteprimaArchiviazione = null;
    } finally {
      this.archiviazioneBatchInCorso = false;
    }
  }
  async ripristinaDocumento(documento: Documento): Promise<void> {
    if (documento.stato !== 'ARCHIVIATO') return;
    this.actionDialog.open({
      title: 'Ripristina documento archiviato',
      description: 'Il documento tornerà attivo e la relativa coda potrà essere riattivata solo se non esistono duplicati.',
      summary: [{ label: 'Documento', value: (documento.numeroDocumento || 'Senza numero') + ' · #' + documento.id },
        { label: 'Controparte', value: documento.anagrafica?.denominazione || 'Non indicata' },
        { label: 'Data', value: documento.dataDocumento }, { label: 'Stato attuale', value: documento.stato }],
      reasonRequired: true, reasonLabel: 'Motivo del ripristino', confirmLabel: 'Ripristina documento',
      execute: async ({ reason }) => {
        await firstValueFrom(this.http.post<void>(this.baseUrl + '/documenti/' + documento.id + '/ripristina',
          { motivo: reason } satisfies RipristinoDocumentoRequest));
        this.periodoFiscale.notificaModificaDati();
        await this.caricaTutto();
        await this.caricaCodaImportazioni();
        this.mostraSuccesso('Documento ripristinato. La coda importazione è stata riattivata se non esistono duplicati.');
      }
    });
  }
  selezionaErroriCoda(): void {
    this.codaImportazioni.filter(item => item.id && (item.stato === 'ERRORE' || item.stato === 'IGNORATO')
      && (!this.filtroBatchCoda.trim() || item.batchId?.toLowerCase().includes(this.filtroBatchCoda.trim().toLowerCase())))
      .forEach(item => this.importazioniSelezionateArchiviazione.add(item.id!));
    this.anteprimaArchiviazioneCoda = null;
  }
  azzeraSelezioneCoda(): void { this.importazioniSelezionateArchiviazione.clear(); this.anteprimaArchiviazioneCoda = null; }
  impostaSelezioneErroreCoda(id: number, checked: boolean): void {
    if (checked) this.importazioniSelezionateArchiviazione.add(id);
    else this.importazioniSelezionateArchiviazione.delete(id);
    this.anteprimaArchiviazioneCoda = null;
  }
  async apriAnteprimaArchiviazioneCoda(): Promise<void> {
    const ids = Array.from(this.importazioniSelezionateArchiviazione);
    if (!ids.length || this.caricamentoAnteprimaCoda) return;
    this.caricamentoAnteprimaCoda = true;
    try {
      this.anteprimaArchiviazioneCoda = await firstValueFrom(this.http.post<AnteprimaArchiviazioneCoda>(
        this.baseUrl + '/importazioni/coda/archiviazione/anteprima',
        { importazioneIds: ids, batchId: this.batchIdCoda(ids) } satisfies AnteprimaArchiviazioneCodaRequest
      ));
      this.motivoArchiviazioneCoda = '';
      this.confermaArchiviazioneCoda = '';
    } catch (error: any) {
      this.errore = error?.error?.message || 'Anteprima archiviazione coda non disponibile.';
    } finally {
      this.caricamentoAnteprimaCoda = false;
    }
  }
  async eseguiArchiviazioneCoda(): Promise<void> {
    const preview = this.anteprimaArchiviazioneCoda;
    if (!preview || preview.archiviabili !== preview.selezionati || preview.bloccati ||
        !this.motivoArchiviazioneCoda.trim() || this.archiviazioneCodaInCorso) return;
    const phrase = preview.selezionati >= 10 ? 'ARCHIVIA ' + preview.selezionati + ' ELEMENTI CODA' : '';
    if (phrase && this.confermaArchiviazioneCoda !== phrase) return;
    this.archiviazioneCodaInCorso = true;
    try {
      const result = await firstValueFrom(this.http.post<EsitoArchiviazioneCoda>(
        this.baseUrl + '/importazioni/coda/archiviazione/esegui', {
          importazioneIds: preview.elementi.map(e => e.importazioneId), batchId: this.batchIdCoda(preview.elementi.map(e => e.importazioneId)),
          previewToken: preview.previewToken, motivo: this.motivoArchiviazioneCoda.trim(),
          operazioneId: crypto.randomUUID(), conferma: this.confermaArchiviazioneCoda
        } satisfies EseguiArchiviazioneCodaRequest
      ));
      this.periodoFiscale.notificaModificaDati();
      this.importazioniSelezionateArchiviazione.clear();
      this.anteprimaArchiviazioneCoda = null;
      await this.caricaCodaImportazioni();
      this.mostraSuccesso('Elementi coda archiviati: ' + result.archiviati + '. Documenti e file non collegati non sono stati toccati.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Archiviazione coda non riuscita; ricalcolare l’anteprima.';
      this.anteprimaArchiviazioneCoda = null;
    } finally {
      this.archiviazioneCodaInCorso = false;
    }
  }


  async anteprimaSvuotaCoda(): Promise<void> {
    if (this.svuotaCodaAnteprimaInCorso || this.svuotaCodaInCorso) return;
    this.svuotaCodaAnteprimaInCorso = true;
    this.svuotaCodaEsito = null;
    this.errore = '';
    try {
      this.svuotaCodaPreview = await firstValueFrom(this.http.get<NonNullable<typeof this.svuotaCodaPreview>>(
        this.baseUrl + '/importazioni/coda/svuota/anteprima'));
      this.svuotaCodaConferma = '';
    } catch (error: any) {
      this.svuotaCodaPreview = null;
      this.errore = messaggioErroreBackend(error) || (error?.status === 403
        ? 'Operazione riservata a un amministratore attivo (403).'
        : error?.status === 401 ? 'Sessione non valida: accedi nuovamente (401).' : 'Anteprima svuota-coda non disponibile.');
    } finally { this.svuotaCodaAnteprimaInCorso = false; }
  }

  async eseguiSvuotaCoda(): Promise<void> {
    const preview = this.svuotaCodaPreview;
    if (!preview || this.svuotaCodaInCorso || this.svuotaCodaConferma !== 'SVUOTA CODA IMPORTAZIONI') return;
    this.svuotaCodaInCorso = true;
    this.errore = '';
    try {
      const result = await firstValueFrom(this.http.post<NonNullable<typeof this.svuotaCodaEsito>>(
        this.baseUrl + '/importazioni/coda/svuota',
        { previewToken: preview.previewToken, conferma: this.svuotaCodaConferma }));
      this.svuotaCodaEsito = result;
      this.svuotaCodaPreview = null;
      this.svuotaCodaConferma = '';
      await this.caricaCodaImportazioni();
      this.mostraSuccesso(result.messaggio);
    } catch (error: any) {
      this.errore = messaggioErroreBackend(error) || (error?.status === 403
        ? 'Operazione riservata a un amministratore attivo (403).'
        : error?.status === 401 ? 'Sessione non valida: accedi nuovamente (401).' : 'Svuotamento non riuscito: ripeti l’anteprima e verifica i conteggi.');
      this.svuotaCodaPreview = null;
    } finally { this.svuotaCodaInCorso = false; }
  }

  apriDettaglioDocumento(documento: Documento): void {
    if (typeof document !== 'undefined') this.elementoFocusDrawer = document.activeElement as HTMLElement;
    this.drawerFocusDaImpostare = true;
    this.documentoDettaglio = documento;
    void this.caricaAllegati(documento.id);
    const registrazione = this.registrazioniIva.get(documento.id);
    if (registrazione) void this.caricaEventiIva(registrazione.id);
    const primaNotaId = this.automazioniContabili.get(documento.id)?.primaNotaId;
    if (primaNotaId) void this.caricaPrimaNotaAudit(documento.id, primaNotaId);
  }

  async caricaPrimaNotaAudit(documentoId: number, primaNotaId: number): Promise<void> {
    this.caricamentoPrimaNotaAudit = true;
    this.erroreTimeline = '';
    try {
      const dettaglio = await firstValueFrom(this.http.get<PrimaNotaAudit>(`${environment.apiUrl}/contabilita/prima-nota/${primaNotaId}`));
      this.primaNoteAudit.set(documentoId, dettaglio);
    } catch {
      this.erroreTimeline = 'Dettaglio della scrittura collegata non disponibile.';
    } finally {
      this.caricamentoPrimaNotaAudit = false;
    }
  }

  get timelineDocumento(): EventoTimelineDocumento[] {
    const documento = this.documentoDettaglio;
    if (!documento) return [];
    const eventi: EventoTimelineDocumento[] = [];
    if (documento.creatoIl) eventi.push({ data: documento.creatoIl, titolo: 'Documento acquisito in VECTO', fonte: 'Documento', descrizione: documento.numeroDocumento || `Documento #${documento.id}` });
    if (documento.modificatoIl && documento.modificatoIl !== documento.creatoIl) eventi.push({ data: documento.modificatoIl, titolo: 'Documento modificato', fonte: 'Documento', descrizione: 'Ultima modifica disponibile; non è disponibile il dettaglio dei campi modificati.' });
    for (const importazione of this.importazioniPersistenti.filter(item => item.documentoId === documento.id)) {
      eventi.push({ data: importazione.creatoIl, titolo: 'Importazione acquisita', fonte: 'Coda importazioni', descrizione: importazione.nomeOriginale });
    }
    for (const allegato of this.allegati.get(documento.id) || []) {
      eventi.push({ data: allegato.caricatoIl, titolo: 'Allegato caricato', fonte: 'Allegati', descrizione: allegato.nomeOriginale });
    }
    const registrazione = this.registrazioniIva.get(documento.id);
    if (registrazione) for (const evento of this.eventiIva.get(registrazione.id) || []) {
      eventi.push({ data: evento.creatoIl, titolo: this.nomeEventoIva(evento.tipo), fonte: 'Registro IVA', utente: evento.utente, descrizione: evento.motivo || undefined });
    }
    const primaNota = this.primaNoteAudit.get(documento.id);
    if (primaNota) {
      eventi.push({ data: primaNota.dataRegistrazione, titolo: 'Data registrazione contabile', fonte: 'Prima nota', utente: primaNota.utenteCreazione, descrizione: `Scrittura #${primaNota.id} · ${primaNota.descrizione} · ${primaNota.stato}` });
      if (primaNota.contabilizzataIl) eventi.push({ data: primaNota.contabilizzataIl, titolo: 'Scrittura contabilizzata', fonte: 'Prima nota', utente: primaNota.utenteContabilizzazione, descrizione: `Scrittura #${primaNota.id}` });
      if (primaNota.annullataIl) eventi.push({ data: primaNota.annullataIl, titolo: 'Bozza annullata', fonte: 'Prima nota', utente: primaNota.utenteAnnullamento, descrizione: primaNota.motivoAnnullamento || undefined });
      if (primaNota.stornoId) eventi.push({ data: primaNota.contabilizzataIl || primaNota.dataRegistrazione, titolo: 'Scrittura stornata', fonte: 'Prima nota', descrizione: `Storno collegato #${primaNota.stornoId}` });
    }
    return eventi.filter(evento => !!evento.data).sort((a, b) => b.data.localeCompare(a.data));
  }

  ngAfterViewChecked(): void {
    if (this.drawerFocusDaImpostare && this.dettaglioDrawer) {
      this.drawerFocusDaImpostare = false;
      this.dettaglioDrawer.nativeElement.focus();
    }
  }

  gestisciTastieraDettaglio(event: KeyboardEvent): void {
    if (event.key === 'Escape') {
      event.preventDefault();
      this.chiudiDettaglioDocumento();
      return;
    }
    if (event.key !== 'Tab' || !this.dettaglioDrawer) return;
    const elementi = Array.from(this.dettaglioDrawer.nativeElement.querySelectorAll<HTMLElement>(
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    )).filter(el => el.offsetParent !== null);
    if (!elementi.length) {
      event.preventDefault();
      this.dettaglioDrawer.nativeElement.focus();
      return;
    }
    const primo = elementi[0];
    const ultimo = elementi[elementi.length - 1];
    if (event.shiftKey && (document.activeElement === primo || document.activeElement === this.dettaglioDrawer.nativeElement)) {
      event.preventDefault();
      ultimo.focus();
    } else if (!event.shiftKey && (document.activeElement === ultimo || document.activeElement === this.dettaglioDrawer.nativeElement)) {
      event.preventDefault();
      primo.focus();
    }
  }

  chiudiDettaglioDocumento(): void {
    this.documentoDettaglio = null;
    const precedente = this.elementoFocusDrawer;
    this.elementoFocusDrawer = null;
    if (precedente) setTimeout(() => precedente.focus());
  }

  cambiaVistaArchivio(vista: 'ATTIVI' | 'ARCHIVIATI'): void {
    this.vistaArchivio = vista;
    this.paginaDocumenti = 0;
  }
  paginaDocumentiPrecedente(): void {
    this.paginaDocumenti = Math.max(0, this.paginaDocumenti - 1);
  }
  paginaDocumentiSuccessiva(): void {
    this.paginaDocumenti = Math.min(this.numeroPagineDocumenti - 1, this.paginaDocumenti + 1);
  }
  automazioniContabili = new Map<number, AutomazioneContabileView>();
  automazioniNonDisponibili = new Set<number>();
  documentoAutomazioneInCorso: number | null = null;
  registrazioniIva = new Map<number, RegistrazioneIva>();
  documentoIvaInCorso: number | null = null;
  registrazioneInModifica: RegistrazioneIva | null = null;
  motivoModificaIva = '';
  motivoAzioneIva = '';
  eventiIva = new Map<number, EventoRegistrazioneIva[]>();
  eventiIvaCaricati = new Set<number>();
  primaNoteAudit = new Map<number, PrimaNotaAudit>();
  caricamentoPrimaNotaAudit = false;
  erroreTimeline = '';
  storicoIvaAperto: number | null = null;
  allegati = new Map<number, Allegato[]>();
  caricamento = false;
  salvataggio = false;
  errore = '';
  successo = '';
  documentoSelezionato: number | null = null;
  importazioneIdAttiva: number | null = null;
  nomeFileImportazione = '';
  anteprimaImportazione: ImportazionePreview | null = null;
  codaImportazioni: ElementoCodaImportazione[] = [];
  importazioniPersistenti: ImportazioneCodaView[] = [];
  indiceImportazioneAttiva = -1;
  analisiInCorso = false;
  pdfVerificaInCorso = false;
  direzioneDocumento: DirezioneImportazione = 'DA_VERIFICARE';
  bozzaFatturaVersione = 0;
  bozzaFatturaDirty = false;
  bozzaFatturaLoading = false;
  bozzaFatturaSaving = false;
  decisioneIvaMotivo = '';
  dataRicezione = '';
  dataCompetenzaDetrazione = '';
  decisioneIvaClassificazioni: string[] = [];
  decisioneIvaPercentuali: Array<number | null> = [];
  n5VeicoloId = '';
  n5RicercaTarga = '';
  n5RicercaInCorso = false;
  n5PropostaInCorso = false;
  n5VeicoliTrovati: VeicoloImportazioneView[] = [];
  n5VeicoloSelezionato: VeicoloImportazioneView | null = null;
  n5EsitoProposta: VeicoloImportazioneView | null = null;
  n5ErroreVeicolo = '';
  n5AliquotaMargine = 22;
  n5Motivo = '';
  n5TipologiaCedente = 'PRIVATO';
  n5ProvenienzaVerificata = false;
  n5MancataDetrazioneDocumentata = false;
  n5RiferimentoProva = '';
  originiCampo: Record<string, string> = {};

  documentiSelezionatiArchiviazione = new Set<number>();
  anteprimaArchiviazione: AnteprimaArchiviazioneDocumenti | null = null;
  motivoArchiviazioneBatch = '';
  confermaArchiviazioneBatch = '';
  archiviazioneBatchInCorso = false;
  caricamentoAnteprimaArchiviazione = false;
  esitoArchiviazioneBatch: EsitoArchiviazioneDocumenti | null = null;
  importazioniSelezionateArchiviazione = new Set<number>();
  filtroBatchCoda = '';
  anteprimaArchiviazioneCoda: AnteprimaArchiviazioneCoda | null = null;
  motivoArchiviazioneCoda = '';
  confermaArchiviazioneCoda = '';
  archiviazioneCodaInCorso = false;
  caricamentoAnteprimaCoda = false;
  svuotaCodaPreview: { previewToken: string; conteggi: Record<string, number>; totale: number; scadeIl: string; avviso: string } | null = null;
  svuotaCodaEsito: { esito: string; eliminati: Record<string, number>; fileStorageEliminati: number; fileStoragePreservati: number; fileTemporaneiEliminati: number; totaleRigheEliminate: number; messaggio: string } | null = null;
  svuotaCodaConferma = '';
  svuotaCodaInCorso = false;
  svuotaCodaAnteprimaInCorso = false;

  anagraficaInModifica: number | null = null;
  nuovaAnagrafica = this.formAnagraficaVuoto();
  nuovoDocumento = this.formDocumentoVuoto();
  nuovoDocumentoManuale = this.formDocumentoVuoto();

  async ngOnInit(): Promise<void> {
    this.sezione = this.route?.snapshot.data['sezione'] === 'anagrafiche' ? 'anagrafiche' : 'documenti';
    this.vistaArchivio = this.route?.snapshot.data['vista'] === 'ARCHIVIATI'
      || this.route?.snapshot.queryParamMap.get('vista') === 'ARCHIVIATI' ? 'ARCHIVIATI' : 'ATTIVI';
    const tipoQuery = this.route?.snapshot.queryParamMap.get('tipo');
    if (tipoQuery === 'ATTI') this.filtroTipo = 'ATTI';
    else if (tipoQuery && ['FATTURA_ACQUISTO','FATTURA_VENDITA','NOTA_CREDITO','NOTA_DEBITO','ATTO_ACQUISTO','ATTO_VENDITA','RICEVUTA','SPESE','ALTRO'].includes(tipoQuery)) this.filtroTipo = tipoQuery as TipoDocumento;
    const statoQuery = this.route?.snapshot.queryParamMap.get('stato');
    if (statoQuery && ['BOZZA','REGISTRATO','IVA_DA_VERIFICARE','IVA_CONFERMATA'].includes(statoQuery)) this.filtroStato = statoQuery as typeof this.filtroStato;
    const codaQuery = this.route?.snapshot.queryParamMap.get('coda');
    if (codaQuery === 'DA_CONTROLLARE' || codaQuery === 'ERRORE') this.filtroCoda = codaQuery;
    this.mostraStrumentiCoda = this.route?.snapshot.data['strumentiCoda'] === true || this.route?.snapshot.queryParamMap.get('strumenti') === 'coda';
    const documentoId = Number(this.route?.snapshot.queryParamMap.get('documentoId'));
    await this.caricaTutto();
    if (Number.isInteger(documentoId) && documentoId > 0) {
      const documento = this.documenti.find(d => d.id === documentoId);
      if (documento) this.apriDettaglioDocumento(documento);
    }
    await this.caricaCodaImportazioni();
  }

  private formAnagraficaVuoto() {
    return { denominazione: '', ruolo: 'FORNITORE' as Ruolo, partitaIva: '', codiceFiscale: '',
      email: '', telefono: '', pec: '', codiceSdi: '', indirizzo: '', comune: '',
      cap: '', provincia: '', note: '' };
  }

  private formDocumentoVuoto() {
    return { tipo: 'FATTURA_ACQUISTO' as TipoDocumento, stato: 'BOZZA' as const,
      numeroDocumento: '', dataDocumento: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10),
      dataScadenza: '', anagraficaId: null as number | null, imponibile: null as number | null,
      imposta: null as number | null, totale: null as number | null, valuta: 'EUR', descrizione: '' };
  }

  async caricaTutto(): Promise<void> {
    this.caricamento = true;
    this.errore = '';
    try {
      const [anagrafiche, documenti] = await Promise.all([
        firstValueFrom(this.http.get<Anagrafica[]>(`${this.baseUrl}/anagrafiche`)),
        firstValueFrom(this.http.get<Documento[]>(`${this.baseUrl}/documenti`))
      ]);
      this.anagrafiche = anagrafiche;
      this.documenti = documenti;
      await Promise.all([this.caricaRegistrazioniIva(), this.caricaStatiAutomazione()]);
    } catch {
      this.errore = 'Non è stato possibile caricare i dati amministrativi. Riprova.';
    } finally {
      this.caricamento = false;
    }
  }

  nomeStatoAutomazione(stato: AutomazioneContabileView['stato']): string {
    return nomeStatoAutomazione(stato);
  }

  puoRiprovareAutomazione(stato: AutomazioneContabileView): boolean {
    return puoRiprovareAutomazione(stato);
  }

  private async caricaStatiAutomazione(): Promise<void> {
    const stati = new Map<number, AutomazioneContabileView>();
    const nonDisponibili = new Set<number>();
    await Promise.all(this.documenti.map(async documento => {
      try {
        const stato = await firstValueFrom(this.http.get<AutomazioneContabileView>(
          this.baseUrl + '/documenti/' + documento.id + '/automazione-contabile'
        ));
        stati.set(documento.id, stato);
      } catch {
        // Non simulare IN_ATTESA: un endpoint assente o non raggiungibile non equivale a uno stato reale.
        nonDisponibili.add(documento.id);
      }
    }));
    this.automazioniContabili = stati;
    this.automazioniNonDisponibili = nonDisponibili;
  }

  async riprovaAutomazione(documento: Documento): Promise<void> {
    const stato = this.automazioniContabili.get(documento.id);
    if (!stato || !puoRiprovareAutomazione(stato) || this.documentoAutomazioneInCorso !== null) return;
    this.documentoAutomazioneInCorso = documento.id;
    this.errore = '';
    try {
      await firstValueFrom(this.http.post<Documento>(
        this.baseUrl + '/documenti/' + documento.id + '/riprova-autocontabilizzazione', {}
      ));
      await this.caricaStatiAutomazione();
      this.mostraSuccesso('Automazione contabile aggiornata sul documento già acquisito.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Retry dell’automazione non riuscito. Il documento non è stato riacquisito.';
      await this.caricaStatiAutomazione();
    } finally {
      this.documentoAutomazioneInCorso = null;
    }
  }

  private async caricaRegistrazioniIva(): Promise<void> {
    try {
      const items = await firstValueFrom(this.http.get<RegistrazioneIva[]>(`${environment.apiUrl}/iva/registrazioni`));
      this.registrazioniIva = new Map<number, RegistrazioneIva>(items.map(item => [item.documentoId, item] as const));
    } catch {
      // Mantiene utilizzabile l'archivio documenti anche durante il deploy coordinato del backend IVA.
      this.registrazioniIva = new Map();
    }
  }

  async generaBozzaIva(documento: Documento): Promise<void> {
    if (this.documentoIvaInCorso !== null || this.registrazioniIva.has(documento.id)) return;
    this.documentoIvaInCorso = documento.id;
    this.errore = '';
    try {
      const registrazione = await firstValueFrom(this.http.post<RegistrazioneIva>(
        `${environment.apiUrl}/iva/documenti/${documento.id}/registrazione/bozza`, {}
      ));
      this.registrazioniIva.set(documento.id, registrazione);
      this.mostraSuccesso('Bozza IVA creata. I dati sono ancora da verificare e non alimentano la liquidazione.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile generare la bozza IVA. Verifica che il documento contenga i riepiloghi fiscali XML.';
    } finally {
      this.documentoIvaInCorso = null;
    }
  }

  modificaRegistrazioneIva(registrazione: RegistrazioneIva): void {
    this.registrazioneInModifica = {
      ...registrazione,
      righe: registrazione.righe.map(riga => ({ ...riga, trattamento: riga.trattamento || 'DA_VERIFICARE', percentualeDetraibilita: riga.percentualeDetraibilita ?? null }))
    };
    this.motivoModificaIva = '';
  }

  annullaModificaIva(): void {
    this.registrazioneInModifica = null;
    this.motivoModificaIva = '';
  }

  async salvaModificaRegistrazioneIva(): Promise<void> {
    const corrente = this.registrazioneInModifica;
    if (!corrente) return;
    this.documentoIvaInCorso = corrente.documentoId;
    this.errore = '';
    try {
      const aggiornata = await firstValueFrom(this.http.put<RegistrazioneIva>(
        `${environment.apiUrl}/iva/registrazioni/${corrente.id}`,
        {
          dataRegistrazione: corrente.dataRegistrazione,
          direzione: corrente.direzione,
          righe: corrente.righe,
          motivoModifica: this.motivoModificaIva
        }
      ));
      this.registrazioniIva.set(aggiornata.documentoId, aggiornata);
      this.annullaModificaIva();
      await this.caricaEventiIva(aggiornata.id);
      this.mostraSuccesso('Registrazione IVA aggiornata. Rimane da validare.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile aggiornare la registrazione IVA.';
    } finally {
      this.documentoIvaInCorso = null;
    }
  }

  async validaRegistrazioneIva(registrazione: RegistrazioneIva): Promise<void> {
    if (registrazione.stato !== 'DA_VERIFICARE') return;
    const documento = this.documenti.find(d => d.id === registrazione.documentoId);
    this.actionDialog.open({
      title: 'Valida registrazione IVA',
      description: 'La validazione chiude la revisione dei dati IVA, ma non contabilizza la registrazione e non la include automaticamente in una liquidazione.',
      summary: [{ label: 'Registrazione', value: '#' + registrazione.id },
        { label: 'Documento', value: (documento?.numeroDocumento || 'Documento') + ' · #' + registrazione.documentoId },
        { label: 'Periodo', value: registrazione.dataRegistrazione },
        { label: 'Stato attuale', value: this.nomeStatoRegistrazioneIva(registrazione.stato) }],
      reasonRequired: true, reasonLabel: 'Motivo della validazione', confirmLabel: 'Valida registrazione',
      execute: async ({ reason }) => {
        this.documentoIvaInCorso = registrazione.documentoId;
        try {
          const aggiornata = await firstValueFrom(this.http.post<RegistrazioneIva>(
            `${environment.apiUrl}/iva/registrazioni/${registrazione.id}/valida`, { motivo: reason }
          ));
          this.registrazioniIva.set(aggiornata.documentoId, aggiornata);
          await this.caricaEventiIva(aggiornata.id);
          this.mostraSuccesso('Registrazione IVA validata. Non è ancora contabilizzata né inclusa nella liquidazione.');
        } finally { this.documentoIvaInCorso = null; }
      }
    });
  }

  async riapriRegistrazioneIva(registrazione: RegistrazioneIva): Promise<void> {
    if (registrazione.stato !== 'VALIDATA' || this.documentoIvaInCorso !== null) return;
    const documento = this.documenti.find(d => d.id === registrazione.documentoId);
    this.actionDialog.open({
      title: 'Riapri registrazione IVA',
      description: 'La registrazione tornerà in revisione. I valori IVA potranno essere corretti; registri e prospetti dovranno essere ricontrollati. L’operazione non annulla né conferma una liquidazione e non genera scritture contabili.',
      summary: [{ label: 'Registrazione', value: '#' + registrazione.id },
        { label: 'Documento', value: (documento?.numeroDocumento || 'Documento') + ' · #' + registrazione.documentoId },
        { label: 'Controparte', value: documento?.anagrafica?.denominazione || 'Non indicata' },
        { label: 'Periodo', value: registrazione.dataRegistrazione },
        { label: 'Stato attuale', value: this.nomeStatoRegistrazioneIva(registrazione.stato) },
        { label: 'Stato previsto', value: 'Da verificare' }],
      reasonRequired: true, reasonLabel: 'Motivo obbligatorio della riapertura',
      reasonPlaceholder: 'Indica la correzione necessaria e il motivo della riapertura',
      confirmLabel: 'Riapri registrazione',
      execute: async ({ reason }) => {
        this.documentoIvaInCorso = registrazione.documentoId;
        try {
          const aggiornata = await firstValueFrom(this.http.post<RegistrazioneIva>(
            `${environment.apiUrl}/iva/registrazioni/${registrazione.id}/riapri`, { motivo: reason }
          ));
          if (aggiornata.stato !== 'DA_VERIFICARE') throw new Error('Il backend non ha restituito lo stato atteso DA_VERIFICARE.');
          this.registrazioniIva.set(aggiornata.documentoId, aggiornata);
          const eventi = await firstValueFrom(this.http.get<EventoRegistrazioneIva[]>(
            `${environment.apiUrl}/iva/registrazioni/${registrazione.id}/eventi`
          ));
          this.eventiIva.set(registrazione.id, eventi);
          const audit = eventi.find(e => e.tipo === 'RIAPERTURA' && e.motivo?.trim() === reason);
          if (!audit?.utente || !audit.creatoIl || !audit.datiPrecedenti || !audit.datiSuccessivi) {
            throw new Error('Riapertura eseguita, ma lo storico non restituisce utente, data, motivo e snapshot prima/dopo. Non ripetere l’operazione; verificare lo storico.');
          }
          let statoPrima = '';
          let statoDopo = '';
          try {
            statoPrima = JSON.parse(audit.datiPrecedenti).stato || '';
            statoDopo = JSON.parse(audit.datiSuccessivi).stato || '';
          } catch {
            throw new Error('Riapertura eseguita, ma gli snapshot di audit non sono leggibili. Non ripetere l’operazione; verificare lo storico.');
          }
          if (statoPrima !== 'VALIDATA' || statoDopo !== 'DA_VERIFICARE') {
            throw new Error('Riapertura eseguita, ma lo storico non conferma la transizione VALIDATA → DA_VERIFICARE. Non ripetere l’operazione; verificare lo storico.');
          }
          this.eventiIvaCaricati.add(registrazione.id);
          this.mostraSuccesso('Audit verificato: ' + audit.utente + ' · ' + audit.creatoIl + ' · ' +
            statoPrima + ' → ' + statoDopo + ' · motivo: ' + audit.motivo);
        } finally { this.documentoIvaInCorso = null; }
      }
    });
  }

  async caricaEventiIva(registrazioneId: number): Promise<void> {
    try {
      const eventi = await firstValueFrom(this.http.get<EventoRegistrazioneIva[]>(
        `${environment.apiUrl}/iva/registrazioni/${registrazioneId}/eventi`
      ));
      this.eventiIva.set(registrazioneId, eventi);
    } catch {
      this.errore = 'Storico modifiche IVA non disponibile.';
    } finally {
      this.eventiIvaCaricati.add(registrazioneId);
    }
  }

  get timelineFontiCaricate(): boolean {
    const documento = this.documentoDettaglio;
    if (!documento || !this.allegati.has(documento.id) || this.caricamentoPrimaNotaAudit) return false;
    const registrazione = this.registrazioniIva.get(documento.id);
    return !registrazione || this.eventiIvaCaricati.has(registrazione.id);
  }

  async toggleStoricoIva(registrazioneId: number): Promise<void> {
    if (this.storicoIvaAperto === registrazioneId) {
      this.storicoIvaAperto = null;
      return;
    }
    this.storicoIvaAperto = registrazioneId;
    await this.caricaEventiIva(registrazioneId);
  }

  nomeEventoIva(tipo: EventoRegistrazioneIva['tipo']): string {
    return ({
      CREAZIONE_BOZZA: 'Bozza creata',
      MODIFICA_DATI: 'Dati modificati',
      VALIDAZIONE: 'Validazione',
      RIAPERTURA: 'Riapertura',
      ANNULLAMENTO: 'Annullamento logico',
      STORNO: 'Storno'
    } as Record<EventoRegistrazioneIva['tipo'], string>)[tipo];
  }

  get conteggiStatiSemplificati(): { daConfermare: number; documentoConfermato: number; ivaDaConfermare: number; ivaConfermata: number; errore: number } {
    const daConfermare = this.codaImportazioni.filter(item => item.stato === 'PRONTO').length
      + this.documentiAttivi.filter(documento => documento.stato === 'BOZZA').length;
    const errore = this.codaImportazioni.filter(item => item.stato === 'ERRORE').length;
    let documentoConfermato = 0, ivaDaConfermare = 0, ivaConfermata = 0;
    for (const documento of this.documentiAttivi) {
      const iva = this.registrazioniIva.get(documento.id);
      if (iva?.stato === 'VALIDATA') ivaConfermata++;
      else if (iva?.stato === 'DA_VERIFICARE') ivaDaConfermare++;
      else if (documento.stato === 'REGISTRATO') documentoConfermato++;
    }
    return { daConfermare, documentoConfermato, ivaDaConfermare, ivaConfermata, errore };
  }

  async vediOriginaleImportazione(item: ElementoCodaImportazione): Promise<void> {
    if (!item.id) return;
    const tab = window.open('about:blank', '_blank');
    if (!tab) { this.errore = 'Il browser ha bloccato la nuova scheda: consentire i popup per aprire l’originale.'; return; }
    try {
      const blob = await firstValueFrom(this.http.get(this.baseUrl + '/importazioni/' + item.id + '/originale', { responseType: 'blob' }));
      const url = URL.createObjectURL(blob);
      tab.location.href = url;
      window.setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch (error: any) {
      tab.close();
      this.errore = error?.error?.message || 'Originale non disponibile per questa importazione.';
    }
  }

  statoUtenteDocumento(documento: Documento): string {
    if (documento.stato === 'ARCHIVIATO') return 'Errore';
    if (documento.stato === 'BOZZA') return 'Da confermare';
    const iva = this.registrazioniIva.get(documento.id);
    if (iva?.stato === 'VALIDATA') return 'IVA confermata';
    if (iva?.stato === 'DA_VERIFICARE') return 'IVA da confermare';
    if (iva?.stato === 'ANNULLATA' || iva?.stato === 'STORNATA') return 'Errore';
    return 'Documento confermato';
  }

  nomeStatoRegistrazioneIva(stato: RegistrazioneIva['stato']): string {
    return ({
      DA_VERIFICARE: 'Da verificare',
      ANNULLATA: 'Annullata',
      VALIDATA: 'Validata',
      CONTABILIZZATA: 'Contabilizzata',
      STORNATA: 'Stornata'
    } as Record<RegistrazioneIva['stato'], string>)[stato];
  }

  async analizzaFileImportazione(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    input.value = '';
    this.errore = '';
    if (!files.length) return;

    if (files.length > 20) {
      this.errore = 'Puoi selezionare al massimo 20 file per operazione.';
      return;
    }
    const dimensioneTotale = files.reduce((totale, file) => totale + file.size, 0);
    if (dimensioneTotale > 100 * 1024 * 1024) {
      this.errore = 'La dimensione complessiva della selezione non può superare 100 MB.';
      return;
    }

    this.analisiInCorso = true;
    let acquisizionePersistita = false;
    try {
      for (const file of files) {
        const nome = file.name.toLowerCase();
        const form = new FormData();
        form.append('file', file);
        try {
          if (nome.endsWith('.zip')) {
            if (file.size > 20 * 1024 * 1024) {
              this.codaImportazioni.push({ nomeFile: file.name, stato: 'ERRORE', errore: 'L’archivio ZIP supera il limite di 20 MB.' });
              continue;
            }
            const riepilogo = await firstValueFrom(this.http.post<AnteprimaZipRiepilogo>(
              `${this.baseUrl}/importazioni/anteprima-zip-riepilogo`, form
            ));
            this.actionDialog.open({
              title: 'Conferma acquisizione archivio ZIP',
              description: 'L’archivio verrà acquisito nella coda per la revisione individuale. Nessuna fattura viene confermata o contabilizzata.',
              summary: [{ label: 'File XML', value: String(riepilogo.fileXml) },
                { label: 'Metadati ignorati', value: String(riepilogo.metadataIgnorati) },
                { label: 'Errori parsing', value: String(riepilogo.errori) },
                { label: 'Documenti analizzati', value: String(riepilogo.documentiAnalizzati) },
                { label: 'SHA-256 archivio', value: riepilogo.sha256Archivio }],
              confirmLabel: 'Acquisisci in coda',
              execute: async () => {
                const elementi = await firstValueFrom(this.http.post<ImportazioneCodaView[]>(
                  `${this.baseUrl}/importazioni/acquisisci-zip`, form
                ));
                this.codaImportazioni.push(...elementi.map(elemento => this.mappaElementoCoda(elemento)));
                acquisizionePersistita = true;
                await this.caricaCodaImportazioni();
              }
            });
          } else if (nome.endsWith('.xml') || nome.endsWith('.pdf')) {
            if (file.size > 15 * 1024 * 1024) {
              this.codaImportazioni.push({ nomeFile: file.name, stato: 'ERRORE', errore: 'Il file supera il limite di 15 MB.' });
              continue;
            }
            const elemento = await firstValueFrom(this.http.post<ImportazioneCodaView>(
              `${this.baseUrl}/importazioni/acquisisci`, form
            ));
            this.codaImportazioni.push(this.mappaElementoCoda(elemento));
            acquisizionePersistita = true;
          } else {
            this.codaImportazioni.push({ nomeFile: file.name, stato: 'ERRORE', errore: 'Formato non supportato: seleziona XML, PDF o ZIP.' });
          }
        } catch (error: any) {
          this.codaImportazioni.push({
            nomeFile: file.name,
            stato: 'ERRORE',
            errore: error?.error?.message || 'Acquisizione del documento non riuscita.'
          });
        }
      }

      if (acquisizionePersistita) {
        this.periodoFiscale.notificaModificaDati();
        await this.caricaCodaImportazioni();
      }
      const primoPronto = this.codaImportazioni.findIndex(item => item.stato === 'PRONTO');
      if (primoPronto >= 0) this.attivaImportazione(primoPronto);
      else if (this.importazioneIdAttiva && !this.codaImportazioni.some(item => item.id === this.importazioneIdAttiva)) {
        this.importazioneIdAttiva = null; this.indiceImportazioneAttiva = -1;
        this.anteprimaImportazione = null; this.nomeFileImportazione = '';
      }
      else if (!this.codaImportazioni.some(item => item.stato === 'PRONTO')) {
        this.errore = 'Nessun documento è pronto per la revisione. Controlla gli errori nella coda.';
      }
    } finally {
      this.analisiInCorso = false;
    }
  }

  private mappaElementoCoda(elemento: ImportazioneCodaView): ElementoCodaImportazione {
    const stato = ({
      DA_REVISIONARE: 'PRONTO',
      REGISTRATA: 'COMPLETATO',
      IGNORATA: 'IGNORATO',
      ERRORE: 'ERRORE',
      ARCHIVIATA: 'ARCHIVIATO'
    } as const)[elemento.stato];
    return {
      id: elemento.id,
      nomeFile: elemento.nomeOriginale,
      stato,
      preview: elemento.preview || undefined,
      errore: elemento.errore || undefined,
      documentoId: elemento.documentoId || undefined,
      origine: elemento.origine || undefined,
      batchId: elemento.batchId || undefined,
      sha256: elemento.sha256 || undefined,
      creatoIl: elemento.creatoIl || undefined
    };
  }

  async caricaCodaImportazioni(): Promise<void> {
    try {
      const elementi = await firstValueFrom(this.http.get<ImportazioneCodaView[]>(`${this.baseUrl}/importazioni/coda`));
      this.importazioniPersistenti = elementi;
      this.codaImportazioni = elementi.map(elemento => this.mappaElementoCoda(elemento));
      const primoPronto = this.codaImportazioni.findIndex(item => item.stato === 'PRONTO');
      if (primoPronto >= 0) this.attivaImportazione(primoPronto);
    } catch {
      this.errore = 'Non è stato possibile recuperare la coda documentale salvata.';
    }
  }

  private attivaImportazione(indice: number): void {
    const elemento = this.codaImportazioni[indice];
    if (!elemento || elemento.stato !== 'PRONTO' || !elemento.preview) return;
    this.indiceImportazioneAttiva = indice;
    this.importazioneIdAttiva = elemento.id ?? null;
    this.nomeFileImportazione = elemento.nomeFile;
    const preview = {
      ...elemento.preview,
      formato: elemento.preview.formato || 'FORMATO_NON_SPECIFICATO',
      tipoSuggerito: elemento.preview.tipoSuggerito || 'ALTRO',
      metodoEstrazione: elemento.preview.metodoEstrazione || 'NON_SPECIFICATO',
      campiDocumento: elemento.preview.campiDocumento && typeof elemento.preview.campiDocumento === 'object'
        ? elemento.preview.campiDocumento : {},
      riepiloghiIva: Array.isArray(elemento.preview.riepiloghiIva) ? elemento.preview.riepiloghiIva : [],
      righe: Array.isArray(elemento.preview.righe) ? elemento.preview.righe : [],
      pagamenti: Array.isArray(elemento.preview.pagamenti) ? elemento.preview.pagamenti : [],
      avvisi: Array.isArray(elemento.preview.avvisi) ? elemento.preview.avvisi : [],
      cedentePrestatore: elemento.preview.cedentePrestatore || {},
      cessionarioCommittente: elemento.preview.cessionarioCommittente || {},
      veicolo: elemento.preview.veicolo || {}
    } as ImportazionePreview;
    this.anteprimaImportazione = preview;
    const fields = preview.campiDocumento;
    const imponibile = sommaImportiEstratti(preview.riepiloghiIva, 'imponibile');
    const imposta = sommaImportiEstratti(preview.riepiloghiIva, 'imposta');
    const totaleEstratto = parseImportoEstratto(fields['importoTotaleDocumento']);
    const prezzoAtto = preview.formato === 'PDF_ATTO_PRIVATO' ? parseImportoEstratto(fields['prezzo']) : null;
    const totale = totaleEstratto ?? prezzoAtto;
    const direzione = fields['direzioneSuggerita'];
    this.direzioneDocumento = preview.formato === 'PDF_ATTO_PRIVATO'
      || preview.formato.startsWith('ATTO_') || preview.formato.startsWith('PDF_ATTO_')
      ? 'ACQUISTO'
      : direzione === 'VENDITA' || direzione === 'ACQUISTO' || direzione === 'ANOMALIA'
        ? direzione : 'DA_VERIFICARE';
    const controparteXml = soggettoPerDirezione(preview, this.direzioneDocumento);
    const partitaIva = controparteXml?.['partitaIva'];
    const codiceFiscale = controparteXml?.['codiceFiscale'];
    const controparte = this.anagrafiche.find(a =>
      (partitaIva && a.partitaIva?.replace(/\D/g, '') === partitaIva.replace(/\D/g, '')) ||
      (codiceFiscale && a.codiceFiscale?.toUpperCase() === codiceFiscale.toUpperCase())
    );
    this.nuovoDocumento = {
      ...this.formDocumentoVuoto(),
      tipo: preview.tipoSuggerito,
      numeroDocumento: fields['numero'] || '',
      dataDocumento: this.dataIso(fields['data']) || '',
      dataScadenza: this.dataIso(fields['primaScadenzaPagamento']) || '',
      imponibile,
      imposta,
      totale,
      valuta: fields['divisa'] || 'EUR',
      descrizione: fields['causale'] || (preview.formato === 'PDF_ATTO_PRIVATO' ? 'Atto di acquisto da privato' : '')
    };
    this.nuovoDocumento.anagraficaId = controparte?.id ?? null;
    const origine = preview.formato === 'XML_FATTURAPA' ? 'XML' : 'OCR';
    this.originiCampo = {
      tipo: preview.tipoSuggerito ? 'REGOLA' : 'NON_DOCUMENTATO',
      numeroDocumento: fields['numero'] ? origine : 'NON_DOCUMENTATO',
      dataDocumento: fields['data'] ? origine : 'NON_DOCUMENTATO',
      dataScadenza: fields['primaScadenzaPagamento'] ? origine : 'NON_DOCUMENTATO',
      anagraficaId: controparte ? 'INVENTARIO' : 'NON_DOCUMENTATO',
      imponibile: preview.riepiloghiIva.length ? origine : 'NON_DOCUMENTATO',
      imposta: preview.riepiloghiIva.length ? origine : 'NON_DOCUMENTATO',
      totale: fields['importoTotaleDocumento'] ? origine : 'NON_DOCUMENTATO',
      valuta: fields['divisa'] ? origine : 'REGOLA',
      descrizione: fields['causale'] ? origine : 'NON_DOCUMENTATO',
      direzione: direzione ? 'REGOLA' : 'NON_DOCUMENTATO'
    };
    this.bozzaFatturaVersione = 0;
    this.bozzaFatturaDirty = false;
    this.decisioneIvaMotivo = '';
    this.dataRicezione = '';
    this.dataCompetenzaDetrazione = '';
    this.decisioneIvaClassificazioni = preview.riepiloghiIva.map(() => 'DA_VERIFICARE');
    this.decisioneIvaPercentuali = preview.riepiloghiIva.map(() => null);
    this.n5VeicoloId = ''; this.n5AliquotaMargine = 22; this.n5Motivo = '';
    this.n5TipologiaCedente = 'PRIVATO'; this.n5ProvenienzaVerificata = false;
    this.n5MancataDetrazioneDocumentata = false; this.n5RiferimentoProva = '';
    this.n5RicercaTarga = preview.veicolo?.['targa'] || '';
    this.n5VeicoliTrovati = []; this.n5VeicoloSelezionato = null; this.n5EsitoProposta = null; this.n5ErroreVeicolo = '';
    if (elemento.id && !this.attoManualeAttivo) {
      this.caricaDecisioneIvaBozzaLocale(elemento.id);
      void this.caricaBozzaFattura(elemento.id);
      void this.caricaPropostaVeicoloN5(elemento.id);
    }
  }

  private chiaveBozzaDecisioneIva(): string {
    return this.importazioneIdAttiva ? 'importazione:' + this.importazioneIdAttiva : '';
  }

  private salvaDecisioneIvaBozzaLocale(): void {
    const chiave = this.chiaveBozzaDecisioneIva();
    if (!chiave) return;
    this.decisioneIvaBozza.salva(chiave, {
      documentoId: null,
      direzione: this.direzioneIvaCondivisa,
      classificazioni: this.decisioneIvaClassificazioni,
      percentuali: this.decisioneIvaPercentuali,
      motivo: this.decisioneIvaMotivo,
      dataRicezione: this.dataRicezione,
      dataCompetenzaDetrazione: this.dataCompetenzaDetrazione,
      n5: { veicoloId: this.n5VeicoloId, aliquotaMargine: this.n5AliquotaMargine,
        motivo: this.n5Motivo, tipologiaCedente: this.n5TipologiaCedente,
        provenienzaVerificata: this.n5ProvenienzaVerificata,
        mancataDetrazioneDocumentata: this.n5MancataDetrazioneDocumentata,
        riferimentoProva: this.n5RiferimentoProva }
    });
  }

  private caricaDecisioneIvaBozzaLocale(id: number): void {
    const draft = this.decisioneIvaBozza.carica<any>('importazione:' + id);
    if (!draft) return;
    if (Array.isArray(draft.classificazioni) && draft.classificazioni.length === this.decisioneIvaClassificazioni.length)
      this.decisioneIvaClassificazioni = [...draft.classificazioni];
    if (Array.isArray(draft.percentuali) && draft.percentuali.length === this.decisioneIvaPercentuali.length)
      this.decisioneIvaPercentuali = [...draft.percentuali];
    this.decisioneIvaMotivo = draft.motivo || '';
    this.dataRicezione = draft.dataRicezione || '';
    this.dataCompetenzaDetrazione = draft.dataCompetenzaDetrazione || '';
    if (draft.n5) Object.assign(this, {
      n5VeicoloId: draft.n5.veicoloId || '', n5AliquotaMargine: draft.n5.aliquotaMargine ?? 22,
      n5Motivo: draft.n5.motivo || '', n5TipologiaCedente: draft.n5.tipologiaCedente || 'PRIVATO',
      n5ProvenienzaVerificata: !!draft.n5.provenienzaVerificata,
      n5MancataDetrazioneDocumentata: !!draft.n5.mancataDetrazioneDocumentata,
      n5RiferimentoProva: draft.n5.riferimentoProva || ''
    });
  }

  async caricaPropostaVeicoloN5(id: number): Promise<void> {
    this.n5PropostaInCorso = true; this.n5ErroreVeicolo = '';
    try {
      const result = await firstValueFrom(this.http.get<VeicoloImportazioneView>(
        this.baseUrl + '/importazioni/' + id + '/veicolo-proposto'));
      if (this.importazioneIdAttiva !== id) return;
      this.n5EsitoProposta = result;
      if (!result.id) {
        this.n5VeicoloSelezionato = null; this.n5VeicoloId = '';
        this.n5ErroreVeicolo = this.dettaglioErroreVeicolo({ error: result }, result.codiceErrore || 'VEICOLO_NON_DETERMINABILE');
      }
    } catch (error: any) {
      this.n5ErroreVeicolo = this.dettaglioErroreVeicolo(error, 'PROPOSTA_VEICOLO_NON_DISPONIBILE');
    } finally { this.n5PropostaInCorso = false; }
  }

  async cercaVeicoloN5(): Promise<void> {
    const plate = this.n5RicercaTarga.trim();
    if (!plate || this.n5RicercaInCorso) return;
    this.n5RicercaInCorso = true; this.n5ErroreVeicolo = ''; this.n5VeicoliTrovati = [];
    try {
      this.n5VeicoliTrovati = await firstValueFrom(this.http.get<VeicoloImportazioneView[]>(
        this.baseUrl + '/importazioni/veicoli/ricerca', { params: { targa: plate, riga: '1' } }));
      const failure = this.n5VeicoliTrovati.find(vehicle => vehicle.codiceErrore);
      if (failure) { this.n5ErroreVeicolo = this.dettaglioErroreVeicolo({ error: failure }, failure.codiceErrore || 'TARGA_NON_TROVATA'); this.n5VeicoliTrovati = []; }
    } catch (error: any) {
      this.n5ErroreVeicolo = this.dettaglioErroreVeicolo(error, 'RICERCA_VEICOLO_NON_DISPONIBILE');
    } finally { this.n5RicercaInCorso = false; }
  }

  selezionaPropostaVeicoloN5(): void {
    if (this.n5EsitoProposta?.id) this.selezionaVeicoloN5(this.n5EsitoProposta);
  }

  selezionaVeicoloN5(vehicle: VeicoloImportazioneView): void {
    if (!vehicle.id) return;
    this.n5VeicoloSelezionato = vehicle; this.n5VeicoloId = String(vehicle.id);
    this.n5ErroreVeicolo = ''; this.bozzaFatturaDirty = true;
  }

  private dettaglioErroreVeicolo(error: any, fallbackCode: string): string {
    const body = error?.error;
    const message = body?.message || body?.messaggio || body?.detail || body?.reason || body?.error_description || error?.message;
    const code = body?.codiceErrore || body?.code || fallbackCode;
    const row = body?.riga ? ' · Riga ' + body.riga : '';
    return String(code) + ' — ' + String(message || 'Errore nella verifica del veicolo.') + row;
  }

  private async caricaBozzaFattura(id: number): Promise<void> {
    this.bozzaFatturaLoading = true;
    try {
      const draft = await firstValueFrom(this.http.get<ImportazioneBozzaFatturaView>(
        this.baseUrl + '/importazioni/' + id + '/bozza-fattura'));
      if (this.importazioneIdAttiva !== id) return;
      this.bozzaFatturaVersione = draft.versione || 0;
      if (draft.documento) this.nuovoDocumento = { ...this.formDocumentoVuoto(), ...draft.documento };
      if (draft.direzione) this.direzioneDocumento = draft.direzione as DirezioneImportazione;
      if (draft.originiCampo) this.originiCampo = { ...this.originiCampo, ...draft.originiCampo };
      this.bozzaFatturaDirty = false;
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile recuperare la bozza della fattura.';
    } finally { this.bozzaFatturaLoading = false; }
  }

  aggiornaOrigineCampo(campo: string, origine = 'MANUALE'): void {
    this.originiCampo[campo] = origine;
    this.bozzaFatturaDirty = true;
  }

  async salvaBozzaFattura(): Promise<boolean> {
    if (!this.importazioneIdAttiva || this.bozzaFatturaSaving || this.bozzaFatturaLoading) return false;
    if (!this.bozzaFatturaDirty && this.bozzaFatturaVersione > 0) { this.salvaDecisioneIvaBozzaLocale(); return true; }
    this.bozzaFatturaSaving = true;
    this.errore = '';
    try {
      const response = await firstValueFrom(this.http.patch<ImportazioneBozzaFatturaView>(
        this.baseUrl + '/importazioni/' + this.importazioneIdAttiva + '/bozza-fattura', {
          versioneAttesa: this.bozzaFatturaVersione,
          documento: {
            ...this.nuovoDocumento,
            dataScadenza: this.nuovoDocumento.dataScadenza || null,
            anagraficaId: this.nuovoDocumento.anagraficaId || null,
            stato: 'REGISTRATO'
          },
          direzione: this.direzioneDocumento,
          originiCampo: this.originiCampo
        }));
      this.bozzaFatturaVersione = response.versione;
      this.bozzaFatturaDirty = false;
      this.salvaDecisioneIvaBozzaLocale();
      this.mostraSuccesso('Bozza fattura salvata.');
      return true;
    } catch (error: any) {
      this.errore = error?.status === 409
        ? 'La bozza è stata modificata da un’altra sessione. Ricarica la versione corrente prima di riprovare.'
        : messaggioErroreBackend(error) || 'Salvataggio bozza non riuscito. Verifica la connessione e riprova.';
      return false;
    } finally { this.bozzaFatturaSaving = false; }
  }

  aggiornaControparteDaDirezione(): void {
    this.aggiornaOrigineCampo('direzione');
    if (!this.anteprimaImportazione) return;
    const tipoXml = this.anteprimaImportazione.campiDocumento?.['tipoDocumento'];
    if (this.nuovoDocumento.tipo === 'ALTRO' && tipoXml !== 'TD04' && tipoXml !== 'TD05'
      && (this.direzioneDocumento === 'ACQUISTO' || this.direzioneDocumento === 'VENDITA')) {
      this.nuovoDocumento.tipo = this.direzioneDocumento === 'VENDITA' ? 'FATTURA_VENDITA' : 'FATTURA_ACQUISTO';
    }
    const soggetto = soggettoPerDirezione(this.anteprimaImportazione, this.direzioneDocumento);
    if (!soggetto) {
      this.nuovoDocumento.anagraficaId = null;
      this.aggiornaOrigineCampo('anagraficaId', 'NON_DOCUMENTATO');
      return;
    }
    const partitaIva = soggetto?.['partitaIva'];
    const codiceFiscale = soggetto?.['codiceFiscale'];
    const controparte = this.anagrafiche.find(a =>
      (partitaIva && a.partitaIva?.replace(/\D/g, '') === partitaIva.replace(/\D/g, '')) ||
      (codiceFiscale && a.codiceFiscale?.toUpperCase() === codiceFiscale.toUpperCase())
    );
    this.nuovoDocumento.anagraficaId = controparte?.id ?? null;
    this.aggiornaOrigineCampo('anagraficaId', controparte ? 'INVENTARIO' : 'NON_DOCUMENTATO');
  }

  get avanzamentoRevisioneCoda(): { completate: number; totali: number; daVerificare: number } {
    const totali = this.codaImportazioni.length;
    const completate = this.codaImportazioni.filter(item => item.stato === 'COMPLETATO' || item.stato === 'IGNORATO').length;
    return { completate, totali, daVerificare: this.codaImportazioni.filter(item => item.stato === 'PRONTO').length };
  }

  async passaAllaProssimaImportazione(): Promise<void> {
    if (this.indiceImportazioneAttiva >= 0) {
      const corrente = this.codaImportazioni[this.indiceImportazioneAttiva];
      if (corrente?.stato === 'PRONTO') {
        if (corrente.id) {
          try {
            await firstValueFrom(this.http.post(`${this.baseUrl}/importazioni/${corrente.id}/ignora`, {}));
          } catch (error: any) {
            this.errore = messaggioErroreBackend(error)
              || 'Non è stato possibile aggiornare lo stato della revisione. La coda non è stata modificata in UI.';
            return;
          }
        }
        corrente.stato = 'IGNORATO';
      }
    }
    const prossimo = this.codaImportazioni.findIndex((item, index) => index > this.indiceImportazioneAttiva && item.stato === 'PRONTO');
    const primoDisponibile = prossimo >= 0 ? prossimo : this.codaImportazioni.findIndex(item => item.stato === 'PRONTO');
    if (primoDisponibile >= 0) this.attivaImportazione(primoDisponibile);
    else {
      this.importazioneIdAttiva = null;
      this.nomeFileImportazione = '';
      this.anteprimaImportazione = null;
      this.indiceImportazioneAttiva = -1;
      this.mostraSuccesso('Revisione della coda completata.');
    }
  }

  private dataIso(value?: string): string {
    if (!value) return '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
    return '';
  }


  async scaricaPdfVerificaXml(): Promise<void> {
    if (!this.importazioneIdAttiva || this.anteprimaImportazione?.formato !== 'XML_FATTURAPA') return;
    this.pdfVerificaInCorso = true;
    this.errore = '';
    try {
      const blob = await firstValueFrom(this.http.post(
        `${this.baseUrl}/importazioni/${this.importazioneIdAttiva}/verifica-pdf`,
        {}, { responseType: 'blob' }
      ));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const nome = this.nomeFileImportazione.replace(/\.xml$/i, '') || 'fattura';
      link.href = url;
      link.download = `${nome}-verifica.pdf`;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      this.errore = 'Generazione del PDF di verifica non riuscita. Riprova.';
    } finally {
      this.pdfVerificaInCorso = false;
    }
  }

  get attoManualeAttivo(): boolean {
    const formato = this.anteprimaImportazione?.formato || '';
    return formato === 'ATTO_ACQUISTO_MANUALE' || formato === 'PDF_ATTO_ACQUISTO_MANUALE';
  }

  async onAttoManualeCreato(id: number): Promise<void> {
    await this.caricaCodaImportazioni();
    const index = this.codaImportazioni.findIndex(item => item.id === id);
    if (index >= 0) this.attivaImportazione(index);
  }

  async onAttoManualeCompletato(): Promise<void> {
    await this.caricaCodaImportazioni();
  }

  get direzioneIvaCondivisa(): 'ACQUISTO' | 'VENDITA' | 'DA_VERIFICARE' {
    return this.direzioneDocumento === 'ACQUISTO' || this.direzioneDocumento === 'VENDITA'
      ? this.direzioneDocumento : 'DA_VERIFICARE';
  }

  aggiornaClassificazioneIva(index: number, classificazione: string): void {
    this.decisioneIvaClassificazioni[index] = classificazione;
    if (classificazione !== 'SPESA_PARZIALE') this.decisioneIvaPercentuali[index] = null;
    this.bozzaFatturaDirty = true;
    this.salvaDecisioneIvaBozzaLocale();
  }

  async confermaImportazione(): Promise<void> {
    if (!this.anteprimaImportazione || !this.nuovoDocumento.dataDocumento || !this.importazioneIdAttiva) return;
    if (this.nuovoDocumento.tipo === 'FATTURA_ACQUISTO' || this.nuovoDocumento.tipo === 'FATTURA_VENDITA') {
      await this.confermaFatturaUnificata();
      return;
    }
    await this.confermaSoloDocumento();
  }

  get contieneRigheN5(): boolean {
    return !!this.anteprimaImportazione?.riepiloghiIva?.some(r => String(r['natura'] || '').toUpperCase() === 'N5');
  }

  percentualeDetraibilitaRiga(index: number): number | null {
    const classification = this.decisioneIvaClassificazioni[index];
    if (classification === 'SPESA_DETRAIBILE') return 100;
    if (classification === 'SPESA_INDETRAIBILE') return 0;
    return this.decisioneIvaPercentuali[index] ?? null;
  }

  importoDetraibileRiga(index: number): number | null {
    const value = this.percentualeDetraibilitaRiga(index);
    const imposta = parseImportoEstratto(this.anteprimaImportazione?.riepiloghiIva[index]?.['imposta']);
    return value === null || imposta === null ? null : Math.round(imposta * value) / 100;
  }

  importoIndetraibileRiga(index: number): number | null {
    const value = this.percentualeDetraibilitaRiga(index);
    const imposta = parseImportoEstratto(this.anteprimaImportazione?.riepiloghiIva[index]?.['imposta']);
    return value === null || imposta === null ? null : Math.round(imposta * (100 - value)) / 100;
  }

  async confermaFatturaUnificata(): Promise<void> {
    if (!this.anteprimaImportazione || !this.importazioneIdAttiva || this.salvataggio) return;
    const validazioneCondivisa = validaDecisioneIvaCondivisa(
      this.anteprimaImportazione.riepiloghiIva.map((r, i) => ({
        naturaXml: String(r['natura'] || ''), classificazione: this.decisioneIvaClassificazioni[i],
        percentualeDetraibilita: this.decisioneIvaPercentuali[i]
      })), this.direzioneIvaCondivisa, this.decisioneIvaMotivo
    );
    if (validazioneCondivisa) { this.errore = validazioneCondivisa; return; }
    if (!['ACQUISTO', 'VENDITA'].includes(this.direzioneDocumento)) {
      this.errore = 'Seleziona la direzione IVA prima della conferma.'; return;
    }
    if (!this.decisioneIvaMotivo.trim() && this.anteprimaImportazione.riepiloghiIva.some(r => String(r['natura'] || '').toUpperCase() !== 'N5')) {
      this.errore = 'Motiva la classificazione IVA manuale delle righe non-N5.'; return;
    }
    const richiedeN5 = this.anteprimaImportazione.riepiloghiIva.some(r => String(r['natura'] || '').toUpperCase() === 'N5');
    const classificazioneN5 = this.decisioneIvaClassificazioni.some(x => x.includes('MARGINE'));
    const tutteRigheN5 = this.anteprimaImportazione.riepiloghiIva.every(r => String(r['natura'] || '').toUpperCase() === 'N5');
    if (richiedeN5 && classificazioneN5 && !tutteRigheN5) {
      this.errore = 'Documento con riepiloghi misti N5/non-N5: la prevalidazione N5 non può essere applicata all’intero documento. Lascia l’IVA da verificare.'; return;
    }
    if (richiedeN5 && classificazioneN5 && this.n5VeicoloId.trim()) {
      try {
        const verified = await firstValueFrom(this.http.get<VeicoloImportazioneView>(
          this.baseUrl + '/importazioni/' + this.importazioneIdAttiva + '/veicoli/' + this.n5VeicoloId + '/verifica',
          { params: { riga: '1' } }));
        if (verified.codiceErrore) { this.n5ErroreVeicolo = this.dettaglioErroreVeicolo({ error: verified }, verified.codiceErrore); this.errore = this.n5ErroreVeicolo; return; }
      } catch (error: any) {
        this.n5ErroreVeicolo = this.dettaglioErroreVeicolo(error, 'VEICOLO_INCOERENTE'); this.errore = this.n5ErroreVeicolo; return;
      }
    }
    if (richiedeN5 && classificazioneN5 && (!this.n5VeicoloId.trim() || !this.n5Motivo.trim() ||
        !this.n5RiferimentoProva.trim() || !this.n5ProvenienzaVerificata ||
        !this.n5MancataDetrazioneDocumentata || !this.n5AliquotaMargine)) {
      this.errore = 'Per N5 servono veicolo, aliquota, provenienza, mancata detrazione, identità, riferimento prova e attestazione.'; return;
    }
    if (this.decisioneIvaClassificazioni.length !== this.anteprimaImportazione.riepiloghiIva.length ||
        this.decisioneIvaClassificazioni.some(x => !x || x === 'DA_VERIFICARE')) {
      this.errore = 'Classifica ogni riepilogo IVA prima della conferma unificata.'; return;
    }
    const percentualiNonValide = this.decisioneIvaClassificazioni.some((classification, index) =>
      this.direzioneDocumento === 'ACQUISTO' && classification === 'SPESA_PARZIALE' &&
      (this.decisioneIvaPercentuali[index] === null || !Number.isFinite(this.decisioneIvaPercentuali[index]) ||
        this.decisioneIvaPercentuali[index]! < 0 || this.decisioneIvaPercentuali[index]! > 100));
    if (percentualiNonValide) {
      this.errore = 'Indica per ogni spesa parzialmente detraibile una percentuale compresa tra 0 e 100.';
      return;
    }
    if (!(await this.salvaBozzaFattura())) return;
    this.salvataggio = true; this.errore = '';
    const id = this.importazioneIdAttiva;
    try {
      const righe = this.anteprimaImportazione.riepiloghiIva.map((r: any, i: number) => {
        const classificazione = this.decisioneIvaClassificazioni[i];
        const margine = classificazione.includes('MARGINE');
        const imponibile = parseImportoEstratto(r['imponibile']) ?? 0;
        const imposta = parseImportoEstratto(r['imposta']) ?? 0;
        const aliquota = parseImportoEstratto(r['aliquotaIva']);
        return {
          numeroRiga: i + 1,
          trattamento: margine ? 'REGIME_MARGINE' : (classificazione === 'REVERSE_CHARGE' ? 'REVERSE_CHARGE' : ['ESENTE','NON_IMPONIBILE','FUORI_CAMPO'].includes(classificazione) ? classificazione : 'ORDINARIO'),
          imponibileConfermato: imponibile, impostaConfermata: imposta,
          percentualeDetraibilita: this.direzioneDocumento === 'ACQUISTO' && !margine && ['SPESA_DETRAIBILE','SPESA_INDETRAIBILE','SPESA_PARZIALE'].includes(classificazione)
            ? (classificazione === 'SPESA_DETRAIBILE' ? 100 : classificazione === 'SPESA_INDETRAIBILE' ? 0 : this.decisioneIvaPercentuali[i]) : null,
          aliquotaConfermata: aliquota, classificazione, ammessaAlMargine: margine && !!this.n5VeicoloId,
          tipoSpesa: this.direzioneDocumento === 'ACQUISTO' ? 'ACCESSORIA_ACQUISTO' : null,
          veicoloId: margine ? this.n5VeicoloId : null,
          aliquotaMargine: margine ? this.n5AliquotaMargine : aliquota,
          documentoOrigineId: null
        };
      });
      await firstValueFrom(this.http.post(this.baseUrl + '/importazioni/' + id + '/conferma-unificata', {
        versioneAttesa: this.bozzaFatturaVersione,
        decisioneIva: {
          direzione: this.direzioneDocumento, motivo: this.decisioneIvaMotivo || null, righe,
          dataRicezione: this.dataRicezione || null,
          dataCompetenzaDetrazione: this.dataCompetenzaDetrazione || null
        },
        prevalidazioneN5: richiedeN5 && classificazioneN5 ? {
          veicoloId: this.n5VeicoloId, aliquotaMargine: this.n5AliquotaMargine, motivo: this.n5Motivo,
          tipologiaCedente: this.n5TipologiaCedente, provenienzaVerificata: this.n5ProvenienzaVerificata,
          mancataDetrazioneDocumentata: this.n5MancataDetrazioneDocumentata, riferimentoProva: this.n5RiferimentoProva
        } : null
      }));
      await this.completaImportazioneConfermata(true);
      this.mostraSuccesso('Fattura e decisione IVA confermate insieme. Nessuna registrazione contabile automatica.');
    } catch (error: any) {
      this.errore = messaggioErroreBackend(error) || 'Conferma unificata non riuscita: documento e IVA non sono stati confermati.';
    } finally { this.salvataggio = false; }
  }

  async confermaSoloDocumento(): Promise<void> {
    if (!this.importazioneIdAttiva || this.salvataggio || !(await this.salvaBozzaFattura())) return;
    this.salvataggio = true; this.errore = '';
    try {
      const importazioneId = this.importazioneIdAttiva;
      const documento = await firstValueFrom(this.http.post<Documento>(
        this.baseUrl + '/importazioni/' + importazioneId + '/conferma-fattura',
        { versioneAttesa: this.bozzaFatturaVersione }));
      const bozzaIva = this.decisioneIvaBozza.carica<any>('importazione:' + importazioneId);
      if (documento?.id && bozzaIva) {
        this.decisioneIvaBozza.salva('documento:' + documento.id, { ...bozzaIva, documentoId: documento.id });
      }
      this.decisioneIvaBozza.elimina('importazione:' + importazioneId);
      await this.completaImportazioneConfermata();
      this.mostraSuccesso('Solo documento confermato. IVA lasciata da verificare.');
    } catch (error: any) {
      this.errore = messaggioErroreBackend(error) || 'Conferma del solo documento non riuscita.';
    } finally { this.salvataggio = false; }
  }

  private async completaImportazioneConfermata(confermaIva = false): Promise<void> {
    const importazioneConfermata = this.importazioneIdAttiva;
    if (confermaIva && importazioneConfermata) this.decisioneIvaBozza.elimina('importazione:' + importazioneConfermata);
    this.periodoFiscale.notificaModificaDati();
    const corrente = this.codaImportazioni[this.indiceImportazioneAttiva];
    if (corrente) corrente.stato = 'COMPLETATO';
    this.nuovoDocumento = this.formDocumentoVuoto();
    await this.caricaTutto();
    this.bozzaFatturaVersione = 0; this.bozzaFatturaDirty = false;
    const prossimo = this.codaImportazioni.findIndex((item, index) => index > this.indiceImportazioneAttiva && item.stato === 'PRONTO');
    const primoDisponibile = prossimo >= 0 ? prossimo : this.codaImportazioni.findIndex(item => item.stato === 'PRONTO');
    if (primoDisponibile >= 0) this.attivaImportazione(primoDisponibile);
    else {
      this.importazioneIdAttiva = null; this.nomeFileImportazione = '';
      this.anteprimaImportazione = null; this.indiceImportazioneAttiva = -1;
    }
  }

  async azzeraImportazione(): Promise<void> {
    const daIgnorare = this.codaImportazioni.filter(item => item.stato === 'PRONTO' && item.id);
    const fallimenti: string[] = [];
    for (const elemento of daIgnorare) {
      try {
        await firstValueFrom(this.http.post(`${this.baseUrl}/importazioni/${elemento.id}/ignora`, {}));
        elemento.stato = 'IGNORATO';
      } catch (error: any) {
        fallimenti.push(messaggioErroreBackend(error) || `Importazione ${elemento.id}: aggiornamento stato non riuscito.`);
      }
    }
    if (fallimenti.length) {
      this.errore = fallimenti.join(' ');
      return;
    }
    this.importazioneIdAttiva = null;
    this.nomeFileImportazione = '';
    this.anteprimaImportazione = null;
    this.indiceImportazioneAttiva = -1;
    this.direzioneDocumento = 'DA_VERIFICARE';
    this.nuovoDocumento = this.formDocumentoVuoto();
  }

  async salvaAnagrafica(): Promise<void> {
    if (!this.nuovaAnagrafica.denominazione.trim()) return;
    this.salvataggio = true;
    this.errore = '';
    try {
      if (this.anagraficaInModifica === null) {
        await firstValueFrom(this.http.post<Anagrafica>(`${this.baseUrl}/anagrafiche`, this.nuovaAnagrafica));
      } else {
        await firstValueFrom(this.http.put<Anagrafica>(`${this.baseUrl}/anagrafiche/${this.anagraficaInModifica}`, this.nuovaAnagrafica));
      }
      this.annullaModificaAnagrafica();
      await this.caricaTutto();
      this.mostraSuccesso('Anagrafica salvata.');
    } catch {
      this.errore = 'Salvataggio anagrafica non riuscito.';
    } finally {
      this.salvataggio = false;
    }
  }

  private async creaBozzaIvaManuale(documento: Documento): Promise<void> {
    if (documento.tipo !== 'FATTURA_ACQUISTO' && documento.tipo !== 'FATTURA_VENDITA') return;
    const imponibile = Number(documento.imponibile), imposta = Number(documento.imposta), totale = Number(documento.totale);
    if (![imponibile, imposta, totale].every(Number.isFinite) || imponibile <= 0 || imposta < 0)
      throw new Error('Per la revisione IVA inserisci imponibile, imposta e totale validi.');
    if (Math.abs(imponibile + imposta - totale) > 0.02)
      throw new Error('Imponibile, imposta e totale non quadrano: correggi gli importi prima di salvare.');
    if (!this.nuovoDocumentoManuale.anagraficaId)
      throw new Error('Seleziona la controparte della fattura prima di creare la bozza IVA.');
    const aliquota = Math.round((imposta / imponibile) * 100 * 10000) / 10000;
    if (!Number.isFinite(aliquota) || aliquota < 0 || aliquota > 100)
      throw new Error('L’aliquota calcolata non è valida. Verifica imponibile e imposta.');
    const direzione = documento.tipo === 'FATTURA_VENDITA' ? 'VENDITA' : 'ACQUISTO';
    await firstValueFrom(this.http.post<RegistrazioneIva>(
      `${environment.apiUrl}/iva/documenti/${documento.id}/registrazione/bozza-manuale`,
      { dataRegistrazione: documento.dataDocumento, direzione, tipoDocumentoXml: 'TD01',
        motivo: 'Bozza da inserimento manuale; verificare aliquota e detraibilità prima della conferma.',
        righe: [{ numeroRiga: 1, aliquotaIva: aliquota, natura: null, imponibile, imposta,
          esigibilitaIva: null, riferimentoNormativo: null, trattamento: 'DA_VERIFICARE',
          percentualeDetraibilita: null }] }
    ));
  }

  async salvaDocumento(): Promise<void> {
    if (!this.nuovoDocumentoManuale.dataDocumento) return;
    this.salvataggio = true;
    this.errore = '';
    try {
      const payload = { ...this.nuovoDocumentoManuale, dataScadenza: this.nuovoDocumentoManuale.dataScadenza || null, anagraficaId: this.nuovoDocumentoManuale.anagraficaId || null };
      const creato = await firstValueFrom(this.http.post<Documento>(`${this.baseUrl}/documenti`, payload));
      await this.creaBozzaIvaManuale(creato);
      this.periodoFiscale.notificaModificaDati();
      this.nuovoDocumentoManuale = this.formDocumentoVuoto();
      await this.caricaTutto();
      this.mostraSuccesso('Documento registrato. Puoi aggiungere il PDF o l’XML dalla riga del documento.');
    } catch (error: any) {
      this.errore = messaggioErroreBackend(error) || error?.message || 'Salvataggio documento non riuscito.';
    } finally {
      this.salvataggio = false;
    }
  }

  modificaAnagrafica(a: Anagrafica): void {
    this.anagraficaInModifica = a.id;
    this.nuovaAnagrafica = { denominazione: a.denominazione, ruolo: a.ruolo,
      partitaIva: a.partitaIva || '', codiceFiscale: a.codiceFiscale || '', email: a.email || '',
      telefono: a.telefono || '', pec: a.pec || '', codiceSdi: a.codiceSdi || '',
      indirizzo: a.indirizzo || '', comune: a.comune || '', cap: a.cap || '',
      provincia: a.provincia || '', note: a.note || '' };
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  annullaModificaAnagrafica(): void {
    this.anagraficaInModifica = null;
    this.nuovaAnagrafica = this.formAnagraficaVuoto();
  }

  async toggleAllegati(documentoId: number): Promise<void> {
    if (this.documentoSelezionato === documentoId) {
      this.documentoSelezionato = null;
      return;
    }
    this.documentoSelezionato = documentoId;
    await this.caricaAllegati(documentoId);
  }

  async caricaAllegati(documentoId: number): Promise<void> {
    try {
      const items = await firstValueFrom(this.http.get<Allegato[]>(`${this.baseUrl}/documenti/${documentoId}/allegati`));
      this.allegati.set(documentoId, items);
    } catch {
      this.allegati.set(documentoId, []);
    }
  }

  async caricaFile(documentoId: number, event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) return;
    const data = new FormData();
    data.append('file', file);
    this.errore = '';
    try {
      await firstValueFrom(this.http.post<Allegato>(`${this.baseUrl}/documenti/${documentoId}/allegati`, data));
      await this.caricaAllegati(documentoId);
      this.mostraSuccesso('Allegato caricato nello spazio privato.');
    } catch {
      this.errore = 'Caricamento non riuscito. Sono ammessi PDF e XML fino a 15 MB.';
    } finally {
      (event.target as HTMLInputElement).value = '';
    }
  }

  async scaricaAllegato(allegato: Allegato): Promise<void> {
    try {
      let urlFirmato: string | null = null;
      try {
        const risposta = await firstValueFrom(this.http.get<DownloadUrlAllegato>(
          `${this.baseUrl}/allegati/${allegato.id}/download-url`
        ));
        urlFirmato = risposta.url;
      } catch (error) {
        // Gli allegati Supabase legacy usano il download autenticato; 404 copre backend precedenti.
        if (!(error instanceof HttpErrorResponse) || ![404, 409].includes(error.status)) {
          throw error;
        }
      }

      if (urlFirmato) {
        const link = document.createElement('a');
        link.href = urlFirmato;
        link.download = allegato.nomeOriginale;
        link.rel = 'noopener';
        link.click();
        return;
      }

      const blob = await firstValueFrom(this.http.get(
        `${this.baseUrl}/allegati/${allegato.id}/download`, { responseType: 'blob' }
      ));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = allegato.nomeOriginale;
      link.click();
      URL.revokeObjectURL(url);
    } catch {
      this.errore = 'Download dell’allegato non riuscito.';
    }
  }

  selezionaSezione(sezione: 'documenti' | 'anagrafiche'): void {
    this.sezione = sezione;
    this.errore = '';
    this.successo = '';
  }

  nomeRuoloAnagrafica(ruolo: Ruolo): string {
    if (ruolo === 'CLIENTE') return 'Cliente';
    if (ruolo === 'FORNITORE') return 'Fornitore';
    if (ruolo === 'ENTRAMBI') return 'Cliente e fornitore';
    return 'Altro';
  }

  nomeTipo(tipo: TipoDocumento): string {
    return ({
      FATTURA_ACQUISTO: 'Fattura acquisto', FATTURA_VENDITA: 'Fattura vendita',
      NOTA_CREDITO: 'Nota di credito', NOTA_DEBITO: 'Nota di debito',
      ATTO_ACQUISTO: 'Atto di acquisto', ATTO_VENDITA: 'Atto di vendita',
      RICEVUTA: 'Ricevuta', SPESE: 'Documento spese', ALTRO: 'Altro'
    } as Record<TipoDocumento, string>)[tipo];
  }

  formattaEuro(value?: number | null): string {
    return value == null ? '—' : new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
  }

  private mostraSuccesso(messaggio: string): void {
    this.successo = messaggio;
    window.setTimeout(() => this.successo = '', 4500);
  }
}
