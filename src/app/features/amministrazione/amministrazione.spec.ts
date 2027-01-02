import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of, throwError } from 'rxjs';
import { AmministrazioneComponent, messaggioErroreBackend } from './amministrazione';
import { ActionDialogService } from '../../shared/action-dialog/action-dialog.service';

describe('diagnostica errori backend importazione', () => {
  it('preferisce dettaglio leggibile del backend al fallback generico', () => {
    expect(messaggioErroreBackend({ status: 422, error: {
      message: 'Conferma unificata non completata nella fase IVA: la data di ricezione non può precedere il documento.'
    } })).toContain('data di ricezione');
    expect(messaggioErroreBackend({ status: 409, error: {
      detail: 'Documento già acquisito ma registrazione IVA non riprendibile.'
    } })).toContain('non riprendibile');
    expect(messaggioErroreBackend({ status: 500, error: {} })).toBeNull();
  });
});

describe('Amministrazione - flussi documentali', () => {
  it('conferma una fattura con documento e IVA nella stessa operazione', async () => {
    const component = Object.create(AmministrazioneComponent.prototype) as AmministrazioneComponent;
    component.anteprimaImportazione = { formato: 'XML_FATTURAPA' } as any;
    component.nuovoDocumento = { tipo: 'FATTURA_ACQUISTO', dataDocumento: '2027-01-01' } as any;
    component.importazioneIdAttiva = 17;
    const unificata = spyOn(component, 'confermaFatturaUnificata').and.resolveTo();
    const soloDocumento = spyOn(component, 'confermaSoloDocumento').and.resolveTo();

    await component.confermaImportazione();

    expect(unificata).toHaveBeenCalled();
    expect(soloDocumento).not.toHaveBeenCalled();
  });

  it('mantiene la conferma separata per gli atti manuali e gli altri documenti', async () => {
    const component = Object.create(AmministrazioneComponent.prototype) as AmministrazioneComponent;
    component.anteprimaImportazione = { formato: 'PDF_ATTO_PRIVATO' } as any;
    component.nuovoDocumento = { tipo: 'ATTO_ACQUISTO', dataDocumento: '2027-01-01' } as any;
    component.importazioneIdAttiva = 18;
    const unificata = spyOn(component, 'confermaFatturaUnificata').and.resolveTo();
    const soloDocumento = spyOn(component, 'confermaSoloDocumento').and.resolveTo();

    await component.confermaImportazione();

    expect(soloDocumento).toHaveBeenCalled();
    expect(unificata).not.toHaveBeenCalled();
  });

  let component: AmministrazioneComponent;
  let fixture: ComponentFixture<AmministrazioneComponent>;
  let actionDialog: jasmine.SpyObj<ActionDialogService>;



  beforeEach(async () => {
    actionDialog = jasmine.createSpyObj<ActionDialogService>('ActionDialogService', ['open']);
    await TestBed.configureTestingModule({
      imports: [AmministrazioneComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActionDialogService, useValue: actionDialog }]
    }).compileComponents();

    fixture = TestBed.createComponent(AmministrazioneComponent);
    component = fixture.componentInstance;
  });


  it('apre la modale IVA con motivo obbligatorio e riepilogo completo', async () => {
    const registrazione = { id: 77, documentoId: 31, dataRegistrazione: '2026-11-30',
      direzione: 'ACQUISTO', stato: 'VALIDATA', righe: [] } as any;
    component.documenti = [{ id: 31, tipo: 'FATTURA_ACQUISTO', stato: 'REGISTRATO',
      numeroDocumento: 'FT-31', dataDocumento: '2026-11-29', valuta: 'EUR',
      anagrafica: { id: 4, denominazione: 'Fornitore Demo', ruolo: 'FORNITORE' } } as any];
    component.riapriRegistrazioneIva(registrazione);
    expect(actionDialog.open).toHaveBeenCalledTimes(1);
    const options = actionDialog.open.calls.mostRecent().args[0];
    expect(options.title).toBe('Riapri registrazione IVA');
    expect(options.reasonRequired).toBeTrue();
    expect(options.summary?.map(x => x.value).join(' ')).toContain('FT-31');
    expect(options.summary?.map(x => x.value).join(' ')).toContain('2026-11-30');
    expect(options.description).toContain('non genera scritture contabili');
    const post = spyOn((component as any).http, 'post').and.returnValue(of({
      id: 77, documentoId: 31, dataRegistrazione: '2026-11-30',
      direzione: 'ACQUISTO', stato: 'DA_VERIFICARE', righe: []
    }));
    const get = spyOn((component as any).http, 'get').and.returnValue(of([{
      id: 5, tipo: 'RIAPERTURA', utente: 'operatore-test', motivo: 'Correzione aliquota',
      creatoIl: '2026-12-27T08:00:00Z', datiPrecedenti: '{"stato":"VALIDATA"}',
      datiSuccessivi: '{"stato":"DA_VERIFICARE"}'
    }]));
    await options.execute({ reason: 'Correzione aliquota', date: '' });
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.calls.mostRecent().args[1]).toEqual({ motivo: 'Correzione aliquota' });
    expect(get).toHaveBeenCalledTimes(1);
    expect(component.eventiIva.get(77)?.[0].utente).toBe('operatore-test');
  });

  it('calcola avanzamento della revisione singola senza azioni massive', () => {
    component.codaImportazioni = [
      { id: 1, nomeFile: 'a.xml', stato: 'COMPLETATO' } as any,
      { id: 2, nomeFile: 'b.xml', stato: 'PRONTO' } as any,
      { id: 3, nomeFile: 'c.xml', stato: 'IGNORATO' } as any
    ];
    expect(component.avanzamentoRevisioneCoda).toEqual({ completate: 2, totali: 3, daVerificare: 1 });
  });

  it('mantiene origini e diagnostica nel disclosure avanzato chiuso', () => {
    component.anteprimaImportazione = { formato: 'XML_FATTURAPA', righe: [], riepiloghiIva: [],
      campiDocumento: { quadraturaIva: { coerente: true }, xmlCompleto: '<FatturaElettronica />' },
      avvisi: ['Avviso sintetico'], pagamenti: [], veicolo: {}, cedentePrestatore: {},
      cessionarioCommittente: {} } as any;
    component.originiCampo = { totale: 'XML' };
    fixture.detectChanges();
    const details = (Array.from(fixture.nativeElement.querySelectorAll('details')) as HTMLDetailsElement[])
      .find(element => element.textContent?.includes('Dettagli tecnici del documento'));
    expect(details).toBeTruthy();
    expect(details?.open).toBeFalse();
    expect(details?.textContent).toContain('Origine dei campi modificati');
  });

  it('non espone conferma massiva nel percorso principale', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="dialog"]')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toContain('Conferma documenti selezionati');
    expect(fixture.nativeElement.textContent).not.toContain('Conferma classificazione N5 eleggibili');
  });

  it('salva la bozza fattura con versione e origine campo', async () => {
    component.importazioneIdAttiva = 12;
    component.bozzaFatturaVersione = 0;
    component.bozzaFatturaDirty = true;
    component.direzioneDocumento = 'ACQUISTO';
    component.nuovoDocumento = { ...component.nuovoDocumento, tipo: 'FATTURA_ACQUISTO',
      dataDocumento: '2026-12-01', imponibile: 100, imposta: 22, totale: 122 } as any;
    component.originiCampo = { dataDocumento: 'XML', totale: 'MANUALE' };
    const patch = spyOn((component as any).http, 'patch').and.returnValue(of({
      importazioneId: 12, versione: 1, documento: component.nuovoDocumento,
      direzione: 'ACQUISTO', originiCampo: component.originiCampo
    }));

    const saved = await component.salvaBozzaFattura();

    expect(saved).toBeTrue();
    expect(patch).toHaveBeenCalledOnceWith(jasmine.stringMatching('/importazioni/12/bozza-fattura'),
      jasmine.objectContaining({ versioneAttesa: 0, direzione: 'ACQUISTO',
        originiCampo: jasmine.objectContaining({ dataDocumento: 'XML', totale: 'MANUALE' }) }));
    expect(component.bozzaFatturaVersione).toBe(1);
    expect(component.bozzaFatturaDirty).toBeFalse();
  });

  it('normalizza le date opzionali vuote prima di salvare la bozza fattura', async () => {
    component.importazioneIdAttiva = 12;
    component.bozzaFatturaDirty = true;
    component.bozzaFatturaVersione = 0;
    component.nuovoDocumento = {
      ...component.nuovoDocumento, dataDocumento: '2026-10-15', dataScadenza: '',
      anagraficaId: null
    } as any;
    const patch = spyOn((component as any).http, 'patch').and.returnValue(of({ versione: 1 } as any));

    expect(await component.salvaBozzaFattura()).toBeTrue();
    expect((patch.calls.argsFor(0)[1] as any).documento.dataScadenza).toBeNull();
    expect((patch.calls.argsFor(0)[1] as any).documento.anagraficaId).toBeNull();
    expect(component.bozzaFatturaVersione).toBe(1);
    expect(component.bozzaFatturaDirty).toBeFalse();
  });

  it('mantiene separato il form Nuovo documento dalla bozza della coda', () => {
    component.nuovoDocumento = { ...component.nuovoDocumento, descrizione: 'Descrizione coda' } as any;
    component.nuovoDocumentoManuale = { ...component.nuovoDocumentoManuale, descrizione: 'Descrizione manuale' } as any;

    expect(component.nuovoDocumento.descrizione).toBe('Descrizione coda');
    expect(component.nuovoDocumentoManuale.descrizione).toBe('Descrizione manuale');
  });

  it('mostra il conflitto di versione solo per HTTP 409 e il dettaglio backend negli altri errori', async () => {
    component.importazioneIdAttiva = 12;
    component.bozzaFatturaDirty = true;
    spyOn((component as any).http, 'patch').and.returnValue(throwError(() => ({
      status: 409, error: { detail: 'Versione bozza non aggiornata.' }
    })));

    expect(await component.salvaBozzaFattura()).toBeFalse();
    expect(component.errore).toContain('modificata da un’altra sessione');
  });

  it('crea una bozza IVA manuale per la fattura ordinaria e alimenta il conteggio da confermare', async () => {
    component.nuovoDocumentoManuale = { ...component.nuovoDocumentoManuale, tipo: 'FATTURA_ACQUISTO',
      dataDocumento: '2026-10-15', anagraficaId: 7, imponibile: 100, imposta: 22, totale: 122 } as any;
    spyOn(component, 'caricaTutto').and.resolveTo();
    const post = spyOn((component as any).http, 'post').and.returnValues(
      of({ id: 45, tipo: 'FATTURA_ACQUISTO', dataDocumento: '2026-10-15',
        imponibile: 100, imposta: 22, totale: 122 } as any),
      of({ id: 81, stato: 'DA_VERIFICARE' } as any)
    );
    await component.salvaDocumento();
    expect(post).toHaveBeenCalledTimes(2);
    expect(post.calls.argsFor(1)[0]).toContain('/iva/documenti/45/registrazione/bozza-manuale');
    expect((post.calls.argsFor(1)[1] as any)).toEqual(jasmine.objectContaining({ direzione: 'ACQUISTO',
      righe: jasmine.arrayContaining([jasmine.objectContaining({
        aliquotaIva: 22, imponibile: 100, imposta: 22, trattamento: 'DA_VERIFICARE'
      })]) }));
    expect(component.nuovoDocumentoManuale.descrizione).toBe('');
    component.documenti = [{ id: 45, stato: 'BOZZA' } as any];
    component.codaImportazioni = [];
    component.registrazioniIva = new Map([[45, { stato: 'DA_VERIFICARE' } as any]]);
    expect(component.conteggiStatiSemplificati.daConfermare).toBe(1);
    expect(component.conteggiStatiSemplificati.ivaDaConfermare).toBe(1);
  });

  it('conferma solo la bozza server-side e non invia JSON fiscale arbitrario', async () => {
    component.importazioneIdAttiva = 13;
    component.anteprimaImportazione = { formato: 'XML_FATTURAPA', riepiloghiIva: [{ natura: 'N1', aliquotaIva: '0', imponibile: '100', imposta: '0' }], righe: [],
      campiDocumento: {}, avvisi: [] } as any;
    component.nuovoDocumento = { ...component.nuovoDocumento, tipo: 'FATTURA_ACQUISTO',
      dataDocumento: '2026-12-01', imponibile: 100, imposta: 22, totale: 122 } as any;
    component.direzioneDocumento = 'ACQUISTO';
    component.decisioneIvaClassificazioni = ['FUORI_CAMPO'];
    component.decisioneIvaMotivo = 'Operazione fuori campo verificata';
    component.dataRicezione = '2026-12-02';
    component.dataCompetenzaDetrazione = '2026-12-01';
    component.bozzaFatturaVersione = 1;
    component.bozzaFatturaDirty = false;
    spyOn(component, 'caricaTutto').and.resolveTo();
    spyOn(component, 'caricaCodaImportazioni').and.resolveTo();
    spyOn((component as any).http, 'patch').and.returnValue(of({
      importazioneId: 13, versione: 1, documento: component.nuovoDocumento,
      direzione: 'ACQUISTO', originiCampo: {}
    }));
    const post = spyOn((component as any).http, 'post').and.returnValue(of({ id: 99 }));

    await component.confermaFatturaUnificata();

    expect(post).toHaveBeenCalledTimes(1);
    expect(post.calls.mostRecent().args[0]).toContain('/importazioni/13/conferma-unificata');
    expect(post.calls.mostRecent().args[1]).toEqual(jasmine.objectContaining({ versioneAttesa: 1,
      decisioneIva: jasmine.objectContaining({ direzione: 'ACQUISTO', righe: jasmine.arrayContaining([
        jasmine.objectContaining({ classificazione: 'FUORI_CAMPO', imponibileConfermato: 100 })
      ]), dataRicezione: '2026-12-02', dataCompetenzaDetrazione: '2026-12-01' }) }));
  });

  it('ricalcola e invia detraibilità parziale modificata per una riga mista', async () => {
    component.importazioneIdAttiva = 131;
    component.anteprimaImportazione = { formato: 'XML_FATTURAPA',
      riepiloghiIva: [{ natura: null, aliquotaIva: '22', imponibile: '200.00', imposta: '44.00' }],
      righe: [], campiDocumento: {}, avvisi: [] } as any;
    component.nuovoDocumento = { ...component.nuovoDocumento, tipo: 'FATTURA_ACQUISTO',
      dataDocumento: '2026-12-01', imponibile: 200, imposta: 44, totale: 244 } as any;
    component.direzioneDocumento = 'ACQUISTO';
    component.decisioneIvaClassificazioni = ['SPESA_PARZIALE'];
    component.decisioneIvaPercentuali = [37.5];
    component.decisioneIvaMotivo = 'Detraibilità parziale documentata';
    component.bozzaFatturaVersione = 1;
    component.bozzaFatturaDirty = false;
    expect(component.importoDetraibileRiga(0)).toBe(16.5);
    expect(component.importoIndetraibileRiga(0)).toBe(27.5);
    spyOn(component, 'caricaTutto').and.resolveTo();
    spyOn(component, 'caricaCodaImportazioni').and.resolveTo();
    const post = spyOn((component as any).http, 'post').and.returnValue(of({ id: 131 }));

    await component.confermaFatturaUnificata();

    const payload = post.calls.mostRecent().args[1] as any;
    expect(payload.decisioneIva.righe[0].percentualeDetraibilita).toBe(37.5);
  });

  it('dopo la conferma marca la fattura corrente e apre la successiva pronta', async () => {
    component.importazioneIdAttiva = 13;
    component.indiceImportazioneAttiva = 0;
    component.codaImportazioni = [
      { id: 13, nomeFile: 'prima.xml', stato: 'PRONTO' } as any,
      { id: 14, nomeFile: 'seconda.xml', stato: 'PRONTO' } as any
    ];
    spyOn(component, 'caricaTutto').and.resolveTo();
    const attiva = spyOn(component as any, 'attivaImportazione');

    await (component as any).completaImportazioneConfermata();

    expect(component.codaImportazioni[0].stato).toBe('COMPLETATO');
    expect(attiva).toHaveBeenCalledOnceWith(1);
  });

  it('normalizza snapshot completo, incompleto e legacy senza undefined o NaN', () => {
    const attiva = (preview: any) => {
      component.codaImportazioni = [{ nomeFile: 'legacy.xml', stato: 'PRONTO', preview } as any];
      (component as any).attivaImportazione(0);
      expect(component.anteprimaImportazione).not.toBeNull();
      expect(Array.isArray(component.anteprimaImportazione?.riepiloghiIva)).toBeTrue();
      expect(Array.isArray(component.anteprimaImportazione?.righe)).toBeTrue();
      expect(component.anteprimaImportazione?.campiDocumento).toEqual(jasmine.any(Object));
      expect(component.nuovoDocumento.imponibile === null || Number.isFinite(component.nuovoDocumento.imponibile)).toBeTrue();
      expect(component.nuovoDocumento.imposta === null || Number.isFinite(component.nuovoDocumento.imposta)).toBeTrue();
      expect(JSON.stringify(component.anteprimaImportazione)).not.toContain('undefined');
      expect(JSON.stringify(component.anteprimaImportazione)).not.toContain('NaN');
      fixture.detectChanges();
      const rendered = fixture.nativeElement.textContent as string;
      expect(rendered).not.toContain('undefined');
      expect(/\\bnull\\b/i.test(rendered)).toBeFalse();
      expect(rendered).not.toContain('NaN');
    };
    attiva({
      formato: 'XML_FATTURAPA', tipoSuggerito: 'FATTURA_ACQUISTO',
      campiDocumento: { importoTotaleDocumento: '122,00', data: '2026-12-01' },
      riepiloghiIva: [{ imponibile: '100,00', imposta: '22,00' }],
      righe: [], avvisi: []
    });
    attiva({ campiDocumento: null, riepiloghiIva: null, righe: null });
    attiva({});
  });

  it('carica lo storico IVA nel drawer quando il documento ha una registrazione', () => {
    const documento = {
      id: 12, tipo: 'FATTURA_ACQUISTO', stato: 'REGISTRATO',
      dataDocumento: '2026-12-01', valuta: 'EUR'
    } as any;
    component.registrazioniIva.set(12, {
      id: 77, documentoId: 12, dataRegistrazione: '2026-12-01',
      direzione: 'ACQUISTO', stato: 'DA_VERIFICARE', righe: []
    } as any);
    spyOn(component, 'caricaAllegati').and.resolveTo();
    const storico = spyOn(component, 'caricaEventiIva').and.resolveTo();

    component.apriDettaglioDocumento(documento);

    expect(storico).toHaveBeenCalledOnceWith(77);
    expect(component.documentoDettaglio).toBe(documento);
  });

  it('unifica cronologia da documento, importazione, allegati, IVA e prima nota', () => {
    component.documentoDettaglio = {
      id: 12, tipo: 'FATTURA_ACQUISTO', stato: 'REGISTRATO', dataDocumento: '2026-12-01', valuta: 'EUR',
      creatoIl: '2026-12-01T08:00:00Z', modificatoIl: '2026-12-02T09:00:00Z'
    } as any;
    component.importazioniPersistenti = [{ id: 4, nomeOriginale: 'fattura.xml', stato: 'REGISTRATA', preview: null,
      errore: null, documentoId: 12, creatoIl: '2026-12-01T07:55:00Z', sha256: null, dimensioneBytes: 100 }];
    component.allegati.set(12, [{ id: 3, nomeOriginale: 'originale.xml', tipoContenuto: 'application/xml',
      dimensioneBytes: 100, sha256: 'abc', caricatoIl: '2026-12-01T07:56:00Z' }]);
    component.registrazioniIva.set(12, { id: 77, documentoId: 12, dataRegistrazione: '2026-12-01', direzione: 'ACQUISTO', stato: 'VALIDATA', righe: [] });
    component.eventiIva.set(77, [{ id: 8, tipo: 'VALIDAZIONE', utente: 'tester', motivo: 'Controllo sintetico', creatoIl: '2026-12-03T10:00:00Z' }]);
    component.primaNoteAudit.set(12, { id: 91, dataRegistrazione: '2026-12-04', descrizione: 'Scrittura sintetica', stato: 'CONTABILIZZATA',
      utenteCreazione: 'tester', utenteContabilizzazione: 'tester', contabilizzataIl: '2026-12-04T11:00:00Z' });

    expect(component.timelineFontiCaricate).toBeFalse();
    component.eventiIvaCaricati.add(77);
    expect(component.timelineFontiCaricate).toBeTrue();
    const timeline = component.timelineDocumento;
    expect(timeline.length).toBe(7);
    expect(timeline[0].titolo).toBe('Scrittura contabilizzata');
    expect(timeline.some(evento => evento.fonte === 'Registro IVA')).toBeTrue();
    expect(timeline.some(evento => evento.fonte === 'Allegati')).toBeTrue();
    expect(timeline.some(evento => evento.fonte === 'Coda importazioni')).toBeTrue();
  });

  it('filtra e pagina separatamente i documenti attivi e archiviati', () => {
    component.documenti = Array.from({ length: 23 }, (_, i) => ({
      id: i + 1, tipo: 'FATTURA_ACQUISTO', stato: i === 22 ? 'ARCHIVIATO' : 'REGISTRATO',
      numeroDocumento: 'DOC-' + (i + 1),
      descrizione: 'Fattura sintetica ' + (i + 1), dataDocumento: '2026-12-01', valuta: 'EUR'
    } as any));
    expect(component.documentiAttivi.length).toBe(22);
    expect(component.documentiArchiviati.length).toBe(1);
    expect(component.documentiPaginati.length).toBe(10);
    expect(component.numeroPagineDocumenti).toBe(3);
    component.paginaDocumentiSuccessiva();
    expect(component.paginaDocumenti).toBe(1);
    expect(component.documentiPaginati.length).toBe(10);
    component.ricercaDocumenti = 'DOC-22';
    component.paginaDocumenti = 0;
    expect(component.documentiFiltrati.length).toBe(1);
    expect(component.documentiPaginati[0].id).toBe(22);
    component.cambiaVistaArchivio('ARCHIVIATI');
    component.ricercaDocumenti = '';
    expect(component.documentiFiltrati.length).toBe(1);
    expect(component.documentiPaginati[0].id).toBe(23);
    expect(component.paginaDocumenti).toBe(0);
  });


  it('isola esattamente i 50 documenti ZIP dai tre manuali e dal TEST archiviato', async () => {
    component.documenti = Array.from({ length: 54 }, (_, i) => ({
      id: i + 1, tipo: 'FATTURA_ACQUISTO',
      stato: i === 53 ? 'ARCHIVIATO' : 'REGISTRATO',
      numeroDocumento: 'DOC-' + (i + 1),
      dataDocumento: '2026-06-01', valuta: 'EUR'
    } as any));
    component.importazioniPersistenti = Array.from({ length: 50 }, (_, i) => ({
      id: i + 100, nomeOriginale: 'fattura-' + i + '.xml', stato: 'REGISTRATA',
      preview: { campiDocumento: { _vectoOrigine: 'ZIP', _vectoBatchId: 'batch-zip-50' } },
      errore: null, documentoId: i + 1, creatoIl: '2026-06-15T10:00:00Z',
      sha256: 'hash-' + i, dimensioneBytes: 100
    } as any));
    component.filtroOrigine = 'ZIP';
    component.filtroBatchId = 'batch-zip-50';
    expect(component.documentiFiltrati.length).toBe(50);
    component.selezionaTuttiFiltratiArchiviazione();
    expect(component.documentiSelezionatiArchiviazione.size).toBe(50);
    expect(component.documentiSelezionatiArchiviazione.has(51)).toBeFalse();
    expect(component.documentiSelezionatiArchiviazione.has(54)).toBeFalse();
  });

  it('chiede preview server-side e non invia l’archiviazione in automatico', async () => {
    component.documentiSelezionatiArchiviazione = new Set([1, 2]);
    const preview = {
      previewToken: 'token', selezionati: 2, archiviabili: 2, bloccati: 0,
      totaleArchiviabile: 244, elementi: [], anagrafiche: []
    };
    const post = spyOn((component as any).http, 'post').and.returnValue(of(preview));
    await component.apriAnteprimaArchiviazione();
    expect(post).toHaveBeenCalledOnceWith(
      jasmine.stringMatching('/documenti/archiviazione/anteprima'),
      jasmine.objectContaining({ documentoIds: [1, 2], batchId: null })
    );
    expect(component.anteprimaArchiviazione?.previewToken).toBe('token');
    expect(component.archiviazioneBatchInCorso).toBeFalse();
  });

  it('archivia gli errori coda solo tramite endpoint separato', async () => {
    component.importazioniSelezionateArchiviazione = new Set([11, 12]);
    const preview = {
      previewToken: 'queue-token', selezionati: 2, archiviabili: 2, bloccati: 0, elementi: []
    };
    const post = spyOn((component as any).http, 'post').and.returnValue(of(preview));
    await component.apriAnteprimaArchiviazioneCoda();
    expect(post.calls.mostRecent().args[0]).toContain('/importazioni/coda/archiviazione/anteprima');
    expect(component.anteprimaArchiviazioneCoda?.archiviabili).toBe(2);
  });

  it('mostra i conteggi ZIP nella modale interna e non acquisisce prima della conferma', async () => {
    const post = spyOn((component as any).http, 'post').and.returnValue(of({
      sha256Archivio: 'sha-zip', entries: 100, fileXml: 50, metadataIgnorati: 50,
      documentiAnalizzati: 50, errori: 0, elementi: []
    }));
    const file = new File(['zip-sintetico'], 'fatture.zip', { type: 'application/zip' });
    const input = document.createElement('input');
    Object.defineProperty(input, 'files', { value: [file] });
    await component.analizzaFileImportazione({ target: input } as any);
    expect(actionDialog.open).toHaveBeenCalledTimes(1);
    const options = actionDialog.open.calls.mostRecent().args[0];
    expect(options.title).toContain('ZIP');
    expect(options.summary?.find(x => x.label === 'File XML')?.value).toBe('50');
    expect(options.summary?.find(x => x.label === 'Metadati ignorati')?.value).toBe('50');
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.calls.first().args[0]).toContain('/importazioni/anteprima-zip-riepilogo');
  });

  it('separa conteggi e consultazione dei documenti attivi e archiviati', () => {
    component.documenti = [
      { id: 1, tipo: 'FATTURA_ACQUISTO', stato: 'REGISTRATO', dataDocumento: '2026-12-01', valuta: 'EUR' },
      { id: 2, tipo: 'FATTURA_ACQUISTO', stato: 'ARCHIVIATO', numeroDocumento: 'FT-ARCHIVIATO',
        dataDocumento: '2026-12-01', valuta: 'EUR' }
    ];
    expect(component.documentiAttivi.length).toBe(1);
    expect(component.documentiArchiviati.length).toBe(1);
    expect(component.documentiVisibili.map(d => d.id)).toEqual([1]);
    component.cambiaVistaArchivio('ARCHIVIATI');
    expect(component.documentiVisibili.map(d => d.id)).toEqual([2]);
  });

  it('filtra documenti per tipologia, direzione e periodo senza alterare gli originali', () => {
    component.documenti = [
      { id: 1, tipo: 'FATTURA_ACQUISTO', stato: 'REGISTRATO', dataDocumento: '2026-10-12', valuta: 'EUR', totale: 120 } as any,
      { id: 2, tipo: 'FATTURA_VENDITA', stato: 'REGISTRATO', dataDocumento: '2026-10-20', valuta: 'EUR', totale: 240 } as any,
      { id: 3, tipo: 'FATTURA_ACQUISTO', stato: 'BOZZA', dataDocumento: '2026-11-02', valuta: 'EUR', totale: 60 } as any
    ];
    component.filtroDirezione = 'ACQUISTO';
    component.filtroPeriodo = '2026-10';
    expect(component.documentiFiltrati.map(d => d.id)).toEqual([1]);
    expect(component.documenti.length).toBe(3);
  });

  it('ordina i risultati per data o importo e azzera tutti i filtri', () => {
    component.documenti = [
      { id: 1, tipo: 'FATTURA_ACQUISTO', stato: 'REGISTRATO', dataDocumento: '2026-10-12', valuta: 'EUR', totale: 120 } as any,
      { id: 2, tipo: 'FATTURA_VENDITA', stato: 'REGISTRATO', dataDocumento: '2026-10-20', valuta: 'EUR', totale: 240 } as any
    ];
    component.ordinamentoDocumenti = 'IMPORTO_DESC';
    expect(component.documentiFiltrati.map(d => d.id)).toEqual([2, 1]);
    component.filtroTipo = 'FATTURA_ACQUISTO';
    component.filtroPeriodo = '2026-10';
    component.azzeraFiltriDocumenti();
    expect(component.filtroTipo).toBe('TUTTI');
    expect(component.filtroPeriodo).toBe('');
    expect(component.ordinamentoDocumenti).toBe('DATA_DESC');
  });


  it('usa il contratto backend #87 per preview ed execute documenti', async () => {
    component.documentiSelezionatiArchiviazione = new Set([11, 12]);
    const preview = { previewToken: 'pv-50', selezionati: 2, archiviabili: 2, bloccati: 0,
      totaleArchiviabile: 100, elementi: [
        { documentoId: 11, importazioneIds: [101], hash: ['a'], blocchi: [], avvisi: [], collegamenti: [], allegati: 0, fingerprint: 'f1', tipo: 'FATTURA_ACQUISTO', stato: 'REGISTRATO', origine: 'ZIP' },
        { documentoId: 12, importazioneIds: [102], hash: ['b'], blocchi: [], avvisi: [], collegamenti: [], allegati: 0, fingerprint: 'f2', tipo: 'FATTURA_ACQUISTO', stato: 'REGISTRATO', origine: 'ZIP' }
      ], anagrafiche: [] };
    const post = spyOn((component as any).http, 'post').and.returnValue(of(preview));
    await component.apriAnteprimaArchiviazione();
    expect(post.calls.mostRecent().args[0]).toContain('/documenti/archiviazione/anteprima');
    expect(post.calls.mostRecent().args[1]).toEqual({ documentoIds: [11, 12], batchId: null });
    expect(component.anteprimaArchiviazione?.previewToken).toBe('pv-50');

    component.motivoArchiviazioneBatch = 'Rimozione batch ZIP autorizzata';
    component.confermaArchiviazioneBatch = 'ARCHIVIA 2 DOCUMENTI';
    spyOn(component, 'caricaTutto').and.resolveTo();
    spyOn(component, 'caricaCodaImportazioni').and.resolveTo();
    post.and.returnValue(of({ operazioneId: 'op-1', richiesti: 2, archiviati: 2, giaArchiviati: 0, bloccati: 0, errori: 0, elementi: [] }));
    await component.eseguiArchiviazioneBatch();
    const body = post.calls.mostRecent().args[1] as Record<string, unknown>;
    expect(post.calls.mostRecent().args[0]).toContain('/documenti/archiviazione/esegui');
    expect(body['previewToken']).toBe('pv-50');
    expect(body['operazioneId']).toEqual(jasmine.any(String));
    expect(body['conferma']).toBe('ARCHIVIA 2 DOCUMENTI');
    expect(body['tokenAnteprima']).toBeUndefined();
  });

  it('ripristina senza versioneAttesa usando motivo dalla modale', async () => {
    const documento = { id: 44, stato: 'ARCHIVIATO', numeroDocumento: 'FT-44',
      dataDocumento: '2026-10-10', valuta: 'EUR' } as any;
    spyOn(component, 'caricaTutto').and.resolveTo();
    spyOn(component, 'caricaCodaImportazioni').and.resolveTo();
    const post = spyOn((component as any).http, 'post').and.returnValue(of(void 0));
    component.ripristinaDocumento(documento);
    expect(actionDialog.open).toHaveBeenCalledTimes(1);
    const options = actionDialog.open.calls.mostRecent().args[0];
    expect(options.reasonRequired).toBeTrue();
    await options.execute({ reason: 'Ripristino verificato', date: '' });
    expect(post.calls.mostRecent().args[0]).toContain('/documenti/44/ripristina');
    expect(post.calls.mostRecent().args[1]).toEqual({ motivo: 'Ripristino verificato' });
    expect((post.calls.mostRecent().args[1] as Record<string, unknown>)['versioneAttesa']).toBeUndefined();
  });

  it('usa preview ed execute dedicati per archiviare gli errori coda', async () => {
    component.importazioniSelezionateArchiviazione = new Set([201, 202]);
    const preview = { previewToken: 'queue-pv', selezionati: 2, archiviabili: 2, bloccati: 0,
      elementi: [
        { importazioneId: 201, nomeOriginale: 'a.xml', stato: 'ERRORE', origine: 'ZIP', blocchi: [], fingerprint: 'q1' },
        { importazioneId: 202, nomeOriginale: 'b.xml', stato: 'IGNORATA', origine: 'ZIP', blocchi: [], fingerprint: 'q2' }
      ] };
    const post = spyOn((component as any).http, 'post').and.returnValue(of(preview));
    await component.apriAnteprimaArchiviazioneCoda();
    expect(post.calls.mostRecent().args[0]).toContain('/importazioni/coda/archiviazione/anteprima');
    expect((post.calls.mostRecent().args[1] as Record<string, unknown>)['importazioneIds']).toEqual([201, 202]);
    component.motivoArchiviazioneCoda = 'Pulizia separata coda';
    component.confermaArchiviazioneCoda = 'ARCHIVIA 2 ELEMENTI CODA';
    spyOn(component, 'caricaCodaImportazioni').and.resolveTo();
    post.and.returnValue(of({ operazioneId: 'queue-op', richiesti: 2, archiviati: 2, bloccati: 0, errori: 0, elementi: [] }));
    await component.eseguiArchiviazioneCoda();
    const body = post.calls.mostRecent().args[1] as Record<string, unknown>;
    expect(post.calls.mostRecent().args[0]).toContain('/importazioni/coda/archiviazione/esegui');
    expect(body['previewToken']).toBe('queue-pv');
    expect(body['operazioneId']).toEqual(jasmine.any(String));
    expect(body['conferma']).toBe('ARCHIVIA 2 ELEMENTI CODA');
  });

  it('non esegue archiviazione quando preview contiene anche un solo blocco', async () => {
    component.documentiSelezionatiArchiviazione = new Set([1, 2]);
    component.anteprimaArchiviazione = { previewToken: 'stale', selezionati: 2, archiviabili: 1, bloccati: 1,
      totaleArchiviabile: 10, elementi: [], anagrafiche: [] };
    component.motivoArchiviazioneBatch = 'Test blocco';
    component.confermaArchiviazioneBatch = 'ARCHIVIA 2 DOCUMENTI';
    const post = spyOn((component as any).http, 'post');
    await component.eseguiArchiviazioneBatch();
    expect(post).not.toHaveBeenCalled();
  });

  it('mostra svuota-coda solo negli strumenti tecnici e richiede anteprima e frase esatta', async () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).not.toContain('Svuota tutta la coda importazioni');
    component.mostraStrumentiCoda = true;
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Manutenzione coda e audit');
    expect(fixture.nativeElement.textContent).toContain('Svuota tutta la coda importazioni');
    const get = spyOn((component as any).http, 'get').and.returnValue(of({
      previewToken: 'admin-preview', conteggi: { importazioni_DA_REVISIONARE: 2, importazioni_zip_batch: 1 },
      totale: 3, scadeIl: '2027-01-02T10:00:00Z', avviso: 'Solo coda'
    }));
    await component.anteprimaSvuotaCoda();
    expect(get.calls.mostRecent().args[0]).toContain('/importazioni/coda/svuota/anteprima');
    expect(component.svuotaCodaPreview?.previewToken).toBe('admin-preview');

    const post = spyOn((component as any).http, 'post').and.returnValue(of({
      esito: 'COMPLETATO', eliminati: { importazioni_documentali: 2 }, fileStorageEliminati: 1,
      fileStoragePreservati: 0, fileTemporaneiEliminati: 0, totaleRigheEliminate: 2, messaggio: 'Coda svuotata'
    }));
    component.svuotaCodaConferma = 'SVUOTA CODA IMPORTAZIONI';
    spyOn(component, 'caricaCodaImportazioni').and.resolveTo();
    await component.eseguiSvuotaCoda();
    expect(post.calls.mostRecent().args[0]).toContain('/importazioni/coda/svuota');
    expect((post.calls.mostRecent().args[1] as Record<string, unknown>)['previewToken']).toBe('admin-preview');
    expect(component.svuotaCodaEsito?.esito).toBe('COMPLETATO');
  });

  it('non invia la cancellazione se la frase di conferma non è esatta', async () => {
    component.svuotaCodaPreview = { previewToken: 'admin-preview', conteggi: {}, totale: 0,
      scadeIl: '2027-01-02T10:00:00Z', avviso: 'Solo coda' };
    component.svuotaCodaConferma = 'SVUOTA TUTTO';
    const post = spyOn((component as any).http, 'post');
    await component.eseguiSvuotaCoda();
    expect(post).not.toHaveBeenCalled();
  });


  it('mostra la proposta N5 e richiede selezione esplicita del veicolo', async () => {
    component.importazioneIdAttiva = 41;
    const get = spyOn((component as any).http, 'get').and.returnValue(of({
      id: 8, targa: 'AB123CD', numeroTelaio: 'VIN123', marca: 'Fiat', modello: 'Panda',
      stato: 'PROPOSTO', statoVeicolo: 'Disponibile', codiceErrore: null, messaggio: 'Corrispondenza esatta; selezione esplicita richiesta.'
    }));
    await component.caricaPropostaVeicoloN5(41);
    expect(get).toHaveBeenCalledWith((component as any).baseUrl + '/importazioni/41/veicolo-proposto');
    expect(component.n5VeicoloId).toBe('');
    expect(component.n5VeicoloSelezionato).toBeNull();
    component.selezionaPropostaVeicoloN5();
    expect(component.n5VeicoloId).toBe('8');
    expect(component.n5VeicoloSelezionato?.targa).toBe('AB123CD');
    component.selezionaVeicoloN5({ id: 9, targa: 'CD456EF', numeroTelaio: null, marca: 'Ford',
      modello: 'Focus', stato: 'TROVATO', statoVeicolo: 'Disponibile', codiceErrore: null, messaggio: null, riga: null });
    expect(component.n5VeicoloId).toBe('9');
    expect(component.n5VeicoloSelezionato?.targa).toBe('CD456EF');
  });

  it('gestisce targa non trovata e mantiene il dettaglio completo del codice errore', async () => {
    component.n5RicercaTarga = 'ZZ999ZZ';
    const get = spyOn((component as any).http, 'get').and.returnValue(of([{
      id: null, targa: null, numeroTelaio: null, marca: null, modello: null,
      stato: 'DA_VERIFICARE', statoVeicolo: null, codiceErrore: 'TARGA_NON_TROVATA',
      messaggio: 'Nessun veicolo presente nell’inventario VECTO corrisponde alla targa ZZ999ZZ.', riga: 1
    }]));
    await component.cercaVeicoloN5();
    expect(get).toHaveBeenCalled();
    expect(component.n5ErroreVeicolo).toContain('TARGA_NON_TROVATA');
    expect(component.n5ErroreVeicolo).toContain('ZZ999ZZ');
  });

  it('mostra codice, messaggio e riga per incoerenza veicolo backend', async () => {
    component.importazioneIdAttiva = 41;
    component.n5RicercaTarga = 'AB123CD';
    const get = spyOn((component as any).http, 'get').and.returnValue(of({
      id: null, targa: null, numeroTelaio: null, marca: null, modello: null,
      stato: 'DA_VERIFICARE', statoVeicolo: null, codiceErrore: 'VEICOLO_INCOERENTE',
      messaggio: 'Targa e telaio identificano veicoli diversi.', riga: 2
    }));
    await component.caricaPropostaVeicoloN5(41);
    expect(component.n5ErroreVeicolo).toContain('VEICOLO_INCOERENTE');
    expect(component.n5ErroreVeicolo).toContain('Targa e telaio identificano veicoli diversi.');
    expect(component.n5ErroreVeicolo).toContain('Riga 2');
  });

});


describe('coda unica documenti e atti', () => {
  it('filtra gli atti manuali dalla stessa coda importazioni senza creare una lista separata', () => {
    const component = Object.create(AmministrazioneComponent.prototype) as any;
    component.filtroBatchCoda = '';
    component.filtroTipo = 'ATTI';
    component.filtroCoda = 'TUTTI';
    component.codaImportazioni = [
      { id: 1, stato: 'PRONTO', preview: { tipoSuggerito: 'ATTO_ACQUISTO', formato: 'ATTO_ACQUISTO_MANUALE' } },
      { id: 2, stato: 'PRONTO', preview: { tipoSuggerito: 'FATTURA_ACQUISTO', formato: 'XML_FATTURAPA' } }
    ];
    expect(component.codaImportazioniVisibili.map((x: any) => x.id)).toEqual([1]);
    component.anteprimaImportazione = { formato: 'PDF_ATTO_ACQUISTO_MANUALE' };
    expect(component.attoManualeAttivo).toBeTrue();
    component.anteprimaImportazione = { formato: 'PDF_ATTO_PRIVATO' };
    expect(component.attoManualeAttivo).toBeFalse();
  });
});
