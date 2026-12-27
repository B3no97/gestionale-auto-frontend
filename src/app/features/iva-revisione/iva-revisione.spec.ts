import { documentoEsplicitamenteTest, IvaRevisioneComponent, periodoAnnualeCompleto, periodoTrimestraleCompleto, trattamentoDaNaturaXml, valutaCompatibilitaAudit, anomaliePercorsoIva } from './iva-revisione';
import { PeriodoFiscaleService } from '../fiscale/periodo-fiscale.service';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';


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

  it('accetta una versione precedente se il contratto dati è compatibile', () => {
    const audit = valutaCompatibilitaAudit({
      statoAudit: 'COMPLETATO', versioneEndpoint: '2026-12-27.2',
      anomalie: [], conteggi: { documenti: 0 }
    });
    expect(audit.completato).toBeTrue();
    expect(audit.compatibilita).toBe('VERSIONE_PRECEDENTE_COMPATIBILE');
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

describe('pulizia documenti sintetici', () => {
  it('consente l’azione soltanto per identificativi esplicitamente TEST-', () => {
    expect(documentoEsplicitamenteTest('TEST-IVA-20261226-V1')).toBeTrue();
    expect(documentoEsplicitamenteTest('FT-2026-001')).toBeFalse();
    expect(documentoEsplicitamenteTest(null)).toBeFalse();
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
        direzioneSuggerita: 'VENDITA', statoRevisione: 'CONFERMATA_STAGING', ammessaAlMargineDocumentata: false,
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


describe('eleggibilità e coda eccezioni IVA', () => {
  function component(): IvaRevisioneComponent {
    return Object.create(IvaRevisioneComponent.prototype) as IvaRevisioneComponent;
  }

  it('non seleziona N5 senza attestazioni strutturate di provenienza e mancata detrazione', () => {
    const c = component();
    const doc: any = {
      documentoId: 41, tipo: 'FATTURA_ACQUISTO', direzioneSuggerita: 'ACQUISTO',
      statoRevisione: 'DA_CONFERMARE', ammessaAlMargineDocumentata: true,
      eleggibileMassiva: false, audit: [], righe: [{
        classificazioneSuggerita: 'N5_MARGINE_DA_VERIFICARE', naturaXml: 'N5',
        impostaXml: 0, esigibilitaIvaXml: 'I'
      }]
    };
    expect(c.selezionabile(doc)).toBeFalse();
    doc.eleggibileMassiva = true;
    expect(c.selezionabile(doc)).toBeTrue();
  });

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
