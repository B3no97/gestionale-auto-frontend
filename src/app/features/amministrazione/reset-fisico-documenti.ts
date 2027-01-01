import { CommonModule } from '@angular/common';
import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom, TimeoutError, timeout } from 'rxjs';
import { environment } from '../../../environments/environment';
import { resetFisicoDocumentiBase } from './reset-fisico-documenti-api';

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
  private readonly baseUrl = resetFisicoDocumentiBase(environment.apiUrl);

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
    this.backupSha256 = '';
    this.backupScaricatoHash = '';
    this.backupCompleto = false;
    this.conferma = '';
    this.caricamentoBackup = true;
    try {
      if (!this.preview?.token) await this.caricaAnteprima();
      const previewToken = this.preview?.token;
      if (!previewToken) throw new Error('BACKUP_PREVIEW_REQUIRED: anteprima admin non disponibile.');
      const response = await firstValueFrom(this.http.get(this.baseUrl + '/backup?previewToken=' + encodeURIComponent(previewToken), {
        observe: 'response',
        responseType: 'blob'
      }).pipe(timeout({ first: 12 * 60 * 1000 })));
      const blob = response.body;
      const contract = response.headers.get('X-Vecto-Backup-Complete');
      const manifest = response.headers.get('X-Vecto-Backup-Manifest');
      const contentType = response.headers.get('Content-Type') || '';
      const contentLength = response.headers.get('Content-Length');
      if (!blob) throw new Error('BACKUP_RESPONSE_INVALID: ZIP assente.');
      if (blob.size < 22) throw new Error('BACKUP_TRUNCATED: ZIP troppo corto per contenere il terminatore.');
      if (!contentType.toLowerCase().includes('application/zip')) throw new Error('BACKUP_CONTENT_TYPE_INVALID: atteso application/zip.');
      if (contract !== 'streaming-manifest-v2' || manifest !== 'manifest.json')
        throw new Error('BACKUP_CONTRACT_INVALID: contratto streaming/manifest non riconosciuto.');
      if (contentLength) {
        const expectedLength = Number(contentLength);
        if (!Number.isSafeInteger(expectedLength) || expectedLength !== blob.size)
          throw new Error('BACKUP_TRUNCATED: Content-Length non coincide con i byte ricevuti.');
      }
      const signature = new Uint8Array(await blob.slice(0, 4).arrayBuffer());
      if (signature[0] !== 0x50 || signature[1] !== 0x4b)
        throw new Error('BACKUP_ZIP_INVALID: firma ZIP iniziale assente.');
      const eocd = new Uint8Array(await blob.slice(blob.size - 22).arrayBuffer());
      if (eocd.length !== 22 || eocd[0] !== 0x50 || eocd[1] !== 0x4b || eocd[2] !== 0x05 || eocd[3] !== 0x06)
        throw new Error('BACKUP_TRUNCATED: terminatore ZIP non ricevuto.');
      const proof = await this.blobFindAsciiLine(blob, 'VECTO-BACKUP-COMPLETE|');
      const complete = !!proof && /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(proof);
      const disposition = response.headers.get('Content-Disposition') || '';
      const encodedName = disposition.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
      const filename = encodedName ? decodeURIComponent(encodedName)
        : disposition.match(/filename="?([^";]+)"?/i)?.[1] || 'vecto-backup-documenti.zip';
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename.replaceAll('/', '_').replaceAll('\\', '_').replaceAll('\r', '_').replaceAll('\n', '_');
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (!complete || !proof) {
        this.backupScaricatoHash = 'manifest incompleto o riferimenti bloccanti';
        this.backupCompleto = false;
        this.backupSha256 = '';
        this.errore = 'BACKUP_INCOMPLETE: ZIP integro e scaricato per diagnosi, ma il manifest non contiene la prova di completezza. Il reset resta disabilitato.';
        return;
      }
      this.backupScaricatoHash = proof;
      this.backupCompleto = true;
      // Il valore inviato al backend è una prova HMAC legata ad admin/fingerprint, non l'hash del ZIP.
      this.backupSha256 = proof;
    } catch (error) {
      this.backupSha256 = '';
      this.backupCompleto = false;
      this.errore = this.messaggio(error, 'BACKUP_DOWNLOAD_FAILED: download interrotto; nessuna prova valida.');
    } finally {
      this.caricamentoBackup = false;
    }
  }

  private async blobFindAsciiLine(blob: Blob, prefix: string): Promise<string | null> {
    const chunkSize = 1024 * 1024;
    const decoder = new TextDecoder('ascii');
    let carry = '';
    let found = false;
    let value = '';
    for (let offset = 0; offset < blob.size; offset += chunkSize) {
      const bytes = await blob.slice(offset, Math.min(offset + chunkSize, blob.size)).arrayBuffer();
      const chunk = decoder.decode(bytes, { stream: offset + chunkSize < blob.size });
      if (!found) {
        const combined = carry + chunk;
        const index = combined.indexOf(prefix);
        if (index < 0) {
          carry = combined.slice(-Math.max(0, prefix.length - 1));
          continue;
        }
        found = true;
        value = combined.slice(index + prefix.length);
      } else {
        value += chunk;
      }
      const newline = value.indexOf('\n');
      if (newline >= 0) return value.slice(0, newline).trim() || null;
      if (value.length > 512) return null;
    }
    return null;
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
        backupProof: this.backupSha256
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
    if (error instanceof TimeoutError) {
      return 'BACKUP_TIMEOUT: superato il limite di 12 minuti nella fase DOWNLOAD_STREAMING. Nessuna prova valida; ripetere il download.';
    }
    if (error instanceof HttpErrorResponse) {
      if (error.status === 0) return 'BACKUP_TRANSPORT_INTERRUPTED: connessione interrotta o risposta server troncata nella fase DOWNLOAD_STREAMING. Nessuna prova valida; ripetere il download.';
      if (error.status === 401 || error.status === 403) return 'BACKUP_PREVIEW_INVALID: token anteprima scaduto o non valido; ricaricare l’anteprima amministrativa.';
      if (error.status === 428) return 'BACKUP_PREVIEW_REQUIRED: eseguire una nuova anteprima amministrativa prima del download.';
      if (error.status === 403) return 'BACKUP_PREVIEW_INVALID: token anteprima scaduto o non appartenente all’admin corrente; ricaricare l’anteprima.';
      if (error.status === 408 || error.status === 504) return 'BACKUP_SERVER_TIMEOUT: timeout HTTP ' + error.status + ' nella fase DOWNLOAD_STREAMING. Nessuna prova valida; ripetere il download.';
      if (error.status >= 500) return 'BACKUP_SERVER_FAILED: errore HTTP ' + error.status + ' nella fase DOWNLOAD_STREAMING. Nessuna prova valida; ripetere il download.';
      const message = error.error?.message || error.error?.error || error.message;
      return typeof message === 'string' && message ? message : fallback;
    }
    return error instanceof Error ? error.message : fallback;
  }
}