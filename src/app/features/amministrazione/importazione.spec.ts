import { dataIso, numeroImporto, primaScadenza, soggettoControparte, trovaAnagrafica } from './importazione';

describe('importazione', () => {
  it('legge gli importi XML e quelli italiani dei PDF', () => {
    expect(numeroImporto('1234.50', true)).toBe(1234.5);
    expect(numeroImporto('12.500', false)).toBe(12500);
    expect(numeroImporto('12.500,30', false)).toBe(12500.3);
    expect(numeroImporto(undefined, true)).toBeNull();
    expect(numeroImporto('0.00', true)).toBe(0);
  });

  it('propone la prima scadenza e la controparte giusta', () => {
    expect(primaScadenza([{ dataScadenza: '2027-02-28' }, { dataScadenza: '2027-01-31+01:00' }, {}])).toBe('2027-01-31');
    expect(dataIso('boh')).toBe('');
    expect(soggettoControparte('FATTURA_VENDITA', 'ced', 'ces')).toBe('ces');
    expect(soggettoControparte('FATTURA_ACQUISTO', 'ced', 'ces')).toBe('ced');
  });

  it('riconosce la partita IVA con o senza prefisso, mai due campi vuoti', () => {
    const elenco = [{ partitaIva: '' }, { partitaIva: 'IT01234567890' }];
    expect(trovaAnagrafica(elenco, { partitaIva: '01234567890' })).toBe(elenco[1]);
    expect(trovaAnagrafica(elenco, {})).toBeUndefined();
  });
});
