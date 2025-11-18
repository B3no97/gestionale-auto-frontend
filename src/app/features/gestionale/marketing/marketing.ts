// marketing.component.ts - VERSIONE CORRETTA CON FIX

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
  marginePercentuale?: number;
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

  // Calcoli
  totaleCosti = 0;
  marginePercentuale = 0;
  margineEuro = 0;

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
            const margineEuro = vetrina.prezzoVendita - totaleCosti;
            const marginePerc = totaleCosti > 0 
              ? Math.round((margineEuro / totaleCosti) * 100 * 100) / 100 
              : 0;

            return {
              ...a,
              hasVetrina: true,
              prezzoVendita: vetrina.prezzoVendita,
              marginePercentuale: marginePerc
            };
          }

          return {
            ...a,
            hasVetrina: false,
            prezzoVendita: 0,
            marginePercentuale: 0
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
      // MODIFICA - Carica dati esistenti
      this.marketingForm.patchValue({
        descrizione: vetrina.descrizione,
        prezzoVendita: vetrina.prezzoVendita
      });

      // Carica immagini esistenti con metadati corretti
      this.fileList = vetrina.immagini.map((img: any, index: number) => ({
        uid: `existing-${index}`,
        name: img.nome_file || `immagine_${index}`,
        status: 'done',
        url: img.url_immagine,
        thumbUrl: img.url_immagine,
        // NON aggiungiamo originFileObj perché non è necessario
      }));

      // Trova l'immagine principale
      const indicePrincipale = vetrina.immagini.findIndex(
        (img: any) => img.url_immagine === vetrina.immaginePrincipale
      );
      
      this.immaginePrincipale = indicePrincipale >= 0 
        ? `existing-${indicePrincipale}` 
        : (this.fileList.length > 0 ? this.fileList[0].uid : null);

    } else {
      // NUOVA PUBBLICAZIONE
      this.marketingForm.reset({
        descrizione: '',
        prezzoVendita: 0
      });
      this.fileList = [];
      this.immaginePrincipale = null;
    }

    this.marginePercentuale = 0;
    this.margineEuro = 0;
    this.calcolaMargine(this.marketingForm.get('prezzoVendita')?.value || 0);

    this.isModalVisible = true;
  }

  handleCancel(): void {
    this.isModalVisible = false;
    this.editingAuto = null;
    this.fileList = [];
    this.immaginePrincipale = null;
  }

  calcolaMargine(prezzoVendita: number): void {
    if (!prezzoVendita || prezzoVendita <= 0 || !this.totaleCosti || this.totaleCosti <= 0) {
      this.marginePercentuale = 0;
      this.margineEuro = 0;
      return;
    }

    this.margineEuro = prezzoVendita - this.totaleCosti;
    this.marginePercentuale = Math.round((this.margineEuro / this.totaleCosti) * 100 * 100) / 100;
  }

  getMargineColor(): string {
    if (this.marginePercentuale >= 20) return '#52c41a';
    if (this.marginePercentuale >= 10) return '#faad14';
    return '#ff4d4f';
  }

  getMargineStatus(): string {
    if (this.marginePercentuale >= 20) return 'Ottimo';
    if (this.marginePercentuale >= 10) return 'Buono';
    if (this.marginePercentuale >= 0) return 'Basso';
    return 'In perdita';
  }

  // ========== UPLOAD IMMAGINI ==========

  handleUploadChange = (event: any): void => {
    console.log('🔄 Upload change event:', event);
    console.log('   - File:', event.file);
    console.log('   - FileList length:', event.fileList?.length);
    
    // Assicurati che fileList sia aggiornato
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

    const isLt5M = file.size! / 1024 / 1024 < 5;
    if (!isLt5M) {
      this.message.error('L\'immagine deve essere inferiore a 5MB!');
      return false;
    }

    // ✅ Genera preview Base64 in modo sincrono
    if (file.originFileObj) {
      this.getBase64(file.originFileObj).then((base64: string) => {
        file.thumbUrl = base64;
        file.url = base64;
        file.status = 'done'; // ✅ Imposta status done
        
        console.log('✅ Immagine caricata:', file.name, 'UID:', file.uid);
      }).catch(error => {
        console.error('❌ Errore generazione preview:', error);
      });
    }

    // ✅ Aggiungi alla lista SUBITO
    this.fileList = [...this.fileList, file];
    
    console.log('📸 File aggiunto. Totale:', this.fileList.length);

    // ✅ Imposta come principale se è la prima
    if (this.fileList.length === 1) {
      this.immaginePrincipale = file.uid;
      console.log('⭐ Prima immagine impostata come principale');
    }

    return false; // Blocca upload automatico (gestiamo noi)
  };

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

  // ========== SALVA - VERSIONE CORRETTA ==========

  async handleOk(): Promise<void> {
    console.log('🚀 Inizio pubblicazione...');
    console.log('📋 File list completa:', this.fileList);
    console.log('⭐ Immagine principale UID:', this.immaginePrincipale);
    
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
      console.error('❌ FileList vuota!');
      this.message.warning('Carica almeno un\'immagine');
      return;
    }

    if (!this.immaginePrincipale) {
      console.error('❌ Nessuna immagine principale selezionata!');
      this.message.warning('Seleziona un\'immagine principale');
      return;
    }

    this.uploading = true;

    try {
      const formValue = this.marketingForm.value;

      // 🔹 SEPARA immagini NUOVE da ESISTENTI
      // ✅ FIX: Controlla ANCHE se è un File nativo (quando nz-upload crea oggetti File)
      const nuoveImmagini = this.fileList.filter(f => {
        const isExisting = f.uid.startsWith('existing-');
        const hasOriginFileObj = !!f.originFileObj;
        const isNativeFile = f instanceof File;
        
        console.log(`🔍 Analisi file ${f.name || f.uid}:`, {
          isExisting,
          hasOriginFileObj,
          isNativeFile,
          type: typeof f,
          keys: Object.keys(f)
        });
        
        // ✅ È nuova se: NON è existing E (ha originFileObj OPPURE è File nativo)
        return !isExisting && (hasOriginFileObj || isNativeFile);
      });
      
      const immaginiEsistenti = this.fileList.filter(
        f => f.uid.startsWith('existing-')
      );

      console.log('📊 Statistiche upload:');
      console.log('  - Nuove immagini:', nuoveImmagini.length);
      console.log('  - Immagini esistenti:', immaginiEsistenti.length);
      console.log('  - Dettaglio nuove:', nuoveImmagini.map(f => ({
        uid: f.uid,
        name: f.name,
        hasOriginFileObj: !!f.originFileObj,
        isFile: f instanceof File
      })));

      // 🔹 UPLOAD solo delle NUOVE immagini
      const nuoviUrl: string[] = [];
      
      for (let i = 0; i < nuoveImmagini.length; i++) {
        const file = nuoveImmagini[i];
        
        console.log(`📤 Upload ${i + 1}/${nuoveImmagini.length}:`, file.name);
        
        // ✅ FIX: Ottieni il File da caricare
        let fileToUpload: File;
        
        if (file.originFileObj) {
          fileToUpload = file.originFileObj;
        } else if (file instanceof File) {
          fileToUpload = file;
        } else {
          console.error('❌ File non valido:', file);
          continue;
        }
        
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

      // 🔹 COMBINA URL esistenti + nuovi
      const urlEsistenti = immaginiEsistenti.map(f => f.url!);
      const tutteLeImmagini = [...urlEsistenti, ...nuoviUrl];

      console.log('📋 Immagini totali:', tutteLeImmagini.length);

      if (tutteLeImmagini.length === 0) {
        throw new Error('Nessuna immagine disponibile');
      }

      // 🔹 DETERMINA URL immagine principale
      const filePrincipale = this.fileList.find(f => f.uid === this.immaginePrincipale);
      
      if (!filePrincipale) {
        throw new Error('Immagine principale non trovata');
      }

      let urlPrincipale: string;

      if (filePrincipale.uid.startsWith('existing-')) {
        // ✅ Immagine ESISTENTE - usa URL diretto
        urlPrincipale = filePrincipale.url!;
        console.log('⭐ Principale: esistente', urlPrincipale);
        
      } else {
        // ✅ Immagine NUOVA - trova URL nell'array nuoviUrl
        const indexNellaLista = nuoveImmagini.findIndex(f => f.uid === this.immaginePrincipale);
        
        if (indexNellaLista === -1 || !nuoviUrl[indexNellaLista]) {
          throw new Error('URL immagine principale non trovato dopo upload');
        }
        
        urlPrincipale = nuoviUrl[indexNellaLista];
        console.log('⭐ Principale: nuova', urlPrincipale);
      }

      console.log('💾 Salvataggio dati vetrina...');

      // 🔹 SALVA dati vetrina (UPSERT)
      await this.gestioneService.saveAutoVetrina({
        autoId: this.editingAuto.id,
        descrizione: formValue.descrizione,
        prezzoVendita: formValue.prezzoVendita,
        immaginePrincipale: urlPrincipale
      });

      console.log('🖼️ Salvataggio galleria...');

      // 🔹 SALVA galleria (il backend elimina le vecchie e inserisce le nuove)
      await this.gestioneService.saveGalleriaImmagini(
        this.editingAuto.id,
        tutteLeImmagini
      );

      console.log('✅ Pubblicazione completata!');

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
}