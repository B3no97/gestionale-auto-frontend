// marketing.component.ts - VERSIONE COMPLETA CON FIX UPLOAD

import { Component, OnInit, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';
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
import { GestioneService, Auto, CATEGORIE } from '../gestione.service';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { DragDropModule } from '@angular/cdk/drag-drop';


interface AutoConVetrina extends Auto {
  hasVetrina: boolean;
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
  private router = inject(Router);

  autoList: AutoConVetrina[] = [];
  loading = false;
  /** true se l'ultimo caricamento è fallito: la pagina mostra l'errore, non conteggi a zero */
  erroreCaricamento = false;
  /** true dopo il primo caricamento riuscito */
  datiCaricati = false;
  filtroStatoAttivo: string | null = null;
  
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
    console.log('🚀 [NG ON INIT] Caricamento iniziale');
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
    console.log('📥 [LOAD AUTO] Inizio caricamento auto');
    this.loading = true;
    this.erroreCaricamento = false;
    try {
      const auto = await this.gestioneService.loadAuto(true);
      console.log('📥 [LOAD AUTO] Auto caricate:', auto.length);
      
      //const autoDisponibili = auto.filter((a: Auto) => a.stato === 'Disponibile');
      //console.log('📥 [LOAD AUTO] Auto disponibili:', autoDisponibili.length);

      // Richieste a gruppi di 8: con 67 veicoli, tutte insieme possono saturare il backend
      const autoConVetrina: AutoConVetrina[] = [];
      for (let i = 0; i < auto.length; i += 8) {
        const gruppo = await Promise.all(auto.slice(i, i + 8).map(async (a: Auto): Promise<AutoConVetrina> => {
          const vetrina = await this.gestioneService.loadVetrinaByAuto(a.id, true);
          
          if (vetrina) {
            const totaleCosti = this.gestioneService.getTotaleCostiByAuto(a.id);
            
            if (!totaleCosti || totaleCosti <= 0 || !vetrina.prezzoVendita || vetrina.prezzoVendita <= 0) {
              return {
                ...a,
                hasVetrina: true,
                prezzoVendita: vetrina.prezzoVendita,
                marginePercentuale: null,
                margineEuro: null
              };
            }

            const margineEuro = vetrina.prezzoVendita - totaleCosti;
            const marginePerc = Math.round((margineEuro / totaleCosti) * 100 * 100) / 100;

            return {
              ...a,
              hasVetrina: true,
              prezzoVendita: vetrina.prezzoVendita,
              marginePercentuale: marginePerc,
              margineEuro: margineEuro
            };
          }

          return {
            ...a,
            hasVetrina: false,
            prezzoVendita: 0,
            marginePercentuale: null,
            margineEuro: null
          };
        }));
        autoConVetrina.push(...gruppo);
      }

      this.autoList = autoConVetrina;
      this.datiCaricati = true;
      console.log('✅ [LOAD AUTO] Auto caricate con successo:', this.autoList.length);

    } catch (error) {
      console.error('❌ [LOAD AUTO] Errore caricamento auto:', error);
      this.erroreCaricamento = true;
      this.message.error('Errore durante il caricamento delle auto');
    } finally {
      this.loading = false;
    }
  }

  async showModal(auto: Auto): Promise<void> {
    console.log('\n========== APERTURA MODALE ==========');
    console.log('🚀 [SHOW MODAL] Auto selezionata:', auto);
    
    this.editingAuto = auto;
    this.totaleCosti = this.gestioneService.getTotaleCostiByAuto(auto.id);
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
      
      this.immaginePrincipale = indicePrincipale >= 0 
        ? `existing-${indicePrincipale}` 
        : (this.fileList.length > 0 ? this.fileList[0].uid : null);
        
      console.log('📝 [SHOW MODAL] Immagine principale:', this.immaginePrincipale);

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

  calcolaMargine(prezzoVendita: number): void {
    console.log('🧮 [CALCOLA MARGINE] Prezzo:', prezzoVendita, 'Costi:', this.totaleCosti);
    
    if (!prezzoVendita || prezzoVendita <= 0 || !this.totaleCosti || this.totaleCosti <= 0) {
      this.marginePercentuale = null;
      this.margineEuro = null;
      console.log('⚠️ [CALCOLA MARGINE] Dati insufficienti per calcolo');
      return;
    }

    this.margineEuro = prezzoVendita - this.totaleCosti;
    this.marginePercentuale = Math.round((this.margineEuro / this.totaleCosti) * 100 * 100) / 100;
    
    console.log('✅ [CALCOLA MARGINE] Margine Euro:', this.margineEuro);
    console.log('✅ [CALCOLA MARGINE] Margine %:', this.marginePercentuale);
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
    console.log('🟡 [BEFORE UPLOAD] File ricevuto:', file);
    console.log('🟡 [BEFORE UPLOAD] Nome:', file.name);
    console.log('🟡 [BEFORE UPLOAD] Tipo:', file.type);
    console.log('🟡 [BEFORE UPLOAD] Dimensione:', file.size, 'bytes');
    
    const type = file.type ?? '';
    const isJpgOrPng = ['image/jpeg', 'image/png', 'image/webp'].includes(type);

    if (!isJpgOrPng) {
      console.error('❌ [BEFORE UPLOAD] Tipo file non valido:', type);
      this.message.error('Puoi caricare solo file JPG/PNG/WEBP!');
      return false;
    }
    console.log('✅ [BEFORE UPLOAD] Tipo file valido');

    const isLt20M = (file.size ?? 0) / 1024 / 1024 < 20;
    if (!isLt20M) {
      console.error('❌ [BEFORE UPLOAD] File troppo grande:', (file.size ?? 0) / 1024 / 1024, 'MB');
      this.message.error('L\'immagine deve essere inferiore a 20MB!');
      return false;
    }
    console.log('✅ [BEFORE UPLOAD] Dimensione file valida');

    // ✅ FIX: Lancia l'operazione asincrona senza aspettarla
    console.log('🔄 [BEFORE UPLOAD] Avvio processamento asincrono...');
    this.addFileToList(file);

    console.log('🟡 [BEFORE UPLOAD] Ritorno false (blocco upload automatico)\n');
    return false;
  };

  /**
   * ✅ Aggiunge il file alla lista in modo asincrono
   */

  /**
 * ✅ Aggiunge il file alla lista in modo asincrono
 */
  private async addFileToList(file: NzUploadFile): Promise<void> {
    try {
      console.log('🔄 [ADD FILE] Inizio processamento:', file.name);
      console.log('🔄 [ADD FILE] File object:', file);
      console.log('🔄 [ADD FILE] Ha originFileObj?', !!file.originFileObj);
      console.log('🔄 [ADD FILE] File è instance di File?', file instanceof File);
      
      // ✅ FIX: Gestisci sia File nativo che NzUploadFile wrapper
      let fileToProcess: File;
      
      if (file.originFileObj) {
        // Caso 1: È un wrapper NzUploadFile con originFileObj
        console.log('🔄 [ADD FILE] Usando originFileObj');
        fileToProcess = file.originFileObj as File;
      } else if (file instanceof File) {
        // Caso 2: È già un File nativo
        console.log('🔄 [ADD FILE] File è già un oggetto File nativo');
        fileToProcess = file as unknown as File;
      } else {
        console.error('❌ [ADD FILE] Nessun file valido trovato');
        console.error('❌ [ADD FILE] Struttura file:', Object.keys(file));
        return;
      }

      console.log('🔄 [ADD FILE] File da processare:', fileToProcess.name, fileToProcess.size, 'bytes');
      console.log('🔄 [ADD FILE] Generazione anteprima...');
      
      const thumbUrl = await this.getBase64(fileToProcess);
      console.log('✅ [ADD FILE] Anteprima generata');
      
      const newFile: NzUploadFile = {
        uid: file.uid || `rc-upload-${Date.now()}-${Math.random()}`,
        name: file.name,
        status: 'done',
        originFileObj: fileToProcess,
        thumbUrl: thumbUrl,
        type: file.type || fileToProcess.type,
        size: file.size || fileToProcess.size
      };

      this.fileList = [...this.fileList, newFile];
      console.log('✅ [ADD FILE] File aggiunto alla lista:', newFile.name);
      console.log('✅ [ADD FILE] Totale file nella lista:', this.fileList.length);

      // Imposta come principale se è la prima
      if (this.fileList.length === 1) {
        this.immaginePrincipale = newFile.uid;
        console.log('🟢 [ADD FILE] Impostata come immagine principale');
      }

      this.message.success(`${file.name} caricato con successo`);
      console.log('✅ [ADD FILE] Processamento completato\n');
      
    } catch (error) {
      console.error('❌ [ADD FILE] Errore:', error);
      this.message.error('Errore nel caricamento dell\'immagine');
    }
  }


  /**
   * Questo metodo non serve più
   */
  handleUploadChange = (info: any): void => {
    console.log('🔵 [UPLOAD CHANGE] Evento ricevuto (non usato):', info.type);
  };

  private compressImage(file: File, maxWidth: number = 1920, quality: number = 0.85): Promise<Blob> {
    console.log('🗜️ [COMPRESS] Inizio compressione:', file.name);
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e: any) => {
        const img = new Image();
        
        img.onload = () => {
          console.log('🗜️ [COMPRESS] Dimensioni originali:', img.width, 'x', img.height);
          
          let width = img.width;
          let height = img.height;
          
          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }
          
          console.log('🗜️ [COMPRESS] Dimensioni finali:', width, 'x', height);
          
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          
          const ctx = canvas.getContext('2d')!;
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);
          
          canvas.toBlob(
            (blob) => {
              if (blob) {
                console.log('✅ [COMPRESS] Compressione completata. Dimensione:', blob.size / 1024, 'KB');
                resolve(blob);
              } else {
                console.error('❌ [COMPRESS] Errore conversione canvas to blob');
                reject(new Error('Errore conversione canvas to blob'));
              }
            },
            'image/jpeg',
            quality
          );
        };
        
        img.onerror = () => {
          console.error('❌ [COMPRESS] Errore caricamento immagine');
          reject(new Error('Errore caricamento immagine'));
        };
        img.src = e.target.result;
      };
      
      reader.onerror = () => {
        console.error('❌ [COMPRESS] Errore lettura file');
        reject(new Error('Errore lettura file'));
      };
      reader.readAsDataURL(file);
    });
  }

  private getBase64FromBlob(blob: Blob): Promise<string> {
    console.log('🔄 [BASE64 BLOB] Conversione blob in base64');
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onload = () => {
        console.log('✅ [BASE64 BLOB] Conversione completata');
        resolve(reader.result as string);
      };
      reader.onerror = error => {
        console.error('❌ [BASE64 BLOB] Errore:', error);
        reject(error);
      };
    });
  }

  /**
   * Rimuove un file dalla lista
   */
  handleRemove = (file: NzUploadFile): boolean => {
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
    console.log('\n========== SALVATAGGIO ==========');
    console.log('💾 [HANDLE OK] Inizio salvataggio');
    console.log('💾 [HANDLE OK] Auto corrente:', this.editingAuto?.marca, this.editingAuto?.modello);
    
    if (!this.editingAuto) {
      console.error('❌ [HANDLE OK] Nessuna auto selezionata');
      return;
    }

    if (this.marketingForm.invalid) {
      console.warn('⚠️ [HANDLE OK] Form non valido');
      Object.values(this.marketingForm.controls).forEach(c => {
        if (c.invalid) {
          c.markAsDirty();
          c.updateValueAndValidity({ onlySelf: true });
        }
      });
      return;
    }

    if (this.fileList.length === 0) {
      console.warn('⚠️ [HANDLE OK] Nessuna immagine caricata');
      this.message.warning('Carica almeno un\'immagine');
      return;
    }

    if (!this.immaginePrincipale) {
      console.warn('⚠️ [HANDLE OK] Nessuna immagine principale selezionata');
      this.message.warning('Seleziona un\'immagine principale');
      return;
    }

    console.log('💾 [HANDLE OK] FileList:', this.fileList.length, 'immagini');
    console.log('💾 [HANDLE OK] Immagine principale:', this.immaginePrincipale);
    
    this.uploading = true;

    try {
      const formValue = this.marketingForm.value;
      console.log('💾 [HANDLE OK] Valori form:', formValue);

      // Raccoglie solo i file nuovi
      const filesToUpload = this.fileList.filter(f => !f.uid.startsWith('existing-'))
                                        .map(f => f.originFileObj!) as File[];
      
      console.log('💾 [HANDLE OK] File da caricare:', filesToUpload.length);

      if (!this.isEditMode) {
        console.log('➕ [HANDLE OK] Modalità: NUOVA PUBBLICAZIONE');
        await this.gestioneService.salvaAutoVetrinaCompleta(
          this.editingAuto.id,
          formValue.descrizione,
          formValue.prezzoVendita,
          filesToUpload,
          formValue.categoria
        );
        this.message.success('🎉 Auto pubblicata in vetrina con successo!');
      } else {
        console.log('📝 [HANDLE OK] Modalità: MODIFICA');
        
        const nuoveUrl: string[] = [];
        for (let i = 0; i < filesToUpload.length; i++) {
          console.log(`📤 [HANDLE OK] Upload immagine ${i + 1}/${filesToUpload.length}`);
          const url = await this.gestioneService.uploadImmagineAuto(
            this.editingAuto.id,
            filesToUpload[i],
            i
          );
          if (url) {
            nuoveUrl.push(url);
            console.log(`✅ [HANDLE OK] Immagine ${i + 1} caricata:`, url);
          }
        }

        const urlEsistenti = this.fileList
                                .filter(f => f.uid.startsWith('existing-'))
                                .map(f => f.url!);
        
        console.log('💾 [HANDLE OK] URL esistenti:', urlEsistenti.length);
        console.log('💾 [HANDLE OK] URL nuovi:', nuoveUrl.length);
        
        const tutteLeImmagini = [...urlEsistenti, ...nuoveUrl];
        console.log('💾 [HANDLE OK] Totale immagini:', tutteLeImmagini.length);

        const filePrincipale = this.fileList.find(f => f.uid === this.immaginePrincipale)!;
        const urlPrincipale = filePrincipale.url || nuoveUrl[filesToUpload.indexOf(filePrincipale.originFileObj!)];
        
        console.log('💾 [HANDLE OK] URL immagine principale:', urlPrincipale);

        await this.gestioneService.saveAutoVetrina({
          autoId: this.editingAuto.id,
          descrizione: formValue.descrizione,
          prezzoVendita: formValue.prezzoVendita,
          immaginePrincipale: urlPrincipale,
          categoria: formValue.categoria
        });

        await this.gestioneService.saveGalleriaImmagini(this.editingAuto.id, tutteLeImmagini);
        this.message.success('✅ Vetrina aggiornata con successo!');
      }

      console.log('✅ [HANDLE OK] Salvataggio completato');
      this.handleCancel();
      await this.loadAuto();

    } catch (error) {
      console.error('❌ [HANDLE OK] Errore salvataggio:', error);
      this.message.error('Errore: ' + (error as Error).message);
    } finally {
      this.uploading = false;
      console.log('========== FINE SALVATAGGIO ==========\n');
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
    if (this.filtroStatoAttivo === stato) {
      this.filtroStatoAttivo = null;
    } else {
      this.filtroStatoAttivo = stato;
    }
  }

  // Controlla se un filtro è attivo
  isFiltroAttivo(stato: string): boolean {
    return this.filtroStatoAttivo === stato;
  }

  // Getter che restituisce le auto filtrate
  get autoListFiltrate(): AutoConVetrina[] {
    if (!this.filtroStatoAttivo) return this.autoList;
    return this.autoList.filter(a => a.stato === this.filtroStatoAttivo);
  }

  // Ritorna il numero di auto per stato
  getCountByStato(stato: string): number | string {
    // Mai "0" provvisorio: finché i dati non sono arrivati (o se il caricamento è fallito) si mostra un trattino
    if (!this.datiCaricati) return '–';
    return this.autoList.filter(a => a.stato === stato).length;
  }


}