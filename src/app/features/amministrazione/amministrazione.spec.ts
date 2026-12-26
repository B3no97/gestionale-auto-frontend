import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { of } from 'rxjs';
import { AmministrazioneComponent } from './amministrazione';

describe('Amministrazione - conferma massiva importazioni', () => {
  let component: AmministrazioneComponent;
  let fixture: ComponentFixture<AmministrazioneComponent>;

  const riepilogo = {
    selezionati: 2, validi: 1, bloccati: 1, duplicati: 0,
    acquisto: 1, vendita: 0, daVerificare: 1, anomalie: 0,
    elementi: [
      { id: 12, nomeOriginale: 'acquisto.xml', direzione: 'ACQUISTO', esito: 'VALIDO',
        confermabile: true, motivi: [], avvisi: ['Controllare la data'] },
      { id: 13, nomeOriginale: 'incerto.xml', direzione: 'DA_VERIFICARE', esito: 'BLOCCATO',
        confermabile: false, motivi: ['Direzione non riconosciuta'], avvisi: [] }
    ]
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AmministrazioneComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(AmministrazioneComponent);
    component = fixture.componentInstance;
    component.selezionatiMassivi = new Set([12, 13]);
    component.riepilogoMassivo = riepilogo;
  });

  it('apre la modale accessibile con conteggi, direzioni e avvisi', async () => {
    component.confermaSelezionatiMassivo();
    fixture.detectChanges();
    await fixture.whenStable();

    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    expect(dialog).not.toBeNull();
    expect(dialog.getAttribute('aria-modal')).toBe('true');
    expect(dialog.textContent).toContain('2');
    expect(dialog.textContent).toContain('1 acquisti');
    expect(dialog.textContent).toContain('Controllare la data');
    expect(document.activeElement?.textContent).toContain('Annulla');
  });

  it('annulla con il pulsante senza inviare richieste', () => {
    const post = spyOn((component as any).http, 'post');
    component.confermaSelezionatiMassivo();
    fixture.detectChanges();
    component.annullaConfermaMassiva();

    expect(component.confermaMassivaAperta).toBeFalse();
    expect(post).not.toHaveBeenCalled();
  });

  it('chiude con Esc senza inviare richieste', () => {
    const post = spyOn((component as any).http, 'post');
    component.confermaSelezionatiMassivo();
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('[role="dialog"]') as HTMLElement;
    dialog.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));

    expect(component.confermaMassivaAperta).toBeFalse();
    expect(post).not.toHaveBeenCalled();
  });

  it('invia una sola richiesta per il blocco e ignora il doppio click', async () => {
    const item = {
      id: 12, nomeFile: 'acquisto.xml', stato: 'PRONTO',
      preview: {
        tipoSuggerito: 'FATTURA_ACQUISTO',
        campiDocumento: {
          direzioneSuggerita: 'ACQUISTO', importoTotaleDocumento: '122,00',
          data: '2026-12-01', numero: '1'
        },
        riepiloghiIva: [{ imponibile: '100,00', imposta: '22,00' }],
        avvisi: []
      }
    };
    component.codaImportazioni = [item as any];
    component.selezionatiMassivi = new Set([12]);
    component.riepilogoMassivo = { ...riepilogo, selezionati: 1, validi: 1, bloccati: 0,
      duplicati: 0, acquisto: 1, vendita: 0, daVerificare: 0, anomalie: 0,
      elementi: [riepilogo.elementi[0]] };
    spyOn(component, 'caricaTutto').and.resolveTo();
    spyOn(component, 'caricaCodaImportazioni').and.resolveTo();
    const post = spyOn((component as any).http, 'post').and.returnValue(of({
      richiesti: 1, registrati: 1, giaRegistrati: 0, bloccati: 0, errori: 0,
      elementi: [{ id: 12, esito: 'REGISTRATO', documentoId: 99, motivazione: '' }]
    }));

    component.confermaSelezionatiMassivo();
    const first = component.eseguiConfermaMassiva();
    const second = component.eseguiConfermaMassiva();
    await Promise.all([first, second]);

    expect(post).toHaveBeenCalledTimes(1);
    expect(post.calls.mostRecent().args[0]).toContain('/importazioni/conferma-massiva');
    expect(component.esitoMassivo?.registrati).toBe(1);
    expect(component.confermaMassivaInCorso).toBeFalse();
    expect(component.confermaMassivaAperta).toBeFalse();
  });
});
