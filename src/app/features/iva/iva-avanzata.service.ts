import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';

export interface RegimeVeicoloPayload {
  provenienzaAcquisto: string;
  trattamento: string;
  metodoMargine: string;
  statoVerifica: 'DA_VERIFICARE' | 'VALIDATO';
  documentoAcquistoId?: number | null;
  riferimentoDocumentale?: string | null;
  noteVerifica?: string | null;
  identitaVeicoloVerificata: boolean;
  provenienzaVerificata: boolean;
  mancataDetraibilitaDocumentata: boolean;
  tipologiaCedente?: string | null;
  riferimentoProva?: string | null;
  attestazione?: string | null;
}

export function evidenzeMargineComplete(value: RegimeVeicoloPayload): boolean {
  return value.identitaVeicoloVerificata === true
    && value.provenienzaVerificata === true
    && value.mancataDetraibilitaDocumentata === true
    && !!value.tipologiaCedente?.trim()
    && !!value.riferimentoProva?.trim()
    && !!value.attestazione?.trim();
}

export function normalizzaStatoVerificaMargine(value: RegimeVeicoloPayload): RegimeVeicoloPayload['statoVerifica'] {
  return evidenzeMargineComplete(value) ? value.statoVerifica : 'DA_VERIFICARE';
}

@Injectable({ providedIn: 'root' })
export class IvaAvanzataService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;

  /** Generare una volta per operazione e riutilizzare la stessa chiave in tutti i retry. */
  nuovaChiaveIdempotenza(): string {
    return crypto.randomUUID();
  }

  private headers(key?: string): HttpHeaders {
    return key ? new HttpHeaders({ 'Idempotency-Key': key }) : new HttpHeaders();
  }

  messaggioErrore(error: any): string {
    if (error?.status === 409) {
      const code = String(error?.error?.code || error?.error?.codice || '').toUpperCase();
      const detail = typeof error?.error === 'string'
        ? error.error
        : String(error?.error?.message || error?.error?.messaggio || error?.error?.detail || '');
      if (code.includes('CAPIENZA') || code.includes('CAPACITA') || /capienza|sovra-allocazione/i.test(detail)) {
        return 'Importo superiore alla capienza residua dell’acconto. Verifica gli importi già allocati.';
      }
      if (code.includes('DUPLICAT') || code.includes('GIA_ALLOCAT') || /già allocata|allocazione concorrente|duplicat/i.test(detail)) {
        return 'Questa quota risulta già allocata. Aggiorna la riconciliazione per evitare un doppio conteggio.';
      }
      return detail || 'Operazione già elaborata o in conflitto. Aggiorna i dati prima di riprovare.';
    }
    return error?.error?.message || error?.error?.messaggio || error?.message
      || 'Operazione non riuscita. Riprova.';
  }

  confermaSingola(documentoId: number, payload: {
    direzione: string; motivo?: string | null; righe: unknown[];
    dataRicezione?: string; dataCompetenzaDetrazione?: string;
  }): Observable<unknown> {
    return this.http.put(`${this.base}/iva/revisione/documenti/${documentoId}/conferma`, payload);
  }

  getRegimeVeicolo(autoId: number): Observable<unknown> {
    return this.http.get(`${this.base}/iva/veicoli/${autoId}/regime`);
  }

  salvaRegimeVeicolo(autoId: number, payload: RegimeVeicoloPayload): Observable<unknown> {
    return this.http.put(`${this.base}/iva/veicoli/${autoId}/regime`, payload);
  }

  riconciliaAcconto(payload: Record<string, unknown>, key: string): Observable<unknown> {
    return this.http.post(`${this.base}/iva/acconti/riconciliazioni`, payload, { headers: this.headers(key) });
  }

  caricaProvaPagamento(documentoId: number, file: File, dataPagamento: string,
    riferimentoTransazione: string, key: string): Observable<unknown> {
    const body = new FormData();
    body.append('file', file);
    body.append('dataPagamento', dataPagamento);
    body.append('riferimentoTransazione', riferimentoTransazione);
    return this.http.post(`${this.base}/iva/acconti/documenti/${documentoId}/prove-pagamento`,
      body, { headers: this.headers(key) });
  }

  provePagamento(documentoId: number): Observable<unknown[]> {
    return this.http.get<unknown[]>(`${this.base}/iva/acconti/documenti/${documentoId}/prove-pagamento`);
  }

  rettifiche(id: number): Observable<unknown[]> {
    return this.http.get<unknown[]>(`${this.base}/iva/liquidazioni-periodiche/${id}/rettifiche`);
  }

  creaRettifica(id: number, motivo: string, key: string): Observable<unknown> {
    return this.http.post(`${this.base}/iva/liquidazioni-periodiche/${id}/rettifiche`,
      { motivo }, { headers: this.headers(key) });
  }

  differimenti(): Observable<unknown[]> {
    return this.http.get<unknown[]>(`${this.base}/iva/differimenti`);
  }

  creaDifferimento(id: number, key: string): Observable<unknown> {
    return this.http.post(`${this.base}/iva/liquidazioni-periodiche/${id}/differimento`,
      null, { headers: this.headers(key) });
  }

  riconciliazioneAnnuale(payload: Record<string, unknown>, key: string): Observable<unknown> {
    return this.http.post(`${this.base}/iva/riconciliazioni-annuali`, payload,
      { headers: this.headers(key) });
  }

  propostaF246099(anno: number, key: string): Observable<unknown> {
    return this.http.post(`${this.base}/iva/riconciliazioni-annuali/${anno}/f24-6099`,
      null, { headers: this.headers(key) });
  }

  propostaF246035(payload: Record<string, unknown>, key: string): Observable<unknown> {
    return this.http.post(`${this.base}/iva/f24/6035/proposta`, payload,
      { headers: this.headers(key) });
  }

  propostaF24Trimestrale(liquidazioneId: number, key: string): Observable<unknown> {
    return this.http.post(`${this.base}/iva/liquidazioni-periodiche/${liquidazioneId}/f24-proposta`,
      null, { headers: this.headers(key) });
  }

  proposteF24Trimestrali(liquidazioneId: number): Observable<unknown[]> {
    return this.http.get<unknown[]>(`${this.base}/iva/liquidazioni-periodiche/${liquidazioneId}/f24-proposte`);
  }

  proposteF24Annuali(anno: number): Observable<unknown[]> {
    return this.http.get<unknown[]>(`${this.base}/iva/riconciliazioni-annuali/${anno}/f24-proposte`);
  }

  importaZipBatch(file: File): Observable<unknown> {
    const body = new FormData();
    body.append('file', file);
    return this.http.post(`${this.base}/amministrazione/importazioni/zip-batch`, body);
  }

  zipBatch(batchId: string): Observable<unknown> {
    return this.http.get(`${this.base}/amministrazione/importazioni/zip-batch/${encodeURIComponent(batchId)}`);
  }

  zipBatchVoci(batchId: string): Observable<unknown[]> {
    return this.http.get<unknown[]>(
      `${this.base}/amministrazione/importazioni/zip-batch/${encodeURIComponent(batchId)}/voci`);
  }

  scansioneOrfani(): Observable<unknown> {
    return this.http.post(`${this.base}/amministrazione/importazioni/zip-orphan-scan`, null);
  }

  reportScansioniOrfani(): Observable<unknown[]> {
    return this.http.get<unknown[]>(`${this.base}/amministrazione/importazioni/zip-orphan-scan`);
  }
}
