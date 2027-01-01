import { revisioneCorrisponde } from '../dashboard/dashboard-calcoli';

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

  it('esclude date non valide senza generare falsi risultati', () => {
    expect(revisioneCorrisponde('Disponibile', 'data-non-valida', 'in-scadenza', oggi)).toBeFalse();
  });
});
