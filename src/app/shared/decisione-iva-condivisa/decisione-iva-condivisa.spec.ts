import { DecisioneIvaCondivisaComponent, validaDecisioneIvaCondivisa } from './decisione-iva-condivisa';

describe('DecisioneIvaCondivisaComponent', () => {
  it('espone le stesse classificazioni manuali in acquisto e vendita', () => {
    const component = new DecisioneIvaCondivisaComponent();
    component.direction = 'ACQUISTO';
    expect(component.opzioni.map(x => x.value)).toContain('SPESA_PARZIALE');
    expect(component.opzioni.map(x => x.value)).toContain('ACQUISTO_VEICOLO_MARGINE');
    component.direction = 'VENDITA';
    expect(component.opzioni.map(x => x.value)).toContain('VENDITA_ORDINARIA');
    expect(component.opzioni.map(x => x.value)).toContain('VENDITA_VEICOLO_MARGINE');
  });

  it('non preseleziona decisioni e conserva N5 come scelta esplicita', () => {
    const component = new DecisioneIvaCondivisaComponent();
    component.natura = 'N5';
    component.direction = 'ACQUISTO';
    expect(component.classification).toBe('DA_VERIFICARE');
    expect(component.opzioni.map(x => x.value)).toContain('ACQUISTO_VEICOLO_MARGINE');
  });

  it('emette una sola decisione manuale alla volta', () => {
    const component = new DecisioneIvaCondivisaComponent();
    const emitted: string[] = [];
    component.classificationChange.subscribe(value => emitted.push(value));
    component.cambia('SPESA_DETRAIBILE');
    expect(emitted).toEqual(['SPESA_DETRAIBILE']);
    component.disabled = true;
    component.cambia('SPESA_PARZIALE');
    expect(emitted).toEqual(['SPESA_DETRAIBILE']);
  });
});


describe('validazione condivisa della decisione IVA', () => {
  it('richiede direzione e decisione esplicite', () => {
    expect(validaDecisioneIvaCondivisa([{ naturaXml: 'N5', classificazione: 'DA_VERIFICARE' }], 'DA_VERIFICARE', '')).toContain('direzione');
    expect(validaDecisioneIvaCondivisa([{ naturaXml: 'N5', classificazione: 'DA_VERIFICARE' }], 'ACQUISTO', '')).toContain('Classifica');
  });

  it('richiede motivazione per le righe non N5 e percentuale valida per la detraibilità parziale', () => {
    expect(validaDecisioneIvaCondivisa([{ naturaXml: 'N2.2', classificazione: 'SPESA_DETRAIBILE' }], 'ACQUISTO', '')).toContain('motivazione');
    expect(validaDecisioneIvaCondivisa([{ naturaXml: 'N2.2', classificazione: 'SPESA_PARZIALE', percentualeDetraibilita: null }], 'ACQUISTO', 'verifica')).toContain('percentuale');
    expect(validaDecisioneIvaCondivisa([{ naturaXml: 'N2.2', classificazione: 'SPESA_PARZIALE', percentualeDetraibilita: 40 }], 'ACQUISTO', 'verifica')).toBeNull();
  });
});
