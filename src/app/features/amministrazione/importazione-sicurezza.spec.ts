import {
  parseImportoEstratto,
  soggettoPerDirezione,
  sommaImportiEstratti
} from './importazione-sicurezza';

describe('sicurezza importazione', () => {
  it('mantiene null per importi mancanti o non validi', () => {
    expect(parseImportoEstratto(null)).toBeNull();
    expect(parseImportoEstratto('')).toBeNull();
    expect(parseImportoEstratto('   ')).toBeNull();
    expect(parseImportoEstratto('non numerico')).toBeNull();
    expect(parseImportoEstratto('12,3,4')).toBeNull();
  });

  it('gestisce snapshot legacy senza array riepiloghi e senza valori numerici', () => {
    expect(sommaImportiEstratti(undefined, 'imponibile')).toBeNull();
    expect(sommaImportiEstratti(null, 'imponibile')).toBeNull();
    expect(sommaImportiEstratti([{}], 'imponibile')).toBeNull();
    expect(sommaImportiEstratti([{ imponibile: null as any }], 'imponibile')).toBeNull();
  });

  it('converte importi validi italiani senza perdere gli zeri reali', () => {
    expect(parseImportoEstratto('1.234,56')).toBe(1234.56);
    expect(parseImportoEstratto('0,00')).toBe(0);
    expect(parseImportoEstratto('€ 85,20')).toBe(85.2);
  });

  it('non calcola la somma dei riepiloghi se anche un solo importo è incompleto', () => {
    expect(sommaImportiEstratti([{ imponibile: '100,00' }, {}], 'imponibile')).toBeNull();
    expect(sommaImportiEstratti([{ imponibile: '100,00' }, { imponibile: 'errato' }], 'imponibile')).toBeNull();
    expect(sommaImportiEstratti([], 'imponibile')).toBeNull();
  });

  it('somma i riepiloghi soltanto quando tutti gli importi sono validi', () => {
    expect(sommaImportiEstratti([
      { imponibile: '100,00' },
      { imponibile: '20,00' }
    ], 'imponibile')).toBe(120);
    expect(sommaImportiEstratti([
      { imponibile: '0,10' },
      { imponibile: '0,20' }
    ], 'imponibile')).toBe(0.3);
  });

  it('non assegna controparte con direzione non confermata o anomala', () => {
    const preview = {
      cedentePrestatore: { partitaIva: '111' },
      cessionarioCommittente: { partitaIva: '222' }
    };
    expect(soggettoPerDirezione(preview, 'DA_VERIFICARE')).toBeNull();
    expect(soggettoPerDirezione(preview, 'ANOMALIA')).toBeNull();
  });

  it('seleziona il soggetto coerente soltanto dopo conferma della direzione', () => {
    const preview = {
      cedentePrestatore: { partitaIva: '111' },
      cessionarioCommittente: { partitaIva: '222' }
    };
    expect(soggettoPerDirezione(preview, 'ACQUISTO')).toEqual({ partitaIva: '111' });
    expect(soggettoPerDirezione(preview, 'VENDITA')).toEqual({ partitaIva: '222' });
  });
});
