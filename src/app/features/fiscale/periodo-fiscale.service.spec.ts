import { TestBed } from '@angular/core/testing';
import { NavigationEnd, Router } from '@angular/router';
import { Subject } from 'rxjs';
import { PeriodoFiscaleService } from './periodo-fiscale.service';

describe('PeriodoFiscaleService', () => {
  let routerUrl: string;
  let events: Subject<any>;
  let navigate: jasmine.Spy;
  let routerStub: any;

  function navigaA(url: string): void {
    routerUrl = url;
    events.next(new NavigationEnd(1, url, url));
  }

  beforeEach(() => {
    localStorage.removeItem('vecto.periodo-fiscale');
    routerUrl = '/admin/fiscale/revisione-fatture?periodo=2026-T3';
    events = new Subject<any>();
    navigate = jasmine.createSpy('navigate').and.resolveTo(true);
    routerStub = {
      get url() { return routerUrl; },
      events: events.asObservable(),
      parseUrl: (url: string) => ({
        queryParams: Object.fromEntries(new URL(url, 'https://vecto.test').searchParams.entries())
      }),
      navigate
    };
    TestBed.configureTestingModule({
      providers: [PeriodoFiscaleService, { provide: Router, useValue: routerStub }]
    });
  });

  it('hydrates period, dates, label and selector from URL', () => {
    const service = TestBed.inject(PeriodoFiscaleService);
    expect(service.periodo()).toBe('2026-T3');
    expect(service.etichetta).toBe('T3 2026');
    expect(service.intervallo()).toEqual({
      anno: 2026, trimestre: 3, dal: '2026-07-01', al: '2026-09-30'
    });
    expect(service.opzioni.find(option => option.value === service.periodo())?.label).toBe('T3 2026');
  });

  it('URL T3 2026 wins over stale localStorage T4 2027', () => {
    localStorage.setItem('vecto.periodo-fiscale', '2027-T4');
    const service = TestBed.inject(PeriodoFiscaleService);
    expect(service.periodo()).toBe('2026-T3');
    expect(service.etichetta).toBe('T3 2026');
    expect(service.intervallo().dal).toBe('2026-07-01');
    expect(service.intervallo().al).toBe('2026-09-30');
    expect(service.opzioni.find(option => option.value === service.periodo())?.label).toBe('T3 2026');
    expect(service.opzioni.some(option => option.value === '2027-T4' && option.label === 'T4 2027')).toBeTrue();
  });

  it('updates the shared selector immediately and reconciles it with NavigationEnd', () => {
    const service = TestBed.inject(PeriodoFiscaleService);
    routerUrl = '/admin/fiscale/revisione-fatture?periodo=2027-T4';
    navigaA(routerUrl);
    expect(service.periodo()).toBe('2027-T4');

    service.imposta('2026-T3');
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { periodo: '2026-T3' }, queryParamsHandling: 'merge', replaceUrl: true
    });
    expect(service.periodo()).toBe('2026-T3');
    expect(service.etichetta).toBe('T3 2026');
    expect(service.intervallo().dal).toBe('2026-07-01');

    navigaA('/admin/fiscale/revisione-fatture?periodo=2026-T3');
    expect(service.periodo()).toBe('2026-T3');
    expect(service.etichetta).toBe('T3 2026');
    expect(service.intervallo()).toEqual({
      anno: 2026, trimestre: 3, dal: '2026-07-01', al: '2026-09-30'
    });
  });

  it('hydrates valid URL changes and ignores invalid period values', () => {
    const service = TestBed.inject(PeriodoFiscaleService);
    navigaA('/admin/fiscale/revisione-fatture?periodo=2025-T4');
    expect(service.periodo()).toBe('2025-T4');
    navigaA('/admin/fiscale/revisione-fatture?periodo=2025-T5');
    expect(service.periodo()).toBe('2025-T4');
  });

  it('exposes the same option list to dashboard and fiscal stepper', () => {
    const service = TestBed.inject(PeriodoFiscaleService);
    expect(service.opzioni.some(option => option.value === service.periodo())).toBeTrue();
    expect(service.opzioni.every(option => /^\d{4}-T[1-4]$/.test(option.value))).toBeTrue();
  });

  it('publishes a data version for cross-view cache refresh after archive/reimport', () => {
    const service = TestBed.inject(PeriodoFiscaleService);
    const before = service.versioneDati();
    service.notificaModificaDati();
    expect(service.versioneDati()).toBe(before + 1);
  });
});
