import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { IvaAvanzataService, normalizzaStatoVerificaMargine, RegimeVeicoloPayload } from './iva-avanzata.service';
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
    value.attestazione = 'Dichiarazione acquisita';
    expect(normalizzaStatoVerificaMargine(value)).toBe('VALIDATO');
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
    service.riconciliaAcconto({ registrazioneAccontoId: 1 }, key).subscribe();
    const req = http.expectOne(environment.apiUrl + '/iva/acconti/riconciliazioni');
    expect(req.request.method).toBe('POST');
    expect(req.request.headers.get('Idempotency-Key')).toBe(key);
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

  it('rende leggibili i conflitti 409', () => {
    expect(service.messaggioErrore({ status: 409, error: { message: 'Chiave già usata con dati diversi' } }))
      .toBe('Chiave già usata con dati diversi');
    expect(service.messaggioErrore({ status: 409, error: {} })).toContain('conflitto');
  });
});
