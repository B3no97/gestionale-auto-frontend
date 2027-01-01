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

function normalizzaEvidenza(value: string | null | undefined): string {
  return (value || '').normalize('NFD').replace(/\p{M}/gu, '').trim().toUpperCase()
    .replace(/[^A-Z0-9 ]/g, ' ').replace(/\s+/g, ' ');
}

/** Rispecchia il controllo fail-closed del backend: completezza e coerenza tra provenienza, cedente e attestazione. */
export function evidenzeMargineCoerenti(value: RegimeVeicoloPayload): boolean {
  if (!evidenzeMargineComplete(value) || value.trattamento !== 'REGIME_MARGINE') return false;
  const cedente = normalizzaEvidenza(value.tipologiaCedente);
  const attestazione = normalizzaEvidenza(value.attestazione);
  const regole: Record<string, { cedenti: string[]; parole: string[] }> = {
    PRIVATO: { cedenti: ['PRIVATO', 'CONSUMATORE', 'PERSONA FISICA'], parole: ['PRIVAT'] },
    REGIME_MARGINE: { cedenti: ['REGIME MARGINE', 'RIVENDITORE REGIME MARGINE', 'SOGGETTO REGIME MARGINE'], parole: ['MARGIN', 'MARGINE'] },
    FRANCHIGIA_UE: { cedenti: ['FRANCHIGIA UE', 'SOGGETTO FRANCHIGIA UE'], parole: ['FRANCHIG'] },
    IVA_NON_DETRATTA: { cedenti: ['IVA NON DETRATTA', 'SOGGETTO IVA NON DETRATTA'], parole: ['NON DETRA', 'INDETRA'] },
    ESENTE_ART_10_27_QUINQUIES: { cedenti: ['ESENTE ART 10 27 QUINQUIES', 'SOGGETTO ESENTE'], parole: ['ESENT', '27 QUINQUIES'] }
  };
  const regola = regole[value.provenienzaAcquisto];
  return !!regola && regola.cedenti.includes(cedente)
    && regola.parole.some(parola => attestazione.includes(parola));
}

export function normalizzaStatoVerificaMargine(value: RegimeVeicoloPayload): RegimeVeicoloPayload['statoVerifica'] {
  if (value.trattamento !== 'REGIME_MARGINE') return value.statoVerifica;
  return evidenzeMargineCoerenti(value) ? value.statoVerifica : 'DA_VERIFICARE';
}

@Injectable({ providedIn: 'root' })
export class IvaAvanzataService {
  private readonly http = inject(HttpClient);
  private readonly base = environment.apiUrl;
  private readonly chiaviIdempotenza = new Map<string, { key: string; storageKey: string }>();

  /** Genera una chiave per payload: retry identici riusano la chiave, modifiche del payload ne generano una nuova. */
  nuovaChiaveIdempotenza(): string {
    return crypto.randomUUID();
  }

  private async normalizzaPayload(value: unknown): Promise<unknown> {
    if (typeof File !== 'undefined' && value instanceof File) {
      const digest = await crypto.subtle.digest('SHA-256', await value.arrayBuffer());
      const sha256 = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
      return { file: value.name, tipo: value.type, dimensione: value.size, modificatoIl: value.lastModified, sha256 };
    }
    if (Array.isArray(value)) return Promise.all(value.map(item => this.normalizzaPayload(item)));
    if (value && typeof value === 'object') {
      const entries = await Promise.all(Object.keys(value as Record<string, unknown>).sort()
        .map(async key => [key, await this.normalizzaPayload((value as Record<string, unknown>)[key])] as const));
      return Object.fromEntries(entries);
    }
    return value;
  }

  private async improntaPayload(payload: unknown): Promise<string> {
    const canonical = JSON.stringify(await this.normalizzaPayload(payload));
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(canonical));
    return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async chiaveIdempotenza(scope: string, payload: unknown): Promise<string> {
    const impronta = await this.improntaPayload(payload);
    const storageKey = 'vecto-idempotency-' + scope + '-' + impronta;
    let key = '';
    try { key = sessionStorage.getItem(storageKey) || ''; } catch { /* storage non disponibile */ }
    if (!key) {
      key = this.nuovaChiaveIdempotenza();
      try { sessionStorage.setItem(storageKey, key); } catch { /* fallback in memoria */ }
    }
    this.chiaviIdempotenza.set(scope, { key, storageKey });
    return key;
  }

  consumaChiaveIdempotenza(scope: string): void {
    const prefix = 'vecto-idempotency-' + scope + '-';
    try {
      for (let i = sessionStorage.length - 1; i >= 0; i--) {
        const key = sessionStorage.key(i);
        if (key?.startsWith(prefix)) sessionStorage.removeItem(key);
      }
    } catch { /* storage non disponibile */ }
    this.chiaviIdempotenza.delete(scope);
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
