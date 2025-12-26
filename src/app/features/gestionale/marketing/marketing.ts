// marketing.component.ts - VERSIONE COMPLETA CORRETTA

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
import { GestioneService, Auto } from '../gestione.service';
import { CdkDragDrop, moveItemInArray } from '@angular/cdk/drag-drop';
import { DragDropModule } from '@angular/cdk/drag-drop';


interface AutoConVetrina extends Auto {
  hasVetrina: boolean;
  prezzoVendita?: number;
  marginePercentuale?: number | null;
  margineEuro?: number | null;
}

@Component({
  selector: 'app-marketing',
  standalone: true,
  imports: [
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
    this.initForm();
  }

  ngOnInit(): void {
    this.loadAuto();
  }

  initForm(): void {
    this.marketingForm = this.fb.group({
      descrizione: ['', [Validators.required, Validators.maxLength(2000)]],
      prezzoVendita: [0, [Validators.required, Validators.min(0)]]
    });

    this.marketingForm.get('prezzoVendita')?.valueChanges.subscribe(prezzo => {
      this.calcolaMargine(prezzo);
    });
  }

  async loadAuto(): Promise<void> {
    this.loading = true;
    try {
      const auto = await this.gestioneService.loadAuto();
      const autoDisponibili = auto.filter((a: Auto) => a.stato === 'Disponibile');

      const autoConVetrina = await Promise.all(
        autoDisponibili.map(async (a: Auto) => {
          const vetrina = await this.gestioneService.loadVetrinaByAuto(a.id);
          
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
        })
      );

      this.autoList = autoConVetrina;

    } catch (error) {
      console.error('Errore caricamento auto:', error);
      this.message.error('Errore durante il caricamento delle auto');
    } finally {
      this.loading = false;
    }
  }

  async showModal(auto: Auto): Promise<void> {
    this.editingAuto = auto;
    this.totaleCosti = this.gestioneService.getTotaleCostiByAuto(auto.id);
    
    const vetrina = await this.gestioneService.loadVetrinaByAuto(auto.id);
    
    if (vetrina) {
      this.isEditMode = true;
      
      this.marketingForm.patchValue({
        descrizione: vetrina.descrizione,
        prezzoVendita: vetrina.prezzoVendita
      });

      this.fileList = vetrina.immagini.map((img: any, index: number) => ({
        uid: `existing-${index}`,
        name: img.nomeFile || `immagine_${index}`,
        status: 'done',
        url: img.urlImmagine,
        thumbUrl: img.urlImmagine,
      }));

      const indicePrincipale = vetrina.immagini.findIndex(
        (img: any) => img.urlImmagine === vetrina.immaginePrincipale
      );
      
      this.immaginePrincipale = indicePrincipale >= 0 
        ? `existing-${indicePrincipale}` 
        : (this.fileList.length > 0 ? this.fileList[0].uid : null);

    } else {
      this.isEditMode = false;
      
      this.marketingForm.reset({
        descrizione: '',
        prezzoVendita: 0
      });
      this.fileList = [];
      this.immaginePrincipale = null;
    }

    this.marginePercentuale = null;
    this.margineEuro = null;
    this.calcolaMargine(this.marketingForm.get('prezzoVendita')?.value || 0);

    this.isModalVisible = true;
  }

  handleCancel(): void {
    this.isModalVisible = false;
    this.editingAuto = null;
    this.isEditMode = false;
    this.fileList = [];
    this.immaginePrincipale = null;
    this.marginePercentuale = null;
    this.margineEuro = null;
  }

  calcolaMargine(prezzoVendita: number): void {
    if (!prezzoVendita || prezzoVendita <= 0 || !this.totaleCosti || this.totaleCosti <= 0) {
      this.marginePercentuale = null;
      this.margineEuro = null;
      return;
    }

    this.margineEuro = prezzoVendita - this.totaleCosti;
    this.marginePercentuale = Math.round((this.margineEuro / this.totaleCosti) * 100 * 100) / 100;
  }

  getMargineColor(): string {
    if (this.marginePercentuale === null || this.marginePercentuale === undefined) {
      return '#d9d9d9';
    }
    if (this.marginePercentuale >= 20) return '#52c41a';
    if (this.marginePercentuale >= 10) return '#faad14';
    return '#ff4d4f';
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

  handleUploadChange = (event: any): void => {
    if (event.fileList) {
      this.fileList = event.fileList;
    }
  };

  // ✅ FIX DEFINITIVO: Comprimi e aggiorna l'array correttamente
  beforeUpload = (file: NzUploadFile): boolean => {
    const isJpgOrPng = file.type === 'image/jpeg' || 
                       file.type === 'image/png' || 
                       file.type === 'image/webp';
    if (!isJpgOrPng) {
      this.message.error('Puoi caricare solo file JPG/PNG/WEBP!');
      return false;
    }

    const isLt20M = file.size! / 1024 / 1024 < 20;
    if (!isLt20M) {
      this.message.error('L\'immagine deve essere inferiore a 20MB!');
      return false;
    }

    // ✅ Comprimi SUBITO in modo asincrono ma NON bloccare l'aggiunta
    if (file.originFileObj) {
      file.status = 'uploading';
      
      this.compressImage(file.originFileObj, 1920)
        .then(compressed => {
          file['compressedBlob'] = compressed;
          return this.getBase64FromBlob(compressed);
        })
        .then(base64 => {
          // ✅ Trova il file nell'array e aggiornalo
          const index = this.fileList.findIndex(f => f.uid === file.uid);
          if (index !== -1) {
            this.fileList[index].thumbUrl = base64;
            this.fileList[index].url = base64;
            this.fileList[index].status = 'done';
            
            // ✅ Forza il change detection
            this.fileList = [...this.fileList];
            
            console.log('✅ Immagine compressa:', file.name, 
              'Originale:', (file.size! / 1024).toFixed(0) + 'KB',
              'Compressa:', (file['compressedBlob'].size / 1024).toFixed(0) + 'KB');
          }
        })
        .catch(error => {
          console.error('❌ Errore compressione:', error);
          this.message.error('Errore durante la compressione');
          // Rimuovi il file se fallisce
          this.fileList = this.fileList.filter(f => f.uid !== file.uid);
        });
    }

    // ✅ Imposta la prima come principale
    if (this.fileList.length === 0) {
      this.immaginePrincipale = file.uid;
    }

    return false; // Blocca l'upload automatico
  };

  private compressImage(file: File, maxWidth: number = 1920, quality: number = 0.85): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e: any) => {
        const img = new Image();
        
        img.onload = () => {
          let width = img.width;
          let height = img.height;
          
          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }
          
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
                resolve(blob);
              } else {
                reject(new Error('Errore conversione canvas to blob'));
              }
            },
            'image/jpeg',
            quality
          );
        };
        
        img.onerror = () => reject(new Error('Errore caricamento immagine'));
        img.src = e.target.result;
      };
      
      reader.onerror = () => reject(new Error('Errore lettura file'));
      reader.readAsDataURL(file);
    });
  }

  private getBase64FromBlob(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(blob);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  }

  handleRemove = (file: NzUploadFile): boolean => {
    this.fileList = this.fileList.filter(f => f.uid !== file.uid);
    
    if (this.immaginePrincipale === file.uid) {
      this.immaginePrincipale = this.fileList.length > 0 ? this.fileList[0].uid : null;
    }
    
    return true;
  };

  handlePreview = async (file: NzUploadFile): Promise<void> => {
    if (!file.url && !file['preview']) {
      file['preview'] = await this.getBase64(file.originFileObj!);
    }
    const image = new Image();
    image.src = file.url || file['preview']!;
    const imgWindow = window.open(file.url || file['preview']);
    imgWindow?.document.write(image.outerHTML);
  };

  private getBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = error => reject(error);
    });
  }

  impostaComePrincipale(file: NzUploadFile): void {
    const index = this.fileList.indexOf(file);
    if (index === -1) return;
    
    // ✅ Sposta l'immagine in prima posizione
    const updatedList = [...this.fileList];
    const [removed] = updatedList.splice(index, 1);
    updatedList.unshift(removed);
    
    this.fileList = updatedList;
    this.immaginePrincipale = this.fileList[0].uid;
    
    this.message.success(`"${file.name}" impostata come immagine principale`);
  }

  // ========== DRAG & DROP ==========

  /**
   * ✅ DRAG & DROP OTTIMIZZATO - Riordina le immagini
   */
  onDrop(event: CdkDragDrop<NzUploadFile[]>): void {
    if (event.previousIndex === event.currentIndex) {
      return; // Nessun movimento
    }

    // ✅ Clona l'array per evitare mutazioni
    const updatedList = [...this.fileList];
    moveItemInArray(updatedList, event.previousIndex, event.currentIndex);
    this.fileList = updatedList;
    
    // ✅ Aggiorna automaticamente l'immagine principale se necessario
    if (event.currentIndex === 0 || event.previousIndex === 0) {
      this.immaginePrincipale = this.fileList[0].uid;
      this.message.info(`Immagine principale aggiornata: ${this.fileList[0].name}`);
    } else {
      this.message.info('Ordine aggiornato');
    }
    
    console.log('📦 Immagine spostata da', event.previousIndex, 'a', event.currentIndex);
  }

  /**
   * Ottiene il numero d'ordine di un file
   */
  getFileIndex(file: NzUploadFile): number {
    return this.fileList.indexOf(file) + 1;
  }

  // ========== SALVA ==========

  async handleOk(): Promise<void> {
    console.log('🚀 Inizio pubblicazione...');
    console.log('📊 Stato iniziale:', {
      isEditMode: this.isEditMode,
      fileListLength: this.fileList.length,
      immaginePrincipale: this.immaginePrincipale
    });
    
    if (!this.editingAuto) {
      console.error('❌ Nessuna auto selezionata');
      return;
    }

    if (this.marketingForm.invalid) {
      console.error('❌ Form non valido');
      Object.values(this.marketingForm.controls).forEach(control => {
        if (control.invalid) {
          control.markAsDirty();
          control.updateValueAndValidity({ onlySelf: true });
        }
      });
      return;
    }

    if (this.fileList.length === 0) {
      console.error('❌ Nessuna immagine nella lista');
      this.message.warning('Carica almeno un\'immagine');
      return;
    }

    if (!this.immaginePrincipale) {
      console.error('❌ Nessuna immagine principale selezionata');
      this.message.warning('Seleziona un\'immagine principale');
      return;
    }

    this.uploading = true;

    try {
      const formValue = this.marketingForm.value;

      // ✅ CASO 1: NUOVA PUBBLICAZIONE
      if (!this.isEditMode) {
        console.log('📝 Modalità: NUOVA PUBBLICAZIONE');
        
        const files: File[] = [];
        
        for (let i = 0; i < this.fileList.length; i++) {
          const file = this.fileList[i];
          console.log(`🔍 Elaborazione file ${i + 1}:`, {
            uid: file.uid,
            name: file.name,
            hasCompressedBlob: !!file['compressedBlob'],
            hasOriginFileObj: !!file.originFileObj,
            isFile: file instanceof File
          });
          
          let fileToAdd: File;
          
          // ✅ Prima opzione: Blob compresso già pronto
          if (file['compressedBlob']) {
            fileToAdd = new File(
              [file['compressedBlob']], 
              file.name || `image_${i}.jpg`, 
              { type: 'image/jpeg' }
            );
            console.log(`✅ Usato Blob compresso per ${file.name}`);
          } 
          // Seconda opzione: Comprimi originFileObj
          else if (file.originFileObj) {
            console.log(`⚠️ Comprimo al volo: ${file.name}`);
            const compressed = await this.compressImage(file.originFileObj);
            fileToAdd = new File(
              [compressed], 
              file.originFileObj.name || `image_${i}.jpg`, 
              { type: 'image/jpeg' }
            );
          } 
          // Terza opzione: File nativo
          else if (file instanceof File) {
            console.log(`⚠️ File nativo, comprimo: ${file.name}`);
            const compressed = await this.compressImage(file);
            fileToAdd = new File(
              [compressed], 
              file.name || `image_${i}.jpg`, 
              { type: 'image/jpeg' }
            );
          } 
          // ❌ Caso impossibile
          else {
            console.error('❌ File non valido:', file);
            continue;
          }
          
          files.push(fileToAdd);
          console.log(`✅ File ${i + 1} preparato:`, fileToAdd.name, fileToAdd.size);
        }

        console.log('📤 Totale file da caricare:', files.length);

        if (files.length === 0) {
          throw new Error('Nessun file valido da caricare');
        }

        console.log('🚀 Chiamata salvaAutoVetrinaCompleta...');
        await this.gestioneService.salvaAutoVetrinaCompleta(
          this.editingAuto.id,
          formValue.descrizione,
          formValue.prezzoVendita,
          files
        );

        console.log('✅ Pubblicazione completata!');
        this.message.success('🎉 Auto pubblicata in vetrina con successo!');
      } 
      // ✅ CASO 2: MODIFICA
      else {
        console.log('✏️ Modalità: MODIFICA VETRINA ESISTENTE');
        
        const immaginiEsistenti = this.fileList.filter(f => f.uid.startsWith('existing-'));
        const nuoveImmagini = this.fileList.filter(f => !f.uid.startsWith('existing-'));

        console.log('📊 Immagini:', {
          esistenti: immaginiEsistenti.length,
          nuove: nuoveImmagini.length
        });

        const nuoviUrl: string[] = [];
        
        for (let i = 0; i < nuoveImmagini.length; i++) {
          const file = nuoveImmagini[i];
          let fileToUpload: File;
          
          if (file['compressedBlob']) {
            fileToUpload = new File(
              [file['compressedBlob']], 
              file.name || `image_${i}.jpg`, 
              { type: 'image/jpeg' }
            );
          } else if (file.originFileObj) {
            const compressed = await this.compressImage(file.originFileObj);
            fileToUpload = new File(
              [compressed], 
              file.originFileObj.name || `image_${i}.jpg`, 
              { type: 'image/jpeg' }
            );
          } else if (file instanceof File) {
            const compressed = await this.compressImage(file);
            fileToUpload = new File(
              [compressed], 
              file.name || `image_${i}.jpg`, 
              { type: 'image/jpeg' }
            );
          } else {
            console.error('❌ File non valido:', file);
            continue;
          }
          
          console.log(`📤 Upload ${i + 1}/${nuoveImmagini.length}...`);
          const url = await this.gestioneService.uploadImmagineAuto(
            this.editingAuto.id,
            fileToUpload,
            i
          );
          
          if (url) {
            nuoviUrl.push(url);
            console.log(`✅ Caricato: ${url.substring(0, 50)}...`);
          }
        }

        const urlEsistenti = immaginiEsistenti.map(f => f.url!);
        const tutteLeImmagini = [...urlEsistenti, ...nuoviUrl];

        console.log('📊 Totale immagini finali:', tutteLeImmagini.length);

        if (tutteLeImmagini.length === 0) {
          throw new Error('Nessuna immagine disponibile dopo l\'elaborazione');
        }

        const filePrincipale = this.fileList[0];
        let urlPrincipale: string;

        if (filePrincipale.uid.startsWith('existing-')) {
          urlPrincipale = filePrincipale.url!;
          console.log('⭐ Immagine principale: esistente');
        } else {
          const indexNellaLista = nuoveImmagini.findIndex(f => f.uid === filePrincipale.uid);
          
          if (indexNellaLista === -1 || !nuoviUrl[indexNellaLista]) {
            throw new Error('URL immagine principale non trovato');
          }
          
          urlPrincipale = nuoviUrl[indexNellaLista];
          console.log('⭐ Immagine principale: nuova');
        }

        console.log('💾 Salvataggio dati vetrina...');
        await this.gestioneService.saveAutoVetrina({
          autoId: this.editingAuto.id,
          descrizione: formValue.descrizione,
          prezzoVendita: formValue.prezzoVendita,
          immaginePrincipale: urlPrincipale
        });

        console.log('🖼️ Salvataggio galleria...');
        await this.gestioneService.saveGalleriaImmagini(
          this.editingAuto.id,
          tutteLeImmagini
        );

        console.log('✅ Modifica completata!');
        this.message.success('✅ Vetrina aggiornata con successo!');
      }

      this.handleCancel();
      await this.loadAuto();

    } catch (error) {
      console.error('💥 Errore salvataggio:', error);
      this.message.error('Errore: ' + (error as Error).message);
    } finally {
      this.uploading = false;
    }
  }

  // ========== ELIMINA ==========

  async eliminaVetrina(auto: Auto): Promise<void> {
    this.loading = true;
    try {
      await this.gestioneService.deleteAutoVetrina(auto.id);
      this.message.success('Auto rimossa dalla vetrina');
      await this.loadAuto();
    } catch (error) {
      console.error('Errore eliminazione:', error);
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
}