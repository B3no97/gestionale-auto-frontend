import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { environment } from '../../../environments/environment';

interface ResetPreview {
  conteggi: Record<string, number>;
  bloccanti: string[];
  scadenzaToken: string;
  token: string;
  resetConsentito: boolean;
  preservati: string[];
  diagnosticaStorage: FileDiagnostic;
}
interface FileDiagnostic {
  attesi: number;
  presentiVerificati: number;
  eccezioniEsplicite: number;
  mancanti: number;
  hashDiscordanti: number;
  nonLeggibili: number;
  perTipo: Record<string, Record<string, number>>;
  perStatoDocumentoCoda: Record<string, Record<string, number>>;
  eccezioni: Array<Record<string, unknown>>;
  bloccanti: Array<Record<string, unknown>>;
}
interface ResetResult {
  esito: string;
  conteggiEliminati?: Record<string, number>;
  storageEliminati: number;
  storageOrfani: string[];
  retryStorageToken?: string;
}
@Component({
  selector: 'app-reset-fisico-documenti',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './reset-fisico-documenti.html',
  styleUrl: './reset-fisico-documenti.scss'
})
export class ResetFisicoDocumentiComponent {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/amministrazione/reset-fisico-documenti`;

  preview: ResetPreview | null = null;
  backupSha256 = '';
  backupScaricatoHash = '';
  backupCompleto = false;
  conferma = '';
  risultato: ResetResult | null = null;
  errore = '';
  caricamentoPreview = false;
  caricamentoBackup = false;
  esecuzione = false;
  retryInCorso = false;
  retryResult: Record<string, unknown> | null = null;

  async caricaAnteprima(): Promise<void> {
    this.errore = '';
    this.risultato = null;
    this.retryResult = null;
    if (this.preview) {
      this.backupSha256 = '';
      this.backupScaricatoHash = '';
      this.backupCompleto = false;
    }
    this.preview = null;
    this.conferma = '';
    this.caricamentoPreview = true;
    try {
      this.preview = await firstValueFrom(this.http.get<ResetPreview>(this.baseUrl + '/anteprima'));
    } catch (error) {
      this.errore = this.messaggio(error, 'Anteprima non disponibile.');
      this.preview = null;
    } finally {
      this.caricamentoPreview = false;
    }
  }

  async scaricaBackup(): Promise<void> {
    if (this.caricamentoBackup) return;
    this.errore = '';
    this.preview = null;
    this.backupSha256 = '';
    this.backupScaricatoHash = '';
    this.backupCompleto = false;
    this.conferma = '';
    this.caricamentoBackup = true;
    try {
      const response = await firstValueFrom(this.http.get(this.baseUrl + '/backup', {
        observe: 'response',
        responseType: 'blob'
      }));
      const blob = response.body;
      const sha = response.headers.get('X-Vecto-Backup-SHA256');
      const completo = response.headers.get('X-Vecto-Backup-Complete') === 'true';
      const contentType = response.headers.get('Content-Type') || '';
      const contentLength = Number(response.headers.get('Content-Length') || 0);
      if (!blob || blob.size === 0 || !sha) throw new Error('Il server non ha restituito ZIP e impronta SHA-256.');
      if (!contentType.toLowerCase().includes('application/zip')) throw new Error('Content-Type backup non valido: atteso application/zip.');
      if (!Number.isSafeInteger(contentLength) || contentLength <= 0 || contentLength !== blob.size)
        throw new Error('Download incompleto: Content-Length non coincide con i byte ricevuti.');
      const signature = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
      if (signature.length < 4 || signature[0] !== 0x50 || signature[1] !== 0x4b)
        throw new Error('Il contenuto ricevuto non ha una firma ZIP valida.');
      const digest = await crypto.subtle.digest('SHA-256', await blob.arrayBuffer());
      const actualSha = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
      if (actualSha.toLowerCase() !== sha.toLowerCase()) throw new Error('SHA-256 del file scaricato diverso dall’header server.');
      const disposition = response.headers.get('Content-Disposition') || '';
      const filename = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1]
        ? decodeURIComponent(disposition.match(/filename\*=UTF-8''([^;]+)/i)![1])
        : disposition.match(/filename="?([^";]+)"?/i)?.[1] || 'vecto-backup-documenti.zip';
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename.replace(/[\\/\\r\\n]/g, '_');
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      this.backupScaricatoHash = actualSha;
      this.backupCompleto = completo;
      if (!completo) {
        this.errore = 'Backup ZIP scaricato e verificato come trasporto, ma incompleto sul piano dei riferimenti storage. Aprire l’anteprima diagnostica: il reset resta bloccato.';
        this.backupSha256 = '';
        return;
      }
      this.backupSha256 = sha;
    } catch (error) {
      this.errore = this.messaggio(error, 'Download backup non riuscito. Il reset resta disabilitato.');
    } finally {
      this.caricamentoBackup = false;
    }
  }

  async eseguiReset(): Promise<void> {
    if (!this.preview || !this.backupSha256 || !this.preview.resetConsentito ||
        this.conferma !== 'RESET FISICO DOCUMENTI' || this.esecuzione) return;
    this.errore = '';
    this.esecuzione = true;
    try {
      this.risultato = await firstValueFrom(this.http.post<ResetResult>(this.baseUrl + '/esegui', {
        conferma: this.conferma,
        previewToken: this.preview.token,
        backupSha256: this.backupSha256
      }));
      this.preview = null;
      this.conferma = '';
      this.backupSha256 = '';
    } catch (error) {
      this.errore = this.messaggio(error, 'Reset non eseguito. Ricaricare anteprima e backup prima di riprovare.');
    } finally {
      this.esecuzione = false;
    }
  }

  async riprovaStorage(): Promise<void> {
    const paths = this.risultato?.storageOrfani || [];
    const token = this.risultato?.retryStorageToken;
    if (!paths.length || !token || this.retryInCorso) return;
    this.retryInCorso = true;
    this.errore = '';
    try {
      this.retryResult = await firstValueFrom(this.http.post<Record<string, unknown>>(this.baseUrl + '/retry-storage', {
        paths, retryToken: token
      }));
      const remaining = this.retryResult['storageOrfani'];
      if (Array.isArray(remaining)) {
        this.risultato = { ...this.risultato!, storageOrfani: remaining as string[],
          storageEliminati: this.risultato!.storageEliminati + Number((this.retryResult['storageEliminati'] as unknown[] | undefined)?.length || 0),
          retryStorageToken: String(this.retryResult['retryStorageToken'] || '') };
      }
    } catch (error) {
      this.errore = this.messaggio(error, 'Retry storage non riuscito.');
    } finally {
      this.retryInCorso = false;
    }
  }

  private messaggio(error: unknown, fallback: string): string {
    if (error instanceof HttpErrorResponse) {
      const message = error.error?.message || error.error?.error || error.message;
      return typeof message === 'string' && message ? message : fallback;
    }
    return error instanceof Error ? error.message : fallback;
  }
}