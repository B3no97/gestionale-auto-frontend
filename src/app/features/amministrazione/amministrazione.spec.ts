import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { AmministrazioneComponent } from './amministrazione';
import { ActionDialogService } from '../../shared/action-dialog/action-dialog.service';

describe('Amministrazione - conferma massiva importazioni', () => {
  let component: AmministrazioneComponent;
  let fixture: ComponentFixture<AmministrazioneComponent>;
  let actionDialog: jasmine.SpyObj<ActionDialogService>;

  const riepilogo = {
    selezionati: 2, validi: 1, bloccati: 1, duplicati: 0,
    acquisto: 1, vendita: 0, daVerificare: 1, anomalie: 0,
    elementi: [
      { id: 12, nomeOriginale: 'acquisto.xml', direzione: 'ACQUISTO', esito: 'VALIDO',
        confermabile: true, motivi: [], avvisi: ['Controllare la data'] },
      { id: 13, nomeOriginale: 'incerto.xml', direzione: 'DA_VERIFICARE', esito: 'BLOCCATO',
        confermabile: false, motivi: ['Direzione non riconosciuta'], avvisi: [] }
    ]
  };

  beforeEach(async () => {
    actionDialog = jasmine.createSpyObj<ActionDialogService>('ActionDialogService', ['open']);
    await TestBed.configureTestingModule({
      imports: [AmministrazioneComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([]),
        { provide: ActionDialogService, useValue: actionDialog }]
    }).compileComponents();

    fixture = TestBed.createComponent(AmministrazioneComponent);
    component = fixture.componentInstance;
    component.selezionatiMassivi = new Set([12, 13]);
    component.riepilogoMassivo = riepilogo;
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

  it('mantiene la selezione e invalida il riepilogo quando cambia', () => {
    component.riepilogoMassivo = { ...riepilogo, elementi: [] };
    component.impostaSelezioneMassiva(12, false);
    expect(component.isSelezionatoMassivo(12)).toBeFalse();
    expect(component.riepilogoMassivo).toBeNull();
    component.impostaSelezioneMassiva(12, true);
    expect(component.isSelezionatoMassivo(12)).toBeTrue();
  });

  it('non modifica la selezione durante una conferma in corso', () => {
    component.confermaMassivaInCorso = true;
    component.impostaSelezioneMassiva(13, true);
    component.impostaSelezioneMassiva(12, false);
    expect(component.isSelezionatoMassivo(12)).toBeTrue();
    expect(component.isSelezionatoMassivo(13)).toBeTrue();
  });

  it('apre la modale accessibile con conteggi, direzioni e avvisi', async () => {
    component.confermaSelezionatiMassivo();
    fixture.detectChanges();
    await fixture.whenStable();

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toContain('2');
    expect(dialog.textContent).toContain('Selezionati');
    expect(dialog.textContent).toContain('Validi');
    expect(dialog.textContent).toContain('Bloccati');
    expect(dialog.textContent).toContain('Duplicati');
    expect(dialog.textContent).toContain('1 acquisti');
    expect(dialog.textContent).toContain('Controllare la data');
    expect(document.activeElement?.textContent).toContain('Annulla');
  });

  it('annulla con il pulsante senza inviare richieste', () => {
    const post = spyOn((component as any).http, 'post');
    component.confermaSelezionatiMassivo();
    fixture.detectChanges();
    component.annullaConfermaMassiva();

    expect(component.confermaMassivaAperta).toBeFalse();
    expect(post).not.toHaveBeenCalled();
  });

  it('chiude con Esc senza inviare richieste', () => {
    const post = spyOn((component as any).http, 'post');
    component.confermaSelezionatiMassivo();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(component.confermaMassivaAperta).toBeFalse();
    expect(post).not.toHaveBeenCalled();
  });

  it('invia una sola richiesta per il blocco e ignora il doppio click', async () => {
    const item = {
      id: 12, nomeFile: 'acquisto.xml', stato: 'PRONTO',
      preview: {
        tipoSuggerito: 'FATTURA_ACQUISTO',
        campiDocumento: {
          direzioneSuggerita: 'ACQUISTO', importoTotaleDocumento: '122,00',
          data: '2026-12-01', numero: '1'
        },
        riepiloghiIva: [{ imponibile: '100,00', imposta: '22,00' }],
        avvisi: []
      }
    };
    component.codaImportazioni = [item as any];
    component.selezionatiMassivi = new Set([12]);
    component.riepilogoMassivo = { ...riepilogo, selezionati: 1, validi: 1, bloccati: 0,
      duplicati: 0, acquisto: 1, vendita: 0, daVerificare: 0, anomalie: 0,
      elementi: [riepilogo.elementi[0]] };
    spyOn(component, 'caricaTutto').and.resolveTo();
    spyOn(component, 'caricaCodaImportazioni').and.resolveTo();
    const post = spyOn((component as any).http, 'post').and.returnValue(of({
      richiesti: 1, registrati: 1, giaRegistrati: 0, bloccati: 0, errori: 0,
      elementi: [{ id: 12, esito: 'REGISTRATO', documentoId: 99, motivazione: '' }]
    }));

    component.confermaSelezionatiMassivo();
    const first = component.eseguiConfermaMassiva();
    const second = component.eseguiConfermaMassiva();
    await Promise.all([first, second]);

    expect(post).toHaveBeenCalledTimes(1);
    expect(post.calls.mostRecent().args[0]).toContain('/importazioni/conferma-massiva');
    expect(component.esitoMassivo?.registrati).toBe(1);
    expect(component.confermaMassivaInCorso).toBeFalse();
    expect(component.confermaMassivaAperta).toBeFalse();
  });

  it('suddivide 50 documenti in dieci richieste sequenziali da cinque', async () => {
    const makeItem = (id: number) => ({
      id, nomeFile: 'fattura-' + id + '.xml', stato: 'PRONTO',
      preview: {
        tipoSuggerito: 'FATTURA_ACQUISTO',
        campiDocumento: { direzioneSuggerita: 'ACQUISTO', importoTotaleDocumento: '122,00', data: '2026-12-01' },
        riepiloghiIva: [{ imponibile: '100,00', imposta: '22,00' }], avvisi: []
      }
    });
    component.codaImportazioni = Array.from({ length: 50 }, (_, i) => makeItem(i + 20) as any);
    component.selezionatiMassivi = new Set(component.codaImportazioni.map(item => item.id!));
    component.riepilogoMassivo = { ...riepilogo, selezionati: 50, validi: 50, bloccati: 0,
      duplicati: 0, acquisto: 50, vendita: 0, daVerificare: 0, anomalie: 0,
      elementi: [] };
    spyOn(component, 'caricaTutto').and.resolveTo();
    spyOn(component, 'caricaCodaImportazioni').and.resolveTo();
    const post = spyOn((component as any).http, 'post').and.returnValue(of({
      richiesti: 5, registrati: 5, giaRegistrati: 0, bloccati: 0, errori: 0, elementi: []
    }));

    component.confermaSelezionatiMassivo();
    await component.eseguiConfermaMassiva();

    expect(post).toHaveBeenCalledTimes(10);
    for (let i = 0; i < 10; i++) {
      expect((post.calls.argsFor(i)[1] as { elementi: unknown[] }).elementi.length).toBe(5);
    }
    expect(component.esitoMassivo?.registrati).toBe(50);
    expect(component.progressoMassivo).toBe(50);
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
      numeroDocumento: i === 22 ? 'TEST-ARCHIVIATO' : 'DOC-' + (i + 1),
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
      numeroDocumento: i === 53 ? 'TEST-ARCHIVIATO' : 'DOC-' + (i + 1),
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
      { id: 2, tipo: 'FATTURA_ACQUISTO', stato: 'ARCHIVIATO', numeroDocumento: 'TEST-ARCHIVIATO',
        dataDocumento: '2026-12-01', valuta: 'EUR' }
    ];
    expect(component.documentiAttivi.length).toBe(1);
    expect(component.documentiArchiviati.length).toBe(1);
    expect(component.documentiVisibili.map(d => d.id)).toEqual([1]);
    component.cambiaVistaArchivio('ARCHIVIATI');
    expect(component.documentiVisibili.map(d => d.id)).toEqual([2]);
  });

  it('mostra l’azione TEST solo per numero o descrizione con prefisso TEST-', () => {
    component.documenti = [
      { id: 71, tipo: 'FATTURA_ACQUISTO', stato: 'REGISTRATO', numeroDocumento: 'TEST-IVA-1',
        dataDocumento: '2026-12-01', valuta: 'EUR' },
      { id: 72, tipo: 'FATTURA_ACQUISTO', stato: 'REGISTRATO', numeroDocumento: 'FT-2',
        descrizione: 'TEST- record sintetico', dataDocumento: '2026-12-01', valuta: 'EUR' },
      { id: 73, tipo: 'FATTURA_ACQUISTO', stato: 'REGISTRATO', numeroDocumento: 'FT-3',
        dataDocumento: '2026-12-01', valuta: 'EUR' }
    ];
    fixture.detectChanges();
    const rows = fixture.nativeElement.querySelectorAll('tbody > ng-container tr');
    expect(component.puoArchiviareDocumentoTest(component.documenti[0])).toBeTrue();
    expect(component.puoArchiviareDocumentoTest(component.documenti[1])).toBeTrue();
    expect(component.puoArchiviareDocumentoTest(component.documenti[2])).toBeFalse();
    expect(component.motivoBloccoArchiviazioneTest(component.documenti[2])).toContain('TEST-');
    const actionButtons = fixture.nativeElement.querySelectorAll('.test-archive-cell button');
    expect(actionButtons.length).toBe(2);
    expect(fixture.nativeElement.textContent).toContain('numero e descrizione devono riportare il prefisso TEST-');
  });

  it('apre la modale audit con motivo obbligatorio per un documento TEST', () => {
    const documento = { id: 77, tipo: 'FATTURA_ACQUISTO' as const, stato: 'REGISTRATO' as const,
      numeroDocumento: 'TEST-IVA-20261226-V1', dataDocumento: '2026-12-01', valuta: 'EUR' };
    component.documenti = [documento];
    fixture.detectChanges();
    const button = fixture.nativeElement.querySelector('.test-archive-cell button') as HTMLButtonElement;
    expect(button).not.toBeNull();
    button.click();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('[aria-labelledby="archiviaTestTitolo"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.textContent).toContain('Motivo obbligatorio');
    expect(dialog.textContent).toContain('TEST-IVA-20261226-V1');
  });

  it('invia il motivo all’endpoint IVA e aggiorna la lista dopo archiviazione TEST', async () => {
    const documento = { id: 77, tipo: 'FATTURA_ACQUISTO' as const, stato: 'REGISTRATO' as const,
      numeroDocumento: 'TEST-IVA-20261226-V1', dataDocumento: '2026-12-01', valuta: 'EUR' };
    component.documenti = [documento];
    spyOn(component, 'caricaTutto').and.resolveTo();
    const post = spyOn((component as any).http, 'post').and.returnValue(of({ documentoId: 77, stato: 'ARCHIVIATO', eliminato: false }));
    component.apriArchiviazioneTest(documento);
    component.motivoArchiviazioneTest = 'Pulizia test sintetico dopo verifica';
    await component.confermaArchiviazioneTest();
    expect(post).toHaveBeenCalledTimes(1);
    expect(post.calls.mostRecent().args[0]).toContain('/iva/documenti/77/archivia-test');
    expect(post.calls.mostRecent().args[1]).toEqual({ motivo: 'Pulizia test sintetico dopo verifica' });
    expect(component.documentoTestDaArchiviare).toBeNull();
    expect(component.successo).toContain('archiviato logicamente');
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
});
