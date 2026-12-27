import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { PeriodoFiscaleService } from './periodo-fiscale.service';

describe('PeriodoFiscaleService', () => {
  beforeEach(() => {
    localStorage.removeItem('vecto.periodo-fiscale');
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('usa il trimestre nell’URL come fonte prioritaria e aggiorna lo stato su back/forward', async () => {
    const router = TestBed.inject(Router);
    const service = TestBed.inject(PeriodoFiscaleService);
    await router.navigateByUrl('/?periodoFiscale=2026-T2');
    expect(service.periodo()).toBe('2026-T2');
    expect(service.intervallo()).toEqual({
      anno: 2026, trimestre: 2, dal: '2026-04-01', al: '2026-06-30'
    });
    await router.navigateByUrl('/?periodoFiscale=2026-T3');
    expect(service.periodo()).toBe('2026-T3');
    expect(localStorage.getItem('vecto.periodo-fiscale')).toBe('2026-T3');
  });

  it('persist the quarter selected from the shared control into URL and local preference', async () => {
    const router = TestBed.inject(Router);
    const service = TestBed.inject(PeriodoFiscaleService);
    service.imposta('2026-T4');
    await TestBed.inject(ApplicationRef).whenStable();
    expect(service.periodo()).toBe('2026-T4');
    expect(router.url).toContain('periodoFiscale=2026-T4');
    expect(localStorage.getItem('vecto.periodo-fiscale')).toBe('2026-T4');
  });

  it('ignora periodi non validi', () => {
    const service = TestBed.inject(PeriodoFiscaleService);
    const prima = service.periodo();
    service.imposta('2026-T5');
    service.imposta('non-valido');
    expect(service.periodo()).toBe(prima);
  });
});
