import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { CausaliGruppiComponent } from './causali-gruppi';

describe('CausaliGruppiComponent', () => {
  beforeEach(() => TestBed.configureTestingModule({
    imports: [CausaliGruppiComponent],
    providers: [provideHttpClient(), provideHttpClientTesting()]
  }));

  it('preseleziona la causale suggerita e mantiene la decisione separata dal salvataggio', () => {
    const fixture = TestBed.createComponent(CausaliGruppiComponent);
    const component = fixture.componentInstance;
    component.causali = [{
      id: 8, codice: 'ACQ01', descrizione: 'Acquisto generico',
      tipoDocumento: 'FATTURA_ACQUISTO', versione: 3, attiva: true, autocontabilizza: false
    }];
    component.configura({
      chiave: 'FATTURA_ACQUISTO|ACQUISTO|ORDINARIO',
      tipoDocumento: 'FATTURA_ACQUISTO', direzione: 'ACQUISTO', trattamento: 'ORDINARIO',
      documenti: 4, bloccati: 0, totaleAggregato: 488, valuta: 'EUR', fingerprint: 'test-fingerprint',
      causaleSuggeritaId: 8, causaleSuggeritaCodice: 'ACQ01',
      esempiAggregati: ['2026-12-01 · 122.00 EUR'], blocchi: []
    });

    expect(component.causaleId).toBe(8);
    expect(component.passo).toBe(1);
    expect(component.decisione).toBeNull();
    expect(component.anteprima).toBeNull();
  });

  it('non consente approvazione senza anteprima valida', () => {
    const fixture = TestBed.createComponent(CausaliGruppiComponent);
    const component = fixture.componentInstance;
    component.approvaProposta();
    expect(component.decisione).toBeNull();
    expect(component.passo).toBe(1);
  });
});
