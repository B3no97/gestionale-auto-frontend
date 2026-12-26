import { nomeStatoAutomazione, puoRiprovareAutomazione, type AutomazioneContabileView } from './automazione-contabile';

const stato = (overrides: Partial<AutomazioneContabileView> = {}): AutomazioneContabileView => ({
  stato: 'IN_ATTESA',
  motivazione: null,
  primaNotaId: null,
  causaleId: null,
  codiceCausale: null,
  autocontabilizzazioneRichiesta: false,
  autocontabilizzata: false,
  retryConsentito: false,
  ...overrides
});

describe('stato automazione contabile', () => {
  it('presenta tutti gli stati previsti dal DTO backend', () => {
    expect(nomeStatoAutomazione('IN_ATTESA')).toBe('In attesa');
    expect(nomeStatoAutomazione('BOZZA_GENERATA')).toBe('Bozza generata');
    expect(nomeStatoAutomazione('CONTABILIZZATA')).toBe('Contabilizzato');
    expect(nomeStatoAutomazione('DA_VERIFICARE')).toBe('Da verificare');
  });

  it('mantiene motivazione e riferimento alla prima nota nel contratto', () => {
    const view = stato({
      stato: 'DA_VERIFICARE',
      motivazione: 'Conto non valido',
      primaNotaId: 81,
      causaleId: 12,
      codiceCausale: 'ACQ01',
      autocontabilizzazioneRichiesta: true,
      retryConsentito: true
    });
    expect(view.motivazione).toBe('Conto non valido');
    expect(view.primaNotaId).toBe(81);
    expect(view.codiceCausale).toBe('ACQ01');
  });

  it('consente il retry solo per DA_VERIFICARE autorizzato dal backend', () => {
    expect(puoRiprovareAutomazione(stato({ stato: 'DA_VERIFICARE', retryConsentito: true }))).toBeTrue();
    expect(puoRiprovareAutomazione(stato({ stato: 'DA_VERIFICARE', retryConsentito: false }))).toBeFalse();
    expect(puoRiprovareAutomazione(stato({ stato: 'CONTABILIZZATA', retryConsentito: true, autocontabilizzata: true }))).toBeFalse();
    expect(puoRiprovareAutomazione(stato({ stato: 'CONTABILIZZATA', retryConsentito: true }))).toBeFalse();
    expect(puoRiprovareAutomazione(stato({ stato: 'BOZZA_GENERATA', retryConsentito: true }))).toBeFalse();
    expect(puoRiprovareAutomazione(stato({ stato: 'IN_ATTESA', retryConsentito: true }))).toBeFalse();
  });
});
