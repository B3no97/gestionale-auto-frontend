import { DecisioneIvaBozzaService } from './decisione-iva-bozza.service';

describe('DecisioneIvaBozzaService', () => {
  let service: DecisioneIvaBozzaService;

  beforeEach(() => {
    localStorage.clear();
    service = new DecisioneIvaBozzaService();
  });

  it('salva e recupera lo stesso draft per chiave documentale o importazione', () => {
    const draft = { direzione: 'ACQUISTO', classificazioni: ['SPESA_DETRAIBILE'] };
    service.salva('documento:12', draft);
    service.salva('importazione:34', draft);
    expect(service.carica('documento:12')).toEqual(draft);
    expect(service.carica('importazione:34')).toEqual(draft);
  });

  it('legge i draft documentali legacy e li elimina insieme alla nuova chiave', () => {
    localStorage.setItem('vecto-iva-draft-12', JSON.stringify({ classificazioni: ['DA_VERIFICARE'] }));
    expect(service.carica('documento:12')).toEqual({ classificazioni: ['DA_VERIFICARE'] });
    service.elimina('documento:12');
    expect(localStorage.getItem('vecto-iva-draft-12')).toBeNull();
  });

  it('gestisce in modo sicuro una bozza corrotta', () => {
    localStorage.setItem('vecto-iva-draft-importazione:34', '{');
    expect(service.carica('importazione:34')).toBeNull();
  });
});
