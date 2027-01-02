import { TestBed } from '@angular/core/testing';
import { LOCALE_ID } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeIt from '@angular/common/locales/it';
import { provideHttpClient } from '@angular/common/http';
import { provideAnimations } from '@angular/platform-browser/animations';
import { provideNzIcons } from 'ng-zorro-antd/icon';
import { it_IT, provideNzI18n } from 'ng-zorro-antd/i18n';
import { icons } from '../../../icons-provider';
import { provideRouter } from '@angular/router';
import { DashboardComponent } from './dashboard';
import { GestioneService } from '../gestione.service';

registerLocaleData(localeIt);

describe('Panoramica', () => {
  it('mantiene una tonalità coerente per i valori positivi e negativi', () => {
    const component = Object.create(DashboardComponent.prototype) as DashboardComponent;
    expect(component.tono(1)).toBe('positive');
    expect(component.tono(0)).toBe('positive');
    expect(component.tono(-1)).toBe('negative');
  });

  it('non mostra dati vuoti come se fossero corretti quando il caricamento fallisce', async () => {
    const component = Object.create(DashboardComponent.prototype) as DashboardComponent;
    (component as any).gestione = {
      loadAutoInVetrina: () => Promise.reject(new Error('API non disponibile')),
      loadAuto: () => Promise.resolve(),
      loadMovimenti: () => Promise.resolve()
    };
    component.loading = false;
    component.errore = false;
    component.dati = null;
    await component.carica();
    expect(component.errore).toBeTrue();
    expect(component.dati).toBeNull();
    expect(component.loading).toBeFalse();
  });

  it('rimuove ciclo amministrativo e Fiscale e IVA dalla Panoramica e rende cliccabili le due card revisioni', async () => {
    TestBed.configureTestingModule({
      imports: [DashboardComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideAnimations(),
        provideNzIcons(icons),
        provideNzI18n(it_IT),
        { provide: LOCALE_ID, useValue: 'it-IT' },
        { provide: GestioneService, useValue: {
          loadAutoInVetrina: async () => [], loadAuto: async () => [], loadMovimenti: async () => [],
          autoList: () => [], economia: () => ({
            veicoli: [], anomalie: [],
            totali: { veicoliInStock: 0, capitaleImmobilizzato: 0, margineAtteso: 0, autoConPrezzoAtteso: 0 },
            mesi: {}, anni: {}
          })
        } }
      ]
    });
    const fixture = TestBed.createComponent(DashboardComponent);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.componentInstance.loading = false;
    fixture.componentInstance.dati = {
      autoInStock: 2, valoreStock: 2000, giacenzaMedia: 12, ferme60: 0, ferme180: 0,
      margineAtteso: 100, autoConPrezzoAtteso: 1, revisioniScadute: 2, revisioniEntro30: 3,
      mese: { vendute: 0, ricavi: 0, costi: 0, margine: 0, marginePerc: null, senzaMargine: 0 },
      anno: { vendute: 0, ricavi: 0, costi: 0, margine: 0, marginePerc: null, senzaMargine: 0 },
      azioni: []
    };
    fixture.detectChanges();

    const text = fixture.nativeElement.textContent as string;
    expect(text).not.toContain('Ciclo amministrativo');
    expect(text).toContain('Attività amministrative e fiscali');
    const links = Array.from(fixture.nativeElement.querySelectorAll('a.revision-stat-link')) as HTMLAnchorElement[];
    expect(links.length).toBe(2);
    expect(links[0].getAttribute('href')).toContain('/admin/inventario?revisione=scadute');
    expect(links[0].getAttribute('aria-label')).toContain('Revisioni scadute: 2');
    expect(links[1].getAttribute('href')).toContain('/admin/inventario?revisione=in-scadenza');
    expect(links[1].getAttribute('href')).toContain('entroGiorni=30');
    expect(links[1].getAttribute('aria-label')).toContain('entro 30 giorni: 3');
    expect(links.every(link => link.tabIndex === 0)).toBeTrue();
  });
});
