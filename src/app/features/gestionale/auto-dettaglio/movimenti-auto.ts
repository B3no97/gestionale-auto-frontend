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
import { NzRadioModule } from 'ng-zorro-antd/radio'; // ← AGGIUNGI QUESTO
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { HttpErrorResponse } from '@angular/common/http';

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
    NzSpinModule
  ],
  templateUrl: './movimenti-auto.html',
  styles: [`
    :host {
      display: block;
      min-height: 100vh;
      background: #f0f2f5;
    }
    .container {
      max-width: 1200px;
      margin: 0 auto;
      padding: 24px;
    }
  `]
})
export class MovimentiAutoComponent implements OnInit {
  private gestioneService = inject(GestioneService);
  private fb = inject(FormBuilder);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private location = inject(Location);
  private message = inject(NzMessageService);

  autoSelezionata: Auto | null = null;
  autoId: number = 0;
  movimenti: Movimento[] = [];
  formMovimento: FormGroup;
  selectedTab = 0;
  loading = false;


    // Filtri
    filtroTipo: 'costo' | 'ricavo' | null = null;
    filtroCategoria: string | null = null;
  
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
  
    readonly CATEGORIE_RICAVI = ['Vendita'];
  
    readonly TUTTE_CATEGORIE = [...this.CATEGORIE_COSTI, ...this.CATEGORIE_RICAVI];
  
    get categorieDisponibili(): string[] {
      return this.TUTTE_CATEGORIE;
    }

    // Converte la stringa dell'input in numero (es. "1.234,56" => 1234.56)
    parserEuro = (value: string): number => {
      if (!value) return 0; // restituisce 0 se l'input è vuoto
      const normalized = value.replace(/\./g, '').replace(',', '.');
      const parsed = parseFloat(normalized);
      return isNaN(parsed) ? 0 : parsed; // restituisce 0 se non è un numero
    };


  constructor() {
    // Inizializza formMovimento
    this.formMovimento = this.fb.group({
      tipo: ['Costo', Validators.required],
      categoria: ['', Validators.required],
      importo: [null, [Validators.required, Validators.min(0.01)]],
      data: [new Date(), Validators.required],
      descrizione: ['']
    });
  }

  tornaIndietro() {
    this.location.back();
  }

ngOnInit() {
  // Recupera l'ID dell'auto dalla route
  this.route.paramMap.subscribe(params => {
    const id = params.get('id');
    if (id) {
      this.autoId = parseInt(id, 10);
      this.caricaAutoEMovimenti();
    }
  });

  // Legge query param per selezionare il tab
  this.route.queryParamMap.subscribe(params => {
    const tab = params.get('tab');
    if (tab === 'aggiungi') {
      // Imposta selectedTab sull’indice del tab “Aggiungi Movimento”
      this.selectedTab = 1; // 0 = Lista Movimenti, 1 = Aggiungi Movimento
    }
  });
}


  async caricaAutoEMovimenti() {
    this.loading = true;
    try {
      // Carica auto
      this.autoSelezionata = this.gestioneService.getAutoById(this.autoId) || null;
      
      if (!this.autoSelezionata) {
        this.message.error('Auto non trovata');
        this.router.navigate(['/auto']);
        return;
      }

      // Carica movimenti specifici per questa auto
      this.movimenti = await this.gestioneService.loadMovimentiByVeicolo(this.autoId);
    } catch (error) {
      console.error('Errore caricamento dati:', error);
      this.message.error('Errore durante il caricamento dei dati');
    } finally {
      this.loading = false;
    }
  }


   getCategoriePerTipo(): string[] {
    const tipo = this.formMovimento.get('tipo')?.value;
    return tipo === 'ricavo' ? this.CATEGORIE_RICAVI : this.CATEGORIE_COSTI;
  }

  onTipoChange(): void {
    // Reset categoria quando cambia tipo
    this.formMovimento.patchValue({ categoria: null });
  }

  async aggiungiMovimento() {
    if (!this.formMovimento.valid || !this.autoSelezionata) {
      this.message.warning('Compila tutti i campi obbligatori');
      return;
    }

    this.loading = true;
    try {
      const formValue = this.formMovimento.value;
      
      // Converti la data in formato ISO string
      const dataISO = formValue.data instanceof Date 
        ? formValue.data.toISOString().split('T')[0]
        : formValue.data;

      const nuovoMovimento: Omit<Movimento, 'id'> = {
        veicoloId: this.autoId,
        veicoloTarga: this.autoSelezionata.targa,
        tipo: formValue.tipo,
        categoria: formValue.categoria,
        descrizione: formValue.descrizione || '',
        data: dataISO,
        importo: formValue.importo
      };

      await this.gestioneService.addMovimento(nuovoMovimento);
      
      this.message.success('Movimento aggiunto con successo');
      this.resetForm();
      this.selectedTab = 0;
      
      // Ricarica i movimenti
      await this.caricaAutoEMovimenti();
    } catch (error) {
      console.error('Errore aggiunta movimento:', error);
      this.message.error('Errore durante l\'aggiunta del movimento');
    } finally {
      this.loading = false;
    }
  }

  async eliminaMovimento(movimento: Movimento) {
    if (!movimento.id) return;

    this.loading = true;
    try {
      await this.gestioneService.deleteMovimento(movimento.id);
      this.message.success('Movimento eliminato con successo');
      
      // Ricarica i movimenti
      await this.caricaAutoEMovimenti();
    } catch (error) {
      console.error('Errore eliminazione movimento:', error);
      this.message.error('Errore durante l\'eliminazione del movimento');
    } finally {
      this.loading = false;
    }
  }

  resetForm() {
    this.formMovimento.reset({
      tipo: 'Costo',
      categoria: '',
      importo: null,
      data: new Date(),
      descrizione: ''
    });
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
    return this.movimenti.some(movimento => movimento.categoria === 'Vendita');
  }
}