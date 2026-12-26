import { isTestF24Label, parametriAnteprimaAggregata } from './iva';

describe('pulizia F24 di test', () => {
  it('riconosce solo protocollo o nota con prefisso TEST-', () => {
    expect(isTestF24Label('TEST-20261226', null)).toBeTrue();
    expect(isTestF24Label(null, 'TEST-IVA-20261226')).toBeTrue();
    expect(isTestF24Label(' test-20261226 ', null)).toBeTrue();
  });

  it('non considera test i movimenti senza prefisso esplicito', () => {
    expect(isTestF24Label('PROT-REALE', 'Pagamento IVA')).toBeFalse();
    expect(isTestF24Label(null, 'Riferimento TEST-20261226')).toBeFalse();
    expect(isTestF24Label(null, null)).toBeFalse();
  });
});

describe('parametri anteprima IVA aggregata', () => {
  it('invia periodo, riporto e credito precedente alla sola anteprima GET', () => {
    expect(parametriAnteprimaAggregata('2026-07-01', '2026-09-30', 100, 200)).toEqual({
      dal: '2026-07-01',
      al: '2026-09-30',
      riportoNegativoIniziale: '100',
      creditoIvaPrecedente: '200'
    });
  });

  it('usa zero come default quando riporto e credito non sono specificati', () => {
    expect(parametriAnteprimaAggregata('2026-10-01', '2026-12-31', null, null)).toEqual({
      dal: '2026-10-01',
      al: '2026-12-31',
      riportoNegativoIniziale: '0',
      creditoIvaPrecedente: '0'
    });
  });
});
