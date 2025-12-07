import { Component, OnInit, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzInputNumberModule } from 'ng-zorro-antd/input-number';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzTabsModule } from 'ng-zorro-antd/tabs';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzDatePickerModule } from 'ng-zorro-antd/date-picker';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzPageHeaderModule } from 'ng-zorro-antd/page-header';
import { NzSpaceModule } from 'ng-zorro-antd/space';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { FormsModule } from '@angular/forms';
import { GestioneService, Auto, Movimento } from '../gestione.service';
import { NzRadioModule } from 'ng-zorro-antd/radio';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzToolTipModule } from 'ng-zorro-antd/tooltip';
import marcheData from '../../../../assets/car-list.json';

@Component({
  selector: 'movimenti-auto',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule, 
    ReactiveFormsModule,
    NzCardModule, 
    NzTableModule, 
    NzFormModule, 
    NzInputModule,
    NzInputNumberModule,
    NzSelectModule, 
    NzButtonModule,
    NzTabsModule,
    NzTagModule,
    NzDatePickerModule,
    NzIconModule,
    NzPageHeaderModule,
    NzSpaceModule,
    NzPopconfirmModule,
    NzRadioModule,
    NzSpinModule,
    NzModalModule,
    NzDividerModule,
    NzAlertModule,
    NzToolTipModule
  ],
  templateUrl: './movimenti-auto.html',
  styleUrls: ['./movimenti-auto.scss']
})
export class MovimentiAutoComponent implements OnInit {
  private gestioneService = inject(GestioneService);
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  router = inject(Router);
  private location = inject(Location);
  private message = inject(NzMessageService);

  autoSelezionata: Auto | null = null;
  autoId: number = 0;
  movimenti: Movimento[] = [];
  formMovimento: FormGroup;
  formAutoPermuta: FormGroup;
  selectedTab = 0;
  loading = false;

  // Modal per auto in permuta
  isModalAutoPermutaVisible = false;
  autoPermutaAggiunta: Auto | null = null;

  // Dati per auto in permuta
  marche: string[] = [];
  modelli: string[] = [];
  carListData: Array<{ brand: string; models: string[] }> = marcheData;
  anni: number[] = [];
  
  alimentazioniAuto: string[] = [
    'Benzina', 'Diesel', 'GPL', 'Metano', 'Ibrida', 'Elettrica'
  ];
  
  cambio: string[] = [
    'Manuale', 'Automatico', 'Sequenziale', 'Altro'
  ];

  // Categorie
  readonly CATEGORIE_COSTI = [
    'Acquisto',
    'Passaggio/Pratiche amministrative',
    'Manutenzione/Riparazione',
    'Bollo Auto',
    'Revisione',
    'Benzina',
    'Autostrada',
    'Altro'
  ];

  readonly CATEGORIE_RICAVI = ['Vendita', 'Vendita con Permuta', 'Altro'];

  readonly TUTTE_CATEGORIE = [...this.CATEGORIE_COSTI, ...this.CATEGORIE_RICAVI];

  get categorieDisponibili(): string[] {
    return this.TUTTE_CATEGORIE;
  }

  // Converte la stringa dell'input in numero
  parserEuro = (value: string): number => {
    if (!value) return 0;
    const normalized = value.replace(/\./g, '').replace(',', '.');
    const parsed = parseFloat(normalized);
    return isNaN(parsed) ? 0 : parsed;
  };

  constructor() {
    // Inizializza marche
    this.marche = this.carListData.map(m => m.brand).sort((a, b) => a.localeCompare(b));
    
    // Genera anni
    const currentYear = new Date().getFullYear();
    for (let i = currentYear; i >= 1930; i--) {
      this.anni.push(i);
    }

    // Form per aggiungere movimento
    this.formMovimento = this.fb.group({
      tipo: ['costo', Validators.required],
      categoria: ['', Validators.required],
      importo: [null, [Validators.required, Validators.min(0.01)]], // Prezzo vendita Auto A
      data: [new Date(), Validators.required],
      descrizione: [''],
      autoPermutaInfo: [{ value: '', disabled: true }], // Campo readonly
      noteAggiuntive: ['']
    });

    // Form per auto in permuta
    this.formAutoPermuta = this.fb.group({
      marca: [null, Validators.required],
      modello: [null, Validators.required],
      targa: [null, Validators.required],
      annoImmatricolazione: [null, Validators.required],
      alimentazione: [null, Validators.required],
      chilometraggio: [null, [Validators.required, Validators.pattern(/^\d{1,7}$/)]],
      dataAcquisto: [new Date(), Validators.required],
      potenzaKw: [null, Validators.min(1)],
      cilindrataCc: [null],
      cambio: [null]
    });

    // Aggiorna modelli quando cambia marca nel form permuta
    this.formAutoPermuta.get('marca')?.valueChanges.subscribe((marca: string) => {
      this.onMarcaChangePermuta(marca);
    });
  }

  tornaIndietro() {
    this.location.back();
  }

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      const id = params.get('id');
      if (id) {
        this.autoId = parseInt(id, 10);
        this.caricaAutoEMovimenti();
      }
    });

    this.route.queryParamMap.subscribe(params => {
      const tab = params.get('tab');
      if (tab === 'aggiungi') {
        this.selectedTab = 1;
      }
    });

    // Osserva cambiamenti nella categoria
    this.formMovimento.get('categoria')?.valueChanges.subscribe((categoria: string) => {
      this.onCategoriaChange(categoria);
    });

    // Osserva cambiamenti nel tipo di movimento
    this.formMovimento.get('tipo')?.valueChanges.subscribe(() => {
      this.aggiornaValidazioniTipo();
    });
  }

  async caricaAutoEMovimenti() {
    this.loading = true;
    try {
      this.autoSelezionata = this.gestioneService.getAutoById(this.autoId) || null;
      
      if (!this.autoSelezionata) {
        this.message.error('Auto non trovata');
        await this.router.navigate(['/admin/auto']);
        return;
      }

      this.movimenti = await this.gestioneService.loadMovimentiByVeicolo(this.autoId);
      
      // Aggiorna validazioni in base allo stato dell'auto
      this.aggiornaValidazioniTipo();
    } catch (error) {
      console.error('Errore caricamento dati:', error);
      this.message.error('Errore durante il caricamento dei dati');
    } finally {
      this.loading = false;
    }
  }

  // CONTROLLO: Se auto è venduta, non permettere ricavi
  aggiornaValidazioniTipo(): void {
    if (this.autoSelezionata?.stato === 'Venduta') {
      const tipoControl = this.formMovimento.get('tipo');
      if (tipoControl?.value === 'ricavo') {
        tipoControl.patchValue('costo');
      }
    }
  }

  // CONTROLLO: Verifica se il tipo ricavo può essere selezionato
  isPuoSelezionareRicavo(): boolean {
    return this.autoSelezionata?.stato !== 'Venduta';
  }

  getCategoriePerTipo(): string[] {
    const tipo = this.formMovimento.get('tipo')?.value;
    return tipo === 'ricavo' ? this.CATEGORIE_RICAVI : this.CATEGORIE_COSTI;
  }

  onTipoChange(): void {
    this.formMovimento.patchValue({ categoria: null });
  }

  onCategoriaChange(categoria: string): void {
    const valorePermutaCtrl = this.formMovimento.get('valoreAutoPermuta');
    const autoPermutaInfoCtrl = this.formMovimento.get('autoPermutaInfo');
    
    if (categoria === 'Vendita con Permuta') {
      // Rendi obbligatori i campi per permuta
      valorePermutaCtrl?.setValidators([Validators.required, Validators.min(1)]);
      autoPermutaInfoCtrl?.setValidators([Validators.required]);
      
      // Reset
      this.autoPermutaAggiunta = null;
      this.formMovimento.patchValue({ 
        autoPermutaInfo: '',
        valoreAutoPermuta: null,
        noteAggiuntive: ''
      });
    } else {
      // Rimuovi validazioni
      valorePermutaCtrl?.clearValidators();
      autoPermutaInfoCtrl?.clearValidators();
      
      this.autoPermutaAggiunta = null;
      this.formMovimento.patchValue({
        autoPermutaInfo: '',
        valoreAutoPermuta: null,
        noteAggiuntive: ''
      });
    }
    
    valorePermutaCtrl?.updateValueAndValidity();
    autoPermutaInfoCtrl?.updateValueAndValidity();
  }

  // Controlla se la categoria selezionata è "Vendita con Permuta"
  isVenditaConPermuta(): boolean {
    return this.formMovimento.get('categoria')?.value === 'Vendita con Permuta';
  }

  // Modal per aggiungere auto in permuta
  showModalAutoPermuta(): void {
    const dataMovimento = this.formMovimento.get('data')?.value;
    this.formAutoPermuta.reset({
      stato: 'Disponibile',
      dataAcquisto: dataMovimento instanceof Date ? dataMovimento : new Date()
    });
    this.modelli = [];
    this.isModalAutoPermutaVisible = true;
  }

  handleCancelAutoPermuta(): void {
    this.isModalAutoPermutaVisible = false;
    this.formAutoPermuta.reset();
    this.modelli = [];
  }

  async handleOkAutoPermuta(): Promise<void> {
    if (!this.formAutoPermuta.valid) {
      Object.values(this.formAutoPermuta.controls).forEach(c => {
        c.markAsDirty();
        c.updateValueAndValidity();
      });
      return;
    }

    this.loading = true;
    try {
      const formValue = this.formAutoPermuta.value;
      const nuovaAuto = await this.gestioneService.addAuto({
        ...formValue,
        stato: 'Disponibile'
      });

      // Salva l'auto permutata
      this.autoPermutaAggiunta = nuovaAuto;

      // Aggiorna il campo info con i dati dell'auto
      const infoAuto = `${nuovaAuto.marca} ${nuovaAuto.modello} - Targa: ${nuovaAuto.targa} (Anno: ${nuovaAuto.annoImmatricolazione})`;
      this.formMovimento.patchValue({ autoPermutaInfo: infoAuto });

      this.message.success(`Auto in permuta "${nuovaAuto.marca} ${nuovaAuto.modello}" aggiunta con successo`);
      this.handleCancelAutoPermuta();
    } catch (error) {
      console.error('Errore aggiunta auto permuta:', error);
      this.message.error('Errore durante l\'aggiunta dell\'auto in permuta');
    } finally {
      this.loading = false;
    }
  }

  onMarcaChangePermuta(marca: string): void {
    if (!marca) {
      this.modelli = [];
      this.formAutoPermuta.patchValue({ modello: null }, { emitEvent: false });
      return;
    }

    const carBrand = this.carListData.find(c => c.brand === marca);
    if (carBrand && carBrand.models) {
      this.modelli = [...carBrand.models].sort((a, b) => a.localeCompare(b));
    } else {
      this.modelli = [];
    }
    
    const currentModello = this.formAutoPermuta.get('modello')?.value;
    if (currentModello && !this.modelli.includes(currentModello)) {
      this.formAutoPermuta.patchValue({ modello: null }, { emitEvent: false });
    }
  }

  /*
  async aggiungiMovimento() {
    if (!this.formMovimento.valid || !this.autoSelezionata?.id) {
      this.message.warning('Compila tutti i campi obbligatori');
      return;
    }

    // CONTROLLO: Se auto venduta, non permettere ricavi
    if (this.autoSelezionata.stato === 'Venduta' && this.formMovimento.get('tipo')?.value === 'ricavo') {
      this.message.error('Non puoi aggiungere ricavi per un\'auto già venduta');
      return;
    }

    this.loading = true;
    try {
      const formValue = this.formMovimento.value;
      
      let dataISO: string;
      if (formValue.data instanceof Date) {
        dataISO = formValue.data.toISOString().split('T')[0];
      } else if (typeof formValue.data === 'string') {
        dataISO = formValue.data;
      } else {
        dataISO = new Date().toISOString().split('T')[0];
      }

      let descrizione = formValue.descrizione || '';
      
      // ========== GESTIONE VENDITA CON PERMUTA ==========
      if (formValue.categoria === 'Vendita con Permuta') {
        if (!this.autoPermutaAggiunta?.id) {
          this.message.error('Devi prima aggiungere l\'auto ricevuta in permuta');
          this.loading = false;
          return;
        }

        const prezzoVendita = formValue.importo; // Es: €15.000
        const valorePermuta = formValue.valoreAutoPermuta; // Es: €6.000
        const differenzaContanti = prezzoVendita - valorePermuta; // Es: €9.000

        // Validazioni
        if (!valorePermuta || valorePermuta <= 0) {
          this.message.error('Inserisci il valore dell\'auto ricevuta in permuta');
          this.loading = false;
          return;
        }

        if (valorePermuta > prezzoVendita) {
          this.message.error('Il valore della permuta non può superare il prezzo di vendita');
          this.loading = false;
          return;
        }

        // 1. MOVIMENTO ACQUISTO AUTO IN PERMUTA (Costo con valore concordato)
        const movimentoAcquistoPermuta: Omit<Movimento, 'id'> = {
          veicoloId: this.autoPermutaAggiunta.id,
          veicoloTarga: this.autoPermutaAggiunta.targa,
          tipo: 'Costo',
          categoria: 'Acquisto',
          descrizione: `Acquisto tramite permuta con ${this.autoSelezionata.marca} ${this.autoSelezionata.modello} (${this.autoSelezionata.targa})\nPrezzo vendita auto ceduta: €${prezzoVendita.toFixed(2)}\nValore permuta concordato: €${valorePermuta.toFixed(2)}\nDifferenza in contanti: €${differenzaContanti.toFixed(2)}\nID Auto Venduta: ${this.autoId}`,
          data: dataISO,
          importo: valorePermuta // ✅ VALORE CONCORDATO DELLA PERMUTA
        };
        await this.gestioneService.addMovimento(movimentoAcquistoPermuta);

        // 2. Costruisci descrizione completa per la VENDITA
        const dettagliPermuta = [
          `Auto ricevuta in permuta: ${this.autoPermutaAggiunta.marca} ${this.autoPermutaAggiunta.modello} (${this.autoPermutaAggiunta.targa}) - ID: ${this.autoPermutaAggiunta.id}`,
          `Valore permuta concordato: €${valorePermuta.toFixed(2)}`,
          `Differenza in contanti: €${differenzaContanti.toFixed(2)}`,
          formValue.noteAggiuntive ? `Note: ${formValue.noteAggiuntive}` : ''
        ].filter(Boolean).join('\n');
        
        descrizione = descrizione 
          ? `${descrizione}\n\n${dettagliPermuta}`
          : dettagliPermuta;
      }

      // Crea movimento principale (vendita o altro)
      const nuovoMovimento: Omit<Movimento, 'id'> = {
        veicoloId: this.autoId,
        veicoloTarga: this.autoSelezionata.targa,
        tipo: formValue.tipo === 'ricavo' ? 'Ricavo' : 'Costo',
        categoria: formValue.categoria,
        descrizione: descrizione,
        data: dataISO,
        importo: formValue.importo
      };

      await this.gestioneService.addMovimento(nuovoMovimento);

      // Se è una vendita (normale o con permuta), aggiorna stato auto
      if (formValue.categoria === 'Vendita' || formValue.categoria === 'Vendita con Permuta') {
        await this.gestioneService.updateAuto({
          ...this.autoSelezionata,
          stato: 'Venduta'
        });
      }
      
      this.message.success('Movimento aggiunto con successo');
      this.resetForm();
      this.selectedTab = 0;
      
      await this.caricaAutoEMovimenti();
    } catch (error) {
      console.error('Errore aggiunta movimento:', error);
      this.message.error('Errore durante l\'aggiunta del movimento');
    } finally {
      this.loading = false;
    }
  }*/

  async eliminaMovimento(movimento: Movimento) {
    if (!movimento.id) return;

    this.loading = true;
    try {
      // CONTROLLO: Se elimino una vendita, riporta auto a "Disponibile"
      const isVendita = movimento.categoria === 'Vendita' || movimento.categoria === 'Vendita con Permuta';
      
      await this.gestioneService.deleteMovimento(movimento.id);

      if (isVendita && this.autoSelezionata) {
        await this.gestioneService.updateAuto({
          ...this.autoSelezionata,
          stato: 'Disponibile'
        });
        this.message.success('Movimento eliminato e auto riportata a "Disponibile"');
      } else {
        this.message.success('Movimento eliminato con successo');
      }
      
      await this.caricaAutoEMovimenti();
    } catch (error) {
      console.error('Errore eliminazione movimento:', error);
      this.message.error('Errore durante l\'eliminazione del movimento');
    } finally {
      this.loading = false;
    }
  }

  // Estrae ID auto permuta dalla descrizione del movimento
  getAutoPermutaIdDaMovimento(movimento: Movimento): number | null {
    if (movimento.categoria !== 'Vendita con Permuta') return null;
    
    const match = movimento.descrizione?.match(/ID:\s*(\d+)/);
    return match ? parseInt(match[1], 10) : null;
  }

  // Naviga all'auto ricevuta in permuta
  vaiAdAutoPermuta(movimento: Movimento): void {
    const autoPermutaId = this.getAutoPermutaIdDaMovimento(movimento);
    if (autoPermutaId && autoPermutaId > 0) {
      this.router.navigate(['/admin/auto', autoPermutaId, 'movimenti']);
    } else {
      this.message.warning('ID auto in permuta non trovato');
    }
  }

  // Naviga all'auto appena aggiunta in permuta
  vaiAdAutoPermutaAggiunta(): void {
    if (this.autoPermutaAggiunta?.id) {
      this.router.navigate(['/admin/auto', this.autoPermutaAggiunta.id, 'movimenti']);
    }
  }

  resetForm() {
    this.formMovimento.reset({
      tipo: 'costo',
      categoria: '',
      importo: null,
      valoreAutoPermuta: null,
      data: new Date(),
      descrizione: '',
      autoPermutaInfo: '',
      noteAggiuntive: ''
    });
    this.autoPermutaAggiunta = null;
  }

  // ========== CALCOLI ==========

  getCostoAcquisto(): number {
    return this.gestioneService.getCostoAcquistoByAuto(this.autoId);
  }

  getCostiAggiuntivi(): number {
    return this.gestioneService.getCostiAggiuntivi(this.autoId);
  }

  getTotaleCosti(): number {
    return this.gestioneService.getTotaleCostiByAuto(this.autoId);
  }

  getTotaleRicavi(): number {
    return this.gestioneService.getTotaleRicaviByAuto(this.autoId);
  }

  getMargineNetto(): number {
    return this.gestioneService.getMargineNettoByAuto(this.autoId);
  }

  getMarginePercentuale(): number {
    return this.gestioneService.getMarginePercentualeByAuto(this.autoId);
  }

  calcolaROI(): string {
    const costiTotali = this.getTotaleCosti();
    
    if (costiTotali === 0) return '0.00';
    
    const roi = (this.getMargineNetto() / costiTotali) * 100;
    return roi.toFixed(2);
  }

  contaCosti(): number {
    return this.movimenti.filter(m => m.tipo === 'Costo').length;
  }

  contaRicavi(): number {
    return this.movimenti.filter(m => m.tipo === 'Ricavo').length;
  }

  // ========== HELPER ==========

  getStatoColor(): string {
    if (!this.autoSelezionata) return 'default';
    return this.autoSelezionata.stato === 'Disponibile' ? 'success' : 'default';
  }

  formatDate(dateString: string): string {
    const date = new Date(dateString);
    return date.toLocaleDateString('it-IT');
  }

  getMovimentoColor(tipo: string): string {
    return tipo === 'Costo' ? 'red' : 'green';
  }

  getTotaleCostiAuto(veicoloId: number): number {
    return this.gestioneService.getTotaleCostiByAuto(veicoloId);
  }

  hasVenditaMovimento(): boolean {
    return this.movimenti.some(movimento => 
      movimento.categoria === 'Vendita' || movimento.categoria === 'Vendita con Permuta'
    );
  }

  // Aggiungi questo metodo al MovimentiAutoComponent

  async aggiungiMovimento() {
    if (!this.formMovimento.valid || !this.autoSelezionata?.id) {
      this.message.warning('Compila tutti i campi obbligatori');
      return;
    }

    if (this.autoSelezionata.stato === 'Venduta' && this.formMovimento.get('tipo')?.value === 'ricavo') {
      this.message.error('Non puoi aggiungere ricavi per un\'auto già venduta');
      return;
    }

    this.loading = true;
    try {
      const formValue = this.formMovimento.value;
      
      let dataISO: string;
      if (formValue.data instanceof Date) {
        dataISO = formValue.data.toISOString().split('T')[0];
      } else if (typeof formValue.data === 'string') {
        dataISO = formValue.data;
      } else {
        dataISO = new Date().toISOString().split('T')[0];
      }

      let descrizione = formValue.descrizione || '';
      
      // ========== GESTIONE VENDITA CON PERMUTA ==========
      if (formValue.categoria === 'Vendita con Permuta') {
        if (!this.autoPermutaAggiunta?.id) {
          this.message.error('Devi prima aggiungere l\'auto ricevuta in permuta');
          this.loading = false;
          return;
        }

        const prezzoVendita = formValue.importo;

        // 2. MOVIMENTO VENDITA AUTO CEDUTA
        const dettagliPermuta = [
          `Auto ricevuta in permuta: ${this.autoPermutaAggiunta.marca} ${this.autoPermutaAggiunta.modello} (${this.autoPermutaAggiunta.targa}) - ID: ${this.autoPermutaAggiunta.id}`,
          formValue.noteAggiuntive ? `Note: ${formValue.noteAggiuntive}` : ''
        ].filter(Boolean).join('\n');
        
        descrizione = descrizione 
          ? `${descrizione}\n\n${dettagliPermuta}`
          : dettagliPermuta;

        const nuovoMovimentoVendita: Omit<Movimento, 'id'> = {
          veicoloId: this.autoId,
          veicoloTarga: this.autoSelezionata.targa,
          tipo: 'Ricavo',
          categoria: 'Vendita con Permuta',
          descrizione: descrizione,
          data: dataISO,
          importo: prezzoVendita
        };

        const movVenditaCreato = await this.gestioneService.addMovimento(nuovoMovimentoVendita);

        // 3. CREA TRANSAZIONE PERMUTA
        await this.gestioneService.addTransazionePermuta({
          autoVendutaId: this.autoId,
          autoRicevutaId: this.autoPermutaAggiunta.id,
          movimentoVenditaId: movVenditaCreato.id!,
          dataTransazione: dataISO,
          prezzoVendita: prezzoVendita,
        });

        // 4. AGGIORNA STATO AUTO VENDUTA
        await this.gestioneService.updateAuto({
          ...this.autoSelezionata,
          stato: 'Venduta'
        });
        
        this.message.success('Transazione di permuta registrata con successo');
        this.resetForm();
        
        // NAVIGA ALLA VISTA CONDIVISA DELLA PERMUTA
        const transazione = this.gestioneService.getTransazioneByAutoVenduta(this.autoId);
        if (transazione) {
          await this.router.navigate(['/admin/permute', transazione.id]);
        }
        
        return;
      }

      // ========== MOVIMENTI NORMALI ==========
      const nuovoMovimento: Omit<Movimento, 'id'> = {
        veicoloId: this.autoId,
        veicoloTarga: this.autoSelezionata.targa,
        tipo: formValue.tipo === 'ricavo' ? 'Ricavo' : 'Costo',
        categoria: formValue.categoria,
        descrizione: descrizione,
        data: dataISO,
        importo: formValue.importo
      };

      await this.gestioneService.addMovimento(nuovoMovimento);

      if (formValue.categoria === 'Vendita') {
        await this.gestioneService.updateAuto({
          ...this.autoSelezionata,
          stato: 'Venduta'
        });
      }
      
      this.message.success('Movimento aggiunto con successo');
      this.resetForm();
      this.selectedTab = 0;
      
      await this.caricaAutoEMovimenti();
    } catch (error) {
      console.error('Errore aggiunta movimento:', error);
      this.message.error('Errore durante l\'aggiunta del movimento');
    } finally {
      this.loading = false;
    }
  }
}