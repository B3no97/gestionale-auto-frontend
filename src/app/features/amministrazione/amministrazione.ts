import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { dataIso, nomeSoggetto, numeroImporto, primaScadenza, soggettoControparte, trovaAnagrafica } from './importazione';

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
}

interface ImportazionePreview {
  formato: string;
  metodoEstrazione: string;
  tipoSuggerito: TipoDocumento;
  campiDocumento: Record<string, string>;
  cedentePrestatore: Record<string, string>;
  cessionarioCommittente: Record<string, string>;
  righe: Record<string, string>[];
  riepiloghiIva: Record<string, string>[];
  pagamenti: Record<string, string>[];
  veicolo: Record<string, string>;
  testoEstratto?: string;
  avvisi: string[];
}

interface Allegato {
  id: number;
  nomeOriginale: string;
  tipoContenuto: string;
  dimensioneBytes: number;
  sha256: string;
  caricatoIl: string;
}

@Component({
  selector: 'app-amministrazione',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './amministrazione.html',
  styleUrl: './amministrazione.scss'
})
export class AmministrazioneComponent implements OnInit {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/amministrazione`;

  sezione: 'documenti' | 'anagrafiche' = 'documenti';
  anagrafiche: Anagrafica[] = [];
  documenti: Documento[] = [];
  allegati = new Map<number, Allegato[]>();
  caricamento = false;
  salvataggio = false;
  errore = '';
  successo = '';
  documentoSelezionato: number | null = null;
  fileImportazione: File | null = null;
  anteprimaImportazione: ImportazionePreview | null = null;
  analisiInCorso = false;
  pdfVerificaInCorso = false;

  anagraficaInModifica: number | null = null;
  nuovaAnagrafica = this.formAnagraficaVuoto();
  nuovoDocumento = this.formDocumentoVuoto();
  /** dati del documento importato: separati dall'inserimento manuale */
  documentoImportato = this.formDocumentoVuoto();
  readonly nomeSoggetto = nomeSoggetto;

  async ngOnInit(): Promise<void> {
    await this.caricaTutto();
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
    } catch {
      this.errore = 'Non è stato possibile caricare i dati amministrativi. Riprova.';
    } finally {
      this.caricamento = false;
    }
  }

  async analizzaFileImportazione(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0] ?? null;
    this.fileImportazione = file;
    this.anteprimaImportazione = null;
    this.errore = '';
    if (!file) return;
    const estensione = file.name.toLowerCase();
    if (!estensione.endsWith('.xml') && !estensione.endsWith('.pdf')) {
      this.errore = 'Seleziona un file XML FatturaPA o un PDF.';
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      this.errore = 'Il file non può superare 15 MB.';
      return;
    }
    const form = new FormData();
    form.append('file', file);
    this.analisiInCorso = true;
    try {
      const preview = await firstValueFrom(this.http.post<ImportazionePreview>(`${this.baseUrl}/importazioni/anteprima`, form));
      this.anteprimaImportazione = preview;
      const fields = preview.campiDocumento || {};
      const xml = preview.formato === 'XML_FATTURAPA';
      this.documentoImportato = {
        ...this.formDocumentoVuoto(),
        tipo: preview.tipoSuggerito,
        numeroDocumento: fields['numero'] || '',
        dataDocumento: dataIso(fields['data']),
        dataScadenza: primaScadenza(preview.pagamenti),
        // somme dei riepiloghi IVA calcolate dal backend
        imponibile: numeroImporto(fields['imponibile'], xml),
        imposta: numeroImporto(fields['imposta'], xml),
        totale: numeroImporto(fields['totale'] ?? fields['prezzo'], xml),
        valuta: fields['divisa'] || 'EUR',
        descrizione: fields['causale'] || (preview.formato === 'PDF_ATTO_PRIVATO' ? 'Atto di acquisto da privato' : '')
      };
      this.associaControparte();
    } catch (error: any) {
      this.errore = error?.error?.message || 'Analisi del documento non riuscita. Verifica il file e riprova.';
    } finally {
      this.analisiInCorso = false;
      (event.target as HTMLInputElement).value = '';
    }
  }

  /** Da richiamare anche quando cambia la tipologia (acquisto / vendita). */
  associaControparte(): void {
    const p = this.anteprimaImportazione;
    if (!p) return;
    const soggetto = soggettoControparte(this.documentoImportato.tipo, p.cedentePrestatore, p.cessionarioCommittente);
    this.documentoImportato.anagraficaId = trovaAnagrafica(this.anagrafiche, soggetto ?? {})?.id ?? null;
  }

  async scaricaPdfVerificaXml(): Promise<void> {
    if (!this.fileImportazione || !this.anteprimaImportazione || this.anteprimaImportazione.formato !== 'XML_FATTURAPA') return;
    this.pdfVerificaInCorso = true;
    this.errore = '';
    const data = new FormData();
    data.append('file', this.fileImportazione);
    try {
      const blob = await firstValueFrom(this.http.post(
        `${this.baseUrl}/importazioni/verifica-pdf`, data, { responseType: 'blob' }
      ));
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const nome = this.fileImportazione.name.replace(/\.xml$/i, '') || 'fattura';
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

  async confermaImportazione(): Promise<void> {
    if (!this.fileImportazione || !this.anteprimaImportazione || !this.documentoImportato.dataDocumento) return;
    this.salvataggio = true;
    this.errore = '';
    const form = new FormData();
    form.append('file', this.fileImportazione);
    const documento = {
      ...this.documentoImportato,
      dataScadenza: this.documentoImportato.dataScadenza || null,
      anagraficaId: this.documentoImportato.anagraficaId || null
    };
    const snapshot = {
      ...this.anteprimaImportazione,
      verificatoDallUtenteIl: new Date().toISOString()
    };
    form.append('dati', new Blob([JSON.stringify({ documento, datiEstratti: JSON.stringify(snapshot) })], { type: 'application/json' }));
    try {
      await firstValueFrom(this.http.post<Documento>(`${this.baseUrl}/importazioni/conferma`, form));
      this.azzeraImportazione();
      await this.caricaTutto();
      this.mostraSuccesso('Documento importato e file originale archiviato nello spazio privato.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Registrazione dell’importazione non riuscita.';
    } finally {
      this.salvataggio = false;
    }
  }

  azzeraImportazione(): void {
    this.fileImportazione = null;
    this.anteprimaImportazione = null;
    this.documentoImportato = this.formDocumentoVuoto();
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

  async salvaDocumento(): Promise<void> {
    if (!this.nuovoDocumento.dataDocumento) return;
    this.salvataggio = true;
    this.errore = '';
    try {
      const payload = { ...this.nuovoDocumento, dataScadenza: this.nuovoDocumento.dataScadenza || null, anagraficaId: this.nuovoDocumento.anagraficaId || null };
      await firstValueFrom(this.http.post<Documento>(`${this.baseUrl}/documenti`, payload));
      this.nuovoDocumento = this.formDocumentoVuoto();
      await this.caricaTutto();
      this.mostraSuccesso('Documento registrato. Puoi aggiungere il PDF o l’XML dalla riga del documento.');
    } catch {
      this.errore = 'Salvataggio documento non riuscito.';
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

  nomeTipo(tipo: TipoDocumento): string {
    return ({
      FATTURA_ACQUISTO: 'Fattura acquisto', FATTURA_VENDITA: 'Fattura vendita',
      NOTA_CREDITO: 'Nota di credito', NOTA_DEBITO: 'Nota di debito',
      ATTO_ACQUISTO: 'Atto di acquisto', ATTO_VENDITA: 'Atto di vendita',
      RICEVUTA: 'Ricevuta', SPESE: 'Documento spese', ALTRO: 'Altro'
    } as Record<TipoDocumento, string>)[tipo];
  }

  formattaEuro(value?: number): string {
    return value == null ? '—' : new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
  }

  private mostraSuccesso(messaggio: string): void {
    this.successo = messaggio;
    window.setTimeout(() => this.successo = '', 4500);
  }
}
