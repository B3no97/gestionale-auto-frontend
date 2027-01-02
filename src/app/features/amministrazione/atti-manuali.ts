import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, OnDestroy, OnInit, Input, Output, EventEmitter, inject } from '@angular/core';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface CodaAtto {
  id: number; nomeOriginale: string; stato: string; preview?: any; errore?: string | null;
  documentoId?: number | null; creatoIl?: string;
}
interface BozzaAtto {
  importazioneId: number; versione: number; stato: string;
  campi: Record<string, { valore: any; origine: string; evidenza?: string | null }>;
  avvisi: string[]; documentoId?: number | null; duplicato?: boolean; idempotente?: boolean;
}
interface AutoView { id: number; targa: string; marca?: string; modello?: string; stato?: string; }

@Component({
  selector: 'app-atti-manuali',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './atti-manuali.html',
  styleUrl: './atti-manuali.scss'
})
export class AttiManualiComponent implements OnInit, OnDestroy {
  @Input() embedded = false;
  @Output() created = new EventEmitter<number>();
  @Output() completed = new EventEmitter<void>();
  private idImportazioneInput: number | null = null;
  @Input() set importazioneId(value: number | null) {
    this.idImportazioneInput = value || null;
    if (!this.idImportazioneInput) { this.attivo = null; this.bozza = null; this.revocaPdf(); return; }
    const item = this.coda.find(x => x.id === this.idImportazioneInput);
    if (item) void this.apri(item); else void this.caricaCoda();
  }
  get importazioneId(): number | null { return this.idImportazioneInput; }
  private readonly http = inject(HttpClient);
  private readonly sanitizer = inject(DomSanitizer);
  private readonly base = environment.apiUrl + '/amministrazione';
  coda: CodaAtto[] = [];
  attivo: CodaAtto | null = null;
  bozza: BozzaAtto | null = null;
  campi: Record<string, any> = {};
  origini: Record<string, string> = {};
  evidenze: Record<string, string> = {};
  veicoli: AutoView[] = [];
  fileSelezionato: File | null = null;
  pdfUrl: string | null = null;
  pdfSafeUrl: SafeResourceUrl | null = null;
  salvataggio = 'Non salvato';
  errore = '';
  successo = '';
  caricamento = false;
  uploadInCorso = false;
  confermaInCorso = false;
  pannelloMobile: 'documento' | 'dati' = 'dati';
  mostraFacoltativi = false;
  private debounce: ReturnType<typeof setTimeout> | null = null;
  private objectUrl: string | null = null;
  private generation = 0;

  ngOnInit(): void { void this.caricaCoda(); void this.caricaVeicoli(); }
  ngOnDestroy(): void { this.annullaDebounce(); this.revocaPdf(); }

  get candidati(): Record<string, any[]> {
    const source = this.attivo?.preview?.campiDocumento?.campiConEvidenza ?? {};
    return Object.fromEntries(Object.entries(source).map(([k, v]: [string, any]) => [k, Array.isArray(v?.candidati) ? v.candidati : []]));
  }
  get veicoloTrovato(): AutoView | undefined {
    const plate = String(this.campi['targa'] || '').trim().toUpperCase();
    return this.veicoli.find(v => (v.targa || '').toUpperCase() === plate);
  }
  get quadratura(): { totale: number; componenti: number; differenza: number; coerente: boolean } | null {
    const raw = this.campi['importiVersati'];
    if (!raw || typeof raw !== 'object') return null;
    const entries = Object.entries(raw as Record<string, unknown>);
    const totale = Number((raw as any).totale);
    const componenti = entries.filter(([key]) => key !== 'totale')
      .map(([, value]) => Number(value)).filter(Number.isFinite).reduce((a, b) => a + b, 0);
    if (!entries.some(([key]) => key !== 'totale')) return null;
    if (!Number.isFinite(totale)) return null;
    const differenza = Math.round((totale - componenti) * 100) / 100;
    return { totale, componenti, differenza, coerente: Math.abs(differenza) <= 0.02 };
  }

  async nuovoAttoManuale(): Promise<void> {
    if (this.uploadInCorso) return;
    this.uploadInCorso = true; this.errore = ''; this.successo = '';
    try {
      const result = await firstValueFrom(this.http.post<BozzaAtto>(this.base + '/importazioni/atti-manuali', {}));
      await this.caricaCoda();
      const item = this.coda.find(x => x.id === result.importazioneId);
      if (item) await this.apri(item);
      this.created.emit(result.importazioneId);
      this.successo = 'Nuovo atto creato. Compila i dati: nessun file è stato caricato e nessuna analisi automatica è stata eseguita.';
    } catch (e) { this.errore = this.messaggio(e, 'Impossibile creare il nuovo atto.'); }
    finally { this.uploadInCorso = false; }
  }

  async allegaPdfAllaBozza(): Promise<void> {
    if (!this.attivo?.id || !this.fileSelezionato || this.uploadInCorso || this.attivo.stato !== 'DA_REVISIONARE') return;
    if (this.fileSelezionato.type !== 'application/pdf' && !this.fileSelezionato.name.toLowerCase().endsWith('.pdf')) {
      this.errore = 'Selezionare un documento PDF.'; return;
    }
    const form = new FormData(); form.append('file', this.fileSelezionato);
    this.uploadInCorso = true; this.errore = '';
    try {
      const result = await firstValueFrom(this.http.post<BozzaAtto>(this.base + '/importazioni/' + this.attivo.id + '/allegato-manuale', form));
      this.bozza = result; this.fileSelezionato = null;
      await this.apri(this.attivo);
      this.successo = 'PDF allegato alla bozza. Nessun OCR è stato eseguito.';
      await this.caricaCoda();
    } catch (e) { this.errore = this.messaggio(e, 'Impossibile allegare il PDF.'); }
    finally { this.uploadInCorso = false; }
  }

  async caricaCoda(): Promise<void> {
    this.caricamento = true;
    try {
      const rows = await firstValueFrom(this.http.get<CodaAtto[]>(this.base + '/importazioni/coda'));
      this.coda = (rows || []).filter(x => x.stato === 'DA_REVISIONARE' || x.stato === 'REGISTRATA')
        .sort((a, b) => (b.creatoIl || '').localeCompare(a.creatoIl || ''));
      if (this.idImportazioneInput) {
        const selected = this.coda.find(x => x.id === this.idImportazioneInput);
        if (selected && this.attivo?.id !== selected.id) await this.apri(selected);
      }
    } catch (e) { this.errore = this.messaggio(e, 'Impossibile caricare la coda importazioni.'); }
    finally { this.caricamento = false; }
  }
  async caricaVeicoli(): Promise<void> {
    try { this.veicoli = await firstValueFrom(this.http.get<AutoView[]>(environment.apiUrl + '/auto')); }
    catch { this.veicoli = []; }
  }
  selezionaFile(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.fileSelezionato = input.files?.[0] || null;
    this.errore = ''; this.successo = '';
  }
  async acquisisci(): Promise<void> {
    if (!this.fileSelezionato || this.uploadInCorso) return;
    if (this.fileSelezionato.type !== 'application/pdf' && !this.fileSelezionato.name.toLowerCase().endsWith('.pdf')) {
      this.errore = 'Selezionare un documento PDF.'; return;
    }
    const form = new FormData(); form.append('file', this.fileSelezionato);
    this.uploadInCorso = true; this.errore = '';
    try {
      const result = await firstValueFrom(this.http.post<BozzaAtto>(this.base + '/importazioni/acquisisci-manuale', form));
      await this.caricaCoda();
      const item = this.coda.find(x => x.id === result.importazioneId);
      if (item) await this.apri(item);
      this.created.emit(result.importazioneId);
      this.successo = result.duplicato ? 'PDF già presente: ripresa la revisione esistente.' : 'PDF acquisito. Puoi compilare subito, senza attendere OCR.';
      this.fileSelezionato = null;
    } catch (e) { this.errore = this.messaggio(e, 'Acquisizione PDF non riuscita.'); }
    finally { this.uploadInCorso = false; }
  }
  async apri(item: CodaAtto): Promise<void> {
    this.annullaDebounce(); this.revocaPdf(); this.attivo = item; this.errore = ''; this.successo = '';
    this.bozza = null; this.campi = {}; this.origini = {}; this.evidenze = {};
    if (!item.id) return;
    try {
      const [draft, blob] = await Promise.all([
        firstValueFrom(this.http.get<BozzaAtto>(this.base + '/importazioni/' + item.id + '/bozza-manuale')),
        item.stato === 'DA_REVISIONARE' && /\.pdf$/i.test(item.nomeOriginale || '')
          ? firstValueFrom(this.http.get(this.base + '/importazioni/' + item.id + '/originale', { responseType: 'blob' }))
          : Promise.resolve(null)
      ]);
      this.bozza = draft;
      for (const [key, field] of Object.entries(draft.campi || {})) {
        this.campi[key] = field?.valore ?? null;
        this.origini[key] = field?.origine || 'MANUALE';
        this.evidenze[key] = field?.evidenza || '';
      }
      if (this.campi['importiVersati']) this.campi['importiVersatiTesto'] = JSON.stringify(this.campi['importiVersati']);
      if (blob) this.impostaPdf(blob);
      this.salvataggio = 'Salvato';
      this.pannelloMobile = 'dati';
    } catch (e) { this.errore = this.messaggio(e, 'Impossibile aprire la bozza o il PDF originale.'); }
  }
  impostaPdf(blob: Blob): void {
    this.revocaPdf();
    this.objectUrl = URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
    this.pdfUrl = this.objectUrl;
    this.pdfSafeUrl = this.sanitizer.bypassSecurityTrustResourceUrl(this.objectUrl);
  }
  revocaPdf(): void {
    if (this.objectUrl) URL.revokeObjectURL(this.objectUrl);
    this.objectUrl = null; this.pdfUrl = null; this.pdfSafeUrl = null;
  }
  cambiaCampo(key: string, value: any): void {
    this.campi[key] = value;
    if (!this.origini[key] || this.origini[key] === 'OCR_CONFERMATO') this.origini[key] = 'MANUALE';
    this.programmaSalvataggio();
  }
  aggiornaImporti(raw: string): void {
    this.campi['importiVersatiTesto'] = raw;
    try {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        this.campi['importiVersati'] = parsed;
        this.origini['importiVersati'] = 'MANUALE';
        this.programmaSalvataggio();
      }
    } catch { /* Il testo resta in bozza UI; si salva solo un oggetto JSON valido. */ }
  }
  aggiornaEvidenza(key: string, value: string): void {
    this.evidenze[key] = value;
    if (this.campi[key] !== undefined && this.campi[key] !== null && String(this.campi[key]).trim()) {
      this.origini[key] = 'MANUALE';
      this.programmaSalvataggio();
    }
  }
  selezionaCandidato(key: string, candidate: any): void {
    this.campi[key] = candidate?.valore ?? candidate?.value ?? candidate;
    this.origini[key] = 'OCR_CONFERMATO';
    this.programmaSalvataggio();
  }
  programmaSalvataggio(): void {
    if (!this.attivo?.id || !this.bozza || this.attivo.stato !== 'DA_REVISIONARE') return;
    this.annullaDebounce(); this.salvataggio = 'Modifiche da salvare…';
    this.debounce = setTimeout(() => void this.salvaBozza(), 650);
  }
  private annullaDebounce(): void { if (this.debounce) clearTimeout(this.debounce); this.debounce = null; }
  async salvaBozza(): Promise<boolean> {
    if (!this.attivo?.id || !this.bozza || this.salvataggio === 'Salvataggio…') return false;
    this.annullaDebounce(); this.salvataggio = 'Salvataggio…';
    const id = this.attivo.id;
    const fields = Object.fromEntries(Object.entries(this.campi).filter(([k, v]) => k !== 'importiVersatiTesto' && v !== undefined).map(([k, v]) => [k, v]));
    try {
      const result = await firstValueFrom(this.http.patch<BozzaAtto>(this.base + '/importazioni/' + id + '/bozza-manuale', {
        versioneAttesa: this.bozza.versione, campi: fields, origini: this.origini, evidenze: this.evidenze
      }));
      if (this.attivo?.id !== id) return false;
      this.bozza = result; this.salvataggio = 'Salvato'; return true;
    } catch (e) {
      this.salvataggio = 'Conflitto: ricaricare';
      this.errore = this.messaggio(e, 'Bozza non salvata. Ricaricare la versione corrente.'); return false;
    }
  }
  async ricaricaBozza(): Promise<void> { if (this.attivo) await this.apri(this.attivo); }
  async ignora(): Promise<void> {
    if (!this.attivo?.id || this.attivo.stato !== 'DA_REVISIONARE') return;
    try {
      await firstValueFrom(this.http.post(this.base + '/importazioni/' + this.attivo.id + '/ignora', {}));
      this.successo = 'Importazione ignorata.'; this.revocaPdf(); this.attivo = null; await this.caricaCoda(); this.completed.emit();
    } catch (e) { this.errore = this.messaggio(e, 'Impossibile ignorare il documento.'); }
  }
  async conferma(): Promise<void> {
    if (!this.attivo?.id || !this.bozza || this.confermaInCorso || this.attivo.stato !== 'DA_REVISIONARE') return;
    if (!this.valido) { this.errore = 'Completa i campi obbligatori e correggi gli importi prima di confermare.'; return; }
    this.confermaInCorso = true; this.errore = '';
    try {
      const salvata = await this.salvaBozza();
      if (!salvata) return;
      const result = await firstValueFrom(this.http.post<BozzaAtto>(this.base + '/importazioni/' + this.attivo.id + '/conferma-manuale', { versioneAttesa: this.bozza.versione }));
      const avvisi = Array.isArray(result.avvisi) ? result.avvisi : [];
      this.successo = result.idempotente
        ? 'Questo atto era già stato confermato. Non è stato creato un nuovo documento.'
        : 'Atto confermato. Documento #' + result.documentoId + ' creato; classificazione fiscale da verificare.'
          + (result.duplicato ? ' Attenzione: possibile duplicato.' : '');
      if (avvisi.length) this.successo += ' ' + avvisi.join(' ');
      this.attivo.stato = 'REGISTRATA'; this.attivo.documentoId = result.documentoId || null; this.revocaPdf();
      await this.caricaCoda();
      this.completed.emit();
    } catch (e) { this.errore = this.messaggio(e, 'Conferma non riuscita.'); }
    finally { this.confermaInCorso = false; }
  }
  get valido(): boolean {
    const c = this.campi;
    return /^[A-Z]{2}[0-9]{3}[A-Z]{2}$/.test(String(c['targa'] || '').toUpperCase())
      && /^\d{4}-\d{2}-\d{2}$/.test(String(c['dataAtto'] || ''))
      && Number.isFinite(Number(c['prezzo'])) && Number(c['prezzo']) > 0
      && ['MARGINE_GLOBALE', 'ORDINARIO', 'DA_VERIFICARE'].includes(String(c['regimeIvaAtto'] || ''))
      && !!String(c['riferimentoPratica'] || '').trim()
      && !!String(c['denominazioneVenditore'] || '').trim()
      && !!String(c['denominazioneAcquirente'] || '').trim()
      && ['PRIVATO', 'IMPRESA', 'COMMERCIANTE', 'ALTRO'].includes(String(c['qualitaVenditore'] || ''));
  }
  nomeCampo(key: string): string {
    return ({ targa: 'Targa', dataAtto: 'Data atto', prezzo: 'Prezzo (€)', regimeIvaAtto: 'Regime IVA atto',
      riferimentoPratica: 'Riferimento pratica', qualitaVenditore: 'Qualità venditore', denominazioneVenditore: 'Venditore',
      denominazioneAcquirente: 'Acquirente', importiVersati: 'Importi versati', note: 'Note' } as Record<string, string>)[key] || key;
  }
  private messaggio(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) return error.error?.message || error.error?.detail || error.message || fallback;
    return (error as any)?.error?.message || (error as any)?.message || fallback;
  }
}
