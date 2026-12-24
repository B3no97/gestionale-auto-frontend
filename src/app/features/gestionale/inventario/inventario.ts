import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { GestioneService, Auto, Movimento } from '../gestione.service';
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
import { avvisiVendita, dataFutura, erroriVendita, targaDuplicata, targaFormatoItaliano } from './validazioni';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzDatePickerModule } from 'ng-zorro-antd/date-picker';
import { NzBadgeModule } from 'ng-zorro-antd/badge';
import { NzToolTipModule } from 'ng-zorro-antd/tooltip';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzStatisticModule } from 'ng-zorro-antd/statistic';
import { NzSpaceModule } from 'ng-zorro-antd/space';
import { NzPageHeaderModule } from 'ng-zorro-antd/page-header';
import { NumberFormatDirective } from '../../../directives/number-format.directive';
import { NzDividerModule } from 'ng-zorro-antd/divider';

import { PageHeaderComponent } from '../../../shared/page-header';
import { StatoAutoComponent } from '../../../shared/stato-auto';

import { NzSpinModule } from 'ng-zorro-antd/spin';

import { NzEmptyModule } from 'ng-zorro-antd/empty';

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
    NzBadgeModule,
    NzIconModule,
    NzToolTipModule,
    NzPopconfirmModule,
    NzCardModule,
    NzStatisticModule,
    NzSpaceModule,
    NzPageHeaderModule,
    NumberFormatDirective,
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
  
  // Filtri
  startDate: Date | null = null;
  endDate: Date | null = null;
  dateRange: [Date, Date] | null = null;
  /** Filtro da drilldown (dashboard/report): solo auto acquistate entro questa data. */
  acquistoEntro: Date | null = null;
  filtroStatoAttivo: string | null = null;
  filtroGlobale: string = '';

  marche: string[] = [];
  modelli: string[] = [];
  carListData: Array<{ brand: string; models: string[] }> = marcheData;
  
  filteredMarche: string[] = [];
  statiDisponibili = ['Disponibile', 'Venduta'];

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

  sortDate: string | null = null;
  autoListOrdinata: Auto[] = [];

  constructor() {
    // Inizializza marche dal JSON
    this.marche = this.carListData.map(m => m.brand).sort((a, b) => a.localeCompare(b));
    this.filteredMarche = [...this.marche];

    // Form per aggiungere/modificare auto
    this.form = this.fb.group({
      tipoVeicolo: [null, Validators.required],
      marca: [null, Validators.required],
      modello: [null, Validators.required],
      targa: [null, [Validators.required, (c: AbstractControl) => this.validaTargaUnica(c)]],
      annoImmatricolazione: [null, Validators.required],
      carburante: [null, Validators.required],
      chilometraggio: [null, [Validators.required, Validators.pattern(/^\d{1,7}$/)]],
      stato: ['Disponibile', Validators.required],
      dataAcquisto: [new Date().toISOString().split('T')[0], [Validators.required, (c: AbstractControl) => this.validaDataNonFutura(c)]],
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
      dataVendita: [new Date().toISOString().split('T')[0], [Validators.required, (c: AbstractControl) => this.validaDataNonFutura(c)]]
    });
  }

  private validaTargaUnica(c: AbstractControl): ValidationErrors | null {
    return targaDuplicata(c.value, this.gestione.autoList(), this.editingAuto?.id)
      ? { targaDuplicata: true } : null;
  }

  private validaDataNonFutura(c: AbstractControl): ValidationErrors | null {
    return dataFutura(c.value) ? { dataFutura: true } : null;
  }

  // Aggiungi anche un metodo helper per mostrare un badge nelle auto in permuta:
  isAutoInPermuta(autoId: number): boolean {
    const result = this.gestione.isAutoInPermuta(autoId);
    return result;
  }

  async ngOnInit() {
    this.applicaFiltriDaUrl();
    
    await this.gestione.loadTransazioniPermuta();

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
  }

  // ========== GESTIONE FILTRI ==========

  filtraPerStato(stato: string): void {
    if (this.filtroStatoAttivo === stato) {
      this.filtroStatoAttivo = null;
    } else {
      this.filtroStatoAttivo = stato;
    }
    this.autoListOrdinata = [];
  }

  isFiltroAttivo(stato: string): boolean {
    return this.filtroStatoAttivo === stato;
  }

  /** Legge i filtri passati dai link di drilldown (?stato=Disponibile&dataAcquistoMax=YYYY-MM-DD). */
  private applicaFiltriDaUrl(): void {
    const q = this.route.snapshot.queryParamMap;
    const stato = q.get('stato');
    if (stato === 'Disponibile' || stato === 'Venduta') this.filtroStatoAttivo = stato;
    const max = q.get('dataAcquistoMax');
    if (max && /^\d{4}-\d{2}-\d{2}$/.test(max)) {
      const d = new Date(max + 'T23:59:59');
      if (!isNaN(d.getTime())) this.acquistoEntro = d;
    }
  }

  rimuoviFiltroAcquistoEntro(): void {
    this.acquistoEntro = null;
    this.autoListOrdinata = [];
  }

  resetFiltri(): void {
    this.acquistoEntro = null;
    this.filtroStatoAttivo = null;
    this.dateRange = null;
    this.filtroGlobale = '';
    this.autoListOrdinata = [];
  }

  onDateRangeChange(range: [Date, Date] | null): void {
    this.dateRange = range;
    this.autoListOrdinata = [];
  }

  applicaFiltroGlobale(): void {
    // Il filtro viene applicato automaticamente tramite il getter autoListFiltrate
  }

  get autoListFiltrate(): Auto[] {
    let lista = this.gestione.autoList();
    
    // Applica filtro per stato
    if (this.filtroStatoAttivo) {
      lista = lista.filter(auto => auto.stato === this.filtroStatoAttivo);
    }

    if (this.acquistoEntro) {
      const limite = this.acquistoEntro;
      lista = lista.filter(auto => new Date(auto.dataAcquisto) <= limite);
    }

    // Applica filtro per date
    if (this.dateRange) {
      const [startDate, endDate] = this.dateRange;
      lista = lista.filter(auto => {
        const data = new Date(auto.dataAcquisto);
        const startOk = startDate ? data >= startDate : true;
        const endOk = endDate ? data <= endDate : true;
        return startOk && endOk;
      });
    }

    // Applica filtro globale (cerca in marca, modello, targa)
    if (this.filtroGlobale && this.filtroGlobale.trim() !== '') {
      const filtro = this.filtroGlobale.toLowerCase().trim();
      lista = lista.filter(auto => 
        auto.marca.toLowerCase().includes(filtro) ||
        auto.modello.toLowerCase().includes(filtro) ||
        auto.targa.toLowerCase().includes(filtro)
      );
    }

    // Se c'è un ordinamento attivo, applica quello
    if (this.autoListOrdinata.length > 0) {
      return this.autoListOrdinata;
    }

    return lista;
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
          tipoVeicolo: auto.tipoVeicolo,
          marca: auto.marca,
          modello: auto.modello,
          targa: auto.targa,
          annoImmatricolazione: auto.annoImmatricolazione,
          carburante: auto.carburante,
          chilometraggio: auto.chilometraggio,
          stato: auto.stato,
          dataAcquisto: auto.dataAcquisto,
          potenzaKw: auto.potenzaKw,
          cilindrataCc: auto.cilindrataCc,
          cambio: auto.cambio
        });
      }, 0);
    } else {
      this.editingAuto = null;
      this.modelli = [];
      this.form.reset({ 
        stato: 'Disponibile',
        dataAcquisto: new Date().toISOString().split('T')[0]
      });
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
    const formValue = this.form.value;
    const statoVecchio = this.editingAuto?.stato;

    // Se cambio stato in "Venduta", apro modal margine
    if (formValue.stato === 'Venduta' && statoVecchio !== 'Venduta') {
      this.autoInVendita = this.editingAuto 
        ? { ...this.editingAuto, ...formValue }
        : formValue as Auto;
      
      // Ottieni il costo di acquisto se l'auto esiste già
      const costoAcquistoEsistente = this.editingAuto 
        ? this.gestione.getCostoAcquistoByAuto(this.editingAuto.id)
        : 0;

      this.formMargine.patchValue({
        prezzoAcquisto: costoAcquistoEsistente || 0,
        spese: 0,
        descrizioneSpese: '',
        prezzoVendita: 0,
        dataVendita: new Date().toISOString().split('T')[0]
      });
      
      this.isModalMargineVisible = true;
      this.handleCancel();
      this.loading = false;
      return;
    }

    try {
      if (this.editingAuto) {
        // Aggiorna auto esistente
        await this.gestione.updateAuto({ 
          ...this.editingAuto, 
          ...formValue 
        });
        this.message.success('Auto aggiornata con successo');
      } else {
        // Aggiungi nuova auto
        const nuovaAuto = await this.gestione.addAuto(formValue);
        this.message.success('Auto aggiunta con successo');
        // Routing verso MovimentiAuto con il tab "Aggiungi Movimento"
        this.router.navigate([`/admin/auto/${nuovaAuto.id}/movimenti`], { queryParams: { tab: 'aggiungi' } });
      }
      this.handleCancel();
    } catch (error) {
      console.error('Errore nel salvataggio:', error);
      this.message.error('Errore nel salvataggio dell\'auto');
    } finally {
      this.loading = false;
    }
  }

  handleCancel(): void {
    this.isModalVisible = false;
    this.modelli = [];
    this.form.reset({ 
      stato: 'Disponibile',
      dataAcquisto: new Date().toISOString().split('T')[0]
    });
    this.editingAuto = null;
  }

  async deleteAuto(auto: Auto): Promise<void> {
    this.loading = true;
    try {
      await this.gestione.deleteAuto(auto.id);
      this.message.success('Auto eliminata con successo');
    } catch (error) {
      console.error('Errore nell\'eliminazione:', error);
      this.message.error('Errore nell\'eliminazione dell\'auto');
    } finally {
      this.loading = false;
    }
  }

  // ========== GESTIONE VENDITA CON MARGINE ==========

  getMargineNetto(): number {
    const { prezzoVendita, prezzoAcquisto, spese } = this.formMargine.value;
    return prezzoVendita - prezzoAcquisto - (spese || 0);
  }

  private avvisiConfermati = false;

  async confermaVendita(): Promise<void> {
    if (!this.formMargine.valid || !this.autoInVendita) {
      this.message.warning('Compila tutti i campi obbligatori');
      return;
    }

    const v = this.formMargine.value;
    const bloccanti = erroriVendita(v, v.dataVendita, this.autoInVendita.dataAcquisto);
    if (bloccanti.length) {
      this.message.error(bloccanti.join(' '));
      return;
    }
    const avvisi = avvisiVendita(v);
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
      const { prezzoAcquisto, spese, descrizioneSpese, prezzoVendita, dataVendita } = this.formMargine.value;
      
      // Aggiorna lo stato dell'auto a "Venduta"
      let autoAggiornata: Auto;
      if (this.editingAuto) {
        autoAggiornata = await this.gestione.updateAuto({ 
          ...this.autoInVendita, 
          stato: 'Venduta' 
        });
      } else {
        autoAggiornata = await this.gestione.addAuto({ 
          ...this.autoInVendita, 
          stato: 'Venduta' 
        });
      }

      // Crea i movimenti per questa vendita
      const veicoloId = autoAggiornata.id;
      const targa = autoAggiornata.targa;

      // Movimento: Costo Acquisto (solo se non esiste già)
      const costoAcquistoEsistente = this.gestione.getCostoAcquistoByAuto(veicoloId);
      if (prezzoAcquisto > 0 && costoAcquistoEsistente === 0) {
        const movAcquisto: Omit<Movimento, 'id'> = {
          veicoloId,
          veicoloTarga: targa,
          tipo: 'Costo',
          categoria: 'Acquisto',
          descrizione: 'Costo di acquisto del veicolo',
          data: dataVendita,
          importo: prezzoAcquisto
        };
        await this.gestione.addMovimento(movAcquisto);
      }

      // Movimento: Spese aggiuntive (se presenti)
      if (spese && spese > 0) {
        const movSpese: Omit<Movimento, 'id'> = {
          veicoloId,
          veicoloTarga: targa,
          tipo: 'Costo',
          categoria: 'Spese Varie',
          descrizione: descrizioneSpese || 'Spese varie (riparazioni, bolli, ecc.)',
          data: dataVendita,
          importo: spese
        };
        await this.gestione.addMovimento(movSpese);
      }

      // Movimento: Vendita
      const movVendita: Omit<Movimento, 'id'> = {
        veicoloId,
        veicoloTarga: targa,
        tipo: 'Ricavo',
        categoria: 'Vendita',
        descrizione: 'Vendita al cliente finale',
        data: dataVendita,
        importo: prezzoVendita
      };
      await this.gestione.addMovimento(movVendita);

      this.message.success('Vendita registrata con successo');
      this.annullaVendita();
    } catch (error) {
      console.error('Errore nella conferma vendita:', error);
      this.message.error('Errore nel salvataggio della vendita');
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

  // ========== STATISTICHE ==========

  getCountByStato(stato: string): number {
    return this.gestione.getCountByStato(stato);
  }

  getTotaleInventario(): number {
    return this.gestione.getTotaleInventario();
  }

  getCostoAcquistoAuto(veicoloId: number): number {
    return this.gestione.getCostoAcquistoByAuto(veicoloId);
  }

  getCostiAggiuntiviAuto(veicoloId: number): number {
    return this.gestione.getCostiAggiuntivi(veicoloId);
  }

  getTotaleCostiAuto(veicoloId: number): number {
    return this.gestione.getTotaleCostiByAuto(veicoloId);
  }

  getMargineAuto(veicoloId: number): number {
    return this.gestione.getMarginePercentualeByAuto(veicoloId);
  }

  getMargineToaleVendite(): number {
    return this.gestione.margineTotale();
  }

  getGiorniFerma(auto: Auto): number {
    const oggi = new Date();
    const dataAcquisto = new Date(auto.dataAcquisto);
    return Math.floor((oggi.getTime() - dataAcquisto.getTime()) / (1000 * 60 * 60 * 24));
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

  // ========== ORDINAMENTO ==========

  sort(sortField: keyof Auto, value: string | null): void {
    if (value === null) {
      // Reset ordinamento
      this.autoListOrdinata = [];
      return;
    }

    // Prendi la lista attualmente filtrata e ordinala
    const listaBase = this.autoListFiltrate;

    this.autoListOrdinata = [...listaBase].sort((a: Auto, b: Auto) => {
      const valoreA = a[sortField];
      const valoreB = b[sortField];

      // Se sono date, converte in timestamp
      if (sortField === 'dataAcquisto') {
        const dateA = new Date(valoreA as string | Date).getTime();
        const dateB = new Date(valoreB as string | Date).getTime();
        return value === 'ascend' ? dateA - dateB : dateB - dateA;
      }

      // Per stringhe o numeri
      if (typeof valoreA === 'string' && typeof valoreB === 'string') {
        return value === 'ascend' 
          ? valoreA.localeCompare(valoreB) 
          : valoreB.localeCompare(valoreA);
      }

      if (typeof valoreA === 'number' && typeof valoreB === 'number') {
        return value === 'ascend' ? valoreA - valoreB : valoreB - valoreA;
      }

      return 0;
    });
  }

  // ========== RIMOZIONE FILTRI ==========

  rimuoviFiltroStato(): void {
    this.filtroStatoAttivo = null;
    this.autoListOrdinata = [];
  }

  rimuoviFiltroGlobale(): void {
    this.filtroGlobale = '';
    this.applicaFiltroGlobale();
  }
}