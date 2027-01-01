import { DashboardComponent } from './dashboard';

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
});
