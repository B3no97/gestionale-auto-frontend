import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { IvaAvanzataService } from './iva-avanzata.service';
import { IvaStrumentiAvanzatiComponent } from './strumenti-avanzati';

describe('Strumenti fiscali avanzati', () => {
  it('mostra stato e voci batch, prove pagamento e report orfani senza azioni distruttive', async () => {
    const api = jasmine.createSpyObj<IvaAvanzataService>('IvaAvanzataService', [
      'importaZipBatch', 'zipBatch', 'zipBatchVoci', 'provePagamento', 'scansioneOrfani', 'reportScansioniOrfani',
      'rettifiche', 'differimenti', 'messaggioErrore'
    ]);
    api.importaZipBatch.and.returnValue(of({ batchId: 9, hashArchivio: 'sha-zip', stato: 'IN_CORSO' }));
    api.zipBatch.and.returnValue(of({
      batchId: 9, hashArchivio: 'sha-zip', stato: 'IN_CORSO', vociTotali: 2,
      completate: 1, errori: 1, ignorate: 0, leaseScadeIl: null, ultimoErrore: 'File XML non leggibile'
    }));
    api.zipBatchVoci.and.returnValue(of([{
      id: 1, percorsoEntry: 'fatture/errore.xml', nomeOriginale: 'errore.xml',
      sha256Entry: 'sha-entry', stato: 'ERRORE', importazioneId: null,
      errore: 'File XML non leggibile', tentativi: 2
    }]));
    api.provePagamento.and.returnValue(of([{
      id: 3, dataPagamento: '2027-01-01', riferimentoTransazione: 'TRX-3',
      sha256Prova: 'sha-prova', operatore: 'operatore', creataIl: '2027-01-01T10:00:00Z'
    }]));
    api.rettifiche.and.returnValue(of([{
      id: 8, liquidazioneId: 6, versione: 2, periodoDal: '2026-10-01', periodoAl: '2026-12-31',
      saldo: 100, importoDaVersare: 80, creditoDaRiportare: 20, motivo: 'Correzione documentata',
      operatore: 'operatore', creataIl: '2027-01-01T10:00:00Z'
    }]));
    api.differimenti.and.returnValue(of([{
      id: 9, liquidazioneOrigineId: 6, anno: 2026, trimestre: 4, stato: 'DA_VERSARE',
      importoPeriodo: 100, importoRiportato: 20, importoAggregato: 120, importoDaVersare: 120,
      codiceTributo: '6034', scadenza: '2027-02-16'
    }]));
    api.scansioneOrfani.and.returnValue(of({
      id: 4, creataIl: '2027-01-01T10:00:00Z', oggettiScansionati: 12,
      riferimentiDb: 10, candidatiOrfani: 2, percorsiCandidati: ['private/orphan-1'],
      cancellazioniEseguite: false
    }));

    await TestBed.configureTestingModule({
      imports: [IvaStrumentiAvanzatiComponent],
      providers: [{ provide: IvaAvanzataService, useValue: api }]
    }).compileComponents();
    const fixture = TestBed.createComponent(IvaStrumentiAvanzatiComponent);
    const component = fixture.componentInstance;

    component.fileZip = new File(['zip'], 'fatture.zip', { type: 'application/zip' });
    await component.importaZip();
    expect(api.importaZipBatch).toHaveBeenCalledWith(component.fileZip);
    await component.caricaZipBatch();
    component.documentoId = 7;
    await component.caricaProve();
    component.liquidazioneId = 6;
    await component.rettifiche();
    await component.differimenti();
    await component.scansioneOrfani();
    fixture.detectChanges();

    const rendered = fixture.nativeElement.textContent as string;
    expect(rendered).toContain('IN_CORSO');
    expect(rendered).toContain('errore.xml');
    expect(rendered).toContain('File XML non leggibile');
    expect(rendered).toContain('TRX-3');
    expect(rendered).toContain('private/orphan-1');
    expect(rendered).toContain('Cancellazioni eseguite: No');
    expect(rendered).toContain('Versione 2');
    expect(rendered).toContain('Correzione documentata');
    expect(rendered).toContain('trimestre 4');
    expect(rendered).toContain('6034');
    component.anno = 2027;
    component.saldoDichiarazione = 100;
    component.accontoDichiarato = 20;
    component.versamentiPeriodiciDichiarati = 80;
    component.riferimentoDichiarazione = 'Dichiarazione annuale';
    component.hashDichiarazione = 'a'.repeat(64);
    component.motivo = 'Riconciliazione verificata';
    expect(component.riconciliazioneAnnualeValida).toBeTrue();
    component.hashDichiarazione = 'hash-non-valido';
    expect(component.riconciliazioneAnnualeValida).toBeFalse();
    component.baseCalcolo = 100;
    component.riferimentoProvaF24 = 'Prova calcolo';
    component.hashProvaF24 = 'b'.repeat(64);
    expect(component.proposta6035Valida).toBeTrue();
    component.hashProvaF24 = '';
    expect(component.proposta6035Valida).toBeFalse();
    component.registrazioneAccontoId = 1;
    component.rigaAccontoId = 2;
    component.registrazioneFinaleId = 3;
    component.rigaFinaleId = 4;
    component.veicoloAccontoId = 5;
    component.imponibileAcconto = 100;
    component.impostaAcconto = 22;
    expect(component.riconciliazioneAccontoValida).toBeTrue();

    const fields = component.campiPropostaF24({
      codiceTributo: '6031', annoRiferimento: 2026, impostaBase: 1200,
      interessi: 12, importoTotale: 1212, scadenza: '2027-02-16', acconto6035Applicato: 0
    });
    expect(fields.map(field => field.valore)).toEqual([
      '6031', 2026, 1200, 12, 1212, 0, '2027-02-16'
    ]);
    expect(fields.map(field => field.etichetta)).toContain('Interessi / maggiorazione 1% (se dovuta)');
  });
});
