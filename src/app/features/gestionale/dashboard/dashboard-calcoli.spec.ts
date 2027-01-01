import { calcolaDashboard, revisioneCorrisponde } from './dashboard-calcoli';
import { Auto } from '../gestione.service';
import { Periodo, RiepilogoEconomico, VeicoloEconomia } from '../economia.models';

const oggi = new Date(2026, 11, 23);
const a = (id: number, dataAcquisto = '2026-01-01', targa = 'T' + id): Auto =>
  ({ id, targa, dataAcquisto, stato: 'Disponibile', tipoVeicolo: 'Auto', marca: 'X', modello: 'Y',
     annoImmatricolazione: 2018, carburante: 'Benzina', chilometraggio: 1, potenzaKw: 1, cilindrataCc: 1, cambio: 'Manuale' });
const e = (veicoloId: number, extra: Partial<VeicoloEconomia> = {}): VeicoloEconomia =>
  ({ veicoloId, inStock: true, venduto: false, giorni: 10, costoAcquisto: 1000, costoTotale: 1000,
     margineAtteso: null, margineRealizzato: null, dataVendita: null, ...extra }) as VeicoloEconomia;
const mese: Periodo = { vendute: 2, venditeSenzaMargine: 0, ricavi: 12000, costi: 10000, margine: 2000, marginalita: 16.67 };
const riepilogo = (veicoli: VeicoloEconomia[]): RiepilogoEconomico => ({
  veicoli,
  totali: { veicoliInStock: 2, capitaleImmobilizzato: 2000, margineAtteso: -500, autoConPrezzoAtteso: 1, realizzato: mese },
  mesi: { '2026-12': mese }, trimestri: {}, anni: {}, anomalie: []
});

describe('calcolaDashboard', () => {
  it('mostra i totali del backend senza ricalcolarli', () => {
    const d = calcolaDashboard([a(1), a(2)], riepilogo([e(1, { giorni: 70 }), e(2, { giorni: 200 })]), [], oggi);
    expect(d.valoreStock).toBe(2000);
    expect(d.margineAtteso).toBe(-500);
    expect(d.mese.margine).toBe(2000);
    expect(d.mese.marginePerc).toBe(16.67);
    expect(d.anno.marginePerc).toBeNull();
    expect(d.ferme60).toBe(2);
    expect(d.ferme180).toBe(1);
  });

  it('conta le revisioni scadute e quelle entro 30 giorni', () => {
    const d = calcolaDashboard([
      { ...a(1), dataScadenzaRevisione: '2026-12-22' },
      { ...a(2), dataScadenzaRevisione: '2026-12-24' },
      { ...a(3), dataScadenzaRevisione: '2027-01-22' },
      a(4)
    ], riepilogo([e(1), e(2), e(3), e(4)]), [], oggi);
    const auto = [
      { ...a(1), dataScadenzaRevisione: '2026-12-22' },
      { ...a(2), dataScadenzaRevisione: '2026-12-24' },
      { ...a(3), dataScadenzaRevisione: '2027-01-22' },
      a(4)
    ];
    expect(d.revisioniScadute).toBe(1);
    expect(d.revisioniEntro30).toBe(2);
    expect(d.revisioniScadute).toBe(auto.filter(v => revisioneCorrisponde(v.stato, v.dataScadenzaRevisione, 'scadute', oggi)).length);
    expect(d.revisioniEntro30).toBe(auto.filter(v => revisioneCorrisponde(v.stato, v.dataScadenzaRevisione, 'in-scadenza', oggi, 30)).length);
  });

  it('esclude veicoli senza data revisione dai conteggi di scadenza', () => {
    const d = calcolaDashboard([
      { ...a(1), dataScadenzaRevisione: '2026-12-22' },
      { ...a(2), dataScadenzaRevisione: '2026-12-24' },
      a(3),
      { ...a(4), stato: 'Venduta', dataScadenzaRevisione: '2026-12-22' }
    ], riepilogo([e(1), e(2), e(3), e(4)]), [], oggi);
    expect(d.revisioniScadute).toBe(1);
    expect(d.revisioniEntro30).toBe(1);
  });

  it('segnala perdite, prezzi sotto costo e targhe duplicate', () => {
    const d = calcolaDashboard(
      [a(1), a(2), a(3, '2027-02-01', 'T2')],
      riepilogo([
        e(1, { inStock: false, dataVendita: '2026-06-01', margineRealizzato: -100 }),
        e(2, { margineAtteso: -500 }), e(3)
      ]),
      [{ autoId: 2, prezzoVendita: 500 }], oggi);
    const ids = d.azioni.map(x => x.id);
    expect(ids).toContain('perdita');
    expect(ids).toContain('sotto-costo');
    expect(ids).toContain('qualita-dati');
  });
});
