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
    if (!this.backupSha256) {
      this.errore = 'Scaricare prima il backup completo; solo dopo è possibile generare l’anteprima.';
      return;
    }
    if (this.preview) {
      this.preview = null;
      this.backupSha256 = '';
      this.errore = 'Per rinnovare l’anteprima, scaricare prima un nuovo backup aggiornato.';
      return;
    }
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
      if (!blob || !sha) throw new Error('Il server non ha restituito ZIP e impronta SHA-256.');
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'vecto-backup-documenti.zip';
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      if (!completo) {
        this.errore = 'Backup scaricato ma incompleto: controllare nel manifest i file mancanti o con hash non coincidente. Il reset resta bloccato.';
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