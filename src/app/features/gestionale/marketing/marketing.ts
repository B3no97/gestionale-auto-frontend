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
    NzToolTipModule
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
  editingAuto: Auto | null = null;
  marketingForm!: FormGroup;
  
  // Upload
  fileList: NzUploadFile[] = [];
  uploading = false;
  immaginePrincipale: string | null = null;

  // Calcoli - Supportano null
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
            
            // ✅ Se uno dei prezzi è 0 o mancante, margine = null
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
      // Modifica - Carica dati esistenti
      this.marketingForm.patchValue({
        descrizione: vetrina.descrizione,
        prezzoVendita: vetrina.prezzoVendita
      });

      // Carica immagini esistenti
      this.fileList = vetrina.immagini.map((img: any, index: number) => ({
        uid: `existing-${index}`,
        name: img.nome_file || `immagine_${index}`,
        status: 'done',
        url: img.url_immagine,
        thumbUrl: img.url_immagine,
      }));

      // Trova l'immagine principale
      const indicePrincipale = vetrina.immagini.findIndex(
        (img: any) => img.url_immagine === vetrina.immaginePrincipale
      );
      
      this.immaginePrincipale = indicePrincipale >= 0 
        ? `existing-${indicePrincipale}` 
        : (this.fileList.length > 0 ? this.fileList[0].uid : null);

    } else {
      // Nuova pubblicazione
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
    this.fileList = [];
    this.immaginePrincipale = null;
    this.marginePercentuale = null;
    this.margineEuro = null;
  }

  // ✅ Calcola margine - restituisce null se dati non validi
  calcolaMargine(prezzoVendita: number): void {
    if (!prezzoVendita || prezzoVendita <= 0 || !this.totaleCosti || this.totaleCosti <= 0) {
      this.marginePercentuale = null;
      this.margineEuro = null;
      return;
    }

    this.margineEuro = prezzoVendita - this.totaleCosti;
    this.marginePercentuale = Math.round((this.margineEuro / this.totaleCosti) * 100 * 100) / 100;
  }

  // ✅ Colore margine (gestisce null)
  getMargineColor(): string {
    if (this.marginePercentuale === null || this.marginePercentuale === undefined) {
      return '#d9d9d9';
    }
    if (this.marginePercentuale >= 20) return '#52c41a';
    if (this.marginePercentuale >= 10) return '#faad14';
    return '#ff4d4f';
  }

  // ✅ Status margine (gestisce null)
  getMargineStatus(): string {
    if (this.marginePercentuale === null || this.marginePercentuale === undefined) {
      return 'N/D';
    }
    if (this.marginePercentuale >= 20) return 'Ottimo';
    if (this.marginePercentuale >= 10) return 'Buono';
    if (this.marginePercentuale >= 0) return 'Basso';
    return 'In perdita';
  }

  // ✅ Helper per formattare valori nella UI
  formatMargine(valore: number | null | undefined): string {
    return valore === null || valore === undefined ? '-' : valore.toFixed(2);
  }

  formatMarginePercentuale(valore: number | null | undefined): string {
    return valore === null || valore === undefined ? '-' : `${valore.toFixed(2)}%`;
  }

  // ========== UPLOAD IMMAGINI CON COMPRESSIONE ==========

  handleUploadChange = (event: any): void => {
    console.log('🔄 Upload change event:', event);
    if (event.fileList) {
      this.fileList = event.fileList;
    }
  };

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

    // ✅ Genera preview compressa
    if (file.originFileObj) {
      this.compressImage(file.originFileObj, 800).then((compressed: Blob) => {
        // Genera preview dalla versione compressa
        this.getBase64FromBlob(compressed).then((base64: string) => {
          file.thumbUrl = base64;
          file.url = base64;
          file.status = 'done';
          
          // ✅ Salva il Blob compresso per l'upload successivo
          file['compressedBlob'] = compressed;
          
          console.log('✅ Immagine compressa:', file.name, 
            'Originale:', (file.size! / 1024).toFixed(0) + 'KB',
            'Compressa:', (compressed.size / 1024).toFixed(0) + 'KB');
        });
      }).catch(error => {
        console.error('❌ Errore compressione:', error);
        this.message.error('Errore durante la compressione dell\'immagine');
      });
    }

    this.fileList = [...this.fileList, file];
    console.log('📸 File aggiunto. Totale:', this.fileList.length);

    if (this.fileList.length === 1) {
      this.immaginePrincipale = file.uid;
      console.log('⭐ Prima immagine impostata come principale');
    }

    return false;
  };

  /**
   * Comprimi immagine mantenendo aspect ratio
   * @param file File da comprimere
   * @param maxWidth Larghezza massima in pixel (default 1920)
   * @param quality Qualità JPEG 0-1 (default 0.85)
   */
  private compressImage(file: File, maxWidth: number = 1920, quality: number = 0.85): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e: any) => {
        const img = new Image();
        
        img.onload = () => {
          // Calcola nuove dimensioni mantenendo aspect ratio
          let width = img.width;
          let height = img.height;
          
          if (width > maxWidth) {
            height = (height * maxWidth) / width;
            width = maxWidth;
          }
          
          // Crea canvas per ridimensionare
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          
          const ctx = canvas.getContext('2d')!;
          
          // Migliora la qualità del ridimensionamento
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          
          // Disegna immagine ridimensionata
          ctx.drawImage(img, 0, 0, width, height);
          
          // Converti in Blob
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
    this.immaginePrincipale = file.uid;
    this.message.success('Immagine principale impostata');
  }

  isPrincipale(file: NzUploadFile): boolean {
    return this.immaginePrincipale === file.uid;
  }

  // ========== SALVA ==========

// ========== FIX 1: Nel marketing.component.ts - Converti sempre in File ==========

async handleOk(): Promise<void> {
  console.log('🚀 Inizio pubblicazione...');
  
  if (!this.editingAuto) return;

  if (this.marketingForm.invalid) {
    Object.values(this.marketingForm.controls).forEach(control => {
      if (control.invalid) {
        control.markAsDirty();
        control.updateValueAndValidity({ onlySelf: true });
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

    // Separa immagini nuove da esistenti
    const nuoveImmagini = this.fileList.filter(f => {
      const isExisting = f.uid.startsWith('existing-');
      const hasOriginFileObj = !!f.originFileObj;
      const isNativeFile = f instanceof File;
      
      return !isExisting && (hasOriginFileObj || isNativeFile);
    });
    
    const immaginiEsistenti = this.fileList.filter(
      f => f.uid.startsWith('existing-')
    );

    console.log('📊 Nuove:', nuoveImmagini.length, 'Esistenti:', immaginiEsistenti.length);

    // ✅ Upload solo nuove immagini (versioni compresse)
    const nuoviUrl: string[] = [];
    
    for (let i = 0; i < nuoveImmagini.length; i++) {
      const file = nuoveImmagini[i];
      
      let fileToUpload: File;
      
      // ✅ SEMPRE converti in File (non Blob) per avere .name
      if (file['compressedBlob']) {
        // Blob compresso -> File
        fileToUpload = new File(
          [file['compressedBlob']], 
          file.name || `image_${i}.jpg`, 
          { type: 'image/jpeg' }
        );
        console.log(`📤 Upload ${i + 1}/${nuoveImmagini.length}: ${file.name} (COMPRESSA)`);
      } else if (file.originFileObj) {
        // Comprimi al volo e crea File
        console.log(`⚠️ Immagine non compressa, compressione al volo...`);
        const compressed = await this.compressImage(file.originFileObj);
        fileToUpload = new File(
          [compressed], 
          file.originFileObj.name || `image_${i}.jpg`, 
          { type: 'image/jpeg' }
        );
      } else if (file instanceof File) {
        // File nativo -> comprimi e ricrea File
        console.log(`⚠️ File nativo, compressione al volo...`);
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
      
      // ✅ Upload con File (non Blob)
      const url = await this.gestioneService.uploadImmagineAuto(
        this.editingAuto.id,
        fileToUpload,
        i
      );

      if (url) {
        nuoviUrl.push(url);
        console.log(`✅ Caricato: ${url}`);
      }
    }

    // Combina URL esistenti + nuovi
    const urlEsistenti = immaginiEsistenti.map(f => f.url!);
    const tutteLeImmagini = [...urlEsistenti, ...nuoviUrl];

    if (tutteLeImmagini.length === 0) {
      throw new Error('Nessuna immagine disponibile');
    }

    // Determina URL immagine principale
    const filePrincipale = this.fileList.find(f => f.uid === this.immaginePrincipale);
    
    if (!filePrincipale) {
      throw new Error('Immagine principale non trovata');
    }

    let urlPrincipale: string;

    if (filePrincipale.uid.startsWith('existing-')) {
      urlPrincipale = filePrincipale.url!;
    } else {
      const indexNellaLista = nuoveImmagini.findIndex(f => f.uid === this.immaginePrincipale);
      
      if (indexNellaLista === -1 || !nuoviUrl[indexNellaLista]) {
        throw new Error('URL immagine principale non trovato dopo upload');
      }
      
      urlPrincipale = nuoviUrl[indexNellaLista];
    }

    // Salva dati vetrina
    await this.gestioneService.saveAutoVetrina({
      autoId: this.editingAuto.id,
      descrizione: formValue.descrizione,
      prezzoVendita: formValue.prezzoVendita,
      immaginePrincipale: urlPrincipale
    });

    // Salva galleria
    await this.gestioneService.saveGalleriaImmagini(
      this.editingAuto.id,
      tutteLeImmagini
    );

    this.message.success('Auto pubblicata in vetrina con successo!');
    this.handleCancel();
    await this.loadAuto();

  } catch (error) {
    console.error('💥 Errore salvataggio:', error);
    this.message.error('Errore: ' + (error as Error).message);
  } finally {
    this.uploading = false;
  }
}

  // ========== AZIONI TABELLA ==========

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

  // Formatter: trasforma il numero in stringa con simbolo €
formattaEuro(value: number | null): string {
  return value != null ? `€ ${value}` : '€ 0';
}

// Parser: trasforma la stringa dell'input in numero
parseEuro(value: string | null): number {
  if (!value) return 0;
  // Rimuove eventuali spazi e simbolo €
  return parseFloat(value.replace(/\s*€\s*/g, '')) || 0;
}
}