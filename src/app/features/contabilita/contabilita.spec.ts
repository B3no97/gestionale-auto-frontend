import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ContabilitaComponent } from './contabilita';
import { environment } from '../../../environments/environment';
import { ActionDialogService } from '../../shared/action-dialog/action-dialog.service';

describe('ContabilitaComponent - prima nota e partitari isolati', () => {
  let http: HttpTestingController;
  let component: ContabilitaComponent;
  let actionDialog: jasmine.SpyObj<ActionDialogService>;
  const apiUrl = environment.apiUrl;

  const caricaDatiIniziali = (): void => {
    http.expectOne(`${apiUrl}/contabilita/conti`).flush([
      { id: 1, codice: '110', descrizione: 'Crediti clienti', classe: 'ATTIVITA', tipoPartitario: 'CLIENTE', movimentabile: true, attivo: true },
      { id: 2, codice: '400', descrizione: 'Ricavi', classe: 'RICAVO', tipoPartitario: 'NESSUNO', movimentabile: true, attivo: true },
      { id: 3, codice: '210', descrizione: 'Debiti fornitori', classe: 'PASSIVITA', tipoPartitario: 'FORNITORE', movimentabile: true, attivo: true }
    ]);
    http.expectOne(`${apiUrl}/contabilita/causali`).flush([]);
    http.expectOne(`${apiUrl}/amministrazione/anagrafiche`).flush([
      { id: 10, denominazione: 'Cliente fittizio', ruolo: 'CLIENTE' },
      { id: 20, denominazione: 'Fornitore fittizio', ruolo: 'FORNITORE' },
      { id: 30, denominazione: 'Controparte mista', ruolo: 'ENTRAMBI' }
    ]);
    http.expectOne(`${apiUrl}/contabilita/prima-nota`).flush([]);
    http.expectOne(`${apiUrl}/contabilita/periodi`).flush([
      { id: 1, anno: 2026, dataInizio: '2026-01-01', dataFine: '2026-12-31', stato: 'APERTO' }
    ]);
  };

  beforeEach(async () => {
    actionDialog = jasmine.createSpyObj<ActionDialogService>('ActionDialogService', ['open']);
    await TestBed.configureTestingModule({
      imports: [ContabilitaComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActionDialogService, useValue: actionDialog }]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(ContabilitaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
    caricaDatiIniziali();
    await fixture.whenStable();
  });

  afterEach(() => http.verify());


  it('apre modale interna per storno con data e motivo obbligatori, senza API anticipata', () => {
    component.storna({ id: 45, stato: 'CONTABILIZZATA', stornoId: null,
      descrizione: 'Fattura fornitore', dataRegistrazione: '2026-10-12' } as any);
    expect(actionDialog.open).toHaveBeenCalledTimes(1);
    const options = actionDialog.open.calls.mostRecent().args[0];
    expect(options.title).toBe('Storna scrittura contabilizzata');
    expect(options.dateLabel).toContain('Data registrazione');
    expect(options.reasonRequired).toBeTrue();
    expect(options.summary?.map(x => x.value).join(' ')).toContain('#45');
    http.expectNone(apiUrl + '/contabilita/prima-nota/45/storna');
  });

  it('carica conti, causali, anagrafiche, prima nota e periodi tramite API simulate', () => {
    expect(component.anagrafiche.length).toBe(3);
    expect(component.periodi.length).toBe(1);
    expect(component.periodoApertoPerData('2026-06-30')).toBeTrue();
    expect(component.periodoApertoPerData('2027-01-01')).toBeFalse();
  });

  it('rifiuta righe senza importo, con Dare e Avere insieme o con più di due decimali', async () => {
    const casi = [
      { dare: 0, avere: 0 },
      { dare: 10, avere: 5 },
      { dare: 1.234, avere: 0 },
      { dare: Number.NaN, avere: 0 }
    ];

    for (const caso of casi) {
      component.nuovaScrittura.righe = [
        { numeroRiga: 1, contoId: 1, anagraficaId: 10, descrizione: '', dare: caso.dare, avere: caso.avere },
        { numeroRiga: 2, contoId: 2, anagraficaId: null, descrizione: '', dare: 0, avere: 10 }
      ];
      expect(component.righeBozzaValide).toBeFalse();
      await component.creaBozzaPrimaNota();
      http.expectNone(`${apiUrl}/contabilita/prima-nota/bozze`);
    }
    expect(component.errore).toContain('massimo due decimali');
  });

  it('blocca il cliente senza anagrafica sul conto clienti', async () => {
    component.nuovaScrittura.righe = [
      { numeroRiga: 1, contoId: 1, anagraficaId: null, descrizione: '', dare: 100, avere: 0 },
      { numeroRiga: 2, contoId: 2, anagraficaId: null, descrizione: '', dare: 0, avere: 100 }
    ];
    expect(component.richiedeAnagrafica(1)).toBeTrue();
    expect(component.righeBozzaValide).toBeFalse();
    await component.creaBozzaPrimaNota();
    http.expectNone(`${apiUrl}/contabilita/prima-nota/bozze`);
    expect(component.errore).toContain('obbligatorio selezionare');
  });

  it('blocca il fornitore senza anagrafica sul conto fornitori', async () => {
    component.nuovaScrittura.righe = [
      { numeroRiga: 1, contoId: 3, anagraficaId: null, descrizione: '', dare: 100, avere: 0 },
      { numeroRiga: 2, contoId: 2, anagraficaId: null, descrizione: '', dare: 0, avere: 100 }
    ];
    expect(component.righeBozzaValide).toBeFalse();
    await component.creaBozzaPrimaNota();
    http.expectNone(`${apiUrl}/contabilita/prima-nota/bozze`);
  });

  it('rifiuta un ruolo incompatibile e accetta una controparte con ruolo misto', () => {
    component.nuovaScrittura.righe = [
      { numeroRiga: 1, contoId: 1, anagraficaId: 20, descrizione: '', dare: 100, avere: 0 },
      { numeroRiga: 2, contoId: 2, anagraficaId: null, descrizione: '', dare: 0, avere: 100 }
    ];
    expect(component.righeBozzaValide).toBeFalse();
    component.nuovaScrittura.righe[0].anagraficaId = 30;
    expect(component.righeBozzaValide).toBeTrue();
  });

  it('invia una bozza valida soltanto all’API simulata e ricarica le liste simulate', async () => {
    component.nuovaScrittura.descrizione = 'Registrazione fittizia';
    component.nuovaScrittura.righe = [
      { numeroRiga: 1, contoId: 1, anagraficaId: 10, descrizione: 'Cliente', dare: 100, avere: 0 },
      { numeroRiga: 2, contoId: 2, anagraficaId: null, descrizione: 'Contropartita', dare: 0, avere: 100 }
    ];

    const saving = component.creaBozzaPrimaNota();
    const request = http.expectOne(`${apiUrl}/contabilita/prima-nota/bozze`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.righe.length).toBe(2);
    expect(request.request.body.righe[0].anagraficaId).toBe(10);
    request.flush({ id: 99, stato: 'BOZZA' });
    await Promise.resolve();
    caricaDatiIniziali();
    await saving;

    expect(component.successo).toContain('Bozza di prima nota salvata');
    expect(component.salvataggio).toBeFalse();
  });

  it('seleziona il partitario cliente e passa intervallo e controparte corretti', async () => {
    component.aggiornaTipoPartitario('CLIENTE');
    component.aggiornaAnagraficaPartitario(10);
    const loading = component.caricaPartitario();
    const request = http.expectOne(request => request.url === `${apiUrl}/contabilita/partitari/CLIENTE/10`);
    expect(request.request.method).toBe('GET');
    expect(request.request.params.get('dal')).toBe(component.reportDal);
    expect(request.request.params.get('al')).toBe(component.reportAl);
    request.flush([{
      data: '2026-01-01', primaNotaId: 99, descrizionePrimaNota: 'Fattura fittizia',
      contoCodice: 'CLIENTI', contoDescrizione: 'Crediti verso clienti',
      numeroRiga: 1, descrizioneRiga: 'Saldo cliente', documentoId: null,
      numeroDocumento: null, dare: 100, avere: 0, saldoProgressivo: 100
    }]);
    await loading;

    expect(component.partitarioCaricato).toBeTrue();
    expect(component.partitario.length).toBe(1);
    expect(component.saldoFinalePartitario).toBe(100);
    expect(component.caricamentoPartitario).toBeFalse();
  });

  it('distingue un partitario caricato senza movimenti da uno non ancora caricato', async () => {
    component.aggiornaAnagraficaPartitario(10);
    const loading = component.caricaPartitario();
    http.expectOne(request => request.url === `${apiUrl}/contabilita/partitari/CLIENTE/10`).flush([]);
    await loading;

    expect(component.partitarioCaricato).toBeTrue();
    expect(component.partitario).toEqual([]);
    expect(component.saldoFinalePartitario).toBe(0);
  });

  it('azzera il risultato quando cambiano controparte, tipo o date e scarta ruoli incompatibili', () => {
    component.anagraficaPartitarioId = 10;
    component.partitario = [{ saldoProgressivo: 100 }] as any;
    component.partitarioCaricato = true;

    component.aggiornaDatePartitario();
    expect(component.partitario).toEqual([]);
    expect(component.partitarioCaricato).toBeFalse();

    component.partitario = [{ saldoProgressivo: 100 }] as any;
    component.partitarioCaricato = true;
    component.aggiornaTipoPartitario('FORNITORE');
    expect(component.anagraficaPartitarioId).toBeNull();
    expect(component.partitario).toEqual([]);
    expect(component.partitarioCaricato).toBeFalse();

    component.aggiornaAnagraficaPartitario(20);
    expect(component.anagraficaPartitarioId).toBe(20);
    expect(component.anagraficheCompatibiliPartitario().map(a => a.id)).toEqual([20, 30]);
  });

  it('impedisce richieste duplicate mentre il partitario è in caricamento', async () => {
    component.aggiornaAnagraficaPartitario(10);
    const first = component.caricaPartitario();
    const request = http.expectOne(request => request.url === `${apiUrl}/contabilita/partitari/CLIENTE/10`);
    await component.caricaPartitario();
    http.expectNone(`${apiUrl}/contabilita/partitari/CLIENTE/10`);
    request.flush([]);
    await first;
    expect(component.caricamentoPartitario).toBeFalse();
  });

  it('gestisce un errore API senza lasciare il partitario in caricamento', async () => {
    component.aggiornaAnagraficaPartitario(10);
    const loading = component.caricaPartitario();
    http.expectOne(request => request.url === `${apiUrl}/contabilita/partitari/CLIENTE/10`)
      .flush({ message: 'Errore simulato' }, { status: 500, statusText: 'Server Error' });
    await loading;

    expect(component.partitarioCaricato).toBeFalse();
    expect(component.caricamentoPartitario).toBeFalse();
    expect(component.errore).toBe('Errore simulato');
  });

  it('carica lo scadenziario documentale senza trattare il totale come residuo', async () => {
    const loading = component.caricaScadenziario();
    const request = http.expectOne(`${apiUrl}/contabilita/scadenziario-documentale`);
    expect(request.request.method).toBe('GET');
    request.flush([{
      documentoId: 90, numeroDocumento: 'FT-90', tipoDocumento: 'FATTURA_VENDITA',
      statoDocumento: 'REGISTRATO', dataDocumento: '2026-06-01', dataScadenza: '2026-06-30',
      controparte: 'Cliente sintetico', totaleDocumento: 122, valuta: 'EUR', primaNotaId: 12,
      statoPrimaNota: 'CONTABILIZZATA', darePartitarioCollegato: 122, averePartitarioCollegato: 0,
      residuoCerto: false, residuoIncerto: true, statoPagamenti: 'NON_VERIFICABILI',
      notaAffidabilita: 'Residuo non determinabile'
    }]);
    await loading;
    expect(component.scadenziarioCaricato).toBeTrue();
    expect(component.scadenzeDocumentali[0].totaleDocumento).toBe(122);
    expect(component.scadenzeDocumentali[0].residuoCerto).toBeFalse();
    expect(component.scadenzeFiltrate.length).toBe(1);
    component.ricercaScadenziario = 'FT-90';
    expect(component.scadenzeFiltrate[0].documentoId).toBe(90);
  });

  it('mostra errore API nello scadenziario e consente il retry', async () => {
    const loading = component.caricaScadenziario();
    http.expectOne(`${apiUrl}/contabilita/scadenziario-documentale`)
      .flush({ message: 'Servizio non disponibile' }, { status: 503, statusText: 'Unavailable' });
    await loading;
    expect(component.scadenziarioCaricato).toBeFalse();
    expect(component.caricamentoScadenziario).toBeFalse();
    expect(component.errore).toBe('Servizio non disponibile');
  });

  it('contabilizza una bozza quadrata solo tramite la conferma nella modale', async () => {
    component.contabilizza({ id: 61, stato: 'BOZZA', differenza: 0, descrizione: 'Scrittura demo' } as any);
    expect(actionDialog.open).toHaveBeenCalledTimes(1);
    const options = actionDialog.open.calls.mostRecent().args[0];
    expect(options.confirmLabel).toBe('Contabilizza scrittura');
    const posting = options.execute({ reason: '', date: '' });
    const request = http.expectOne(`${apiUrl}/contabilita/prima-nota/61/contabilizza`);
    expect(request.request.method).toBe('POST');
    request.flush({ id: 61, stato: 'CONTABILIZZATA' });
    await Promise.resolve();
    caricaDatiIniziali();
    await posting;
    expect(component.salvataggio).toBeFalse();
    expect(component.successo).toContain('Scrittura contabilizzata');
  });

  it('annulla una bozza soltanto con il motivo inserito nella modale', async () => {
    component.annullaBozza({ id: 62, stato: 'BOZZA', descrizione: 'Bozza demo' } as any);
    expect(actionDialog.open).toHaveBeenCalledTimes(1);
    const options = actionDialog.open.calls.mostRecent().args[0];
    expect(options.reasonRequired).toBeTrue();
    const cancelling = options.execute({ reason: 'Annullamento fittizio', date: '' });
    const request = http.expectOne(`${apiUrl}/contabilita/prima-nota/62/annulla`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body.motivo).toBe('Annullamento fittizio');
    request.flush({ id: 62, stato: 'ANNULLATA' });
    await Promise.resolve();
    caricaDatiIniziali();
    await cancelling;
    expect(component.successo).toContain('Bozza annullata');
  });

  it('rifiuta date impossibili nel dialogo di storno senza inviare richieste', async () => {
    component.storna({ id: 63, stato: 'CONTABILIZZATA', stornoId: null } as any);
    const options = actionDialog.open.calls.mostRecent().args[0];
    await expectAsync(options.execute({ reason: 'Rettifica', date: '2026-02-30' }))
      .toBeRejectedWithError('Inserisci una data valida nel formato AAAA-MM-GG.');
    http.expectNone(`${apiUrl}/contabilita/prima-nota/63/storna`);
  });

  it('genera lo storno dalla modale con motivo e data', async () => {
    component.storna({ id: 64, stato: 'CONTABILIZZATA', stornoId: null } as any);
    const options = actionDialog.open.calls.mostRecent().args[0];
    expect(options.reasonRequired).toBeTrue();
    expect(options.dateLabel).toBeTruthy();
    const reversing = options.execute({ date: '2026-06-30', reason: 'Storno fittizio' });
    const request = http.expectOne(`${apiUrl}/contabilita/prima-nota/64/storna`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ dataRegistrazione: '2026-06-30', motivo: 'Storno fittizio' });
    request.flush({ id: 65, stato: 'CONTABILIZZATA', stornoDiId: 64 });
    await Promise.resolve();
    caricaDatiIniziali();
    await reversing;
    expect(component.successo).toContain('Scrittura inversa generata');
  });

  it('non contabilizza bozze non quadrate e chiede conferma interna per quelle quadrate', async () => {
    const nonQuadrata = { id: 50, stato: 'BOZZA', differenza: 10 } as any;
    await component.contabilizza(nonQuadrata);
    http.expectNone(`${apiUrl}/contabilita/prima-nota/50/contabilizza`);
    expect(actionDialog.open).not.toHaveBeenCalled();

    const quadrata = { id: 51, stato: 'BOZZA', differenza: 0, descrizione: 'Scrittura demo' } as any;
    await component.contabilizza(quadrata);
    expect(actionDialog.open).toHaveBeenCalledTimes(1);
    expect(actionDialog.open.calls.mostRecent().args[0].confirmLabel).toBe('Contabilizza scrittura');
    http.expectNone(`${apiUrl}/contabilita/prima-nota/51/contabilizza`);
  });
  
  it('filtra e pagina la prima nota per stato, data e ricerca', () => {
    component.primaNota = Array.from({ length: 11 }, (_, i) => ({
      id: i + 1, dataRegistrazione: `2026-06-${String(i + 1).padStart(2, '0')}`,
      descrizione: 'Registrazione cliente ' + (i + 1), origine: 'MANUALE',
      stato: 'BOZZA', totaleDare: 100, totaleAvere: 100, differenza: 0,
      utenteCreazione: 'test', righe: []
    })) as any;
    component.ricercaPrimaNota = '';
    component.filtroStatoPrimaNota = 'BOZZA';
    component.primaNotaDal = '2026-01-01';
    component.primaNotaAl = '2026-12-31';
    component.paginaPrimaNota = 0;
    expect(component.primaNotaFiltrata.length).toBe(11);
    expect(component.primaNotaPaginata.length).toBe(10);
    expect(component.numeroPaginePrimaNota).toBe(2);
    component.ricercaPrimaNota = 'Registrazione cliente 11';
    expect(component.primaNotaFiltrata.map(x => x.id)).toEqual([11]);
  });

  it('cerca nel partitario anche per riferimento documento e conto', () => {
    component.partitario = [
      { data: '2026-06-01', primaNotaId: 5, descrizionePrimaNota: 'Fattura cliente', contoCodice: '110',
        contoDescrizione: 'Crediti clienti', numeroRiga: 1, descrizioneRiga: 'Fattura', documentoId: 90,
        numeroDocumento: 'FT-90', dare: 100, avere: 0, saldoProgressivo: 100 },
      { data: '2026-06-02', primaNotaId: 6, descrizionePrimaNota: 'Pagamento', contoCodice: '100',
        contoDescrizione: 'Banca', numeroRiga: 1, descrizioneRiga: 'Incasso', documentoId: null,
        numeroDocumento: null, dare: 0, avere: 100, saldoProgressivo: 0 }
    ];
    component.ricercaPartitario = 'FT-90';
    expect(component.partitarioFiltrato.length).toBe(1);
    expect(component.partitarioFiltrato[0].documentoId).toBe(90);
  });

  it('traduce gli stati prima nota senza esporre i codici interni', () => {
    expect(component.etichettaStatoPrimaNota('BOZZA')).toBe('Bozza');
    expect(component.etichettaStatoPrimaNota('CONTABILIZZATA')).toBe('Contabilizzata');
    expect(component.etichettaStatoPrimaNota('STORNATA')).toBe('Stornata');
    expect(component.etichettaStatoPrimaNota('ANNULLATA')).toBe('Annullata');
  });

});
