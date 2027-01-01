import { CommonModule } from '@angular/common';
import { Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { firstValueFrom } from 'rxjs';
import { IvaAvanzataService, normalizzaStatoVerificaMargine, RegimeVeicoloPayload } from './iva-avanzata.service';
import { PageHeaderComponent } from '../../shared/page-header';

@Component({
  selector: 'app-iva-strumenti-avanzati',
  standalone: true,
  imports: [CommonModule, FormsModule, PageHeaderComponent],
  templateUrl: './strumenti-avanzati.html',
  styleUrl: './strumenti-avanzati.scss'
})
export class IvaStrumentiAvanzatiComponent {
  private readonly api = inject(IvaAvanzataService);
  busy = false;
  errore = '';
  messaggio = '';
  risultati: Array<{ titolo: string; dati: unknown }> = [];

  autoId: number | null = null;
  regime: RegimeVeicoloPayload = {
    provenienzaAcquisto: 'DA_VERIFICARE', trattamento: 'DA_VERIFICARE',
    metodoMargine: 'DA_VERIFICARE', statoVerifica: 'DA_VERIFICARE',
    identitaVeicoloVerificata: false, provenienzaVerificata: false,
    mancataDetraibilitaDocumentata: false, tipologiaCedente: '',
    riferimentoProva: '', attestazione: '', riferimentoDocumentale: '', noteVerifica: ''
  };

  documentoId: number | null = null;
  fileProva: File | null = null;
  dataPagamento = '';
  riferimentoTransazione = '';
  prove: Array<Record<string, any>> = [];

  fileZip: File | null = null;
  batchId = '';
  batchInfo: Record<string, any> | null = null;
  vociBatch: Array<Record<string, any>> = [];
  reportOrfani: Array<Record<string, any>> = [];
  rettificheElenco: Array<Record<string, any>> = [];
  differimentiElenco: Array<Record<string, any>> = [];

  liquidazioneId: number | null = null;
  anno = new Date().getFullYear();
  motivo = '';
  metodoCalcolo: 'STORICO' | 'PREVISIONALE' | 'ANALITICO' = 'STORICO';
  baseCalcolo: number | null = null;
  riferimentoProvaF24 = '';
  hashProvaF24 = '';
  saldoDichiarazione: number | null = null;
  interessiDichiarazione = 0;
  accontoDichiarato: number | null = null;
  versamentiPeriodiciDichiarati: number | null = null;
  riferimentoDichiarazione = '';
  hashDichiarazione = '';

  private async esegui(titolo: string, azione: () => Promise<unknown>, scope?: string): Promise<void> {
    this.busy = true;
    this.errore = '';
    this.messaggio = '';
    try {
      const dati = await azione();
      if (scope) {
        this.api.consumaChiaveIdempotenza(scope);
      }
      this.risultati = [{ titolo, dati }, ...this.risultati].slice(0, 8);
      this.messaggio = 'Operazione completata.';
    } catch (e) {
      this.errore = this.api.messaggioErrore(e);
    } finally {
      this.busy = false;
    }
  }

  async caricaRegime(): Promise<void> {
    if (!this.autoId) return;
    await this.esegui('Classificazione IVA veicolo', async () => {
      const response = await firstValueFrom(this.api.getRegimeVeicolo(this.autoId!)) as Partial<RegimeVeicoloPayload>;
      this.regime = { ...this.regime, ...response };
      return response;
    });
  }

  async salvaRegime(): Promise<void> {
    if (!this.autoId) return;
    this.regime.statoVerifica = normalizzaStatoVerificaMargine(this.regime);
    await this.esegui('Classificazione IVA veicolo salvata', async () => {
      const response = await firstValueFrom(this.api.salvaRegimeVeicolo(this.autoId!, this.regime)) as Partial<RegimeVeicoloPayload>;
      this.regime = { ...this.regime, ...response };
      return response;
    });
  }

  async caricaProve(): Promise<void> {
    if (!this.documentoId) return;
    await this.esegui('Prove di pagamento', async () => {
      this.prove = await firstValueFrom(this.api.provePagamento(this.documentoId!)) as Array<Record<string, any>>;
      return this.prove;
    });
  }

  async salvaProva(): Promise<void> {
    if (!this.documentoId || !this.fileProva || !this.dataPagamento || !this.riferimentoTransazione.trim()) return;
    const scope = 'prova-' + this.documentoId;
    const payload = { file: this.fileProva, dataPagamento: this.dataPagamento,
      riferimentoTransazione: this.riferimentoTransazione.trim() };
    const key = await this.api.chiaveIdempotenza(scope, payload);
    await this.esegui('Prova di pagamento caricata', () => firstValueFrom(this.api.caricaProvaPagamento(
      this.documentoId!, this.fileProva!, this.dataPagamento, this.riferimentoTransazione.trim(), key
    )), scope);
  }

  async riconciliaAcconto(): Promise<void> {
    const ids = [this.registrazioneAccontoId, this.rigaAccontoId, this.registrazioneFinaleId,
      this.rigaFinaleId, this.veicoloAccontoId];
    if (ids.some(value => value === null || !Number.isInteger(value) || Number(value) <= 0)
        || this.imponibileAcconto === null || this.imponibileAcconto < 0
        || this.impostaAcconto === null || this.impostaAcconto < 0) return;
    const payload = {
      registrazioneAccontoId: this.registrazioneAccontoId!,
      rigaAccontoId: this.rigaAccontoId!,
      registrazioneFinaleId: this.registrazioneFinaleId!,
      rigaFinaleId: this.rigaFinaleId!,
      veicoloId: this.veicoloAccontoId!,
      imponibile: this.imponibileAcconto,
      imposta: this.impostaAcconto
    };
    const scope = 'riconcilia-acconto';
    const key = await this.api.chiaveIdempotenza(scope, payload);
    await this.esegui('Riconciliazione acconto', () =>
      firstValueFrom(this.api.riconciliaAcconto(payload, key)), scope);
  }

  registrazioneAccontoId: number | null = null;
  rigaAccontoId: number | null = null;
  registrazioneFinaleId: number | null = null;
  rigaFinaleId: number | null = null;
  veicoloAccontoId: number | null = null;
  imponibileAcconto: number | null = null;
  impostaAcconto: number | null = null;

  async caricaZipBatch(): Promise<void> {
    if (!this.batchId.trim()) return;
    await this.esegui('Stato batch ZIP', async () => {
      const [batch, voci] = await Promise.all([
        firstValueFrom(this.api.zipBatch(this.batchId.trim())),
        firstValueFrom(this.api.zipBatchVoci(this.batchId.trim()))
      ]);
      this.batchInfo = batch as Record<string, any>;
      this.vociBatch = voci as Array<Record<string, any>>;
      return { batch, voci };
    });
  }

  async importaZip(): Promise<void> {
    if (!this.fileZip) return;
    await this.esegui('Importazione batch ZIP', async () => {
      const result = await firstValueFrom(this.api.importaZipBatch(this.fileZip!)) as { batchId?: number | string };
      if (result.batchId !== null && result.batchId !== undefined) {
        this.batchId = String(result.batchId);
        const [batch, voci] = await Promise.all([
          firstValueFrom(this.api.zipBatch(this.batchId)),
          firstValueFrom(this.api.zipBatchVoci(this.batchId))
        ]);
        this.batchInfo = batch as Record<string, any>;
        this.vociBatch = voci as Array<Record<string, any>>;
      }
      return result;
    });
  }

  async scansioneOrfani(): Promise<void> {
    await this.esegui('Audit oggetti non collegati (solo report)', async () => {
      const report = await firstValueFrom(this.api.scansioneOrfani()) as Record<string, any>;
      this.reportOrfani = [report, ...this.reportOrfani];
      return report;
    });
  }

  async caricaReportOrfani(): Promise<void> {
    await this.esegui('Report audit precedenti', async () => {
      this.reportOrfani = await firstValueFrom(this.api.reportScansioniOrfani()) as Array<Record<string, any>>;
      return this.reportOrfani;
    });
  }

  async rettifiche(): Promise<void> {
    if (!this.liquidazioneId) return;
    await this.esegui('Rettifiche della liquidazione', async () => {
      this.rettificheElenco = await firstValueFrom(this.api.rettifiche(this.liquidazioneId!)) as Array<Record<string, any>>;
      return this.rettificheElenco;
    });
  }

  async creaRettifica(): Promise<void> {
    if (!this.liquidazioneId || !this.motivo.trim()) return;
    const scope = 'rettifica-' + this.liquidazioneId;
    const payload = { motivo: this.motivo.trim() };
    const key = await this.api.chiaveIdempotenza(scope, payload);
    await this.esegui('Rettifica liquidazione', () =>
      firstValueFrom(this.api.creaRettifica(this.liquidazioneId!, payload.motivo, key)), scope);
  }

  async differimenti(): Promise<void> {
    await this.esegui('Differimenti IVA', async () => {
      this.differimentiElenco = await firstValueFrom(this.api.differimenti()) as Array<Record<string, any>>;
      return this.differimentiElenco;
    });
  }

  async creaDifferimento(): Promise<void> {
    if (!this.liquidazioneId) return;
    const scope = 'differimento-' + this.liquidazioneId;
    const key = await this.api.chiaveIdempotenza(scope, null);
    await this.esegui('Differimento liquidazione', () =>
      firstValueFrom(this.api.creaDifferimento(this.liquidazioneId!, key)), scope);
  }

  async riconciliaAnnuale(): Promise<void> {
    if (!Number.isInteger(this.anno) || this.anno < 2000 || this.anno > 2100
        || this.saldoDichiarazione === null || this.saldoDichiarazione < 0
        || this.accontoDichiarato === null || this.accontoDichiarato < 0
        || this.versamentiPeriodiciDichiarati === null || this.versamentiPeriodiciDichiarati < 0
        || !this.riferimentoDichiarazione.trim()
        || !/^[0-9a-fA-F]{64}$/.test(this.hashDichiarazione.trim())
        || !this.motivo.trim()) return;
    const payload = {
      anno: this.anno, saldoDichiarazione: this.saldoDichiarazione,
      interessiDichiarazione: this.interessiDichiarazione, accontoDichiarato: this.accontoDichiarato!,
      versamentiPeriodiciDichiarati: this.versamentiPeriodiciDichiarati,
      riferimentoDichiarazione: this.riferimentoDichiarazione.trim(),
      hashDichiarazione: this.hashDichiarazione.trim(), motivo: this.motivo.trim()
    };
    const scope = 'riconciliazione-annuale-' + this.anno;
    const key = await this.api.chiaveIdempotenza(scope, payload);
    await this.esegui('Riconciliazione annuale', () =>
      firstValueFrom(this.api.riconciliazioneAnnuale(payload, key)), scope);
  }

  async proposta6099(): Promise<void> {
    if (!Number.isInteger(this.anno) || this.anno < 2000 || this.anno > 2100) return;
    const scope = 'f24-6099-' + this.anno;
    const key = await this.api.chiaveIdempotenza(scope, null);
    await this.esegui('Proposta F24 6099', () =>
      firstValueFrom(this.api.propostaF246099(this.anno, key)), scope);
  }

  async proposta6035(): Promise<void> {
    if (!Number.isInteger(this.anno) || this.anno < 2000 || this.anno > 2100
        || this.baseCalcolo === null || this.baseCalcolo < 0
        || !this.riferimentoProvaF24.trim()
        || !/^[0-9a-fA-F]{64}$/.test(this.hashProvaF24.trim())) return;
    const scope = 'f24-6035-' + this.anno;
    const payload = {
      annoRiferimento: this.anno, metodoCalcolo: this.metodoCalcolo,
      baseCalcolo: this.baseCalcolo, riferimentoProva: this.riferimentoProvaF24.trim(), hashProva: this.hashProvaF24.trim()
    };
    const key = await this.api.chiaveIdempotenza(scope, payload);
    await this.esegui('Proposta acconto F24 6035', () =>
      firstValueFrom(this.api.propostaF246035(payload, key)), scope);
  }

  async propostaTrimestrale(): Promise<void> {
    if (!this.liquidazioneId) return;
    const scope = 'f24-trimestrale-' + this.liquidazioneId;
    const key = await this.api.chiaveIdempotenza(scope, null);
    await this.esegui('Proposta F24 trimestrale', () =>
      firstValueFrom(this.api.propostaF24Trimestrale(this.liquidazioneId!, key)), scope);
  }

  async proposteTrimestrali(): Promise<void> {
    if (!this.liquidazioneId) return;
    await this.esegui('Proposte F24 trimestrali', () =>
      firstValueFrom(this.api.proposteF24Trimestrali(this.liquidazioneId!)));
  }

  async proposteAnnuali(): Promise<void> {
    await this.esegui('Proposte F24 annuali', () => firstValueFrom(this.api.proposteF24Annuali(this.anno)));
  }

  get riconciliazioneAnnualeValida(): boolean {
    return Number.isInteger(this.anno) && this.anno >= 2000 && this.anno <= 2100
      && this.saldoDichiarazione !== null && this.saldoDichiarazione >= 0
      && this.accontoDichiarato !== null && this.accontoDichiarato >= 0
      && this.versamentiPeriodiciDichiarati !== null && this.versamentiPeriodiciDichiarati >= 0
      && !!this.riferimentoDichiarazione.trim()
      && /^[0-9a-fA-F]{64}$/.test(this.hashDichiarazione.trim())
      && !!this.motivo.trim();
  }

  get proposta6035Valida(): boolean {
    return Number.isInteger(this.anno) && this.anno >= 2000 && this.anno <= 2100
      && this.baseCalcolo !== null && this.baseCalcolo >= 0
      && !!this.riferimentoProvaF24.trim()
      && /^[0-9a-fA-F]{64}$/.test(this.hashProvaF24.trim());
  }

  get proposta6099Valida(): boolean {
    return Number.isInteger(this.anno) && this.anno >= 2000 && this.anno <= 2100;
  }

  get riconciliazioneAccontoValida(): boolean {
    const ids = [this.registrazioneAccontoId, this.rigaAccontoId, this.registrazioneFinaleId,
      this.rigaFinaleId, this.veicoloAccontoId];
    return ids.every(value => value !== null && Number.isInteger(value) && value > 0)
      && this.imponibileAcconto !== null && this.imponibileAcconto >= 0
      && this.impostaAcconto !== null && this.impostaAcconto >= 0;
  }

  campiPropostaF24(dati: any): Array<{ etichetta: string; valore: unknown }> {
    const elementi = Array.isArray(dati) ? dati : [dati];
    const campi: Array<[string, string]> = [
      ['codiceTributo', 'Codice tributo'], ['annoRiferimento', 'Anno'], ['annoBaseCalcolo', 'Anno base di calcolo'],
      ['metodoCalcolo', 'Metodo di calcolo'], ['baseCalcolo', 'Base di calcolo'],
      ['impostaBase', 'Imposta base'], ['interessi', 'Interessi / maggiorazione 1% (se dovuta)'],
      ['importoTotale', 'Importo totale'], ['importoProposto', 'Importo proposto'],
      ['importoGiaVersato', 'Importo già versato'], ['percentualeCalcolo', 'Percentuale applicata'], ['riferimentoProva', 'Riferimento prova'], ['hashProva', 'Hash prova'],
      ['acconto6035Applicato', 'Acconto 6035 applicato'], ['scadenza', 'Scadenza']
    ];
    return elementi.flatMap(elemento => campi
      .filter(([chiave]) => elemento?.[chiave] !== null && elemento?.[chiave] !== undefined)
      .map(([chiave, etichetta]) => ({ etichetta, valore: elemento[chiave] })));
  }

  async onProva(event: Event): Promise<void> {
    this.fileProva = (event.target as HTMLInputElement).files?.[0] ?? null;
  }

  async onZip(event: Event): Promise<void> {
    this.fileZip = (event.target as HTMLInputElement).files?.[0] ?? null;
  }
}
