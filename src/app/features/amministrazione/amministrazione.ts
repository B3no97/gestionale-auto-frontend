import { CommonModule } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Component, OnInit, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';
import { parseImportoEstratto, soggettoPerDirezione, sommaImportiEstratti } from './importazione-sicurezza';
import type { DirezioneImportazione } from './importazione-sicurezza';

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

type StatoAutomazione = 'IN_ATTESA' | 'BOZZA_GENERATA' | 'CONTABILIZZATA' | 'DA_VERIFICARE';

interface AutomazioneContabile {
  stato: StatoAutomazione;
  motivazione?: string | null;
  primaNotaId?: number | null;
  causaleId?: number | null;
  codiceCausale?: string | null;
  autocontabilizzazioneRichiesta: boolean;
  autocontabilizzata: boolean;
  retryConsentito: boolean;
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

interface ElementoCodaImportazione {
  file: File | null;
  nomeFile: string;
  stato: 'ANALISI' | 'PRONTO' | 'ERRORE' | 'COMPLETATO' | 'IGNORATO';
  preview?: ImportazionePreview;
  errore?: string;
}

interface ImportazioneZipElemento {
  nomeFile: string;
  preview: ImportazionePreview | null;
  errore: string | null;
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
  stato: 'DA_VERIFICARE' | 'VALIDATA' | 'CONTABILIZZATA' | 'STORNATA';
  righe: RigaRegistrazioneIva[];
  avvisi?: string | null;
}

interface EventoRegistrazioneIva {
  id: number;
  tipo: 'CREAZIONE_BOZZA' | 'MODIFICA_DATI' | 'VALIDAZIONE' | 'RIAPERTURA';
  utente: string;
  motivo?: string | null;
  datiPrecedenti?: string | null;
  datiSuccessivi?: string | null;
  creatoIl: string;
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
  automazioniContabili = new Map<number, AutomazioneContabile>();
  documentoAutomazioneInCorso: number | null = null;
  registrazioniIva = new Map<number, RegistrazioneIva>();
  documentoIvaInCorso: number | null = null;
  registrazioneInModifica: RegistrazioneIva | null = null;
  motivoModificaIva = '';
  motivoAzioneIva = '';
  eventiIva = new Map<number, EventoRegistrazioneIva[]>();
  storicoIvaAperto: number | null = null;
  allegati = new Map<number, Allegato[]>();
  caricamento = false;
  salvataggio = false;
  errore = '';
  successo = '';
  documentoSelezionato: number | null = null;
  fileImportazione: File | null = null;
  nomeFileImportazione = '';
  anteprimaImportazione: ImportazionePreview | null = null;
  codaImportazioni: ElementoCodaImportazione[] = [];
  indiceImportazioneAttiva = -1;
  analisiInCorso = false;
  pdfVerificaInCorso = false;
  direzioneDocumento: DirezioneImportazione = 'DA_VERIFICARE';

  anagraficaInModifica: number | null = null;
  nuovaAnagrafica = this.formAnagraficaVuoto();
  nuovoDocumento = this.formDocumentoVuoto();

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
      await Promise.all([this.caricaRegistrazioniIva(), this.caricaStatiAutomazione()]);
    } catch {
      this.errore = 'Non è stato possibile caricare i dati amministrativi. Riprova.';
    } finally {
      this.caricamento = false;
    }
  }

  private async caricaStatiAutomazione(): Promise<void> {
    const entries = await Promise.all(this.documenti.map(async documento => {
      try {
        const stato = await firstValueFrom(this.http.get<AutomazioneContabile>(
          this.baseUrl + '/documenti/' + documento.id + '/automazione-contabile'
        ));
        return [documento.id, stato] as const;
      } catch {
        return [documento.id, { stato: 'IN_ATTESA', motivazione: null, primaNotaId: null,
          causaleId: null, codiceCausale: null, autocontabilizzazioneRichiesta: false,
          autocontabilizzata: false, retryConsentito: false } as AutomazioneContabile] as const;
      }
    }));
    this.automazioniContabili = new Map(entries);
  }

  nomeStatoAutomazione(stato: StatoAutomazione): string {
    switch (stato) {
      case 'IN_ATTESA': return 'In attesa';
      case 'BOZZA_GENERATA': return 'Bozza generata';
      case 'CONTABILIZZATA': return 'Contabilizzato';
      case 'DA_VERIFICARE': return 'Da verificare';
    }
  }

  async riprovaAutomazione(documento: Documento): Promise<void> {
    const stato = this.automazioniContabili.get(documento.id);
    if (!stato?.retryConsentito || stato.stato === 'CONTABILIZZATA' || this.documentoAutomazioneInCorso !== null) return;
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
    if (!window.confirm('Confermi di aver verificato la registrazione rispetto al documento originale?')) return;
    this.documentoIvaInCorso = registrazione.documentoId;
    this.errore = '';
    try {
      const aggiornata = await firstValueFrom(this.http.post<RegistrazioneIva>(
        `${environment.apiUrl}/iva/registrazioni/${registrazione.id}/valida`,
        { motivo: this.motivoAzioneIva || 'Validazione operatore' }
      ));
      this.registrazioniIva.set(aggiornata.documentoId, aggiornata);
      this.motivoAzioneIva = '';
      await this.caricaEventiIva(aggiornata.id);
      this.mostraSuccesso('Registrazione IVA validata. Non è ancora contabilizzata né inclusa nella liquidazione.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile validare la registrazione IVA.';
    } finally {
      this.documentoIvaInCorso = null;
    }
  }

  async riapriRegistrazioneIva(registrazione: RegistrazioneIva): Promise<void> {
    const motivo = window.prompt('Motivo della riapertura (facoltativo):', 'Correzione dati');
    if (motivo === null) return;
    this.documentoIvaInCorso = registrazione.documentoId;
    this.errore = '';
    try {
      const aggiornata = await firstValueFrom(this.http.post<RegistrazioneIva>(
        `${environment.apiUrl}/iva/registrazioni/${registrazione.id}/riapri`,
        { motivo }
      ));
      this.registrazioniIva.set(aggiornata.documentoId, aggiornata);
      await this.caricaEventiIva(aggiornata.id);
      this.mostraSuccesso('Registrazione riaperta per la revisione.');
    } catch (error: any) {
      this.errore = error?.error?.message || 'Non è stato possibile riaprire la registrazione.';
    } finally {
      this.documentoIvaInCorso = null;
    }
  }

  async caricaEventiIva(registrazioneId: number): Promise<void> {
    try {
      const eventi = await firstValueFrom(this.http.get<EventoRegistrazioneIva[]>(
        `${environment.apiUrl}/iva/registrazioni/${registrazioneId}/eventi`
      ));
      this.eventiIva.set(registrazioneId, eventi);
    } catch {
      this.errore = 'Storico modifiche IVA non disponibile.';
    }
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
      RIAPERTURA: 'Riapertura'
    } as Record<EventoRegistrazioneIva['tipo'], string>)[tipo];
  }

  nomeStatoRegistrazioneIva(stato: RegistrazioneIva['stato']): string {
    return ({
      DA_VERIFICARE: 'Da verificare',
      VALIDATA: 'Validata',
      CONTABILIZZATA: 'Contabilizzata',
      STORNATA: 'Stornata'
    } as Record<RegistrazioneIva['stato'], string>)[stato];
  }

  async analizzaFileImportazione(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const files = Array.from(input.files ?? []);
    this.azzeraImportazione();
    this.errore = '';
    input.value = '';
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
    try {
      // ZIP e file singoli vengono elaborati in sequenza per non saturare il server.
      for (const file of files) {
        const nome = file.name.toLowerCase();
        if (nome.endsWith('.zip')) {
          if (file.size > 20 * 1024 * 1024) {
            this.codaImportazioni.push({
              file: null, nomeFile: file.name, stato: 'ERRORE',
              errore: 'L’archivio ZIP supera il limite di 20 MB.'
            });
            continue;
          }
          const form = new FormData();
          form.append('file', file);
          try {
            const elementi = await firstValueFrom(this.http.post<ImportazioneZipElemento[]>(
              `${this.baseUrl}/importazioni/anteprima-zip`, form
            ));
            for (const elemento of elementi) {
              this.codaImportazioni.push({
                file: null,
                nomeFile: `${file.name} / ${elemento.nomeFile}`,
                stato: elemento.preview ? 'PRONTO' : 'ERRORE',
                preview: elemento.preview || undefined,
                errore: elemento.errore || undefined
              });
            }
          } catch (error: any) {
            this.codaImportazioni.push({
              file: null, nomeFile: file.name, stato: 'ERRORE',
              errore: error?.error?.message || 'Impossibile leggere l’archivio ZIP.'
            });
          }
          continue;
        }

        if (!nome.endsWith('.xml') && !nome.endsWith('.pdf')) {
          this.codaImportazioni.push({ file, nomeFile: file.name, stato: 'ERRORE', errore: 'Formato non supportato: seleziona XML, PDF o ZIP.' });
          continue;
        }
        if (file.size > 15 * 1024 * 1024) {
          this.codaImportazioni.push({ file, nomeFile: file.name, stato: 'ERRORE', errore: 'Il file supera il limite di 15 MB.' });
          continue;
        }

        const elemento: ElementoCodaImportazione = { file, nomeFile: file.name, stato: 'ANALISI' };
        this.codaImportazioni.push(elemento);
        const form = new FormData();
        form.append('file', file);
        try {
          elemento.preview = await firstValueFrom(this.http.post<ImportazionePreview>(
            `${this.baseUrl}/importazioni/anteprima`, form
          ));
          elemento.stato = 'PRONTO';
        } catch (error: any) {
          elemento.stato = 'ERRORE';
          elemento.errore = error?.error?.message || 'Analisi non riuscita.';
        }
      }

      const primoPronto = this.codaImportazioni.findIndex(item => item.stato === 'PRONTO');
      if (primoPronto >= 0) this.attivaImportazione(primoPronto);
      else this.errore = 'Nessun documento è stato analizzato correttamente. Controlla gli errori nella coda.';
    } finally {
      this.analisiInCorso = false;
    }
  }

  private attivaImportazione(indice: number): void {
    const elemento = this.codaImportazioni[indice];
    if (!elemento || elemento.stato !== 'PRONTO' || !elemento.preview) return;
    this.indiceImportazioneAttiva = indice;
    this.fileImportazione = elemento.file;
    this.nomeFileImportazione = elemento.nomeFile;
    this.anteprimaImportazione = elemento.preview;
    const preview = elemento.preview;
    const fields = preview.campiDocumento || {};
    const imponibile = sommaImportiEstratti(preview.riepiloghiIva, 'imponibile');
    const imposta = sommaImportiEstratti(preview.riepiloghiIva, 'imposta');
    const totaleEstratto = parseImportoEstratto(fields['importoTotaleDocumento']);
    const prezzoAtto = preview.formato === 'PDF_ATTO_PRIVATO' ? parseImportoEstratto(fields['prezzo']) : null;
    const totale = totaleEstratto ?? prezzoAtto;
    const direzione = fields['direzioneSuggerita'];
    this.direzioneDocumento = preview.formato === 'PDF_ATTO_PRIVATO'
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
  }

  aggiornaControparteDaDirezione(): void {
    if (!this.anteprimaImportazione) return;
    const tipoXml = this.anteprimaImportazione.campiDocumento['tipoDocumento'];
    if (this.nuovoDocumento.tipo === 'ALTRO' && tipoXml !== 'TD04' && tipoXml !== 'TD05'
      && (this.direzioneDocumento === 'ACQUISTO' || this.direzioneDocumento === 'VENDITA')) {
      this.nuovoDocumento.tipo = this.direzioneDocumento === 'VENDITA' ? 'FATTURA_VENDITA' : 'FATTURA_ACQUISTO';
    }
    const soggetto = soggettoPerDirezione(this.anteprimaImportazione, this.direzioneDocumento);
    if (!soggetto) {
      this.nuovoDocumento.anagraficaId = null;
      return;
    }
    const partitaIva = soggetto?.['partitaIva'];
    const codiceFiscale = soggetto?.['codiceFiscale'];
    const controparte = this.anagrafiche.find(a =>
      (partitaIva && a.partitaIva?.replace(/\D/g, '') === partitaIva.replace(/\D/g, '')) ||
      (codiceFiscale && a.codiceFiscale?.toUpperCase() === codiceFiscale.toUpperCase())
    );
    this.nuovoDocumento.anagraficaId = controparte?.id ?? null;
  }

  passaAllaProssimaImportazione(): void {
    if (this.indiceImportazioneAttiva >= 0) {
      const corrente = this.codaImportazioni[this.indiceImportazioneAttiva];
      if (corrente?.stato === 'PRONTO') corrente.stato = 'IGNORATO';
    }
    const prossimo = this.codaImportazioni.findIndex((item, index) => index > this.indiceImportazioneAttiva && item.stato === 'PRONTO');
    const primoDisponibile = prossimo >= 0 ? prossimo : this.codaImportazioni.findIndex(item => item.stato === 'PRONTO');
    if (primoDisponibile >= 0) this.attivaImportazione(primoDisponibile);
    else {
      this.fileImportazione = null;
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
    if (!this.anteprimaImportazione || !this.nuovoDocumento.dataDocumento) return;
    if (this.anteprimaImportazione.formato !== 'XML_FATTURAPA' && !this.fileImportazione) return;
    this.salvataggio = true;
    this.errore = '';
    const documento = {
      ...this.nuovoDocumento,
      dataScadenza: this.nuovoDocumento.dataScadenza || null,
      anagraficaId: this.nuovoDocumento.anagraficaId || null
    };
    const snapshot = {
      ...this.anteprimaImportazione,
      direzioneConfermata: this.direzioneDocumento,
      verificatoDallUtenteIl: new Date().toISOString()
    };
    const payload = { documento, datiEstratti: JSON.stringify(snapshot) };
    const file = this.fileImportazione;
    try {
      if (this.anteprimaImportazione.formato === 'XML_FATTURAPA') {
        // Il contenuto XML è già stato analizzato: si inviano solo i dati estratti e confermati.
        await firstValueFrom(this.http.post<Documento>(`${this.baseUrl}/importazioni/conferma`, payload));
      } else {
        if (!file) throw new Error('File PDF non disponibile per la registrazione.');
        const form = new FormData();
        form.append('file', file);
        form.append('dati', new Blob([JSON.stringify(payload)], { type: 'application/json' }));
        await firstValueFrom(this.http.post<Documento>(`${this.baseUrl}/importazioni/conferma`, form));
      }
      const corrente = this.codaImportazioni[this.indiceImportazioneAttiva];
      if (corrente) corrente.stato = 'COMPLETATO';
      this.nuovoDocumento = this.formDocumentoVuoto();
      await this.caricaTutto();
      this.mostraSuccesso(this.anteprimaImportazione.formato === 'XML_FATTURAPA'
        ? 'Documento registrato. Il file XML originale non è stato archiviato.'
        : 'Documento registrato e PDF originale archiviato nello spazio privato.');
      const prossimo = this.codaImportazioni.findIndex((item, index) => index > this.indiceImportazioneAttiva && item.stato === 'PRONTO');
      const primoDisponibile = prossimo >= 0 ? prossimo : this.codaImportazioni.findIndex(item => item.stato === 'PRONTO');
      if (primoDisponibile >= 0) this.attivaImportazione(primoDisponibile);
      else {
        this.fileImportazione = null;
        this.nomeFileImportazione = '';
        this.anteprimaImportazione = null;
        this.indiceImportazioneAttiva = -1;
      }
    } catch (error: any) {
      this.errore = error?.error?.message || 'Registrazione dell’importazione non riuscita.';
    } finally {
      this.salvataggio = false;
    }
  }

  azzeraImportazione(): void {
    this.fileImportazione = null;
    this.nomeFileImportazione = '';
    this.anteprimaImportazione = null;
    this.codaImportazioni = [];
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

  formattaEuro(value?: number | null): string {
    return value == null ? '—' : new Intl.NumberFormat('it-IT', { style: 'currency', currency: 'EUR' }).format(value);
  }

  private mostraSuccesso(messaggio: string): void {
    this.successo = messaggio;
    window.setTimeout(() => this.successo = '', 4500);
  }
}
