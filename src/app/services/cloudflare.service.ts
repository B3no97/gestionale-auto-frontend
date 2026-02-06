// src/app/services/cloudflare.service.ts

import { Injectable } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';

export interface CloudflareConfig {
  accountId: string;
  r2BucketName: string;
  r2AccessKeyId: string;
  r2SecretAccessKey: string;
  workerUrl: string; // es: https://images.mc-auto.workers.dev
}

@Injectable({
  providedIn: 'root'
})
export class CloudflareService {
  
  // ⚙️ CONFIGURAZIONE
  // ⚠️ In produzione usa environment.ts o variabili d'ambiente sicure
  private config: CloudflareConfig = {
    accountId: 'YOUR_ACCOUNT_ID',
    r2BucketName: 'mc-auto-images',
    r2AccessKeyId: 'YOUR_R2_ACCESS_KEY',
    r2SecretAccessKey: 'YOUR_R2_SECRET_KEY',
    workerUrl: 'https://mc-auto-images.YOURSUBDOMAIN.workers.dev'
  };

  constructor(private http: HttpClient) {}

  /**
   * 📤 UPLOAD SINGOLA IMMAGINE SU R2
   * 
   * @param file - File immagine da caricare
   * @param autoId - ID auto (per organizzare in cartelle)
   * @param ordine - Ordine immagine (opzionale)
   * @returns URL pubblica dell'immagine (per card/carousel)
   */
  async uploadImmagineAuto(
    file: File,
    autoId: number,
    ordine: number = 0
  ): Promise<string> {
    
    console.log(`📤 [CLOUDFLARE] Upload immagine per auto ${autoId}, ordine ${ordine}`);
    
    try {
      // ✅ VALIDAZIONE FILE
      if (!this.isValidImage(file)) {
        throw new Error('Formato file non valido. Usa JPG, PNG o WebP.');
      }

      // 🗜️ COMPRESSIONE + OTTIMIZZAZIONE
      const optimizedBlob = await this.optimizeImage(file);
      
      // 📝 GENERA KEY R2
      // Formato: auto/{autoId}/{timestamp}_{ordine}.jpg
      const timestamp = Date.now();
      const ext = this.getFileExtension(file.name);
      const key = `auto/${autoId}/${timestamp}_${ordine}.${ext}`;
      
      console.log(`📝 [CLOUDFLARE] Key R2: ${key}`);

      // 🚀 UPLOAD A R2 tramite S3 API
      const uploadUrl = await this.uploadToR2(key, optimizedBlob, file.type);
      
      console.log(`✅ [CLOUDFLARE] Upload completato: ${uploadUrl}`);
      
      // 🔗 RITORNA URL DEL WORKER (non R2 diretto)
      // Questo URL verrà salvato nel DB
      return `${this.config.workerUrl}/card/${key}`;
      
    } catch (error) {
      console.error('❌ [CLOUDFLARE] Errore upload:', error);
      throw new Error(`Errore upload immagine: ${(error as Error).message}`);
    }
  }

  /**
   * 🗜️ OTTIMIZZA IMMAGINE PRIMA DELL'UPLOAD
   * - Resize massimo 2500px lato lungo
   * - Compressione JPEG 85%
   * - Conversione sRGB
   */
  private async optimizeImage(file: File): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const reader = new FileReader();

      reader.onload = (e: any) => {
        img.onload = () => {
          const canvas = document.createElement('canvas');
          const ctx = canvas.getContext('2d')!;

          // 📏 CALCOLA DIMENSIONI (max 2500px)
          let { width, height } = img;
          const maxDim = 2500;

          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = (height * maxDim) / width;
              width = maxDim;
            } else {
              width = (width * maxDim) / height;
              height = maxDim;
            }
          }

          canvas.width = width;
          canvas.height = height;

          // 🎨 RENDERING
          ctx.imageSmoothingEnabled = true;
          ctx.imageSmoothingQuality = 'high';
          ctx.drawImage(img, 0, 0, width, height);

          // 💾 EXPORT BLOB
          canvas.toBlob(
            (blob) => {
              if (blob) {
                console.log(`🗜️ [OPTIMIZE] ${file.size} → ${blob.size} bytes (${((blob.size / file.size) * 100).toFixed(1)}%)`);
                resolve(blob);
              } else {
                reject(new Error('Errore conversione canvas'));
              }
            },
            'image/jpeg',
            0.85
          );
        };

        img.onerror = () => reject(new Error('Errore caricamento immagine'));
        img.src = e.target.result;
      };

      reader.onerror = () => reject(new Error('Errore lettura file'));
      reader.readAsDataURL(file);
    });
  }

  /**
   * 🚀 UPLOAD SU R2 tramite S3-compatible API
   */
  private async uploadToR2(
    key: string,
    blob: Blob,
    contentType: string
  ): Promise<string> {
    
    // 🔐 GENERA PRESIGNED URL (backend necessario per sicurezza)
    // ⚠️ NON ESPORRE MAI SECRET KEY NEL FRONTEND
    
    // OPZIONE 1: Backend endpoint per presigned URL
    const presignedUrl = await this.getPresignedUploadUrl(key, contentType);
    
    // 📤 UPLOAD
    await firstValueFrom(
      this.http.put(presignedUrl, blob, {
        headers: new HttpHeaders({
          'Content-Type': contentType,
        }),
      })
    );

    return key;
  }

  /**
   * 🔐 OTTIENI PRESIGNED URL DAL TUO BACKEND
   * ⚠️ IMPORTANTE: Implementa questo endpoint nel tuo backend Node.js/Supabase Edge Function
   */
  private async getPresignedUploadUrl(
    key: string,
    contentType: string
  ): Promise<string> {
    
    // 🔗 CHIAMA IL TUO BACKEND
    const response = await firstValueFrom(
      this.http.post<{ url: string }>('/api/r2/presigned-upload', {
        key,
        contentType,
      })
    );

    return response.url;
  }

  /**
   * 🗑️ ELIMINA IMMAGINE DA R2
   */
  async deleteImage(key: string): Promise<void> {
    console.log(`🗑️ [CLOUDFLARE] Eliminazione: ${key}`);
    
    try {
      // Chiama backend per eliminazione sicura
      await firstValueFrom(
        this.http.delete(`/api/r2/images/${encodeURIComponent(key)}`)
      );
      
      console.log(`✅ [CLOUDFLARE] Immagine eliminata: ${key}`);
    } catch (error) {
      console.error('❌ [CLOUDFLARE] Errore eliminazione:', error);
      throw error;
    }
  }

  /**
   * 🔗 GENERA URL PER DIVERSI CONTESTI
   */
  getImageUrl(key: string, preset: 'card' | 'carousel' | 'thumb' | 'original'): string {
    // Rimuovi prefisso worker se già presente
    const cleanKey = key.replace(/^.*\/(auto\/.+)$/, '$1');
    return `${this.config.workerUrl}/${preset}/${cleanKey}`;
  }

  /**
   * ✅ VALIDAZIONE FORMATO IMMAGINE
   */
  private isValidImage(file: File): boolean {
    const validTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    return validTypes.includes(file.type.toLowerCase());
  }

  /**
   * 📝 ESTRAI ESTENSIONE FILE
   */
  private getFileExtension(filename: string): string {
    const ext = filename.split('.').pop()?.toLowerCase();
    return ext === 'jpg' ? 'jpg' : ext === 'png' ? 'png' : 'jpg';
  }
}