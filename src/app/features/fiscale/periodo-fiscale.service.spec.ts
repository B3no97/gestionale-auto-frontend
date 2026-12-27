import { TestBed } from '@angular/core/testing';
import { Router, convertToParamMap } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { PeriodoFiscaleService } from './periodo-fiscale.service';

describe('PeriodoFiscaleService', () => {
  let query: BehaviorSubject<ReturnType<typeof convertToParamMap>>;
  let navigate: jasmine.Spy;

  beforeEach(() => {
    localStorage.removeItem('vecto.periodo-fiscale');
    query = new BehaviorSubject(convertToParamMap({}));
    navigate = jasmine.createSpy('navigate').and.resolveTo(true);
    TestBed.configureTestingModule({
      providers: [PeriodoFiscaleService, {
        provide: Router,
        useValue: { routerState: { root: { queryParamMap: query.asObservable() }, snapshot: { root: { queryParamMap: query.value } } }, navigate }
      }]
    });
  });

  it('uses a single quarter/year value and persists it in the URL', () => {
    query.next(convertToParamMap({ periodo: '2027-T4' }));
    TestBed.overrideProvider(Router, { useValue: {
      routerState: { root: { queryParamMap: query.asObservable() }, snapshot: { root: { queryParamMap: query.value } } },
      navigate
    }});
    const service = TestBed.inject(PeriodoFiscaleService);
    const primaDelCambio = service.periodo();
    service.imposta('2026-T3');
    expect(service.periodo()).toBe(primaDelCambio);
    expect(navigate).toHaveBeenCalledWith([], {
      queryParams: { periodo: '2026-T3' }, queryParamsHandling: 'merge', replaceUrl: true
    });
    query.next(convertToParamMap({ periodo: '2026-T3' }));
    expect(service.periodo()).toBe('2026-T3');
    expect(service.intervallo()).toEqual({
      anno: 2026, trimestre: 3, dal: '2026-07-01', al: '2026-09-30'
    });
    expect(service.etichetta).toBe('T3 2026');
  });

  it('gives the URL period precedence over a stale local preference', () => {
    localStorage.setItem('vecto.periodo-fiscale', '2027-T4');
    query.next(convertToParamMap({ periodo: '2026-T3' }));
    TestBed.overrideProvider(Router, { useValue: {
      routerState: { root: { queryParamMap: query.asObservable() }, snapshot: { root: { queryParamMap: query.value } } },
      navigate
    }});
    const service = TestBed.inject(PeriodoFiscaleService);
    expect(service.periodo()).toBe('2026-T3');
    expect(service.intervallo()).toEqual({ anno: 2026, trimestre: 3, dal: '2026-07-01', al: '2026-09-30' });
    expect(service.etichetta).toBe('T3 2026');
    expect(service.opzioni.find(option => option.value === '2026-T3')?.label).toBe('T3 2026');
    localStorage.removeItem('vecto.periodo-fiscale');
  });

  it('never mixes T3 2026 dates with the stale T4 2027 selector value', () => {
    localStorage.setItem('vecto.periodo-fiscale', '2027-T4');
    query.next(convertToParamMap({ periodo: '2026-T3' }));
    TestBed.overrideProvider(Router, { useValue: {
      routerState: { root: { queryParamMap: query.asObservable() }, snapshot: { root: { queryParamMap: query.value } } },
      navigate
    }});
    const service = TestBed.inject(PeriodoFiscaleService);
    expect(service.periodo()).toBe('2026-T3');
    expect(service.etichetta).toBe('T3 2026');
    expect(service.intervallo()).toEqual({ anno: 2026, trimestre: 3, dal: '2026-07-01', al: '2026-09-30' });
    expect(service.opzioni.find(option => option.value === service.periodo())?.label).toBe('T3 2026');
    expect(service.opzioni.some(option => option.value === '2027-T4' && option.label === 'T4 2027')).toBeTrue();
    localStorage.removeItem('vecto.periodo-fiscale');
  });

  it('hydrates from URL changes and ignores invalid period values', () => {
    const service = TestBed.inject(PeriodoFiscaleService);
    query.next(convertToParamMap({ periodo: '2025-T4' }));
    expect(service.periodo()).toBe('2025-T4');
    query.next(convertToParamMap({ periodo: '2025-T5' }));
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
