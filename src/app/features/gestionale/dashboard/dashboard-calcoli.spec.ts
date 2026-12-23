import { calcolaDashboard } from './dashboard-calcoli';
import { Auto, Movimento } from '../gestione.service';

const oggi = new Date(2026, 11, 23);
const a = (id: number, dataAcquisto: string, stato: 'Disponibile' | 'Venduta' = 'Disponibile', targa = 'T' + id): Auto =>
  ({ id, targa, dataAcquisto, stato, tipoVeicolo: 'Auto', marca: 'X', modello: 'Y', annoImmatricolazione: 2018,
     carburante: 'Benzina', chilometraggio: 1, potenzaKw: 1, cilindrataCc: 1, cambio: 'Manuale' });
const costo = (id: number, importo: number): Movimento =>
  ({ veicoloId: id, veicoloTarga: 'T' + id, tipo: 'Costo', categoria: 'Acquisto', descrizione: '', data: '2026-01-01', importo });
const vendita = (id: number, importo: number, data: string): Movimento =>
  ({ veicoloId: id, veicoloTarga: 'T' + id, tipo: 'Ricavo', categoria: 'Vendita', descrizione: '', data, importo });

describe('calcolaDashboard', () => {
  it('calcola stock, aging e valore', () => {
    const d = calcolaDashboard(
      [a(1, '2026-12-01'), a(2, '2026-09-01'), a(3, '2026-03-01')],
      [costo(1, 1000), costo(2, 2000), costo(3, 3000)], [], oggi);
    expect(d.autoInStock).toBe(3);
    expect(d.valoreStock).toBe(6000);
    expect(d.ferme60).toBe(2);
    expect(d.ferme180).toBe(1);
  });

  it('margine ponderato = margine totale / ricavi totali', () => {
    const auto = [a(1, '2026-01-01', 'Venduta'), a(2, '2026-01-01', 'Venduta')];
    const mov = [costo(1, 1000), vendita(1, 2000, '2026-12-10'), costo(2, 9000), vendita(2, 10000, '2026-12-12')];
    const d = calcolaDashboard(auto, mov, [], oggi);
    expect(d.mese.margine).toBe(2000);
    expect(d.mese.ricavi).toBe(12000);
    expect(d.mese.marginePerc).toBe(16.7); // non 55% (media semplice di 50% e 10%)
  });

  it('esclude vendite future e segnala perdite, prezzi sotto costo e dati incoerenti', () => {
    const auto = [a(1, '2026-01-01', 'Venduta'), a(2, '2026-12-01'), a(3, '2027-02-01', 'Disponibile', 'T2')];
    const mov = [costo(1, 5000), vendita(1, 4000, '2026-06-01'), costo(2, 3000), vendita(1, 9999, '2027-01-01')];
    const d = calcolaDashboard(auto, mov, [{ autoId: 2, prezzoVendita: 2500 }], oggi);
    expect(d.anno.vendute).toBe(1);
    const ids = d.azioni.map(x => x.id);
    expect(ids).toContain('perdita');
    expect(ids).toContain('sotto-costo');
    expect(ids).toContain('qualita-dati');
    expect(d.azioni[0].livello).toBe('critico');
    expect(d.margineAtteso).toBe(-500);
  });
});
