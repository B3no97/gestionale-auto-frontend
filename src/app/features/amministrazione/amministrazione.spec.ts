import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting } from '@angular/common/http/testing';
import { AmministrazioneComponent } from './amministrazione';

describe('Amministrazione - selezione conferma massiva', () => {
  let component: AmministrazioneComponent;
  let fixture: ComponentFixture<AmministrazioneComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AmministrazioneComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    fixture = TestBed.createComponent(AmministrazioneComponent);
    component = fixture.componentInstance;
  });

  it('aggiunge e rimuove un documento dalla selezione', () => {
    component.impostaSelezioneMassiva(12, true);
    expect(component.isSelezionatoMassivo(12)).toBeTrue();
    expect(component.selezionatiMassivi.size).toBe(1);

    component.impostaSelezioneMassiva(12, false);
    expect(component.isSelezionatoMassivo(12)).toBeFalse();
    expect(component.selezionatiMassivi.size).toBe(0);
  });

  it('non modifica la selezione durante una conferma in corso', () => {
    component.impostaSelezioneMassiva(12, true);
    component.confermaMassivaInCorso = true;

    component.impostaSelezioneMassiva(13, true);
    component.impostaSelezioneMassiva(12, false);

    expect(component.isSelezionatoMassivo(12)).toBeTrue();
    expect(component.isSelezionatoMassivo(13)).toBeFalse();
  });

  it('invalida il riepilogo quando cambia la selezione', () => {
    component.riepilogoMassivo = {
      selezionati: 1, validi: 1, bloccati: 0, duplicati: 0,
      acquisto: 1, vendita: 0, daVerificare: 0, anomalie: 0, elementi: []
    };

    component.impostaSelezioneMassiva(12, true);

    expect(component.riepilogoMassivo).toBeNull();
  });
});
