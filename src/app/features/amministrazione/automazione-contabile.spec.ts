import { nomeStatoAutomazione, puoRiprovareAutomazione } from './automazione-contabile';

describe('stato automazione contabile', () => {
  it('presenta tutti gli stati previsti', () => {
    expect(nomeStatoAutomazione('IN_ATTESA')).toBe('In attesa');
    expect(nomeStatoAutomazione('BOZZA_GENERATA')).toBe('Bozza generata');
    expect(nomeStatoAutomazione('CONTABILIZZATA')).toBe('Contabilizzato');
    expect(nomeStatoAutomazione('DA_VERIFICARE')).toBe('Da verificare');
  });

  it('consente il retry soltanto per DA_VERIFICARE autorizzato dal backend', () => {
    expect(puoRiprovareAutomazione('DA_VERIFICARE', true)).toBeTrue();
    expect(puoRiprovareAutomazione('DA_VERIFICARE', false)).toBeFalse();
    expect(puoRiprovareAutomazione('CONTABILIZZATA', true)).toBeFalse();
    expect(puoRiprovareAutomazione('BOZZA_GENERATA', true)).toBeFalse();
    expect(puoRiprovareAutomazione('IN_ATTESA', true)).toBeFalse();
  });
});
