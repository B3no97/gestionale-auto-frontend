import { IvaRevisioneComponent, periodoAnnualeCompleto, periodoTrimestraleCompleto, trattamentoDaNaturaXml, valutaCompatibilitaAudit, anomaliePercorsoIva, raggruppaAnteprimaEconomica, diagnosiErroreHttp } from './iva-revisione';
import { PeriodoFiscaleService } from '../fiscale/periodo-fiscale.service';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';


describe('ambito audit nel percorso IVA', () => {
  it('nasconde gli avvisi di prima nota/partitario senza sopprimere le anomalie IVA', () => {
    const visible = anomaliePercorsoIva([
      { codice: 'DOCUMENTI_SENZA_PRIMA_NOTA', severita: 'P0' },
      { codice: 'DOCUMENTI_SENZA_PARTITARIO_CONTROPARTE', severita: 'P0' },
      { codice: 'N5_NON_ALIMENTA_REGISTRO_MARGINE', severita: 'P0' },
      { codice: 'VENDITE_SENZA_CONTROPARTE', severita: 'P0' },
      { codice: 'CONTABILITA_SENZA_SCRITTURE_CONTABILIZZATE', ambito: 'CONTABILITA' }
    ]);
    expect(visible.map(x => x.codice)).toEqual([
      'N5_NON_ALIMENTA_REGISTRO_MARGINE', 'VENDITE_SENZA_CONTROPARTE'
    ]);
  });
});

describe('gating versione backend', () => {
  it('non mostra l’anteprima economica su API legacy o non verificata', () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    component.backendVersionInfo = null;
    expect(component.anteprimaEconomicaAbilitata).toBeFalse();
    component.backendVersionInfo = { apiVersion: '2026-12-27.3' };
    expect(component.anteprimaEconomicaAbilitata).toBeFalse();
    component.backendVersionInfo = { apiVersion: '2026-12-27.9' };
    expect(component.anteprimaEconomicaAbilitata).toBeFalse();
    component.backendVersionInfo = { apiVersion: '2026-12-28.29' };
    component.anteprimaDelegata = {
      versioneContratto: '2026-12-28.29', versioneGate: '2026-12-28.29', versioneMotore: 'Q3-DELEGATO-8', soloAnteprima: true, applicato: false,
      gruppi: [], eccezioni: [], campione5: []
    };
    expect(component.anteprimaEconomicaAbilitata).toBeTrue();
    component.anteprimaDelegata.applicato = true;
    expect(component.anteprimaEconomicaAbilitata).toBeFalse();
  });
});

describe('anteprima economica read-only', () => {
  it('raggruppa per natura economica, trattamento e detraibilità senza applicare classificazioni', () => {
    const groups = raggruppaAnteprimaEconomica([
      {
        documentoId: 1, tipo: 'FATTURA_ACQUISTO', tipoDocumentoXml: 'TD01', direzioneSuggerita: 'ACQUISTO',
        proposteClassificazione: [{ numeroRiga: 1, trattamentoProposto: 'REGIME_MARGINE', certezza: 'ALTA', motivazione: 'N5', eccezioni: [] }],
        righe: [{ numeroRiga: 1, naturaXml: 'N5', imponibileXml: 10000, impostaXml: 0,
          categoriaEconomicaSuggerita: 'VEICOLO_N5', certezzaCategoriaEconomica: 'PROPOSTA_N5_DA_PROVARE',
          tipologiaSpecialeDocumento: 'ORDINARIO_O_DA_VERIFICARE' }]
      },
      {
        documentoId: 2, tipo: 'FATTURA_ACQUISTO', tipoDocumentoXml: 'TD01', direzioneSuggerita: 'ACQUISTO', statoRevisione: 'CONFERMATA',
        righe: [{ numeroRiga: 1, naturaXml: null, imponibileXml: 100, impostaXml: 22,
          trattamentoConfermato: 'ORDINARIO', percentualeDetraibilitaConfermata: 50, imponibileConfermato: 100, impostaConfermata: 22,
          categoriaEconomicaSuggerita: 'RIPARAZIONI', certezzaCategoriaEconomica: 'MEDIA',
          tipologiaSpecialeDocumento: 'ORDINARIO_O_DA_VERIFICARE' }]
      },
      {
        documentoId: 3, tipo: 'NOTA_CREDITO', tipoDocumentoXml: 'TD04', direzioneSuggerita: 'ACQUISTO',
        righe: [{ numeroRiga: 1, naturaXml: null, imponibileXml: 50, impostaXml: 11,
          categoriaEconomicaSuggerita: 'SPESE_ACCESSORIE', certezzaCategoriaEconomica: 'MEDIA',
          tipologiaSpecialeDocumento: 'NOTE_CREDITO_DEBITO' }]
      }
    ] as any);
    expect(groups.some(group => group.categoria === 'VEICOLO_N5' && group.trattamento === 'REGIME_MARGINE')).toBeTrue();
    const repair = groups.find(group => group.categoria === 'RIPARAZIONI');
    expect(repair?.impostaDetraibileConfermata).toBe(11);
    const note = groups.find(group => group.tipologiaSpeciale === 'NOTE_CREDITO_DEBITO');
    expect(note?.imponibileXml).toBe(-50);
    expect(note?.impostaXml).toBe(-11);
    expect(groups.every(group => group.documenti >= 1)).toBeTrue();
  });

  it('mantiene la categoria economica separata da Natura N1/N4 e dal trattamento fiscale', () => {
    const groups = raggruppaAnteprimaEconomica([
      {
        documentoId: 31, tipo: 'FATTURA_ACQUISTO', direzioneSuggerita: 'ACQUISTO',
        proposteClassificazione: [{ numeroRiga: 1, trattamentoProposto: 'DA_VERIFICARE', certezza: 'MEDIA', motivazione: 'Natura neutra', eccezioni: ['Verifica fiscale'] }],
        righe: [{ numeroRiga: 1, naturaXml: 'N1', imponibileXml: 100, impostaXml: 0,
          categoriaEconomicaSuggerita: 'STAMPANTE', certezzaCategoriaEconomica: 'MEDIA' }]
      },
      {
        documentoId: 32, tipo: 'FATTURA_ACQUISTO', direzioneSuggerita: 'ACQUISTO',
        proposteClassificazione: [{ numeroRiga: 1, trattamentoProposto: 'DA_VERIFICARE', certezza: 'MEDIA', motivazione: 'Natura neutra', eccezioni: ['Verifica fiscale'] }],
        righe: [{ numeroRiga: 1, naturaXml: 'N4', imponibileXml: 80, impostaXml: 0,
          categoriaEconomicaSuggerita: 'PASTO', certezzaCategoriaEconomica: 'MEDIA' }]
      },
      {
        documentoId: 33, tipo: 'FATTURA_ACQUISTO', direzioneSuggerita: 'ACQUISTO',
        proposteClassificazione: [{ numeroRiga: 1, trattamentoProposto: 'DA_VERIFICARE', certezza: 'MEDIA', motivazione: 'Additivo non carburante', eccezioni: ['Verifica fiscale'] }],
        righe: [{ numeroRiga: 1, naturaXml: 'N1', imponibileXml: 20, impostaXml: 0,
          categoriaEconomicaSuggerita: 'MATERIALI_CONSUMO', certezzaCategoriaEconomica: 'MEDIA' }]
      }
    ] as any);

    expect(groups.some(group => group.categoria === 'STAMPANTE' && group.trattamento === 'DA_VERIFICARE')).toBeTrue();
    expect(groups.some(group => group.categoria === 'PASTO' && group.trattamento === 'DA_VERIFICARE')).toBeTrue();
    expect(groups.some(group => group.categoria === 'MATERIALI_CONSUMO')).toBeTrue();
    expect(groups.some(group => group.categoria === 'CARBURANTE')).toBeFalse();
    expect(groups.some(group => group.categoria === 'NATURE_NEUTRE')).toBeFalse();
  });

  it('non inventa detraibilità e segnala le decisioni mancanti', () => {
    const groups = raggruppaAnteprimaEconomica([{
      documentoId: 9, tipo: 'FATTURA_ACQUISTO', direzioneSuggerita: 'ACQUISTO', statoRevisione: 'DA_CONFERMARE',
      proposteClassificazione: [{ numeroRiga: 1, trattamentoProposto: 'ORDINARIO', certezza: 'MEDIA', motivazione: 'Proposta da verificare', eccezioni: [] }],
      righe: [{ numeroRiga: 1, imponibileXml: 200, impostaXml: 44,
        trattamentoConfermato: 'ORDINARIO', categoriaEconomicaSuggerita: 'SERVIZI_GENERALI_DA_VERIFICARE',
        certezzaCategoriaEconomica: 'BASSA' }]
    } as any]);
    expect(groups[0].impostaDetraibileConfermata).toBeNull();
    expect(groups[0].righeDetraibilitaDaDecidere).toBe(1);
    expect(groups[0].decisioniSimone).toBeGreaterThan(0);
    expect(groups[0].effettoLiquidazione).toContain('Solo proposta');
  });
});

describe('apprendimento supervisionato IVA', () => {
  it('precompila soltanto proposte ALTE da regola attiva, senza confermare il documento', () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    component.direzione = 'ACQUISTO';
    const doc: any = {
      documentoId: 90, tipo: 'FATTURA_ACQUISTO', direzioneSuggerita: 'ACQUISTO',
      veicoloMarginePrevalidatoId: null, aliquotaMarginePrevalidata: null,
      righe: [{
        numeroRiga: 1, aliquotaIvaXml: 22, naturaXml: 'N4', imponibileXml: 100, impostaXml: 22,
        classificazioneSuggerita: 'SCELTA_SIMONE_OBBLIGATORIA',
        apprendimento: {
          stato: 'PROPOSTA', confidenza: 'ALTA', applicato: false, regolaId: 5, versioneRegola: 2,
          trattamentoProposto: 'ORDINARIO', classificazioneProposta: 'SPESA_DETRAIBILE',
          detraibilitaProposta: 100, spiegazione: 'Regola attiva e pattern coerente'
        }
      }]
    };
    component.apri(doc);
    expect(component.righe[0].classificazione).toBe('SPESA_DETRAIBILE');
    expect(component.righe[0].trattamento).toBe('ORDINARIO');
    expect(component.righe[0].percentualeDetraibilita).toBe(100);
    expect(component.modaleAperta).toBeTrue();
    expect(component.attivo.statoRevisione).toBeUndefined();
  });

  it('non precompila proposte medie, basse o non applicabili', () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    component.direzione = 'ACQUISTO';
    const doc: any = {
      documentoId: 91, tipo: 'FATTURA_ACQUISTO', direzioneSuggerita: 'ACQUISTO',
      righe: [{
        numeroRiga: 1, aliquotaIvaXml: 22, naturaXml: 'N4', imponibileXml: 100, impostaXml: 22,
        classificazioneSuggerita: 'SCELTA_SIMONE_OBBLIGATORIA',
        apprendimento: { stato: 'ECCEZIONE', confidenza: 'MEDIA', applicato: false,
          classificazioneProposta: 'SPESA_DETRAIBILE', trattamentoProposto: 'ORDINARIO' }
      }]
    };
    component.apri(doc);
    expect(component.righe[0].classificazione).toBe('DA_VERIFICARE');
    expect(component.righe[0].trattamento).toBe('DA_VERIFICARE');
  });
});


describe('diagnostica HTTP', () => {
  it('mostra il dettaglio leggibile restituito dal backend per errori di conferma IVA', () => {
    expect(diagnosiErroreHttp({ status: 422, error: {
      message: 'Conferma unificata non completata nella fase IVA: la data di ricezione non può precedere il documento.'
    } })).toContain('data di ricezione');
    expect(diagnosiErroreHttp({ status: 409, error: {
      detail: 'Esiste già una registrazione IVA non stornata.'
    } })).toContain('registrazione IVA');
  });

  it('non attribuisce HTTP 0 automaticamente a CORS', () => {
    const message = diagnosiErroreHttp({ status: 0 });
    expect(message).toContain('CORS/preflight');
    expect(message).toContain('cold start');
    expect(message).toContain('non identifica la causa');
  });

  it('distingue il timeout applicativo da HTTP 0 e non lo usa come prova di OOM', () => {
    const message = diagnosiErroreHttp({ name: 'TimeoutError' });
    expect(message).toContain('70 secondi');
    expect(message).toContain('Non dimostra un OOM');
  });

  it('indica Render/restart/OOM come ipotesi per gateway 503', () => {
    const message = diagnosiErroreHttp({ status: 503 });
    expect(message).toContain('Render');
    expect(message).toContain('OOM');
  });
});

describe('classificazione IVA XML', () => {
  it('propone il registro margine soltanto per Natura N5', () => {
    expect(trattamentoDaNaturaXml('N5')).toBe('REGIME_MARGINE');
    expect(trattamentoDaNaturaXml(' n5 ')).toBe('REGIME_MARGINE');
  });

  it('non deduce automaticamente il trattamento da aliquote o Nature non-N5', () => {
    for (const natura of ['N1', 'N2.1', 'N2.2', 'N3.1', 'N3.2', 'N4', 'N6.1', 'N6.9', 'N7', 'ALTRO']) {
      expect(trattamentoDaNaturaXml(natura)).toBe('DA_VERIFICARE');
    }
    expect(trattamentoDaNaturaXml(null)).toBe('DA_VERIFICARE');
    expect(trattamentoDaNaturaXml('')).toBe('DA_VERIFICARE');
  });
});


describe('periodi revisione IVA', () => {
  it('accetta soltanto trimestri solari completi per le simulazioni', () => {
    expect(periodoTrimestraleCompleto('2026-07-01', '2026-09-30')).toBeTrue();
    expect(periodoTrimestraleCompleto('2026-10-01', '2026-12-31')).toBeTrue();
    expect(periodoTrimestraleCompleto('2026-07-02', '2026-09-30')).toBeFalse();
    expect(periodoTrimestraleCompleto('2026-07-01', '2026-10-01')).toBeFalse();
  });

  it('riconosce l’anno intero come sola revisione informativa', () => {
    expect(periodoAnnualeCompleto('2026-01-01', '2026-12-31')).toBeTrue();
    expect(periodoAnnualeCompleto('2026-01-01', '2026-09-30')).toBeFalse();
  });
});

describe('compatibilità audit legacy', () => {
  it('accetta un payload legacy valido anche se manca versioneEndpoint', () => {
    const audit = valutaCompatibilitaAudit({
      statoAudit: 'COMPLETATO',
      anomalie: [{ codice: 'TEST', conteggio: 1 }],
      conteggi: { documenti: 1 }
    });
    expect(audit.completato).toBeTrue();
    expect(audit.compatibilita).toBe('PAYLOAD_LEGACY_COMPATIBILE');
    expect(audit.versione).toContain('non esposta');
    expect(audit.anomalie.length).toBe(1);
  });

  it('riconosce la versione audit .10 come attesa', () => {
    const audit = valutaCompatibilitaAudit({
      statoAudit: 'COMPLETATO', versioneEndpoint: '2026-12-28.29',
      anomalie: [
        { codice: 'PROGRESSIVI_REGISTRI_IVA_IMPLEMENTATI', ambito: 'IVA_REGISTRI', statoFunzione: 'IMPLEMENTATA' },
        { codice: 'PROTOCOLLI_IVA_STORICI_MANCANTI', ambito: 'IVA_REGISTRI', conteggio: 4 },
        { codice: 'PROTOCOLLO_DOCUMENTALE_PROGRESSIVO_NON_IMPLEMENTATO', ambito: 'DOCUMENTALE_GENERALE' }
      ], conteggi: { registrazioniIva: 50 }
    });
    expect(audit.completato).toBeTrue();
    expect(audit.compatibilita).toBe('VERSIONE_ATTESA');
    const visible = anomaliePercorsoIva(audit.anomalie);
    expect(visible.map(item => item.codice)).toContain('PROGRESSIVI_REGISTRI_IVA_IMPLEMENTATI');
    expect(visible.map(item => item.codice)).toContain('PROTOCOLLI_IVA_STORICI_MANCANTI');
    expect(visible.find(item => item.codice === 'PROTOCOLLO_DOCUMENTALE_PROGRESSIVO_NON_IMPLEMENTATO')?.ambito)
      .toBe('DOCUMENTALE_GENERALE');
  });

  it('accetta una versione precedente se il contratto dati è compatibile', () => {
    const audit = valutaCompatibilitaAudit({
      statoAudit: 'COMPLETATO', versioneEndpoint: '2026-12-27.6',
      anomalie: [], conteggi: { documenti: 0 }
    });
    expect(audit.completato).toBeTrue();
    expect(audit.compatibilita).toBe('VERSIONE_NON_ALLINEATA');
  });

  it('rifiuta HTTP 200 con payload strutturalmente incompleto', () => {
    const audit = valutaCompatibilitaAudit({ statoAudit: 'COMPLETATO', versioneEndpoint: '2026-12-27.3' });
    expect(audit.completato).toBeFalse();
    expect(audit.compatibilita).toBe('PAYLOAD_NON_COMPATIBILE');
    expect(audit.conteggi).toBeNull();
  });
});

describe('fallback espliciti preview parser', () => {
  it('non trasforma campi mancanti del backend legacy in zeri', () => {
    const componente = Object.create(IvaRevisioneComponent.prototype) as any;
    const preview = componente.normalizzaPreviewRianalisi({ stale: 50, analizzati: 50 });
    expect(preview.analizzati).toBe(50);
    expect(preview.differenzeReali).toBeNull();
    expect(preview.rumoreTecnico).toBeNull();
    expect(preview.snapshotParserObsoleti).toBeNull();
    expect(preview.hashMancantiODiversi).toBeNull();
    expect(preview.campiNonEsposti).toContain('differenzeReali');
    expect(preview.staleLegacy).toBe(50);
  });
});


describe('workspace fiscale trimestrale', () => {
  it('conserva il trimestre selezionato e calcola le date solari corrette', async () => {
    TestBed.configureTestingModule({ providers: [provideRouter([{ path: '**', children: [] }])] });
    const router = TestBed.inject(Router);
    await router.navigateByUrl('/?periodo=2026-T3');
    const servizio = TestBed.inject(PeriodoFiscaleService);
    expect(servizio.periodo()).toBe('2026-T3');
    expect(servizio.intervallo()).toEqual({
      anno: 2026, trimestre: 3, dal: '2026-07-01', al: '2026-09-30'
    });
    expect(servizio.etichetta).toBe('T3 2026');
  });

  it('filtra e pagina la coda di revisione senza alterare l’insieme originale', () => {
    const componente = Object.create(IvaRevisioneComponent.prototype) as IvaRevisioneComponent;
    componente.documenti = [
      ...Array.from({ length: 11 }, (_, i) => ({
        documentoId: i + 1, tipo: 'FATTURA_ACQUISTO', numeroDocumento: 'A-' + (i + 1),
        dataDocumento: `2026-09-${String(i + 1).padStart(2, '0')}`, direzioneSuggerita: 'ACQUISTO',
        statoRevisione: 'DA_CONFERMARE', ammessaAlMargineDocumentata: false,
        totaleDocumento: 120, totaleImpostaXml: 22, totaleImpostaAttesa: 22, righe: []
      })),
      { documentoId: 12, tipo: 'FATTURA_VENDITA', numeroDocumento: 'V-12', dataDocumento: '2026-09-30',
        direzioneSuggerita: 'VENDITA', statoRevisione: 'CONFERMATA', ammessaAlMargineDocumentata: false,
        totaleDocumento: 240, totaleImpostaXml: 44, totaleImpostaAttesa: 44, righe: [] }
    ] as any;
    componente.ricerca = '';
    componente.filtroDirezione = 'ACQUISTO';
    componente.filtroStato = 'DA_CONFERMARE';
    componente.filtroEccezione = 'TUTTE';
    componente.pagina = 0;
    (componente as any).dimensionePagina = 10;
    expect(componente.documentiFiltrati.length).toBe(11);
    expect(componente.documentiPaginati.length).toBe(10);
    expect(componente.documentiPaginati[0].documentoId).toBe(11);
    expect(componente.numeroPagine).toBe(2);
    expect(componente.documenti.length).toBe(12);
  });
});


  it('normalizza le metriche API 10 senza confondere differenze e aggiornamenti tecnici', () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    const preview = component.normalizzaPreviewRianalisi({
      analizzati: 50, differenzeReali: 0, differenze: 0, rumoreTecnico: 50,
      snapshotParserObsoleti: 50, snapshotRianalisiObsoleti: 50, snapshotObsoleti: 50,
      hashMancantiODiversi: 50, documentiDaAggiornare: 50, snapshotDaAggiornare: 50,
      aggiornamentiTecnici: 50, quadratureCoerenti: 50, quadratureNonCoerenti: 0, stale: 50
    });
    expect(preview.differenzeReali).toBe(0);
    expect(preview.rumoreTecnico).toBe(50);
    expect(preview.snapshotObsoleti).toBe(50);
    expect(preview.aggiornamentiTecnici).toBe(50);
    expect(preview.documentiDaAggiornare).toBe(50);
    expect(preview.compatibilita).toBe('CONTRATTO_COMPLETO');
  });

  it('non conta gli avvisi analitici come differenze di quadratura', () => {
    const c = Object.create(IvaRevisioneComponent.prototype) as IvaRevisioneComponent;
    c.documenti = [
      { documentoId: 1, statoQuadratura: 'COERENTE', anomalieQuadratura: ['Avviso descrittivo'], righe: [] },
      { documentoId: 2, statoQuadratura: 'NON_COHERENTE', anomalieQuadratura: ['Delta IVA'], righe: [] },
      { documentoId: 3, statoQuadratura: 'COERENTE', anomalieQuadratura: [], righe: [] },
      { documentoId: 4, statoQuadratura: 'STALE', snapshotStale: true, anomalieQuadratura: [], righe: [] }
    ] as any;
    expect(c.documentiConDifferenzeQuadratura).toBe(1);
    expect(c.documentiDaRianalizzare).toBe(1);
    expect(c.documentiConAvvisiAnalitici).toBe(2);
  });

describe('coda eccezioni IVA', () => {
  function component(): IvaRevisioneComponent {
    return Object.create(IvaRevisioneComponent.prototype) as IvaRevisioneComponent;
  }

  it('filtra la coda per codice eccezione senza cambiare i documenti originali', () => {
    const c = component();
    c.documenti = [
      { documentoId: 1, tipo: 'FATTURA_ACQUISTO', numeroDocumento: 'A-1', dataDocumento: '2026-10-01',
        direzioneSuggerita: 'ACQUISTO', statoRevisione: 'DA_CONFERMARE', ammessaAlMargineDocumentata: false,
        totaleDocumento: 100, totaleImpostaXml: 0, totaleImpostaAttesa: 0, righe: [],
        eleggibileMassiva: false, eccezioniEleggibilita: ['PROVENIENZA'] } as any,
      { documentoId: 2, tipo: 'FATTURA_VENDITA', numeroDocumento: 'V-2', dataDocumento: '2026-10-02',
        direzioneSuggerita: 'VENDITA', statoRevisione: 'DA_CONFERMARE', ammessaAlMargineDocumentata: false,
        totaleDocumento: 100, totaleImpostaXml: 22, totaleImpostaAttesa: 22, righe: [],
        eleggibileMassiva: false, eccezioniEleggibilita: ['DETRAIBILITA'] } as any
    ];
    c.ricerca = '';
    c.filtroDirezione = 'TUTTE';
    c.filtroStato = 'TUTTI';
    c.filtroEccezione = 'PROVENIENZA';
    c.pagina = 0;
    expect(c.documentiFiltrati.map(d => d.documentoId)).toEqual([1]);
    expect(c.documenti.length).toBe(2);
    expect(c.documentiConEccezioni).toBe(2);
  });
});


describe('contratto UI Campione T3', () => {
  function creaComponenteConHttp(): { component: any; http: jasmine.SpyObj<any> } {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    const http = jasmine.createSpyObj('HttpClient', ['get', 'post']);
    http.get.and.returnValue(of({ documentoId: 42, documenti: [{ documentoId: 42 }] }));
    http.post.and.returnValue(of({ versioneEndpoint: '2026-12-28.29', versioneContratto: '2026-12-28.29', versioneGate: '2026-12-28.29', dal: '2026-07-01', al: '2026-09-30', origine: 'CAMPIONE_T3', applicato: false, statoStima: 'STIMA_PROPOSTA_NON_CONFERMATA', classificazioneDisgiunta: true, conteggiDettaglioCoerenti: true, riepiloghiIvaCanonici: 5, righeDettaglioRiepiloghi: 5, documentiDaVerificare: 0, creditoOrdinarioStimato: 348.14, creditoSospesoStimato: 71.74, ivaDaVerificareStimata: 0, totaleIvaRiconciliato: 419.88, margineLordoComponentiStimato: 59.56, quadraturaCampione: true, differenzaQuadraturaCampione: 0 }));
    component.http = http;
    component.periodoFiscale = { intervallo: () => ({ dal: '2026-07-01', al: '2026-09-30' }) };
    // environment.apiUrl termina già con /api: i path delle feature non devono ripeterlo.
    component.apiUrl = 'https://backend.example/api';
    component.dal = '2026-07-01';
    component.al = '2026-09-30';
    component.campioneT3Documenti = Array.from({ length: 8 }, (_, index) => ({ documentoId: 42 + index }));
    component.campioneT3Selezionati = new Set<number>([42, 43, 44, 45, 46, 47, 48, 49]);
    component.campioneT3Dettaglio = { documentoId: 42 };
    component.campioneT3Caricamento = false;
    component.campioneT3Errore = '';
    component.campioneT3Anteprima = null;
    component.campioneT3Aggregata = null;
    component.campioneT3Conferma = null;
    component.campioneT3VeicoloId = null;
    component.campioneT3ConfermaVeicoloManuale = false;
    component.campioneT3Ruolo = 'ACQUISTO';
    component.campioneT3Provenienza = false;
    component.campioneT3NonDetrazione = false;
    component.campioneT3Classificazione = 'CAMPIONE_T3_DA_VALUTARE';
    component.campioneT3Trattamento = 'NON_APPLICATO';
    component.campioneT3Motivazione = '';
    return { component, http };
  }

  it('carica il periodo sulla route backend canonica senza doppio prefisso /api', async () => {
    const { component, http } = creaComponenteConHttp();
    http.get.and.returnValues(
      of({ versioneEndpoint: '2026-12-28.29', versioneContratto: '2026-12-28.29', versioneGate: '2026-12-28.29', solaLettura: true }),
      of({ versioneEndpoint: '2026-12-28.29', versioneContratto: '2026-12-28.29', versioneGate: '2026-12-28.29', dal: '2026-07-01', al: '2026-09-30', documenti: [{ documentoId: 42 }] })
    );
    await component.caricaCampioneT3();

    expect(http.get.calls.argsFor(0)[0]).toBe('https://backend.example/api/iva/campione-t3/contratto');
    expect(http.get.calls.argsFor(1)).toEqual([
      'https://backend.example/api/iva/campione-t3/documenti',
      { params: { dal: '2026-07-01', al: '2026-09-30' } }
    ]);
    expect(component.campioneT3Documenti).toEqual([{ documentoId: 42 }]);
  });

  it('mostra soltanto la stima .22 con quadratura e conteggi coerenti', async () => {
    const { component, http } = creaComponenteConHttp();
    await component.dettaglioCampioneT3(42);
    await component.anteprimaCampioneT3();
    await component.anteprimaAggregataCampioneT3();

    expect(http.get.calls.argsFor(0)[0]).toBe('https://backend.example/api/iva/campione-t3/documenti/42');
    expect(http.get.calls.argsFor(1)).toEqual([
      'https://backend.example/api/iva/campione-t3/documenti/42/anteprima',
      { params: { ruoloPratica: 'ACQUISTO' } }
    ]);
    expect(component.campioneT3Aggregata.creditoOrdinarioStimato).toBe(348.14);
    expect(component.campioneT3Aggregata.creditoSospesoStimato).toBe(71.74);
    expect(component.campioneT3Aggregata.ivaDaVerificareStimata).toBe(0);
    expect(component.campioneT3Aggregata.totaleIvaRiconciliato).toBe(419.88);
    expect(component.campioneT3Aggregata.margineLordoComponentiStimato).toBe(59.56);
    expect(component.campioneT3Aggregata.righeDettaglioRiepiloghi).toBe(5);
    expect(http.post.calls.argsFor(0)).toEqual([
      'https://backend.example/api/iva/campione-t3/anteprima-aggregata',
      { dal: '2026-07-01', al: '2026-09-30', documentoIds: [42, 43, 44, 45, 46, 47, 48, 49] }
    ]);
  });

  it('rifiuta il contratto legacy .19 e non carica candidati da una route non .22', async () => {
    const { component, http } = creaComponenteConHttp();
    http.get.and.returnValue(of({ versioneEndpoint: '2026-12-27.19', versioneContratto: '2026-12-27.19', solaLettura: true }));
    await component.caricaCampioneT3();
    expect(http.get).toHaveBeenCalledTimes(1);
    expect(component.campioneT3Documenti).toEqual([]);
    expect(component.campioneT3Errore).toContain('non compatibile');
  });

  it('abilita anteprima economica solo con runtime, contratto e motore .22 allineati', () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    component.backendVersionInfo = { apiVersion: '2026-12-27.19' };
    component.anteprimaDelegata = { versioneContratto: '2026-12-27.19', versioneMotore: 'Q3-DELEGATO-7', soloAnteprima: true, applicato: false };
    expect(component.anteprimaEconomicaAbilitata).toBeFalse();
    component.backendVersionInfo = { apiVersion: '2026-12-28.29' };
    component.anteprimaDelegata = { versioneContratto: '2026-12-28.29', versioneGate: '2026-12-28.29', versioneMotore: 'Q3-DELEGATO-8', soloAnteprima: true, applicato: false };
    expect(component.anteprimaEconomicaAbilitata).toBeTrue();
  });

  it('blocca ogni scrittura di esempio da documenti live finché non autorizzata', async () => {
    const { component, http } = creaComponenteConHttp();
    await component.confermaCampioneT3();
    expect(http.post).not.toHaveBeenCalled();
    expect(component.campioneT3Conferma).toBeNull();
    expect(component.campioneT3Errore).toContain('disabilitata');
  });
});


describe('selezione esplicita documenti rappresentativi Campione T3', () => {
  it('filtra i candidati rappresentativi senza preselezionarli automaticamente', () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    component.campioneT3Documenti = [
      { documentoId: 10, numeroDocumento: 'N5-10', rappresentativo: true, motiviRappresentativita: ['NATURA_N5'] },
      { documentoId: 11, numeroDocumento: 'ORD-11', rappresentativo: false, motiviRappresentativita: [] }
    ];
    component.campioneT3Selezionati = new Set<number>();
    component.campioneT3Ricerca = '';
    component.campioneT3SoloRappresentativi = true;
    expect(component.campioneT3DocumentiFiltrati.map((d: any) => d.documentoId)).toEqual([10]);
    expect(component.campioneT3Selezionati.size).toBe(0);
  });

  it('consente di aggiungere un ID specifico presente nel periodo caricato', () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    component.campioneT3Documenti = [{ documentoId: 50 }, { documentoId: 51 }];
    component.campioneT3Selezionati = new Set<number>();
    component.campioneT3DocumentoIdManuale = 51;
    component.campioneT3Errore = '';
    component.aggiungiDocumentoCampioneT3();
    expect(Array.from(component.campioneT3Selezionati)).toEqual([51]);
    component.campioneT3DocumentoIdManuale = 999;
    component.aggiungiDocumentoCampioneT3();
    expect(component.campioneT3Errore).toContain('ID presente');
  });

  it('passa il veicolo selezionato al backend per la riconciliazione dei movimenti', async () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    const http = jasmine.createSpyObj('HttpClient', ['get']);
    http.get.and.returnValue(of({ riconciliazione: { scarto: '100.00', stato: 'SCARTO' } }));
    component.http = http;
    component.apiUrl = 'https://backend.example/api';
    component.campioneT3Dettaglio = { documentoId: 21 };
    component.campioneT3VeicoloId = 77;
    component.campioneT3Ruolo = 'ACQUISTO';
    component.campioneT3Errore = '';
    await component.anteprimaCampioneT3();
    expect(http.get.calls.argsFor(0)[1]).toEqual({
      params: { ruoloPratica: 'ACQUISTO', veicoloId: '77' }
    });
  });
});


describe('veicolo proposto nel dettaglio Campione T3', () => {
  it('precompila il veicolo quando il match è univoco senza segnare una conferma manuale', async () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    const http = jasmine.createSpyObj('HttpClient', ['get']);
    http.get.and.returnValue(of({ documentoId: 42, suggerimentoVeicolo: { candidati: [{ id: 77 }] } }));
    component.http = http;
    component.apiUrl = 'https://backend.example/api';
    component.campioneT3Errore = '';
    component.campioneT3Anteprima = null;
    component.campioneT3VeicoloId = 99;
    component.campioneT3ConfermaVeicoloManuale = true;
    await component.dettaglioCampioneT3(42);
    expect(component.campioneT3VeicoloId).toBe(77);
    expect(component.campioneT3ConfermaVeicoloManuale).toBeFalse();
  });

  it('non preseleziona quando i candidati sono multipli', async () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    const http = jasmine.createSpyObj('HttpClient', ['get']);
    http.get.and.returnValue(of({ documentoId: 42, suggerimentoVeicolo: { candidati: [{ id: 77 }, { id: 78 }] } }));
    component.http = http;
    component.apiUrl = 'https://backend.example/api';
    component.campioneT3Errore = '';
    component.campioneT3Anteprima = null;
    component.campioneT3VeicoloId = 99;
    component.campioneT3ConfermaVeicoloManuale = false;
    await component.dettaglioCampioneT3(42);
    expect(component.campioneT3VeicoloId).toBeNull();
  });
});

describe('campione T3 .20 — selezione runtime esatta', () => {
  it('abilita anteprima soltanto con 8 ID distinti tutti presenti tra i candidati', () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    component.campioneT3Documenti = Array.from({ length: 37 }, (_, i) => ({ documentoId: i + 1 }));
    component.campioneT3Selezionati = new Set<number>([1,2,3,4,5,6,7,8]);
    expect(component.campioneT3SelezioneValida).toBeTrue();
    component.campioneT3Selezionati.delete(8);
    expect(component.campioneT3SelezioneValida).toBeFalse();
    component.campioneT3Selezionati.add(99);
    expect(component.campioneT3SelezioneValida).toBeFalse();
  });

  it('non consente di superare gli otto ID scelti manualmente', () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    component.campioneT3Selezionati = new Set<number>([1,2,3,4,5,6,7,8]);
    component.campioneT3Errore = '';
    component.campioneT3Aggregata = { precedente: true };
    component.toggleCampioneT3(9, true);
    expect(component.campioneT3Selezionati.size).toBe(8);
    expect(component.campioneT3Errore).toContain('limitato a 8');
  });
});

describe('conferma IVA singola', () => {
  it('invia le date di ricezione e competenza e conferma un solo documento', async () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    const api = jasmine.createSpyObj('IvaAvanzataService', ['confermaSingola']);
    api.confermaSingola.and.returnValue(of({}));
    component.ivaAvanzata = api;
    component.decisioneIvaBozza = { elimina: jasmine.createSpy('elimina') };
    component.attivo = { documentoId: 42 };
    component.direzione = 'ACQUISTO';
    component.motivo = 'Classificazione verificata';
    component.dataRicezione = '2027-01-02';
    component.dataCompetenzaDetrazione = '2027-01-01';
    component.righe = [{
      numeroRiga: 1, naturaXml: 'N1', trattamento: 'FUORI_CAMPO',
      classificazione: 'FUORI_CAMPO', ammessaAlMargine: false,
      imponibileConfermato: 100, impostaConfermata: 0,
      percentualeDetraibilita: null, aliquotaConfermata: 0,
      tipoSpesa: null, veicoloId: null, aliquotaMargine: null, documentoOrigineId: null
    }];
    component.salvataggio = false;
    component.errore = '';
    component.documenti = [];
    component.carica = async () => undefined;

    await component.confermaFattura();

    expect(api.confermaSingola).toHaveBeenCalledOnceWith(42, jasmine.objectContaining({
      direzione: 'ACQUISTO', dataRicezione: '2027-01-02',
      dataCompetenzaDetrazione: '2027-01-01', righe: jasmine.any(Array)
    }));
    expect(component.successo).toBe('Fattura confermata.');
    expect(component.attivo).toBeNull();
  });
});


describe('etichette stato revisione IVA', () => {
  it('non espone i suffissi interni staging e traduce gli stati terminali', () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as IvaRevisioneComponent;
    expect(component.etichettaStato({ statoRevisione: 'CONFERMATA_STAGING' } as any)).toBe('Confermata');
    expect(component.etichettaStato({ statoRevisione: 'STORNATA_STAGING' } as any)).toBe('Stornata');
    expect(component.etichettaStato({ statoRevisione: 'ANNULLATA_STAGING' } as any)).toBe('Annullata');
    expect(component.etichettaStato({ statoRevisione: 'STORNATA' } as any)).toBe('Stornata');
  });

  it('mantiene filtri e conteggi coerenti con gli stati persistenti e legacy', () => {
    const component = Object.create(IvaRevisioneComponent.prototype) as any;
    component.documenti = [
      { documentoId: 1, statoRevisione: 'CONFERMATA_STAGING', dataDocumento: '2027-01-01' },
      { documentoId: 2, statoRevisione: 'STORNATA_STAGING', dataDocumento: '2027-01-02' },
      { documentoId: 3, statoRevisione: 'DA_CONFERMARE', dataDocumento: '2027-01-03' }
    ];
    component.ricerca = '';
    component.filtroDirezione = 'TUTTE';
    component.filtroEccezione = 'TUTTE';
    component.filtroStato = 'CONFERMATA';
    expect(component.documentiFiltrati.map((d: any) => d.documentoId)).toEqual([1]);
    expect(component.confermate).toBe(1);
    component.filtroStato = 'STORNATA';
    expect(component.documentiFiltrati.map((d: any) => d.documentoId)).toEqual([2]);
  });
});
