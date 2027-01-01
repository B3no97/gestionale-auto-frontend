import { revisioneCorrisponde } from '../dashboard/dashboard-calcoli';
import { leggiFiltroRevisione, parametriRimozioneFiltroRevisione } from './revisioni-filter';

describe('filtro revisioni', () => {
  const oggi = new Date(2027, 0, 1, 15, 30);

  it('seleziona solo veicoli disponibili con revisione scaduta', () => {
    expect(revisioneCorrisponde('Disponibile', '2026-12-31', 'scadute', oggi)).toBeTrue();
    expect(revisioneCorrisponde('Disponibile', '2027-01-01', 'scadute', oggi)).toBeFalse();
    expect(revisioneCorrisponde('Venduta', '2026-12-31', 'scadute', oggi)).toBeFalse();
    expect(revisioneCorrisponde('Disponibile', null, 'scadute', oggi)).toBeFalse();
  });

  it('usa la finestra inclusiva di 30 giorni del conteggio dashboard', () => {
    expect(revisioneCorrisponde('Disponibile', '2027-01-01', 'in-scadenza', oggi, 30)).toBeTrue();
    expect(revisioneCorrisponde('Disponibile', '2027-01-31', 'in-scadenza', oggi, 30)).toBeTrue();
    expect(revisioneCorrisponde('Disponibile', '2027-02-01', 'in-scadenza', oggi, 30)).toBeFalse();
    expect(revisioneCorrisponde('Disponibile', '2026-12-31', 'in-scadenza', oggi, 30)).toBeFalse();
  });

  it('legge dalla query string il filtro e la stessa finestra temporale della Panoramica', () => {
    const params = new Map<string, string>([['revisione', 'in-scadenza'], ['entroGiorni', '30']]);
    expect(leggiFiltroRevisione({ get: key => params.get(key) ?? null }))
      .toEqual({ revisione: 'in-scadenza', entroGiorni: 30 });
  });

  it('usa la finestra predefinita e ignora parametri non validi', () => {
    expect(leggiFiltroRevisione({ get: () => '999' }))
      .toEqual({ revisione: null, entroGiorni: 30 });
    expect(leggiFiltroRevisione({ get: key => key === 'revisione' ? 'altro' : '0' }))
      .toEqual({ revisione: null, entroGiorni: 30 });
  });

  it('rimuove entrambi i parametri del filtro senza intervenire sugli altri parametri URL', () => {
    expect(parametriRimozioneFiltroRevisione()).toEqual({ revisione: null, entroGiorni: null });
  });

  it('esclude date non valide senza generare falsi risultati', () => {
    expect(revisioneCorrisponde('Disponibile', 'data-non-valida', 'in-scadenza', oggi)).toBeFalse();
  });
});
