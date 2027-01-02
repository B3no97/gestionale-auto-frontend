import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { AttiManualiComponent } from './atti-manuali';

describe('AttiManualiComponent', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AttiManualiComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }).compileComponents();
  });
  it('valida i campi essenziali senza confermare automaticamente', () => {
    const fixture = TestBed.createComponent(AttiManualiComponent);
    const c = fixture.componentInstance;
    c.campi = { targa: 'AB123CD', dataAtto: '2026-06-17', prezzo: 650, regimeIvaAtto: 'DA_VERIFICARE', riferimentoPratica: '7889/2026', qualitaVenditore: 'PRIVATO', denominazioneVenditore: 'Venditore di prova', denominazioneAcquirente: 'Acquirente di prova' };
    expect(c.valido).toBeTrue();
    c.campi['targa'] = 'AB123C';
    expect(c.valido).toBeFalse();
    expect(c.confermaInCorso).toBeFalse();
  });
  it('consente di completare un atto senza PDF allegato', () => {
    const fixture = TestBed.createComponent(AttiManualiComponent);
    const component = fixture.componentInstance;
    component.attivo = { id: 21, nomeOriginale: 'Atto manuale', stato: 'DA_REVISIONARE' } as any;
    component.pdfUrl = null;
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nessun PDF allegato');
    expect(fixture.nativeElement.textContent).toContain('PDF è facoltativo');
  });

  it('conferma un atto manuale senza PDF quando i dati obbligatori sono validi', async () => {
    const component = TestBed.createComponent(AttiManualiComponent).componentInstance;
    component.attivo = { id: 21, nomeOriginale: 'Atto manuale', stato: 'DA_REVISIONARE' };
    component.bozza = { importazioneId: 21, versione: 3, stato: 'DA_REVISIONARE', campi: {}, avvisi: [] };
    component.campi = {
      targa: 'AB123CD', dataAtto: '2026-06-17', prezzo: 650, regimeIvaAtto: 'DA_VERIFICARE',
      riferimentoPratica: '7889/2026', qualitaVenditore: 'PRIVATO',
      denominazioneVenditore: 'Venditore', denominazioneAcquirente: 'Acquirente'
    };
    component.pdfUrl = null;
    spyOn(component, 'salvaBozza').and.resolveTo(true);
    spyOn(component, 'caricaCoda').and.resolveTo();
    spyOn((component as any).http, 'post').and.returnValue(of({ idempotente: false, documentoId: 99 }));

    await component.conferma();

    expect((component as any).http.post).toHaveBeenCalledWith(
      jasmine.stringMatching('/importazioni/21/conferma-manuale'), { versioneAttesa: 3 }
    );
    expect(component.attivo?.stato).toBe('REGISTRATA');
    expect(component.successo).toContain('Documento #99');
  });

  it('accetta e allega un PDF facoltativo a un atto già creato', async () => {
    const component = TestBed.createComponent(AttiManualiComponent).componentInstance;
    component.attivo = { id: 22, nomeOriginale: 'Atto manuale', stato: 'DA_REVISIONARE' };
    component.fileSelezionato = new File(['pdf'], 'atto.pdf', { type: 'application/pdf' });
    spyOn(component, 'apri').and.resolveTo();
    spyOn(component, 'caricaCoda').and.resolveTo();
    spyOn((component as any).http, 'post').and.returnValue(of({ importazioneId: 22, versione: 1 }));

    await component.allegaPdfAllaBozza();

    expect((component as any).http.post).toHaveBeenCalledWith(
      jasmine.stringMatching('/importazioni/22/allegato-manuale'), jasmine.any(FormData)
    );
    expect(component.successo).toContain('PDF allegato');
  });

  it('non considera quadratura coerente quando i versamenti non tornano', () => {
    const c = TestBed.createComponent(AttiManualiComponent).componentInstance;
    c.campi['importiVersati'] = { emolumenti: 13.5, bollo: 32, totale: 46 };
    expect(c.quadratura?.coerente).toBeFalse();
  });
});


describe('coda atti condivisa', () => {
  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AttiManualiComponent], providers: [provideHttpClient(), provideHttpClientTesting()] }).compileComponents();
  });
  it('in modalità embedded nasconde la seconda lista e mantiene la creazione manuale', () => {
    const fixture = TestBed.createComponent(AttiManualiComponent);
    fixture.componentInstance.embedded = true;
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Nuovo atto manuale');
    expect(fixture.nativeElement.textContent).not.toContain('Coda importazioni');
    expect(fixture.nativeElement.textContent).not.toContain('Nessun atto in coda');
  });
});
