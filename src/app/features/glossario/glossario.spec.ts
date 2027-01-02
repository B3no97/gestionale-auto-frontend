import { GlossarioComponent } from './glossario';

describe('Glossario VECTO', () => {
  it('cerca per termine e descrizione senza dipendere da codici di stato', () => {
    const component = new GlossarioComponent();
    component.ricerca = 'N5';
    expect(component.vociFiltrate.some(v => v.termine === 'N5')).toBeTrue();
    component.ricerca = 'saldo ufficiale';
    expect(component.vociFiltrate.some(v => v.termine === 'Saldo ufficiale')).toBeTrue();
  });

  it('filtra per categoria e mostra lo stato vuoto quando non ci sono corrispondenze', () => {
    const component = new GlossarioComponent();
    component.categoria = 'IVA e regimi';
    expect(component.vociFiltrate.every(v => v.categoria === 'IVA e regimi')).toBeTrue();
    component.ricerca = 'termine inesistente';
    expect(component.vociFiltrate.length).toBe(0);
  });
});
