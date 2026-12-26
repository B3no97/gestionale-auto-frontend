import { trattamentoDaNaturaXml } from './iva-revisione';

describe('classificazione IVA XML', () => {
  it('propone il registro margine soltanto per Natura N5', () => {
    expect(trattamentoDaNaturaXml('N5')).toBe('REGIME_MARGINE');
    expect(trattamentoDaNaturaXml(' n5 ')).toBe('REGIME_MARGINE');
  });

  it('non deduce automaticamente il trattamento da aliquote o Nature non-N5', () => {
    for (const natura of ['N1', 'N2.1', 'N2.2', 'N3.1', 'N3.2', 'N4', 'N6.1', 'N6.9', 'N7', 'ALTRO']) {
      expect(trattamentoDaNaturaXml(natura)).toBe('DA_VERIFICARE');
    }
    expect(trattamentoDaNaturaXml(null)).toBe('DA_VERIFICARE');
    expect(trattamentoDaNaturaXml('')).toBe('DA_VERIFICARE');
  });
});
