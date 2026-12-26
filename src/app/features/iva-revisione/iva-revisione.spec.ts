import { documentoEsplicitamenteTest, periodoAnnualeCompleto, periodoTrimestraleCompleto, trattamentoDaNaturaXml } from './iva-revisione';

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


describe('periodi revisione IVA', () => {
  it('accetta soltanto trimestri solari completi per le simulazioni', () => {
    expect(periodoTrimestraleCompleto('2026-07-01', '2026-09-30')).toBeTrue();
    expect(periodoTrimestraleCompleto('2026-10-01', '2026-12-31')).toBeTrue();
    expect(periodoTrimestraleCompleto('2026-07-02', '2026-09-30')).toBeFalse();
    expect(periodoTrimestraleCompleto('2026-07-01', '2026-10-01')).toBeFalse();
  });

  it('riconosce l’anno intero come sola revisione informativa', () => {
    expect(periodoAnnualeCompleto('2026-01-01', '2026-12-31')).toBeTrue();
    expect(periodoAnnualeCompleto('2026-01-01', '2026-09-30')).toBeFalse();
  });
});

describe('pulizia documenti sintetici', () => {
  it('consente l’azione soltanto per identificativi esplicitamente TEST-', () => {
    expect(documentoEsplicitamenteTest('TEST-IVA-20261226-V1')).toBeTrue();
    expect(documentoEsplicitamenteTest('FT-2026-001')).toBeFalse();
    expect(documentoEsplicitamenteTest(null)).toBeFalse();
  });
});
