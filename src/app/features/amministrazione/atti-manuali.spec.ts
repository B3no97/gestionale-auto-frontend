import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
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

  it('non considera quadratura coerente quando i versamenti non tornano', () => {
    const c = TestBed.createComponent(AttiManualiComponent).componentInstance;
    c.campi['importiVersati'] = { emolumenti: 13.5, bollo: 32, totale: 46 };
    expect(c.quadratura?.coerente).toBeFalse();
  });
});
