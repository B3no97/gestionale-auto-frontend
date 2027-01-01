import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { IvaAvanzataService, evidenzeMargineCoerenti, normalizzaStatoVerificaMargine, RegimeVeicoloPayload } from './iva-avanzata.service';
import { environment } from '../../../environments/environment';

describe('IvaAvanzataService', () => {
  let service: IvaAvanzataService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(IvaAvanzataService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('mantiene DA_VERIFICARE finché una delle sei evidenze è incompleta', () => {
    const value: RegimeVeicoloPayload = {
      provenienzaAcquisto: 'PRIVATO', trattamento: 'REGIME_MARGINE', metodoMargine: 'GLOBALE',
      statoVerifica: 'VALIDATO', identitaVeicoloVerificata: true, provenienzaVerificata: true,
      mancataDetraibilitaDocumentata: true, tipologiaCedente: 'PRIVATO',
      riferimentoProva: 'atto acquisto', attestazione: ''
    };
    expect(normalizzaStatoVerificaMargine(value)).toBe('DA_VERIFICARE');
    value.attestazione = 'Acquisto da privato - dichiarazione acquisita';
    expect(normalizzaStatoVerificaMargine(value)).toBe('VALIDATO');
  });

  it('accetta solo le combinazioni semantiche previste dal backend', () => {
    const casi = [
      ['PRIVATO', 'PERSONA FISICA', 'Acquisto da privato'],
      ['REGIME_MARGINE', 'RIVENDITORE REGIME MARGINE', 'Acquisto da rivenditore in regime del margine'],
      ['FRANCHIGIA_UE', 'FRANCHIGIA UE', 'Acquisto da soggetto in franchigia UE'],
      ['IVA_NON_DETRATTA', 'IVA NON DETRATTA', 'Acquisto con IVA non detratta'],
      ['ESENTE_ART_10_27_QUINQUIES', 'ESENTE ART 10 27 QUINQUIES', 'Acquisto esente art. 10']
    ];
    for (const [provenienzaAcquisto, tipologiaCedente, attestazione] of casi) {
      expect(evidenzeMargineCoerenti({
        provenienzaAcquisto, trattamento: 'REGIME_MARGINE', metodoMargine: 'GLOBALE',
        statoVerifica: 'DA_VERIFICARE', identitaVeicoloVerificata: true,
        provenienzaVerificata: true, mancataDetraibilitaDocumentata: true,
        tipologiaCedente, riferimentoProva: 'Atto 1', attestazione
      } as RegimeVeicoloPayload)).withContext(provenienzaAcquisto).toBeTrue();
    }
  });

  it('non promuove automaticamente evidenze complete e blocca combinazioni incoerenti', () => {
    const value: RegimeVeicoloPayload = {
      provenienzaAcquisto: 'PRIVATO', trattamento: 'REGIME_MARGINE', metodoMargine: 'GLOBALE',
      statoVerifica: 'DA_VERIFICARE', identitaVeicoloVerificata: true, provenienzaVerificata: true,
      mancataDetraibilitaDocumentata: true, tipologiaCedente: 'Privato',
      riferimentoProva: 'Atto 1', attestazione: 'Acquisto da privato documentato'
    };
    expect(evidenzeMargineCoerenti(value)).toBeTrue();
    expect(normalizzaStatoVerificaMargine(value)).toBe('DA_VERIFICARE');
    value.statoVerifica = 'VALIDATO';
    expect(normalizzaStatoVerificaMargine(value)).toBe('VALIDATO');
    value.tipologiaCedente = 'Rivenditore regime margine';
    expect(evidenzeMargineCoerenti(value)).toBeFalse();
    expect(normalizzaStatoVerificaMargine(value)).toBe('DA_VERIFICARE');
  });

  it('riusa la chiave idempotente per lo stesso payload e ne genera una nuova se cambia', async () => {
    const first = await service.chiaveIdempotenza('test-payload', { importo: 100, motivo: 'A' });
    const retry = await service.chiaveIdempotenza('test-payload', { motivo: 'A', importo: 100 });
    expect(retry).toBe(first);
    service.consumaChiaveIdempotenza('test-payload');
    const changed = await service.chiaveIdempotenza('test-payload', { importo: 101, motivo: 'A' });
    const retryChanged = await service.chiaveIdempotenza('test-payload', { importo: 101, motivo: 'A' });
    expect(retryChanged).toBe(changed);
    service.consumaChiaveIdempotenza('test-payload');
    const afterSuccess = await service.chiaveIdempotenza('test-payload', { importo: 101, motivo: 'A' });
    expect(afterSuccess).not.toBe(changed);
    service.consumaChiaveIdempotenza('test-payload');
  });

  it('distingue le prove di pagamento anche se nome e dimensione del file coincidono', async () => {
    const firstFile = new File(['uno'], 'ricevuta.pdf', { type: 'application/pdf', lastModified: 1 });
    const changedFile = new File(['due'], 'ricevuta.pdf', { type: 'application/pdf', lastModified: 1 });
    const first = await service.chiaveIdempotenza('prova-test', {
      file: firstFile, dataPagamento: '2027-01-01', riferimentoTransazione: 'TRX'
    });
    const retry = await service.chiaveIdempotenza('prova-test', {
      file: firstFile, dataPagamento: '2027-01-01', riferimentoTransazione: 'TRX'
    });
    const changed = await service.chiaveIdempotenza('prova-test', {
      file: changedFile, dataPagamento: '2027-01-01', riferimentoTransazione: 'TRX'
    });
    expect(retry).toBe(first);
    expect(changed).not.toBe(first);
    service.consumaChiaveIdempotenza('prova-test');
  });

  it('conferma una fattura singola con le due date opzionali', () => {
    const payload = {
      direzione: 'ACQUISTO', motivo: 'Verifica documento', righe: [],
      dataRicezione: '2027-01-02', dataCompetenzaDetrazione: '2027-01-01'
    };
    service.confermaSingola(42, payload).subscribe();
    const req = http.expectOne(environment.apiUrl + '/iva/revisione/documenti/42/conferma');
    expect(req.request.method).toBe('PUT');
    expect(req.request.body).toEqual(payload);
    req.flush({ registrazione: { dataRicezione: payload.dataRicezione,
      dataCompetenzaDetrazione: payload.dataCompetenzaDetrazione } });
  });

  it('invia Idempotency-Key per la riconciliazione acconto', () => {
    const key = service.nuovaChiaveIdempotenza();
    const payload = {
      registrazioneAccontoId: 1, rigaAccontoId: 2, registrazioneFinaleId: 3,
      rigaFinaleId: 4, veicoloId: 5, imponibile: 100, imposta: 22
    };
    service.riconciliaAcconto(payload, key).subscribe();
    const req = http.expectOne(environment.apiUrl + '/iva/acconti/riconciliazioni');
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBe(key);
    expect(req.request.body).toEqual(payload);
    req.flush({ id: 1 }, { status: 201, statusText: 'Created' });
  });

  it('mantiene lo stesso header nelle prove pagamento multipart', () => {
    const key = service.nuovaChiaveIdempotenza();
    const file = new File(['prova'], 'ricevuta.pdf', { type: 'application/pdf' });
    service.caricaProvaPagamento(7, file, '2027-01-01', 'TRX-1', key).subscribe();
    const req = http.expectOne(environment.apiUrl + '/iva/acconti/documenti/7/prove-pagamento');
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBe(key);
    expect(req.request.body instanceof FormData).toBeTrue();
    req.flush({ id: 2 }, { status: 201, statusText: 'Created' });
  });

  it('rende leggibili capienza e doppia allocazione', () => {
    expect(service.messaggioErrore({ status: 409, error: { code: 'ACCONTO_CAPACITA_SUPERATA' } }))
      .toContain('capienza residua');
    expect(service.messaggioErrore({ status: 409, error: { code: 'ALLOCAZIONE_DUPLICATA' } }))
      .toContain('doppio conteggio');
  });

  it('traduce i conflitti 409 effettivamente restituiti dal backend', () => {
    expect(service.messaggioErrore({ status: 409, error: { message: "Sovra-allocazione: l'importo supera la capienza residua della riga acconto." } }))
      .toContain('capienza residua');
    expect(service.messaggioErrore({ status: 409, error: { message: 'Questa riga acconto è già allocata alla riga finale.' } }))
      .toContain('doppio conteggio');
  });

  it('rende leggibili i conflitti 409', () => {
    expect(service.messaggioErrore({ status: 409, error: { message: 'Chiave già usata con dati diversi' } }))
      .toBe('Chiave già usata con dati diversi');
    expect(service.messaggioErrore({ status: 409, error: {} })).toContain('conflitto');
  });

  it('allinea GET e PUT della classificazione veicolo', () => {
    service.getRegimeVeicolo(12).subscribe();
    const get = http.expectOne(environment.apiUrl + '/iva/veicoli/12/regime');
    expect(get.request.method).toBe('GET');
    get.flush({ autoId: 12, statoVerifica: 'DA_VERIFICARE' });
    const payload: RegimeVeicoloPayload = {
      provenienzaAcquisto: 'PRIVATO', trattamento: 'REGIME_MARGINE', metodoMargine: 'GLOBALE',
      statoVerifica: 'DA_VERIFICARE', identitaVeicoloVerificata: false,
      provenienzaVerificata: false, mancataDetraibilitaDocumentata: false
    };
    service.salvaRegimeVeicolo(12, payload).subscribe();
    const put = http.expectOne(environment.apiUrl + '/iva/veicoli/12/regime');
    expect(put.request.method).toBe('PUT');
    expect(put.request.body).toEqual(payload);
    put.flush({ ...payload, autoId: 12, validatoIl: null });
  });

  it('consulta le prove di pagamento e le rettifiche', () => {
    service.provePagamento(7).subscribe();
    const prove = http.expectOne(environment.apiUrl + '/iva/acconti/documenti/7/prove-pagamento');
    expect(prove.request.method).toBe('GET');
    prove.flush([]);
    service.rettifiche(9).subscribe();
    const rettifiche = http.expectOne(environment.apiUrl + '/iva/liquidazioni-periodiche/9/rettifiche');
    expect(rettifiche.request.method).toBe('GET');
    rettifiche.flush([]);
    service.differimenti().subscribe();
    const differimenti = http.expectOne(environment.apiUrl + '/iva/differimenti');
    expect(differimenti.request.method).toBe('GET');
    differimenti.flush([]);
  });

  it('invia le azioni IVA con chiave e consulta le proposte trimestrali e annuali', () => {
    const key = 'key-contract';
    service.creaRettifica(9, 'Motivo verificato', key).subscribe();
    const rettifica = http.expectOne(environment.apiUrl + '/iva/liquidazioni-periodiche/9/rettifiche');
    expect(rettifica.request.method).toBe('POST');
    expect(rettifica.request.body).toEqual({ motivo: 'Motivo verificato' });
    expect(rettifica.request.headers.get('Idempotency-Key')).toBe(key);
    rettifica.flush({});
    service.creaDifferimento(9, key).subscribe();
    const differimento = http.expectOne(environment.apiUrl + '/iva/liquidazioni-periodiche/9/differimento');
    expect(differimento.request.method).toBe('POST');
    expect(differimento.request.headers.get('Idempotency-Key')).toBe(key);
    differimento.flush({});
    service.riconciliazioneAnnuale({ anno: 2026, motivo: 'Dichiarazione' }, key).subscribe();
    const annuale = http.expectOne(environment.apiUrl + '/iva/riconciliazioni-annuali');
    expect(annuale.request.method).toBe('POST');
    expect(annuale.request.headers.get('Idempotency-Key')).toBe(key);
    annuale.flush({});
    service.propostaF246035({ annoRiferimento: 2026, metodoCalcolo: 'STORICO', baseCalcolo: 100 }, key).subscribe();
    const f6035 = http.expectOne(environment.apiUrl + '/iva/f24/6035/proposta');
    expect(f6035.request.headers.get('Idempotency-Key')).toBe(key);
    f6035.flush({});
    service.propostaF246099(2026, key).subscribe();
    const f6099 = http.expectOne(environment.apiUrl + '/iva/riconciliazioni-annuali/2026/f24-6099');
    expect(f6099.request.headers.get('Idempotency-Key')).toBe(key);
    f6099.flush({});
    service.propostaF24Trimestrale(9, key).subscribe();
    const trimestrale = http.expectOne(environment.apiUrl + '/iva/liquidazioni-periodiche/9/f24-proposta');
    expect(trimestrale.request.headers.get('Idempotency-Key')).toBe(key);
    trimestrale.flush({});
    service.proposteF24Trimestrali(9).subscribe();
    const getTrimestrali = http.expectOne(environment.apiUrl + '/iva/liquidazioni-periodiche/9/f24-proposte');
    expect(getTrimestrali.request.method).toBe('GET');
    getTrimestrali.flush([]);
    service.proposteF24Annuali(2026).subscribe();
    const getAnnuali = http.expectOne(environment.apiUrl + '/iva/riconciliazioni-annuali/2026/f24-proposte');
    expect(getAnnuali.request.method).toBe('GET');
    getAnnuali.flush([]);
  });

  it('allinea upload e consultazione del batch ZIP e scansione orfani dry-run', () => {
    const file = new File(['zip'], 'fatture.zip', { type: 'application/zip' });
    service.importaZipBatch(file).subscribe();
    const upload = http.expectOne(environment.apiUrl + '/amministrazione/importazioni/zip-batch');
    expect(upload.request.method).toBe('POST');
    expect(upload.request.body instanceof FormData).toBeTrue();
    upload.flush({ batchId: 'batch-1', hashArchivio: 'sha256', stato: 'IN_CORSO' }, { status: 202, statusText: 'Accepted' });
    service.zipBatch('batch-1').subscribe();
    const batch = http.expectOne(environment.apiUrl + '/amministrazione/importazioni/zip-batch/batch-1');
    expect(batch.request.method).toBe('GET');
    batch.flush({ batchId: 'batch-1', stato: 'IN_CORSO' });
    service.zipBatchVoci('batch-1').subscribe();
    const voci = http.expectOne(environment.apiUrl + '/amministrazione/importazioni/zip-batch/batch-1/voci');
    expect(voci.request.method).toBe('GET');
    voci.flush([]);
    service.scansioneOrfani().subscribe();
    const scan = http.expectOne(environment.apiUrl + '/amministrazione/importazioni/zip-orphan-scan');
    expect(scan.request.method).toBe('POST');
    scan.flush({ cancellazioniEseguite: false });
    service.reportScansioniOrfani().subscribe();
    const reports = http.expectOne(environment.apiUrl + '/amministrazione/importazioni/zip-orphan-scan');
    expect(reports.request.method).toBe('GET');
    reports.flush([]);
  });

});