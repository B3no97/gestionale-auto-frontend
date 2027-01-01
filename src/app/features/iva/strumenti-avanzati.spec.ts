import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { IvaAvanzataService } from './iva-avanzata.service';
import { IvaStrumentiAvanzatiComponent } from './strumenti-avanzati';

describe('Strumenti fiscali avanzati', () => {
  it('mostra stato e voci batch, prove pagamento e report orfani senza azioni distruttive', async () => {
    const api = jasmine.createSpyObj<IvaAvanzataService>('IvaAvanzataService', [
      'zipBatch', 'zipBatchVoci', 'provePagamento', 'scansioneOrfani', 'reportScansioniOrfani', 'messaggioErrore'
    ]);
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

    component.batchId = '9';
    await component.caricaZipBatch();
    component.documentoId = 7;
    await component.caricaProve();
    await component.scansioneOrfani();
    fixture.detectChanges();

    const rendered = fixture.nativeElement.textContent as string;
    expect(rendered).toContain('IN_CORSO');
    expect(rendered).toContain('errore.xml');
    expect(rendered).toContain('File XML non leggibile');
    expect(rendered).toContain('TRX-3');
    expect(rendered).toContain('private/orphan-1');
    expect(rendered).toContain('Cancellazioni eseguite: No');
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
