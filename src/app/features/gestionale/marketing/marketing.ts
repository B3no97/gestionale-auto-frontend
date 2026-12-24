// marketing.component.ts - VERSIONE COMPLETA CON FIX UPLOAD

import { Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { NzCardModule } from 'ng-zorro-antd/card';
import { NzTableModule } from 'ng-zorro-antd/table';
import { NzButtonModule } from 'ng-zorro-antd/button';
import { NzIconModule } from 'ng-zorro-antd/icon';
import { NzModalModule } from 'ng-zorro-antd/modal';
import { NzFormModule } from 'ng-zorro-antd/form';
import { NzInputModule } from 'ng-zorro-antd/input';
import { NzInputNumberModule } from 'ng-zorro-antd/input-number';
import { NzSelectModule } from 'ng-zorro-antd/select';
import { NzUploadModule, NzUploadFile } from 'ng-zorro-antd/upload';
import { NzMessageService } from 'ng-zorro-antd/message';
import { NzTagModule } from 'ng-zorro-antd/tag';
import { NzSpinModule } from 'ng-zorro-antd/spin';
import { NzPopconfirmModule } from 'ng-zorro-antd/popconfirm';
import { NzStatisticModule } from 'ng-zorro-antd/statistic';
import { NzAlertModule } from 'ng-zorro-antd/alert';
import { NzDividerModule } from 'ng-zorro-antd/divider';
import { NzSpaceModule } from 'ng-zorro-antd/space';
import { NzToolTipModule } from 'ng-zorro-antd/tooltip';
import { GestioneService, Auto, AutoVetrinaImmagine, CATEGORIE } from '../gestione.service';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { DragDropModule } from '@angular/cdk/drag-drop';


interface AutoConVetrina extends Auto {
  hasVetrina: boolean;
  pubblicata: boolean;
  prezzoVendita?: number;
  marginePercentuale?: number | null;
  margineEuro?: number | null;
}

import { PageHeaderComponent } from '../../../shared/page-header';

import { NzEmptyModule } from 'ng-zorro-antd/empty';

@Component({
  selector: 'app-marketing',
  standalone: true,
  imports: [
    NzEmptyModule,
    PageHeaderComponent,
    CommonModule,
    ReactiveFormsModule,
    NzCardModule,
    NzTableModule,
    NzButtonModule,
    NzIconModule,
    NzModalModule,
    NzFormModule,
    NzInputModule,
    NzInputNumberModule,
    NzSelectModule,
    NzUploadModule,
    NzTagModule,
    NzSpinModule,
    NzPopconfirmModule,
    NzStatisticModule,
    NzAlertModule,
    NzDividerModule,
    NzSpaceModule,
    NzToolTipModule,
    DragDropModule
  ],
  templateUrl: './marketing.html',
  styleUrls: ['./marketing.scss']
})
export class MarketingComponent implements OnInit {
  gestioneService = inject(GestioneService);
  private fb = inject(FormBuilder);
  private message = inject(NzMessageService);
  private route = inject(ActivatedRoute);

  autoList: AutoConVetrina[] = [];
  loading = false;
  /** true se l'ultimo caricamento è fallito: la pagina mostra l'errore, non conteggi a zero */
  erroreCaricamento = false;
  /** true dopo il primo caricamento riuscito */
  datiCaricati = false;
  filtroStatoAttivo: string | null = null;
  filtroPrioritario: 'non-pubblicate' | 'sotto-costo' | null = null;
  
  // Modal
  isModalVisible = false;
  isEditMode = false;
  editingAuto: Auto | null = null;
  marketingForm!: FormGroup;
  
  // Upload
  fileList: NzUploadFile[] = [];
  uploading = false;
  immaginePrincipale: string | null = null;

  // Calcoli
  totaleCosti = 0;
  marginePercentuale: number | null = null;
  margineEuro: number | null = null;

  constructor() {
    console.log('🏗️ [CONSTRUCTOR] Componente Marketing inizializzato');
    this.initForm();
  }

  ngOnInit(): void {
    const filtro = this.route.snapshot.queryParamMap.get('filtro');
    if (filtro === 'non-pubblicate' || filtro === 'sotto-costo') this.filtroPrioritario = filtro;
    this.loadAuto();
  }

  readonly categorie = CATEGORIE;

  initForm(): void {
    console.log('📋 [INIT FORM] Inizializzazione form');
    this.marketingForm = this.fb.group({
      descrizione: ['', [Validators.required, Validators.maxLength(2000)]],
      prezzoVendita: [0, [Validators.required, Validators.min(0)]],
      categoria: ['AUTO', [Validators.required]]
    });

    this.marketingForm.get('prezzoVendita')?.valueChanges.subscribe(prezzo => {
      console.log('💰 [PREZZO CHANGE] Nuovo prezzo:', prezzo);
      this.calcolaMargine(prezzo);
    });
  }

  async loadAuto(): Promise<void> {
    this.loading = true;
    this.erroreCaricamento = false;
    try {
      const [auto, vetrine] = await Promise.all([
        this.gestioneService.loadAuto(true),
        this.gestioneService.loadVetrineGestionale()
      ]);
      // Il calcolo economico usa l'inventario già caricato: manteniamo questo ordine.
      await this.gestioneService.loadMovimenti();

      const vetrinePerAuto = new Map(vetrine.map(vetrina => [vetrina.autoId, vetrina]));
      this.autoList = auto.map(veicolo => {
        const vetrina = vetrinePerAuto.get(veicolo.id);
        const economia = this.gestioneService.getEconomia(veicolo.id);
        return {
          ...veicolo,
          hasVetrina: !!vetrina,
          pubblicata: vetrina?.pubblicata ?? false,
          prezzoVendita: vetrina?.prezzoVendita ?? 0,
          marginePercentuale: (economia?.venduto ? economia.marginalita : economia?.marginalitaAttesa) ?? null,
          margineEuro: (economia?.venduto ? economia.margineRealizzato : economia?.margineAtteso) ?? null
        };
      });
      this.datiCaricati = true;
    } catch (error) {
      console.error('Errore caricamento pubblicazione vetrina:', error);
      this.erroreCaricamento = true;
      this.message.error('Impossibile caricare i dati della vetrina. Riprova.');
    } finally {
      this.loading = false;
    }
  }

  async showModal(auto: Auto): Promise<void> {
    console.log('\n========== APERTURA MODALE ==========');
    console.log('🚀 [SHOW MODAL] Auto selezionata:', auto);
    
    this.editingAuto = auto;
    this.totaleCosti = this.gestioneService.getTotaleCostiByAuto(auto.id) ?? 0;
    console.log('🚀 [SHOW MODAL] Costi totali:', this.totaleCosti);
    
    const vetrina = await this.gestioneService.loadVetrinaByAuto(auto.id);
    console.log('🚀 [SHOW MODAL] Vetrina esistente:', vetrina ? 'SÌ' : 'NO');
    
    if (vetrina) {
      this.isEditMode = true;
      console.log('📝 [SHOW MODAL] Modalità: MODIFICA');
      console.log('📝 [SHOW MODAL] Dati vetrina:', vetrina);
      
      this.marketingForm.patchValue({
        descrizione: vetrina.descrizione,
        prezzoVendita: vetrina.prezzoVendita,
        categoria: vetrina.categoria ?? 'AUTO'
      });

      this.fileList = vetrina.immagini.map((img: any, index: number) => ({
        uid: `existing-${index}`,
        name: img.nomeFile || `immagine_${index}`,
        status: 'done',
        url: img.urlImmagine,
        thumbUrl: img.urlImmagine,
      }));
      
      console.log('📝 [SHOW MODAL] FileList caricata:', this.fileList.length, 'immagini');

      const indicePrincipale = vetrina.immagini.findIndex(
        (img: any) => img.urlImmagine === vetrina.immaginePrincipale
      );
      
      if (indicePrincipale > 0) {
        const [principale] = this.fileList.splice(indicePrincipale, 1);
        this.fileList = [principale, ...this.fileList];
      }
      this.immaginePrincipale = this.fileList[0]?.uid ?? null;

    } else {
      this.isEditMode = false;
      console.log('➕ [SHOW MODAL] Modalità: NUOVA PUBBLICAZIONE');
      
      this.marketingForm.reset({
        descrizione: '',
        prezzoVendita: 0,
        categoria: 'AUTO'
      });
      this.fileList = [];
      this.immaginePrincipale = null;
      console.log('➕ [SHOW MODAL] Form e liste resettati');
    }

    this.marginePercentuale = null;
    this.margineEuro = null;
    this.calcolaMargine(this.marketingForm.get('prezzoVendita')?.value || 0);

    this.isModalVisible = true;
    console.log('✅ [SHOW MODAL] Modale aperta');
    console.log('========== FINE APERTURA MODALE ==========\n');
  }

  handleCancel(): void {
    console.log('🚫 [CANCEL] Chiusura modale');
    this.isModalVisible = false;
    this.editingAuto = null;
    this.isEditMode = false;
    this.fileList = [];
    this.immaginePrincipale = null;
    this.marginePercentuale = null;
    this.margineEuro = null;
  }

  private richiestaMargine = 0;

  async calcolaMargine(prezzoVendita: number): Promise<void> {
    const n = ++this.richiestaMargine;
    this.marginePercentuale = null;
    this.margineEuro = null;
    if (!this.editingAuto || !prezzoVendita || prezzoVendita <= 0) return;
    try {
      const r = await this.gestioneService.simulaMargine({ veicoloId: this.editingAuto.id, prezzoVendita });
      if (n !== this.richiestaMargine) return;
      this.margineEuro = r.margineLordo;
      this.marginePercentuale = r.marginalita;
    } catch (error) {
      console.error('Errore calcolo margine:', error);
    }
  }

  getMargineColor(): string {
    if (this.marginePercentuale === null || this.marginePercentuale === undefined) {
      return '#d9d9d9';
    }
    if (this.marginePercentuale >= 20) return '#1a7f4e';
    if (this.marginePercentuale >= 10) return '#a76200';
    return '#b42318';
  }

  getMargineStatus(): string {
    if (this.marginePercentuale === null || this.marginePercentuale === undefined) {
      return 'N/D';
    }
    if (this.marginePercentuale >= 20) return 'Ottimo';
    if (this.marginePercentuale >= 10) return 'Buono';
    if (this.marginePercentuale >= 0) return 'Basso';
    return 'In perdita';
  }

  formatMargine(valore: number | null | undefined): string {
    return valore === null || valore === undefined ? '-' : valore.toFixed(2);
  }

  formatMarginePercentuale(valore: number | null | undefined): string {
    return valore === null || valore === undefined ? '-' : `${valore.toFixed(2)}%`;
  }

  // ========== UPLOAD IMMAGINI - VERSIONE CORRETTA ==========
  
  /**
   * ✅ Valida il file e lancia l'aggiunta in modo asincrono
   */
  beforeUpload = (file: NzUploadFile): boolean => {
    if (this.uploading) return false;
    const tipiAmmessi = ['image/jpeg', 'image/png', 'image/webp'];
    if (!tipiAmmessi.includes(file.type ?? '')) {
      this.message.error('Puoi caricare solo immagini JPG, PNG o WEBP.');
      return false;
    }
    if (!file.size || file.size > 20 * 1024 * 1024) {
      this.message.error('Ogni immagine deve essere inferiore a 20 MB.');
      return false;
    }
    if (this.fileList.length >= 20) {
      this.message.warning('Puoi inserire al massimo 20 immagini.');
      return false;
    }

    void this.addFileToList(file);
    return false;
  };

  private async addFileToList(file: NzUploadFile): Promise<void> {
    const fileToProcess = (file.originFileObj as File | undefined)
      ?? (file instanceof File ? file as unknown as File : undefined);
    if (!fileToProcess) {
      this.message.error('Impossibile leggere il file selezionato.');
      return;
    }

    try {
      const thumbUrl = await this.getBase64(fileToProcess);
      if (this.fileList.length >= 20) {
        this.message.warning('Puoi inserire al massimo 20 immagini.');
        return;
      }

      const newFile: NzUploadFile = {
        uid: file.uid || `image-${Date.now()}-${this.fileList.length}`,
        name: fileToProcess.name,
        status: 'done',
        originFileObj: fileToProcess,
        thumbUrl,
        type: fileToProcess.type,
        size: fileToProcess.size
      };

      this.fileList = [...this.fileList, newFile];
      if (!this.immaginePrincipale) this.immaginePrincipale = newFile.uid;
    } catch (error) {
      console.error('Errore anteprima immagine:', error);
      this.message.error(`Impossibile elaborare ${fileToProcess.name}.`);
    }
  }

  /**
   * Rimuove un file dalla lista
   */
  handleRemove = (file: NzUploadFile): boolean => {
    if (this.uploading) return false;
    console.log('🔴 [REMOVE] Rimozione file:', file.name);
    console.log('🔴 [REMOVE] UID file:', file.uid);
    console.log('🔴 [REMOVE] FileList prima della rimozione:', this.fileList.length);
    
    this.fileList = this.fileList.filter(f => f.uid !== file.uid);
    
    console.log('🔴 [REMOVE] FileList dopo la rimozione:', this.fileList.length);
    
    if (this.immaginePrincipale === file.uid) {
      console.log('🔴 [REMOVE] Era l\'immagine principale, riassegnazione...');
      this.immaginePrincipale = this.fileList.length > 0 ? this.fileList[0].uid : null;
      console.log('🔴 [REMOVE] Nuova immagine principale:', this.immaginePrincipale);
    }
    
    console.log('🔴 [REMOVE] Fine rimozione\n');
    return true;
  };

  /**
   * Anteprima immagine
   */
  handlePreview = async (file: NzUploadFile): Promise<void> => {
    console.log('🟣 [PREVIEW] Richiesta anteprima per:', file.name);
    console.log('🟣 [PREVIEW] File data:', {
      hasUrl: !!file.url,
      hasThumbUrl: !!file.thumbUrl,
      hasOriginFileObj: !!file.originFileObj
    });
    
    const src = file.url || file.thumbUrl || (file.originFileObj ? await this.getBase64(file.originFileObj) : '');
    
    if (src) {
      console.log('✅ [PREVIEW] Apertura anteprima con src:', src.substring(0, 50) + '...');
      const image = new Image();
      image.src = src;
      const imgWindow = window.open(src);
      imgWindow?.document.write(image.outerHTML);
    } else {
      console.error('❌ [PREVIEW] Nessuna sorgente disponibile per l\'anteprima');
    }
    console.log('🟣 [PREVIEW] Fine anteprima\n');
  };

  /**
   * Converte file in base64
   */
  private getBase64(file: File): Promise<string> {
    console.log('🟠 [GET BASE64] Inizio conversione per:', file.name);
    
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => {
        console.log('✅ [GET BASE64] Conversione completata per:', file.name);
        resolve(reader.result as string);
      };
      reader.onerror = error => {
        console.error('❌ [GET BASE64] Errore conversione:', error);
        reject(error);
      };
    });
  }

  /**
   * Imposta come principale
   */
  impostaComePrincipale(file: NzUploadFile): void {
    if (this.uploading) return;
    console.log('⭐ [SET PRINCIPALE] File selezionato:', file.name);
    console.log('⭐ [SET PRINCIPALE] UID:', file.uid);
    
    const index = this.fileList.indexOf(file);
    console.log('⭐ [SET PRINCIPALE] Indice attuale:', index);
    
    if (index === -1) {
      console.error('❌ [SET PRINCIPALE] File non trovato nella lista');
      return;
    }
    
    // Sposta l'immagine in prima posizione
    const updatedList = [...this.fileList];
    const [removed] = updatedList.splice(index, 1);
    updatedList.unshift(removed);
    
    this.fileList = updatedList;
    this.immaginePrincipale = this.fileList[0].uid;
    
    console.log('✅ [SET PRINCIPALE] Immagine spostata in posizione 0');
    console.log('✅ [SET PRINCIPALE] Nuova immagine principale:', this.immaginePrincipale);
    console.log('⭐ [SET PRINCIPALE] Fine operazione\n');
    
    this.message.success(`"${file.name}" impostata come immagine principale`);
  }

  // ========== DRAG & DROP ==========

  /**
   * ✅ DRAG & DROP MIGLIORATO - Riordina le immagini con feedback visivo
   */
  onDrop(event: CdkDragDrop<NzUploadFile[]>): void {
    if (this.uploading) return;
    console.log('🔄 [DRAG DROP] Evento drop');
    console.log('🔄 [DRAG DROP] Da indice:', event.previousIndex);
    console.log('🔄 [DRAG DROP] A indice:', event.currentIndex);
    
    if (event.previousIndex === event.currentIndex) {
      console.log('⚠️ [DRAG DROP] Nessun movimento effettivo');
      return;
    }

    const updatedList = [...this.fileList];
    
    // ✅ Muovi l'elemento dalla posizione precedente alla nuova
    moveItemInArray(updatedList, event.previousIndex, event.currentIndex);
    
    this.fileList = updatedList;
    
    console.log('✅ [DRAG DROP] Array riordinato');
    console.log('🔄 [DRAG DROP] Nuovo ordine:', this.fileList.map((f, idx) => `${idx + 1}. ${f.name}`));
    
    // ✅ Aggiorna automaticamente l'immagine principale se necessario
    if (event.currentIndex === 0 || event.previousIndex === 0) {
      this.immaginePrincipale = this.fileList[0].uid;
      console.log('✅ [DRAG DROP] Immagine principale aggiornata:', this.immaginePrincipale);
      this.message.success(`"${this.fileList[0].name}" è ora l'immagine principale`);
    } else {
      this.message.success(`Immagine spostata in posizione ${event.currentIndex + 1}`);
    }
    
    console.log('🔄 [DRAG DROP] Fine drop\n');
  }

  /**
   * Ottiene il numero d'ordine di un file
   */
  getFileIndex(file: NzUploadFile): number {
    return this.fileList.indexOf(file) + 1;
  }

  // ========== SALVA ==========
  async handleOk(): Promise<void> {
    if (!this.editingAuto || this.uploading) return;

    if (this.marketingForm.invalid) {
      Object.values(this.marketingForm.controls).forEach(control => {
        control.markAsDirty();
        control.updateValueAndValidity();
      });
      return;
    }
    if (this.fileList.length === 0 || !this.immaginePrincipale) {
      this.message.warning('Aggiungi almeno un’immagine e seleziona quella principale.');
      return;
    }

    this.uploading = true;
    const uploadTemporanei: string[] = [];
    let richiestaSalvataggioAvviata = false;
    let salvataggioConfermato = false;
    try {
      const autoId = this.editingAuto.id;
      const formValue = this.marketingForm.getRawValue();
      const files = [...this.fileList];
      const uidPrincipale = this.immaginePrincipale;
      const immagini: AutoVetrinaImmagine[] = [];

      // Upload limitato a tre richieste concorrenti. Promise.allSettled attende
      // tutti gli upload del gruppo, così la compensazione conosce ogni URL creato.
      for (let offset = 0; offset < files.length; offset += 3) {
        const risultati = await Promise.allSettled(files.slice(offset, offset + 3).map(async (file, indiceBatch) => {
          const ordine = offset + indiceBatch;
          let urlImmagine = file.url;
          const fileOriginale = file.originFileObj as File | undefined;
          if (!urlImmagine) {
            if (!fileOriginale) throw new Error(`File non disponibile: ${file.name}`);
            urlImmagine = await this.gestioneService.uploadImmagineAuto(autoId, fileOriginale, ordine);
            uploadTemporanei.push(urlImmagine);
          }

          return {
            autoId,
            urlImmagine,
            ordine,
            nomeFile: file.name,
            dimensioneBytes: fileOriginale?.size ?? file.size ?? 0
          };
        }));

        const fallimento = risultati.find(
          (risultato): risultato is PromiseRejectedResult => risultato.status === 'rejected'
        );
        if (fallimento) throw fallimento.reason;
        immagini.push(...risultati.map(risultato =>
          (risultato as PromiseFulfilledResult<AutoVetrinaImmagine>).value
        ));
      }

      const indicePrincipale = files.findIndex(file => file.uid === uidPrincipale);
      if (indicePrincipale < 0 || !immagini[indicePrincipale]) {
        throw new Error('Seleziona un’immagine principale valida.');
      }

      richiestaSalvataggioAvviata = true;
      await this.gestioneService.saveAutoVetrina({
        autoId,
        descrizione: String(formValue.descrizione).trim(),
        prezzoVendita: Number(formValue.prezzoVendita),
        categoria: formValue.categoria,
        immaginePrincipale: immagini[indicePrincipale].urlImmagine,
        immagini
      });
      salvataggioConfermato = true;

      this.message.success(this.isEditMode
        ? 'Vetrina aggiornata con successo.'
        : 'Auto pubblicata in vetrina con successo.');
      this.handleCancel();
      await this.loadAuto();
    } catch (error) {
      // Se un upload fallisce prima della richiesta DB, elimina i file già caricati.
      // Su un errore HTTP 4xx il backend ha rifiutato la richiesta; su timeout/5xx
      // non compensiamo alla cieca perché il commit potrebbe essere già avvenuto.
      const status = (error as { status?: number })?.status;
      const richiestaRifiutata = richiestaSalvataggioAvviata && status !== undefined && status >= 400 && status < 500;
      if (!salvataggioConfermato && uploadTemporanei.length && (!richiestaSalvataggioAvviata || richiestaRifiutata)) {
        try {
          await this.gestioneService.deleteUploadedImages(this.editingAuto?.id ?? 0, uploadTemporanei);
        } catch (cleanupError) {
          console.warn('Pulizia degli upload temporanei non completata:', cleanupError);
        }
      }

      console.error('Errore salvataggio vetrina:', error);
      this.message.error((error as { error?: { error?: string } })?.error?.error
        ?? (error instanceof Error ? error.message : 'Errore durante il salvataggio della vetrina.'));
    } finally {
      this.uploading = false;
    }
  }

  // ========== ELIMINA ==========

  async eliminaVetrina(auto: Auto): Promise<void> {
    console.log('🗑️ [ELIMINA] Eliminazione vetrina per auto:', auto.marca, auto.modello);
    this.loading = true;
    try {
      await this.gestioneService.deleteAutoVetrina(auto.id);
      console.log('✅ [ELIMINA] Vetrina eliminata');
      this.message.success('Auto rimossa dalla vetrina');
      await this.loadAuto();
    } catch (error) {
      console.error('❌ [ELIMINA] Errore eliminazione:', error);
      this.message.error('Errore durante l\'eliminazione');
    } finally {
      this.loading = false;
    }
  }

  // ========== FORMATTER ==========

  formattaEuro(value: number | null): string {
    return value != null ? `€ ${value}` : '€ 0';
  }

  parseEuro(value: string | null): number {
    if (!value) return 0;
    return parseFloat(value.replace(/\s*€\s*/g, '')) || 0;
  }

  // ========== GESTIONE FILTRI ==========

  // Imposta o rimuove il filtro per stato
  filtraPerStato(stato: string): void {
    this.filtroPrioritario = null;
    this.filtroStatoAttivo = this.filtroStatoAttivo === stato ? null : stato;
  }

  rimuoviFiltroPrioritario(): void {
    this.filtroPrioritario = null;
    this.filtroStatoAttivo = null;
  }

  get descrizioneFiltroPrioritario(): string {
    return this.filtroPrioritario === 'non-pubblicate'
      ? 'Auto disponibili non pubblicate (incluse bozze e auto senza scheda)'
      : 'Auto disponibili con prezzo pubblicato inferiore ai costi registrati';
  }

  // Controlla se un filtro è attivo
  isFiltroAttivo(stato: string): boolean {
    return this.filtroStatoAttivo === stato;
  }

  /** Data limite inclusiva: tre mesi di calendario, con gestione corretta di fine mese. */
  private get dataLimiteVenditeRecenti(): string {
    const oggi = new Date();
    const meseLimite = new Date(oggi.getFullYear(), oggi.getMonth() - 3, 1);
    const ultimoGiorno = new Date(oggi.getFullYear(), oggi.getMonth() - 2, 0).getDate();
    const giorno = Math.min(oggi.getDate(), ultimoGiorno);
    const anno = meseLimite.getFullYear();
    const mese = String(meseLimite.getMonth() + 1).padStart(2, '0');
    const giornoFormattato = String(giorno).padStart(2, '0');
    return `${anno}-${mese}-${giornoFormattato}`;
  }

  /** Tutte le auto disponibili e solo le vendute con un movimento di vendita recente. */
  get autoListAmmissibili(): AutoConVetrina[] {
    const dataLimite = this.dataLimiteVenditeRecenti;
    return this.autoList.filter(auto => {
      if (auto.stato !== 'Venduta') return true;
      return this.gestioneService.getMovimentiByAuto(auto.id).some(movimento => {
        const categoria = movimento.categoria?.trim().toLocaleLowerCase('it-IT');
        return movimento.tipo === 'Ricavo'
          && (categoria === 'vendita' || categoria === 'vendita con permuta')
          && movimento.data >= dataLimite;
      });
    });
  }

  // Getter che restituisce le auto ammissibili, applicando poi l'eventuale filtro di stato.
  get autoListFiltrate(): AutoConVetrina[] {
    let risultato = this.autoListAmmissibili;
    if (this.filtroPrioritario === 'non-pubblicate') {
      risultato = risultato.filter(a => a.stato === 'Disponibile' && !a.pubblicata);
    } else if (this.filtroPrioritario === 'sotto-costo') {
      risultato = risultato.filter(a => a.stato === 'Disponibile' && a.pubblicata && (a.margineEuro ?? 0) < 0);
    }
    if (this.filtroStatoAttivo) risultato = risultato.filter(a => a.stato === this.filtroStatoAttivo);
    return risultato;
  }

  // Ritorna il numero di auto ammissibili per stato.
  getCountByStato(stato: string): number | string {
    if (!this.datiCaricati) return '–';
    return this.autoListAmmissibili.filter(a => a.stato === stato).length;
  }


}