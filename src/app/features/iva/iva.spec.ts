import { of, Subject } from 'rxjs';
import { conteggioGruppo, formattaEuroSeguro, IvaComponent, isTestF24Label, parametriAnteprimaAggregata, payloadApprovazioneAggregata, payloadCleanupTest } from './iva';
import { propostaF24Trimestrale, propostaAccontoIva } from './iva-f24-proposta';
import { eseguiScenarioCollaudoIvaTest } from './iva-collaudo-test';


describe('proposta F24 trimestrale per opzione e regime speciale', () => {
  it('usa il trimestrale per opzione come regime di default', () => {
    const result = propostaF24Trimestrale('2026-01-01', '2026-03-31', 250, 'OPZIONE_ART7_DPR542');
    expect(result?.codiceTributo).toBe('6031');
    expect(result?.interesseTrimestrale).toBe(2.5);
  });
  it('T1 applica l’1% al debito netto dopo credito e scomputi interni', () => {
    const result = propostaF24Trimestrale('2026-01-01', '2026-03-31', 1000.23, 'OPZIONE_ART7_DPR542');
    expect(result?.codiceTributo).toBe('6031');
    expect(result?.scadenza).toBe('2026-05-18');
    expect(result?.importoBase).toBe(1000.23);
    expect(result?.interesseTrimestrale).toBe(10);
    expect(result?.totaleProposto).toBe(1010.23);
  });
  it('T2 cumula il differito T1 e calcola una sola volta l’1% sul totale pagabile', () => {
    const result = propostaF24Trimestrale('2026-04-01', '2026-06-30', 70, 'OPZIONE_ART7_DPR542', 80);
    expect(result?.codiceTributo).toBe('6032');
    expect(result?.scadenza).toBe('2026-08-20');
    expect(result?.importoBase).toBe(150);
    expect(result?.interesseTrimestrale).toBe(1.5);
    expect(result?.totaleProposto).toBe(151.5);
  });
  it('T2 differisce ancora se debito corrente più riportato non supera 100 euro', () => {
    const result = propostaF24Trimestrale('2026-04-01', '2026-06-30', 40, 'OPZIONE_ART7_DPR542', 50);
    expect(result?.disponibile).toBeFalse();
    expect(result?.tipoVersamento).toBe('DIFFERITO');
    expect(result?.interesseTrimestrale).toBe(0);
  });
  it('T3 paga anche un debito fino a 100 euro entro il 16 novembre', () => {
    const result = propostaF24Trimestrale('2026-07-01', '2026-09-30', 80, 'OPZIONE_ART7_DPR542');
    expect(result?.disponibile).toBeTrue();
    expect(result?.codiceTributo).toBe('6033');
    expect(result?.scadenza).toBe('2026-11-16');
    expect(result?.interesseTrimestrale).toBe(0.8);
  });
  it('T4 richiede il saldo annuale, non usa il solo debito del trimestre', () => {
    const result = propostaF24Trimestrale('2026-10-01', '2026-12-31', 250, 'OPZIONE_ART7_DPR542');
    expect(result?.disponibile).toBeFalse();
    expect(result?.codiceTributo).toBeNull();
    expect(result?.tipoVersamento).toBe('SALDO_ANNUALE');
  });
  it('T4 usa 6099 e calcola l’1% sul saldo annuale netto dopo credito e acconto', () => {
    const result = propostaF24Trimestrale('2026-10-01', '2026-12-31', 250, 'OPZIONE_ART7_DPR542', 0, 5000, 2000);
    expect(result?.codiceTributo).toBe('6099');
    expect(result?.scadenza).toBe('2027-03-16');
    expect(result?.importoBase).toBe(3000);
    expect(result?.accontoScomputato).toBe(2000);
    expect(result?.interesseTrimestrale).toBe(30);
    expect(result?.totaleProposto).toBe(3030);
  });
  it('non applica interessi se acconto e crediti azzerano il saldo annuale', () => {
    const result = propostaF24Trimestrale('2026-10-01', '2026-12-31', 0, 'OPZIONE_ART7_DPR542', 0, 1000, 1000);
    expect(result?.disponibile).toBeFalse();
    expect(result?.interesseTrimestrale).toBe(0);
    expect(result?.tipoVersamento).toBe('NESSUN_DEBITO');
  });
  it('riporta a credito la quota di acconto eccedente il saldo annuale', () => {
    const result = propostaF24Trimestrale('2026-10-01', '2026-12-31', 0, 'OPZIONE_ART7_DPR542',
      0, 500, 700);
    expect(result?.disponibile).toBeFalse();
    expect(result?.accontoScomputato).toBe(500);
    expect(result?.creditoAccontoEccedente).toBe(200);
    expect(result?.interesseTrimestrale).toBe(0);
  });

  it('l’acconto 6035 è senza maggiorazione e non si versa sotto 103,29 euro', () => {
    const dovuto = propostaAccontoIva(1000, 2026);
    const sottoSoglia = propostaAccontoIva(100, 2026);
    expect(dovuto?.codiceTributo).toBe('6035');
    expect(dovuto?.interesseTrimestrale).toBe(0);
    expect(dovuto?.totaleProposto).toBe(1000);
    expect(dovuto?.scadenza).toBe('2026-12-28');
    expect(sottoSoglia?.disponibile).toBeFalse();
    expect(sottoSoglia?.totaleProposto).toBe(0);
  });
  it('il regime speciale usa 6034 in T4 e non applica l’1%', () => {
    const result = propostaF24Trimestrale('2026-10-01', '2026-12-31', 250, 'SPECIALE_ART74_COMMA4');
    expect(result?.codiceTributo).toBe('6034');
    expect(result?.scadenza).toBe('2027-02-16');
    expect(result?.interesseTrimestrale).toBe(0);
  });
  it('arrotonda l’interesse a due decimali', () => {
    const result = propostaF24Trimestrale('2026-01-01', '2026-03-31', 123.45, 'OPZIONE_ART7_DPR542');
    expect(result?.interesseTrimestrale).toBe(1.23);
    expect(result?.totaleProposto).toBe(124.68);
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

describe('approvazione aggregata e cleanup TEST', () => {
  it("costruisce un'approvazione limitata a periodo, IDs, hash e scadenza", () => {
    const preview = { versioneContratto: '2026-12-27.24', dal: '2026-07-01', al: '2026-09-30', documentoIds: [4, 8],
      snapshotHash: 'abc123', stato: 'DA_APPROVARE', abilitata: true };
    expect(payloadApprovazioneAggregata(preview, 60, '  verifica campione  ')).toEqual({
      versioneContratto: '2026-12-27.24', dal: '2026-07-01', al: '2026-09-30', documentoIds: [4, 8],
      snapshotHash: 'abc123', ttlMinuti: 60, motivo: 'verifica campione'
    });
  });

  it('blocca approvazione vuota, già approvata, scadenze fuori range e motivi vuoti', () => {
    expect(() => payloadApprovazioneAggregata(null, 60, 'ok')).toThrow();
    expect(() => payloadApprovazioneAggregata({ dal: '2026-07-01', al: '2026-09-30',
      documentoIds: [1], snapshotHash: 'h', stato: 'APPROVATA', abilitata: true }, 60, 'ok')).toThrow();
    const p = { versioneContratto: '2026-12-27.24', dal: '2026-07-01', al: '2026-09-30', documentoIds: [1],
      snapshotHash: 'h', stato: 'DA_APPROVARE', abilitata: true };
    expect(() => payloadApprovazioneAggregata({ ...p, abilitata: false }, 60, 'ok')).toThrow();
    expect(() => payloadApprovazioneAggregata(p, 4, 'ok')).toThrow();
    expect(() => payloadApprovazioneAggregata(p, 1441, 'ok')).toThrow();
    expect(() => payloadApprovazioneAggregata(p, 60, '  ')).toThrow();
  });

  it('il cleanup richiede hash e solo IDs TEST eleggibili; non richiede cancellazione fisica', () => {
    const preview = { snapshotHash: 'cleanup-hash', documentoIdsEleggibili: [10, 11],
      documentoIdsBloccati: [12] };
    expect(payloadCleanupTest(preview, 'archiviazione TEST')).toEqual({
      documentoIds: [10, 11], snapshotHash: 'cleanup-hash', motivo: 'archiviazione TEST'
    });
    expect(() => payloadCleanupTest({ documentoIdsEleggibili: [10] }, 'motivo')).toThrow();
    expect(() => payloadCleanupTest({ snapshotHash: 'h', documentoIdsEleggibili: [] }, 'motivo')).toThrow();
    expect(() => payloadCleanupTest({ snapshotHash: 'h', documentoIdsEleggibili: [10] }, '')).toThrow();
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


describe('collaudo IVA TEST isolato in memoria', () => {
  it('esegue il percorso sintetico completo senza API o scritture persistenti', () => {
    const scenario = eseguiScenarioCollaudoIvaTest();
    expect(scenario.ambiente).toBe('SOLO_MEMORIA');
    expect(scenario.documenti.length).toBe(6);
    expect(scenario.chiamateApi).toBe(0);
    expect(scenario.scritturePersistite).toBe(0);
    expect(scenario.conteggi).toEqual({ prima: 0, creatiInMemoria: 6, dopo: 0 });
    expect(scenario.documenti.find(d => d.documento === 'TEST-CARBURANTE-001')?.detraibilita).toBe(40);
    expect(scenario.riepilogo.margineLordo).toBe(1100);
    expect(scenario.riepilogo.ivaMargine).toBe(198.36);
    expect(scenario.riepilogo.ivaDetraibile).toBe(74.8);
    expect(scenario.riepilogo.saldoBozza).toBe(73.56);
  });

  it('predispone solo la proposta F24 T3: codice 6033, 1% e totale arrotondato', () => {
    const f24 = eseguiScenarioCollaudoIvaTest().f24;
    expect(f24?.disponibile).toBeTrue();
    expect(f24?.codiceTributo).toBe('6033');
    expect(f24?.importoBase).toBe(73.56);
    expect(f24?.interesseTrimestrale).toBe(0.74);
    expect(f24?.totaleProposto).toBe(74.30);
    expect(f24?.tipoVersamento).toBe('PERIODICO');
  });
});


describe('periodo fiscale atomico e approvazione aggregata protetta', () => {
  function component(periodo = { dal: '2026-07-01', al: '2026-09-30' }): any {
    const c = Object.create(IvaComponent.prototype) as any;
    c.periodoFiscale = { intervallo: () => periodo };
    c.anteprimaAggregata = { dal: periodo.dal, al: periodo.al };
    c.approvazioneAggregataAnteprima = { snapshotHash: 'hash', documentoIds: [1], abilitata: true, stato: 'DA_APPROVARE' };
    c.approvazioneAggregata = null;
    c.avvisoApprovazioneAggregata = '';
    c.salvataggio = false;
    c.configurazione = {
      stato: 'CONFERMATA', periodicita: 'TRIMESTRALE', metodoMargine: 'GLOBALE', validaDal: '2026-07-01'
    };
    c.approvazioneAggregataVerificaMuseSimone = false;
    c.anteprimaDal = '';
    c.anteprimaAl = '';
    c.liquidazioneMargineDal = '';
    c.liquidazioneMargineAl = '';
    c.liquidazioneMargine = { stale: true };
    return c;
  }

  it('usa lo stesso T3 2026 per margine, anteprima e liquidazione senza calcolare il trimestre corrente', () => {
    const c = component();
    c.inizializzaPeriodoMargine();
    expect(c.anteprimaDal).toBe('2026-07-01');
    expect(c.anteprimaAl).toBe('2026-09-30');
    expect(c.liquidazioneMargineDal).toBe('2026-07-01');
    expect(c.liquidazioneMargineAl).toBe('2026-09-30');
    expect(c.liquidazioneMargine).toBeNull();
  });

  it('mantiene chiusa l’approvazione anche con configurazione trimestrale esplicita finché Muse/Simone non verificano', () => {
    const c = component();
    expect(c.configurazionePeriodoSicura).toBeTrue();
    expect(c.approvazioneAggregataConsentita).toBeFalse();
    c.approvaAnteprimaAggregata();
    expect(c.avvisoApprovazioneAggregata).toContain('Muse/Simone');
  });

  it('non considera sicura una configurazione senza decorrenza o stato confermato', () => {
    const c = component();
    c.configurazione.validaDal = null;
    expect(c.configurazionePeriodoSicura).toBeFalse();
    c.configurazione.validaDal = '2026-07-01';
    c.configurazione.stato = 'DA_CONFERMARE';
    expect(c.configurazionePeriodoSicura).toBeFalse();
  });
});


describe('contratto .21 delle anteprime aggregate IVA', () => {
  it('accetta solo risposta API .21 sul periodo condiviso T3 2026', async () => {
    const c = Object.create(IvaComponent.prototype) as any;
    const dal = '2026-07-01', al = '2026-09-30';
    const preview = { versioneEndpoint: '2026-12-27.24', versioneContratto: '2026-12-27.24', dal, al, soloAnteprima: true };
    const approval = { versioneEndpoint: '2026-12-27.24', versioneContratto: '2026-12-27.24', dal, al,
      documentoIds: [1], snapshotHash: 'hash', stato: 'DA_APPROVARE', abilitata: false };
    const http = jasmine.createSpyObj('HttpClient', ['get']);
    http.get.and.returnValues(of(preview), of(approval));
    c.http = http;
    c.apiUrl = 'https://backend.example/api';
    c.periodoFiscale = { periodo: () => '2026-T3', intervallo: () => ({ dal, al }), etichetta: 'T3 2026' };
    c.anteprimaGenerazione = 0;
    c.anteprimaInCaricamento = false;
    c.anteprimaRiportoNegativoIniziale = 0;
    c.anteprimaCreditoIvaPrecedente = 0;
    c.anteprimaAggregata = null;
    c.approvazioneAggregataAnteprima = null;
    c.approvazioneAggregata = null;
    c.avvisoApprovazioneAggregata = '';
    c.errore = '';
    c.successo = '';
    c.mostraSuccesso = () => {};
    await c.calcolaAnteprimaAggregata();
    expect(c.anteprimaAggregata).toEqual(preview);
    expect(c.approvazioneAggregataAnteprima).toEqual(approval);
    expect(http.get.calls.argsFor(0)[1].params).toEqual({
      dal, al, riportoNegativoIniziale: '0', creditoIvaPrecedente: '0'
    });
  });

  it('rifiuta una risposta .19 anche se l endpoint HTTP risponde 200', async () => {
    const c = Object.create(IvaComponent.prototype) as any;
    const dal = '2026-07-01', al = '2026-09-30';
    const http = jasmine.createSpyObj('HttpClient', ['get']);
    http.get.and.returnValue(of({ versioneEndpoint: '2026-12-27.19', versioneContratto: '2026-12-27.19', dal, al }));
    c.http = http; c.apiUrl = '/api';
    c.periodoFiscale = { periodo: () => '2026-T3', intervallo: () => ({ dal, al }), etichetta: 'T3 2026' };
    c.anteprimaGenerazione = 0; c.anteprimaInCaricamento = false;
    c.anteprimaRiportoNegativoIniziale = 0; c.anteprimaCreditoIvaPrecedente = 0;
    c.anteprimaAggregata = null; c.approvazioneAggregataAnteprima = null;
    c.avvisoApprovazioneAggregata = ''; c.errore = ''; c.successo = '';
    c.mostraSuccesso = () => {};
    await c.calcolaAnteprimaAggregata();
    expect(c.anteprimaAggregata).toBeNull();
    expect(c.errore).toContain('API .21');
    expect(http.get).toHaveBeenCalledTimes(1);
  });
});
