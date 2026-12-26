import { conteggioGruppo, formattaEuroSeguro, isTestF24Label, parametriAnteprimaAggregata } from './iva';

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

describe('presentazione anteprima IVA', () => {
  it('mostra conteggi distinti e usa zero per campi gruppo assenti o legacy', () => {
    expect(conteggioGruppo(39)).toBe(39);
    expect(conteggioGruppo(0)).toBe(0);
    expect(conteggioGruppo(undefined)).toBe(0);
    expect(conteggioGruppo(null)).toBe(0);
    expect(conteggioGruppo(Number.NaN)).toBe(0);
    expect(conteggioGruppo(-1)).toBe(0);
  });

  it('non visualizza undefined, null o NaN come importi', () => {
    expect(formattaEuroSeguro(0)).toContain('0,00');
    expect(formattaEuroSeguro(1327.41)).toContain('1.327,41');
    expect(formattaEuroSeguro(undefined)).toBe('—');
    expect(formattaEuroSeguro(null)).toBe('—');
    expect(formattaEuroSeguro(Number.NaN)).toBe('—');
    expect(formattaEuroSeguro(Number.POSITIVE_INFINITY)).toBe('—');
  });
});
