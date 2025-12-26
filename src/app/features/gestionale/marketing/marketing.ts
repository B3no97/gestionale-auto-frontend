// marketing.component.ts - VERSIONE CORRETTA CON ANTEPRIME FUNZIONANTI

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

  // ========== UPLOAD IMMAGINI - VERSIONE CORRETTA CON ANTEPRIME ==========
  
  handleUploadChange = (event: any): void => {
    if (event.fileList) {
      // Per ogni file, genera l'anteprima se non esiste
      event.fileList.forEach((file: NzUploadFile) => {
        if (!file.thumbUrl && !file.url && file.originFileObj) {
          this.getBase64(file.originFileObj as File).then(base64 => {
            file.thumbUrl = base64;
            this.fileList = [...this.fileList];
          });
        }
      });
      this.fileList = [...event.fileList];
    }
  };

  // ✅ FIX: Genera anteprima e valida il file
  beforeUpload = (file: NzUploadFile): boolean => {
    const type = file.type ?? '';
    const isJpgOrPng = ['image/jpeg', 'image/png', 'image/webp'].includes(type);

    if (!isJpgOrPng) {
      this.message.error('Puoi caricare solo file JPG/PNG/WEBP!');
      return false;
    }

    const isLt20M = (file.size ?? 0) / 1024 / 1024 < 20;
    if (!isLt20M) {
      this.message.error('L\'immagine deve essere inferiore a 20MB!');
      return false;
    }

    // Genera l'anteprima Base64 per visualizzazione immediata
    if (file.originFileObj) {
      this.getBase64(file.originFileObj as File).then(base64 => {
        file.thumbUrl = base64;
        // Forza il change detection aggiornando l'array
        this.fileList = [...this.fileList];
      }).catch(err => {
        console.error('Errore generazione anteprima:', err);
      });
    }

    // Imposta la prima come principale se non ce n'è una
    if (!this.immaginePrincipale && this.fileList.length === 0) {
      this.immaginePrincipale = file.uid;
    }

    return false; // blocca l'upload automatico, gestiamo manualmente in handleOk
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
    const src = file.url || file.thumbUrl || (file.originFileObj ? await this.getBase64(file.originFileObj) : '');
    if (src) {
      const image = new Image();
      image.src = src;
      const imgWindow = window.open(src);
      imgWindow?.document.write(image.outerHTML);
    }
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
    if (!this.editingAuto) return;

    if (this.marketingForm.invalid) {
      Object.values(this.marketingForm.controls).forEach(c => {
        if (c.invalid) {
          c.markAsDirty();
          c.updateValueAndValidity({ onlySelf: true });
        }
      });
      return;
    }

    if (this.fileList.length === 0) {
      this.message.warning('Carica almeno un\'immagine');
      return;
    }

    if (!this.immaginePrincipale) {
      this.message.warning('Seleziona un\'immagine principale');
      return;
    }

    this.uploading = true;

    try {
      const formValue = this.marketingForm.value;

      // Raccoglie solo i file nuovi
      const filesToUpload = this.fileList.filter(f => !f.uid.startsWith('existing-'))
                                        .map(f => f.originFileObj!) as File[];

      if (!this.isEditMode) {
        // Nuova pubblicazione
        await this.gestioneService.salvaAutoVetrinaCompleta(
          this.editingAuto.id,
          formValue.descrizione,
          formValue.prezzoVendita,
          filesToUpload
        );
        this.message.success('🎉 Auto pubblicata in vetrina con successo!');
      } else {
        // Modifica vetrina esistente
        const nuoveUrl: string[] = [];
        for (let i = 0; i < filesToUpload.length; i++) {
          const url = await this.gestioneService.uploadImmagineAuto(
            this.editingAuto.id,
            filesToUpload[i],
            i
          );
          if (url) nuoveUrl.push(url);
        }

        const urlEsistenti = this.fileList
                                .filter(f => f.uid.startsWith('existing-'))
                                .map(f => f.url!);
        const tutteLeImmagini = [...urlEsistenti, ...nuoveUrl];

        const filePrincipale = this.fileList.find(f => f.uid === this.immaginePrincipale)!;
        const urlPrincipale = filePrincipale.url || nuoveUrl[filesToUpload.indexOf(filePrincipale.originFileObj!)];

        await this.gestioneService.saveAutoVetrina({
          autoId: this.editingAuto.id,
          descrizione: formValue.descrizione,
          prezzoVendita: formValue.prezzoVendita,
          immaginePrincipale: urlPrincipale
        });

        await this.gestioneService.saveGalleriaImmagini(this.editingAuto.id, tutteLeImmagini);
        this.message.success('✅ Vetrina aggiornata con successo!');
      }

      this.handleCancel();
      await this.loadAuto();

    } catch (error) {
      console.error('Errore salvataggio:', error);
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