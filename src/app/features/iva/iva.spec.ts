import { isTestF24Label } from './iva';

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
