import { of, throwError } from 'rxjs';
import { DashboardComponent } from './dashboard';

describe('alert fiscali dashboard', () => {
  function componenteConApi(revisione: any, liquidazioni: any[], f24: any[]): DashboardComponent {
    const component = Object.create(DashboardComponent.prototype) as DashboardComponent;
    (component as any).http = {
      get: (url: string) => of(url.endsWith('/iva/revisione/documenti') ? revisione
        : url.endsWith('/iva/liquidazioni-periodiche') ? liquidazioni : f24)
    };
    (component as any).periodoFiscale = {
      intervallo: () => ({ anno: 2026, trimestre: 3, dal: '2026-07-01', al: '2026-09-30' })
    };
    (component as any).apiUrl = '/api';
    component.avvisiFiscali = [];
    component.caricamentoFiscale = false;
    component.erroreFiscale = false;
    return component;
  }

  it('prioritizes quadrature, revision, draft liquidation and F24 actions', async () => {
    const component = componenteConApi(
      { documenti: [
        { statoRevisione: 'DA_CONFERMARE', righe: [{ calcoloCoerente: false }, { calcoloCoerente: true }] }
      ] },
      [{ id: 8, stato: 'BOZZA', prospetto: { dal: '2026-07-01', al: '2026-09-30' } }],
      [{ id: 1, stato: 'DA_VERIFICARE', liquidazioneId: 8 }]
    );
    await component.caricaAvvisiFiscali();
    expect(component.avvisiFiscali.map(a => a.id)).toEqual(['quadratura', 'revisione', 'liquidazione', 'f24']);
    expect(component.avvisiFiscali[0].livello).toBe('critico');
    expect(component.avvisiFiscali[0].link).toBe('/admin/fiscale/revisione-fatture');
    expect(component.caricamentoFiscale).toBeFalse();
    expect(component.erroreFiscale).toBeFalse();
  });

  it('does not present failed fiscal sources as an empty clean dashboard', async () => {
    const component = componenteConApi({}, [], []);
    (component as any).http = { get: () => throwError(() => new Error('API non disponibile')) };
    await component.caricaAvvisiFiscali();
    expect(component.erroreFiscale).toBeTrue();
    expect(component.avvisiFiscali.length).toBe(0);
    expect(component.caricamentoFiscale).toBeFalse();
  });
});
