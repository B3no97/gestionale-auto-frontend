import { Subject } from 'rxjs';
import { conteggioGruppo, formattaEuroSeguro, IvaComponent, isTestF24Label, parametriAnteprimaAggregata } from './iva';
import { propostaF24Trimestrale } from './iva-f24-proposta';


describe('proposta F24 trimestrale non persistente', () => {
  it('non inventa codice o scadenza finché non è confermato il titolo della periodicità', () => {
    const result = propostaF24Trimestrale('2026-01-01', '2026-03-31', 100, 'DA_CONFERMARE');
    expect(result?.disponibile).toBeFalse();
    expect(result?.codiceTributo).toBeNull();
    expect(result?.scadenza).toBeNull();
  });

  it('propone 6031 e l’interesse dell’1% per il trimestrale per opzione', () => {
    const result = propostaF24Trimestrale('2026-01-01', '2026-03-31', 101, 'OPZIONE_ART7_DPR542');
    expect(result?.codiceTributo).toBe('6031');
    expect(result?.scadenza).toBe('2026-05-18');
    expect(result?.interesseTrimestrale).toBe(1.01);
    expect(result?.totaleProposto).toBe(102.01);
  });


  it('differisce al trimestre successivo il debito fino a 100 euro per opzione', () => {
    const result = propostaF24Trimestrale('2026-01-01', '2026-03-31', 80, 'OPZIONE_ART7_DPR542');
    expect(result?.disponibile).toBeFalse();
    expect(result?.codiceTributo).toBeNull();
    expect(result?.nota).toContain('differito');
  });

  it('somma il debito differito al trimestre corrente prima di applicare l’1%', () => {
    const result = propostaF24Trimestrale('2026-04-01', '2026-06-30', 70, 'OPZIONE_ART7_DPR542', 80);
    expect(result?.codiceTributo).toBe('6032');
    expect(result?.importoBase).toBe(150);
    expect(result?.interesseTrimestrale).toBe(1.5);
  });

  it('propone il codice 6034 soltanto per il quarto trimestre speciale art. 74, comma 4', () => {
    const result = propostaF24Trimestrale('2026-10-01', '2026-12-31', 250, 'SPECIALE_ART74_COMMA4');
    expect(result?.codiceTributo).toBe('6034');
    expect(result?.scadenza).toBe('2027-02-16');
    expect(result?.interesseTrimestrale).toBe(0);
  });

  it('usa il saldo annuale 6099 nel quarto trimestre per opzione ordinaria', () => {
    const result = propostaF24Trimestrale('2026-10-01', '2026-12-31', 250, 'OPZIONE_ART7_DPR542');
    expect(result?.codiceTributo).toBe('6099');
    expect(result?.scadenza).toBe('2027-03-16');
  });

  it('rifiuta intervalli non coincidenti con un trimestre solare completo', () => {
    expect(propostaF24Trimestrale('2026-01-02', '2026-03-31', 100, 'OPZIONE_ART7_DPR542')).toBeNull();
  });
});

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

describe('parametri anteprima IVA aggregata', () => {
  it('invia periodo, riporto e credito precedente alla sola anteprima GET', () => {
    expect(parametriAnteprimaAggregata('2026-07-01', '2026-09-30', 100, 200)).toEqual({
      dal: '2026-07-01',
      al: '2026-09-30',
      riportoNegativoIniziale: '100',
      creditoIvaPrecedente: '200'
    });
  });

  it('usa zero come default quando riporto e credito non sono specificati', () => {
    expect(parametriAnteprimaAggregata('2026-10-01', '2026-12-31', null, null)).toEqual({
      dal: '2026-10-01',
      al: '2026-12-31',
      riportoNegativoIniziale: '0',
      creditoIvaPrecedente: '0'
    });
  });
});

describe('presentazione anteprima IVA', () => {
  it('mostra conteggi distinti e usa zero per campi gruppo assenti o legacy', () => {
    expect(conteggioGruppo(39)).toBe(39);
    expect(conteggioGruppo(0)).toBe(0);
    expect(conteggioGruppo(undefined)).toBe(0);
    expect(conteggioGruppo(null)).toBe(0);
    expect(conteggioGruppo(Number.NaN)).toBe(0);
    expect(conteggioGruppo(-1)).toBe(0);
  });

  it('non visualizza undefined, null o NaN come importi', () => {
    expect(formattaEuroSeguro(0)).toContain('0,00');
    expect(formattaEuroSeguro(1327.41)).toContain('1327,41');
    expect(formattaEuroSeguro(undefined)).toBe('—');
    expect(formattaEuroSeguro(null)).toBe('—');
    expect(formattaEuroSeguro(Number.NaN)).toBe('—');
    expect(formattaEuroSeguro(Number.POSITIVE_INFINITY)).toBe('—');
  });
});


describe('registro F24 per periodo fiscale', () => {
  it('separa movimenti collegati al trimestre, non collegati e tutti', () => {
    const componente = Object.create(IvaComponent.prototype) as IvaComponent;
    (componente as any).periodoFiscale = {
      intervallo: () => ({ anno: 2026, trimestre: 3, dal: '2026-07-01', al: '2026-09-30' })
    } as any;
    componente.liquidazioniPeriodiche = [
      { id: 7, stato: 'CONFERMATA', prospetto: { dal: '2026-07-01', al: '2026-09-30' } }
    ] as any;
    componente.movimentiF24 = [
      { id: 1, dataPagamento: '2026-10-16', codiceTributo: '6033', annoRiferimento: 2026,
        importoDebito: 100, importoCredito: 0, saldoNetto: 100, liquidazioneId: 7,
        periodoDal: null, periodoAl: null, stato: 'VALIDATO' },
      { id: 2, dataPagamento: '2026-10-16', codiceTributo: '6033', annoRiferimento: 2026,
        importoDebito: 50, importoCredito: 0, saldoNetto: 50, liquidazioneId: null,
        periodoDal: '2026-07-01', periodoAl: '2026-09-30', stato: 'DA_VERIFICARE' },
      { id: 3, dataPagamento: '2026-11-16', codiceTributo: '6034', annoRiferimento: 2026,
        importoDebito: 20, importoCredito: 0, saldoNetto: 20, liquidazioneId: null,
        periodoDal: null, periodoAl: null, stato: 'DA_VERIFICARE' }
    ] as any;
    componente.ricercaF24 = '';
    componente.filtroStatoF24 = 'TUTTI';
    componente.filtroPeriodoF24 = 'PERIODO';
    expect(componente.movimentiF24Filtrati.map(m => m.id)).toEqual([1, 2]);
    componente.filtroPeriodoF24 = 'NON_COLLEGATI';
    expect(componente.movimentiF24Filtrati.map(m => m.id)).toEqual([3]);
    componente.filtroPeriodoF24 = 'TUTTI';
    expect(componente.movimentiF24Filtrati.length).toBe(3);
  });
});


describe('saldo liquidazione ufficiale', () => {
  it('non espone saldi ufficiali per bozze o liquidazioni annullate', () => {
    const componente = Object.create(IvaComponent.prototype) as IvaComponent;
    const bozza = { stato: 'BOZZA', prospetto: { saldo: 1327.41 } } as any;
    const annullata = { stato: 'ANNULLATA', prospetto: { saldo: 1327.41 } } as any;
    const confermata = { stato: 'CONFERMATA', prospetto: { saldo: 1327.41 } } as any;
    expect(componente.saldoUfficialeLiquidazione(bozza)).toBeNull();
    expect(componente.saldoUfficialeLiquidazione(annullata)).toBeNull();
    expect(componente.saldoUfficialeLiquidazione(confermata)).toBe(1327.41);
  });
});


describe('etichette fiscali in italiano', () => {
  it('traduce stati e trattamenti senza modificare gli enum API', () => {
    const componente = Object.create(IvaComponent.prototype) as IvaComponent;
    expect(componente.etichettaStatoVerifica('DA_VERIFICARE')).toBe('Da verificare');
    expect(componente.etichettaStatoOperazione('VALIDATA')).toBe('Validata');
    expect(componente.etichettaStatoRegistrazione('CONTABILIZZATA')).toBe('Contabilizzata');
    expect(componente.etichettaTrattamentoIva('REGIME_MARGINE')).toBe('Regime del margine');
    expect(componente.etichettaTrattamentoIva('REVERSE_CHARGE')).toBe('Inversione contabile');
  });
});


describe('isolamento richieste IVA al cambio periodo', () => {
  it('scarta la risposta del registro partita sul trimestre precedente', async () => {
    const component = Object.create(IvaComponent.prototype) as IvaComponent;
    const pending: Subject<any>[] = [];
    let periodo = '2026-T3';
    (component as any).http = {
      get: () => { const request = new Subject<any>(); pending.push(request); return request; }
    };
    (component as any).apiUrl = '/api';
    (component as any).periodoFiscale = {
      periodo: () => periodo,
      intervallo: () => periodo === '2026-T3'
        ? { dal: '2026-07-01', al: '2026-09-30' }
        : { dal: '2026-10-01', al: '2026-12-31' },
      get etichetta() { return periodo === '2026-T3' ? 'T3 2026' : 'T4 2026'; }
    };
    (component as any).registroGenerazione = 0;
    (component as any).mostraSuccesso = () => undefined;
    component.registro = null;
    component.registroSuccesso = '';
    component.registroInCaricamento = false;
    component.errore = '';

    const richiestaT3 = component.caricaRegistro();
    periodo = '2026-T4';
    const richiestaT4 = component.caricaRegistro();
    pending[0].next({ righe: [{ documentoId: 3 }] });
    pending[0].complete();
    await richiestaT3;
    pending[1].next({ righe: [{ documentoId: 4 }] });
    pending[1].complete();
    await richiestaT4;

    expect((component as any).registro?.righe[0].documentoId).toBe(4);
    expect(component.registroSuccesso).toContain('T4 2026');
  });
});
