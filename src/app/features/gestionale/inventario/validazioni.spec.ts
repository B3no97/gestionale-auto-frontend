import { avvisiVendita, dataFutura, erroriVendita, normalizzaTarga, targaDuplicata, targaFormatoItaliano } from './validazioni';

describe('validazioni veicolo', () => {
  const oggi = new Date(2026, 11, 23, 10, 0);

  it('normalizza e riconosce la targa italiana', () => {
    expect(normalizzaTarga(' ab 123-cd ')).toBe('AB123CD');
    expect(targaFormatoItaliano('ab123cd')).toBeTrue();
    expect(targaFormatoItaliano('AB12')).toBeFalse();
  });

  it('rileva targhe duplicate escludendo il veicolo in modifica', () => {
    const lista = [{ id: 1, targa: 'AB123CD' }, { id: 2, targa: 'ZZ999ZZ' }];
    expect(targaDuplicata('ab 123 cd', lista)).toBeTrue();
    expect(targaDuplicata('AB123CD', lista, 1)).toBeFalse();
    expect(targaDuplicata('', lista)).toBeFalse();
  });

  it('rileva le date future', () => {
    expect(dataFutura('2026-12-23', oggi)).toBeFalse();
    expect(dataFutura('2026-12-24', oggi)).toBeTrue();
    expect(dataFutura(null, oggi)).toBeFalse();
  });

  it('blocca prezzi nulli e date incoerenti', () => {
    const e = erroriVendita({ prezzoAcquisto: 0, spese: 0, prezzoVendita: 0 }, '2020-01-01', '2021-01-01');
    expect(e.length).toBe(3);
    expect(erroriVendita({ prezzoAcquisto: 5000, spese: 0, prezzoVendita: 6000 }, '2021-02-01', '2021-01-01')).toEqual([]);
  });

  it('segnala anomalie economiche senza bloccare', () => {
    expect(avvisiVendita({ prezzoAcquisto: 5000, spese: 500, prezzoVendita: 5000 })[0]).toContain('perdita');
    expect(avvisiVendita({ prezzoAcquisto: 5000, spese: 0, prezzoVendita: 5600 })).toEqual([]);
    expect(avvisiVendita({ prezzoAcquisto: 2000, spese: 0, prezzoVendita: 9000 }).length).toBe(2);
  });
});
