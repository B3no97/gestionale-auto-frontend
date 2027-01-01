import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { GestioneService, Auto } from '../gestione.service';
import { ActivatedRoute, Router } from '@angular/router';
import { NzAutocompleteModule } from 'ng-zorro-antd/auto-complete';

import marcheData from '../../../../assets/car-list.json';

// NG-ZORRO
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzInputNumberModule } from 'ng-zorro-antd/input-number';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzGridModule } from 'ng-zorro-antd/grid';
import { NzModalModule, NzModalService } from 'ng-zorro-antd/modal';
import { AbstractControl, ValidationErrors } from '@angular/forms';
import { dataIso, Simulazione } from '../economia.models';
import { avvisiVendita, dataFutura, erroriVendita, targaDuplicata, targaFormatoItaliano } from './validazioni';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzDatePickerModule } from 'ng-zorro-antd/date-picker';
import { NzToolTipModule } from 'ng-zorro-antd/tooltip';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzStatisticModule } from 'ng-zorro-antd/statistic';
import { StatCardComponent } from '../../../shared/stat-card';
import { NzDividerModule } from 'ng-zorro-antd/divider';

import { PageHeaderComponent } from '../../../shared/page-header';
import { StatoAutoComponent } from '../../../shared/stato-auto';

import { NzSpinModule } from 'ng-zorro-antd/spin';

import { NzEmptyModule } from 'ng-zorro-antd/empty';

type Filtro = 'tutte' | 'Disponibile' | 'Venduta' | 'verificare';

interface Riga {
  auto: Auto;
  venduto: boolean;
  giorni: number | null;
  ferma: boolean;
  dettagli: string;
  costo: number | null;
  prezzo: number | null;
  margine: number | null;
  marginalita: number | null;
  anomalie: string;
  permuta: boolean;
  costoAcquisto: number | null;
  qualitaDati: boolean;
  qualitaDatiDettagli: string;
}

/** Unisce anomalie economiche e costo di acquisto mancante nella vista Da verificare. */
function daVerificare(riga: Riga): boolean {
  return !!riga.anomalie ||
    (riga.auto.stato === 'Disponibile' && (riga.costoAcquisto ?? 0) <= 0);
}

/** Messaggio spiegato dal backend (es. targa duplicata), se presente. */
function messaggioErrore(error: unknown, predefinito: string): string {
  return (error as { error?: { error?: string } })?.error?.error ?? predefinito;
}

@Component({
  selector: 'app-inventario',
  standalone: true,
  imports: [
    NzEmptyModule,
    NzSpinModule,
    PageHeaderComponent, StatoAutoComponent,
    CommonModule,
    FormsModule,
    ReactiveFormsModule,
    NzFormModule,
    NzInputModule,
    NzInputNumberModule,
    NzTableModule,
    NzButtonModule,
    NzGridModule,
    NzSelectModule,
    NzModalModule,
    NzAlertModule,
    NzTagModule,
    NzDatePickerModule,
    NzIconModule,
    NzToolTipModule,
    NzPopconfirmModule,
    NzCardModule,
    NzStatisticModule,
    StatCardComponent,
    NzDividerModule,
    NzAutocompleteModule
  ],
  templateUrl: './inventario.html',
  styleUrls: ['./inventario.scss']
})
export class InventarioComponent implements OnInit {
  private fb = inject(FormBuilder);
  public gestione = inject(GestioneService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private message = inject(NzMessageService);
  private modal = inject(NzModalService);
  
  anni: number[] = [];
  form: FormGroup;
  formMargine: FormGroup;
  
  isModalVisible = false;
  isModalMargineVisible = false;
  
  autoInVendita: Auto | null = null;
  editingAuto: Auto | null = null;
  
  loading = false;
  
  errore = false;
  acquistoRegistrato = false;

  readonly filtri = [
    { valore: 'tutte', nome: 'Tutte' },
    { valore: 'Disponibile', nome: 'Disponibili' },
    { valore: 'Venduta', nome: 'Vendute' },
    { valore: 'verificare', nome: 'Da verificare' }
  ] as const;
  readonly filtro = signal<Filtro>('tutte');
  readonly ricerca = signal('');
  readonly ordine = signal<'recenti' | 'giacenza' | 'nome' | 'margine'>('recenti');
  /** Filtro da drilldown (dashboard/report): solo auto acquistate entro questa data. */
  readonly acquistoEntro = signal<Date | null>(null);
  readonly revisioneFiltro = signal<'scadute' | 'in-scadenza' | null>(null);
  readonly revisioneEntroGiorni = signal(30);
  readonly senzaCostoAcquisto = signal(false);
  readonly soloQualitaDati = signal(false);

  /** Una riga per veicolo, con le cifre calcolate dal backend. */
  private readonly tutte = computed<Riga[]>(() => {
    const anomalie = new Map<number, string[]>();
    for (const a of this.gestione.economia()?.anomalie ?? []) {
      anomalie.set(a.veicoloId, [...(anomalie.get(a.veicoloId) ?? []), a.messaggio]);
    }
    const autoPerTarga = new Map<string, Auto[]>();
    for (const auto of this.gestione.autoList()) {
      const targa = (auto.targa ?? '').toUpperCase().replace(/[\s-]/g, '');
      if (targa) autoPerTarga.set(targa, [...(autoPerTarga.get(targa) ?? []), auto]);
    }
    const idsTargheDuplicate = new Set(
      [...autoPerTarga.values()].filter(gruppo => gruppo.length > 1).flatMap(gruppo => gruppo.map(a => a.id))
    );
    const oggi = new Date();
    const fineOggi = new Date(oggi.getFullYear(), oggi.getMonth(), oggi.getDate(), 23, 59, 59, 999);
    return this.gestione.autoList().map(auto => {
      const e = this.gestione.getEconomia(auto.id);
      const dataAcquisto = new Date(auto.dataAcquisto + 'T00:00:00');
      const dettagliQualita: string[] = [];
      if (idsTargheDuplicate.has(auto.id)) dettagliQualita.push('targa duplicata');
      if (dataAcquisto > fineOggi) dettagliQualita.push('data di acquisto futura');
      const venduto = e?.venduto ?? auto.stato === 'Venduta';
      const giorni = e?.giorni ?? null;
      return {
        auto,
        venduto,
        giorni,
        ferma: !venduto && (giorni ?? 0) > 90,
        dettagli: [auto.annoImmatricolazione, auto.chilometraggio != null ? `${auto.chilometraggio.toLocaleString('it-IT')} km` : null, auto.carburante]
          .filter(Boolean).join(' · '),
        costo: e?.costoTotale ?? null,
        prezzo: (venduto ? e?.prezzoVendita : e?.prezzoVetrina) ?? null,
        margine: (venduto ? e?.margineRealizzato : e?.margineAtteso) ?? null,
        marginalita: (venduto ? e?.marginalita : e?.marginalitaAttesa) ?? null,
        anomalie: anomalie.get(auto.id)?.join(' · ') ?? '',
        permuta: this.gestione.isAutoInPermuta(auto.id),
        costoAcquisto: e?.costoAcquisto ?? null,
        qualitaDati: dettagliQualita.length > 0,
        qualitaDatiDettagli: dettagliQualita.join(' · ')
      };
    });
  });

  readonly conteggi = computed(() => {
    const t = this.tutte();
    return {
      tutte: t.length,
      Disponibile: t.filter(r => r.auto.stato === 'Disponibile').length,
      Venduta: t.filter(r => r.auto.stato === 'Venduta').length,
      verificare: t.filter(daVerificare).length
    };
  });

  readonly righe = computed(() => {
    const filtro = this.filtro(), testo = this.ricerca().toLowerCase().trim(), limite = this.acquistoEntro();
    const revisioneFiltro = this.revisioneFiltro();
    const oggi = new Date();
    oggi.setHours(0, 0, 0, 0);
    const fineFinestra = new Date(oggi);
    fineFinestra.setDate(fineFinestra.getDate() + this.revisioneEntroGiorni());
    const righe = this.tutte().filter(r => {
      const dataRevisione = r.auto.dataScadenzaRevisione
        ? new Date(r.auto.dataScadenzaRevisione + 'T00:00:00') : null;
      const revisioneValida = !revisioneFiltro || (
        r.auto.stato === 'Disponibile' && !!dataRevisione && (
          revisioneFiltro === 'scadute' ? dataRevisione < oggi
            : dataRevisione >= oggi && dataRevisione <= fineFinestra
        )
      );
      return revisioneValida &&
      (filtro === 'tutte' || (filtro === 'verificare' ? daVerificare(r) : r.auto.stato === filtro)) &&
      (!limite || new Date(r.auto.dataAcquisto + 'T00:00:00') <= limite) &&
      (!this.senzaCostoAcquisto() || (r.costoAcquisto ?? 0) <= 0) &&
      (!this.soloQualitaDati() || r.qualitaDati) &&
      (!testo || `${r.auto.marca} ${r.auto.modello} ${r.auto.targa}`.toLowerCase().includes(testo));
    });
    const perData = (a: Riga, b: Riga) => b.auto.dataAcquisto.localeCompare(a.auto.dataAcquisto);
    switch (this.ordine()) {
      case 'nome': return righe.sort((a, b) => `${a.auto.marca} ${a.auto.modello}`.localeCompare(`${b.auto.marca} ${b.auto.modello}`));
      case 'margine': return righe.sort((a, b) => (a.margine ?? Infinity) - (b.margine ?? Infinity));
      // prima i veicoli ancora in stock, dal più vecchio
      case 'giacenza': return righe.sort((a, b) => Number(a.venduto) - Number(b.venduto) || (b.giorni ?? 0) - (a.giorni ?? 0));
      default: return righe.sort(perData);
    }
  });

  readonly totali = computed(() => this.gestione.economia()?.totali);
  readonly ferme = computed(() => this.tutte().filter(r => r.ferma).length);
  readonly perId = (_: number, r: Riga) => r.auto.id;

  marche: string[] = [];
  modelli: string[] = [];
  carListData: Array<{ brand: string; models: string[] }> = marcheData;
  
  filteredMarche: string[] = [];

  // Tipologie di alimentazione disponibili
  carburantiAuto: string[] = [
    'Benzina',
    'Diesel',
    'GPL',
    'Metano',
    'Ibrida',
    'Elettrica'
  ];

  // Tipologie di Cambio
  cambio: string[] = [
    'Manuale',
    'Automatico',
    'Sequenziale',
    'Altro'
  ];


  constructor() {
    // Inizializza marche dal JSON
    this.marche = this.carListData.map(m => m.brand).sort((a, b) => a.localeCompare(b));
    this.filteredMarche = [...this.marche];

    // Form per aggiungere/modificare auto
    this.form = this.fb.group({
      marca: [null, Validators.required],
      modello: [null, Validators.required],
      targa: [null, [Validators.required, (c: AbstractControl) => this.validaTargaUnica(c)]],
      annoImmatricolazione: [null, Validators.required],
      carburante: [null, Validators.required],
      chilometraggio: [null, [Validators.required, Validators.pattern(/^\d{1,7}$/)]],
      dataAcquisto: [dataIso(new Date()), [Validators.required, (c: AbstractControl) => this.validaDataNonFutura(c)]],
      dataScadenzaRevisione: [null],
      potenzaKw: [null, Validators.min(1)],
      cilindrataCc: [null],
      cambio: [null]
    });

    // Form per gestire vendita con margine
    this.formMargine = this.fb.group({
      prezzoAcquisto: [0, [Validators.required, Validators.min(0.01)]],
      spese: [0, [Validators.min(0)]],
      descrizioneSpese: [''],
      prezzoVendita: [0, [Validators.required, Validators.min(0.01)]],
      dataVendita: [dataIso(new Date()), [Validators.required, (c: AbstractControl) => this.validaDataNonFutura(c)]]
    });
  }

  private validaTargaUnica(c: AbstractControl): ValidationErrors | null {
    return targaDuplicata(c.value, this.gestione.autoList(), this.editingAuto?.id)
      ? { targaDuplicata: true } : null;
  }

  private validaDataNonFutura(c: AbstractControl): ValidationErrors | null {
    return dataFutura(c.value) ? { dataFutura: true } : null;
  }

  async ngOnInit() {
    this.formMargine.valueChanges.subscribe(() => this.aggiornaAnteprima());
    this.applicaFiltriDaUrl();
    
    const currentYear = new Date().getFullYear();
    for (let i = currentYear; i >= 1930; i--) {
      this.anni.push(i);
    }

    // Gestione autocomplete marca con filtro e caricamento modelli
    this.form.get('marca')?.valueChanges.subscribe((marca: string) => {
      if (marca && typeof marca === 'string') {
        // Filtra le marche per l'autocomplete
        this.filteredMarche = this.marche.filter(m => 
          m.toLowerCase().includes(marca.toLowerCase())
        );
        
        // Carica i modelli se la marca esiste nella lista
        this.onMarcaChange(marca);
      } else {
        this.filteredMarche = [...this.marche];
        this.modelli = [];
      }
    });

    await this.carica();
  }

  async carica(): Promise<void> {
    this.loading = true;
    this.errore = false;
    try {
      await this.gestione.loadAuto(true);
      await this.gestione.loadMovimenti();
      await this.gestione.loadTransazioniPermuta();
    } catch {
      this.errore = true;
    } finally {
      this.loading = false;
    }
  }

  // ========== FILTRI ==========

  /** Legge i filtri passati dai link di drilldown (?stato=Disponibile&dataAcquistoMax=YYYY-MM-DD). */
  private applicaFiltriDaUrl(): void {
    const q = this.route.snapshot.queryParamMap;
    const stato = q.get('stato');
    if (stato === 'Disponibile' || stato === 'Venduta' || stato === 'verificare') this.filtro.set(stato);
    const max = q.get('dataAcquistoMax');
    if (max && /^\d{4}-\d{2}-\d{2}$/.test(max)) {
      const d = new Date(max + 'T23:59:59');
      if (!isNaN(d.getTime())) this.acquistoEntro.set(d);
    }
    const revisione = q.get('revisione');
    if (revisione === 'scadute' || revisione === 'in-scadenza') this.revisioneFiltro.set(revisione);
    const entroGiorni = Number(q.get('entroGiorni'));
    if (Number.isInteger(entroGiorni) && entroGiorni >= 1 && entroGiorni <= 365) {
      this.revisioneEntroGiorni.set(entroGiorni);
    }
    this.senzaCostoAcquisto.set(q.get('senzaCostoAcquisto') === 'true');
    this.soloQualitaDati.set(q.get('qualitaDati') === 'true');
  }

  rimuoviFiltroRevisione(): void {
    this.revisioneFiltro.set(null);
    void this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { revisione: null, entroGiorni: null },
      queryParamsHandling: 'merge'
    });
  }

  // ========== GESTIONE MODAL AUTO ==========

  onMarcaChange(marca: string): void {
    if (!marca) {
      this.modelli = [];
      return;
    }

    // Trova i modelli per la marca selezionata
    const carBrand = this.carListData.find(c => c.brand.toLowerCase() === marca.toLowerCase());
    if (carBrand && carBrand.models) {
      this.modelli = [...carBrand.models].sort((a, b) => a.localeCompare(b));
      console.log(`Marca selezionata: ${marca}, Modelli caricati:`, this.modelli);
    } else {
      this.modelli = [];
      console.log(`Nessun modello trovato per la marca: ${marca}`);
    }
    
    // NON fare più il reset del modello - permetti valori personalizzati
  }

  onSearch(value: string): void {
    this.filteredMarche = !value
      ? [...this.marche]
      : this.marche.filter(m => m.toLowerCase().includes(value.toLowerCase()));
  }

  showModal(auto?: Auto): void {
    if (auto) {
      this.editingAuto = auto;
      
      // Prima carica i modelli per la marca dell'auto
      this.onMarcaChange(auto.marca);
      
      // Poi fai il patch di tutti i valori (con un piccolo delay per permettere il caricamento dei modelli)
      setTimeout(() => {
        this.form.patchValue({
          marca: auto.marca,
          modello: auto.modello,
          targa: auto.targa,
          annoImmatricolazione: auto.annoImmatricolazione,
          carburante: auto.carburante,
          chilometraggio: auto.chilometraggio,
          dataAcquisto: auto.dataAcquisto,
          dataScadenzaRevisione: auto.dataScadenzaRevisione ?? null,
          potenzaKw: auto.potenzaKw,
          cilindrataCc: auto.cilindrataCc,
          cambio: auto.cambio
        });
      }, 0);
    } else {
      this.editingAuto = null;
      this.modelli = [];
      this.form.reset({ dataAcquisto: dataIso(new Date()) });
    }
    this.isModalVisible = true;
  }

  async handleOk(): Promise<void> {
    if (!this.form.valid) {
      Object.values(this.form.controls).forEach(c => {
        c.markAsDirty();
        c.updateValueAndValidity();
      });
      return;
    }

    if (!targaFormatoItaliano(this.form.value.targa)) {
      this.message.warning('Targa in formato non standard (AB123CD): controlla che sia corretta.');
    }

    this.loading = true;
    const formValue = {
      ...this.form.value,
      dataAcquisto: dataIso(this.form.value.dataAcquisto),
      dataScadenzaRevisione: this.form.value.dataScadenzaRevisione
        ? dataIso(this.form.value.dataScadenzaRevisione)
        : null
    };

    try {
      if (this.editingAuto) {
        await this.gestione.updateAuto({ ...this.editingAuto, ...formValue });
        this.message.success('Veicolo aggiornato');
      } else {
        const nuovaAuto = await this.gestione.addAuto({ ...formValue, stato: 'Disponibile' });
        this.message.success('Veicolo aggiunto: registra ora il costo di acquisto');
        this.router.navigate([`/admin/auto/${nuovaAuto.id}/movimenti`], { queryParams: { tab: 'aggiungi' } });
      }
      this.handleCancel();
    } catch (error) {
      console.error('Errore nel salvataggio:', error);
      this.message.error(messaggioErrore(error, 'Errore nel salvataggio del veicolo'));
    } finally {
      this.loading = false;
    }
  }

  apriVendita(auto: Auto): void {
    const e = this.gestione.getEconomia(auto.id);
    if (!e) {
      this.message.error('Dati economici non disponibili: riprova più tardi');
      return;
    }
    this.acquistoRegistrato = !this.gestione.economia()!.anomalie
      .some(a => a.veicoloId === auto.id && a.codice === 'ACQUISTO_MANCANTE');
    this.autoInVendita = auto;
    this.anteprima = null;
    const acquisto = this.formMargine.get('prezzoAcquisto')!;
    this.acquistoRegistrato ? acquisto.disable({ emitEvent: false }) : acquisto.enable({ emitEvent: false });
    this.formMargine.reset({
      prezzoAcquisto: e.costoAcquisto, spese: 0, descrizioneSpese: '', prezzoVendita: 0, dataVendita: dataIso(new Date())
    });
    this.isModalMargineVisible = true;
  }

  handleCancel(): void {
    this.isModalVisible = false;
    this.modelli = [];
    this.form.reset({ dataAcquisto: dataIso(new Date()) });
    this.editingAuto = null;
  }

  async deleteAuto(auto: Auto): Promise<void> {
    this.loading = true;
    try {
      await this.gestione.deleteAuto(auto.id);
      this.message.success('Veicolo eliminato');
    } catch (error) {
      console.error('Errore nell\'eliminazione:', error);
      this.message.error(messaggioErrore(error, 'Errore nell\'eliminazione del veicolo'));
    } finally {
      this.loading = false;
    }
  }

  // ========== GESTIONE VENDITA CON MARGINE ==========

  /** Anteprima calcolata dal backend, insieme ai costi già registrati. */
  anteprima: Simulazione | null = null;
  private richiestaAnteprima = 0;

  getMargineNetto(): number | null {
    return this.anteprima?.margineLordo ?? null;
  }

  async aggiornaAnteprima(): Promise<void> {
    if (!this.autoInVendita) return;
    const n = ++this.richiestaAnteprima;
    const { prezzoAcquisto, spese, prezzoVendita } = this.formMargine.getRawValue();
    try {
      const r = await this.gestione.simulaMargine({
        veicoloId: this.autoInVendita.id, prezzoAcquisto, spese, prezzoVendita
      });
      if (n === this.richiestaAnteprima) this.anteprima = r;
    } catch {
      if (n === this.richiestaAnteprima) this.anteprima = null;
    }
  }

  private avvisiConfermati = false;

  async confermaVendita(): Promise<void> {
    if (!this.formMargine.valid || !this.autoInVendita) {
      this.message.warning('Compila tutti i campi obbligatori');
      return;
    }

    const v = this.formMargine.getRawValue();
    // Se l'acquisto è già nei movimenti il campo è bloccato e non va rivalidato
    if (this.acquistoRegistrato) v.prezzoAcquisto = Math.max(v.prezzoAcquisto, 0.01);
    const bloccanti = erroriVendita(v, v.dataVendita, this.autoInVendita.dataAcquisto);
    if (bloccanti.length) {
      this.message.error(bloccanti.join(' '));
      return;
    }
    await this.aggiornaAnteprima();
    const avvisi = avvisiVendita(this.anteprima
      ? { prezzoAcquisto: this.anteprima.costoTotale, spese: 0, prezzoVendita: v.prezzoVendita }
      : v);
    if (avvisi.length && !this.avvisiConfermati) {
      this.modal.confirm({
        nzTitle: 'Controlla gli importi prima di confermare',
        nzContent: avvisi.join('\n'),
        nzOkText: 'Confermo, procedi',
        nzCancelText: 'Torna indietro',
        nzOnOk: () => {
          this.avvisiConfermati = true;
          return this.confermaVendita().finally(() => (this.avvisiConfermati = false));
        }
      });
      return;
    }

    this.loading = true;
    try {
      const { prezzoAcquisto, spese, descrizioneSpese, prezzoVendita, dataVendita } = this.formMargine.getRawValue();
      await this.gestione.registraVendita(this.autoInVendita.id, {
        prezzoVendita, prezzoAcquisto, spese: spese || 0, descrizioneSpese, dataVendita: dataIso(dataVendita)
      });

      this.message.success('Vendita registrata con successo');
      this.annullaVendita();
    } catch (error) {
      console.error('Errore nella conferma vendita:', error);
      this.message.error(messaggioErrore(error, 'Errore nel salvataggio della vendita'));
    } finally {
      this.loading = false;
    }
  }

  annullaVendita(): void {
    this.isModalMargineVisible = false;
    this.autoInVendita = null;
    this.formMargine.reset({ 
      prezzoAcquisto: 0, 
      spese: 0, 
      descrizioneSpese: '',
      prezzoVendita: 0,
      dataVendita: new Date().toISOString().split('T')[0]
    });
  }

  // ========== NAVIGAZIONE ==========

  async apriMovimenti(auto: Auto): Promise<void> {
    // Verifica se l'auto è coinvolta in una permuta
    const transazioneVenduta = this.gestione.getTransazioneByAutoVenduta(auto.id);
    const transazioneRicevuta = this.gestione.getTransazioneByAutoRicevuta(auto.id);
    
    const transazione = transazioneVenduta || transazioneRicevuta;
    
    if (transazione) {
      // Naviga alla vista condivisa della permuta
      await this.router.navigate(['/admin/permute', transazione.id]);
    } else {
      // Naviga ai movimenti standard
      await this.router.navigate(['/admin/auto', auto.id, 'movimenti']);
    }
  }
}
